import { expect, test, type Page } from '@playwright/test'

/** Revisão de 08/12: Casa, Para escrever, Álbuns e uma busca só por página. */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}

test('Casa: Resumo com a rotina, e Esta semana e Este mês pela engrenagem; a frequência aparece em cada tarefa', async ({ page }) => {
  await withDemo(page)
  await page.goto('/casa')
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  for (const name of ['Esta semana', 'Este mês']) await page.getByRole('dialog').getByRole('checkbox', { name, exact: true }).check()
  await page.keyboard.press('Escape')
  for (const name of ['Hoje na casa', 'Esta semana', 'Este mês']) await expect(page.getByRole('region', { name })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Esta semana' }).getByRole('list', { name: 'Tarefas da semana' })).toContainText('Limpar o fogão (exemplo)')
  await expect(page.getByRole('region', { name: 'Hoje na casa' }).getByText('Lavar a louça (exemplo)').first()).toBeVisible()
  // Rotina da casa: o ⋮⋮ para mudar a ordem
  await page.goto('/casa/rotina')
  await expect(page.getByRole('button', { name: 'Mudar a ordem: Lavar a louça (exemplo)' })).toBeVisible()
})

test('Avaliações: Para escrever com filtros e visualizações; cartões das outras avaliações na geral', async ({ page }) => {
  await withDemo(page)
  await page.goto('/avaliacoes')
  await expect(page.getByRole('navigation', { name: 'Avaliações de cada página' }).getByRole('button', { name: /Explorar/ })).toBeVisible()
  await page.goto('/avaliacoes?aba=escrever')
  await expect(page.getByRole('combobox', { name: 'Estado:' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Para escrever' }).getByRole('button', { name: /^Escrever: / }).first()).toBeVisible()
  // as outras visualizações ficam no olho
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('checkbox', { name: 'Cartões' }).check()
  await page.getByRole('checkbox', { name: 'Tabela' }).check()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: 'Cartões' }).click()
  await expect(page.getByRole('region', { name: 'Para escrever' }).getByRole('button', { name: 'Escrever' })).toBeVisible()
  // uma busca só (a da página), sem a busca da tabela
  await page.getByRole('tab', { name: 'Tabela' }).click()
  await expect(page.getByRole('searchbox')).toHaveCount(1)
})

test('Álbum: pôr música nova, escolher das músicas e o botão Avaliar', async ({ page }) => {
  await page.goto('/ouvir/musica?aba=musicas')
  await page.getByRole('button', { name: 'Pôr música' }).click()
  await page.getByRole('dialog').getByLabel('Nome da música').fill('Solta (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr música' }).click()
  await page.goto('/ouvir/musica?aba=albuns')
  await page.getByRole('button', { name: 'Pôr álbum' }).click()
  await page.getByRole('dialog').getByLabel('Nome do álbum').fill('Disco (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr álbum' }).click()
  await page.getByRole('button', { name: 'Avaliar: Disco (exemplo)' }).click()
  await expect(page).toHaveURL(/\/ver\/album\/.*aba=avaliacao/)
  await expect(page.getByRole('tab', { name: 'Avaliação completa' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: /^Músicas/ }).click()
  await page.getByRole('button', { name: 'Escolher das minhas músicas' }).click()
  await page.getByRole('checkbox', { name: /Solta \(exemplo\)/ }).check()
  await expect(page.getByRole('list', { name: 'Músicas' }).first()).toContainText('Solta (exemplo)')
  await page.getByRole('main').getByRole('button', { name: 'Música', exact: true }).click()
  await page.getByRole('dialog').getByLabel('Nome da música').fill('Nova (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr música' }).click()
  await expect(page.getByRole('list', { name: 'Músicas' }).first()).toContainText('Nova (exemplo)')
})

test('Lista padrão e editar pela cápsula: Pendências Notion com a barra; status muda com um toque', async ({ page }) => {
  await withDemo(page)
  await page.goto('/pendencias')
  await page.getByRole('group', { name: 'Jeito da lista' }).getByRole('button', { name: 'Notion' }).click()
  await expect(page.getByRole('button', { name: /^Ordenar/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Agrupar/ })).toBeVisible()
  await expect(page.locator('.nt-foot')).toContainText('pendência')
  // Explorar: a cápsula “Quero conhecer” troca o status ali mesmo
  await page.goto('/explorar')
  await page.getByRole('button', { name: /^Status de Café com jardim \(exemplo\)/ }).first().click()
  await page.getByRole('menuitemradio', { name: 'Visitado' }).click()
  // sai de “Quero conhecer” e aparece em Visitados
  await expect(page.getByRole('button', { name: /^Status de Café com jardim \(exemplo\)/ })).toHaveCount(0)
})

test('Sons: Mesa de som, Prateleiras, Capas (lápis com Editar e Excluir), Por clima, Régua e Por intenção', async ({ page }) => {
  await page.goto('/ouvir/sons')
  // Cartões abre primeiro (23/12): tocar acende o cartão e põe o volume na mesa; guardar vira um ambiente
  await expect(page.getByRole('tab', { name: 'Cartões', exact: true })).toHaveAttribute('aria-selected', 'true')
  const mesa = page.getByRole('region', { name: 'Mesa de som' })
  await expect(mesa).toContainText('Nada tocando')
  await page.getByRole('list', { name: 'Sons: Chuva e água' }).getByRole('button', { name: 'Chuva', exact: true }).click()
  await mesa.getByRole('slider', { name: 'Volume de Chuva' }).fill('0.4')
  await page.getByRole('group', { name: 'Intensidade de Chuva', exact: true }).getByRole('button', { name: 'Forte: Chuva' }).click()
  await page.getByRole('group', { name: 'Nota de Chuva, sem nota', exact: true }).getByRole('button', { name: /^5 estrelas/ }).click()
  await mesa.getByRole('button', { name: 'Guardar como ambiente' }).click()
  await mesa.getByLabel('Nome do ambiente').fill('Só chuva (exemplo)')
  await mesa.getByRole('button', { name: 'Guardar', exact: true }).click()
  await mesa.getByRole('button', { name: 'Parar tudo' }).click()
  await expect(mesa).toContainText('Nada tocando')
  // Mesa de som: tocar liga o anel e mostra o volume
  await page.getByRole('tab', { name: 'Mesa de som', exact: true }).click()
  const chuva = page.getByRole('list', { name: 'Mesa de som: Chuva e água' }).getByRole('button', { name: 'Chuva', exact: true })
  await chuva.click()
  await expect(chuva).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('slider', { name: 'Volume de Chuva' })).toBeVisible()
  await chuva.click()
  // Prateleiras: um grupo por linha
  await page.getByRole('tab', { name: 'Prateleiras', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Bruxaria' })).toBeVisible()
  // Ambientes em capas: ▶ redondo; Editar e Excluir no lápis
  await page.getByRole('tablist', { name: 'Partes de Sons' }).getByRole('tab', { name: /^Ambientes/ }).click()
  await expect(page.getByRole('list', { name: /^Ambientes: / }).filter({ hasText: 'Só chuva (exemplo)' })).toBeVisible()
  await page.getByRole('tab', { name: 'Capas', exact: true }).click()
  await page.getByRole('button', { name: 'Tocar Acampamento' }).click()
  await expect(page.getByRole('button', { name: 'Parar Acampamento' })).toBeVisible()
  await page.getByRole('button', { name: 'Parar Acampamento' }).click()
  await page.getByRole('button', { name: 'Opções de Lua cheia' }).click()
  await page.getByRole('menuitem', { name: 'Excluir' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByRole('article', { name: 'Lua cheia' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Ambientes tirados' })).toContainText('Lua cheia')
  // Por clima: prateleiras
  await page.getByRole('tab', { name: 'Por clima', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Ritual' })).toContainText('Pombagira')
  // Frequências: Régua e Por intenção
  await page.getByRole('tablist', { name: 'Partes de Sons' }).getByRole('tab', { name: /^Frequências/ }).click()
  await page.getByRole('tab', { name: 'Régua', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Tons' })).toBeVisible()
  await page.getByRole('button', { name: /^528 Hz:/ }).click()
  await expect(page.getByRole('button', { name: /^528 Hz:/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^528 Hz:/ }).click()
  await page.getByRole('tab', { name: 'Por intenção', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Dormir' })).toContainText('Delta 2 Hz')
})

test('Paginazinha padrão: capa pequena ao lado do nome, cápsulas que se editam e os detalhes', async ({ page }) => {
  await page.goto('/assistir/filmes')
  await page.getByRole('button', { name: 'Novo filme' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do filme').fill('Filme da paginazinha (exemplo)')
  await d.getByLabel('Onde assistir').fill('Netflix')
  await d.getByLabel('Duração (minutos)').fill('148')
  await d.getByLabel('Sinopse').fill('Uma sinopse de exemplo.')
  await d.getByRole('button', { name: 'Criar filme' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Filme da paginazinha (exemplo)' })).toBeVisible()
  await page.goto('/assistir/filmes')
  await page.getByRole('main').getByRole('button', { name: 'Filme da paginazinha (exemplo)', exact: true }).first().click()
  const sheet = page.locator('.peek-sheet')
  await expect(sheet.locator('.ph-head .ph-media')).toBeVisible()
  await expect(sheet.locator('.ph-facts')).toContainText('2h28')
  await expect(sheet.locator('.ph-syn')).toHaveText('Uma sinopse de exemplo.')
  await sheet.getByRole('button', { name: 'Status de Filme da paginazinha (exemplo)' }).click()
  await page.getByRole('menuitemradio', { name: 'Finalizado' }).click()
  await expect(sheet.getByRole('button', { name: 'Status de Filme da paginazinha (exemplo)' })).toContainText('Finalizado')
  await expect(sheet.getByRole('button', { name: /Abrir página/ })).toBeVisible()
})

test('Páginas principais como painel: blocos, Personalizar (mostrar, ordem), lápis (tamanho) e Espiritualidade', async ({ page }) => {
  await page.goto('/assistir')
  for (const name of ['Continuar assistindo', 'O seu ano', 'Últimos que vi', 'Gêneros mais vistos', 'Para hoje', 'Avaliações esperando']) await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
  const fav = page.getByRole('region', { name: 'Favoritos', exact: true })
  await expect(fav).toBeVisible()
  await page.getByRole('button', { name: 'Personalizar' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByRole('checkbox', { name: 'Favoritos' }).uncheck()
  await dlg.getByRole('button', { name: 'Subir Últimos que vi' }).click()
  await dlg.getByRole('button', { name: 'Pronto' }).click()
  await expect(fav).toHaveCount(0)
  // o lápis liga a edição igual à página principal: a borda direita muda a largura
  const hoje = page.locator('[data-panel-block="hoje"]')
  const w0 = (await hoje.boundingBox())!.width
  await page.getByRole('button', { name: 'Editar página' }).click()
  const edge = page.getByRole('button', { name: /^Largura de Para hoje/ })
  if (await edge.isVisible()) {
    await edge.focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await expect.poll(async () => (await hoje.boundingBox())!.width).toBeLessThan(w0 - 10)
  }
  await page.getByRole('button', { name: 'Pronto' }).click()
  const order = await page.locator('.hub-blk').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(order.indexOf('Últimos que vi')).toBeLessThan(order.indexOf('Avaliações esperando'))
  // voltar ao padrão
  await page.getByRole('button', { name: 'Personalizar' }).click()
  await dlg.getByRole('button', { name: 'Voltar ao padrão' }).click()
  await dlg.getByRole('button', { name: 'Pronto' }).click()
  await expect(fav).toBeVisible()

  for (const [path, names] of [
    ['/biblioteca', ['Lendo agora', 'Meta de leitura do ano', 'Estante', 'Últimos lidos', 'Para avaliar']],
    ['/palavras/diario-de-leitura', ['Citações guardadas']],
    ['/ouvir', ['Tocados há pouco', 'Favoritos', 'Ambiente do momento', 'Playlists', 'Frequências por intenção']],
    ['/explorar', ['Próximas visitas', 'Quero conhecer', 'Por onde andei']],
    ['/pilares/espiritualidade', ['Lua de hoje', 'Próximas datas', 'Conexão da semana', 'Estudando agora']],
  ] as const) {
    await page.goto(path)
    for (const name of names) await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
  }
  // Explorar: em Todos estes dois já aparecem em cima; nos outros filtros são blocos
  await page.goto('/explorar')
  await page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /Visitado/ }).click()
  for (const name of ['Últimos visitados', 'Para avaliar']) await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
  await page.goto('/pilares/espiritualidade')
  await page.getByRole('main').getByRole('link', { name: /^Pombagira/ }).first().click()
  await expect(page).toHaveURL(/pombagira/)
})

test('Sorteio no Explorar e na Música: só lugares, músicas ou álbuns', async ({ page }) => {
  await page.goto('/explorar')
  await page.getByRole('button', { name: 'Novo lugar' }).click()
  await page.getByRole('dialog').getByLabel('Nome do lugar').fill('Museu do sorteio')
  await page.getByRole('dialog').getByRole('button', { name: 'Criar lugar' }).click()
  await page.goto('/explorar')
  await page.getByRole('button', { name: 'Sortear' }).click()
  const dlg = page.getByRole('dialog', { name: 'Sorteio' })
  await expect(dlg.getByRole('group', { name: 'Sortear entre' })).toHaveText('Lugar')
  await dlg.getByRole('button', { name: 'Sortear', exact: true }).click()
  await expect(dlg.getByRole('group', { name: /^A carta escolhida/ })).toBeVisible()
  await expect(dlg.getByRole('button', { name: 'Bora! (marcar a visita)' })).toBeVisible()

  await page.goto('/ouvir/musica')
  await page.getByRole('button', { name: 'Sortear' }).click()
  await expect(page.getByRole('dialog', { name: 'Sorteio' }).getByRole('group', { name: 'Sortear entre' })).toHaveText(/Música\s*Álbum/)
})

test('Minha ordem: ⋮⋮ nos cartões e na lista, e a ordem vale nas outras visões', async ({ page }) => {
  for (const name of ['Ordem A', 'Ordem B']) {
    await page.goto('/assistir/filmes')
    await page.getByRole('button', { name: 'Novo filme' }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Nome do filme').fill(name)
    await d.getByRole('button', { name: 'Criar filme' }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
  await page.goto('/assistir/filmes')
  const names = () => page.locator('.poster-grid [data-reorder-id]').evaluateAll((els) => els.map((e) => e.textContent ?? ''))
  await expect.poll(async () => (await names()).length).toBeGreaterThan(1)
  const before = await names()
  const first = before[0]!.includes('Ordem A') ? 'Ordem A' : 'Ordem B'
  const second = first === 'Ordem A' ? 'Ordem B' : 'Ordem A'
  const h = page.getByRole('button', { name: `Mudar a ordem: ${second}` })
  await h.focus()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await names())[0]).toContain(second)
  // a mesma ordem na Planilha, com o ⋮⋮ também
  await page.getByRole('tab', { name: 'Planilha' }).click()
  await expect(page.getByRole('button', { name: `Mudar a ordem: ${first}` })).toBeVisible()
  const rows = await page.locator('.nt-table tbody tr[data-reorder-id]').evaluateAll((els) => els.map((e) => e.textContent ?? ''))
  expect(rows[0]).toContain(second)
})

test('Compromisso: tipo novo com cor, cor própria e etapas marcadas no dia', async ({ page }) => {
  const today = new Date().toLocaleDateString('sv-SE')
  await page.goto(`/calendario?visao=dia&data=${today}`)
  await page.getByRole('button', { name: /^Novo/ }).click()
  await page.getByRole('menuitem', { name: /^Compromisso/ }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('button', { name: 'Editar os tipos' }).click()
  await d.getByLabel('Nome do novo tipo').fill('Festa de família')
  await d.getByRole('button', { name: 'Criar tipo' }).click()
  await expect(d.getByRole('radiogroup', { name: 'Tipo' }).getByRole('radio', { name: 'Festa de família' })).toHaveAttribute('aria-checked', 'true')
  await expect(d.getByRole('radio', { name: 'Encontro' })).toBeVisible()
  await d.getByLabel('Título').fill('Natal na mãe (exemplo)')
  await d.getByRole('button', { name: 'Etapas' }).click()
  await d.getByRole('button', { name: 'etapa', exact: true }).click()
  await d.getByLabel('Etapa 1', { exact: true }).fill('Comprar presentes')
  await d.getByRole('button', { name: 'etapa', exact: true }).click()
  await d.getByLabel('Etapa 2', { exact: true }).fill('Fazer a sobremesa')
  await d.getByRole('button', { name: 'Criar compromisso' }).click()
  await page.getByRole('button', { name: 'Natal na mãe (exemplo)', exact: true }).first().click()
  const peek = page.getByRole('dialog', { name: 'Paginazinha' })
  await expect(peek).toContainText('Festa de família')
  const steps = peek.getByRole('region', { name: 'Etapas de Natal na mãe (exemplo)' })
  await expect(steps).toContainText('0 de 2')
  await steps.getByRole('checkbox', { name: 'Etapa feita: Comprar presentes' }).check()
  await expect(steps).toContainText('1 de 2')
})

test('Minha ordem em Metas e no Catálogo de cômodos (cômodos e tarefas)', async ({ page }) => {
  // Metas: duas metas sem pilar, o ⋮⋮ troca a ordem e vale também nos Cartões
  await page.goto('/metas-e-projetos')
  for (const name of ['Meta A (exemplo)', 'Meta B (exemplo)']) {
    await page.getByRole('button', { name: 'Nova meta' }).first().click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Meta', { exact: true }).fill(name)
    await d.getByLabel('Meta (número)').fill('10')
    await d.getByRole('button', { name: 'Criar meta' }).click()
    await expect(page.getByRole('article', { name: `Meta: ${name}` })).toBeVisible()
  }
  const goals = () => page.locator('.mgp [data-reorder-id]').evaluateAll((els) => els.map((e) => e.textContent ?? ''))
  const g0 = (await goals())[0]!.includes('Meta A') ? 'Meta A (exemplo)' : 'Meta B (exemplo)'
  const g1 = g0 === 'Meta A (exemplo)' ? 'Meta B (exemplo)' : 'Meta A (exemplo)'
  await page.getByRole('button', { name: `Mudar a ordem: ${g1}` }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await goals())[0]).toContain(g1)
  await page.getByRole('tab', { name: 'Cards' }).click()
  await expect.poll(async () => (await goals())[0]).toContain(g1)

  // Catálogo: a ordem dos cômodos e das tarefas fica guardada
  await page.goto('/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Banheiro/ }).click()
  await page.getByRole('button', { name: /^Criar 2 cômodos/ }).click()
  const blocks = () => page.locator('.house-cols > [data-reorder-id]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
  await expect.poll(async () => (await blocks()).length).toBe(2)
  const r1 = (await blocks())[1]!
  await page.getByRole('button', { name: `Mudar a ordem: ${r1}` }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await blocks())[0]).toBe(r1)
  await expect(page.getByRole('group', { name: 'Cômodos' }).getByRole('button').nth(1)).toContainText(r1.replace(/^\S+ /, ''))

  for (const t of ['Tarefa 1 (exemplo)', 'Tarefa 2 (exemplo)']) {
    await page.getByRole('button', { name: `Nova tarefa em ${r1}` }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Tarefa').fill(t)
    await d.getByRole('button', { name: 'Criar tarefa' }).click()
    await expect(page.getByRole('button', { name: t, exact: true })).toBeVisible()
  }
  const list = page.getByRole('list', { name: `Tarefas: ${r1}` })
  const tasks = () => list.locator('[data-reorder-id]').evaluateAll((els) => els.map((e) => e.textContent ?? ''))
  const t1 = (await tasks())[1]!.includes('Tarefa 1') ? 'Tarefa 1 (exemplo)' : 'Tarefa 2 (exemplo)'
  await list.getByRole('button', { name: `Mudar a ordem: ${t1}` }).focus()
  await page.keyboard.press('ArrowUp')
  await expect.poll(async () => (await tasks())[0]).toContain(t1)
  await page.reload()
  await expect.poll(async () => (await blocks())[0]).toBe(r1)
  await expect.poll(async () => (await tasks())[0]).toContain(t1)
})
