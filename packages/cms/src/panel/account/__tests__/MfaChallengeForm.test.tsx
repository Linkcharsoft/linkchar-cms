import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import MfaChallengeForm from '../MfaChallengeForm/MfaChallengeForm'

const challengeAndVerify = vi.fn(async () => ({ error: { code: 'mfa_verification_failed' } }))
vi.mock('../../client/supabase', () => ({ useBrowserSupabase: () => ({ auth: { mfa: { challengeAndVerify } } }) }))

afterEach(cleanup)

describe('MfaChallengeForm', () => {
  it('starts with the focus on the code, the only thing the screen asks for', () => {
    renderPanel(<MfaChallengeForm devices={[{ id: 'factor-1', name: 'Teléfono', createdAt: '2026-12-01T00:00:00Z' }]} />)
    expect(document.activeElement?.id).toBe('code')
  })

  it('keeps a wrong code selected in its field, with the server notice and no required error', async () => {
    renderPanel(<MfaChallengeForm devices={[{ id: 'factor-1', name: 'Teléfono', createdAt: '2026-12-01T00:00:00Z' }]} />)
    const input = document.getElementById('code') as HTMLInputElement
    fireEvent.change(input, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }))

    expect(await screen.findByText(/El código no es correcto/)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(input))
    expect(input.value).toBe('123456')
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 6])
    expect(screen.queryByText('Ingresá el código')).toBeNull()
  })
})
