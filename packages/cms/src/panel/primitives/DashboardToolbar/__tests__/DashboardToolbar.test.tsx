import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../../__tests__/render'
import DashboardToolbar from '../DashboardToolbar'

afterEach(cleanup)

describe('DashboardToolbar', () => {
  it('folds the filters behind a button that counts the active ones, mounted in one place at a time', async () => {
    const onClearFilters = vi.fn()
    renderPanel(
      <DashboardToolbar filters={<select id='status' aria-label='Estado' />} activeFilters={2} onClearFilters={onClearFilters}>
        <input aria-label='Buscar' />
      </DashboardToolbar>
    )
    expect(screen.getByLabelText('Buscar')).toBeTruthy()
    expect(document.querySelectorAll('#status')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Filtros (2)' }))
    await screen.findByRole('button', { name: 'Ver resultados' })
    expect(document.querySelectorAll('#status')).toHaveLength(1)
    expect(document.querySelector('.DashboardToolbar__Sheet #status')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })

  it('names the button without a count when every filter is at its default', () => {
    renderPanel(<DashboardToolbar filters={<select aria-label='Estado' />}><input aria-label='Buscar' /></DashboardToolbar>)
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeTruthy()
  })
})
