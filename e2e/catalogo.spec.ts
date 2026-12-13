import { expect, test, type Page } from '@playwright/test'

/** Catálogo de visualizações (Parte 5), no modo local com os exemplos. */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}

/** Liga uma visualização no botão "Visualizações" e abre a aba. */
async function openView(page: Page, label: string) {
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: label, exact: true }).check()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: label }).click()
}

test('cada página lista todas as visualizações do app, primeiro as que combinam', async ({ page }) => {
  const expected: [string, string[], number][] = [
    ['/calendario', ['Calendário', 'Semanal', 'Diária', 'Lista do mês', 'Semana em horas', 'Linha do tempo', 'Agenda corrida', 'Ano inteiro', 'Roda lunar', 'Contagem regressiva', 'Lista', 'Tabela'], 34],
    ['/habitos', ['Diária', 'Semanal', 'Mensal', 'Evolução', 'Mapa de calor', 'Corrente', 'Ano inteiro', 'Equilíbrio dos pilares', 'Tabela', 'Cards'], 32],
  ]
  for (const [path, labels, total] of expected) {
    await page.goto(path)
    await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
    await expect(page.locator('.popover .views-option')).toHaveCount(total)
    // as que combinam vêm primeiro, depois "Outras do app"
    await expect(page.locator('.popover .views-group:not(.views-order-title)')).toHaveText(['Combinam com esta página', 'Outras do app'])
    const own = await page.locator('.popover .views-option').evaluateAll((els, n) => els.slice(0, n).map((e) => e.textContent ?? ''), labels.length)
    for (const [i, l] of labels.entries()) expect(own[i]).toContain(l)
    await page.keyboard.press('Escape')
  }
  await page.goto('/pendencias')
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await expect(page.locator('.popover .views-option')).toHaveCount(32)
  // a lista longa rola dentro do menu
  await page.getByRole('checkbox', { name: 'Contagem regressiva', exact: true }).check()
  await expect(page.getByRole('tab', { name: 'Contagem regressiva' })).toBeVisible()
})

test('Calendário: linha do tempo, agenda, ano, roda lunar e lista', async ({ page }) => {
  await withDemo(page)
  await page.goto('/calendario')
  await openView(page, 'Linha do tempo')
  await expect(page.getByRole('button', { name: /Aula on-line \(exemplo\)/ }).first()).toBeVisible()
  await expect(page).toHaveURL(/visao=linha/)

  await openView(page, 'Agenda corrida')
  await expect(page.locator('.agenda-day').first()).toContainText('Hoje')
  await page.getByRole('checkbox', { name: 'Concluir: Aula on-line (exemplo)' }).first().click()
  await expect(page.getByRole('checkbox', { name: 'Concluir: Aula on-line (exemplo)' }).first()).toHaveAttribute('aria-checked', 'true')

  await openView(page, 'Ano inteiro')
  await expect(page.locator('.year-month')).toHaveCount(12)

  await openView(page, 'Roda lunar')
  await expect(page.locator('.wheel-day')).toHaveCount(await page.locator('.wheel-day').count())
  expect(await page.locator('.wheel-day').count()).toBeGreaterThanOrEqual(28)
  await page.locator('.wheel-day.is-today').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  // cada fase num bloco na cor dela; com 4 fases, os blocos ficam maiores e em menor número
  const eight = await page.locator('.phase-block').count()
  await page.getByRole('radio', { name: '4 fases' }).click()
  expect(await page.locator('.phase-block').count()).toBeLessThan(eight)
  await page.getByRole('radio', { name: 'Todas as 8' }).click()

  await openView(page, 'Lista')
  await expect(page.getByRole('button', { name: 'Ritual da lua (exemplo)', exact: true })).toBeVisible()
  await openView(page, 'Tabela')
  await expect(page.getByRole('columnheader', { name: 'Próxima data' })).toBeVisible()
})

test('Contagem regressiva guarda o que foi marcado', async ({ page }) => {
  await withDemo(page)
  await page.goto('/calendario')
  await openView(page, 'Contagem regressiva')
  await expect(page.locator('.cd-item')).toHaveCount(4) // as 4 fases principais da Lua
  await page.getByRole('button', { name: 'Escolher acontecimentos' }).click()
  await page.getByRole('button', { name: 'Acompanhar na contagem: Ritual da lua (exemplo)', exact: true }).click()
  await expect(page.locator('.cd-item')).toHaveCount(5)
  await page.getByLabel('Mostrar as fases da Lua').uncheck()
  await expect(page.locator('.cd-item')).toHaveCount(1)
  await expect(page.locator('.cd-item')).toContainText(/Ritual da lua \(exemplo\)/)
  await page.reload()
  await expect(page.locator('.cd-item')).toHaveCount(1)
})

test('Pendências: matriz, foco do dia, bolinhas e por pilar', async ({ page }) => {
  await withDemo(page)
  await page.goto('/pendencias')
  await openView(page, 'Matriz')
  const doNow = page.getByRole('region', { name: /^Fazer já/ })
  await expect(doNow.getByRole('button', { name: 'Revisar orçamento do mês (exemplo)', exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Mover “Marcar exame (exemplo)” para' }).selectOption('q1')
  await expect(doNow.getByRole('button', { name: 'Marcar exame (exemplo)', exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: 'Matriz' }).click()
  await expect(page.getByRole('region', { name: /^Fazer já/ }).getByRole('button', { name: 'Marcar exame (exemplo)', exact: true })).toBeVisible()

  await openView(page, 'Foco do dia')
  await expect(page.locator('.focus-slot.is-empty')).toHaveCount(3)
  await page.locator('.agenda-item', { hasText: 'Pagar conta de luz (exemplo)' }).getByRole('button', { name: 'Escolher' }).click()
  await expect(page.locator('.focus-slot.is-empty')).toHaveCount(2)
  await expect(page.getByRole('list', { name: 'As 3 coisas mais importantes de hoje' })).toContainText('Pagar conta de luz (exemplo)')
  await page.reload()
  await page.getByRole('tab', { name: 'Foco do dia' }).click()
  await expect(page.getByRole('list', { name: 'As 3 coisas mais importantes de hoje' })).toContainText('Pagar conta de luz (exemplo)')

  await openView(page, 'Diário de bolinhas')
  const late = page.getByRole('button', { name: 'passou de outro dia: marcar como feito “Revisar orçamento do mês (exemplo)”' })
  await expect(late).toHaveText('>')
  await expect(page.getByRole('button', { name: /^compromisso: marcar como feito “Aula on-line \(exemplo\)”/ })).toHaveText('○')
  await page.getByRole('button', { name: 'tarefa: marcar como feito “Regar as plantas (exemplo)”' }).click()
  await expect(page.getByRole('button', { name: 'tarefa feita: desmarcar “Regar as plantas (exemplo)”' })).toHaveText('×')

  await openView(page, 'Por pilar')
  await expect(page.locator('.k-col')).toHaveCount(6)
})

test('Hábitos: mapa de calor, corrente, ano, equilíbrio, tabela e cards', async ({ page }) => {
  await withDemo(page)
  await page.goto('/habitos')
  await openView(page, 'Mapa de calor')
  await expect(page.getByRole('img', { name: /^Beber 2 L de água \(exemplo\): feito/ })).toBeVisible()

  await openView(page, 'Corrente')
  const chain = page.getByRole('group', { name: 'Corrente de Leitura (exemplo)' })
  await expect(chain).toBeVisible()
  const todayRing = chain.locator('.chain-ring.is-today')
  await todayRing.click()
  await expect(todayRing).toHaveAttribute('aria-checked', 'true')

  await openView(page, 'Ano inteiro')
  await expect(page.locator('.year-month')).toHaveCount(12)
  await openView(page, 'Equilíbrio dos pilares')
  const rings = page.getByRole('list', { name: /Equilíbrio dos pilares/ })
  await expect(rings.locator('.pr-ring')).toHaveCount(5)
  await expect(rings.getByRole('listitem', { name: /^Saúde: \d+%/ })).toBeVisible()
  await openView(page, 'Tabela')
  await expect(page.getByRole('columnheader', { name: 'Sequência' })).toBeVisible()
  await openView(page, 'Cards')
  await expect(page.locator('.rich-card').first()).toBeVisible()
})

test('Rotina no Calendário: linha do tempo, lista, tabela e corrente', async ({ page }) => {
  await withDemo(page)
  await page.goto('/calendario')
  await openView(page, 'Linha do tempo')
  await expect(page.locator('.wl-bar').first()).toBeVisible()
  await openView(page, 'Lista')
  await expect(page.getByRole('heading', { name: 'Todo dia' })).toBeVisible()
  await openView(page, 'Tabela')
  await expect(page.getByRole('columnheader', { name: 'Feita no mês' })).toBeVisible()
  await openView(page, 'Corrente')
  await expect(page.locator('.chain-row').first()).toBeVisible()
})
