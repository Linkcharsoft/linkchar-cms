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
})
