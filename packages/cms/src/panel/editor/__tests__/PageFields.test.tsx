import cmsConfig from '@playground/cms.config'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { renderField } from '../../__tests__/render'
import PageFields from '../PageFields/PageFields'

beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', class { observe () {} disconnect () {} })
})

afterEach(cleanup)

describe('PageFields', () => {
  it('starts the outline on the first section before any scroll marks one', () => {
    renderField(
      <PageFields fields={cmsConfig.schema.home.fields} published={null} missing={[]} remounts={{}} compact onAnchorChange={() => undefined} />,
      { values: {} }
    )
    expect(within(screen.getByRole('navigation')).getByRole('button', { name: /Portada/ }).getAttribute('aria-current')).toBe('location')
    expect(document.querySelector('.PageOutline__Mobile')?.textContent).toContain('Portada')
  })

  it('brings the section on screen back below the sticky select when the preview opens', async () => {
    const scrolled = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) { scrolled(this.id) }
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(600)
    const Preview = () => {
      const [compact, setCompact] = useState(false)
      return (
        <>
          <button type='button' onClick={() => setCompact(true)}>Vista previa</button>
          <PageFields fields={cmsConfig.schema.home.fields} published={null} missing={[]} remounts={{}} compact={compact} onAnchorChange={() => undefined} />
        </>
      )
    }
    renderField(<Preview />, { values: {} })
    expect(scrolled).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Vista previa' }))
    await vi.waitFor(() => expect(scrolled).toHaveBeenCalledWith('section-hero'))
    Element.prototype.scrollIntoView = original
    vi.restoreAllMocks()
  })
})
