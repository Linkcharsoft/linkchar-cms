import { describe, expect, it } from 'vitest'
import calendar from '../pt/calendar'
import dropdown from '../pt/dropdown'

type PtFunction = (options: unknown) => Record<string, unknown>

describe('pass-through ARIA', () => {
  it('names dropdown options by what they show and keeps aria-activedescendant off the root', () => {
    const root = (dropdown.root as PtFunction)({ props: {}, state: { focused: true } })
    const item = (dropdown.item as PtFunction)({ context: { focused: true, selected: false, disabled: false } })
    expect(root).toHaveProperty('aria-activedescendant', undefined)
    expect(item).toHaveProperty('aria-label', undefined)
  })

  it('names a calendar day with its full date and marks the chosen one as current', () => {
    document.documentElement.lang = 'es'
    const day = (calendar.day as PtFunction)({ context: { date: { day: 1, month: 10, year: 2026 } } })
    const label = (calendar.dayLabel as PtFunction)({ context: { selected: true, disabled: false } })
    expect(day['aria-label']).toBe('1 de noviembre de 2026')
    expect(label).toMatchObject({ 'aria-selected': undefined, 'aria-current': 'date' })
  })
})
