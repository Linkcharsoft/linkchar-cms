import { admin, QA } from './support/db'
import { signIn } from './support/panel'
import { expect, test } from './support/test'

test('the overview points at drafts hidden for weeks', async ({ page, cleanup }) => {
  const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString()
  const { data: draft } = await admin.from('documents')
    .insert({ type: 'posts', visible: false, data: { title: { es: 'E2E Borrador olvidado', en: '' } }, created_at: twentyDaysAgo, updated_at: twentyDaysAgo })
    .select('id').single()

  cleanup(() => admin.from('documents').delete().eq('id', draft!.id))
  await signIn(page, QA.super.email)
  const group = page.locator('[data-tour=overview-alerts] section').filter({ hasText: /ocultos? sin tocar hace más de 14 días/ })
  await expect(group).toBeVisible()
  const showAll = group.getByRole('button', { name: /^Ver los/ })
  if (await showAll.isVisible()) await showAll.click()
  const row = group.getByRole('link', { name: 'E2E Borrador olvidado Sin cambios hace 20 días' })
  await expect(row).toHaveAttribute('title', /"E2E Borrador olvidado" lleva 20 días sin publicarse/)
  await row.click()
  await expect(page).toHaveURL(new RegExp(`/dashboard/colecciones/posts/${draft!.id}$`))
})
