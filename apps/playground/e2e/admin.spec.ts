import { enrollTotp, QA, resetQaUsers } from './support/db'
import { signIn, toast, watchConsole } from './support/panel'
import { expect, test } from './support/test'

test.describe('administration', () => {
  test('admins manage users, read the activity and open the project screen', async ({ page }) => {
    const console = watchConsole(page)
    await signIn(page, QA.super.email)

    await page.goto('/dashboard/usuarios')
    await expect(page.getByRole('row').filter({ hasText: QA.editor.email })).toContainText('Editor')

    await page.goto('/dashboard/actividad')
    await expect(page.getByRole('table')).not.toContainText('Ingresó al panel')
    await page.getByLabel('Incluir ingresos al panel').click()
    await expect(page).toHaveURL(/ingresos=1/)
    await expect(page.getByLabel('Incluir ingresos al panel')).toBeChecked()
    await expect(page.getByRole('table')).toContainText('Ingresó al panel')

    const nav = page.locator('[data-tour=nav]')
    await nav.getByRole('link', { name: 'Estadísticas' }).click()
    await expect(page.getByRole('heading', { name: 'Estadísticas' })).toBeVisible()
    await expect(page.getByTestId('stats')).toContainText('Preguntas frecuentes')
    await expect(nav.getByRole('link', { name: 'Guía de marca' })).toHaveAttribute('href', 'https://linkchar.com')
    console.expectClean()
  })

  test('editors see no administration and are sent back from it', async ({ page }) => {
    await signIn(page, QA.editor.email)
    const nav = page.locator('[data-tour=nav]')
    await expect(nav).not.toContainText('Usuarios')
    await expect(nav).not.toContainText('Estadísticas')

    await page.goto('/dashboard/usuarios')
    await expect(page).toHaveURL(/\/dashboard\?error=sin-permiso$/)
    await expect(page.getByText('No tenés acceso a esa pantalla. Si la necesitás, pedíselo a un administrador.')).toBeVisible()
    await page.goto('/dashboard/estadisticas')
    await expect(page).toHaveURL(/\/dashboard\?error=sin-permiso$/)
  })

  test('an admin resets the two-step verification of someone who lost their phone', async ({ browser, page, cleanup }) => {
    await enrollTotp(QA.editor.email)
    cleanup(() => resetQaUsers())
    const before = await browser.newPage()
    await signIn(before, QA.editor.email)
    await expect(before).toHaveURL(/\/dashboard\/verificacion/)
    await before.close()

    await signIn(page, QA.super.email)
    await page.goto('/dashboard/usuarios')
    const row = page.getByRole('row').filter({ hasText: QA.editor.email })
    const verification = row.getByRole('cell').nth(4)
    await expect(verification).toContainText('Sí')
    await row.getByRole('button', { name: `Acciones para ${QA.editor.name}` }).click()
    await page.getByRole('menuitem', { name: 'Restablecer verificación en dos pasos' }).click()
    await expect(page.getByRole('dialog')).toContainText('va a poder entrar solo con la contraseña')
    await page.getByRole('button', { name: 'Restablecer', exact: true }).click()
    await toast(page, 'Verificación restablecida')
    await expect(verification).toContainText('No')

    await page.goto('/dashboard/actividad')
    await expect(page.getByRole('table')).toContainText('Restableció la verificación en dos pasos de')

    const after = await browser.newPage()
    await signIn(after, QA.editor.email)
    await expect(after).not.toHaveURL(/verificacion/)
    await expect(after.getByRole('heading', { level: 1 })).toBeVisible()
    await after.close()
  })
})
