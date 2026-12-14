import cmsConfig from '@playground/cms.config'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildMediaPath } from '../../core/media'
import { describeUsage, findMediaByHash, getReplacedMedia, listMedia, purgeExpiredMedia, purgeMedia, registerMedia, replaceMedia, trashMedia, updateMedia } from '../media'
import { createFakeDb, fakeContext, signIn } from './fakeSupabase'
import type { CmsContextType } from '../context'
import type { RegisterMediaInputType, ReplaceMediaInputType } from '../media'
import type { FakeDbType } from './fakeSupabase'

const ID = (n: number) => `6f1c3b2a-7777-4c1d-9e0f-${String(n).padStart(12, '0')}`
const DAY = 24 * 60 * 60 * 1000

let db: FakeDbType
let ctx: CmsContextType
let usage: Record<string, unknown[]>

const file = (n: number, extra: Record<string, unknown> = {}) => ({
  id: ID(n), path: `blog/2026/${ID(n)}.webp`, filename: `foto-${n}.webp`, folder: 'blog', alt: {}, caption: {}, mime: 'image/webp', size: 100,
  width: 10, height: 10, focal_x: null, focal_y: null, blur_data_url: null, duration: null, poster_id: null, created_at: `2026-10-0${n}T00:00:00Z`, created_by: null,
  updated_at: `2026-10-0${n}T00:00:00Z`, deleted_at: null, ...extra
})

const upload = (extra: Partial<RegisterMediaInputType> = {}): RegisterMediaInputType => ({
  path: buildMediaPath('blog', 'image/webp'), filename: ' fachada.webp ', folder: 'blog', alt: { es: ' Fachada ', en: '', fr: 'x' }, caption: {},
  mime: 'image/webp', size: 2048, width: 1200, height: 800, blurDataUrl: null, ...extra
})

beforeEach(() => {
  db = createFakeDb({
    media: [
      file(1, { alt: { es: 'Fachada de ladrillo', en: 'Brick facade' } }),
      file(2, { alt: { es: 'Patio 100% verde' } }),
      file(3, { deleted_at: '2026-10-05T00:00:00Z' })
    ]
  })
  usage = {}
  db.rpc.media_usage = ({ ids }) => ({ data: (ids as string[]).flatMap(id => (usage[id] ?? []).map(row => ({ media_id: id, ...(row as object) }))), error: null })
  signIn(db, { id: ID(90), role: 'admin' })
  ctx = fakeContext(db, cmsConfig)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('listMedia', () => {
  it('lists the library newest first, with public URLs and alt texts per locale', async () => {
    const { items, total } = await listMedia(ctx)
    expect(total).toBe(2)
    expect(items.map(item => item.id)).toEqual([ID(2), ID(1)])
    expect(items[1]).toMatchObject({ alt: { es: 'Fachada de ladrillo', en: 'Brick facade' }, url: `http://127.0.0.1:54421/storage/v1/object/public/media/blog/2026/${ID(1)}.webp` })
  })

  it('searches the filename and the alt text of every locale, literally', async () => {
    expect((await listMedia(ctx, { search: 'brick' })).items.map(item => item.id)).toEqual([ID(1)])
    expect((await listMedia(ctx, { search: 'foto-2' })).items.map(item => item.id)).toEqual([ID(2)])
    expect((await listMedia(ctx, { search: '100%' })).items.map(item => item.id)).toEqual([ID(2)])
    expect((await listMedia(ctx, { search: 'es' })).items).toEqual([])
  })

  it('finds the images still without alt text in a locale', async () => {
    expect((await listMedia(ctx, { missingAlt: 'en' })).items.map(item => item.id)).toEqual([ID(2)])
    expect((await listMedia(ctx, { missingAlt: 'es' })).items).toHaveLength(2)
  })

  it('shows the trash on its own', async () => {
    expect((await listMedia(ctx, { trash: true })).items.map(item => item.id)).toEqual([ID(3)])
  })
})

describe('registerMedia', () => {
  it('creates the library entry with clean texts in the configured locales', async () => {
    const result = await registerMedia(ctx, upload())
    expect(result).toMatchObject({ ok: true, item: { filename: 'fachada.webp', alt: { es: 'Fachada' }, caption: {} } })
    expect(db.tables.activity_log[0].action).toBe('media.upload')
  })

  it('needs the alt text of an image in the default locale', async () => {
    const input = upload({ alt: { en: 'Facade' } })
    expect(await registerMedia(ctx, input)).toEqual({ ok: false, error: 'errors.media.altRequired' })
    expect(db.storageRemoved).toEqual([input.path])
  })

  it('accepts only the configured folders, allowed types and sizes', async () => {
    expect(await registerMedia(ctx, upload({ folder: 'otra', path: buildMediaPath('otra', 'image/webp') }))).toEqual({ ok: false, error: 'errors.media.invalidFolder' })
    expect(await registerMedia(ctx, upload({ path: 'blog/2026/../../avatars/x.webp' }))).toEqual({ ok: false, error: 'errors.media.invalidFolder' })
    expect(await registerMedia(ctx, upload({ mime: 'image/svg+xml' }))).toEqual({ ok: false, error: 'errors.media.invalidType' })
    expect(await registerMedia(ctx, upload({ size: 11 * 1024 * 1024 }))).toEqual({ ok: false, error: 'errors.media.tooLarge' })
    expect(await registerMedia(ctx, upload({ blurDataUrl: 'javascript:alert(1)' }))).toEqual({ ok: false, error: 'errors.media.invalidPreview' })
  })

  it('never deletes a file that belongs to another entry', async () => {
    const taken = file(1).path
    await registerMedia(ctx, upload({ path: taken, alt: {} }))
    expect(db.storageRemoved).toEqual([])
  })
})

describe('updateMedia', () => {
  it('saves alt texts, caption, folder and focal point', async () => {
    const result = await updateMedia(ctx, ID(1), { alt: { es: 'Nueva', en: 'New' }, caption: { es: 'Pie' }, folder: 'proyectos', focalX: 0.5, focalY: 0.2 })
    expect(result).toMatchObject({ ok: true, item: { alt: { es: 'Nueva', en: 'New' }, caption: { es: 'Pie' }, folder: 'proyectos', focalX: 0.5 } })
  })

  it('refuses an image without alt, unknown folders and focal points outside the image', async () => {
    expect(await updateMedia(ctx, ID(1), { alt: { es: ' ' }, caption: {}, folder: 'blog', focalX: null, focalY: null })).toEqual({ ok: false, error: 'errors.media.altRequired' })
    expect(await updateMedia(ctx, ID(1), { alt: { es: 'a' }, caption: {}, folder: 'x', focalX: null, focalY: null })).toEqual({ ok: false, error: 'errors.media.invalidFolder' })
    expect(await updateMedia(ctx, ID(1), { alt: { es: 'a' }, caption: {}, folder: 'blog', focalX: 2, focalY: null })).toEqual({ ok: false, error: 'errors.media.invalidFocalPoint' })
    expect(await updateMedia(ctx, ID(9), { alt: { es: 'a' }, caption: {}, folder: 'blog', focalX: null, focalY: null })).toEqual({ ok: false, error: 'errors.media.gone' })
  })
})

describe('trash and purge', () => {
  const inPost = { document_id: ID(50), type: 'posts', data: { title: { es: 'Casa' } }, keys: ['cover'], published: false, trashed: false }

  it('keeps a file in use out of the trash and says where it is used', async () => {
    usage[ID(1)] = [inPost]
    expect(await trashMedia(ctx, ID(1))).toEqual({ ok: false, usage: [{ kind: 'document', documentId: ID(50), label: 'Blog › Casa', name: 'Casa', href: `/dashboard/colecciones/posts/${ID(50)}`, onlyPublished: false, trashed: false }] })
    expect(await trashMedia(ctx, ID(2))).toEqual({ ok: true })
  })

  it('purges a trashed, unused file: row first, then the stored file', async () => {
    expect(await purgeMedia(ctx, ID(3))).toEqual({ ok: true })
    expect(db.tables.media.map(row => row.id)).toEqual([ID(1), ID(2)])
    expect(db.storageRemoved).toEqual([file(3).path])
    expect(await purgeMedia(ctx, ID(1))).toEqual({ ok: false, usage: [] })
  })

  it('purges expired trash lazily, leaving files still in use', async () => {
    db.tables.media.push(file(4, { deleted_at: '2026-10-01T00:00:00Z' }))
    usage[ID(4)] = [{ ...inPost, published: true }]
    const later = { ...ctx, now: () => new Date(Date.parse('2026-10-05T00:00:00Z') + 31 * DAY) }
    expect(await purgeExpiredMedia(later)).toBe(1)
    expect(db.tables.media.map(row => row.id)).toEqual([ID(1), ID(2), ID(4)])
  })
})

describe('file hashes', () => {
  const hash = 'ab'.repeat(32)

  it('stores a valid hash on upload and drops anything else', async () => {
    expect((await registerMedia(ctx, upload({ hash }))).ok).toBe(true)
    expect((await registerMedia(ctx, upload({ hash: 'not-a-hash' }))).ok).toBe(true)
    expect(db.tables.media.slice(-2).map(row => row.hash)).toEqual([hash, null])
  })

  it('finds the oldest live file with the same bytes', async () => {
    db.tables.media.push(file(5, { hash, created_at: '2026-10-06T00:00:00Z' }), file(4, { hash, created_at: '2026-10-04T00:00:00Z' }), file(6, { hash, deleted_at: '2026-10-07T00:00:00Z' }))
    expect((await findMediaByHash(ctx, hash))?.id).toBe(ID(4))
    expect(await findMediaByHash(ctx, 'cd'.repeat(32))).toBeNull()
    expect(await findMediaByHash(ctx, 'xyz')).toBeNull()
  })
})

describe('describeUsage', () => {
  it('names pages by their sections and prefers the draft over the published copy', () => {
    const rows = [
      { document_id: ID(60), type: 'home', data: {}, keys: ['hero', 'extra'], published: true, trashed: false },
      { document_id: ID(60), type: 'home', data: {}, keys: ['hero'], published: false, trashed: false },
      { document_id: ID(61), type: 'settings', data: {}, keys: ['general'], published: true, trashed: false },
      { document_id: ID(62), type: 'posts', data: { title: { es: 'Vieja' } }, keys: ['cover'], published: false, trashed: true }
    ]
    expect(describeUsage(ctx, rows)).toEqual([
      { kind: 'document', documentId: ID(60), label: 'Inicio › Portada', name: 'Inicio', href: '/dashboard/paginas/home#hero', onlyPublished: false, trashed: false },
      { kind: 'document', documentId: ID(62), label: 'Blog › Vieja', name: 'Vieja', href: '/dashboard/papelera', onlyPublished: false, trashed: true },
      { kind: 'document', documentId: ID(61), label: 'Datos del sitio', name: 'Datos del sitio', href: '/dashboard/sitio/settings', onlyPublished: true, trashed: false }
    ])
  })
})

describe('videos', () => {
  const video = (extra: Partial<RegisterMediaInputType> = {}): RegisterMediaInputType => upload({
    path: buildMediaPath('blog', 'video/mp4'), filename: 'clip.mp4', alt: {}, mime: 'video/mp4', size: 11 * 1024 * 1024, width: 1280, height: 720, duration: 12.5, ...extra
  })

  it('registers a video with its size and duration, within its own cap above the one for images', async () => {
    const result = await registerMedia(ctx, video())
    expect(result).toMatchObject({ ok: true, item: { mime: 'video/mp4', width: 1280, height: 720, duration: 12.5, posterId: null, posterUrl: null } })
    expect(await registerMedia(ctx, video({ size: 26 * 1024 * 1024 }))).toEqual({ ok: false, error: 'errors.media.tooLarge' })
    expect(await registerMedia(ctx, video({ duration: -1 }))).toEqual({ ok: false, error: 'errors.media.invalidDimensions' })
    expect(await registerMedia(ctx, upload({ size: 11 * 1024 * 1024 }))).toEqual({ ok: false, error: 'errors.media.tooLarge' })
  })

  it('takes an image of the library as the poster, never a PDF, and lists it with the video', async () => {
    db.tables.media.push(file(4, { path: `blog/2026/${ID(4)}.mp4`, mime: 'video/mp4', duration: 3 }), file(5, { path: `blog/2026/${ID(5)}.pdf`, mime: 'application/pdf' }))
    const texts = { alt: {}, caption: {}, folder: 'blog', focalX: null, focalY: null }
    expect(await updateMedia(ctx, ID(4), { ...texts, posterId: ID(5) })).toEqual({ ok: false, error: 'errors.media.invalidPoster' })
    expect(await updateMedia(ctx, ID(4), { ...texts, posterId: ID(1) })).toMatchObject({ ok: true, item: { posterId: ID(1), posterUrl: `http://127.0.0.1:54421/storage/v1/object/public/media/blog/2026/${ID(1)}.webp` } })

    const videos = await listMedia(ctx, { type: 'video' })
    expect(videos.items.map(item => [item.id, item.posterUrl])).toEqual([[ID(4), `http://127.0.0.1:54421/storage/v1/object/public/media/blog/2026/${ID(1)}.webp`]])
    expect((await listMedia(ctx, { type: 'image' })).items.map(item => item.id)).toEqual([ID(2), ID(1)])

    expect(await updateMedia(ctx, ID(4), { ...texts, posterId: null })).toMatchObject({ ok: true, item: { posterId: null } })
    expect(await updateMedia(ctx, ID(4), { ...texts })).toMatchObject({ ok: true, item: { posterId: null } })
  })

  it('keeps the poster of a live video out of the trash and names the video', async () => {
    db.tables.media.push(file(4, { path: `blog/2026/${ID(4)}.mp4`, filename: 'clip.mp4', mime: 'video/mp4', poster_id: ID(2) }))
    expect(await trashMedia(ctx, ID(2))).toEqual({
      ok: false,
      usage: [{ kind: 'poster', documentId: ID(4), label: 'Portada del video "clip.mp4"', name: 'clip.mp4', href: '/dashboard/media', onlyPublished: false, trashed: false }]
    })
    expect(await trashMedia(ctx, ID(4))).toEqual({ ok: true })
    expect(await trashMedia(ctx, ID(2))).toEqual({ ok: true })
  })
})

describe('replacing a file', () => {
  const inPost = { document_id: ID(50), type: 'posts', data: { title: { es: 'Casa Patio' } }, keys: ['cover'], published: true, trashed: false }
  const newFile = (extra: Partial<ReplaceMediaInputType> = {}): ReplaceMediaInputType => ({
    path: buildMediaPath('blog', 'image/webp'), filename: ' obra-06-v2.jpg ', mime: 'image/webp', size: 380, width: 1600, height: 1200, blurDataUrl: null, ...extra
  })

  beforeEach(() => {
    db.tables.media[0] = { ...db.tables.media[0], caption: { es: 'Patio' }, focal_x: 0.2, focal_y: 0.8 }
    db.rpc.replace_media = args => {
      const row = db.tables.media.find(candidate => candidate.id === args.p_id)!
      db.tables.media_retired.push({ path: row.path, media_id: row.id, retired_at: '2026-12-14T10:20:00Z' })
      Object.assign(row, {
        path: args.p_path, filename: args.p_filename, mime: args.p_mime, size: args.p_size, width: args.p_width ?? null, height: args.p_height ?? null,
        blur_data_url: args.p_blur_data_url ?? null, hash: args.p_hash ?? null, replaced_at: '2026-12-14T10:20:00Z', replaced_by: ID(90)
      })
      return { data: { ...row }, error: null }
    }
  })

  it('takes the new file under a new path and keeps the id, texts, folder and focal point', async () => {
    usage[ID(1)] = [inPost]
    const input = newFile()
    const result = await replaceMedia(ctx, ID(1), input)
    expect(result).toMatchObject({
      ok: true,
      inUse: true,
      item: { id: ID(1), path: input.path, filename: 'obra-06-v2.jpg', alt: { es: 'Fachada de ladrillo', en: 'Brick facade' }, caption: { es: 'Patio' }, folder: 'blog', focalX: 0.2, replacedAt: '2026-12-14T10:20:00Z' }
    })
    expect(db.tables.media_retired.map(row => row.path)).toEqual([file(1).path])
    expect(db.tables.activity_log.at(-1)).toMatchObject({ action: 'media.replace', details: { mediaId: ID(1), path: input.path, name: 'obra-06-v2.jpg' } })
    expect(db.storageRemoved).toEqual([])
  })

  it('says when nothing uses it, so nothing has to be published', async () => {
    expect(await replaceMedia(ctx, ID(2), newFile())).toMatchObject({ ok: true, inUse: false })
  })

  it('keeps the kind of file and refuses items in the trash, removing the upload', async () => {
    const pdf = newFile({ path: buildMediaPath('blog', 'application/pdf'), mime: 'application/pdf', width: null, height: null })
    expect(await replaceMedia(ctx, ID(1), pdf)).toEqual({ ok: false, error: 'errors.media.replaceType' })
    const trashed = newFile()
    expect(await replaceMedia(ctx, ID(3), trashed)).toEqual({ ok: false, error: 'errors.media.replaceTrashed' })
    expect(await replaceMedia(ctx, ID(9), newFile())).toEqual({ ok: false, error: 'errors.media.gone' })
    expect(db.storageRemoved).toEqual([pdf.path, trashed.path])
    expect(db.tables.media_retired).toEqual([])
  })

  it('takes the new file only in the item\'s own folder', async () => {
    expect(await replaceMedia(ctx, ID(1), newFile({ path: buildMediaPath('proyectos', 'image/webp') }))).toEqual({ ok: false, error: 'errors.media.invalidFolder' })
  })

  it('translates what the database refuses and never removes an old file waiting for the purge', async () => {
    db.rpc.replace_media = () => ({ data: null, error: { code: 'CM005', message: 'kind' } })
    expect(await replaceMedia(ctx, ID(1), newFile())).toEqual({ ok: false, error: 'errors.media.replaceType' })
    db.tables.media_retired.push({ path: `blog/2026/${ID(70)}.webp`, media_id: ID(2), retired_at: '2026-12-01T00:00:00Z' })
    db.rpc.replace_media = () => ({ data: null, error: { code: '23505', message: 'retired' } })
    expect(await replaceMedia(ctx, ID(1), newFile({ path: `blog/2026/${ID(70)}.webp` }))).toEqual({ ok: false, error: 'errors.media.replaceFailed' })
    expect(db.storageRemoved).not.toContain(`blog/2026/${ID(70)}.webp`)
  })
})

describe('old files of a replacement', () => {
  const retired = { path: `blog/2026/${ID(80)}.webp`, media_id: ID(1), retired_at: '2026-12-14T10:20:00Z' }
  const live = (requestedAt: string) => ({ id: db.tables.publish_log.length + 1, requested_at: requestedAt, build_status: 'success', media: [] })
  // Before the trashed file expires: only the old files of the replacement are in play.
  const purge = () => purgeExpiredMedia({ ...ctx, now: () => new Date('2026-10-06T00:00:00Z') })

  beforeEach(() => {
    db.tables.media_retired.push({ ...retired })
  })

  it('stay while no publish asked after the replacement is live, even one that finished after it', async () => {
    await purge()
    db.tables.publish_log.push(live('2026-12-14T10:19:00Z'), { ...live('2026-12-14T10:30:00Z'), build_status: 'building' })
    await purge()
    expect(db.storageRemoved).toEqual([])
    expect(db.tables.media_retired).toHaveLength(1)
  })

  it('go once a publish asked after the replacement is live', async () => {
    db.tables.publish_log.push(live('2026-12-14T10:25:00Z'))
    await purge()
    expect(db.storageRemoved).toEqual([retired.path])
    expect(db.tables.media_retired).toEqual([])
  })

  it('go with the item when it is deleted for good', async () => {
    db.tables.media_retired[0].media_id = ID(3)
    expect(await purgeMedia(ctx, ID(3))).toEqual({ ok: true })
    expect(db.storageRemoved).toEqual([file(3).path, retired.path])
  })

  it('never take a path an item points to again: the row goes, the file stays', async () => {
    db.tables.media_retired.push({ path: db.tables.media[1].path, media_id: ID(2), retired_at: '2026-12-14T10:20:00Z' })
    db.tables.publish_log.push(live('2026-12-14T10:25:00Z'))
    await purge()
    expect(db.storageRemoved).toEqual([retired.path])
    expect(db.tables.media_retired).toEqual([])
  })

  it('keep a path another item points to when theirs is deleted for good', async () => {
    db.tables.media_retired[0] = { ...retired, path: db.tables.media[0].path, media_id: ID(3) }
    expect(await purgeMedia(ctx, ID(3))).toEqual({ ok: true })
    expect(db.storageRemoved).toEqual([file(3).path])
  })

  it('keep everything when the library can\'t be checked for the paths', async () => {
    db.tables.publish_log.push(live('2026-12-14T10:25:00Z'))
    db.failNext = { table: 'media', op: 'select', error: { code: '08006', message: 'down' } }
    await purge()
    expect(db.storageRemoved).toEqual([])
    expect(db.tables.media_retired).toHaveLength(1)
  })
})

describe('getReplacedMedia', () => {
  const inPage = { document_id: ID(60), type: 'home', data: {}, keys: ['hero'], published: true, trashed: false }
  const inPost = { document_id: ID(50), type: 'posts', data: { title: { es: 'Casa Patio' } }, keys: ['cover'], published: true, trashed: false }

  beforeEach(() => {
    db.rpc.author_names = () => ({ data: [{ id: ID(90), name: 'QA Editor' }], error: null })
    Object.assign(db.tables.media[0], { replaced_at: '2026-12-14T10:20:00Z', replaced_by: ID(90) })
    Object.assign(db.tables.media[1], { replaced_at: '2026-12-14T10:21:00Z', replaced_by: ID(90) })
    usage[ID(1)] = [inPage, inPost, { ...inPost, document_id: ID(51), data: { title: { es: 'Otra' } } }]
  })

  it('lists the files replaced since the last live publish that something uses, with where and who', async () => {
    expect(await getReplacedMedia(ctx)).toEqual([expect.objectContaining({
      id: ID(1), filename: 'foto-1.webp', places: ['Inicio', 'Casa Patio', 'Otra'], replacedAt: '2026-12-14T10:20:00Z', replacedBy: 'QA Editor'
    })])
    expect((await listMedia(ctx)).replaced).toEqual([ID(1)])
  })

  it('drops them once a publish asked after the replacement is live', async () => {
    db.tables.publish_log.push({ id: 1, requested_at: '2026-12-14T10:30:00Z', build_status: 'success', media: [] })
    expect(await getReplacedMedia(ctx)).toEqual([])
    expect((await listMedia(ctx)).replaced).toEqual([])
  })
})
