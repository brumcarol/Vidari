import { expect, test, type Page } from '@playwright/test'

/** Favoritos (3.11): a mesma ★ nas páginas e nas visualizações, e o filtro de favoritos em cada página. */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}

test('Explorar: ★ no cartão e filtro de favoritos, guardados depois de recarregar', async ({ page }) => {
  await withDemo(page)
  await page.goto('/explorar')
  await page.getByRole('button', { name: 'Favoritar Museu de arte (exemplo)' }).first().click()
  await page.getByRole('button', { name: 'Só os lugares favoritos' }).click()
  await expect(page.getByRole('button', { name: 'Tirar Museu de arte (exemplo) dos favoritos' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /^Favoritar / })).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Tirar Museu de arte (exemplo) dos favoritos' }).first().click()
  await page.getByRole('button', { name: 'Só os lugares favoritos' }).click()
  await expect(page.getByRole('button', { name: 'Tirar Museu de arte (exemplo) dos favoritos' })).toHaveCount(0)
})

test('Filmes: a ★ aparece no Moodboard, marca e o filtro de favoritos só mostra os marcados', async ({ page }) => {
  await page.goto('/assistir/filmes')
  for (const name of ['Filme Favorito', 'Filme Comum']) {
    await page.getByRole('button', { name: 'Novo filme' }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Nome do filme').fill(name)
    await d.getByRole('button', { name: 'Criar filme' }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await page.goto('/assistir/filmes')
  }
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: 'Moodboard', exact: true }).check()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: 'Moodboard' }).click()
  await page.getByRole('button', { name: 'Favoritar Filme Favorito' }).click()
  await expect(page.getByRole('button', { name: 'Tirar Filme Favorito dos favoritos' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Só os favoritos' }).click()
  await expect(page.getByRole('button', { name: 'Tirar Filme Favorito dos favoritos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Favoritar Filme Comum' })).toHaveCount(0)
})
