import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import OverviewPage from '../OverviewPage/OverviewPage'

afterEach(cleanup)

describe('OverviewPage', () => {
  it('says everything is fine when there is nothing to solve', () => {
    renderPanel(<OverviewPage drafts={[]} pendingCount={0} latest={null} pages={[]} alerts={[]} />)
    expect(screen.getByText('Todo en orden.')).toBeTruthy()
    expect(screen.getByText('No hay cambios pendientes')).toBeTruthy()
    expect(screen.getByText('Todavía no se publicó nada.')).toBeTruthy()
  })

  it('groups the alerts by kind, each item a link to where it is solved', () => {
    renderPanel(
      <OverviewPage
        drafts={[]}
        pendingCount={2}
        latest={null}
        pages={[]}
        alerts={[
          { code: 'publish', status: 'failed', tone: 'error', href: '/dashboard/publicar' },
          { code: 'incomplete', tone: 'warning', title: 'Casa Sur', fields: ['Foto principal', 'Nombre'], href: '/dashboard/colecciones/projects/p1' },
          { code: 'reference', tone: 'warning', title: 'Eventos', warning: 'Lo usa Blog › Casa, que sigue en el sitio: al publicar va a quedar sin esto.', href: '/dashboard/colecciones/categories/c1' },
          { code: 'stale', tone: 'warning', title: 'Vieja', days: 20, href: '/dashboard/colecciones/posts/d2' }
        ]}
      />
    )
    expect(screen.getByText(/No pudimos actualizar el sitio/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver' }).getAttribute('href')).toBe('/dashboard/publicar')
    expect(screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual([
      '1 contenido no se publica hasta completarlo',
      '1 contenido va a cambiar al publicar',
      '1 contenido oculto sin tocar hace más de 14 días'
    ])
    const incomplete = screen.getByRole('link', { name: 'Casa Sur Falta: Foto principal y Nombre' })
    expect(incomplete.getAttribute('href')).toBe('/dashboard/colecciones/projects/p1')
    expect(incomplete.getAttribute('title')).toBe('Falta: Foto principal y Nombre')
    const reference = screen.getByRole('link', { name: /^Eventos Lo usa Blog › Casa/ })
    expect(reference.getAttribute('href')).toBe('/dashboard/colecciones/categories/c1')
    expect(reference.querySelector('.OverviewAlertGroup__Problem--Full')).not.toBeNull()
    const stale = screen.getByRole('link', { name: 'Vieja Sin cambios hace 20 días' })
    expect(stale.getAttribute('title')).toBe('"Vieja" lleva 20 días sin publicarse. Publicalo o mandalo a la papelera.')
    expect(screen.getByText('2 cambios pendientes de publicar')).toBeTruthy()
  })

  it('shows three items of a group and unfolds the rest in place', () => {
    const incomplete = (n: number) => ({ code: 'incomplete' as const, tone: 'warning' as const, title: `Nota ${n}`, fields: ['Texto'], href: `/dashboard/colecciones/posts/${n}` })
    renderPanel(<OverviewPage drafts={[]} pendingCount={0} latest={null} pages={[]} alerts={[1, 2, 3, 4, 5].map(incomplete)} />)
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('5 contenidos no se publican hasta completarlos')
    expect(screen.getAllByRole('link', { name: /^Nota/ })).toHaveLength(3)
    const toggle = screen.getByRole('button', { name: 'Ver los 5' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(screen.getAllByRole('link', { name: /^Nota/ })).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: 'Ver menos' }))
    expect(screen.getAllByRole('link', { name: /^Nota/ })).toHaveLength(3)
  })

  it('tells who can\'t publish who retries a failure, and only offers the trash for an old draft', () => {
    renderPanel(
      <OverviewPage
        drafts={[]}
        pendingCount={1}
        latest={null}
        pages={[]}
        alerts={[
          { code: 'publish', status: 'failed', tone: 'error', href: '/dashboard/publicar' },
          { code: 'stale', tone: 'warning', title: 'Vieja', days: 20, href: '/dashboard/colecciones/posts/d2' }
        ]}
      />,
      {},
      { role: 'editor', canPublish: false }
    )
    expect(screen.getByText(/Un administrador puede reintentarlo desde Publicar\./)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Vieja Sin cambios hace 20 días' }).getAttribute('title'))
      .toBe('"Vieja" lleva 20 días sin publicarse. Si ya no se va a usar, mandalo a la papelera.')
  })

  it('marks the pages that missing content keeps out of the publication', () => {
    const page = { id: 'home', label: 'Inicio', icon: 'pi-home', path: '/', href: '/dashboard/paginas/home', updatedAt: null, updatedBy: null, uses: [] }
    renderPanel(<OverviewPage drafts={[]} pendingCount={1} latest={null} pages={[{ ...page, status: 'incomplete' }, { ...page, id: 'about', label: 'Estudio', status: 'published' }]} alerts={[]} />)
    expect(screen.getByText('Incompleto')).toBeTruthy()
    expect(screen.getByText('Publicado')).toBeTruthy()
  })

  it('offers a create task for each collection with pages of its own', () => {
    renderPanel(<OverviewPage drafts={[]} pendingCount={0} latest={null} pages={[]} alerts={[]} />)
    expect(screen.getByRole('button', { name: /Crear proyecto/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Crear artículo/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Nueva categoría/ })).toBeNull()
  })
})
