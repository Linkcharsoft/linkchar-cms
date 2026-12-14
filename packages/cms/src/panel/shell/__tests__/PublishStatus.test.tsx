import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import { announceSaved } from '../../client/savedEvent'
import PublishStatus from '../PublishStatus/PublishStatus'
import type { PendingCountsType, PublishRecordType } from '../../../server/publish'

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }))

afterEach(cleanup)

const render = (counts: PendingCountsType) =>
  renderPanel(<PublishStatus latest={null} counts={counts} />, { actions: { getPublishStatus: async () => ({ latest: null, counts }) } as never })

describe('PublishStatus', () => {
  it('counts only the changes the next publish takes', () => {
    render({ ready: 3, incomplete: 1 })
    expect(screen.getByTestId('publish-count').textContent).toBe('3')
    expect(screen.getByLabelText('3 cambios pendientes')).toBeTruthy()
  })

  it('says why nothing is ready when every change is incomplete', () => {
    render({ ready: 0, incomplete: 2 })
    expect(screen.queryByTestId('publish-count')).toBeNull()
    expect(screen.getByText('2 cambios incompletos: no salen hasta completarlos')).toBeTruthy()
  })

  it('refreshes the count when the editor saves', async () => {
    const getPublishStatus = vi.fn(async () => ({ latest: null, counts: { ready: 1, incomplete: 0 } }))
    renderPanel(<PublishStatus latest={null} counts={{ ready: 0, incomplete: 1 }} />, { actions: { getPublishStatus } as never })
    await waitFor(() => expect(getPublishStatus).toHaveBeenCalledTimes(1))
    await act(async () => { announceSaved() })
    await waitFor(() => expect(screen.getByTestId('publish-count').textContent).toBe('1'))
  })

  it('keeps the newest answer when an older one arrives late', async () => {
    const answers: ((counts: PendingCountsType) => void)[] = []
    const getPublishStatus = vi.fn(() => new Promise(resolve => { answers.push(counts => resolve({ latest: null, counts })) }))
    renderPanel(<PublishStatus latest={null} counts={{ ready: 0, incomplete: 0 }} />, { actions: { getPublishStatus } as never })
    await waitFor(() => expect(getPublishStatus).toHaveBeenCalledTimes(1))
    await act(async () => { announceSaved() })
    await act(async () => { answers[1]({ ready: 4, incomplete: 0 }) })
    await act(async () => { answers[0]({ ready: 2, incomplete: 0 }) })
    expect(screen.getByTestId('publish-count').textContent).toBe('4')
  })

  it('shows nothing extra when there are no pending changes', () => {
    render({ ready: 0, incomplete: 0 })
    expect(screen.queryByTestId('publish-count')).toBeNull()
    expect(screen.queryByText(/incompleto/)).toBeNull()
  })

  it('shows who can\'t publish a pending list instead of an action, and who can retry a failure', () => {
    const failed: PublishRecordType = {
      id: 1, requestedAt: new Date().toISOString(), requestedBy: 'Ana', published: 1, removed: 0, buildStatus: 'failed', builtAt: null,
      finishedAt: null, consoleUrl: null, errorCode: 'hook_refused', errorDetail: null, retryOf: null, simulated: false, items: []
    }
    const counts = { ready: 2, incomplete: 0 }
    renderPanel(<PublishStatus latest={failed} counts={counts} />, { actions: { getPublishStatus: async () => ({ latest: failed, counts }) } as never }, { role: 'editor', canPublish: false })

    const pending = screen.getByRole('link', { name: /Pendientes/ })
    expect(pending.className).not.toContain('primary')
    expect(screen.getByTestId('publish-count').textContent).toBe('2')
    expect(screen.queryByText('Publicar')).toBeNull()
    expect(screen.getByTestId('build-status').closest('a')?.getAttribute('aria-label')).toMatch(/Un administrador puede reintentarlo desde Publicar/)
  })

  it('marks a failed publish on the publish button too, for a phone where the status chip is hidden', () => {
    const failed: PublishRecordType = {
      id: 1, requestedAt: new Date().toISOString(), requestedBy: 'Ana', published: 1, removed: 0, buildStatus: 'failed', builtAt: null,
      finishedAt: null, consoleUrl: null, errorCode: 'build_failed', errorDetail: null, retryOf: null, simulated: false, items: []
    }
    const counts = { ready: 0, incomplete: 0 }
    renderPanel(<PublishStatus latest={failed} counts={counts} />, { actions: { getPublishStatus: async () => ({ latest: failed, counts }) } as never })
    const dot = screen.getByRole('img', { name: /^Falló la publicación\. No pudimos actualizar el sitio/ })
    expect(dot.closest('a')?.textContent).toContain('Publicar')
    expect(screen.getByTestId('build-status').closest('a')?.getAttribute('aria-label')).toBe(dot.getAttribute('aria-label'))
  })
})
