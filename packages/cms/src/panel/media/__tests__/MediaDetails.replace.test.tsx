import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import MediaDetails from '../MediaDetails/MediaDetails'
import type { MediaItemType } from '../../../core/media'
import type { MediaUsageType, ReplaceMediaResultType } from '../../../server/media'

vi.mock('../hashBlob', () => ({ sha256Hex: async () => 'ab'.repeat(32) }))
vi.mock('../../client/supabase', () => ({ useBrowserSupabase: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 'token' } } }) } }) }))
vi.mock('../processImage', () => ({ default: async (file: File) => ({ blob: file, mime: 'image/webp', width: 1600, height: 1200, blurDataUrl: null }) }))

const upload = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('../uploadToStorage', () => ({ default: upload, UploadError: class extends Error {} }))

const notify = vi.hoisted(() => vi.fn())
vi.mock('../../providers/notify', () => ({ useNotify: () => notify }))

Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: () => undefined })

const image: MediaItemType = {
  id: '00000000-0000-4000-8000-000000000006', path: 'proyectos/2026/00000000-0000-4000-8000-0000000000a6.png', url: 'http://127.0.0.1:54421/obra.png',
  filename: 'obra-06.png', folder: 'proyectos', alt: { es: 'Obra' }, caption: { es: 'Patio' }, mime: 'image/png', size: 420 * 1024, width: 1600, height: 1067,
  focalX: 0.2, focalY: 0.8, blurDataUrl: null, duration: null, posterId: null, posterUrl: null, createdAt: '2026-10-01T12:00:00Z', deletedAt: null, replacedAt: null
}

const place = (n: number): MediaUsageType => ({ kind: 'document', documentId: `d${n}`, label: `Proyectos › Casa ${n}`, name: `Casa ${n}`, href: `/dashboard/colecciones/projects/d${n}`, onlyPublished: false, trashed: false })

const replaced = (): Extract<ReplaceMediaResultType, { ok: true }> => ({
  ok: true,
  inUse: true,
  item: { ...image, path: 'proyectos/2026/00000000-0000-4000-8000-0000000000b6.webp', filename: 'obra-06-v2.jpg', mime: 'image/webp', size: 380 * 1024, height: 1200, replacedAt: '2026-12-14T13:20:00Z' }
})

const pick = (file: File) => fireEvent.change(screen.getByLabelText('Elegir el archivo nuevo'), { target: { files: [file] } })

const replaceButton = () => screen.getByRole('button', { name: 'Reemplazar archivo' }) as HTMLButtonElement

afterEach(() => {
  cleanup()
  upload.mockClear()
  notify.mockClear()
})

describe('replacing the file of a library item', () => {
  it('turns away a file of another kind before asking anything', async () => {
    renderPanel(<MediaDetails item={image} canPurge={false} onChanged={vi.fn()} onRemoved={vi.fn()} onHide={vi.fn()} />, { actions: { getMediaUsage: async () => [] } as never })
    await waitFor(() => expect(replaceButton().disabled).toBe(false))
    pick(new File(['%PDF'], 'plano.pdf', { type: 'application/pdf' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', summary: 'Elegí un archivo del mismo tipo (imagen).' })))
    expect(screen.queryByText(/Reemplazar "obra-06.png"/)).toBeNull()
  })

  it('shows both files and where it is used, then swaps it and says when the site shows it', async () => {
    const replaceMedia = vi.fn(async () => replaced())
    const onChanged = vi.fn()
    renderPanel(
      <MediaDetails item={image} canPurge={false} onChanged={onChanged} onRemoved={vi.fn()} onHide={vi.fn()} />,
      { actions: { getMediaUsage: async () => [place(1), place(2), place(3)], replaceMedia } as never }
    )
    await waitFor(() => expect(replaceButton().disabled).toBe(false))
    pick(new File(['png'], 'obra-06-v2.jpg', { type: 'image/jpeg' }))

    expect(await screen.findByText('Reemplazar "obra-06.png"')).toBeTruthy()
    expect(screen.getByText(/ocupa su lugar en los 3 lugares donde se usa/)).toBeTruthy()
    expect(screen.getByText('El sitio sigue mostrando el archivo anterior hasta la próxima publicación.')).toBeTruthy()
    expect(screen.getByText('La imagen nueva tiene otra proporción: en el sitio puede recortarse distinto.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Reemplazar' }))
    await waitFor(() => expect(replaceMedia).toHaveBeenCalled())
    expect(upload).toHaveBeenCalledWith(expect.objectContaining({ path: expect.stringMatching(/^proyectos\/\d{4}\/[0-9a-f-]{36}\.webp$/) }))
    expect(replaceMedia).toHaveBeenCalledWith(image.id, expect.objectContaining({ filename: 'obra-06-v2.jpg', mime: 'image/webp', width: 1600, height: 1200, hash: 'ab'.repeat(32) }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith({ severity: 'success', summary: 'Archivo reemplazado', detail: 'El sitio lo muestra después de la próxima publicación.' }))
    expect(onChanged).toHaveBeenCalledWith(replaced().item)
    expect(screen.queryByText('Reemplazar "obra-06.png"')).toBeNull()
    expect(screen.getByText(/^Reemplazado el .+\. Sale con la próxima publicación\.$/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir a Publicar' }).getAttribute('href')).toBe('/dashboard/publicar')
  })

  it('says there is nothing to publish when nothing uses it', async () => {
    renderPanel(<MediaDetails item={image} canPurge={false} onChanged={vi.fn()} onRemoved={vi.fn()} onHide={vi.fn()} />, { actions: { getMediaUsage: async () => [] } as never })
    await waitFor(() => expect(replaceButton().disabled).toBe(false))
    pick(new File(['png'], 'otra.png', { type: 'image/png' }))
    expect(await screen.findByText('Se mantienen el texto alternativo, el epígrafe y el encuadre.')).toBeTruthy()
    expect(screen.getByText('No se usa en el sitio, así que no hace falta publicar.')).toBeTruthy()
  })

  it('keeps the dialog open with the error and leaves the item as it was', async () => {
    const onChanged = vi.fn()
    renderPanel(
      <MediaDetails item={image} canPurge={false} onChanged={onChanged} onRemoved={vi.fn()} onHide={vi.fn()} />,
      { actions: { getMediaUsage: async () => [place(1)], replaceMedia: async () => ({ ok: false, error: 'errors.media.replaceFailed' }) } as never }
    )
    await waitFor(() => expect(replaceButton().disabled).toBe(false))
    pick(new File(['png'], 'otra.png', { type: 'image/png' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Reemplazar' }))
    expect(await screen.findByText('No pudimos reemplazar el archivo. Volvé a intentar; si sigue fallando, avisá a soporte.')).toBeTruthy()
    expect(screen.getByText('Reemplazar "obra-06.png"')).toBeTruthy()
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('is locked in the trash, saying why', async () => {
    renderPanel(<MediaDetails item={{ ...image, deletedAt: '2026-12-01T00:00:00Z' }} canPurge={false} onChanged={vi.fn()} onRemoved={vi.fn()} onHide={vi.fn()} />, { actions: { getMediaUsage: async () => [] } as never })
    await screen.findByText('No se usa en ningún contenido.')
    expect(replaceButton().disabled).toBe(true)
    expect(document.getElementById(replaceButton().getAttribute('aria-describedby') ?? '')?.textContent).toBe('Recuperalo para poder reemplazarlo.')
  })

  it('tells who can\'t publish that an administrator takes it to the site', async () => {
    renderPanel(
      <MediaDetails item={{ ...image, replacedAt: '2026-12-14T13:20:00Z' }} replacePending canPurge={false} onChanged={vi.fn()} onRemoved={vi.fn()} onHide={vi.fn()} />,
      { actions: { getMediaUsage: async () => [place(1)] } as never },
      { role: 'editor', canPublish: false }
    )
    expect(await screen.findByText(/^Reemplazado el .+\. Sale con la próxima publicación, que hace un administrador\.$/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Ir a Publicar' })).toBeNull()
  })
})
