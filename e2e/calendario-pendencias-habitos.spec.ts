import { expect, test, type Page } from '@playwright/test'

/** Calendário, Pendências e Hábitos no modo local, com os exemplos de demonstração. */
async function withDemo(page: Page, path: string) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

test('calendário: visão diária com conflito, mensal com fases da Lua e escolha de visualizações', async ({ page }) => {
  await withDemo(page, '/calendario?visao=dia')
  await expect(page.getByRole('tab', { name: 'Diária' })).toHaveAttribute('aria-selected', 'true')
  // a aula (9:30–11:00) e a reunião (10:30–11:30) se sobrepõem
  const day = page.getByRole('region', { name: 'O dia em lista' })
  await expect(page.getByRole('region', { name: 'Resumo do dia' })).toContainText(/\d+\s*conflitos?/)
  await expect(day.locator('.day-list-item').filter({ has: page.getByRole('button', { name: 'Reunião do projeto (exemplo)', exact: true }) })).toContainText('conflito com Aula')
  await expect(page.getByRole('region', { name: 'Resumo do dia' })).toContainText(/livres/)

  await page.getByRole('tab', { name: 'Calendário', exact: true }).click()
  // o dia exato de cada fase principal é anunciado no próprio dia, com o horário
  expect(await page.getByRole('button', { name: /, (Lua nova|Lua cheia|Quarto crescente|Quarto minguante) às \d{2}:\d{2}/ }).count()).toBeGreaterThan(2)

  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: 'Semanal', exact: true }).uncheck()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tab', { name: 'Semanal' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Calendário', exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Semanal' })).toHaveCount(0)
})

test('pendências: lista do dia, tabela editável e kanban', async ({ page }) => {
  await withDemo(page, '/pendencias')
  await expect(page.getByRole('tab', { name: 'Lista' })).toHaveAttribute('aria-selected', 'true')
  // abre em Todas (09/12); a lista do dia fica no botão Hoje
  await expect(page.getByRole('button', { name: 'Todas', exact: true }).first()).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Hoje', exact: true }).first().click()
  const conta = page.getByRole('checkbox', { name: 'Concluir: Pagar conta de luz (exemplo)' })
  await expect(conta).not.toBeChecked()
  await conta.click()
  await expect(conta).toBeChecked()
  await page.reload()
  await page.getByRole('button', { name: 'Hoje', exact: true }).first().click()
  await expect(page.getByRole('checkbox', { name: 'Concluir: Pagar conta de luz (exemplo)' })).toBeChecked()

  await page.getByRole('tab', { name: 'Tabela' }).click()
  // prioridade é uma etiqueta: toca e escolhe (dá para mudar a cor no mesmo menu)
  await page.getByRole('button', { name: /^Prioridade de Hidratação capilar \(exemplo\)/ }).click()
  await page.getByRole('menuitemradio', { name: 'Alta' }).click()
  await expect(page.getByRole('button', { name: /^Prioridade de Hidratação capilar \(exemplo\): Alta/ })).toBeVisible()

  await page.getByRole('tab', { name: 'Kanban' }).click()
  // no card, as etiquetas trocam ali mesmo
  const card = page.locator('.k-card', { hasText: 'Hidratação capilar (exemplo)' })
  await card.getByRole('button', { name: /^Status:/ }).click()
  await page.getByRole('menuitemradio', { name: 'Em andamento' }).click()
  await expect(page.locator('.k-col').nth(1)).toContainText('Hidratação capilar (exemplo)')
})

test('hábitos: diária, semanal, mensal, evolução e hábito semanal novo', async ({ page }) => {
  await withDemo(page, '/habitos')
  const leitura = page.getByRole('checkbox', { name: 'Feito: Leitura (exemplo)' })
  await leitura.click()
  await expect(leitura).toHaveAttribute('aria-checked', 'true')

  await page.getByRole('tab', { name: 'Semanal' }).click()
  // a semana na mesma grade da Mensal (Diários, Semanais e Mensais): domingo não é dia de Academia (seg, qua, sex)
  const semana = page.getByRole('table', { name: /^Hábitos da semana de / })
  await expect(semana).toBeVisible()
  await expect(semana.getByRole('row', { name: 'Dias de Academia (exemplo)' }).getByRole('checkbox')).toHaveCount(7)
  await expect(page.getByRole('checkbox', { name: /^Academia \(exemplo\), domingo \d+: não é dia/ })).toBeVisible()
  // os mensais também entram, com os 7 dias e o total do mês
  await expect(semana.getByRole('row', { name: 'Dias de Dia de spa (exemplo)' }).getByRole('checkbox')).toHaveCount(7)
  await expect(semana.getByRole('heading', { level: 3 })).toHaveText(['Diários', 'Semanais', 'Mensais'])

  await page.getByRole('tab', { name: 'Mensal' }).click()
  await expect(page.getByRole('table', { name: /^Hábitos de / })).toBeVisible()

  await page.getByRole('tab', { name: 'Evolução' }).click()
  await expect(page.getByText('Feitos no período')).toBeVisible()

  await page.getByRole('button', { name: 'Novo hábito' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Nome').fill('Caminhar (teste)')
  await dlg.getByRole('radio', { name: 'Semanal' }).click()
  await dlg.getByLabel('Vezes por semana').fill('3')
  await dlg.getByRole('button', { name: 'Criar hábito' }).click()
  await page.getByRole('tab', { name: 'Diária' }).click()
  await expect(page.getByRole('button', { name: 'Caminhar (teste)', exact: true })).toBeVisible()
  await expect(page.getByText(/3 vezes por semana/).first()).toBeVisible()
})

test('Calendário: arrastar muda a ordem dentro do dia e ela fica depois de recarregar (Semanal)', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'no celular a Semanal empilha os dias; o arrastar é o mesmo')
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/calendario?visao=semana')
  const col = page.locator('.week-col.is-today')
  const titles = () => col.locator('.week-item-title').allInnerTexts()
  await expect.poll(async () => (await titles()).length).toBeGreaterThan(1)
  const before = await titles()
  expect(before.length).toBeGreaterThan(1)
  await col.getByRole('button', { name: `Mudar a ordem: ${before[1]}` }).focus()
  await page.keyboard.press('ArrowUp')
  await expect.poll(titles).toEqual([before[1], before[0], ...before.slice(2)])
  await page.reload()
  await expect.poll(titles).toEqual([before[1], before[0], ...before.slice(2)])
})

test('Calendário Semanal: número da semana, ir para o dia de outra semana e a faixa dos dias', async ({ page }, info) => {
  await withDemo(page, '/calendario?visao=semana')
  await expect(page.locator('.week-of-year')).toHaveText(/^Semana \d+$/)
  const title = page.locator('.week-nav .cal-title')
  const now = (await title.textContent())!.replace(/Semana \d+$/, '')
  await page.getByLabel('Ir para a semana do dia').fill('2026-03-04')
  await expect(title).toContainText('1 de mar a 7 de mar')
  await expect(page.getByRole('button', { name: 'Esta semana' })).toBeVisible()
  await page.getByRole('button', { name: 'Esta semana' }).click()
  await expect(title).toContainText(now)
  // a faixa dos 7 dias aparece quando os dias não cabem lado a lado (celular e tablet)
  const strip = page.getByRole('navigation', { name: 'Dias da semana' })
  if (info.project.name === 'celular') {
    await expect(strip.getByRole('link')).toHaveCount(7)
    await strip.getByRole('link').last().click()
    await expect(page.locator('.week-col').last()).toBeInViewport()
  }
})

test('Hábitos: ⋮⋮ muda a ordem na Diária e na Mensal, e ela fica depois de recarregar', async ({ page }) => {
  await withDemo(page, '/habitos')
  const daily = page.locator('.hl-list').first().locator('.pend-title')
  await expect.poll(() => daily.count()).toBeGreaterThan(1)
  const before = await daily.allInnerTexts()
  expect(before.length).toBeGreaterThan(1)
  await page.getByRole('button', { name: `Mudar a ordem: ${before[1]}` }).focus()
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => daily.allInnerTexts()).toEqual([before[1], before[0], ...before.slice(2)])
  await page.getByRole('tab', { name: 'Mensal' }).click()
  const month = page.locator('.ml-grid .ml-name .pend-title')
  await expect.poll(() => month.allInnerTexts().then((x) => x.slice(0, 2))).toEqual([before[1], before[0]])
  await page.getByRole('button', { name: `Mudar a ordem: ${before[1]}` }).focus()
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => month.allInnerTexts().then((x) => x.slice(0, 2))).toEqual([before[0], before[1]])
  await page.reload()
  await page.getByRole('tab', { name: 'Mensal' }).click()
  await expect.poll(() => month.allInnerTexts().then((x) => x.slice(0, 2))).toEqual([before[0], before[1]])
})
