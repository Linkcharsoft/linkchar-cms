import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import ConflictDialog from '../ConflictDialog/ConflictDialog'

afterEach(cleanup)

describe('ConflictDialog', () => {
  it('names who saved, and offers the editor\'s own version in the history', () => {
    const onLoadCurrent = vi.fn()
    const onSeeMine = vi.fn()
    renderPanel(<ConflictDialog visible updatedAt={null} updatedBy='QA Publicadora' parts={['Portada']} onLoadCurrent={onLoadCurrent} onSeeMine={onSeeMine} />)
    expect(screen.getByText('QA Publicadora guardó cambios en Portada mientras editabas. Para no pisar su trabajo, tus últimos cambios no se aplicaron.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ver mi versión en el historial' }))
    expect(onSeeMine).toHaveBeenCalledTimes(1)
    expect(onLoadCurrent).not.toHaveBeenCalled()
  })

  it('falls back to "alguien más" when the name is unknown', () => {
    renderPanel(<ConflictDialog visible updatedAt={null} updatedBy={null} parts={[]} onLoadCurrent={vi.fn()} />)
    expect(screen.getByText(/^Mientras editabas, alguien más guardó cambios\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ver mi versión en el historial' })).toBeNull()
  })
})
