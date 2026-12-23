import { expect, test, type Page } from '@playwright/test'

/** O botão "Visualizações" nas páginas da Casa, em Metas, Explorar e Inspirações (com os exemplos do modo local). */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}
async function openView(page: Page, label: string) {
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: label, exact: true }).check()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: label }).click()
}

test('todas as páginas novas têm o botão Visualizações, com as próprias primeiro e todas as do app', async ({ page }) => {
  const expected: [string, string[]][] = [
    ['/casa', ['Resumo', 'Por cômodo', 'Por frequência', 'Lista']],
    ['/casa/catalogo', ['Blocos', 'Abas', 'Seções', 'Tabela', 'Cards']],
    ['/casa/rotina', ['Diária', 'Semanal', 'Mensal', 'Corrente', 'Lista']],
    ['/metas-e-projetos', ['Cards', 'Por pilar', 'Linha do tempo', 'Tabela']],
    ['/explorar', ['Cards', 'Tabela', 'Galeria', 'Moodboard', 'Lista']],
    ['/inspiracoes', ['Blocos', 'Lista', 'Tabela']],
  ]
  await withDemo(page)
  for (const [path, labels] of expected) {
    await page.goto(path)
    await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
    await expect(page.locator('.popover .views-group:not(.views-order-title)')).toHaveText(['Combinam com esta página', 'Outras do app'])
    const all = await page.locator('.popover .views-option').evaluateAll((els) => els.map((e) => e.textContent ?? ''))
    for (const [i, l] of labels.entries()) expect(all[i]).toContain(l)
    // e as do app inteiro também
    expect(all.some((t) => t.includes('Kanban'))).toBe(true)
    expect(all.some((t) => t.includes('Roda lunar'))).toBe(true)
    await page.keyboard.press('Escape')
  }
})

test('Casa, Catálogo e Rotina da casa: visualizações novas e as do app', async ({ page }) => {
  await withDemo(page)
  await page.goto('/casa')
  await expect(page.getByRole('region', { name: 'Hoje na casa' })).toBeVisible()
  await page.getByRole('tab', { name: 'Por cômodo' }).click()
  await expect(page.getByRole('region', { name: /Cozinha \(exemplo\)/ }).getByText('Lavar a louça (exemplo)')).toBeVisible()
  await page.getByRole('tab', { name: 'Lista' }).click()
  const lista = page.getByRole('region', { name: 'Lista da casa' })
  await expect(lista.getByText('Regar as plantas (exemplo)')).toBeVisible()
  await openView(page, 'Agenda corrida')
  await expect(page.getByText('Lavar a louça (exemplo)').first()).toBeVisible()

  await page.goto('/casa/catalogo')
  // abre só com Por cômodo e Por frequência; as outras se ligam em Visualizações
  await expect(page.getByRole('tab', { name: 'Tabela' })).toHaveCount(0)
  await openView(page, 'Tabela')
  const table = page.getByRole('table', { name: 'Tarefas do catálogo' })
  await expect(table.getByRole('button', { name: 'Lavar a louça (exemplo)', exact: true })).toBeVisible()
  await openView(page, 'Cards')
  await expect(page.locator('.bcard-grid').getByRole('button', { name: 'Abrir Limpar o fogão (exemplo)', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Blocos' }).click()
  await expect(page.getByRole('region', { name: /Banheiro \(exemplo\)/ })).toBeVisible()

  await page.goto('/casa/rotina')
  await expect(page.getByRole('tab', { name: 'Diária' })).toHaveAttribute('aria-selected', 'true')
  await openView(page, 'Corrente')
  await expect(page.getByText('Lavar a louça (exemplo)').first()).toBeVisible()
  // a escolha fica guardada
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Corrente' })).toBeVisible()
})

test('Explorar: galeria, moodboard e lista; Metas: Kanban com as etapas', async ({ page }) => {
  await withDemo(page)
  await page.goto('/explorar')
  // a próxima visita em destaque
  await expect(page.getByRole('region', { name: 'Próxima visita', exact: true }).getByRole('button', { name: 'Ver o lugar' })).toBeVisible()
  await page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /Todos/ }).click()
  await page.getByRole('tab', { name: 'Galeria' }).click()
  await expect(page.getByRole('list', { name: 'Galeria de lugares' }).getByText('Café com jardim (exemplo)')).toBeVisible()
  await openView(page, 'Moodboard')
  await expect(page.getByRole('list', { name: 'Moodboard de lugares' }).getByRole('button', { name: 'Abrir Livraria antiga (exemplo)', exact: true })).toBeVisible()
  await openView(page, 'Lista')
  const list = page.getByRole('list', { name: 'Lista de lugares' })
  await expect(list.getByRole('button', { name: 'Museu de arte (exemplo)', exact: true })).toBeVisible()
  await list.getByRole('button', { name: 'Café com jardim (exemplo)', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Café com jardim (exemplo)' })).toBeVisible()

  await page.goto('/metas-e-projetos')
  await openView(page, 'Kanban')
  await expect(page.getByText('Separar comprovantes (exemplo)').first()).toBeVisible()
})

test('Inspirações: começa pelas categorias em cartões, entra e volta; lista e tabela', async ({ page }) => {
  await withDemo(page)
  await page.goto('/inspiracoes')
  const cats = page.getByRole('list', { name: 'Categorias' })
  await expect(cats.getByRole('button', { name: 'Abrir Decoração (exemplo)', exact: true })).toBeVisible()
  const cabelo = cats.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Abrir Cabelo (exemplo)', exact: true }) })
  await expect(cabelo.getByText(/2 subcategorias · \d+ links?/)).toBeVisible()
  await expect(cabelo.getByText(/Penteados \(exemplo\)/)).toBeVisible()

  await cabelo.getByRole('button', { name: 'Abrir Cabelo (exemplo)', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Cabelo (exemplo)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Penteados (exemplo)' })).toBeVisible()
  await page.getByRole('tab', { name: 'Lista' }).click()
  await expect(page.getByRole('list', { name: 'Lista de inspirações' }).getByRole('button', { name: 'Penteados (exemplo)', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Tabela' }).click()
  await expect(page.getByRole('table', { name: 'Tabela de inspirações' }).getByRole('link', { name: /Abrir Pinterest/ })).toBeVisible()

  await page.getByRole('button', { name: '‹ Todas as categorias' }).click()
  await page.getByRole('tab', { name: 'Blocos' }).click()
  await expect(page.getByRole('list', { name: 'Categorias' })).toBeVisible()
  // o filtro do grupo mostra só as categorias dele
  await page.getByRole('group', { name: 'Filtrar' }).getByRole('button', { name: 'Casa', exact: true }).click()
  await expect(cats.getByRole('button', { name: 'Abrir Decoração (exemplo)', exact: true })).toBeVisible()
  await expect(cats.getByRole('button', { name: 'Abrir Cabelo (exemplo)', exact: true })).toHaveCount(0)
})

test('Moodboard: nas Pendências o quadradinho conclui; nas Inspirações o quadro sem foto mostra o nome', async ({ page }) => {
  await withDemo(page)
  await page.goto('/pendencias')
  await openView(page, 'Moodboard')
  const check = page.locator('.mood-card').filter({ hasText: 'Marcar exame (exemplo)' }).getByRole('checkbox', { name: 'Concluir: Marcar exame (exemplo)' })
  await check.click()
  await expect(check).toHaveAttribute('aria-checked', 'true')

  await page.goto('/inspiracoes')
  await openView(page, 'Moodboard')
  const tile = page.getByRole('button', { name: 'Abrir Cabelo (exemplo)', exact: true })
  await expect(tile).toHaveClass(/is-text/)
  await expect(tile).toContainText('Cabelo (exemplo)')
})
