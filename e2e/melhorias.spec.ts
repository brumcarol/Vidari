import { expect, test, type Page } from '@playwright/test'

/** Melhorias de 03/12/2026, no modo local com os exemplos. */
async function withDemo(page: Page, path = '/') {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
}
async function openView(page: Page, label: string) {
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: label, exact: true }).check()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: label }).click()
}

test('Rotina mora no Calendário e /rotina leva para lá', async ({ page }) => {
  await page.goto('/rotina')
  await expect(page).toHaveURL(/\/calendario\?aba=rotina/)
  await expect(page.getByRole('radio', { name: 'Rotina' })).toBeChecked()
  await page.getByRole('radio', { name: 'Agenda' }).click()
  await expect(page.getByRole('tab', { name: 'Mensal' })).toBeVisible()
  // fora do menu
  await expect(page.locator('nav').getByRole('link', { name: 'Rotina', exact: true })).toHaveCount(0)
})

test('mini rotina dentro da atividade: duração, passos e check em cada passo', async ({ page }) => {
  await withDemo(page, '/calendario?aba=rotina')
  const toggle = page.getByRole('button', { name: /os passos de Rotina matinal \(exemplo\)/ })
  await expect(toggle).toContainText('0 de 6')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('checkbox', { name: 'Passo feito: Escovar os dentes' }).click()
  await page.getByRole('button', { name: /Skincare da manhã \(exemplo\)/ }).click()
  await page.getByRole('checkbox', { name: 'Passo feito: Protetor solar' }).click()
  await expect(toggle).toContainText('2 de 6')
  // marcar a mini rotina inteira marca os passos dela
  await page.getByRole('checkbox', { name: 'Mini rotina feita: Skincare da manhã (exemplo)' }).click()
  await expect(toggle).toContainText('5 de 6')
  await page.getByRole('checkbox', { name: 'Passo feito: Meditar' }).click()
  await expect(page.getByRole('checkbox', { name: 'Feito: Rotina matinal (exemplo)' })).toBeChecked()
})

test('todas as visualizações em todas as páginas: Kanban em Hábitos e Mensal na Caixa de entrada', async ({ page }) => {
  await withDemo(page, '/habitos')
  await openView(page, 'Mensal')
  await openView(page, 'Kanban')
  await expect(page.getByRole('note')).toContainText('esta página não tem tarefas')
  await openView(page, 'Roda lunar')
  await expect(page.locator('.wheel-day').first()).toBeVisible()

  await page.goto('/caixa-de-entrada')
  await page.getByRole('textbox').first().fill('Ideia para o fim de semana')
  await page.keyboard.press('Enter')
  await openView(page, 'Cards')
  await expect(page.getByText('Ideia para o fim de semana')).toBeVisible()
  await openView(page, 'Kanban')
  await expect(page.locator('.k-col')).toHaveCount(3)
})

test('Kanban sem a coluna Pausado: a pausada fica em Pendente com etiqueta', async ({ page }) => {
  await withDemo(page, '/pendencias')
  await page.getByRole('tab', { name: 'Kanban' }).click()
  await expect(page.locator('.k-col')).toHaveCount(3)
  const card = page.locator('.k-card').first()
  const title = (await card.locator('.pend-title').textContent()) ?? ''
  await card.getByRole('combobox').selectOption('pausado')
  const paused = page.locator('.k-card', { hasText: title })
  await expect(paused.getByText('pausada', { exact: true })).toBeVisible()
  await expect(page.locator('.k-col').first()).toContainText(title)
})

test('Agenda da página principal: hoje, semana e mês, com check', async ({ page }) => {
  await withDemo(page)
  const agenda = page.locator('section.card', { has: page.getByRole('heading', { name: 'Agenda', exact: true }) })
  await agenda.getByRole('radio', { name: 'Mês' }).click()
  await expect(agenda.getByRole('grid', { name: 'Agenda do mês' })).toBeVisible()
  await agenda.getByRole('radio', { name: 'Semana' }).click()
  await expect(agenda.getByRole('list', { name: 'Agenda da semana' })).toBeVisible()
  await agenda.getByRole('radio', { name: 'Hoje' }).click()
  const first = agenda.getByRole('checkbox').first()
  await first.click()
  await expect(first).toBeChecked()
})

test('paletas por tema, com busca', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('tab', { name: 'Paletas' }).click()
  for (const g of ['Místicos', 'Natureza', 'Roda do Ano', 'Whimsical', 'Estéticas']) await expect(page.getByRole('heading', { name: new RegExp(`^${g}`) })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('samhain')
  await expect(page.getByRole('button', { name: /Samhain/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Místicos/ })).toHaveCount(0)
})
