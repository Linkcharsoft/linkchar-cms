import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderPanel } from '../../../__tests__/render'
import DocumentStatusTag from '../DocumentStatusTag'

afterEach(cleanup)

describe('DocumentStatusTag', () => {
  it('says what a status means for the site, on hover and to screen readers', () => {
    renderPanel(<DocumentStatusTag status='changedIncomplete' />)
    const help = 'Está en el sitio como estaba. Los cambios no salen hasta completar lo que falta.'
    const chip = screen.getByText('Publicado · falta completar').closest('[data-pc-name=tag]')!
    expect(chip.getAttribute('title')).toBe(help)
    expect(chip.className).toContain('warning')
    expect(document.getElementById(chip.getAttribute('aria-describedby') ?? '')?.textContent).toBe(help)
  })

  it('paints unpublished changes blue, like everything the next publish takes', () => {
    renderPanel(<DocumentStatusTag status='changed' />)
    expect(screen.getByText('Cambios sin publicar').closest('[data-pc-name=tag]')?.className).toContain('info')
  })
})
