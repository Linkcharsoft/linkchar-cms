import { expect, test } from '@playwright/test'
import { admin, QA } from './support/db'
import { autosaved, signIn, watchConsole } from './support/panel'

const homeTitle = async () => {
  const { data } = await admin.from('documents').select('data').eq('type', 'home').eq('key', 'home').maybeSingle()
  return (data?.data as { hero?: { title?: Record<string, string> } } | undefined)?.hero?.title
}

test.describe('page editor', () => {
  let original: Record<string, string> | undefined

  test.beforeAll(async () => {
    original = await homeTitle()
  })

  test.afterAll(async () => {
    const { data } = await admin.from('documents').select('id, data').eq('type', 'home').eq('key', 'home').maybeSingle()
    if (!data) return
    const content = data.data as Record<string, Record<string, unknown>>
    await admin.from('documents').update({ data: { ...content, hero: { ...content.hero, title: original ?? { es: 'Arquitectura que se habita', en: 'Architecture to live in' } } } }).eq('id', data.id)
  })

  test('saves each language of a text on its own', async ({ page }) => {
    const console = watchConsole(page)
    await signIn(page, QA.super.email)
    await page.goto('/dashboard/paginas/home')
    await page.waitForLoadState('networkidle')

    const title = page.locator('#cms-hero-title')
    await title.fill('E2E Arquitectura que se habita')
    await title.blur()
    await autosaved(page)

    await page.getByTestId('editor-locale').click()
    await page.getByRole('option', { name: 'Inglés' }).click()
    await expect(page).toHaveURL(/locale=en/)
    await expect(title).toHaveValue('Architecture to live in')
    await title.fill('E2E Architecture to live in')
    await title.blur()
    await autosaved(page)

    expect(await homeTitle()).toEqual({ es: 'E2E Arquitectura que se habita', en: 'E2E Architecture to live in' })

    await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(title).toHaveValue('E2E Architecture to live in')
    console.expectClean()
  })

  test('the preview shows each autosave and leaves Draft Mode from its exit link', async ({ page }) => {
    await signIn(page, QA.super.email)
    await page.goto('/dashboard/paginas/home')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Vista previa' }).click()
    const frame = page.frameLocator('.PreviewPane iframe')
    await expect(frame.getByTestId('hero-title')).toBeVisible()

    const title = page.locator('#cms-hero-title')
    await title.fill('E2E Vista previa al día')
    await title.blur()
    await autosaved(page)
    await expect(frame.getByTestId('hero-title')).toHaveText('E2E Vista previa al día')

    // Playwright can't scroll the editor to a link inside the scaled preview frame.
    await page.locator('.PreviewPane').scrollIntoViewIfNeeded()
    await frame.getByRole('link', { name: 'Vista previa con borradores · Salir' }).click()
    await expect(frame.getByTestId('hero-title')).not.toHaveText('E2E Vista previa al día')
    await expect(frame.getByRole('link', { name: 'Vista previa con borradores · Salir' })).toHaveCount(0)
  })

  test('lists what blocks publishing and opens the field', async ({ page }) => {
    await signIn(page, QA.super.email)
    await page.goto('/dashboard/paginas/home')
    await page.waitForLoadState('networkidle')

    const missing = page.locator('[data-tour=missing]')
    await expect(missing).toContainText('Imagen de portada')
    await missing.getByRole('link', { name: /Imagen de portada/ }).click()
    await expect(page.locator('#section-hero')).toHaveClass(/PageSection--Open/)
    await expect(page.locator('#cms-hero-cover')).toBeFocused()
  })

  test('on a phone the preview opens from the actions menu, below the form, and comes into view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page, QA.super.email)
    await page.goto('/dashboard/paginas/home')
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('button', { name: 'Vista previa' })).toBeHidden()
    await page.getByRole('button', { name: 'Más acciones' }).click()
    await page.getByRole('menuitem', { name: 'Vista previa' }).click()
    const pane = page.locator('.PreviewPane')
    await expect(pane).toBeInViewport()
    expect(await page.locator('form[data-tour=form] ~ .PreviewPane').count()).toBe(1)
  })

  test('a list keeps an item error after adding another and collapses from its legend', async ({ page }) => {
    await signIn(page, QA.super.email)
    await page.goto('/dashboard/sitio/settings')
    await page.waitForLoadState('networkidle')
    await page.getByRole('tab', { name: 'Redes' }).click()

    const list = page.locator('.ListInput')
    const before = await list.locator('.SortableItem').count()
    await list.getByRole('button', { name: 'Agregar' }).click()
    const link = page.locator(`#cms-networks-${before}-link`)
    await link.fill('abc')
    await link.blur()
    await expect(list.getByText('Ingresá una URL que empiece con https://')).toBeVisible()

    await list.getByRole('button', { name: 'Agregar' }).click()
    await expect(list.locator('.SortableItem')).toHaveCount(before + 2)
    await expect(list.getByText('Ingresá una URL que empiece con https://')).toBeVisible()

    await list.getByRole('button', { name: 'Cerrar todo' }).click()
    await expect(list.locator('.SortableItem__Body')).toHaveCount(0)
    await list.getByRole('button', { name: 'Abrir todo' }).click()
    await expect(list.locator('.SortableItem__Body')).toHaveCount(before + 2)
  })

  test('opens a section from its link and marks the outline', async ({ page }) => {
    await signIn(page, QA.super.email)
    await page.goto('/dashboard/paginas/home#services')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.PageOutline__Item--Active')).toContainText('Servicios')
    await expect(page.locator('#section-services')).toHaveClass(/PageSection--Open/)
  })

  test('a page saved for the first time offers its history and publishing without a reload', async ({ page }) => {
    await admin.from('documents').delete().eq('type', 'notFound')
    try {
      await signIn(page, QA.super.email)
      await page.goto('/dashboard/paginas/notFound')
      await page.waitForLoadState('networkidle')
      await expect(page.getByRole('button', { name: 'Historial' })).toHaveCount(0)
      await page.locator('#cms-content-title').fill('E2E No encontramos esta página')
      await autosaved(page)
      await expect(page.getByRole('button', { name: 'Historial' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Revisar y publicar' })).toBeVisible()
      await expect(page.locator('#cms-content-title')).toHaveValue('E2E No encontramos esta página')
    } finally {
      await admin.from('documents').delete().eq('type', 'notFound')
    }
  })
})
