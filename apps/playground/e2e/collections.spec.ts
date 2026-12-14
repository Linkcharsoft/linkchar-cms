import { expect, test } from '@playwright/test'
import { admin, enrollTotp, PASSWORD, QA, totp } from './support/db'
import { autosaved, autosaveText, signIn, toast, watchConsole } from './support/panel'
import type { Page } from '@playwright/test'

const QUESTION = 'E2E ¿Cuánto tarda una obra?'

test.afterAll(async () => {
  await admin.from('documents').delete().eq('type', 'faq').like('data->question->>es', 'E2E%')
  await admin.from('documents').delete().eq('type', 'team').like('data->>name', 'E2E%')
})

const newMember = async (page: Page) => {
  await page.goto('/dashboard/colecciones/team')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Crear integrante' }).click()
  await page.waitForURL(/\/dashboard\/colecciones\/team\/[0-9a-f-]{36}$/)
  await page.waitForLoadState('networkidle')
  return page.url().split('/').pop()!
}

const storedName = async (id: string) => (await admin.from('documents').select('data').eq('id', id).single()).data?.data.name

test('creates, edits, trashes and restores a collection item', async ({ page }) => {
  const console = watchConsole(page)
  await signIn(page, QA.super.email)
  await page.goto('/dashboard/colecciones/faq')
  await page.waitForLoadState('networkidle')

  await page.getByRole('button', { name: 'Nueva pregunta' }).click()
  await page.waitForURL(/\/dashboard\/colecciones\/faq\/[0-9a-f-]{36}$/)
  await page.waitForLoadState('networkidle')

  await page.locator('#cms-question').fill(QUESTION)
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.type('Depende del proyecto: entre seis meses y un año.')
  await autosaved(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(QUESTION)

  await page.goto('/dashboard/colecciones/faq')
  await expect(page.getByRole('link', { name: QUESTION })).toBeVisible()

  await page.getByRole('link', { name: QUESTION }).click()
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Papelera' }).click()
  await page.locator('.ConfirmAction').getByRole('button', { name: 'Mandar a la papelera' }).click()
  await toast(page, 'Se mandó a la papelera')
  await expect(page).toHaveURL(/\/dashboard\/colecciones\/faq$/)

  await page.goto('/dashboard/papelera')
  const row = page.getByRole('row').filter({ hasText: QUESTION })
  await row.getByRole('button', { name: 'Recuperar' }).click()
  await toast(page, 'Recuperado')

  await page.goto('/dashboard/colecciones/faq')
  await expect(page.getByRole('link', { name: QUESTION })).toBeVisible()
  console.expectClean()
})

test('drops a draft nobody touched after a day, and keeps the fresh one', async ({ page }) => {
  await signIn(page, QA.super.email)
  await page.goto('/dashboard/colecciones/faq')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Nueva pregunta' }).click()
  await page.waitForURL(/\/dashboard\/colecciones\/faq\/[0-9a-f-]{36}$/)
  const fresh = page.url().split('/').pop()!

  const { data: row } = await admin.from('documents').select('data').eq('id', fresh).single()
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  const { data: old } = await admin.from('documents').insert({ type: 'faq', data: row!.data, visible: false, created_at: twoDaysAgo, updated_at: twoDaysAgo }).select('id').single()

  await page.goto('/dashboard/colecciones/faq')
  await page.waitForLoadState('networkidle')
  const ids = (await admin.from('documents').select('id').in('id', [fresh, old!.id])).data!.map(item => item.id)
  expect(ids).toEqual([fresh])

  await admin.from('documents').delete().eq('id', fresh)
})

test('generates the slug from the title in each language', async ({ page }) => {
  await signIn(page, QA.super.email)
  await page.goto('/dashboard/colecciones/posts')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Crear artículo' }).click()
  await page.waitForURL(/\/dashboard\/colecciones\/posts\/[0-9a-f-]{36}$/)
  await page.waitForLoadState('networkidle')

  await page.locator('#cms-title').fill('E2E Casa en el bosque')
  await expect(page.locator('#cms-slug')).toHaveValue('e2e-casa-en-el-bosque')
  await autosaved(page)

  const id = page.url().split('/').pop()!
  await admin.from('documents').delete().eq('id', id)
})

test('a repeated title saves the post with a free URL, and a URL typed by hand keeps the rest', async ({ page }) => {
  const newPost = async () => {
    await page.goto('/dashboard/colecciones/posts')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Crear artículo' }).click()
    await page.waitForURL(/\/dashboard\/colecciones\/posts\/[0-9a-f-]{36}$/)
    await page.waitForLoadState('networkidle')
    return page.url().split('/').pop()!
  }
  const stored = async (id: string) => (await admin.from('documents').select('slug, data').eq('id', id).single()).data!

  await signIn(page, QA.super.email)
  const first = await newPost()
  await page.locator('#cms-title').fill('E2E Casa repetida')
  await autosaved(page)
  const other = await newPost()
  await page.locator('#cms-title').fill('E2E Otra casa')
  await page.locator('#cms-slug').fill('e2e-direccion-tomada')
  await autosaved(page)

  const second = await newPost()
  await page.locator('#cms-title').fill('E2E Casa repetida')
  await expect(page.locator('#cms-slug')).toHaveValue('e2e-casa-repetida-2', { timeout: 15_000 })
  await autosaved(page)
  expect(await stored(second)).toMatchObject({ slug: 'e2e-casa-repetida-2', data: { title: { es: 'E2E Casa repetida' } } })

  await page.locator('#cms-slug').fill('e2e-direccion-tomada')
  await page.locator('#cms-excerpt').fill('E2E Resumen que se guarda igual')
  await expect(autosaveText(page)).toHaveText('Guardado, salvo la URL: ya la usa otro contenido', { timeout: 15_000 })
  await expect(page.getByText('Ya hay otro contenido con esta URL')).toBeVisible()
  expect(await stored(second)).toMatchObject({ slug: 'e2e-casa-repetida-2', data: { excerpt: { es: 'E2E Resumen que se guarda igual' } } })

  await admin.from('documents').delete().in('id', [first, other, second])
})

test('the relation search ends with an option that creates what was typed', async ({ page }) => {
  await signIn(page, QA.super.email)
  await page.goto('/dashboard/colecciones/posts')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Crear artículo' }).click()
  await page.waitForURL(/\/dashboard\/colecciones\/posts\/[0-9a-f-]{36}$/)
  await page.waitForLoadState('networkidle')
  const id = page.url().split('/').pop()!

  await page.locator('#cms-category').pressSequentially('E2E Hormigón', { delay: 50 })
  await page.getByRole('option', { name: 'Crear "E2E Hormigón"' }).click()
  await expect(page.locator('#create-related-title')).toHaveValue('E2E Hormigón')

  await admin.from('documents').delete().eq('id', id)
})

test('leaving the editor with an invalid field keeps the valid changes and says what was not saved', async ({ page }) => {
  const console = watchConsole(page)
  await signIn(page, QA.super.email)
  const id = await newMember(page)
  await page.locator('#cms-name').fill('E2E Integrante base')
  await autosaved(page)

  await page.locator('#cms-name').fill('E2E Integrante')
  await page.locator('#cms-linkedin').fill('www.ejemplo')
  await page.getByRole('link', { name: 'Medios' }).first().click()
  await page.waitForURL(/\/dashboard\/media$/)
  await toast(page, 'No se guardó LinkedIn en "E2E Integrante"')
  await expect.poll(() => storedName(id)).toBe('E2E Integrante')
  console.expectClean()
})

test('Review and publish stays on the editor and opens a field that could not be saved', async ({ page }) => {
  await signIn(page, QA.super.email)
  const id = await newMember(page)
  await page.locator('#cms-name').fill('E2E Integrante a revisar')
  await page.locator('#cms-linkedin').fill('www.ejemplo')
  await expect(autosaveText(page)).toContainText('Hay campos para corregir', { timeout: 15_000 })
  await expect.poll(() => storedName(id)).toBe('E2E Integrante a revisar')

  await page.getByRole('button', { name: 'Revisar y publicar' }).click()
  await expect(page.locator('#cms-linkedin')).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/team/${id}$`))
})

test('an item sent to the trash while it is edited stops saving and says what to do', async ({ page }) => {
  await signIn(page, QA.super.email)
  const id = await newMember(page)
  await page.locator('#cms-name').fill('E2E Integrante a la papelera')
  await autosaved(page)
  await admin.from('documents').update({ deleted_at: new Date().toISOString() }).eq('id', id)

  await page.locator('#cms-name').fill('E2E Integrante a la papelera, editado')
  await expect(autosaveText(page)).toContainText('En la papelera: ya no se guarda', { timeout: 15_000 })
  await toast(page, 'No pudimos guardar: lo mandaron a la papelera')
  await page.locator('#cms-name').fill('E2E Integrante a la papelera, otra vez')
  await page.waitForTimeout(3000)
  await expect(page.locator('[data-pc-name=toast][role=alert]')).toHaveCount(1)
  await expect(autosaveText(page)).toContainText('En la papelera: ya no se guarda')
})

test('a session that ends mid-edit keeps the changes and saves them once signed in again', async ({ page, context }) => {
  await signIn(page, QA.super.email)
  const id = await newMember(page)
  await page.locator('#cms-name').fill('E2E Integrante antes de vencer')
  await autosaved(page)

  await context.clearCookies()
  await page.locator('#cms-name').fill('E2E Integrante con la sesión vencida')
  const dialog = page.getByRole('dialog', { name: 'Tu sesión venció' })
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await expect(autosaveText(page)).toContainText('Sesión vencida: sin guardar')
  await expect(dialog).toContainText(`Entrás como ${QA.super.email}`)
  await dialog.locator('.DialogFooter').getByRole('button', { name: 'Cerrar' }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('link', { name: 'Medios' }).first().click()
  await page.locator('.ConfirmAction').getByRole('button', { name: 'Volver a entrar' }).click()
  await expect(dialog.getByLabel('Contraseña', { exact: true })).toBeFocused()
  await dialog.getByLabel('Contraseña', { exact: true }).fill('no-es-esta')
  await dialog.getByRole('button', { name: 'Entrar y guardar' }).click()
  await expect(dialog).toContainText('La contraseña no es correcta.')
  await dialog.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await dialog.getByRole('button', { name: 'Entrar y guardar' }).click()
  await toast(page, 'Guardamos tus cambios')
  await expect(dialog).toBeHidden()
  await expect(page.locator('#cms-name')).toBeFocused()
  await expect.poll(() => storedName(id)).toBe('E2E Integrante con la sesión vencida')
  await expect(page).toHaveURL(new RegExp(`/team/${id}$`))
})

test('signing in again asks for the code of an account with two-step verification', async ({ page, context }) => {
  test.setTimeout(120_000)
  const secret = await enrollTotp(QA.editor.email)
  try {
    await signIn(page, QA.editor.email)
    const first = totp(secret)
    await page.locator('#code').fill(first)
    await page.getByRole('button', { name: 'Verificar' }).click()
    await page.waitForURL(/\/dashboard$/)
    const id = await newMember(page)
    await page.locator('#cms-name').fill('E2E Integrante con verificación')
    await autosaved(page)

    await context.clearCookies()
    await page.locator('#cms-name').fill('E2E Integrante con verificación, de vuelta')
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
    await dialog.getByRole('button', { name: 'Entrar y guardar' }).click()
    await expect(dialog.getByRole('button', { name: 'Verificar y guardar' })).toBeVisible()
    await dialog.locator('#code').fill('000000')
    await dialog.getByRole('button', { name: 'Verificar y guardar' }).click()
    await expect(dialog).toContainText('El código no es correcto')
    // A code is good once: wait for the authenticator to show the next one.
    await expect.poll(() => totp(secret), { timeout: 35_000, intervals: [1000] }).not.toBe(first)
    await dialog.locator('#code').fill(totp(secret))
    await dialog.getByRole('button', { name: 'Verificar y guardar' }).click()
    await toast(page, 'Guardamos tus cambios')
    await expect(page.locator('#cms-name')).toBeFocused()
    await expect.poll(() => storedName(id)).toBe('E2E Integrante con verificación, de vuelta')
    await expect(page).toHaveURL(new RegExp(`/team/${id}$`))
  } finally {
    const { data } = await admin.auth.admin.mfa.listFactors({ userId: QA.editor.id })
    for (const factor of data?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: QA.editor.id, id: factor.id })
  }
})

test('Duplicate saves the pending edits first and stays on the editor when a field could not be saved', async ({ page }) => {
  await signIn(page, QA.super.email)
  const id = await newMember(page)
  await page.locator('#cms-name').fill('E2E Integrante a duplicar')
  await page.locator('#cms-linkedin').fill('www.ejemplo')
  await page.getByRole('button', { name: 'Duplicar' }).click()
  await expect(page.locator('#cms-linkedin')).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/team/${id}$`))
  await expect.poll(() => storedName(id)).toBe('E2E Integrante a duplicar')
})
