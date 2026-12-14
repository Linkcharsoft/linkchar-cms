import cmsConfig from '@playground/cms.config'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withDefaults } from '../../core/defaults'
import { publishDisplayStatus } from '../../core/publish'
import { mockBuild } from '../../publish/mock'
import { applyBuildEvent, getPendingChanges, getPendingCounts, getPublishCircuit, getPublishHistory, getPublishStatus, publishChanges, retryPublish, triggerBuild } from '../publish'
import { createFakeDb, fakeContext, signIn } from './fakeSupabase'
import type { PublishTargetType } from '../../publish/types'
import type { CmsContextType, DataRecord } from '../context'
import type { FakeDbType } from './fakeSupabase'

const ID = (n: number) => `6f1c3b2a-8888-4c1d-9e0f-${String(n).padStart(12, '0')}`
const NOW = Date.parse('2026-10-16T12:00:00Z')
const MINUTE = 60_000

let db: FakeDbType
let ctx: CmsContextType

const at = (minutesAgo: number) => new Date(NOW - minutesAgo * MINUTE).toISOString()

const logRow = (id: number, values: DataRecord = {}) => ({
  id, requested_by: null, requested_at: at(1), documents_count: 1, removed_count: 0, items: [], build_status: 'pending',
  job_id: null, finished_at: null, error_code: null, error_detail: null, retry_of: null, build_stamp: null, built_at: null, app_id: null,
  branch: null, region: null, commit: null, ...values
})

const target = (trigger: PublishTargetType['trigger']): PublishTargetType => ({ name: 'test', trigger })

const paragraph = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

const completePost = (title: string, slug: string) => withDefaults(cmsConfig, cmsConfig.schema.posts.fields, {
  title: { es: title, en: title },
  slug: { es: slug, en: slug },
  body: { es: paragraph('Hola'), en: paragraph('Hello') }
}) as DataRecord

const document = (n: number, type: string, data: DataRecord, extra: DataRecord = {}) => ({
  id: ID(n), type, key: type === 'posts' ? null : type, slug: null, data, revision: 2, sort_order: 0, visible: true,
  created_at: at(60), updated_at: at(10 - n), updated_by: ID(90), deleted_at: null, ...extra
})

beforeEach(() => {
  db = createFakeDb()
  signIn(db, { id: ID(90), name: 'Ana', can_publish: true })
  db.rpc.author_names = () => ({ data: [{ id: ID(90), name: 'Ana' }], error: null })
  ctx = { ...fakeContext(db, cmsConfig), now: () => new Date(NOW) }
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('getPendingChanges', () => {
  it('lists what the next publish takes, with problems, URL changes and changed sections', async () => {
    const home = withDefaults(cmsConfig, cmsConfig.schema.home.fields, {}) as DataRecord
    const edited = { ...home, services: { ...(home.services as DataRecord), title: { es: 'Nuevo', en: 'New' } } }
    db.tables.documents.push(
      document(1, 'posts', completePost('Casa', 'casa-nueva'), { slug: 'casa-nueva', slugs: { es: 'casa-nueva', en: 'casa-nueva' } }),
      document(2, 'posts', withDefaults(cmsConfig, cmsConfig.schema.posts.fields, {}) as DataRecord),
      document(3, 'home', edited),
      document(4, 'posts', completePost('Vieja', 'vieja'), { slug: 'vieja', deleted_at: at(5) })
    )
    db.tables.published_documents.push(
      { id: ID(1), type: 'posts', key: null, slug: 'casa', data: completePost('Casa', 'casa'), sort_order: 0 },
      { id: ID(3), type: 'home', key: 'home', slug: null, data: home, sort_order: 0 },
      { id: ID(4), type: 'posts', key: null, slug: 'vieja', data: completePost('Vieja', 'vieja'), sort_order: 0 }
    )

    const changes = await getPendingChanges(ctx)
    const byId = Object.fromEntries(changes.map(change => [change.id, change]))

    expect(byId[ID(1)]).toMatchObject({
      entryId: 'posts', action: 'publish', status: 'changed', title: 'Casa', updatedBy: 'Ana', problems: [], missing: [],
      urls: { es: '/blog/casa-nueva', en: '/en/blog/casa-nueva' },
      urlChanges: [{ locale: 'es', from: '/blog/casa', to: '/blog/casa-nueva' }],
      href: `/dashboard/colecciones/posts/${ID(1)}`
    })
    expect(byId[ID(2)]).toMatchObject({ action: 'publish', status: 'new', problems: expect.arrayContaining(['Título', 'URL', 'Texto']) })
    expect(byId[ID(3)]).toMatchObject({ entryLabel: 'Inicio', sections: [{ label: 'Servicios', href: '/dashboard/paginas/home#services' }] })
    expect(byId[ID(4)]).toMatchObject({ action: 'unpublish', href: '/dashboard/papelera' })
  })

  it('names the live document that holds a URL, and whether ticking it frees the URL', async () => {
    db.tables.documents.push(
      document(1, 'posts', completePost('Casa', 'casa'), { slug: 'casa', slugs: { es: 'casa', en: 'house' } }),
      document(2, 'posts', completePost('Casa vieja', 'casa-vieja'), { slug: 'casa-vieja', slugs: { es: 'casa-vieja', en: 'old-house' } }),
      document(3, 'posts', completePost('Loft', 'loft'), { slug: 'loft', slugs: { es: 'loft', en: 'loft' } }),
      document(4, 'posts', completePost('Loft viejo', 'loft-viejo'), { slug: 'loft-viejo', slugs: { es: 'loft-viejo', en: 'old-loft' }, deleted_at: at(5) })
    )
    db.tables.published_documents.push(
      { id: ID(2), type: 'posts', key: null, slug: 'casa', slugs: { es: 'casa', en: 'old-house' }, paths: { es: '/blog/casa', en: '/en/blog/old-house' }, data: completePost('Casa vieja', 'casa'), sort_order: 0 },
      { id: ID(4), type: 'posts', key: null, slug: 'loft', slugs: { es: 'loft', en: 'loft' }, paths: { es: '/blog/loft', en: '/en/blog/loft' }, data: completePost('Loft viejo', 'loft'), sort_order: 0 },
      { id: ID(9), type: 'posts', key: null, slug: 'x', slugs: { es: 'x', en: 'house' }, paths: {}, data: completePost('Vieja sin rutas', 'x'), sort_order: 0 }
    )

    const byId = Object.fromEntries((await getPendingChanges(ctx)).map(change => [change.id, change]))
    expect(byId[ID(1)].urlConflicts).toEqual([
      { locale: 'es', path: '/blog/casa', takenBy: { id: ID(2), name: 'Casa vieja' }, freed: true },
      { locale: 'en', path: '/en/blog/house', takenBy: { id: ID(9), name: 'Vieja sin rutas' }, freed: false }
    ])
    expect(byId[ID(3)].urlConflicts).toEqual([
      { locale: 'es', path: '/blog/loft', takenBy: { id: ID(4), name: 'Loft viejo' }, freed: true },
      { locale: 'en', path: '/en/blog/loft', takenBy: { id: ID(4), name: 'Loft viejo' }, freed: true }
    ])
    expect(byId[ID(2)].urlConflicts).toEqual([])
  })

  it('names what is missing in another language, alt texts of the files in use included', async () => {
    const post = { ...completePost('Casa', 'casa'), title: { es: 'Casa', en: '' }, cover: { es: ID(7) } }
    db.tables.documents.push(document(1, 'posts', post))
    db.tables.media.push({ id: ID(7), alt: { es: 'Fachada' }, caption: {} })

    const [change] = await getPendingChanges(ctx)
    expect(change.missing).toEqual([
      { path: 'title.en', locale: 'en', kind: 'field', label: 'Título (inglés)', href: `/dashboard/colecciones/posts/${ID(1)}?locale=en#title` },
      { path: 'cover', locale: 'en', kind: 'alt', label: 'Texto alternativo de Imagen (inglés)', href: `/dashboard/colecciones/posts/${ID(1)}?locale=en#cover` }
    ])
    expect(change.problems).toEqual(['Título (inglés)', 'Texto alternativo de Imagen (inglés)'])
  })

  it('names the picked items that go out only if they are ticked too', async () => {
    db.tables.documents.push(
      document(1, 'posts', { ...completePost('Casa', 'casa'), author: ID(5) }),
      document(5, 'team', { name: 'Bruno' }, { key: null })
    )
    const [change] = (await getPendingChanges(ctx)).filter(item => item.id === ID(1))
    expect(change.warnings).toEqual([])
    expect(change.pendingRefs).toEqual([{ id: ID(5), name: '"Bruno" (integrante)' }])
  })

  it('warns about picked items that will not be on the site', async () => {
    db.tables.documents.push(
      document(1, 'posts', { ...completePost('Casa', 'casa'), author: ID(5) }),
      document(5, 'team', { name: 'Bruno' }, { key: null, visible: false })
    )
    const [change] = (await getPendingChanges(ctx)).filter(item => item.id === ID(1))
    expect(change.warnings).toEqual(['"Bruno" (integrante) está oculto: no va a aparecer en el sitio.'])
  })

  describe('when an item leaves the site', () => {
    const holds = (row: DataRecord, id: string) => row.id !== id && JSON.stringify(row.data).includes(id)
    const live = (n: number, data: DataRecord) => ({ id: ID(n), type: 'posts', key: null, slug: null, data, sort_order: 0 })
    const removal = async () => (await getPendingChanges(ctx)).find(change => change.id === ID(5))!

    beforeEach(() => {
      db.rpc.document_usage = ({ ids }) => ({
        data: (ids as string[]).flatMap(id => [
          ...db.tables.documents.filter(row => holds(row, id))
            .map(row => ({ target_id: id, document_id: row.id, type: row.type, data: row.data, keys: [], published: false, trashed: row.deleted_at !== null })),
          ...db.tables.published_documents.filter(row => holds(row, id))
            .map(row => ({ target_id: id, document_id: row.id, type: row.type, data: row.data, keys: [], published: true, trashed: false }))
        ]),
        error: null
      })
      const bruno = { name: 'Bruno' }
      db.tables.documents.push(document(5, 'team', bruno, { key: null, deleted_at: at(1) }))
      db.tables.published_documents.push({ id: ID(5), type: 'team', key: null, slug: null, data: bruno, sort_order: 0 })
    })

    it('names the live pages that still pick it', async () => {
      const post = { ...completePost('Casa', 'casa'), author: ID(5) }
      db.tables.documents.push(document(1, 'posts', post))
      db.tables.published_documents.push(live(1, post))
      expect((await removal()).warnings).toEqual(['Lo usa Blog › Casa, que sigue en el sitio: al publicar va a quedar sin esto.'])
    })

    it('says nothing when those pages leave too or go out without it', async () => {
      const post = { ...completePost('Casa', 'casa'), author: ID(5) }
      db.tables.documents.push(
        document(1, 'posts', post, { deleted_at: at(2) }),
        document(2, 'posts', completePost('Otra', 'otra'))
      )
      db.tables.published_documents.push(live(1, post), live(2, { ...completePost('Otra', 'otra'), author: ID(5) }))
      const change = await removal()
      expect(change.warnings).toEqual([])
      expect(change.fixedUsers).toEqual([{ id: ID(2), name: 'Blog › Otra' }])
    })
  })
})

describe('publishChanges', () => {
  beforeEach(() => {
    db.tables.documents.push(document(1, 'posts', completePost('Casa', 'casa'), { slug: 'casa' }))
    db.rpc.publish_site = () => {
      db.tables.publish_log.push(logRow(9))
      return { data: { publishId: 9, published: 1, removed: 0 }, error: null }
    }
  })

  it('refuses editors without permission before touching the database', async () => {
    signIn(db, { id: ID(91), can_publish: false })
    const rpc = vi.fn()
    db.rpc.publish_site = rpc
    expect(await publishChanges(fakeContext(db, cmsConfig), { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: false, error: 'errors.publish.forbidden' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('waits for the previous build before publishing again', async () => {
    db.tables.publish_log.push(logRow(8, { build_status: 'building', requested_at: at(3) }))
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: false, error: 'errors.publish.building' })
    db.tables.publish_log[0].requested_at = at(31)
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toMatchObject({ ok: true })
  })

  it('rejects a selection that changed since it was reviewed', async () => {
    for (const selection of [{ publish: [{ id: ID(1), revision: 1 }], remove: [] }, { publish: [{ id: ID(7), revision: 1 }], remove: [] }, { publish: [], remove: [ID(1)] }]) {
      expect(await publishChanges(ctx, selection)).toEqual({ ok: false, error: 'errors.publish.stale' })
    }
    expect(await publishChanges(ctx, { publish: [], remove: [] })).toEqual({ ok: false, error: 'errors.publish.nothing' })
  })

  it('takes the URLs of each locale from the schema and starts the build', async () => {
    const rpc = vi.fn(db.rpc.publish_site)
    db.rpc.publish_site = rpc
    ctx.publishTarget = target(async () => ({ ok: true, jobId: 'job-1' }))

    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: true, published: 1, removed: 0, buildStatus: 'building' })
    expect(rpc).toHaveBeenCalledWith({
      p_publish: [{ id: ID(1), revision: 2, urls: { es: { prefix: '/blog/', primary: true }, en: { prefix: '/en/blog/', primary: false } } }],
      p_remove: []
    })
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'building', job_id: 'job-1' })
  })

  it('revalidates the running site when the target builds nothing', async () => {
    ctx.publishTarget = { ...target(async () => ({ ok: true, jobId: null })), revalidateOnPublish: true }
    await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })
    expect(ctx.revalidate).toHaveBeenCalledWith('/', 'layout')
  })

  it('refuses a selection that leaves a live URL taken, naming both documents', async () => {
    db.tables.documents[0].slugs = { es: 'casa', en: 'house' }
    db.tables.documents.push(document(2, 'posts', completePost('Casa vieja', 'casa-vieja'), { slug: 'casa-vieja', slugs: { es: 'casa-vieja', en: 'old-house' } }))
    db.tables.published_documents.push({ id: ID(2), type: 'posts', key: null, slug: 'casa', slugs: { es: 'casa', en: 'old-house' }, paths: { es: '/blog/casa', en: '/en/blog/old-house' }, data: completePost('Casa vieja', 'casa'), sort_order: 0 })
    const rpc = vi.fn(db.rpc.publish_site)
    db.rpc.publish_site = rpc

    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: false, error: 'errors.publish.slugTaken', conflicts: [{ id: ID(1), takenBy: ID(2) }] })
    expect(rpc).not.toHaveBeenCalled()

    // Ticked together, the document that moves its URL goes first.
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }, { id: ID(2), revision: 2 }], remove: [] })).toMatchObject({ ok: true, published: 1 })
    expect((rpc.mock.calls[0][0] as { p_publish: { id: string }[] }).p_publish.map(item => item.id)).toEqual([ID(2), ID(1)])
  })

  it('explains database errors with a code the panel translates', async () => {
    db.rpc.publish_site = () => ({ data: null, error: { code: '23505', message: 'dup', details: JSON.stringify({ id: ID(1), takenBy: ID(7), locale: 'es', value: 'casa' }) } })
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: false, error: 'errors.publish.slugTaken', conflicts: [{ id: ID(1), takenBy: ID(7) }] })
    db.rpc.publish_site = () => ({ data: null, error: { code: '23505', message: 'dup', details: 'Key (type, slug)=(posts, casa) already exists.' } })
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: false, error: 'errors.publish.slugTaken', conflicts: undefined })
    db.rpc.publish_site = () => ({ data: null, error: { code: 'XX000', message: 'boom' } })
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toEqual({ ok: false, error: 'errors.publish.failed' })
  })
})

describe('retryPublish', () => {
  const items = [{ id: ID(1), type: 'posts', action: 'publish' }]

  beforeEach(() => {
    db.tables.publish_log.push(
      logRow(3, { requested_at: at(30), build_status: 'success' }),
      logRow(4, { requested_at: at(5), build_status: 'failed', error_code: 'build_failed', items, documents_count: 1 })
    )
  })

  it('builds the latest failed publish again in a row of its own', async () => {
    ctx.publishTarget = target(async () => ({ ok: true, jobId: 'job-2' }))

    expect(await retryPublish(ctx, 4)).toEqual({ ok: true, published: 0, removed: 0, buildStatus: 'building' })
    expect(db.tables.publish_log.find(row => row.id === 5)).toMatchObject({
      retry_of: 4, requested_by: ID(90), documents_count: 1, items, build_status: 'building', job_id: 'job-2'
    })
    expect(db.tables.publish_log.find(row => row.id === 4)).toMatchObject({ build_status: 'failed' })
    expect(db.tables.activity_log).toEqual([expect.objectContaining({ action: 'site.retry', details: { publishId: 5, retryOf: 4 } })])
  })

  it('only retries the latest publish, and only when it failed or was never confirmed', async () => {
    expect(await retryPublish(ctx, 3)).toEqual({ ok: false, error: 'errors.publish.stale' })
    const latest = db.tables.publish_log.find(row => row.id === 4)!
    latest.build_status = 'building'
    expect(await retryPublish(ctx, 4)).toEqual({ ok: false, error: 'errors.publish.stale' })
    latest.error_code = 'target_missing'
    latest.build_status = 'failed'
    expect(await retryPublish(ctx, 4)).toEqual({ ok: false, error: 'errors.publish.stale' })
    expect(db.tables.publish_log).toHaveLength(2)

    latest.build_status = 'building'
    latest.error_code = null
    latest.requested_at = at(31)
    db.tables.publish_log.find(row => row.id === 3)!.requested_at = at(90)
    ctx.publishTarget = target(async () => ({ ok: true, jobId: 'job-3' }))
    expect(await retryPublish(ctx, 4)).toMatchObject({ ok: true, buildStatus: 'building' })
    expect(db.tables.publish_log).toHaveLength(3)
  })

  it('starts one build when two people retry the same publish at once', async () => {
    ctx.publishTarget = target(async () => ({ ok: true, jobId: 'job-2' }))
    const results = await Promise.all([retryPublish(ctx, 4), retryPublish(ctx, 4)])
    expect(results).toEqual(expect.arrayContaining([
      { ok: true, published: 0, removed: 0, buildStatus: 'building' },
      { ok: false, error: 'errors.publish.stale' }
    ]))
    expect(db.tables.publish_log.filter(row => row.retry_of === 4)).toHaveLength(1)
  })

  it('refuses editors without permission', async () => {
    signIn(db, { id: ID(91), can_publish: false })
    expect(await retryPublish(fakeContext(db, cmsConfig), 4)).toEqual({ ok: false, error: 'errors.publish.forbidden' })
    expect(db.tables.publish_log).toHaveLength(2)
  })
})

describe('triggerBuild', () => {
  beforeEach(() => {
    db.tables.publish_log.push(logRow(7))
  })

  it('fails with a code when no publish target is configured', async () => {
    expect(await triggerBuild(ctx, 7)).toBe('failed')
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'failed', error_code: 'target_missing', error_detail: null, finished_at: at(0) })
  })

  it('keeps what the target says went wrong', async () => {
    ctx.publishTarget = target(async () => ({ ok: false, code: 'hook_refused', detail: '500' }))
    expect(await triggerBuild(ctx, 7)).toBe('failed')
    expect(db.tables.publish_log[0]).toMatchObject({ error_code: 'hook_refused', error_detail: '500' })
  })

  it('stores the job, without overwriting an event that arrived first', async () => {
    ctx.publishTarget = target(async ({ report }) => {
      await report({ jobId: 'job-2', status: 'succeeded' })
      return { ok: true, jobId: 'job-2' }
    })
    expect(await triggerBuild(ctx, 7)).toBe('building')
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'success', job_id: 'job-2' })
  })

  it('records the branch of the site that publishes, for the build of that branch to take it', async () => {
    ctx = { ...ctx, siteBranch: 'main', publishTarget: target(async () => ({ ok: true, jobId: null })) }
    expect(await triggerBuild(ctx, 7)).toBe('building')
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'building', branch: 'main' })
    db.tables.publish_log.push(logRow(8))
    expect(await triggerBuild({ ...ctx, siteBranch: null }, 8)).toBe('building')
    expect(db.tables.publish_log[1].branch).toBeNull()
  })

  it('runs the whole cycle with the mock build', async () => {
    vi.useFakeTimers()
    ctx.publishTarget = mockBuild({ result: 'success', seconds: 2 })
    expect(await triggerBuild(ctx, 7)).toBe('building')
    await vi.advanceTimersByTimeAsync(3000)
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'success', job_id: expect.stringMatching(/^mock-/) })
    vi.useRealTimers()
  })
})

describe('applyBuildEvent', () => {
  it('updates the publication that owns the job', async () => {
    db.tables.publish_log.push(logRow(1, { job_id: '41', build_status: 'success' }), logRow(2, { job_id: '42', build_status: 'building' }))
    expect(await applyBuildEvent(ctx, { jobId: '42', status: 'succeeded' })).toBe(true)
    expect(db.tables.publish_log[1]).toMatchObject({ build_status: 'success', error_code: null, finished_at: at(0) })
  })

  it('keeps a finished build when its STARTED event arrives last', async () => {
    db.tables.publish_log.push(logRow(1, { job_id: '42', build_status: 'success', finished_at: at(1) }))
    expect(await applyBuildEvent(ctx, { jobId: '42', status: 'started' })).toBe(true)
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'success', finished_at: at(1) })
  })

  it('assigns an unknown job to the oldest open publication', async () => {
    db.tables.publish_log.push(logRow(3, { requested_at: at(10) }), logRow(4, { requested_at: at(2) }))
    expect(await applyBuildEvent(ctx, { jobId: '43', status: 'started' })).toBe(true)
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'building', job_id: '43' })
    expect(db.tables.publish_log[1].job_id).toBeNull()
  })

  it('ignores open publications older than 30 minutes, which never heard back', async () => {
    db.tables.publish_log.push(logRow(5, { requested_at: at(45) }), logRow(6, { requested_at: at(3) }))
    await applyBuildEvent(ctx, { jobId: '44', status: 'started' })
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'pending', job_id: null })
    expect(db.tables.publish_log[1]).toMatchObject({ build_status: 'building', job_id: '44' })

    db.tables.publish_log = [logRow(5, { requested_at: at(45) })]
    expect(await applyBuildEvent(ctx, { jobId: '45', status: 'succeeded' })).toBe(false)
  })

  it('records failures as a code', async () => {
    db.tables.publish_log.push(logRow(8, { job_id: '46', build_status: 'building' }))
    await applyBuildEvent(ctx, { jobId: '46', status: 'failed' })
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'failed', error_code: 'build_failed' })
  })

  it('marks a cancelled build as failed with its own reason', async () => {
    db.tables.publish_log.push(logRow(5, { job_id: '48', build_status: 'building' }))
    expect(await applyBuildEvent(ctx, { jobId: '48', status: 'cancelled' })).toBe(true)
    expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'failed', error_code: 'build_cancelled', finished_at: at(0) })
  })

  it('ignores events nobody is waiting for', async () => {
    db.tables.publish_log.push(logRow(9, { job_id: '47', build_status: 'success' }))
    expect(await applyBuildEvent(ctx, { jobId: '99', status: 'succeeded' })).toBe(false)
  })
})

describe('getPendingCounts', () => {
  it('tells the changes ready to go out from the incomplete ones, as the publish screen does', async () => {
    const home = withDefaults(cmsConfig, cmsConfig.schema.home.fields, {}) as DataRecord
    db.tables.documents.push(
      document(1, 'posts', completePost('Casa', 'casa'), { slug: 'casa', slugs: { es: 'casa', en: 'casa' } }),
      document(2, 'posts', withDefaults(cmsConfig, cmsConfig.schema.posts.fields, {}) as DataRecord),
      document(3, 'home', home),
      document(4, 'posts', completePost('Vieja', 'vieja'), { slug: 'vieja', deleted_at: at(5) })
    )
    db.tables.published_documents.push({ id: ID(4), type: 'posts', key: null, slug: 'vieja', data: completePost('Vieja', 'vieja'), sort_order: 0 })

    const changes = await getPendingChanges(ctx)
    const ready = changes.filter(change => change.action === 'unpublish' || change.problems.length === 0).length
    const incomplete = changes.length - ready
    expect(incomplete).toBeGreaterThan(0)
    expect(await getPendingCounts(ctx)).toEqual({ ready, incomplete })
    expect(await getPublishStatus(ctx)).toEqual({ latest: null, counts: { ready, incomplete } })
  })
})

describe('publish targets', () => {
  it('report through the context logger', async () => {
    db.tables.publish_log.push(logRow(1))
    ctx = { ...ctx, publishTarget: target(async ({ logger }) => { logger.error('[test] hook noted'); return { ok: true, jobId: null } }) }
    expect(await triggerBuild(ctx, 1)).toBe('building')
    expect(ctx.logger.error).toHaveBeenCalledWith('[test] hook noted')
  })
})

describe('getPublishHistory', () => {
  const asAdmin = () => signIn(db, { id: ID(90), name: 'Ana', role: 'admin' })

  it('names who published and each item, and leaves purged ones without a title', async () => {
    asAdmin()
    db.tables.documents.push(document(1, 'posts', completePost('Casa', 'casa')))
    db.tables.publish_log.push(logRow(1, {
      requested_by: ID(90), build_status: 'failed', error_code: 'hook_refused', error_detail: '503',
      items: [{ id: ID(1), type: 'posts', action: 'publish' }, { id: ID(8), type: 'posts', action: 'unpublish' }]
    }))
    expect(await getPublishHistory(ctx)).toEqual([expect.objectContaining({
      requestedBy: 'Ana', errorCode: 'hook_refused', errorDetail: '503',
      items: [{ id: ID(1), action: 'publish', title: 'Casa' }, { id: ID(8), action: 'unpublish', title: null }]
    })])
  })

  it('marks the publishes of the simulated build', async () => {
    asAdmin()
    db.tables.publish_log.push(logRow(1, { build_status: 'success', job_id: 'mock-1700000000' }), logRow(2, { build_status: 'success', job_id: '42' }))
    expect((await getPublishHistory(ctx)).map(record => [record.id, record.simulated])).toEqual([[1, true], [2, false]])
  })

  it('links the Amplify deployment the build reported', async () => {
    asAdmin()
    db.tables.publish_log.push(logRow(1, { build_status: 'success', job_id: '7', app_id: 'd1abc', branch: 'main', region: 'us-east-1' }), logRow(2, { build_status: 'success', job_id: '8' }))
    expect((await getPublishHistory(ctx)).map(record => record.consoleUrl))
      .toEqual(['https://us-east-1.console.aws.amazon.com/amplify/apps/d1abc/branches/main/deployments/7', null])
  })

  it('marks a failure fixed by a later successful build of the same branch', async () => {
    db.tables.publish_log.push(
      logRow(1, { build_status: 'failed', error_code: 'build_failed', branch: 'main', requested_at: at(30) }),
      logRow(2, { build_status: 'failed', error_code: 'build_failed', branch: 'main', requested_at: at(20) }),
      logRow(3, { build_status: 'success', branch: 'preview', requested_at: at(15) }),
      logRow(4, { build_status: 'success', branch: 'main', requested_at: at(10) })
    )
    const records = await getPublishHistory(ctx)
    expect(Object.fromEntries(records.map(record => [record.id, record.resolvedAt]))).toEqual({ 1: at(10), 2: at(10), 3: null, 4: null })
  })

  it('keeps the build log, the job and the simulated mark from editors, publishers included', async () => {
    db.tables.publish_log.push(logRow(1, { build_status: 'failed', error_code: 'build_failed', error_detail: 'npm ERR!', job_id: 'mock-1', app_id: 'd1abc', branch: 'main', region: 'us-east-1' }))
    expect(await getPublishHistory(ctx)).toEqual([expect.objectContaining({ errorCode: 'build_failed', errorDetail: null, consoleUrl: null, simulated: false })])
  })

  describe('when a build reported its end', () => {
    const site = (stamp: string | null, status = 200) => vi.fn(async () => (stamp ? Response.json({ stamp }, { status }) : new Response('', { status })))

    beforeEach(() => {
      db.tables.publish_log.push(logRow(1, { build_status: 'built', job_id: '7', build_stamp: 'd1.main.7', built_at: at(2) }))
    })

    it('confirms the publish once the site serves the stamp of its build', async () => {
      const fetch = site('d1.main.7')
      const [record] = await getPublishHistory({ ...ctx, fetch })
      expect(fetch).toHaveBeenCalledWith('http://localhost:3100/api/cms/build-status', expect.objectContaining({ cache: 'no-store' }))
      expect(record).toMatchObject({ buildStatus: 'success', builtAt: at(2), finishedAt: at(0) })
      expect(db.tables.publish_log[0]).toMatchObject({ build_status: 'success', finished_at: at(0) })
    })

    it('keeps waiting while the site serves another build, says nothing, or cannot be reached', async () => {
      for (const fetch of [site('d1.main.6'), site(null, 500), vi.fn(async () => { throw new Error('down') })]) {
        expect((await getPublishHistory({ ...ctx, fetch }))[0].buildStatus).toBe('built')
      }
      expect(db.tables.publish_log[0].build_status).toBe('built')
    })

    it('confirms a built publish the site serves however late the log is read, and never asks for a build without a stamp', async () => {
      const fetch = site('d1.main.7')
      expect((await getPublishHistory({ ...ctx, fetch, now: () => new Date(NOW + 31 * MINUTE) }))[0]).toMatchObject({ buildStatus: 'success', finishedAt: new Date(NOW + 31 * MINUTE).toISOString() })
      Object.assign(db.tables.publish_log[0], { build_status: 'built', build_stamp: null, finished_at: null })
      fetch.mockClear()
      await getPublishHistory({ ...ctx, fetch })
      expect(fetch).not.toHaveBeenCalled()
    })

    it('confirms from the circuit check too, and counts the result as a real build', async () => {
      expect(await getPublishCircuit({ ...ctx, fetch: site('d1.main.7') })).toBe('confirmed')
      expect(db.tables.publish_log[0].build_status).toBe('success')
    })

    it('closes an open publish nothing confirmed in 30 minutes, which keeps reading as unconfirmed', async () => {
      db.tables.publish_log.push(logRow(2, { build_status: 'building', requested_at: at(31) }), logRow(3, { build_status: 'building', requested_at: at(29) }))
      db.tables.publish_log[0].built_at = at(31)
      const records = await getPublishHistory({ ...ctx, fetch: site('other') })
      expect(records.map(record => [record.id, record.buildStatus, record.errorCode])).toEqual([[1, 'failed', 'unconfirmed'], [3, 'building', null], [2, 'failed', 'unconfirmed']])
      expect(publishDisplayStatus(records[0], NOW)).toBe('unconfirmed')
      expect(db.tables.publish_log[1]).toMatchObject({ build_status: 'failed', error_code: 'unconfirmed', finished_at: at(0) })
      expect(await getPublishCircuit({ ...ctx, fetch: site('other') })).toBe('unconfirmed')
      expect(await retryPublish({ ...ctx, fetch: site('other') }, 2)).toEqual({ ok: false, error: 'errors.publish.stale' })
    })

    it('blocks the next publish while the site deploys', async () => {
      expect(await publishChanges({ ...ctx, fetch: site('d1.main.6') }, { publish: [], remove: [] })).toEqual({ ok: false, error: 'errors.publish.building' })
    })
  })
})

describe('getPublishCircuit', () => {
  it('counts a success only when a real build reported it', async () => {
    expect(await getPublishCircuit(ctx)).toBe('unused')
    db.tables.publish_log.push(logRow(1, { build_status: 'success', job_id: 'mock-1' }), logRow(2, { build_status: 'failed', error_code: 'target_missing' }))
    expect(await getPublishCircuit(ctx)).toBe('unconfirmed')
    db.tables.publish_log.push(logRow(3, { build_status: 'success', job_id: null }))
    expect(await getPublishCircuit(ctx)).toBe('unconfirmed')
    db.tables.publish_log.push(logRow(4, { build_status: 'success', job_id: '42' }))
    expect(await getPublishCircuit(ctx)).toBe('confirmed')
  })
})

describe('files replaced in Media', () => {
  const replacedFile = (n: number, values: DataRecord = {}) => ({
    id: ID(n), path: `blog/2026/${ID(n)}.webp`, filename: `obra-0${n}-v2.jpg`, folder: 'blog', alt: { es: 'Obra' }, caption: {}, mime: 'image/webp', size: 380,
    width: 1600, height: 1200, focal_x: null, focal_y: null, blur_data_url: null, duration: null, poster_id: null, created_at: at(600), deleted_at: null,
    replaced_at: at(5), replaced_by: ID(90), ...values
  })
  const inHome = { document_id: ID(60), type: 'home', data: {}, keys: ['hero'], published: true, trashed: false }

  beforeEach(() => {
    db.tables.media.push(replacedFile(30), replacedFile(31))
    db.rpc.media_usage = ({ ids }) => ({ data: (ids as string[]).filter(id => id === ID(30)).map(id => ({ media_id: id, ...inHome })), error: null })
  })

  it('count as a change the next publish takes when something uses them', async () => {
    expect(await getPendingCounts(ctx)).toEqual({ ready: 1, incomplete: 0 })
  })

  it('publish on their own, recording the files in the log and the activity', async () => {
    ctx.publishTarget = target(async () => ({ ok: true, jobId: 'job-7' }))
    expect(await publishChanges(ctx, { publish: [], remove: [] })).toEqual({ ok: true, published: 0, removed: 0, buildStatus: 'building' })
    expect(db.tables.publish_log).toEqual([expect.objectContaining({ requested_by: ID(90), documents_count: 0, items: [], media: [{ id: ID(30), name: 'obra-030-v2.jpg' }], build_status: 'building', job_id: 'job-7' })])
    expect(db.tables.activity_log).toEqual([expect.objectContaining({ action: 'site.publish', details: { publishId: 1, published: 0, removed: 0, redirects: 0, replaced: 1 } })])
    expect((await getPublishHistory(ctx))[0]).toMatchObject({ published: 0, replaced: [{ id: ID(30), name: 'obra-030-v2.jpg' }] })
  })

  it('go out with a publish of documents too', async () => {
    db.tables.documents.push(document(1, 'posts', completePost('Casa', 'casa'), { slug: 'casa' }))
    db.rpc.publish_site = () => {
      db.tables.publish_log.push(logRow(9))
      db.tables.activity_log.push({ id: 1, action: 'site.publish', details: { publishId: 9, published: 1, removed: 0, redirects: 0 } })
      return { data: { publishId: 9, published: 1, removed: 0, redirects: 0 }, error: null }
    }
    expect(await publishChanges(ctx, { publish: [{ id: ID(1), revision: 2 }], remove: [] })).toMatchObject({ ok: true, published: 1 })
    expect(db.tables.publish_log[0].media).toEqual([{ id: ID(30), name: 'obra-030-v2.jpg' }])
    expect(db.tables.activity_log[0].details).toEqual({ publishId: 9, published: 1, removed: 0, redirects: 0, replaced: 1 })
  })

  it('stop counting once a publish asked after them is live', async () => {
    db.tables.publish_log.push(logRow(2, { requested_at: at(2), build_status: 'success' }))
    expect(await getPendingCounts(ctx)).toEqual({ ready: 0, incomplete: 0 })
    expect(await publishChanges(ctx, { publish: [], remove: [] })).toEqual({ ok: false, error: 'errors.publish.nothing' })
  })

  it('go with a retry, which builds the site again', async () => {
    db.tables.publish_log.push(logRow(4, { requested_at: at(3), build_status: 'failed', error_code: 'build_failed' }))
    ctx.publishTarget = target(async () => ({ ok: true, jobId: 'job-8' }))
    expect(await retryPublish(ctx, 4)).toMatchObject({ ok: true })
    expect(db.tables.publish_log.find(row => row.id === 5)!.media).toEqual([{ id: ID(30), name: 'obra-030-v2.jpg' }])
  })
})
