import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import MediaDetails from '../MediaDetails/MediaDetails'
import type { MediaItemType } from '../../../core/media'
import type { MediaUsageType } from '../../../server/media'

const item: MediaItemType = {
  id: '00000000-0000-4000-8000-000000000001', path: '1.pdf', url: 'http://127.0.0.1:54421/1.pdf', filename: 'ficha.pdf', folder: 'sitio',
  alt: { es: 'Ficha' }, caption: {}, mime: 'application/pdf', size: 10, width: null, height: null, focalX: null, focalY: null, blurDataUrl: null,
  duration: null, posterId: null, posterUrl: null,
  createdAt: '2026-10-01T12:00:00Z', deletedAt: null
}

const deferred = <T,>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => { resolve = res })
  return { promise, resolve }
}

afterEach(cleanup)

const trashButton = () => screen.getByRole('button', { name: 'Papelera' }) as HTMLButtonElement

describe('MediaDetails', () => {
  it('says when it could not find out where the file is used, and lets the server decide about the trash', async () => {
    const getMediaUsage = vi.fn<() => Promise<MediaUsageType[]>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([])
    renderPanel(<MediaDetails item={item} canPurge onChanged={vi.fn()} onRemoved={vi.fn()} onHide={vi.fn()} />, { actions: { getMediaUsage } as never })
    expect(await screen.findByText('No pudimos ver dónde se usa.')).toBeTruthy()
    expect(trashButton().disabled).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('No se usa en ningún contenido.')).toBeTruthy()
  })

  it('locks the trash button while the move is in flight', async () => {
    const move = deferred<{ ok: true }>()
    const onRemoved = vi.fn()
    renderPanel(
      <MediaDetails item={item} canPurge={false} onChanged={vi.fn()} onRemoved={onRemoved} onHide={vi.fn()} />,
      { actions: { getMediaUsage: async () => [], trashMedia: () => move.promise } as never }
    )
    await waitFor(() => expect(trashButton().disabled).toBe(false))
    fireEvent.click(trashButton())
    expect(trashButton().disabled).toBe(true)
    await act(async () => move.resolve({ ok: true }))
    expect(onRemoved).toHaveBeenCalledWith(item.id)
  })
  it('reports a recovered file as out of the trash, so a field stops saying it is there', async () => {
    const onChanged = vi.fn()
    renderPanel(
      <MediaDetails item={{ ...item, deletedAt: '2026-10-02T12:00:00Z' }} canPurge={false} onChanged={onChanged} onHide={vi.fn()} />,
      { actions: { getMediaUsage: async () => [], restoreMedia: async () => ({ ok: true }) } as never }
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Recuperar' }))
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith({ ...item, deletedAt: null }))
  })

  it('tells why the trash is locked right on the button, not only under "Dónde se usa"', async () => {
    const usage: MediaUsageType[] = [{ kind: 'document', documentId: 'd1', label: 'Inicio › Portada', name: 'Inicio', href: '/dashboard/paginas/home', onlyPublished: false, trashed: false }]
    renderPanel(<MediaDetails item={item} canPurge={false} onChanged={vi.fn()} onRemoved={vi.fn()} onHide={vi.fn()} />, { actions: { getMediaUsage: async () => usage } as never })
    await screen.findByText('Inicio › Portada')
    expect(trashButton().disabled).toBe(true)
    const reason = document.getElementById(trashButton().getAttribute('aria-describedby') ?? '')
    expect(reason?.textContent).toBe('No se puede mandar a la papelera mientras se use: primero elegí otro archivo o quitalo en estos lugares.')
  })
})
