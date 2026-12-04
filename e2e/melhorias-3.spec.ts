import { expect, test, type Page } from '@playwright/test'

async function withDemo(page: Page, path = '/') {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
}

test('Como usar: aparece aberto, "Entendi" fecha, o botão reabre e a escolha fica guardada', async ({ page }) => {
  await page.goto('/metas-e-projetos')
  const help = page.getByRole('region', { name: 'Como usar esta página' })
  await expect(help.getByText('Projeto', { exact: true })).toBeVisible()
  await expect(help.getByText(/Um trabalho com começo e fim/)).toBeVisible()
  await help.getByRole('button', { name: 'Entendi' }).click()
  await expect(help).toHaveCount(0)
  await page.reload()
  await expect(help).toHaveCount(0)
  // outras páginas continuam com a caixa aberta
  await page.goto('/calendario')
  await expect(page.getByRole('region', { name: 'Como usar esta página' }).getByText('Semanal', { exact: true })).toBeVisible()
  await page.goto('/metas-e-projetos')
  await page.getByRole('button', { name: 'Como usar' }).click()
  await expect(help).toBeVisible()
})

test('cor do cômodo: escolhida no Catálogo, aparece no Calendário', async ({ page }) => {
  await withDemo(page, '/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos' }).getByRole('button', { name: /Cozinha \(exemplo\)/ }).click()
  await page.getByRole('button', { name: 'Editar Cozinha (exemplo)' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Cor Terracota' })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByRole('button', { name: 'Cor Azul' }).click()
  await dialog.getByRole('button', { name: 'Salvar' }).click()
  await page.goto('/calendario?visao=dia')
  const row = page.locator('.day-list-item', { hasText: 'Lavar a louça (exemplo)' }).first()
  await expect(row).toHaveAttribute('style', /--p:\s*#4a8fb8/)
})

test('wishlist da casa separada por cômodo, contadores no estilo novo', async ({ page }) => {
  await withDemo(page, '/casa')
  await expect(page.getByRole('list', { name: 'Resumo da casa' })).toContainText('Feitas hoje')
  const group = page.getByRole('rowgroup', { name: 'Cozinha (exemplo)' })
  await expect(group.getByRole('rowheader')).toContainText(/1 item/)
  await expect(group.getByRole('button', { name: 'Organizador de gaveta (exemplo)' })).toBeVisible()
})

test('música: botão abre, liga um som de ambiente e guarda uma playlist', async ({ page }) => {
  await page.goto('/pendencias')
  const fab = page.getByRole('button', { name: /^Música e sons de ambiente/ })
  await fab.click()
  await expect(fab).toHaveAttribute('aria-expanded', 'true')
  const panel = page.getByRole('region', { name: 'Música e sons de ambiente' })
  const chuva = panel.getByRole('group', { name: 'Sons de ambiente' }).getByRole('button', { name: /Chuva/ })
  await chuva.click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'true')
  await expect(fab).toHaveAccessibleName('Música e sons de ambiente (tocando)')
  await panel.getByRole('button', { name: 'Parar' }).click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'false')

  await panel.getByRole('radio', { name: 'Minhas músicas' }).click()
  await panel.getByRole('button', { name: 'Colar link de playlist' }).click()
  await panel.getByLabel('Link da playlist').fill('spotify playlist')
  await panel.getByRole('button', { name: 'Pôr', exact: true }).click()
  await expect(panel.getByRole('alert')).toContainText('https://')
  await panel.getByLabel('Nome').fill('Foco')
  await panel.getByLabel('Link da playlist').fill('https://open.spotify.com/playlist/37i9dQZF1DX8NTLI2TtZa6')
  await panel.getByRole('button', { name: 'Pôr', exact: true }).click()
  await expect(panel.getByRole('list', { name: 'Minhas músicas' })).toContainText('Foco')
  await expect(panel.locator('iframe[title="Tocando: Foco"]')).toHaveAttribute('src', 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8NTLI2TtZa6')
  // fechar o painel não para a música
  await page.getByRole('button', { name: 'Fechar música' }).click()
  await expect(page.locator('iframe[title="Tocando: Foco"]')).toHaveCount(1)
})
