import { expect, test, type Page } from '@playwright/test'

async function withDemo(page: Page, path = '/') {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
}

test('Como usar: abre, encolhe, fecha, o ⓘ traz de volta e cada página lembra', async ({ page }) => {
  await page.goto('/metas-e-projetos')
  const line = page.getByRole('button', { name: 'Como usar esta página', exact: true }).and(page.locator('.page-help-sum'))
  await expect(line).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(/Um trabalho com começo e fim/)).toBeVisible()
  // encolher
  await line.click()
  await expect(line).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText(/Um trabalho com começo e fim/)).toHaveCount(0)
  await page.reload()
  await expect(line).toHaveAttribute('aria-expanded', 'false')
  // outras páginas continuam abertas
  await page.goto('/calendario')
  await expect(page.getByText(/O mês inteiro com o que tem data marcada/)).toBeVisible()
  // fechar e trazer de volta pelo ⓘ ao lado do título
  await page.goto('/metas-e-projetos')
  await page.getByRole('button', { name: 'Não mostrar' }).click()
  await expect(line).toHaveCount(0)
  await page.locator('.help-reopen').click()
  await expect(line).toHaveAttribute('aria-expanded', 'true')
})

test('cor do cômodo: escolhida no Catálogo, aparece no Calendário', async ({ page }) => {
  await withDemo(page, '/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos' }).getByRole('button', { name: /Cozinha \(exemplo\)/ }).click()
  await page.getByRole('button', { name: 'Editar Cozinha (exemplo)' }).click()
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
  await expect(group.getByRole('rowheader')).toContainText(/1 item/)
  await expect(group.getByRole('button', { name: 'Organizador de gaveta (exemplo)' })).toBeVisible()
})

test('música: botão abre, liga um som de ambiente e guarda uma playlist', async ({ page }) => {
  await page.goto('/pendencias')
  const fab = page.getByRole('button', { name: /^Música e sons de ambiente/ })
  await fab.click()
  await expect(fab).toHaveAttribute('aria-expanded', 'true')
  const panel = page.getByRole('region', { name: 'Música e sons de ambiente' })
  const chuva = panel.getByRole('group', { name: 'Sons de ambiente' }).getByRole('button', { name: 'Chuva', exact: true })
  await chuva.click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'true')
  await expect(chuva).not.toHaveAttribute('aria-busy', 'true', { timeout: 15000 })
  await expect(panel.getByRole('alert')).toHaveCount(0)
  // a pílula mostra o que está tocando
  await expect(fab).toHaveAccessibleName('Música e sons de ambiente (tocando: Chuva)')
  // Tocando: intensidade de cada som (gravação real), lembrada para a próxima vez
  await panel.getByRole('radio', { name: 'Tocando' }).click()
  const now = panel.getByRole('list', { name: 'Tocando agora' })
  await expect(now).toContainText('Chuva')
  const intensity = now.getByRole('group', { name: 'Intensidade de Chuva' })
  await expect(intensity.getByRole('button', { name: 'Média' })).toHaveAttribute('aria-pressed', 'true')
  await intensity.getByRole('button', { name: 'Forte' }).click()
  await expect(intensity.getByRole('button', { name: 'Forte' })).toHaveAttribute('aria-pressed', 'true')
  await panel.getByRole('button', { name: 'Parar tudo' }).click()
  await expect(fab).toHaveAccessibleName('Música e sons de ambiente')
  await panel.getByRole('radio', { name: 'Ambientes' }).click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'false')
  await chuva.click()
  await panel.getByRole('radio', { name: 'Tocando' }).click()
  await expect(now.getByRole('group', { name: 'Intensidade de Chuva' }).getByRole('button', { name: 'Forte' })).toHaveAttribute('aria-pressed', 'true')
  await now.getByRole('button', { name: 'Desligar Chuva' }).click()
  await panel.getByRole('radio', { name: 'Ambientes' }).click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'false')

  await panel.getByRole('radio', { name: 'Músicas' }).click()
  await panel.getByRole('button', { name: 'Colar link de playlist' }).click()
  await panel.getByLabel('Link da playlist').fill('spotify playlist')
  await panel.getByRole('button', { name: 'Pôr', exact: true }).click()
  await expect(panel.getByRole('alert')).toContainText('https://')
  await panel.getByLabel('Nome').fill('Foco')
  await panel.getByLabel('Link da playlist').fill('https://open.spotify.com/playlist/37i9dQZF1DX8NTLI2TtZa6')
  await panel.getByRole('button', { name: 'Pôr', exact: true }).click()
  await panel.getByRole('radio', { name: 'Músicas' }).click()
  await expect(panel.getByRole('list', { name: 'Minhas playlists' })).toContainText('Foco')
  await expect(panel.locator('iframe[title="Tocando: Foco"]')).toHaveAttribute('src', 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8NTLI2TtZa6')
  // fechar o painel não para a música
  await page.getByRole('button', { name: 'Fechar música' }).click()
  await expect(page.locator('iframe[title="Tocando: Foco"]')).toHaveCount(1)
})
