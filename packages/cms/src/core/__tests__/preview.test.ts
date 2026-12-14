import { describe, expect, it } from 'vitest'
import { safePreviewPath } from '../preview'

describe('safePreviewPath', () => {
  it('keeps a site page with its query', () => {
    expect(safePreviewPath('/blog/hola?x=1', '/dashboard')).toBe('/blog/hola?x=1')
    expect(safePreviewPath('/a/../blog', '/dashboard')).toBe('/blog')
  })

  it('refuses the panel and the API', () => {
    for (const path of ['/dashboard', '/dashboard/media', '/api/cms/draft', '/blog/../dashboard']) {
      expect(safePreviewPath(path, '/dashboard'), path).toBeNull()
    }
  })

  it('never redirects off the site, also after dot segments, tabs or line breaks collapse', () => {
    const offSite = ['//evil.com', '/\\evil.com', 'https://evil.com', '/.//evil.com', '/..//evil.com/x', '/%2e%2e//evil.com', '/a/..//evil.com', '/\t/evil.com', '/\n/evil.com', '/.\r\n//evil.com']
    for (const path of offSite) expect(safePreviewPath(path, '/dashboard'), JSON.stringify(path)).toBeNull()
  })

  it('leaves encoded slashes encoded, so they stay a path on the site', () => {
    expect(safePreviewPath('/%2F%2Fevil.com', '/dashboard')).toBe('/%2F%2Fevil.com')
    expect(safePreviewPath('/%5Cevil.com', '/dashboard')).toBe('/%5Cevil.com')
  })
})
