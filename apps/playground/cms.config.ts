import { defineCmsConfig } from '@linkcharsoft/cms/core'
import { openingHours } from '@linkcharsoft/cms/core/opening-hours'
import { rating } from './src/cms/fields/rating'
import { schema } from './src/cms/schema'

const cmsConfig = defineCmsConfig({
  schema,
  basePath: '/dashboard',
  locales: ['es', 'en'],
  defaultLocale: 'es',
  panelLocale: process.env.NEXT_PUBLIC_CMS_PANEL_LOCALE ?? 'es',
  timeZone: 'America/Argentina/Buenos_Aires',
  branding: { name: 'Estudio Norte', footer: { es: 'Soporte: soporte@linkchar.com', en: 'Support: soporte@linkchar.com' } },
  mediaFolders: [
    { value: 'sitio', label: { es: 'Sitio', en: 'Site' } },
    { value: 'proyectos', label: { es: 'Proyectos', en: 'Projects' } },
    { value: 'blog', label: 'Blog' },
    { value: 'equipo', label: { es: 'Equipo', en: 'Team' } }
  ],
  fields: [openingHours, rating],
  site: {
    url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3100',
    titleTemplate: '%s | Estudio Norte',
    defaults: { entry: 'settings', description: 'tagline', image: 'logo' }
  },
  extensions: [
    { id: 'stats', label: { es: 'Estadísticas', en: 'Statistics' }, icon: 'pi-chart-bar', group: 'admin', path: 'estadisticas' },
    { id: 'guide', label: { es: 'Guía de marca', en: 'Brand guide' }, icon: 'pi-book', href: 'https://linkchar.com' }
  ]
})

declare module '@linkcharsoft/cms/core' {
  interface Register {
    config: typeof cmsConfig
  }
}

export default cmsConfig
