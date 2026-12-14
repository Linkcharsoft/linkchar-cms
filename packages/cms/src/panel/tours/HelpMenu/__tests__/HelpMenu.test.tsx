import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toSteps } from '../HelpMenu'
import type { TourType } from '../../tours'

// jsdom has no checkVisibility: an element hidden with display none stands for one the layout hides.
beforeEach(() => {
  Element.prototype.checkVisibility = vi.fn(function (this: Element) {
    return (this as HTMLElement).style.display !== 'none'
  })
})

afterEach(cleanup)

const tour = (anchors: (string | undefined)[]): TourType => ({
  id: 'welcome',
  title: 'Bienvenida',
  path: '/',
  matches: () => true,
  steps: anchors.map(anchor => ({ ...(anchor ? { anchor } : {}), title: anchor ?? 'intro', description: '' }))
})

describe('tour steps', () => {
  it('skips an anchor the layout hides at once, and waits for one that is missing or still loading', () => {
    render(
      <>
        <nav data-tour='nav' style={{ display: 'none' }} />
        <div data-tour='overview-tasks' />
      </>
    )
    const [intro, nav, tasks, history] = toSteps(tour([undefined, 'nav', 'overview-tasks', 'history']))
    expect(intro).not.toHaveProperty('element')
    expect(nav).toHaveProperty('waitForElement', 0)
    expect(tasks).not.toHaveProperty('waitForElement')
    expect(history).not.toHaveProperty('waitForElement')
  })

  it('points a step at its fallback when the layout hides its anchor, so phones keep every step', () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const size = (this as HTMLElement).style.display === 'none' ? 0 : 44
      return { width: size, height: size } as DOMRect
    })
    const { container } = render(
      <>
        <button type='button' data-tour='nav-menu' />
        <nav data-tour='nav' style={{ display: 'none' }} />
      </>
    )
    const withFallback: TourType = {
      ...tour([]),
      steps: [{ anchor: 'nav', side: 'right', align: 'start', fallback: { anchor: 'nav-menu', side: 'bottom', align: 'end' }, title: 'Contenido', description: '' }]
    }
    const [phone] = toSteps(withFallback)
    expect((phone.element as () => Element)()).toBe(container.querySelector('[data-tour=nav-menu]'))
    expect(phone.popover).toMatchObject({ side: 'bottom', align: 'end' })

    container.querySelector<HTMLElement>('[data-tour=nav]')!.style.display = ''
    const [desktop] = toSteps(withFallback)
    expect((desktop.element as () => Element)()).toBe(container.querySelector('[data-tour=nav]'))
    expect(desktop.popover).toMatchObject({ side: 'right', align: 'start' })
    vi.restoreAllMocks()
  })
})
