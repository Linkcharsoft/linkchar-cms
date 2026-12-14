import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import ActivityTable from '../ActivityTable/ActivityTable'
import type { ComponentProps } from 'react'

const push = vi.hoisted(() => vi.fn())
const search = vi.hoisted(() => ({ current: '' }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/dashboard/actividad',
  useSearchParams: () => new URLSearchParams(search.current)
}))

const render = (props: Partial<ComponentProps<typeof ActivityTable>> = {}) => renderPanel(
  <ActivityTable items={[]} total={0} page={1} pageSize={25} users={[]} group='' userId='' from='' to='' logins={false} loginsHidden={false} {...props} />
)

beforeEach(() => {
  push.mockClear()
  search.current = ''
})

afterEach(cleanup)

describe('ActivityTable', () => {
  it('gives a phone the short date and the user next to it, under the action', () => {
    render({
      items: [{ id: 1, createdAt: '2026-12-14T14:03:00Z', userName: 'QA Editor', action: 'document.update', group: null, details: {}, subject: { title: 'Inicio', href: null, deleted: false } }],
      total: 1
    })
    const row = screen.getByText('QA Editor').closest('tr')!
    expect(row.querySelector('.ActivityTable__DateShort')?.textContent).toMatch(/^14\/12, \d{2}:03$/)
    expect(row.querySelector('.ActivityTable__UserCell')?.textContent).toContain('QA Editor')
    expect(row.querySelector('.ActivityTable__ActionCell')?.textContent).toContain('Inicio')
  })

  it('leaves sign-ins out until the checkbox includes them', () => {
    render()
    const checkbox = screen.getByLabelText('Incluir ingresos al panel') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    fireEvent.click(checkbox)
    expect(push).toHaveBeenCalledWith('/dashboard/actividad?ingresos=1')
  })

  it('includes them by itself for the account group, and only writes it down when turned off', () => {
    search.current = 'accion=account'
    render({ group: 'account', logins: true })
    const checkbox = screen.getByLabelText('Incluir ingresos al panel') as HTMLInputElement
    expect(checkbox.checked).toBe(true)
    fireEvent.click(checkbox)
    expect(push).toHaveBeenCalledWith('/dashboard/actividad?accion=account&ingresos=0')
  })

  it('offers to include sign-ins when they are all an empty list is missing', () => {
    render({ loginsHidden: true })
    expect(screen.getByText('No hay actividad que coincida.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Incluir ingresos al panel' }))
    expect(push).toHaveBeenCalledWith('/dashboard/actividad?ingresos=1')
  })
})
