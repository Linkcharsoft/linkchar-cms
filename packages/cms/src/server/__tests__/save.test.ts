import cmsConfig from '@playground/cms.config'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineCmsConfig } from '../../core/config'
import { withDefaults } from '../../core/defaults'
import { page, singleton } from '../../core/define'
import { list, section } from '../../core/fields'
import { text, url } from '../../core/kinds/strings'
import { CmsRedirect } from '../context'
import { SAVE_ATTEMPTS, saveDocument } from '../editing'
import { createFakeDb, fakeContext, signIn } from './fakeSupabase'
import type { DataRecord } from '../context'
import type { FakeDbType } from './fakeSupabase'

const ID = (n: number) => `6f1c3b2a-3333-4c1d-9e0f-${String(n).padStart(12, '0')}`
const EDITOR = ID(90)

let db: FakeDbType

const homeRow = () => db.tables.documents.find(row => row.key === 'home')!
const stored = () => homeRow().data as DataRecord

// What an editor loads before anything is saved: the schema defaults.
const loadedPage = () => withDefaults(cmsConfig, cmsConfig.schema.home.fields, {}) as DataRecord

const firstSave = async () => {
  const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: null, patch: {}, base: {} })
  if (result.status !== 'saved') throw new Error(`first save: ${result.status}`)
  return result
}

beforeEach(() => {
  db = createFakeDb()
  signIn(db, { id: EDITOR })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('saveDocument', () => {
  it('creates a page on its first save, with the schema defaults', async () => {
    const result = await firstSave()
    expect(result).toMatchObject({ status: 'saved', revision: 1 })
    expect(homeRow()).toMatchObject({ type: 'home', key: 'home', slug: null })
    expect((stored().hero as DataRecord).title).toEqual({ es: 'Arquitectura que se habita', en: 'Architecture to live in' })
  })

  it('merges the keys an editor changed over what others saved in other keys', async () => {
    const loaded = await firstSave()
    const base = loaded.data
    const theirs = { ...(base.services as DataRecord), title: { es: 'Servicios', en: 'Services' } }
    await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: loaded.id, patch: { services: theirs }, base })

    const hero = { ...(base.hero as DataRecord), eyebrow: { es: 'Estudio', en: 'Studio' } }
    const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: loaded.id, patch: { hero }, base })

    expect(result).toMatchObject({ status: 'saved', revision: 3 })
    expect((stored().hero as DataRecord).eyebrow).toEqual({ es: 'Estudio', en: 'Studio' })
    expect((stored().services as DataRecord).title).toEqual({ es: 'Servicios', en: 'Services' })
  })

  it('reports a conflict on a key someone else changed, and keeps the editor version in the history', async () => {
    const loaded = await firstSave()
    const base = loaded.data
    const mine = { ...(base.hero as DataRecord), eyebrow: { es: 'Mío', en: '' } }
    const theirs = { ...(base.hero as DataRecord), eyebrow: { es: 'Suyo', en: '' } }
    await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: loaded.id, patch: { hero: theirs }, base })

    db.tables.documents.find(row => row.id === loaded.id)!.updated_by = 'publisher'
    db.rpc.author_names = ({ ids }) => ({ data: (ids as string[]).map(id => ({ id, name: id === 'publisher' ? 'QA Publicadora' : '' })), error: null })
    const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: loaded.id, patch: { hero: mine }, base })

    expect(result).toMatchObject({ status: 'conflict', keys: ['hero'], revision: 2, updatedBy: 'QA Publicadora' })
    expect((stored().hero as DataRecord).eyebrow).toEqual({ es: 'Suyo', en: '' })
    const copy = db.tables.document_versions.find(version => version.reason === 'conflict')
    expect(((copy?.data as DataRecord).hero as DataRecord).eyebrow).toEqual({ es: 'Mío', en: '' })
  })

  it('retries when another save lands between its read and its write', async () => {
    const loaded = await firstSave()
    const base = loaded.data
    let slipped = 0
    db.beforeWrite = (table, op) => {
      if (table !== 'documents' || op !== 'update' || slipped++ > 0) return
      const row = homeRow()
      row.data = { ...(row.data as DataRecord), services: { ...(base.services as DataRecord), title: { es: 'Otro', en: '' } } }
      row.revision = (row.revision as number) + 1
    }

    const hero = { ...(base.hero as DataRecord), eyebrow: { es: 'Reintento', en: '' } }
    const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: loaded.id, patch: { hero }, base })

    expect(result).toMatchObject({ status: 'saved', revision: 3 })
    expect((stored().hero as DataRecord).eyebrow).toEqual({ es: 'Reintento', en: '' })
    expect((stored().services as DataRecord).title).toEqual({ es: 'Otro', en: '' })
  })

  it(`gives up after ${SAVE_ATTEMPTS} attempts while saves keep landing`, async () => {
    const loaded = await firstSave()
    let writes = 0
    db.beforeWrite = (table, op) => {
      if (table !== 'documents' || op !== 'update') return
      writes++
      homeRow().revision = (homeRow().revision as number) + 1
    }
    const hero = { ...(loaded.data.hero as DataRecord), eyebrow: { es: 'Nunca', en: '' } }
    const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: loaded.id, patch: { hero }, base: loaded.data })
    expect(result).toEqual({ status: 'error', error: 'errors.documents.busy' })
    expect(writes).toBe(SAVE_ATTEMPTS)
  })

  it('merges over a page someone else created first', async () => {
    db.beforeWrite = (table, op) => {
      if (table !== 'documents' || op !== 'insert' || db.tables.documents.length > 0) return
      db.tables.documents.push({
        id: ID(1), type: 'home', key: 'home', slug: null, data: { services: { title: { es: 'Primero', en: '' } } }, revision: 1, sort_order: 0,
        visible: true, created_at: '2026-10-16T00:00:00Z', updated_at: '2026-10-16T00:00:00Z', deleted_at: null
      })
    }
    const base = loadedPage()
    const hero = { ...(base.hero as DataRecord), eyebrow: { es: 'Segundo', en: '' } }
    const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: null, patch: { hero }, base })

    expect(result).toMatchObject({ status: 'saved', id: ID(1), revision: 2 })
    expect(db.tables.documents).toHaveLength(1)
    expect((stored().services as DataRecord).title).toEqual({ es: 'Primero', en: '' })
    expect((stored().hero as DataRecord).eyebrow).toEqual({ es: 'Segundo', en: '' })
  })

  describe('when another document has the slug', () => {
    const post = (n: number, slug: string | null, en?: string) => ({
      id: ID(n), type: 'posts', key: null, slug, slugs: slug ? { es: slug, ...(en ? { en } : {}) } : {}, data: {}, revision: 1, sort_order: n, visible: false,
      created_at: '2026-10-16T00:00:00Z', updated_at: '2026-10-16T00:00:00Z', deleted_at: null
    })
    const postBase = () => withDefaults(cmsConfig, cmsConfig.schema.posts.fields, {}) as DataRecord
    const postRow = () => db.tables.documents.find(row => row.id === ID(3))!
    const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Cuerpo' }] }] }

    beforeEach(() => {
      db.tables.documents.push(post(2, 'casa'), post(3, null))
    })

    it('saves the rest and keeps the stored slug when it was typed by hand', async () => {
      const result = await saveDocument(fakeContext(db, cmsConfig), {
        entryId: 'posts',
        id: ID(3),
        patch: { title: { es: 'Otra casa', en: '' }, slug: { es: 'casa', en: 'house' }, body: { es: body, en: null } },
        base: postBase()
      })

      expect(result).toMatchObject({ status: 'saved', errors: { 'slug.es': 'Ya hay otro contenido con esta URL' } })
      expect(result).not.toHaveProperty('adjusted')
      expect(postRow().slug).toBeNull()
      expect(postRow().data).toMatchObject({ title: { es: 'Otra casa' }, slug: { es: '', en: 'house' }, body: { es: body } })
    })

    it('saves a free variant of a slug that follows the title', async () => {
      db.tables.documents.push(post(4, 'casa-2'))
      const result = await saveDocument(fakeContext(db, cmsConfig), {
        entryId: 'posts',
        id: ID(3),
        patch: { title: { es: 'Casa', en: 'House' }, slug: { es: 'casa', en: 'house' } },
        base: postBase()
      })

      expect(result).toMatchObject({ status: 'saved', adjusted: ['slug'], data: { slug: { es: 'casa-3', en: 'house' } } })
      expect(result).not.toHaveProperty('errors')
      expect(postRow().slug).toBe('casa-3')
    })

    it('stores a free slug as the default locale slug', async () => {
      const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'posts', id: ID(3), patch: { slug: { es: 'casa-2', en: 'house' } }, base: postBase() })
      expect(result).toMatchObject({ status: 'saved' })
      expect(result).not.toHaveProperty('errors')
      expect(postRow()).toMatchObject({ slug: 'casa-2', slugs: { es: 'casa-2', en: 'house' } })
    })

    it('checks each locale: a taken English slug that follows the title gets a free variant', async () => {
      db.tables.documents.push(post(4, 'hogar', 'house'))
      const result = await saveDocument(fakeContext(db, cmsConfig), {
        entryId: 'posts', id: ID(3), patch: { title: { es: 'Otra', en: 'House' }, slug: { es: 'otra', en: 'house' } }, base: postBase()
      })
      expect(result).toMatchObject({ status: 'saved', adjusted: ['slug'] })
      expect(postRow()).toMatchObject({ slug: 'otra', slugs: { es: 'otra', en: 'house-2' } })
    })

    it('warns when the slug is free among drafts but still live on another document', async () => {
      db.tables.published_documents.push({ id: ID(8), type: 'posts', key: null, slug: 'vieja', slugs: { es: 'vieja', en: 'old' }, paths: {}, data: { title: { es: 'Casa vieja', en: 'Old house' } }, sort_order: 0 })
      const result = await saveDocument(fakeContext(db, cmsConfig), {
        entryId: 'posts', id: ID(3), patch: { title: { es: 'Nueva', en: 'New' }, slug: { es: 'vieja', en: 'new' } }, base: postBase()
      })
      expect(result).toMatchObject({ status: 'saved', warnings: { 'slug.es': 'En el sitio, "Casa vieja" todavía usa esta URL. Publicá los dos juntos, o cambiá esta antes de publicar.' } })
      expect(result).not.toHaveProperty('errors')
      expect(postRow()).toMatchObject({ slug: 'vieja', slugs: { es: 'vieja', en: 'new' } })
    })

    it('checks each locale: a taken English slug typed by hand is reported on its locale', async () => {
      db.tables.documents.push(post(4, 'hogar', 'house'))
      const result = await saveDocument(fakeContext(db, cmsConfig), {
        entryId: 'posts', id: ID(3), patch: { title: { es: 'Otra', en: 'Other' }, slug: { es: 'otra', en: 'house' } }, base: postBase()
      })
      expect(result).toMatchObject({ status: 'saved', errors: { 'slug.en': 'Ya hay otro contenido con esta URL' } })
      expect(postRow()).toMatchObject({ slug: 'otra', slugs: { es: 'otra' } })
    })
  })

  describe('when some changes are invalid', () => {
    const config = defineCmsConfig({
      locales: ['es', 'en'],
      schema: {
        studio: singleton('Estudio', {
          name: text({ label: 'Nombre', maxLength: 20 }),
          web: url({ label: 'Web' }),
          tagline: text({ label: 'Lema', maxLength: 10 }),
          starts: text({ label: 'Empieza', localized: false }),
          ends: text({ label: 'Termina', localized: false, validate: (value, { parent }) => (value && value < String(parent.starts) ? 'Tiene que ser después del inicio' : null) }),
          links: list({ label: 'Links' }, { title: text({ label: 'Título' }), href: url({ label: 'Link' }) })
        })
      }
    })
    const STUDIO = ID(5)
    const item = (key: string, title: string, href: string) => ({ _key: key, title: { es: title }, href })
    const storedStudio = () => db.tables.documents.find(row => row.id === STUDIO)!.data as DataRecord
    const studioRevision = () => db.tables.documents.find(row => row.id === STUDIO)!.revision
    const save = (patch: DataRecord) => saveDocument(fakeContext(db, config), { entryId: 'studio', id: STUDIO, patch, base: pickBase(patch) })
    let initial: DataRecord
    const pickBase = (patch: DataRecord) => Object.fromEntries(Object.keys(patch).map(key => [key, initial[key]]))

    beforeEach(() => {
      initial = withDefaults(config, config.schema.studio.fields, {
        name: { es: 'Norte' }, web: 'https://norte.example', tagline: { es: 'Casas', en: 'Homes' }, starts: '2026-01', ends: '2026-06',
        links: [item('a', 'Uno', 'https://a.example'), item('b', 'Dos', 'https://b.example'), item('c', 'Tres', 'https://c.example')]
      }) as DataRecord
      db.tables.documents.push({
        id: STUDIO, type: 'studio', key: 'studio', slug: null, data: initial, revision: 1, sort_order: 0,
        visible: true, created_at: '2026-10-16T00:00:00Z', updated_at: '2026-10-16T00:00:00Z', deleted_at: null
      })
    })

    it('saves the valid ones and leaves each invalid field with its stored value', async () => {
      const result = await save({ name: { es: 'Norte Estudio' }, web: 'www.norte' })
      expect(result).toMatchObject({ status: 'saved', revision: 2, errors: { web: expect.any(String) } })
      expect(storedStudio()).toMatchObject({ name: { es: 'Norte Estudio' }, web: 'https://norte.example' })
    })

    it('keeps the valid language of a field when another language is invalid', async () => {
      const result = await save({ tagline: { es: 'Hogares', en: 'Homes built to last' } })
      expect(result).toMatchObject({ status: 'saved', errors: { 'tagline.en': expect.any(String) } })
      expect(storedStudio().tagline).toEqual({ es: 'Hogares', en: 'Homes' })
    })

    it('never stores what the validator rejects: a check that depends on another field saves neither', async () => {
      const result = await save({ starts: '2026-09', ends: '2026-03' })
      expect(result).toEqual({ status: 'invalid', errors: { ends: 'Tiene que ser después del inicio' } })
      expect(storedStudio()).toMatchObject({ starts: '2026-01', ends: '2026-06' })
      expect(studioRevision()).toBe(1)
    })

    it('saves nothing when every change is invalid', async () => {
      expect(await save({ web: 'www.norte' })).toMatchObject({ status: 'invalid', errors: { web: expect.any(String) } })
      expect(studioRevision()).toBe(1)
    })

    it('keeps the other list items, their changes and their order around an invalid one', async () => {
      const links = [
        item('c', 'Tres editado', 'https://c.example'),
        item('a', 'Uno', 'mal'),
        item('d', 'Nuevo', 'https://d.example'),
        item('e', 'Nuevo inválido', 'mal'),
        { title: { es: 'Sin clave' } }
      ]
      const result = await save({ links })
      expect(result).toMatchObject({ status: 'saved', errors: { 'links.1.href': expect.any(String), 'links.3.href': expect.any(String), 'links.4': expect.any(String) } })
      expect(storedStudio().links).toMatchObject([
        item('c', 'Tres editado', 'https://c.example'),
        item('a', 'Uno', 'https://a.example'),
        item('d', 'Nuevo', 'https://d.example'),
        { _key: 'e', title: { es: 'Nuevo inválido' }, href: '' }
      ])
    })
  })

  it('rejects malformed content with the path of each problem', async () => {
    const base = loadedPage()
    const heroBase = base.hero as DataRecord
    const hero = { ...heroBase, title: { ...(heroBase.title as DataRecord), es: 'x'.repeat(81) } }
    const result = await saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: null, patch: { hero }, base })
    expect(result).toEqual({ status: 'invalid', errors: { 'hero.title.es': 'Usá hasta 80 caracteres' } })
    expect(db.tables.documents).toEqual([])
  })

  it('keeps superadmin-only fields away from other roles', async () => {
    const config = defineCmsConfig({
      schema: { landing: page('Landing', { main: section('Principal', { title: text({ label: 'Título' }), tracking: text({ label: 'Script', superadminOnly: true, localized: false }) }) }) }
    })
    db.tables.documents.push({
      id: ID(4), type: 'landing', key: 'landing', slug: null, data: { main: { title: { es: 'Hola' }, tracking: 'G-1' } }, revision: 1, sort_order: 0,
      visible: true, created_at: '2026-10-16T00:00:00Z', updated_at: '2026-10-16T00:00:00Z', deleted_at: null
    })
    const base = db.tables.documents[0].data as DataRecord
    const patch = { main: { title: { es: 'Chau' }, tracking: 'G-HACK' } }

    await saveDocument(fakeContext(db, config), { entryId: 'landing', id: ID(4), patch, base })
    expect(db.tables.documents[0].data).toMatchObject({ main: { title: { es: 'Chau' }, tracking: 'G-1' } })
  })

  it('explains a document that is gone, an unknown entry and a failed read', async () => {
    const ctx = fakeContext(db, cmsConfig)
    expect(await saveDocument(ctx, { entryId: 'posts', id: ID(9), patch: {}, base: {} })).toEqual({ status: 'error', error: 'errors.documents.gone' })
    expect(await saveDocument(ctx, { entryId: 'nope', id: null, patch: {}, base: {} })).toEqual({ status: 'error', error: 'errors.unknownEntry' })
    db.failNext = { table: 'documents', op: 'select', error: { code: '08006', message: 'down' } }
    expect(await saveDocument(ctx, { entryId: 'home', id: null, patch: {}, base: {} })).toEqual({ status: 'error', error: 'errors.documents.saveFailed' })
  })

  it('asks to sign in again, instead of redirecting, when the session ended or belongs to another account', async () => {
    const input = { entryId: 'home', id: null, patch: {}, base: {}, userId: EDITOR }
    db.user = null
    expect(await saveDocument(fakeContext(db, cmsConfig), input)).toEqual({ status: 'session', other: null })
    signIn(db, { id: 'someone-else' })
    db.user = { ...db.user!, email: 'otra@acme.test' }
    expect(await saveDocument(fakeContext(db, cmsConfig), input)).toEqual({ status: 'session', other: 'otra@acme.test' })
    expect(db.tables.documents).toHaveLength(0)
  })

  it('still sends a deactivated editor out', async () => {
    signIn(db, { id: EDITOR, active: false })
    await expect(saveDocument(fakeContext(db, cmsConfig), { entryId: 'home', id: null, patch: {}, base: {}, userId: EDITOR })).rejects.toBeInstanceOf(CmsRedirect)
  })
})
