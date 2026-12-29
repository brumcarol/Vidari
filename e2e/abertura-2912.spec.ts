import { expect, test } from '@playwright/test'

test.use({ serviceWorkers: 'block' })

test('página com um arquivo que sumiu: busca a versão nova sozinha; se continuar, mostra o motivo sem recarregar sem parar', async ({ page }) => {
  let falhar = 1
  await page.route(/assets\/FoodPages-.*\.js/, (r) => (falhar-- > 0 ? r.fulfill({ status: 404, body: '' }) : r.continue()))
  await page.goto('/corpo/alimentacao')
  await expect(page.getByRole('heading', { name: 'Alimentação', level: 1 })).toBeVisible()

  await page.evaluate(() => sessionStorage.clear())
  let abriu = 0
  page.on('load', () => abriu++)
  falhar = 999
  await page.goto('/corpo/alimentacao')
  await expect(page.getByRole('heading', { name: 'Esta página não abriu' })).toBeVisible()
  await expect(page.getByText(/^Motivo:/)).toBeVisible()
  await page.waitForTimeout(1500)
  expect(abriu).toBeLessThan(4)
  falhar = 0
  await page.getByRole('button', { name: 'Abrir de novo' }).click()
  await expect(page.getByRole('heading', { name: 'Alimentação', level: 1 })).toBeVisible()
})
