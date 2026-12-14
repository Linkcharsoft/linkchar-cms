import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../../__tests__/render'
import SearchInput from '../SearchInput'

afterEach(cleanup)

describe('SearchInput', () => {
  it('clears the search without leaking IconField props to the DOM', () => {
    const onChange = vi.fn()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderPanel(<SearchInput initialValue='zzz' onChange={onChange} />)

    const clear = screen.getByRole('button', { name: 'Borrar la búsqueda' })
    expect(clear.getAttribute('iconposition')).toBeNull()
    expect(error).not.toHaveBeenCalled()

    fireEvent.click(clear)
    expect(onChange).toHaveBeenCalledWith()
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    error.mockRestore()
  })

  it('takes the short placeholder on narrow screens and keeps the long one as its name', () => {
    const original = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia
    renderPanel(<SearchInput placeholder='Buscar por nombre o descripción' compactPlaceholder='Buscar…' onChange={vi.fn()} />)

    const input = screen.getByRole('textbox', { name: 'Buscar por nombre o descripción' })
    expect(input.getAttribute('placeholder')).toBe('Buscar…')
    window.matchMedia = original
  })
})
