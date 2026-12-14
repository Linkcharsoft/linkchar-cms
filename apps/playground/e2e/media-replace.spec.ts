import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { admin, QA } from './support/db'
import { signIn, toast, watchConsole } from './support/panel'

const ALT = 'E2E Reemplazo de la fachada'
const TITLE = 'E2E Post del reemplazo'
const RUN = Date.now()
const OLD_PATH = `e2e/replace-${RUN}.png`
const FIXTURE = readFileSync(join(__dirname, 'fixtures', 'studio.png'))
const media = { id: randomUUID(), post: randomUUID() }

const stored = async (path: string) => {
  const folder = path.slice(0, path.lastIndexOf('/'))
  const name = path.slice(path.lastIndexOf('/') + 1)
  const { data } = await admin.storage.from('media').list(folder, { search: name })
  return (data ?? []).some(file => file.name === name)
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  await admin.storage.from('media').upload(OLD_PATH, FIXTURE, { contentType: 'image/png', upsert: true })
  await admin.from('media').insert({
    id: media.id, path: OLD_PATH, filename: 'e2e-reemplazo.png', folder: 'sitio', mime: 'image/png', size: FIXTURE.length,
    width: 160, height: 120, alt: { es: ALT }, caption: { es: 'E2E Epígrafe' }, created_by: QA.super.id
  })
  const post = { id: media.post, type: 'posts', slugs: { es: `e2e-reemplazo-${RUN}` }, data: { title: { es: TITLE }, cover: { es: media.id } } }
  await admin.from('documents').insert({ ...post, visible: true })
  await admin.from('published_documents').insert({ ...post, paths: { es: `/blog/e2e-reemplazo-${RUN}` }, published_by: QA.super.id })
})

test.afterAll(async () => {
  const { data: row } = await admin.from('media').select('path').eq('id', media.id).maybeSingle()
  const { data: retired } = await admin.from('media_retired').select('path').eq('media_id', media.id)
  await admin.from('published_documents').delete().eq('id', media.post)
  await admin.from('documents').delete().eq('id', media.post)
  await admin.from('media').delete().eq('id', media.id)
  await admin.storage.from('media').remove([OLD_PATH, ...(row ? [row.path] : []), ...(retired ?? []).map(item => item.path)])
})

test('replaces a file in use, publishes it alone and removes the old one after the publish', async ({ page }) => {
  const console = watchConsole(page)
  await signIn(page, QA.super.email)
  await page.goto('/dashboard/media')
  await page.waitForLoadState('networkidle')
  await page.getByPlaceholder('Buscar por nombre o descripción').fill(ALT)
  await expect(page.locator('.MediaGrid').getByRole('button')).toHaveCount(1)
  await page.locator('.MediaGrid').getByRole('button', { name: new RegExp(ALT) }).click()

  const details = page.locator('.MediaDetails')
  await expect(details.getByText(TITLE)).toBeVisible()
  await details.getByLabel('Elegir el archivo nuevo').setInputFiles({ name: 'studio-v2.png', mimeType: 'image/png', buffer: FIXTURE })
  const dialog = page.locator('.ReplaceMediaDialog')
  await expect(dialog).toContainText('Reemplazar "e2e-reemplazo.png"')
  await expect(dialog).toContainText('El archivo nuevo lo reemplaza en el lugar donde se usa.')
  await dialog.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await toast(page, 'Archivo reemplazado')
  await expect(details).toContainText(/Reemplazado el .+\. Sale con la próxima publicación\./)

  const { data: replaced } = await admin.from('media').select('path, filename, mime, alt, caption').eq('id', media.id).single()
  expect(replaced).toMatchObject({ filename: 'studio-v2.png', mime: 'image/webp', alt: { es: ALT }, caption: { es: 'E2E Epígrafe' } })
  expect(replaced!.path).toMatch(/^sitio\/\d{4}\/[0-9a-f-]{36}\.webp$/)
  expect(await stored(replaced!.path)).toBe(true)
  expect(await stored(OLD_PATH)).toBe(true)

  await page.keyboard.press('Escape')
  await expect(page.locator('.MediaGrid').getByRole('button', { name: new RegExp(ALT) })).toContainText('Reemplazado')

  await page.goto('/dashboard/publicar')
  await page.waitForLoadState('networkidle')
  const group = page.locator('.PublishPanel__Group').filter({ hasText: 'Archivos reemplazados' })
  await expect(group).toContainText('studio-v2.png')
  await expect(group).toContainText(`Se usa en ${TITLE}`)
  for (const untick of await page.getByRole('button', { name: 'Desmarcar todos' }).all()) await untick.click()
  await page.locator('[data-tour=publish-button]').click()
  const confirm = page.locator('.ConfirmAction')
  await expect(confirm).toContainText('Archivos reemplazados:')
  await expect(confirm).toContainText('studio-v2.png')
  await confirm.getByRole('button', { name: 'Publicar' }).click()
  await toast(page, 'Publicación en marcha')
  await expect(page.getByTestId('build-status')).toBeHidden({ timeout: 30_000 })
  await expect(page.locator('[data-tour=publish-history]')).toContainText('archivo')

  await page.reload()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.PublishPanel__Group').filter({ hasText: 'Archivos reemplazados' })).toHaveCount(0)

  await page.goto('/dashboard/media')
  await page.waitForLoadState('networkidle')
  await expect.poll(() => stored(OLD_PATH), { timeout: 15_000 }).toBe(false)
  expect(await stored(replaced!.path)).toBe(true)
  const { count } = await admin.from('media_retired').select('path', { count: 'exact', head: true }).eq('media_id', media.id)
  expect(count).toBe(0)
  console.expectClean()
})
