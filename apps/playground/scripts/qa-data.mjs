import { createHmac } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error(`QA data only goes to a local Supabase, not "${url}"`)

const auth = { persistSession: false, autoRefreshToken: false }
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? '', { auth })
const PASSWORD = 'QaLocal12345'
const STATE = '.qa-data.json'
const SUPER = 'a0000000-0000-0000-0000-000000000001'
const EDITOR = 'a0000000-0000-0000-0000-000000000002'

const USERS = [
  { key: 'admin', email: 'qa-admin@local.test', name: 'QA Admin', role: 'admin' },
  { key: 'publisher', email: 'qa-publisher@local.test', name: 'QA Publicadora', role: 'editor', canPublish: true },
  { key: 'mfa', email: 'qa-mfa@local.test', name: 'QA Con verificación', role: 'editor', mfa: true },
  { key: 'inactive', email: 'qa-inactive@local.test', name: 'QA Inactivo', role: 'editor', active: false },
  { key: 'long', email: 'qa-maria-fernanda-de-los-angeles-etcheverry@local.test', name: 'María Fernanda de los Ángeles Etcheverry-Lancaster Rodríguez Peña', role: 'editor' }
]
const INVITED = { email: 'qa-invited@local.test', name: 'QA Invitada', role: 'editor' }
const QA_EMAILS = [...USERS.map(user => user.email), INVITED.email]

const must = (label, { data, error }) => {
  if (error) throw new Error(`${label}: ${error.message}`)
  return data
}

const id = (group, n) => `d0000000-0000-0000-${group}-${String(n).padStart(12, '0')}`
const ago = (hours) => new Date(Date.now() - hours * 3600_000).toISOString()
const both = (es, en) => ({ es, en })
const doc = (...blocks) => ({ type: 'doc', content: blocks })
const p = (text, marks) => ({ type: 'paragraph', content: [{ type: 'text', text, ...(marks ? { marks } : {}) }] })
const h = (level, text) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text }] })
const ul = (...items) => ({ type: 'bulletList', content: items.map(text => ({ type: 'listItem', content: [p(text)] })) })

const totp = (secret, at = Date.now()) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const char of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(char).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map(byte => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)))
  const digest = createHmac('sha1', key).update(counter).digest()
  const offset = digest[digest.length - 1] & 0xf
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

const png = (width, height, from, to) => {
  const stride = width * 3 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = (x / width + y / height) / 2
      for (let c = 0; c < 3; c++) raw[y * stride + 1 + x * 3 + c] = Math.round(from[c] + (to[c] - from[c]) * t)
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const pdf = (title) => {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${44 + title.length} >>\nstream\nBT /F1 24 Tf 72 760 Td (${title}) Tj ET\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ]
  let out = '%PDF-1.4\n'
  const offsets = objects.map((body, index) => {
    const offset = out.length
    out += `${index + 1} 0 obj\n${body}\nendobj\n`
    return offset
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out)
}

// A replacement takes a library path ({folder}/{year}/{uuid}), as replace_media asks: this uuid prefix marks the QA ones.
const QA_FILE = '0ae0a000-0000-4000-8000-'

const clear = async () => {
  const qaUsers = (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.filter(user => QA_EMAILS.includes(user.email ?? ''))
  const replaced = must('replaced media', await admin.from('media').select('path').like('path', `%/${QA_FILE}%`))
  must('activity', await admin.from('activity_log').delete().not('details->qa', 'is', null))
  must('publish log', await admin.from('publish_log').delete().like('job_id', 'qa-%'))
  must('documents', await admin.from('documents').delete().gte('id', id('0000', 0)).lte('id', 'd0000000-ffff-ffff-ffff-ffffffffffff'))
  for (const pattern of ['qa/%', `%/${QA_FILE}%`]) {
    must('posters', await admin.from('media').update({ poster_id: null }).like('path', pattern))
    must('media', await admin.from('media').delete().like('path', pattern))
  }
  if (replaced.length) must('storage remove replaced', await admin.storage.from('media').remove(replaced.map(row => row.path)))
  const files = must('storage list', await admin.storage.from('media').list('qa', { limit: 1000 }))
  if (files.length) must('storage remove', await admin.storage.from('media').remove(files.map(file => `qa/${file.name}`)))
  for (const user of qaUsers) must(`delete ${user.email}`, await admin.auth.admin.deleteUser(user.id))
}

const createUsers = async () => {
  const ids = { super: SUPER, editor: EDITOR }
  let secret = null
  for (const user of USERS) {
    const created = must(`user ${user.email}`, await admin.auth.admin.createUser({ email: user.email, password: PASSWORD, email_confirm: true, user_metadata: { name: user.name } }))
    ids[user.key] = created.user.id
    must(`profile ${user.email}`, await admin.from('profiles').update({
      name: user.name,
      role: user.role,
      can_publish: !!user.canPublish,
      active: user.active !== false,
      seen_tours: ['welcome', 'pages', 'page-editor', 'site', 'document', 'collection', 'media', 'publish', 'account']
    }).eq('id', created.user.id))
    if (user.active === false) must('ban', await admin.auth.admin.updateUserById(created.user.id, { ban_duration: '876000h' }))
    if (user.mfa) {
      const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '', { auth })
      must('sign in', await client.auth.signInWithPassword({ email: user.email, password: PASSWORD }))
      const factor = must('enroll', await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Teléfono de QA' }))
      secret = factor.totp.secret
      const challenge = must('challenge', await client.auth.mfa.challenge({ factorId: factor.id }))
      must('verify', await client.auth.mfa.verify({ factorId: factor.id, challengeId: challenge.id, code: totp(secret) }))
    }
  }
  const invited = must('invite', await admin.auth.admin.inviteUserByEmail(INVITED.email, { data: { name: INVITED.name } }))
  ids.invited = invited.user.id
  must('invited profile', await admin.from('profiles').update({ name: INVITED.name, role: INVITED.role }).eq('id', invited.user.id))
  return { ids, secret }
}

const COLORS = [[31, 95, 168], [217, 45, 32], [110, 20, 190], [14, 120, 90], [200, 140, 30], [60, 60, 70]]

const createMedia = async (users) => {
  const created = {}
  const add = async (key, { name, ext = 'png', mime = 'image/png', body, width, height, folder, alt = {}, caption = {}, deleted, by = users.editor, poster, duration }) => {
    const path = `qa/${key}.${ext}`
    must(`upload ${key}`, await admin.storage.from('media').upload(path, body, { contentType: mime, upsert: true }))
    const row = must(`media ${key}`, await admin.from('media').insert({
      path, filename: `${name}.${ext}`, folder, mime, size: body.length, width, height, alt, caption,
      created_by: by, created_at: ago(24 * 20 - Object.keys(created).length * 9),
      deleted_at: deleted ? ago(deleted) : null, poster_id: poster ?? null, duration: duration ?? null
    }).select('id').single())
    created[key] = row.id
    return row.id
  }
  const image = (key, name, width, height, color, options = {}) =>
    add(key, { name, body: png(width, height, COLORS[color % COLORS.length], COLORS[(color + 2) % COLORS.length]), width, height, ...options })

  await image('fachada', 'fachada-principal', 1600, 900, 0, { folder: 'proyectos', alt: both('Fachada de ladrillo con ventanas altas', 'Brick front with tall windows'), caption: both('Casa Patio, 2024', 'Patio House, 2024') })
  await image('patio', 'patio-interior', 900, 1200, 1, { folder: 'proyectos', alt: { es: 'Patio interior con plantas' }, caption: { es: 'El patio ordena toda la casa' } })
  await image('plano', 'plano-planta-baja', 2400, 500, 2, { folder: 'proyectos' })
  await image('escalera', 'detalle-escalera', 1000, 1000, 3, { folder: 'proyectos', alt: both('Escalera de hormigón visto', 'Exposed concrete staircase') })
  await image('aerea', 'vista-aerea-del-conjunto-de-viviendas-en-la-ladera-norte-con-la-ruta-provincial-de-fondo-version-final-corregida', 1200, 800, 4, {
    folder: 'proyectos',
    alt: both(
      'Vista aérea del conjunto de doce viviendas escalonadas sobre la ladera norte, con los techos verdes, los patios de cada unidad, el camino interno de acceso y la ruta provincial que bordea el terreno al fondo',
      'Aerial view of the twelve stepped homes on the north slope, with green roofs, each unit\'s courtyard, the internal access road and the provincial route along the back of the site'
    )
  })
  await image('sinespacios', 'IMG20261104WA0023ESTUDIONORTEFACHADAPRINCIPALVISTADESDELACALLEDEFRENTEALATARDECER', 1080, 1350, 5, { folder: 'sitio', alt: { es: 'Fachada al atardecer' } })
  await image('retrato', 'retrato-equipo', 600, 600, 1, { folder: 'equipo', alt: both('El equipo en el taller', 'The team in the workshop') })
  for (let n = 1; n <= 34; n++) {
    const folder = ['proyectos', 'blog', 'sitio', 'equipo'][n % 4]
    const alt = n % 5 === 0 ? {} : n % 3 === 0 ? { es: `Obra ${n}, vista general` } : both(`Obra ${n}, vista general`, `Work ${n}, overview`)
    await image(`obra-${n}`, `obra-${String(n).padStart(2, '0')}`, 480 + (n % 3) * 160, 360 + (n % 4) * 90, n, { folder, alt, by: n % 2 ? users.editor : users.publisher })
  }
  const poster = await image('portada-video', 'recorrido-casa-patio-portada', 1280, 720, 0, { folder: 'proyectos', alt: both('Portada del recorrido', 'Walkthrough cover') })
  await add('video', { name: 'recorrido-casa-patio', ext: 'mp4', mime: 'video/mp4', body: readFileSync('e2e/fixtures/clip.mp4'), width: 320, height: 240, folder: 'proyectos', poster, duration: 2, alt: both('Recorrido por la Casa Patio', 'Patio House walkthrough') })
  await add('video-sin-portada', { name: 'obra-en-curso-timelapse', ext: 'webm', mime: 'video/webm', body: readFileSync('e2e/fixtures/clip.webm'), width: 320, height: 240, folder: 'proyectos', duration: 1 })
  await add('ficha', { name: 'ficha-tecnica-casa-patio', ext: 'pdf', mime: 'application/pdf', body: pdf('Ficha tecnica Casa Patio'), folder: 'proyectos' })
  await image('sin-uso', 'logo-alternativo', 600, 600, 3, { folder: 'sitio', alt: both('Logo en una tinta', 'One-colour logo') })
  await image('borrada-1', 'render-descartado', 800, 600, 2, { folder: 'proyectos', deleted: 30 })
  await image('borrada-2', 'foto-movida', 800, 600, 4, { folder: 'blog', deleted: 70, alt: { es: 'Foto movida' } })
  await image('borrada-3', 'logo-viejo', 400, 400, 5, { folder: 'sitio', deleted: 200 })
  return created
}

const POST_TITLES = [
  ['Cómo leer un plano sin ser arquitecto', 'How to read a floor plan without being an architect'],
  ['Cinco errores comunes al reformar una cocina', 'Five common mistakes when renovating a kitchen'],
  ['Ladrillo visto: ventajas y cuidados', 'Exposed brick: pros and care'],
  ['Qué es la ventilación cruzada', 'What cross ventilation is'],
  ['Presupuesto de obra: qué incluye', 'Building budget: what it includes'],
  ['Techos verdes en clima templado', 'Green roofs in a temperate climate'],
  ['Aberturas de aluminio o de madera', 'Aluminium or wooden windows'],
  ['La luz del norte en el hemisferio sur', 'Northern light in the southern hemisphere'],
  ['Ampliar sin mudarse', 'Extending without moving out'],
  ['Pisos de cemento alisado', 'Polished cement floors']
]

const postData = (title, slug, extras = {}) => ({
  title, slug,
  excerpt: both('Una guía corta para decidir con información.', 'A short guide to decide with information.'),
  body: both(doc(p('Texto del artículo.')), doc(p('Article text.'))),
  publishedAt: ago(24 * 30),
  ...extras
})

const createDocuments = async (users, media) => {
  const docs = []
  const versions = []
  const add = (row) => docs.push({ visible: true, created_by: users.editor, updated_by: users.editor, ...row })

  const team = [
    ['Lucía Ferrari', both('Socia fundadora', 'Founding partner')],
    ['Tomás Ibarra', both('Arquitecto', 'Architect')],
    ['Ana Kowalski', both('Interiorista', 'Interior designer')],
    ['Martín Sosa', both('Director de obra', 'Site manager')],
    ['Carla Méndez', { es: 'Administración', en: '' }]
  ]
  team.forEach(([name, role], index) => add({
    id: id('0001', index + 1), type: 'team', sort_order: index + 1, published: true,
    data: { name, role, bio: both('Trabaja en el estudio desde hace años.', 'Has worked at the studio for years.'), email: `${name.split(' ')[0].toLowerCase()}@estudionorte.test`, since: '2018-03-01', photo: index === 0 ? both(media.retrato, null) : both(null, null) }
  }))
  add({ id: id('0001', 6), type: 'team', sort_order: 6, published: true, deleted_at: ago(48), data: { name: 'Julián Ex Integrante', role: both('Pasante', 'Intern') } })

  const categories = [['Obra', 'Works'], ['Materiales', 'Materials'], ['Estudio', 'Studio'], ['Normativa', '']]
  categories.forEach(([es, en], index) => add({
    id: id('0002', index + 1), type: 'categories', published: true,
    slug: es.toLowerCase(), slugs: { es: es.toLowerCase(), ...(en ? { en: en.toLowerCase() } : {}) },
    data: { name: both(es, en), slug: both(es.toLowerCase(), en.toLowerCase()), accent: ['#1f5fa8', '#d92d20', '#6e14be', '#0e7a5a'][index] }
  }))
  add({ id: id('0002', 5), type: 'categories', published: true, deleted_at: ago(30), slug: 'eventos', slugs: { es: 'eventos', en: 'events' }, data: { name: both('Eventos', 'Events'), slug: both('eventos', 'events') } })

  const longTitle = 'Guía completa para planificar la ampliación de una casa chorizo en Buenos Aires sin perder luz natural ni la ventilación'
  const longBody = doc(
    h(2, 'Antes de empezar: qué permite el código de edificación de la ciudad para lotes angostos y profundos'),
    p('La casa chorizo es una tipología muy común en los barrios del sur y del oeste de la ciudad. Su planta larga y angosta, con habitaciones en hilera sobre un patio lateral, tiene virtudes que conviene conservar cuando se amplía: la ventilación cruzada, la luz que entra por el patio y la relación directa entre interior y exterior.'),
    p('Esta guía repasa los pasos más habituales, los errores que vemos con frecuencia y las preguntas que conviene hacerse antes de llamar a un arquitecto. Revisá también la normativa vigente en https://buenosaires.gob.ar/desarrollourbano/codigo-urbanistico-y-de-edificacion/planos-y-anexos-actualizados-version-2026-final.pdf', [{ type: 'bold' }]),
    h(3, 'Lo primero: relevar lo que existe'),
    ul('Medidas reales de cada ambiente, no las del plano municipal.', 'Estado de las cubiertas, de los muros medianeros y de las instalaciones.', 'Orientación del patio y horas de sol en invierno.', 'Superficie construida aprobada y superficie construida real.'),
    h(3, 'Después: decidir hacia dónde crecer'),
    p('Crecer hacia arriba suele ser la opción más eficiente, pero exige verificar la estructura existente. Crecer hacia el fondo reduce el patio y con él la luz de todas las habitaciones. En la mayoría de los casos recomendamos una combinación: una planta alta retirada de la línea de fachada y un patio que no pierda superficie.'),
    h(2, 'Costos, plazos y permisos'),
    p('Una ampliación de 40 m² con estructura independiente demora entre seis y nueve meses, incluidos los permisos. El presupuesto depende de las terminaciones, pero la estructura y las instalaciones representan cerca de la mitad del total.'),
    p('Palabra larga para probar el corte: Anticonstitucionalísimamenteinterdisciplinariamenteelectroencefalográficamente.')
  )
  const post = (n, row) => add({ id: id('0003', n), type: 'posts', ...row })
  const postSlug = (es, en) => ({ slug: es, slugs: en ? { es, en } : { es } })

  post(1, {
    ...postSlug('guia-ampliacion-casa-chorizo', 'guide-extending-a-chorizo-house'), published: true, changed: true,
    data: postData(both(longTitle, 'A complete guide to planning the extension of a long narrow Buenos Aires house without losing daylight or cross airflow'), both('guia-ampliacion-casa-chorizo', 'guide-extending-a-chorizo-house'), {
      excerpt: both('Todo lo que conviene saber antes de ampliar una casa chorizo: normativa, relevamiento, hacia dónde crecer, cuánto cuesta y cuánto tarda, con ejemplos de obras reales del estudio en la ciudad.', 'Everything worth knowing before extending a long narrow house: rules, survey, where to grow, cost and timing, with examples of real studio works across the city.'),
      body: both(longBody, doc(p('English version of the guide, shorter on purpose.'))),
      author: id('0001', 1), category: id('0002', 1), topics: ['obra', 'materiales', 'estudio'], cover: both(media.fachada, null)
    })
  })
  post(2, {
    ...postSlug('hormigon-armado-sustentable', 'sustainable-reinforced-concrete'), published: true,
    data: postData(both('Hormigónarmadoprefabricadoysustentableparaviviendasunifamiliares: una revisión', 'Sustainablereinforcedprecastconcreteforsinglefamilyhomes: a review'), both('hormigon-armado-sustentable', 'sustainable-reinforced-concrete'), { author: id('0001', 2), cover: both(media.sinespacios, null) })
  })
  post(3, {
    ...postSlug('solo-en-espanol'), published: false,
    data: postData(both('Cómo elegir pisos de madera para una casa con chicos', ''), both('solo-en-espanol', ''), { excerpt: both('La madera cambia con la luz y el uso.', ''), body: both(doc(p('La madera cambia con la luz y el uso.')), null), cover: both(media.patio, null) })
  })
  post(4, {
    ...postSlug('autor-en-papelera', 'author-in-trash'), published: true,
    data: postData(both('Entrevista a un ex integrante del estudio', 'Interview with a former studio member'), both('autor-en-papelera', 'author-in-trash'), { author: id('0001', 6), category: id('0002', 5) })
  })
  post(5, {
    ...postSlug('autor-eliminado', 'deleted-author'), published: false,
    data: postData(both('Nota con un autor que ya no existe', 'Post whose author no longer exists'), both('autor-eliminado', 'deleted-author'), { author: 'd0000000-0000-0000-0001-0000000000ff' })
  })
  post(6, { ...postSlug('borrador-oculto', 'hidden-draft'), visible: false, data: postData(both('Borrador oculto: ideas para la próxima nota', 'Hidden draft: ideas for the next post'), both('borrador-oculto', 'hidden-draft')) })
  post(7, {
    ...postSlug('historial-largo', 'long-history'), published: true,
    data: postData(both('Una nota con muchas versiones', 'A post with many versions'), both('historial-largo', 'long-history'), { excerpt: both('Versión actual del resumen.', 'Current version of the excerpt.') })
  })
  post(8, { ...postSlug('se-va-a-despublicar', 'about-to-be-unpublished'), published: true, visible: false, data: postData(both('Nota que se va a despublicar', 'Post about to be unpublished'), both('se-va-a-despublicar', 'about-to-be-unpublished')) })
  post(9, { ...postSlug('nota-en-papelera', 'post-in-trash'), published: true, deleted_at: ago(5), data: postData(both('Nota publicada que está en la papelera', 'Published post in the trash'), both('nota-en-papelera', 'post-in-trash')) })
  post(10, { ...postSlug('borrador-en-papelera'), deleted_at: ago(26), data: postData(both('Borrador descartado', ''), both('borrador-en-papelera', '')) })
  post(50, {
    ...postSlug('reciclar-ladrillo-de-demolicion', 'reusing-demolition-brick'), published: true,
    data: postData(both('Reciclar ladrillo de demolición en una obra nueva', 'Reusing demolition brick in a new build'), both('reciclar-ladrillo-de-demolicion', 'reusing-demolition-brick'), {
      excerpt: both('Qué ladrillos se pueden reusar y cómo limpiarlos.', 'Which bricks can be reused and how to clean them.'), body: both(doc(p('Texto revisado del artículo.')), null)
    }),
    live: postData(both('Reciclar ladrillo de demolición en una obra nueva', 'Reusing demolition brick in a new build'), both('reciclar-ladrillo-de-demolicion', 'reusing-demolition-brick'))
  })
  post(49, { ...postSlug('presupuesto-estructura-metalica'), deleted_at: ago(40), data: postData(both('Presupuestoparaampliaciónconestructurametálicaylosaalivianada (borrador)', ''), both('presupuesto-estructura-metalica', '')) })
  for (let n = 11; n <= 48; n++) {
    const [es, en] = POST_TITLES[n % POST_TITLES.length]
    const suffix = Math.floor(n / POST_TITLES.length)
    const slugEs = `${es.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/ +/g, '-')}-${n}`
    const state = n % 7 === 0 ? 'new' : n % 5 === 0 ? 'changed' : 'published'
    post(n, {
      ...postSlug(slugEs, `${en.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ +/g, '-')}-${n}`),
      published: state !== 'new', changed: state === 'changed',
      created_by: n % 2 ? users.editor : users.publisher, updated_by: n % 3 ? users.editor : users.admin,
      data: postData(both(`${es}${suffix > 1 ? ` (parte ${suffix})` : ''}`, `${en}${suffix > 1 ? ` (part ${suffix})` : ''}`), both(slugEs, `${en.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ +/g, '-')}-${n}`), {
        author: id('0001', (n % 5) + 1), category: id('0002', (n % 4) + 1), publishedAt: ago(24 * (60 - n)), cover: both(media[`obra-${(n % 34) + 1}`], null)
      }),
      age: 24 * (60 - n)
    })
  }

  const project = (n, row) => add({ id: id('0004', n), type: 'projects', ...row })
  const projectData = (title, slug, extras = {}) => ({
    title, slug, year: 2020 + (title.es.length % 5), area: 120 + title.es.length, client: 'Familia Rossi', location: both('Rosario', 'Rosario'),
    summary: both('Vivienda unifamiliar organizada alrededor de un patio.', 'Single-family home arranged around a courtyard.'),
    cover: both(media.fachada, null), photos: both([media.patio, media.escalera, media.plano, media.aerea], []),
    body: both(doc(p('Descripción del proyecto.')), doc(p('Project description.'))), featured: false, ...extras
  })
  project(1, {
    slug: 'casa-patio', slugs: { es: 'casa-patio', en: 'patio-house' }, published: true, changed: true,
    data: projectData(both('Casa Patio', 'Patio House'), both('casa-patio', 'patio-house'), { video: both(media.video, null), brochure: both(media.ficha, null), satisfaction: 5, category: id('0002', 1), featured: true })
  })
  project(2, {
    slug: 'conjunto-ladera-norte', slugs: { es: 'conjunto-ladera-norte' }, published: false,
    data: projectData(both('Conjunto de viviendas escalonadas Ladera Norte: doce unidades con patio y techo verde vivo', ''), both('conjunto-ladera-norte', ''), { cover: both(media.aerea, null), summary: both('Doce viviendas escalonadas.', ''), body: both(doc(p('Doce viviendas.')), null) })
  })
  project(3, {
    slug: 'oficinasdelpuertomaderoremodelacionintegral', slugs: { es: 'oficinasdelpuertomaderoremodelacionintegral', en: 'puertomaderoofficesfullremodel' }, published: true,
    data: projectData(both('Oficinasdelpuertomaderoremodelacionintegraldeplantalibre', 'Puertomaderoofficesfullremodelopenplan'), both('oficinasdelpuertomaderoremodelacionintegral', 'puertomaderoofficesfullremodel'), { cover: both(media.sinespacios, null), video: both(media['video-sin-portada'], null) })
  })
  for (let n = 4; n <= 8; n++) {
    project(n, {
      slug: `obra-${n}`, slugs: { es: `obra-${n}`, en: `work-${n}` }, published: n !== 8,
      data: projectData(both(`Casa en el barrio ${n}`, `House in neighbourhood ${n}`), both(`obra-${n}`, `work-${n}`), { cover: both(media[`obra-${n}`], null), photos: both([media[`obra-${n + 1}`], media[`obra-${n + 2}`]], []), category: id('0002', (n % 4) + 1) })
    })
  }
  project(9, { slug: 'proyecto-cancelado', slugs: { es: 'proyecto-cancelado', en: 'cancelled-project' }, published: true, deleted_at: ago(12), data: projectData(both('Proyecto cancelado', 'Cancelled project'), both('proyecto-cancelado', 'cancelled-project')) })

  add({ id: id('0005', 1), type: 'faq', sort_order: 1, deleted_at: ago(100), data: { question: both('¿Hacen obras fuera de la ciudad?', 'Do you work outside the city?'), answer: both(doc(p('Sí, en toda la provincia.')), doc(p('Yes, across the province.'))) } })

  const history = docs.find(row => row.id === id('0003', 7))
  const steps = [
    ['publish', 24 * 20, users.editor, 'Primera versión del resumen.'],
    ['checkpoint', 24 * 15, users.publisher, 'Resumen corregido por la publicadora.'],
    ['publish', 24 * 12, users.publisher, 'Resumen con el dato de la obra.'],
    ['discard', 24 * 8, users.editor, 'Un cambio que se descartó.'],
    ['restore', 24 * 6, users.admin, 'Primera versión del resumen.'],
    ['conflict', 24 * 3, users.editor, 'Versión que chocó con otra edición.'],
    ['publish', 24 * 1, users.admin, 'Versión actual del resumen.']
  ]
  for (const [reason, hours, by, excerpt] of steps) {
    versions.push({ document_id: history.id, reason, created_at: ago(hours), created_by: by, data: { ...history.data, excerpt: both(excerpt, '') } })
  }
  return { docs, versions }
}

const PATHS = {
  posts: row => ({ es: `/blog/${row.slugs.es}`, ...(row.slugs.en ? { en: `/en/blog/${row.slugs.en}` } : {}) }),
  projects: row => ({ es: `/proyectos/${row.slugs.es}`, ...(row.slugs.en ? { en: `/en/projects/${row.slugs.en}` } : {}) })
}

const insertDocuments = async ({ docs, versions }, users) => {
  const columns = row => Object.fromEntries(Object.entries(row).filter(([key]) => !['published', 'changed', 'age', 'live'].includes(key)))
  const rows = docs.map(row => ({
    key: null, slug: null, sort_order: 0, deleted_at: null, ...columns(row),
    slugs: row.slugs ?? {}, created_at: ago((row.age ?? 24 * 30) + 2), updated_at: ago(row.age ?? 24 * 2)
  }))
  must('documents', await admin.from('documents').insert(rows))
  const published = docs.filter(row => row.published).map(row => ({
    id: row.id, type: row.type, key: row.key ?? null, slug: row.slug ?? null, slugs: row.slugs ?? {}, sort_order: row.sort_order ?? 0,
    paths: PATHS[row.type]?.(row) ?? {},
    data: row.live ?? (row.changed ? { ...row.data, excerpt: both('Resumen de la versión publicada, anterior al cambio.', 'Excerpt of the published version.') } : row.data),
    published_at: ago((row.age ?? 24 * 3) + 1), published_by: users.admin
  }))
  must('published', await admin.from('published_documents').insert(published))
  must('versions', await admin.from('document_versions').insert(versions))
  return published
}

const createPublishLog = async (users, published) => {
  const items = published.slice(0, 14).map(row => ({ id: row.id, type: row.type, action: 'publish' }))
  const rows = [
    { job_id: 'qa-1', requested_by: users.admin, requested_at: ago(24 * 9), documents_count: 14, items, build_status: 'success', finished_at: ago(24 * 9 - 0.1) },
    { job_id: 'qa-2', requested_by: users.publisher, requested_at: ago(24 * 6), documents_count: 3, removed_count: 1, items: [...items.slice(0, 3), { id: id('0003', 9), type: 'posts', action: 'unpublish' }], build_status: 'success', finished_at: ago(24 * 6 - 0.1) },
    { job_id: 'qa-3', requested_by: users.publisher, requested_at: ago(24 * 4), documents_count: 2, items: items.slice(3, 5), build_status: 'failed', error_code: 'hook_refused', error_detail: 'HTTP 403', finished_at: ago(24 * 4) },
    { job_id: 'qa-4', requested_by: users.admin, requested_at: ago(24 * 2), documents_count: 2, items: items.slice(3, 5), build_status: 'success', finished_at: ago(24 * 2 - 0.1) },
    { job_id: 'qa-5', requested_by: users.publisher, requested_at: ago(0.05), documents_count: 1, items: items.slice(5, 6), build_status: 'failed', error_code: 'build_failed', error_detail: 'Amplify job 4821: npm ERR! code ELIFECYCLE', finished_at: ago(0.04) }
  ]
  must('publish log', await admin.from('publish_log').insert(rows.map(row => ({ removed_count: 0, error_code: null, error_detail: null, ...row }))))
}

// Through the same function the panel calls, as qa-editor: retrato went live with qa-4, the rest wait for the next publish.
const createReplacements = async (users, media) => {
  const editor = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '', { auth })
  must('sign in qa-editor', await editor.auth.signInWithPassword({ email: 'qa-editor@local.test', password: PASSWORD }))
  let files = 0
  const replace = async (key, { folder, name, ext = 'png', mime = 'image/png', body, width = null, height = null }) => {
    const path = `${folder}/2026/${QA_FILE}${String(++files).padStart(12, '0')}.${ext}`
    must(`upload ${path}`, await admin.storage.from('media').upload(path, body, { contentType: mime, upsert: true }))
    must(`replace ${key}`, await editor.rpc('replace_media', { p_id: media[key], p_path: path, p_filename: `${name}.${ext}`, p_mime: mime, p_size: body.length, p_width: width, p_height: height }))
    return { id: media[key], name: `${name}.${ext}`, path }
  }
  const live = await replace('retrato', { folder: 'equipo', name: 'retrato-equipo-2026', body: png(600, 600, COLORS[4], COLORS[0]), width: 600, height: 600 })
  must('backdate retrato', await admin.from('media').update({ replaced_at: ago(24 * 3) }).eq('id', live.id))
  must('backdate retired', await admin.from('media_retired').update({ retired_at: ago(24 * 3) }).eq('media_id', live.id))
  must('publish with retrato', await admin.from('publish_log').update({ media: [{ id: live.id, name: live.name }] }).eq('job_id', 'qa-4'))
  const pending = [
    await replace('fachada', { folder: 'proyectos', name: 'fachada-principal-2026', body: png(1600, 900, COLORS[2], COLORS[5]), width: 1600, height: 900 }),
    await replace('ficha', { folder: 'proyectos', name: 'ficha-tecnica-casa-patio-rev-b', ext: 'pdf', mime: 'application/pdf', body: pdf('Ficha tecnica Casa Patio rev B') }),
    await replace('sin-uso', { folder: 'sitio', name: 'logo-alternativo-v2', body: png(600, 600, COLORS[5], COLORS[1]), width: 600, height: 600 })
  ]
  const rows = [[live, ago(24 * 3)], ...pending.map(item => [item, ago(0)])]
  must('replace activity', await admin.from('activity_log').insert(rows.map(([item, at]) => ({
    user_id: users.editor, action: 'media.replace', created_at: at, details: { qa: true, mediaId: item.id, path: item.path, name: item.name }
  }))))
  await editor.auth.signOut({ scope: 'local' })
}

const createActivity = async (users, docs) => {
  const people = [users.super, users.editor, users.admin, users.publisher, users.mfa]
  const posts = docs.filter(row => row.type === 'posts' && !row.deleted_at)
  const rows = []
  for (let n = 0; n < 90; n++) {
    const user = people[n % people.length]
    const post = posts[n % posts.length]
    const kind = n % 9
    const row = { user_id: user, created_at: ago(n * 6 + 1), details: { qa: true } }
    if (kind === 0) Object.assign(row, { action: 'site.publish', details: { qa: true, published: 3 + (n % 4), removed: n % 3 ? 0 : 1 } })
    else if (kind === 1) Object.assign(row, { action: 'media.upload', details: { qa: true, path: `qa/obra-${(n % 34) + 1}.png` } })
    else if (kind === 2) Object.assign(row, { action: 'auth.login', details: { qa: true, mfa: user === users.mfa } })
    else if (kind === 3) Object.assign(row, { action: 'document.trash', document_id: id('0003', 9) })
    else if (kind === 4) Object.assign(row, { action: 'user.invite', details: { qa: true, email: INVITED.email, role: 'editor' } })
    else if (kind === 5) Object.assign(row, { action: 'profile.update', details: { qa: true, name: 'QA Editor' } })
    else if (kind === 6) Object.assign(row, { action: 'document.restore', document_id: id('0003', 7) })
    else Object.assign(row, { action: 'document.create', document_id: post.id })
    rows.push(row)
  }
  rows.push({ user_id: users.publisher, action: 'document.create', document_id: id('0003', 2), created_at: ago(0.5), details: { qa: true } })
  must('activity', await admin.from('activity_log').insert(rows))
}

const command = process.argv[2] ?? 'up'

if (command === 'totp') {
  const { secret } = JSON.parse(readFileSync(STATE, 'utf8'))
  console.log(totp(secret))
} else if (command === 'down') {
  await clear()
  console.log('QA data removed')
} else if (command === 'up') {
  await clear()
  const { ids, secret } = await createUsers()
  const media = await createMedia(ids)
  const content = await createDocuments(ids, media)
  const published = await insertDocuments(content, ids)
  await createPublishLog(ids, published)
  await createActivity(ids, content.docs)
  await createReplacements(ids, media)
  writeFileSync(STATE, JSON.stringify({ secret, users: ids }, null, 2))
  console.log(`QA data ready: ${content.docs.length} documents, ${Object.keys(media).length} media, ${USERS.length + 1} extra accounts. TOTP secret for qa-mfa: ${secret}`)
} else {
  console.error('Usage: node scripts/qa-data.mjs [up|down|totp]')
  process.exitCode = 1
}
