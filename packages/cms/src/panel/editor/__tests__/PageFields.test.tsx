import cmsConfig from '@playground/cms.config'
import { cleanup, screen, within } from '@testing-library/react'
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
})
