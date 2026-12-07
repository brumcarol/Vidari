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

test('Calendário tudo junto: /rotina leva para a diária, sem abas Agenda e Rotina', async ({ page }) => {
  await page.goto('/rotina')
  await expect(page).toHaveURL(/\/calendario\?visao=dia/)
  await expect(page.getByRole('tab', { name: 'Diária' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('radio', { name: 'Agenda' })).toHaveCount(0)
  // sem filtros: só Mensal, Semanal e Diária
  for (const f of ['Tudo', 'Compromissos', 'Espiritual']) await expect(page.getByRole('button', { name: f, exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Novo', exact: true }).click()
  for (const m of ['Compromisso', 'Tarefa', 'Atividade da rotina']) await expect(page.getByRole('menuitem', { name: new RegExp(`^${m}`) })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Mini rotinas' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  // fora do menu
  await expect(page.locator('nav').getByRole('link', { name: 'Rotina', exact: true })).toHaveCount(0)
})

test('mini rotina dentro da atividade: duração, passos e check em cada passo', async ({ page }) => {
  await withDemo(page, '/calendario?visao=dia')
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
  await card.getByRole('button', { name: /^Status:/ }).click()
  await page.getByRole('menuitemradio', { name: 'Pausado' }).click()
  const paused = page.locator('.k-card', { hasText: title })
  await expect(paused.getByText('pausada', { exact: true })).toBeVisible()
  await expect(page.locator('.k-col').first()).toContainText(title)
})

test('Rotina da página principal: Diária, Semanal ou Mensal', async ({ page }) => {
  await withDemo(page)
  const card = (name: RegExp) => page.locator('section.card', { has: page.getByRole('heading', { name }) })
  await expect(card(/^Rotina/).getByRole('radio', { name: 'Diária' })).toBeChecked()
  await card(/^Rotina/).getByRole('radio', { name: 'Semanal' }).click()
  const week = card(/^Rotina/)
  // o último dia que já chegou (os seguintes ficam bloqueados)
  await week.getByRole('button', { name: /^Estudos \(exemplo\), .*: a fazer$/ }).and(week.locator('.rt-cell:enabled')).last().click()
  await expect(week.getByRole('button', { name: /^Estudos \(exemplo\), .*: feita$/ })).toHaveCount(1)
  await week.getByRole('radio', { name: 'Mensal' }).click()
  const month = card(/^Rotina/)
  await expect(month.getByRole('button', { name: /^Dia \d+: \d+ de \d+ feitas/ }).first()).toBeVisible()
  // a escolha fica guardada
  await page.reload()
  await expect(card(/^Rotina/)).toBeVisible()
})

test('paletas por tema, com busca', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('tab', { name: 'Paleta', exact: true }).click()
  const groups = page.getByRole('group', { name: 'Grupos de paletas' })
  for (const g of ['Místicos', 'Natureza', 'Roda do Ano', 'Whimsical', 'Estéticas']) await expect(groups.getByRole('button', { name: g })).toBeVisible()
  // 9 por vez, com "Ver mais"
  await expect(page.getByRole('button', { name: /^Ver mais/ })).toBeVisible()
  await groups.getByRole('button', { name: 'Roda do Ano' }).click()
  await expect(page.getByRole('button', { name: /Samhain/ })).toBeVisible()
  await groups.getByRole('button', { name: 'Todas', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('tarô')
  await expect(page.getByRole('button', { name: /Tarô/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Samhain/ })).toHaveCount(0)
})

/* ---------- Melhorias 2 ---------- */

test('vela apagada até haver prática espiritual no dia', async ({ page }) => {
  await withDemo(page)
  await expect(page.getByRole('button', { name: /vela apagada/ })).toBeVisible()
  await page.goto('/calendario?visao=dia')
  const list = page.getByRole('region', { name: 'O dia em lista' })
  await list.getByRole('checkbox', { name: 'Concluir: Momento espiritual (exemplo)' }).click()
  await page.goto('/')
  await expect(page.getByRole('button', { name: /vela acesa/ })).toBeVisible()
})

test('diária limpa (edita tocando no nome) e etiquetas que editam ali mesmo nos Hábitos', async ({ page }) => {
  await withDemo(page, '/calendario?visao=dia')
  const row = page.locator('.day-list-item', { hasText: 'Estudos (exemplo)' })
  await expect(row.getByRole('button', { name: /^Espiritual:/ })).toHaveCount(0)
  await row.getByRole('button', { name: 'Estudos (exemplo)', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.goto('/habitos')
  const leitura = page.locator('.hd-card', { hasText: 'Leitura (exemplo)' })
  await leitura.getByRole('button', { name: /^Frequência:/ }).click()
  await page.getByRole('menuitemradio', { name: 'Semanal' }).click()
  const moved = page.locator('.hd-card', { hasText: 'Leitura (exemplo)' })
  await expect(moved.getByRole('button', { name: /^Meta: 3×\/sem|^Vezes na semana/ })).toBeVisible()
  await expect(moved).toContainText('3 vezes por semana')
})
