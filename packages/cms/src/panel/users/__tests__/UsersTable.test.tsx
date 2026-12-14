import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import UsersTable from '../UsersTable/UsersTable'
import type { PanelUserType } from '../../../server/users'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))

afterEach(cleanup)

const user = (id: string, overrides: Partial<PanelUserType>): PanelUserType => ({
  id, email: `${id}@estudio.test`, name: id, avatar: null, role: 'editor', canPublish: false, status: 'active', mfa: false,
  lastSignInAt: '2026-12-13T22:50:00Z', createdAt: '2026-12-01T12:00:00Z', ...overrides
})

describe('UsersTable', () => {
  it('reads each user as a card sentence below 1280 px, next to the table values', () => {
    renderPanel(
      <UsersTable
        title='Usuarios'
        currentUserId='ana'
        currentRole='superadmin'
        users={[
          user('ana', { role: 'admin', canPublish: true, mfa: true }),
          user('beto', {}),
          user('carla', { status: 'invited', lastSignInAt: null })
        ]}
      />
    )
    const narrow = (name: string) => [...screen.getByText(`${name}@estudio.test`).closest('tr')!.querySelectorAll('.UsersTable__Narrow')].map(cell => cell.textContent)
    expect(narrow('ana')).toEqual(['Publica', 'Último ingreso 13/12, 19:50 · Verificación activada'])
    expect(narrow('beto')).toEqual(['No publica', 'Último ingreso 13/12, 19:50'])
    expect(narrow('carla')).toEqual(['No publica', 'Invitado el 1/12'])
  })
})
