import { expect, test } from '@playwright/test'

/** Sistema › Dados e conta › Medir lentidão: começa, mostra a pílula em qualquer página. */
test('medir lentidão: começa e mostra a contagem em outras páginas', async ({ page }) => {
  await page.goto('/sistema?aba=configuracoes&secao=dados')
  await page.getByRole('button', { name: 'Começar' }).click()
  await expect(page.getByRole('button', { name: /^Medindo… \d+ s$/ })).toBeDisabled()
  // trocar de página sem recarregar (como tocar no menu)
  await page.evaluate(() => {
    history.pushState({}, '', '/pendencias')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page).toHaveURL(/\/pendencias$/)
  await expect(page.getByRole('status').filter({ hasText: 'Medindo a lentidão' })).toBeVisible()
})
