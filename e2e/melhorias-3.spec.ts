import { expect, test, type Page } from '@playwright/test'

async function withDemo(page: Page, path = '/') {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
}

test('cor do cômodo: escolhida no Catálogo, aparece no Calendário', async ({ page }) => {
  await withDemo(page, '/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos' }).getByRole('button', { name: /Cozinha \(exemplo\)/ }).click()
  await page.getByRole('button', { name: 'Editar Cozinha (exemplo)', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radio', { name: 'Cor Terracota' })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByRole('radio', { name: 'Cor Azul' }).click()
  await dialog.getByRole('button', { name: 'Salvar' }).click()
  await page.goto('/calendario?visao=dia')
  const row = page.locator('.day-list-item', { hasText: 'Lavar a louça (exemplo)' }).first()
  await expect(row).toHaveAttribute('style', /--p:\s*#4a8fb8/)
})

test('wishlist da casa separada por cômodo, contadores no estilo novo', async ({ page }) => {
  await withDemo(page, '/casa')
  await expect(page.getByRole('list', { name: 'Resumo da casa' })).toContainText('Feitas hoje')
  const group = page.getByRole('rowgroup', { name: 'Cozinha (exemplo)' })
  await expect(group.locator('.nt-count')).toHaveText('1')
  await expect(group.getByRole('button', { name: 'Organizador de gaveta (exemplo)', exact: true })).toBeVisible()
})

test('sons: o botão abre, liga um som de ambiente e lembra a intensidade (sem músicas)', async ({ page }) => {
  await page.goto('/pendencias')
  const fab = page.getByRole('button', { name: /^Música e sons de ambiente/ })
  await fab.click()
  await expect(fab).toHaveAttribute('aria-expanded', 'true')
  const panel = page.getByRole('region', { name: 'Música e sons de ambiente' })
  // só sons: Ambientes, Sons e Frequências; as músicas ficam na página Música
  await expect(panel.getByRole('radio', { name: 'Músicas' })).toHaveCount(0)
  await panel.getByRole('radio', { name: 'Sons' }).click()
  const chuva = panel.getByRole('group', { name: 'Sons de ambiente' }).getByRole('button', { name: 'Chuva', exact: true })
  await chuva.click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'true')
  await expect(chuva).not.toHaveAttribute('aria-busy', 'true', { timeout: 15000 })
  await expect(panel.getByRole('alert')).toHaveCount(0)
  // a pílula mostra o que está tocando
  await expect(fab).toHaveAccessibleName('Música e sons de ambiente (tocando: Chuva)')
  // Tocando (embaixo das abas): intensidade e volume de cada som, lembrados para a próxima vez
  const now = panel.getByRole('list', { name: 'Tocando agora' })
  await expect(now).toContainText('Chuva')
  await expect(now.getByLabel('Volume de Chuva')).toBeVisible()
  const intensity = now.getByRole('group', { name: 'Intensidade de Chuva' })
  await expect(intensity.getByRole('button', { name: 'Média' })).toHaveAttribute('aria-pressed', 'true')
  await intensity.getByRole('button', { name: 'Forte' }).click()
  await expect(intensity.getByRole('button', { name: 'Forte' })).toHaveAttribute('aria-pressed', 'true')
  // timer no topo do painel
  await panel.getByRole('group', { name: 'Timer para desligar' }).getByRole('button', { name: '30 min' }).click()
  await expect(panel.locator('header')).toContainText('desliga em 30 min')
  await panel.getByRole('button', { name: 'Parar tudo' }).click()
  await expect(fab).toHaveAccessibleName('Música e sons de ambiente')
  await expect(chuva).toHaveAttribute('aria-pressed', 'false')
  await chuva.click()
  await expect(now.getByRole('group', { name: 'Intensidade de Chuva' }).getByRole('button', { name: 'Forte' })).toHaveAttribute('aria-pressed', 'true')
  await now.getByRole('button', { name: 'Desligar Chuva' }).click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'false')
  await panel.getByRole('link', { name: 'Abrir Sons ›' }).click()
  await expect(page).toHaveURL(/\/ouvir\/sons/)
})
