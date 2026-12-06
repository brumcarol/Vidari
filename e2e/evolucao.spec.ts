import { expect, test } from '@playwright/test'

/** Hábitos › Evolução: Dia/Semana/Mês/Ano, andar no tempo (‹ ›) e comparar. */
test('Evolução: andar no tempo e comparar com o anterior ou com outro período', async ({ page }) => {
  await page.goto('/sistema?aba=configuracoes&secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/habitos')
  await page.getByRole('tab', { name: 'Evolução' }).click()

  const units = page.getByRole('group', { name: 'Tamanho do período' })
  await units.getByRole('button', { name: 'Ano' }).click()
  const year = String(new Date().getFullYear())
  await expect(page.locator('.evo-nav b')).toHaveText(year)
  await expect(page.getByRole('button', { name: 'Próximo período' })).toBeDisabled()
  await page.getByRole('button', { name: 'Período anterior' }).click()
  await expect(page.locator('.evo-nav b')).toHaveText(String(Number(year) - 1))
  await page.getByRole('button', { name: 'Voltar para hoje' }).click()
  await expect(page.locator('.evo-nav b')).toHaveText(year)

  // comparar: legenda com os dois períodos; escolher abre o seletor; não comparar tira a barra de antes
  await units.getByRole('button', { name: 'Mês' }).click()
  await expect(page.locator('.evo-legend')).toContainText('este mês')
  await expect(page.locator('.evo-legend')).toContainText('o mês anterior')
  const cmp = page.getByRole('group', { name: 'Comparar com' })
  await cmp.getByRole('button', { name: 'escolher…' }).click()
  await expect(page.getByLabel('Mês para comparar')).toBeVisible()
  await cmp.getByRole('button', { name: 'não comparar' }).click()
  await expect(page.locator('.h-bar.is-before')).toHaveCount(0)
  await expect(page.locator('.evo-total')).toContainText('No total')
})
