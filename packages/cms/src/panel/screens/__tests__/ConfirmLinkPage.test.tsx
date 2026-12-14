import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import ConfirmLinkPage from '../ConfirmLinkPage/ConfirmLinkPage'
import type { CmsActionsType } from '../../client/context'

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))

const renderPage = (confirmLink: CmsActionsType['confirmLink'], type: 'invite' | 'recovery' = 'invite') =>
  renderPanel(<ConfirmLinkPage tokenHash='abc' type={type} target='/dashboard/invitacion' />, { actions: { confirmLink } as unknown as CmsActionsType })

describe('ConfirmLinkPage', () => {
  afterEach(cleanup)

  it('spends the token only when the person presses the button', async () => {
    const confirmLink = vi.fn(async () => ({ redirectTo: '/dashboard/invitacion' }))
    renderPage(confirmLink)
    expect(screen.getByRole('heading', { name: 'Tu invitación al panel' })).toBeTruthy()
    expect(confirmLink).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dashboard/invitacion'))
    expect(confirmLink).toHaveBeenCalledWith({ tokenHash: 'abc', type: 'invite' })
  })

  it('sends an invited person whose link expired back to whoever invited them, with no button that fails again', async () => {
    renderPage(vi.fn(async () => ({ error: 'auth.urlErrors.link-vencido' as const })))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('El link venció o ya fue usado. Pedile a quien te invitó que te reenvíe la invitación.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Pedir un link nuevo' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Volver a iniciar sesión' }).getAttribute('href')).toBe('/dashboard/login')
  })

  it('offers a new recovery link when the old one expired', async () => {
    renderPage(vi.fn(async () => ({ error: 'auth.urlErrors.link-vencido' as const })), 'recovery')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('El link venció o ya fue usado. Pedí uno nuevo desde «Olvidé mi contraseña».')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Pedir un link nuevo' }).getAttribute('href')).toBe('/dashboard/recuperar-contrasena')
  })
})
