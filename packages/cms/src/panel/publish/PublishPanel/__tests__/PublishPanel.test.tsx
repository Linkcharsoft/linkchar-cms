import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../../__tests__/render'
import PublishPanel from '../PublishPanel'
import type { ReplacedMediaType } from '../../../../server/media'
import type { PendingChangeType, PublishRecordType } from '../../../../server/publish'

vi.mock('next/navigation', async importOriginal => ({ ...await importOriginal<object>(), useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
const notify = vi.hoisted(() => vi.fn())
vi.mock('../../../providers/notify', () => ({ useNotify: () => notify }))
// The confirmation dialog lives in the panel providers; here accepting is immediate.
vi.mock('../../../primitives/ConfirmAction/ConfirmAction', () => ({ useConfirm: () => ({ accept }: { accept: () => void }) => accept() }))

const change = (overrides: Partial<PendingChangeType>): PendingChangeType => ({
  id: 'a',
  entryId: 'posts',
  entryLabel: 'Posts',
  title: 'Hola',
  href: '/dashboard/colecciones/posts/a',
  action: 'publish',
  status: 'new',
  revision: 1,
  updatedAt: '2026-10-01T12:00:00Z',
  updatedBy: null,
  missing: [],
  problems: [],
  urls: {},
  urlChanges: [],
  sections: [],
  warnings: [],
  pendingRefs: [],
  fixedUsers: [],
  urlConflicts: [],
  ...overrides
})

const missingTitle = { path: 'title.es', locale: 'es', kind: 'field' as const, label: 'Título', href: '/dashboard/colecciones/posts/b#title' }

const EDITOR = { role: 'editor' as const, canPublish: false }

const PUBLISHER = { role: 'editor' as const, canPublish: true }

const record: PublishRecordType = {
  id: 1,
  requestedAt: '2026-10-01T12:00:00Z',
  requestedBy: 'Ana',
  published: 2,
  removed: 0,
  buildStatus: 'failed',
  builtAt: null,
  finishedAt: '2026-10-01T12:05:00Z',
  consoleUrl: null,
  errorCode: 'hook_refused',
  errorDetail: 'HTTP 403',
  retryOf: null,
  simulated: false,
  items: [{ id: 'a', title: null, action: 'publish' }]
}

const replacedFile: ReplacedMediaType = {
  id: 'm6',
  filename: 'obra-06-v2.jpg',
  mime: 'image/webp',
  url: 'http://127.0.0.1:54421/obra.webp',
  posterUrl: null,
  places: ['Casa Patio', 'Inicio', 'Loft', 'Estudio'],
  replacedAt: '2026-12-14T13:20:00Z',
  replacedBy: 'Ana'
}

afterEach(cleanup)

describe('PublishPanel', () => {
  it('counts only complete changes and leaves incomplete ones out', () => {
    renderPanel(<PublishPanel
      changes={[change({ id: 'a' }), change({ id: 'b', status: 'changed', problems: ['Título'], missing: [missingTitle] })]}
      history={[]}
    />)
    expect(screen.getByText('1 cambio listo para publicar · 1 incompleto.')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Publicar cambios \(1\)/ })).toBeTruthy()
    expect(screen.getByText((_, element) => element?.textContent === 'No se publica hasta completar: Título.' && element.tagName === 'SPAN')).toBeTruthy()
  })

  it('links each missing field to the editor in its language, once per label', () => {
    const english = { path: 'title.en', locale: 'en', kind: 'field' as const, label: 'Título (inglés)', href: '/dashboard/colecciones/posts/b?locale=en#title' }
    renderPanel(<PublishPanel
      changes={[change({ id: 'b', problems: ['Título', 'Título (inglés)'], missing: [missingTitle, english, { ...english, path: 'title.en.0' }] })]}
      history={[]}
    />)
    expect(screen.getByRole('link', { name: 'Título (inglés)' }).getAttribute('href')).toBe('/dashboard/colecciones/posts/b?locale=en#title')
    expect(screen.getAllByRole('link', { name: /^Título/ })).toHaveLength(2)
  })

  it('shows who can\'t publish a list to read: no checkboxes or publish button, and what is ready tagged', () => {
    const changes = [
      change({ id: 'a', title: 'Casa', status: 'new' }),
      change({ id: 'b', title: 'Lago', status: 'new', problems: ['Título'], missing: [missingTitle] }),
      change({ id: 'c', title: 'Bosque', status: 'new' })
    ]
    renderPanel(<PublishPanel changes={changes} history={[]} />, {}, EDITOR)
    expect(screen.queryByRole('button', { name: /Publicar/ })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Marcar todos' })).toBeNull()
    expect(screen.getByText(/Podés editar, pero no publicar/)).toBeTruthy()
    expect(screen.getAllByText('Listo para publicar')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Lago' }).closest('li')?.textContent).not.toContain('Listo para publicar')
    expect(screen.getByRole('link', { name: 'Título' })).toBeTruthy()
  })

  it('holds the publish button while the previous build runs', () => {
    const building = { ...record, buildStatus: 'building' as const, requestedAt: new Date(Date.now() - 3 * 60_000).toISOString(), errorCode: null, errorDetail: null }
    renderPanel(<PublishPanel changes={[change({})]} history={[building]} />)
    expect(screen.getByRole('button', { name: /Publicar cambios/ }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('status').textContent).toContain('hace 3 minutos')
  })

  it('shows build errors by code with their detail', () => {
    renderPanel(<PublishPanel changes={[]} history={[record]} />)
    expect(screen.getByText('Todo lo que está en el panel ya está en el sitio.')).toBeTruthy()
    expect(screen.getByText('Motivo: El servicio que actualiza el sitio rechazó el pedido. Avisá a soporte: reintentar no lo resuelve.')).toBeTruthy()
    expect(screen.getByText('Para soporte').closest('details')?.textContent).toContain('HTTP 403')
    expect(screen.getByText('Contenido eliminado')).toBeTruthy()
    cleanup()

    renderPanel(<PublishPanel changes={[]} history={[{ ...record, consoleUrl: 'https://console.example/job/1' }]} />, {}, PUBLISHER)
    expect(screen.getByText(/Motivo:/)).toBeTruthy()
    expect(screen.queryByText('Para soporte')).toBeNull()
    expect(screen.queryByText(/HTTP 403/)).toBeNull()
    expect(screen.queryByRole('link', { name: /registro técnico/ })).toBeNull()
  })

  it('asks to retry right here, not "from Publish", inside Publish', () => {
    renderPanel(<PublishPanel changes={[]} history={[record]} />)
    expect(screen.getByText(/Reintentalo; si vuelve a fallar, avisá a soporte\./)).toBeTruthy()
    expect(screen.queryByText(/Reintentá desde Publicar/)).toBeNull()
  })

  it('tells who can\'t publish that an administrator can retry a failure', () => {
    renderPanel(<PublishPanel changes={[]} history={[record]} />, {}, EDITOR)
    expect(screen.getByText(/Un administrador puede reintentarlo desde Publicar/)).toBeTruthy()
    expect(screen.queryByText(/Reintentá desde Publicar/)).toBeNull()
  })

  it('greys out a failure that was retried and says how the retry went', () => {
    const retry = { ...record, id: 2, retryOf: 1, buildStatus: 'success' as const, requestedAt: '2026-10-01T12:30:00Z', errorCode: null, errorDetail: null }
    renderPanel(<PublishPanel changes={[]} history={[retry, record]} />)
    expect(screen.getByText(/Se resolvió con el reintento de las \d{2}:\d{2}\./)).toBeTruthy()
    expect(screen.queryByText(/Motivo:/)).toBeNull()
    expect(screen.queryByText('Para soporte')).toBeNull()
    expect(screen.getByText('Falló la publicación').closest('[data-pc-name=tag]')?.className).toContain('secondary')
    cleanup()

    renderPanel(<PublishPanel changes={[]} history={[{ ...retry, buildStatus: 'failed' as const, errorCode: 'hook_refused' }, record]} />)
    expect(screen.getByText(/Se reintentó a las \d{2}:\d{2}: el resultado está arriba\./)).toBeTruthy()
    expect(screen.getAllByText(/Motivo:/)).toHaveLength(1)
  })

  it('greys out a failure a later publish already fixed, and a retry still speaks first', () => {
    const later = { ...record, id: 3, retryOf: null, buildStatus: 'success' as const, requestedAt: '2026-10-01T13:00:00Z', errorCode: null, errorDetail: null }
    renderPanel(<PublishPanel changes={[]} history={[later, { ...record, resolvedAt: later.requestedAt }]} />)
    expect(screen.getByText(/Se resolvió con la publicación de las \d{2}:\d{2}\./)).toBeTruthy()
    expect(screen.queryByText(/Motivo:/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
    expect(screen.getByText('Falló la publicación').closest('[data-pc-name=tag]')?.className).toContain('secondary')
    cleanup()

    const retry = { ...record, id: 2, retryOf: 1, buildStatus: 'success' as const, requestedAt: '2026-10-01T12:30:00Z', errorCode: null, errorDetail: null }
    renderPanel(<PublishPanel changes={[]} history={[later, retry, { ...record, resolvedAt: retry.requestedAt }]} />)
    expect(screen.getByText(/Se resolvió con el reintento/)).toBeTruthy()
    expect(screen.queryByText(/Se resolvió con la publicación/)).toBeNull()
  })

  it('retries the latest failed publish', async () => {
    const retryPublish = vi.fn(async () => ({ ok: true as const, published: 0, removed: 0, buildStatus: 'building' as const }))
    const older = { ...record, id: 0, requestedAt: '2026-09-30T12:00:00Z' }
    renderPanel(<PublishPanel changes={[]} history={[record, older]} />, { actions: { retryPublish } as never })

    const buttons = screen.getAllByRole('button', { name: 'Reintentar' })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0])
    await waitFor(() => expect(retryPublish).toHaveBeenCalledWith(1))
  })

  it('gives the retry button back and says why when the retry never reaches the server', async () => {
    const retryPublish = vi.fn(async () => { throw new TypeError('Failed to fetch') })
    renderPanel(<PublishPanel changes={[]} history={[record]} />, { actions: { retryPublish } as never })
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'No pudimos conectarnos. Revisá tu conexión y volvé a intentar.' })))
    expect((screen.getByRole('button', { name: 'Reintentar' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('publishes without a connection: the button comes back and the connection error shows', async () => {
    const publishChanges = vi.fn(async () => { throw new TypeError('Failed to fetch') })
    renderPanel(<PublishPanel changes={[change({ id: 'a', title: 'Casa' })]} history={[]} />, { actions: { publishChanges } as never })
    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios \(1\)/ }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', summary: 'No se publicó', detail: 'No pudimos conectarnos. Revisá tu conexión y volvé a intentar.' })))
    expect((screen.getByRole('button', { name: /Publicar cambios \(1\)/ }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('publishes only the ticked changes and shows what leaving one out means', async () => {
    const publishChanges = vi.fn(async () => ({ ok: true as const, published: 1, removed: 0, buildStatus: 'building' as const }))
    renderPanel(<PublishPanel
      changes={[
        change({ id: 'a', title: 'Casa', pendingRefs: [{ id: 'c', name: '"Reseñas" (categoría)' }] }),
        change({ id: 'c', title: 'Reseñas', entryLabel: 'Categorías' }),
        change({ id: 'b', title: 'Rota', status: 'changed', problems: ['Título'], missing: [missingTitle] })
      ]}
      history={[]}
    />, { actions: { publishChanges } as never })

    expect(screen.getAllByRole('checkbox').filter(box => !(box as HTMLInputElement).disabled)).toHaveLength(2)
    const blocked = screen.getByLabelText('Incluir "Rota" en esta publicación') as HTMLInputElement
    expect(blocked.disabled).toBe(true)
    expect(document.getElementById(blocked.getAttribute('aria-describedby')!)?.textContent).toMatch(/No se publica hasta completar: Título/)
    expect(screen.getByRole('button', { name: /Publicar cambios \(2\)/ })).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Incluir "Reseñas" en esta publicación'))
    expect(screen.getByRole('button', { name: /Publicar cambios \(1\)/ })).toBeTruthy()
    expect(screen.getByText('"Reseñas" (categoría) no está marcado para publicar: no va a aparecer en el sitio.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios \(1\)/ }))
    await waitFor(() => expect(publishChanges).toHaveBeenCalledWith({ publish: [{ id: 'a', revision: 1 }], remove: [] }))
  })

  it('keeps a change whose URL is live on another document out, and points at both after a failed publish', async () => {
    const stuck = { locale: 'es', path: '/blog/casa', takenBy: { id: 'live', name: 'Casa vieja' }, freed: false }
    const publishChanges = vi.fn(async () => ({ ok: false as const, error: 'errors.publish.slugTaken' as const, conflicts: [{ id: 'b', takenBy: 'c' }] }))
    renderPanel(<PublishPanel
      changes={[change({ id: 'a', title: 'Casa', urlConflicts: [stuck] }), change({ id: 'b', title: 'Loft' }), change({ id: 'c', title: 'Loft viejo', status: 'changed' })]}
      history={[]}
    />, { actions: { publishChanges } as never })
    expect(screen.getByText('La URL /blog/casa la usa "Casa vieja" en el sitio. Cambiá la URL de uno de los dos.')).toBeTruthy()
    const blocked = screen.getByLabelText('Incluir "Casa" en esta publicación') as HTMLInputElement
    expect(blocked.disabled).toBe(true)
    expect(document.getElementById(blocked.getAttribute('aria-describedby')!)?.textContent).toMatch(/La URL \/blog\/casa la usa/)

    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios \(2\)/ }))
    await waitFor(() => expect(publishChanges).toHaveBeenCalled())
    await waitFor(() => expect(document.querySelectorAll('.PublishPanel__Item--Conflict')).toHaveLength(2))
  })

  it('needs at least one ticked change', () => {
    renderPanel(<PublishPanel changes={[change({ id: 'a', title: 'Casa' })]} history={[]} />)
    fireEvent.click(screen.getByLabelText('Incluir "Casa" en esta publicación'))
    expect(screen.getByRole('button', { name: /Publicar cambios/ }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByText('Marcá al menos un cambio para publicar.')).toBeTruthy()
  })

  it('offers no retry without permission, and marks a retry in the history', () => {
    renderPanel(<PublishPanel changes={[]} history={[{ ...record, id: 2, retryOf: 1 }]} />, {}, EDITOR)
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
    expect(screen.getByText('Reintento')).toBeTruthy()
  })

  it('offers the retry for an unconfirmed build but not when no target is configured', () => {
    const unconfirmed = { ...record, buildStatus: 'building' as const, requestedAt: new Date(Date.now() - 45 * 60_000).toISOString(), errorCode: null, errorDetail: null }
    renderPanel(<PublishPanel changes={[]} history={[unconfirmed]} activityHref='/dashboard/actividad?accion=publishing' />)
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
    expect(screen.getByText('Sin confirmar')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver todas en Actividad' }).getAttribute('href')).toBe('/dashboard/actividad?accion=publishing')
    cleanup()

    renderPanel(<PublishPanel changes={[]} history={[{ ...record, errorCode: 'target_missing' }]} />)
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
    cleanup()

    const building = { ...unconfirmed, requestedAt: new Date(Date.now() - 7 * 60_000).toISOString() }
    renderPanel(<PublishPanel changes={[]} history={[building]} />)
    expect(screen.getByText('Publicando · hace 7 min')).toBeTruthy()
  })

  it('marks simulated publishes and warns that no real build ever reported back, only to the technical roles', () => {
    const simulated = { ...record, buildStatus: 'success' as const, errorCode: null, errorDetail: null, simulated: true }
    renderPanel(<PublishPanel changes={[]} history={[simulated]} circuit='unconfirmed' />)
    expect(screen.getByText('Prueba')).toBeTruthy()
    expect(screen.getByText(/Todavía no recibimos ninguna confirmación del sitio/)).toBeTruthy()
    cleanup()

    renderPanel(<PublishPanel changes={[]} history={[simulated]} circuit='unconfirmed' />, {}, PUBLISHER)
    expect(screen.queryByText('Prueba')).toBeNull()
    expect(screen.queryByText(/Todavía no recibimos ninguna confirmación/)).toBeNull()
    cleanup()

    renderPanel(<PublishPanel changes={[]} history={[{ ...simulated, simulated: false }]} circuit='confirmed' />)
    expect(screen.queryByText('Prueba')).toBeNull()
    expect(screen.queryByText(/Todavía no recibimos ninguna confirmación/)).toBeNull()
  })

  it('lists replaced files without checkboxes and lets them go out on their own', async () => {
    const publishChanges = vi.fn(async () => ({ ok: true as const, published: 0, removed: 0, buildStatus: 'building' as const }))
    renderPanel(<PublishPanel changes={[]} replaced={[replacedFile]} history={[]} />, { actions: { publishChanges } as never })
    expect(screen.getByText('Archivos reemplazados')).toBeTruthy()
    expect(screen.getByText(/salen con la próxima publicación/)).toBeTruthy()
    expect(screen.getByText(/^Se usa en Casa Patio, Inicio y 2 más · Ana · /)).toBeTruthy()
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByText('Marcá al menos un cambio para publicar.')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Publicar cambios \(1\)/ }))
    await waitFor(() => expect(publishChanges).toHaveBeenCalledWith({ publish: [], remove: [] }))
  })

  it('counts replaced files on top of the ticked changes', () => {
    renderPanel(<PublishPanel changes={[change({ id: 'a', title: 'Casa' })]} replaced={[replacedFile]} history={[]} />)
    expect(screen.getByRole('button', { name: /Publicar cambios \(2\)/ })).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Incluir "Casa" en esta publicación'))
    expect(screen.getByRole('button', { name: /Publicar cambios \(1\)/ }).hasAttribute('disabled')).toBe(false)
  })

  it('names the replaced files of a publish in its history', () => {
    renderPanel(<PublishPanel changes={[]} history={[{ ...record, buildStatus: 'success', errorCode: null, errorDetail: null, published: 0, items: [], replaced: [{ id: 'm6', name: 'obra-06-v2.jpg' }] }]} />)
    expect(screen.getByText('1 archivo reemplazado')).toBeTruthy()
    expect(screen.queryByText(/0 contenidos/)).toBeNull()
  })
})
