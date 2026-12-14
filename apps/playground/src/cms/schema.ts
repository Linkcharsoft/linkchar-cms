import {
  block,
  blocks,
  boolean,
  button,
  collection,
  color,
  date,
  datetime,
  defineSchema,
  email,
  file, videoFile,
  gallery,
  image,
  list,
  multiSelect,
  note,
  number,
  page,
  panel,
  phone,
  relation,
  relations,
  richText,
  row,
  section,
  select,
  seo,
  singleton,
  slug,
  tab,
  text,
  textarea,
  url,
  video
} from '@linkcharsoft/cms/core'
import { openingHours } from '@linkcharsoft/cms/core/opening-hours'
import { rating } from './fields/rating'

// Mosaic sketches the panel draws as cards: 1-based grid cells, like CSS grid lines.
const GALLERY_LAYOUTS = [
  { label: { es: 'Mosaico', en: 'Mosaic' }, value: 'mosaic', preview: { grid: { columns: 3, rows: 2, cells: [{ column: 1, row: 1, columnSpan: 2, rowSpan: 2 }, { column: 3, row: 1 }, { column: 3, row: 2 }] } } },
  { label: { es: 'Grilla', en: 'Grid' }, value: 'grid', preview: { grid: { columns: 3, rows: 2, cells: [{ column: 1, row: 1 }, { column: 2, row: 1 }, { column: 3, row: 1 }, { column: 1, row: 2 }, { column: 2, row: 2 }, { column: 3, row: 2 }] } } },
  { label: { es: 'Una por fila', en: 'One per row' }, value: 'stack', preview: { grid: { columns: 1, rows: 2, cells: [{ column: 1, row: 1 }, { column: 1, row: 2 }] } } }
] as const

const BUTTON_VARIANTS = [
  { label: { es: 'Principal', en: 'Primary' }, value: 'primary' },
  { label: { es: 'Secundario', en: 'Secondary' }, value: 'secondary' }
] as const

// A small architecture studio: site pages, projects, blog, team and FAQ. Different on purpose from Hologramas.
export const schema = defineSchema({
  settings: singleton({ es: 'Datos del sitio', en: 'Site settings' }, {
    general: tab('General', {
      siteName: text({ label: { es: 'Nombre del sitio', en: 'Site name' }, required: true, localized: false, default: 'Estudio Norte' }),
      tagline: textarea({ label: { es: 'Bajada', en: 'Tagline' }, rows: 2, default: { es: 'Arquitectura e interiores', en: 'Architecture and interiors' } }),
      logo: image({ label: 'Logo', folder: 'sitio' }),
      brandColor: color({ label: { es: 'Color de marca', en: 'Brand color' }, default: '#1f5fa8', presets: ['#1f5fa8', '#0e0e13', '#6e14be', '#d92d20'] })
    }),
    contact: tab({ es: 'Contacto', en: 'Contact' }, {
      info: note({ es: 'Se muestran en el pie y en la página de contacto.', en: 'Shown in the footer and on the contact page.' }),
      channels: row({
        email: email({ label: 'Email', required: true }),
        phone: phone({ label: { es: 'Teléfono', en: 'Phone' } })
      }),
      address: textarea({ label: { es: 'Dirección', en: 'Address' }, rows: 2, localized: false }),
      map: url({ label: { es: 'Link a Google Maps', en: 'Google Maps link' } }),
      hours: openingHours({ label: { es: 'Horarios de atención', en: 'Opening hours' } })
    }),
    social: tab({ es: 'Redes', en: 'Social' }, {
      networks: list({ label: { es: 'Redes sociales', en: 'Social networks' }, max: 6, itemLabel: 'network' }, {
        network: select({ label: { es: 'Red', en: 'Network' }, options: [{ label: 'Instagram', value: 'instagram' }, { label: 'LinkedIn', value: 'linkedin' }, { label: 'Behance', value: 'behance' }] }),
        link: url({ label: 'Link', required: true })
      })
    })
  }, { anchor: 'pie', icon: 'pi-cog' }),

  home: page({ es: 'Inicio', en: 'Home' }, {
    hero: section({ es: 'Portada', en: 'Hero' }, {
      eyebrow: text({ label: { es: 'Antetítulo', en: 'Eyebrow' }, maxLength: 40 }),
      title: text({ label: { es: 'Título', en: 'Title' }, required: true, maxLength: 80, default: { es: 'Arquitectura que se habita', en: 'Architecture to live in' } }),
      intro: textarea({ label: { es: 'Introducción', en: 'Introduction' }, rows: 3, maxLength: 280 }),
      cover: image({ label: { es: 'Imagen de portada', en: 'Cover image' }, required: true, focalPoint: true, folder: 'sitio' }),
      showreel: video({ label: { es: 'Video del estudio', en: 'Studio video' }, help: { es: 'Link de YouTube o Vimeo.', en: 'A YouTube or Vimeo link.' } }),
      cta: button({ label: { es: 'Botón', en: 'Button' }, variants: BUTTON_VARIANTS })
    }, { anchor: 'inicio', icon: 'pi-home' }),
    services: section({ es: 'Servicios', en: 'Services' }, {
      title: text({ label: { es: 'Título', en: 'Title' }, default: { es: 'Qué hacemos', en: 'What we do' } }),
      items: list({ label: { es: 'Servicios', en: 'Services' }, min: 1, max: 6, itemLabel: 'name', singularLabel: { es: 'servicio', en: 'service' }, default: [{ name: { es: 'Arquitectura', en: 'Architecture' } }, { name: { es: 'Interiores', en: 'Interiors' } }] }, {
        name: text({ label: { es: 'Nombre', en: 'Name' }, required: true }),
        description: textarea({ label: { es: 'Descripción', en: 'Description' }, rows: 3 }),
        icon: select({ label: { es: 'Ícono', en: 'Icon' }, options: [{ label: { es: 'Casa', en: 'House' }, value: 'pi-home' }, { label: { es: 'Edificio', en: 'Building' }, value: 'pi-building' }, { label: { es: 'Lápiz', en: 'Pencil' }, value: 'pi-pencil' }] }),
        image: image({ label: { es: 'Imagen', en: 'Image' }, folder: 'sitio' })
      })
    }, { anchor: 'servicios', icon: 'pi-th-large' }),
    projects: section({ es: 'Proyectos destacados', en: 'Featured projects' }, {
      title: text({ label: { es: 'Título', en: 'Title' }, default: { es: 'Proyectos', en: 'Projects' } }),
      featured: relations({ label: { es: 'Proyectos', en: 'Projects' }, to: 'projects', help: { es: 'En el orden en que se muestran.', en: 'In the order they are shown.' } })
    }, { anchor: 'proyectos', uses: ['projects'], hideable: true }),
    extra: blocks({ label: { es: 'Bloques al final', en: 'Closing blocks' }, max: 8 }, {
      texto: block({ es: 'Texto', en: 'Text' }, { body: richText({ label: { es: 'Texto', en: 'Text' }, headings: [2, 3] }) }, { icon: 'pi-align-left' }),
      galeria: block({ es: 'Galería', en: 'Gallery' }, {
        layout: select({ label: { es: 'Disposición', en: 'Layout' }, display: 'cards', options: GALLERY_LAYOUTS, default: 'grid' }),
        images: gallery({ label: { es: 'Imágenes', en: 'Images' }, max: 12, folder: 'proyectos' })
      }, { icon: 'pi-images' }),
      cita: block({ es: 'Cita', en: 'Quote' }, { quote: textarea({ label: { es: 'Cita', en: 'Quote' }, required: true }), author: text({ label: { es: 'Autor', en: 'Author' } }) }, { icon: 'pi-comment' })
    })
  }, {
    path: '/',
    seo: { title: { es: 'Estudio Norte · Arquitectura', en: 'Estudio Norte · Architecture' } },
    sitemap: { priority: 1, changeFrequency: 'weekly' }
  }),

  about: page({ es: 'Estudio', en: 'Studio' }, {
    story: section({ es: 'Historia', en: 'Story' }, {
      title: text({ label: { es: 'Título', en: 'Title' }, required: true }),
      body: richText({ label: { es: 'Texto', en: 'Text' }, headings: [2, 3] }),
      founded: number({ label: { es: 'Año de fundación', en: 'Founded in' }, min: 1900, max: 2100, localized: false })
    }, { anchor: 'historia' }),
    team: section({ es: 'Equipo', en: 'Team' }, {
      title: text({ label: { es: 'Título', en: 'Title' } }),
      intro: textarea({ label: { es: 'Introducción', en: 'Introduction' } })
    }, { anchor: 'equipo', uses: ['team'], hideable: true })
  }, { path: { es: '/estudio', en: '/studio' }, sitemap: { priority: 0.6, changeFrequency: 'monthly' } }),

  notFound: page({ es: 'Página no encontrada', en: 'Page not found' }, {
    content: section({ es: 'Contenido', en: 'Content' }, {
      title: text({ label: { es: 'Título', en: 'Title' }, default: { es: 'No encontramos esta página', en: 'We could not find this page' } }),
      back: button({ label: { es: 'Botón para volver', en: 'Back button' }, variants: BUTTON_VARIANTS })
    })
  }),

  projects: collection({ es: 'Proyectos', en: 'Projects' }, {
    main: tab({ es: 'Proyecto', en: 'Project' }, {
      title: text({ label: { es: 'Nombre', en: 'Name' }, required: true, maxLength: 90 }),
      slug: slug({ label: 'URL', from: 'title', required: true }),
      facts: panel({ es: 'Ficha', en: 'Facts' }, {
        dates: row({
          year: number({ label: { es: 'Año', en: 'Year' }, min: 1990, max: 2100 }),
          area: number({ label: { es: 'Superficie (m²)', en: 'Area (m²)' }, min: 0, step: 1 })
        }),
        client: text({ label: { es: 'Cliente', en: 'Client' }, localized: false }),
        satisfaction: rating({ label: { es: 'Satisfacción del cliente', en: 'Client satisfaction' }, stars: 5 }),
        location: text({ label: { es: 'Ubicación', en: 'Location' } }),
        category: relation({ label: { es: 'Categoría', en: 'Category' }, to: 'categories' })
      }),
      summary: textarea({ label: { es: 'Resumen', en: 'Summary' }, rows: 3, maxLength: 200 }),
      cover: image({ label: { es: 'Foto principal', en: 'Main photo' }, required: true, focalPoint: true, folder: 'proyectos' }),
      photos: gallery({ label: { es: 'Fotos', en: 'Photos' }, max: 24, folder: 'proyectos' }),
      body: richText({ label: { es: 'Descripción', en: 'Description' }, headings: [2, 3] }),
      brochure: file({ label: { es: 'Ficha en PDF', en: 'PDF fact sheet' }, folder: 'proyectos' }),
      video: videoFile({ label: 'Video', help: { es: 'MP4 o WebM hasta 25 MB, con portada.', en: 'MP4 or WebM up to 25 MB, with a poster.' }, folder: 'proyectos' }),
      featured: boolean({ label: { es: 'Destacado', en: 'Featured' } })
    }),
    seo: seo({ titleFrom: 'title', descriptionFrom: 'summary' })
  }, { singularLabel: { es: 'Proyecto', en: 'Project' }, titleField: 'title', slugField: 'slug', path: { es: '/proyectos/:slug', en: '/projects/:slug' }, icon: 'pi-building' }),

  posts: collection('Blog', {
    title: text({ label: { es: 'Título', en: 'Title' }, required: true, maxLength: 120 }),
    slug: slug({ label: 'URL', from: 'title', required: true }),
    publishedAt: datetime({ label: { es: 'Fecha de publicación', en: 'Publication date' } }),
    excerpt: textarea({ label: { es: 'Resumen', en: 'Summary' }, rows: 3, maxLength: 220 }),
    lead: richText({ label: { es: 'Bajada', en: 'Tagline' }, inline: true, marks: ['bold', 'link'] }),
    cover: image({ label: { es: 'Imagen', en: 'Image' }, folder: 'blog' }),
    body: richText({ label: { es: 'Texto', en: 'Text' }, required: true, headings: [2, 3, 4] }),
    author: relation({ label: { es: 'Autor', en: 'Author' }, to: 'team' }),
    category: relation({ label: { es: 'Categoría', en: 'Category' }, to: 'categories' }),
    topics: multiSelect({ label: { es: 'Temas', en: 'Topics' }, max: 3, options: [{ label: { es: 'Obra', en: 'Construction' }, value: 'obra' }, { label: { es: 'Materiales', en: 'Materials' }, value: 'materiales' }, { label: { es: 'Estudio', en: 'Studio' }, value: 'estudio' }] }),
    seo: seo({ titleFrom: 'title', descriptionFrom: 'excerpt' })
  }, {
    singularLabel: { es: 'Artículo', en: 'Post' },
    tabLabel: { es: 'Artículos', en: 'Posts' },
    titleField: 'title',
    slugField: 'slug',
    path: '/blog/:slug',
    icon: 'pi-book'
  }),

  categories: collection({ es: 'Categorías', en: 'Categories' }, {
    name: text({ label: { es: 'Nombre', en: 'Name' }, required: true }),
    slug: slug({ label: 'URL', from: 'name' }),
    accent: color({ label: 'Color' })
  }, { singularLabel: { es: 'Categoría', en: 'Category' }, newLabel: { es: 'Nueva categoría', en: 'New category' }, titleField: 'name', slugField: 'slug', under: 'posts', referenceOnly: true }),

  team: collection({ es: 'Equipo', en: 'Team' }, {
    name: text({ label: { es: 'Nombre', en: 'Name' }, required: true, localized: false }),
    role: text({ label: { es: 'Rol', en: 'Role' } }),
    photo: image({ label: { es: 'Foto', en: 'Photo' }, folder: 'equipo' }),
    bio: textarea({ label: 'Bio', rows: 4 }),
    contact: row({
      email: email({ label: 'Email' }),
      linkedin: url({ label: 'LinkedIn' })
    }),
    since: date({ label: { es: 'En el estudio desde', en: 'At the studio since' } })
  }, { singularLabel: { es: 'Integrante', en: 'Team member' }, titleField: 'name', orderable: true, referenceOnly: true, icon: 'pi-users' }),

  faq: collection({ es: 'Preguntas frecuentes', en: 'FAQ' }, {
    question: text({ label: { es: 'Pregunta', en: 'Question' }, required: true }),
    answer: richText({ label: { es: 'Respuesta', en: 'Answer' }, required: true }),
    topic: select({ label: { es: 'Tema', en: 'Topic' }, options: [{ label: { es: 'Presupuestos', en: 'Budgets' }, value: 'budget' }, { label: { es: 'Obra', en: 'Construction' }, value: 'works' }, { label: { es: 'Plazos', en: 'Timing' }, value: 'timing' }] })
  }, { singularLabel: { es: 'Pregunta', en: 'Question' }, newLabel: { es: 'Nueva pregunta', en: 'New question' }, titleField: 'question', orderable: true, icon: 'pi-question-circle' })
})
