import { describe, expect, it } from 'vitest'
import { defineCmsConfig } from '../../../core/config'
import { page } from '../../../core/define'
import { image, section, text } from '../../../core/fields'
import { loadEditorData } from '../editorData'
import type { CmsServerType } from '../../../server/next'

const COVER = '6f1c3b2a-1111-4c1d-9e0f-000000000001'
const home = page('Inicio', { hero: section('Portada', { title: text({ label: 'Título', required: true }), cover: image({ label: 'Imagen', required: true }) }) }, { path: '/' })
const config = defineCmsConfig({ schema: { home }, locales: ['es', 'en'] })
const cms = {
  config,
  queries: {
    getRelationLabels: async () => ({}),
    getMediaByIds: async () => ({ [COVER]: { id: COVER, alt: { es: 'Fachada' }, mime: 'image/webp', posterId: null } }),
    getDocumentState: async () => null
  }
} as unknown as CmsServerType

describe('loadEditorData', () => {
  it('brings what blocks publishing, for the first render to show it', async () => {
    const document = { id: 'c0000000-0000-0000-0000-000000000001', revision: 1, data: { hero: { title: { es: 'Casas', en: '' }, cover: { es: COVER } } } }
    const { missing } = await loadEditorData(cms, home, document)
    expect(missing.map(item => `${item.kind} ${item.path}`).sort()).toEqual(['alt hero.cover', 'field hero.title.en'])
  })
})
