import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import DashboardSidebar from '../DashboardSidebar/DashboardSidebar'
import type { AnchorHTMLAttributes } from 'react'

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }))
type LinkPropsType = AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean | null, replace?: boolean }

vi.mock('next/link', () => ({
  default: ({ prefetch, children, ...props }: LinkPropsType) => {
    delete props.replace
    return <a {...props} data-prefetch={prefetch === undefined ? 'auto' : String(prefetch)}>{children}</a>
  }
}))

afterEach(cleanup)

const prefetchOf = (name: string) => screen.getByRole('link', { name }).getAttribute('data-prefetch')

describe('links that open a new tab', () => {
  it('never prefetch, so the panel doesn\'t preload the site\'s styles', () => {
    renderPanel(<>
      <CustomButton href='/' target='_blank'>Ver sitio</CustomButton>
      <CustomButton href='/dashboard/publicar'>Publicar</CustomButton>
    </>)
    expect(prefetchOf('Ver sitio')).toBe('false')
    expect(prefetchOf('Publicar')).toBe('auto')
  })

  it('include the sidebar\'s external items and leave its sections alone', () => {
    renderPanel(<DashboardSidebar
      brand={{ name: 'Estudio Norte' }}
      groups={[{ label: null, items: [
        { label: 'Medios', href: '/dashboard/media', icon: 'pi-images' },
        { label: 'Guía de marca', href: '/marca', icon: 'pi-book', external: true }
      ] }]}
    />)
    expect(prefetchOf('Guía de marca')).toBe('false')
    expect(prefetchOf('Medios')).toBe('auto')
  })
})
