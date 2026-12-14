import { describe, expect, it } from 'vitest'
import calendar, { calendarFor } from '../pt/calendar'
import dropdown from '../pt/dropdown'
import multiselect from '../pt/multiselect'

type PtFunction = (options: unknown) => Record<string, unknown>

describe('pass-through ARIA', () => {
  it('names dropdown options by what they show and keeps aria-activedescendant off the root', () => {
    const root = (dropdown.root as PtFunction)({ props: {}, state: { focused: true } })
    const item = (dropdown.item as PtFunction)({ context: { focused: true, selected: false, disabled: false } })
    expect(root).toHaveProperty('aria-activedescendant', undefined)
    expect(item).toHaveProperty('aria-label', undefined)
  })

  it('marks the chosen calendar day as current, and names the month and year titles by what they show', () => {
    const label = (calendar.dayLabel as PtFunction)({ context: { selected: true, disabled: false } })
    expect(calendar.monthTitle).toHaveProperty('aria-label', undefined)
    expect(label).toMatchObject({ 'aria-selected': undefined, 'aria-current': 'date' })
  })

  it('names a calendar day by its full date in the panel language', () => {
    const date = { day: 1, month: 10, year: 2026 }
    const spanish = (calendarFor('es-AR').day as PtFunction)({ context: { date } })
    const english = (calendarFor('en').day as PtFunction)({ context: { date } })
    expect(spanish).toMatchObject({ 'aria-label': '1 de noviembre de 2026', className: 'p-0.5' })
    expect(english).toHaveProperty('aria-label', 'November 1, 2026')
  })

  it('keeps one checkbox in the multiple select header and leaves the option checkboxes out of focus', () => {
    expect(multiselect.headerCheckbox).toMatchObject({ root: { role: undefined, 'aria-checked': undefined } })
    expect(multiselect.checkboxContainer).toHaveProperty('inert', true)
  })
})
