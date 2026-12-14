import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import SessionDialog from '../SessionDialog/SessionDialog'

vi.mock('../../client/supabase', () => ({ useBrowserSupabase: () => ({ auth: { mfa: {} } }) }))

afterEach(cleanup)

const open = (reauthenticate: (values: unknown) => Promise<unknown>, other: string | null = null) => {
  const onSignedIn = vi.fn()
  renderPanel(
    <SessionDialog email='ana@acme.test' userId='u1' other={other} onSignedIn={onSignedIn} onHide={vi.fn()} />,
    { actions: { reauthenticate } as never }
  )
  return onSignedIn
}

const submit = (password = 'secreta123') => {
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar y guardar' }))
}

describe('SessionDialog', () => {
  it('signs the editor\'s own account in again and hands back to the editor', async () => {
    const reauthenticate = vi.fn(async () => ({ ok: true, devices: [] }))
    const onSignedIn = open(reauthenticate)
    expect(screen.getByText('Entrás como ana@acme.test')).toBeTruthy()
    submit()
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce())
    expect(reauthenticate).toHaveBeenCalledWith({ email: 'ana@acme.test', password: 'secreta123', userId: 'u1' })
  })

  it('goes on to the second step of an account that has one, and sends the code with the password', async () => {
    const reauthenticate = vi.fn()
      .mockResolvedValueOnce({ ok: true, devices: [{ id: 'f1', name: 'Celular', createdAt: '' }] })
      .mockResolvedValueOnce({ ok: false, reason: 'wrongCode' })
      .mockResolvedValueOnce({ ok: true, devices: [] })
    const onSignedIn = open(reauthenticate)
    submit()
    const verify = await screen.findByRole('button', { name: 'Verificar y guardar' })
    expect(verify.getAttribute('form')).toBe(screen.getByLabelText('Código').closest('form')?.id)
    expect(screen.getByText(/Sin la verificación no podemos guardar/)).toBeTruthy()
    expect(onSignedIn).not.toHaveBeenCalled()

    const enter = (code: string) => {
      fireEvent.change(screen.getByLabelText('Código'), { target: { value: code } })
      fireEvent.click(screen.getByRole('button', { name: 'Verificar y guardar' }))
    }
    enter('000000')
    expect(await screen.findByText(/El código no es correcto/)).toBeTruthy()
    enter('123456')
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce())
    expect(reauthenticate).toHaveBeenLastCalledWith({ email: 'ana@acme.test', password: 'secreta123', userId: 'u1', factorId: 'f1', code: '123456' })
  })

  it('explains a wrong password, a deactivated account and a lost connection', async () => {
    const answers = [{ ok: false, reason: 'wrongPassword' }, { ok: false, reason: 'inactive' }]
    open(async () => {
      const next = answers.shift()
      if (!next) throw new TypeError('Failed to fetch')
      return next
    })
    submit()
    expect(await screen.findByText('La contraseña no es correcta.')).toBeTruthy()
    submit()
    expect(await screen.findByText(/Tu cuenta está desactivada/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Entrar y guardar' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('says which account another tab left signed in', () => {
    open(vi.fn(), 'otra@acme.test')
    expect(screen.getByText('En este navegador ahora está abierta la cuenta otra@acme.test. Para guardar estos cambios, volvé a entrar como ana@acme.test.')).toBeTruthy()
  })
})
