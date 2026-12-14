import { cleanup, screen } from '@testing-library/react'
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

  it('writes each alert in the panel language and links to where it is solved', () => {
    renderPanel(
      <OverviewPage
        drafts={[]}
        pendingCount={2}
        latest={null}
        pages={[]}
        alerts={[
          { code: 'publish', status: 'failed', tone: 'error', href: '/dashboard/publicar' },
          { code: 'incomplete', tone: 'warning', title: 'Casa Sur', fields: ['Foto principal', 'Nombre'], href: '/dashboard/colecciones/projects/p1' },
          { code: 'stale', tone: 'warning', title: 'Vieja', days: 20, href: '/dashboard/colecciones/posts/d2' }
        ]}
      />
    )
    expect(screen.getByText(/No pudimos actualizar el sitio/)).toBeTruthy()
    expect(screen.getByText('"Casa Sur" no se publica hasta completar: Foto principal y Nombre.')).toBeTruthy()
    expect(screen.getByText('"Vieja" lleva 20 días sin publicarse. Publicalo o mandalo a la papelera.')).toBeTruthy()
    expect(screen.getByText('2 cambios pendientes de publicar')).toBeTruthy()
    expect(screen.getAllByRole('link', { name: 'Ver' }).map(link => link.getAttribute('href')))
      .toEqual(['/dashboard/publicar', '/dashboard/colecciones/projects/p1', '/dashboard/colecciones/posts/d2'])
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
    expect(screen.getByText('"Vieja" lleva 20 días sin publicarse. Si ya no se va a usar, mandalo a la papelera.')).toBeTruthy()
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
