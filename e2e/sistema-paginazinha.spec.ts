import { expect, test, type Page } from '@playwright/test'

/** Página Sistema, a paginazinha e o Calendário (folgas, compromisso × atividade, Lista do mês e Semana em horas). */
async function withDemo(page: Page) {
  await page.goto('/sistema?aba=configuracoes&secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}
const todayBR = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

test('Sistema: cinco subpáginas (Aparência, Configurações, Lixeira, Guia e Cofre); os endereços antigos levam para a certa', async ({ page }, info) => {
  await page.goto('/sistema')
  const hub = page.getByRole('navigation', { name: 'Partes do Sistema' })
  await expect(hub.locator('.sub-hub-card')).toHaveCount(5)
  await hub.getByRole('link', { name: /^Configurações/ }).click()
  await expect(page).toHaveURL(/\/sistema\/configuracoes$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Configurações' })).toBeVisible()
  await expect(page.getByLabel('Formato de horário')).toBeVisible()

  // no menu: Sistema com as subpáginas embaixo; o Cofre fica só nos cartões (no tablet o menu começa recolhido; no celular, escondido)
  if (info.project.name === 'computador') {
    const nav = page.getByRole('navigation').first()
    await expect(nav.getByRole('link', { name: 'Sistema' })).toBeVisible()
    await expect(nav.getByRole('link', { name: /Cofre/ })).toHaveCount(0)
  }

  for (const [from, to] of [
    ['/ajuda', /\/sistema\/guia\?topico=perguntas$/],
    ['/guia', /\/sistema\/guia$/],
    ['/cofre', /\/sistema\/cofre$/],
    ['/configuracoes?secao=lixeira', /\/sistema\/lixeira$/],
    ['/configuracoes?secao=dados', /\/sistema\/configuracoes$/],
    ['/sistema?aba=aparencia&pagina=casa', /\/sistema\/aparencia\?pagina=casa$/],
  ] as const) {
    await page.goto(from)
    await expect(page).toHaveURL(to)
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Aparência' })).toBeVisible()
})

test('Guia: busca em tudo, partes por área e as perguntas frequentes', async ({ page }) => {
  await page.goto('/sistema/guia')
  const parts = page.getByRole('navigation', { name: 'Partes do Guia' })
  await parts.getByRole('button', { name: /^Organização/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Organização' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: /Caixa de entrada/ })).toBeVisible()
  await expect(page.getByText('Exemplo:').first()).toBeVisible()
  await parts.getByRole('button', { name: /^Perguntas frequentes/ }).click()
  await expect(page.getByText('Excluí uma coisa sem querer. E agora?')).toBeVisible()
  await parts.getByRole('searchbox', { name: 'Buscar no Guia' }).fill('lixeira')
  await expect(page.getByRole('heading', { level: 2, name: /resultado\(s\) para “lixeira”/ })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'Lixeira', exact: true })).toBeVisible()
  await parts.getByRole('searchbox', { name: 'Buscar no Guia' }).fill('zzzxq')
  await expect(page.getByRole('heading', { level: 2, name: 'Nada encontrado para “zzzxq”' })).toBeVisible()
})

test('Configurações: 12 horas, semana na segunda e data por extenso valem na hora e ficam salvas', async ({ page }) => {
  await page.goto('/sistema/configuracoes')
  await page.getByLabel('Formato de horário').selectOption('12')
  await expect(page.getByRole('status').filter({ hasText: 'Agora:' })).toContainText(/\d{1,2}:\d{2} (am|pm)/)
  await page.getByLabel('Formato de data').selectOption('texto')
  await expect(page.getByRole('status').filter({ hasText: 'Agora:' })).toContainText(/\d{1,2} (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/)
  await page.getByLabel('Primeiro dia da semana').selectOption('1')
  await page.goto('/calendario?visao=mes')
  await expect(page.getByRole('columnheader').first()).toHaveText('Seg')
  await page.reload()
  await expect(page.getByRole('columnheader').first()).toHaveText('Seg')
  await page.goto('/sistema/configuracoes')
  await expect(page.getByLabel('Primeiro dia da semana')).toHaveValue('1')
  await page.getByLabel('Primeiro dia da semana').selectOption('0')
  await page.goto('/calendario?visao=mes')
  await expect(page.getByRole('columnheader').first()).toHaveText('Dom')
})

test('Lixeira geral: nome, tipo, página e data; busca, filtros, restaurar, excluir e esvaziar com confirmação', async ({ page }) => {
  await page.goto('/sistema/lixeira')
  await expect(page.getByText('A Lixeira está vazia')).toBeVisible()
  const stamp = new Date().toISOString()
  const base = (id: string) => ({ id: `00000000-0000-4000-8000-00000000000${id}`, createdAt: stamp, updatedAt: stamp, deletedAt: stamp })
  await page.evaluate(
    ({ book, place, task }) => {
      localStorage.setItem('vidari:dev:books', JSON.stringify([{ ...book, title: 'Livro da lixeira', status: 'quero', genreIds: [], spine: {}, quotes: [], readingLog: [], shelfPose: 'em_pe' }]))
      localStorage.setItem('vidari:dev:places', JSON.stringify([{ ...place, name: 'Café da lixeira', status: 'quero_ir' }]))
      localStorage.setItem('vidari:dev:tasks', JSON.stringify([{ ...task, title: 'Tarefa da lixeira', area: 'casa', status: 'pendente', dueDate: null }]))
    },
    { book: base('1'), place: base('2'), task: base('3') },
  )
  await page.reload()
  const list = page.getByRole('list', { name: 'Itens na Lixeira' })
  await expect(list.getByRole('listitem')).toHaveCount(3)
  const taskRow = list.getByRole('listitem').filter({ hasText: 'Tarefa da lixeira' })
  await expect(taskRow).toContainText('Tarefa')
  await expect(taskRow).toContainText('Casa')
  await expect(taskRow).toContainText('excluído em')

  // busca e filtros
  await page.getByRole('searchbox', { name: 'Buscar na Lixeira' }).fill('cafe')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('searchbox', { name: 'Buscar na Lixeira' }).fill('')
  await page.getByLabel('Filtrar por tipo').selectOption('Livro')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await page.getByLabel('Filtrar por tipo').selectOption('')

  // restaurar volta para a página de origem
  await list.getByRole('button', { name: 'Restaurar: Livro da lixeira' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:books') || '[]')[0]?.deletedAt ?? null)).toBeNull()

  // excluir para sempre, com confirmação (cancelar não apaga)
  await list.getByRole('button', { name: 'Excluir para sempre: Café da lixeira' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await list.getByRole('button', { name: 'Excluir para sempre: Café da lixeira' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir para sempre' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(1)

  // esvaziar
  await page.getByRole('button', { name: 'Esvaziar a lixeira' }).click()
  await expect(page.getByRole('dialog')).toContainText('O item da Lixeira')
  await page.getByRole('dialog').getByRole('button', { name: 'Esvaziar' }).click()
  await expect(page.getByText('A Lixeira está vazia')).toBeVisible()
  await page.reload()
  await expect(page.getByText('A Lixeira está vazia')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:tasks') || '[]').length)).toBe(0)
})

test('paginazinha: tocar numa coisa abre por cima; fecha e volta para a mesma página; “Abrir página” leva à página grande', async ({ page }) => {
  await withDemo(page)
  await page.goto('/pendencias')
  await page.getByRole('button', { name: 'Revisar orçamento do mês (exemplo)', exact: true }).first().click()
  const peek = page.getByRole('dialog', { name: 'Paginazinha' })
  await expect(peek.getByRole('heading', { level: 1, name: 'Revisar orçamento do mês (exemplo)' })).toBeVisible()
  await expect(page).toHaveURL(/\/pendencias/)
  await peek.getByRole('button', { name: 'Fechar' }).click()
  await expect(peek).toHaveCount(0)
  await expect(page).toHaveURL(/\/pendencias/)

  await page.getByRole('button', { name: 'Revisar orçamento do mês (exemplo)', exact: true }).first().click()
  await peek.getByRole('button', { name: 'Abrir página' }).click()
  await expect(page).toHaveURL(/\/ver\/tarefa\//)
  await expect(page.getByRole('dialog', { name: 'Paginazinha' })).toHaveCount(0)
})

test('Calendário: folga fixa e de um dia só, compromisso cheio e atividade leve, Lista do mês e Semana em horas', async ({ page }) => {
  const today = todayBR()
  await withDemo(page)
  await page.goto(`/calendario?visao=dia&data=${today}`)

  // folga: só a xícara, marcada no próprio dia
  const dayList = page.getByRole('region', { name: 'O dia em lista' })
  await page.getByRole('button', { name: 'Marcar folga' }).click()
  await expect(page.getByRole('button', { name: 'Tirar a folga' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Tirar a folga' }).click()
  await expect(page.getByRole('button', { name: 'Marcar folga' })).toHaveAttribute('aria-pressed', 'false')

  // folgas do mês: tocar nos dias na xícara da barra (sem dias fixos)
  await page.getByRole('button', { name: /^Folgas do mês/ }).click()
  await page.getByRole('group', { name: 'Dias de folga do mês' }).getByRole('button', { name: `Dia ${Number(today.slice(8))}`, exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Folgas do mês: 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tirar a folga' })).toBeVisible()
  await expect(dayList).toBeVisible()
  // na folga nada some: as coisas do dia continuam
  await expect(page.locator('.day-list-item').first()).toBeVisible()

  // compromisso = cartão cheio; atividade = leve
  await page.getByRole('tab', { name: 'Semanal' }).click()
  await expect(page.locator('.week-item.is-event').first()).toBeVisible()
  await expect(page.locator('.week-item.is-activity').first()).toBeVisible()
  await expect(page.locator('.week-col.is-folga')).toHaveCount(1)

  // as visualizações novas
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: 'Lista do mês', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Semana em horas', exact: true }).check()
  await page.keyboard.press('Escape')

  await page.getByRole('tab', { name: 'Lista do mês' }).click()
  const list = page.getByRole('list', { name: 'Dias do mês' })
  await expect(list.locator('.mlist-day')).toHaveCount(Number(new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate()))
  await expect(list.getByRole('img', { name: 'Folga' })).toHaveCount(1)
  await expect(page.getByRole('group', { name: 'Escolher o mês' }).getByRole('button', { pressed: true })).toHaveCount(1)

  await page.getByRole('tab', { name: 'Semana em horas' }).click()
  await expect(page.getByRole('region', { name: 'Semana em horas' }).locator('.wh-head')).toHaveCount(7)
  await expect(page.locator('.wh-col.is-folga')).toHaveCount(1)
})

test('a ordem vale nos dois lados: mudar no bloco da página principal muda na página Hábitos', async ({ page }) => {
  await withDemo(page)
  await page.goto('/')
  const block = page.getByRole('table', { name: 'Hábitos da semana' })
  const names = () => block.locator('.m-name .pend-title').allTextContents()
  const before = await names()
  expect(before.length).toBeGreaterThan(1)
  // no teclado: seta para baixo no ⋮⋮ do primeiro
  await block.getByRole('button', { name: `Mudar a ordem: ${before[0]}` }).press('ArrowDown')
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)])

  await page.goto('/habitos')
  await page.getByRole('tab', { name: 'Semanal' }).click()
  const rows = page.locator('.m-grid.is-week .m-name .pend-title')
  await expect(rows.first()).toHaveText(before[1]!)

  // e arrastando com o mouse, na página: volta o primeiro para o lugar
  const handle = page.getByRole('button', { name: `Mudar a ordem: ${before[0]}` })
  const target = page.locator('.m-grid.is-week .m-name').first()
  const h = (await handle.boundingBox())!
  const t = (await target.boundingBox())!
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
  await page.mouse.down()
  await page.mouse.move(h.x + h.width / 2, t.y + 3, { steps: 8 })
  await page.mouse.up()
  await expect(rows.first()).toHaveText(before[0]!)
  await page.goto('/')
  await expect.poll(names).toEqual(before)
})

test('tipo de compromisso e filtro “Páginas ▾” das Pendências', async ({ page }) => {
  const today = todayBR()
  await withDemo(page)
  await page.goto(`/calendario?visao=dia&data=${today}`)
  await page.getByRole('button', { name: /^Novo/ }).click()
  await page.getByRole('menuitem', { name: /^Compromisso/ }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('radiogroup', { name: 'Tipo' }).getByRole('radio', { name: 'Viagem' }).click()
  await d.getByLabel('Título').fill('Praia (exemplo)')
  await d.getByRole('button', { name: 'Criar compromisso' }).click()
  await page.getByRole('button', { name: 'Praia (exemplo)', exact: true }).first().click()
  await expect(page.getByRole('dialog', { name: 'Paginazinha' })).toContainText('Viagem')

  await page.goto('/pendencias')
  await expect(page.getByRole('group', { name: 'Período' }).getByRole('button').first()).toHaveText('Todas')
  await page.getByRole('button', { name: /^Páginas/ }).click()
  await page.getByRole('checkbox', { name: 'Casa' }).check()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^Páginas · 1/ })).toBeVisible()
})
