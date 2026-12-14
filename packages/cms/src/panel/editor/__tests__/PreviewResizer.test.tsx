import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import PreviewResizer from '../PreviewResizer/PreviewResizer'

afterEach(cleanup)

describe('PreviewResizer', () => {
  it('moves with the arrow keys and stops between 30 and 70 percent', () => {
    const onChange = vi.fn()
    renderPanel(<PreviewResizer share={0.5} onChange={onChange} onDragging={vi.fn()} />)
    const handle = screen.getByRole('separator', { name: 'Ancho de la vista previa' })
    expect(handle.getAttribute('aria-valuenow')).toBe('50')

    fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith(0.55)
    fireEvent.keyDown(handle, { key: 'Home' })
    expect(onChange).toHaveBeenLastCalledWith(0.7)
    fireEvent.keyDown(handle, { key: 'End' })
    expect(onChange).toHaveBeenLastCalledWith(0.3)
    fireEvent.keyDown(handle, { key: 'Tab' })
    expect(onChange).toHaveBeenCalledTimes(3)
  })
})
