import { expect, test, type Page } from '@playwright/test'

/** Estudos (20/12), no modo local: as 8 páginas, o caderno que aparece no Fichário, status e marcadores, sessão de estudo e o menu com seções. */

function noErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

test('Estudos: as páginas abrem sem erro e a estrutura inicial é criada', async ({ page }) => {
  const errors = noErrors(page)
  for (const [path, title] of [
    ['/pilares/estudos', 'Estudos'],
    ['/pilares/estudos/idiomas', 'Idiomas'],
    ['/pilares/estudos/pessoais', 'Estudos Pessoais'],
    ['/pilares/estudos/curiosidades', 'Curiosidades'],
    ['/pilares/estudos/paises', 'Países'],
    ['/pilares/estudos/biblioteca', 'Biblioteca'],
    ['/pilares/estudos/materiais', 'Materiais'],
    ['/pilares/estudos/fichario', 'Fichário'],
    ['/pilares/estudos/calendario', 'Calendário de Estudos'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  await page.goto('/pilares/estudos/idiomas')
  for (const lang of ['Inglês', 'Espanhol', 'Italiano', 'Francês']) await expect(page.getByRole('button', { name: `Abrir ${lang}` })).toBeVisible()
  await page.goto('/pilares/estudos/paises')
  await page.getByRole('button', { name: 'Abrir América do Sul' }).click()
  await expect(page.getByRole('button', { name: /Brasil/ }).first()).toBeVisible()
  await page.goto('/pilares/estudos/pessoais')
  await expect(page.getByText('Filosofia').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Caderno: escrever num tópico, mudar status e marcadores, e achar no Fichário', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  const map = page.getByLabel('Mapa de estudos de Inglês')
  await map.getByRole('button', { name: 'Alfabeto', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Alfabeto' })).toBeVisible()

  const caderno = page.getByRole('group', { name: 'Caderno de Alfabeto' })
  await caderno.getByRole('textbox').first().fill('As letras com som diferente (exemplo)')
  await page.getByLabel('Status de Alfabeto').first().selectOption('em_andamento')
  await page.getByRole('checkbox', { name: 'Estudei: Alfabeto' }).check()
  await expect(page.getByRole('checkbox', { name: 'Estudei: Alfabeto' })).toBeChecked()
  await page.waitForTimeout(1200) // o caderno salva sozinho

  await page.goto('/pilares/estudos/fichario')
  const notes = page.getByLabel('Anotações')
  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await expect(notes.getByText(/As letras com som diferente/)).toBeVisible()
  const colBtn = page.getByRole('button', { name: 'Divisórias', exact: true })
  if (await colBtn.isVisible()) await colBtn.click()
  await page.getByRole('searchbox', { name: 'Buscar no fichário' }).fill('letras com som')
  await expect(notes.getByText(/As letras com som diferente/)).toBeVisible()

  // a principal: de onde parou, a última página do fichário e o que falta revisar
  await page.goto('/pilares/estudos')
  await expect(page.getByRole('region', { name: 'Continue de onde parou' })).toContainText('Alfabeto')
  await expect(page.getByRole('region', { name: 'Últimas páginas do fichário' })).toContainText('Alfabeto')
  expect(errors).toEqual([])
})

test('Caderno: seções em qualquer tópico e página inteira', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  await page.getByLabel('Mapa de estudos de Inglês').getByRole('button', { name: 'Alfabeto', exact: true }).click()
  const bar = page.getByRole('group', { name: 'Seções do caderno' })
  await bar.getByRole('button', { name: 'Seção' }).click()
  await expect(bar.getByRole('button', { name: 'Nova seção' })).toBeVisible()
  const nb = page.getByRole('region', { name: 'Caderno' })
  await nb.getByRole('button', { name: 'Página inteira' }).click()
  await expect(page).toHaveURL(/\/pilares\/estudos\/caderno\//)
  await expect(page.getByRole('textbox', { name: 'Nome da página' })).toBeVisible()
  await page.getByRole('button', { name: 'Voltar para Alfabeto' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Alfabeto' })).toBeVisible()
  expect(errors).toEqual([])
})

test('Caderno em página inteira: páginas dentro de páginas, largura e folhear', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  await page.getByLabel('Mapa de estudos de Inglês').getByRole('button', { name: 'Alfabeto', exact: true }).click()
  await page.getByRole('region', { name: 'Caderno' }).getByRole('button', { name: 'Página inteira' }).click()
  await expect(page).toHaveURL(/\/pilares\/estudos\/caderno\//)
  const tree = page.getByRole('complementary', { name: 'Páginas e subpáginas' })
  const openTree = async () => {
    const btn = page.getByRole('button', { name: 'Páginas', exact: true })
    if ((await btn.isVisible()) && (await btn.getAttribute('aria-expanded')) === 'false') await btn.click()
  }
  // uma página dentro da primeira
  const first = (await page.getByRole('textbox', { name: 'Nome da página' }).inputValue()) || 'Página 1'
  await openTree()
  await tree.getByRole('button', { name: `Nova página dentro de ${first}` }).click()
  await page.keyboard.type('Sons longos')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Nome da página' })).toHaveValue('Sons longos')
  await expect(page).toHaveURL(/\?p=/)
  // a página de dentro aparece na página de cima, e no caminho
  await openTree()
  await tree.getByRole('button', { name: first, exact: true }).click()
  await expect(page.getByRole('list', { name: 'Páginas dentro desta' }).getByText('Sons longos')).toBeVisible()
  // largura discreta: Larga
  await page.getByRole('button', { name: 'Largura da página' }).click()
  await page.getByRole('menuitemradio', { name: 'Larga' }).click()
  await expect(page.getByRole('button', { name: 'Largura da página' })).toBeVisible()
  // o Folhear saiu (27/12, pedido dela)
  await expect(page.getByRole('button', { name: 'Folhear' })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Calendário de Estudos: as visualizações do Calendário geral, criar uma sessão e marcar como feita', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/calendario')
  await page.getByRole('button', { name: 'Sessão de estudo' }).click()
  const dlg = page.getByRole('dialog', { name: 'Nova sessão de estudo' })
  await dlg.getByLabel('Buscar o que vai estudar').fill('Alfabeto')
  await dlg.getByLabel('Resultados').getByRole('button').first().click()
  await dlg.getByRole('button', { name: 'Salvar' }).click()
  await expect(dlg).toBeHidden()
  // as mesmas visualizações do Calendário geral, só com o que é de estudo
  await page.getByRole('tab', { name: 'Diária' }).click()
  const done = page.getByRole('checkbox', { name: 'Concluir: Alfabeto' }).first()
  await done.check()
  await expect(done).toBeChecked()
  // o filtro pequeno: no mês só o mensal; a escolha fica guardada, e a diária não tem o botão (mostra sempre os três)
  await expect(page.getByRole('button', { name: /^O que mostrar/ })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Mensal' }).click()
  await page.getByRole('button', { name: 'O que mostrar: só o mensal' }).click()
  await page.getByRole('checkbox', { name: /^Semanal/ }).click()
  await page.getByRole('checkbox', { name: /^Diário/ }).click()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByRole('button', { name: 'O que mostrar: mensal, semanal e diário' })).toBeVisible()
  await page.getByRole('tab', { name: 'Diária' }).click()
  // clicar na sessão abre a ficha da sessão de estudo
  await page.getByRole('button', { name: 'Alfabeto', exact: false }).filter({ hasText: 'Alfabeto' }).first().click()
  await expect(page.getByRole('dialog', { name: /sessão de estudo/i })).toBeVisible()
  expect(errors).toEqual([])
})

test('Menu: Estudos e Espiritualidade só dentro de Pilares; guiazinho no topo das páginas', async ({ page }, info) => {
  await page.goto('/')
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (info.project.name === 'tablet') await page.getByRole('button', { name: 'Expandir menu' }).click()
  const nav = page.getByRole('navigation', { name: 'Menu principal' })
  await expect(nav.locator('#menu-grupo-estudos').getByRole('link', { name: 'Idiomas' })).toBeAttached()
  await expect(nav.getByRole('list', { name: 'Páginas de Estudos' })).toHaveCount(0)
  await expect(nav.getByRole('list', { name: 'Páginas de Espiritualidade' })).toHaveCount(0)
  await expect(nav.getByRole('button', { name: 'Abrir o menu de Estudos' })).toHaveCount(0)
  // guiazinho: Início › Estudos, e clicar leva de volta
  await page.goto('/pilares/estudos/idiomas')
  const crumbs = page.getByRole('navigation', { name: 'Onde você está' })
  await expect(crumbs.getByRole('link', { name: 'Início' })).toBeVisible()
  await crumbs.getByRole('link', { name: 'Estudos' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Estudos' })).toBeVisible()
})

test('Menu de Estudos: dentro de Estudos o menu mostra áreas, idiomas, tópicos e subtópicos; Menu geral volta', async ({ page }, info) => {
  await page.goto('/pilares/estudos/idiomas')
  await expect(page.getByRole('button', { name: 'Abrir Inglês' })).toBeVisible()
  const openMenu = async () => {
    if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu', exact: true }).click()
    if (info.project.name === 'tablet' && (await page.getByRole('button', { name: 'Expandir menu' }).count())) await page.getByRole('button', { name: 'Expandir menu' }).click()
  }
  await openMenu()
  const nav = page.getByRole('navigation', { name: 'Menu de Estudos' })
  await nav.getByRole('list', { name: 'Idiomas' }).getByRole('link', { name: 'Espanhol' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Espanhol' })).toBeVisible()
  // Inglês › nível › tópico: abre a página do tópico, que fica marcada no menu
  await openMenu()
  await nav.getByRole('button', { name: 'Mostrar o que tem dentro de Inglês' }).click()
  await nav.getByRole('button', { name: /Mostrar o que tem dentro de A1/ }).click()
  await nav.getByRole('link', { name: 'Alfabeto', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Alfabeto' })).toBeVisible()
  await openMenu()
  await expect(nav.getByRole('link', { name: 'Alfabeto', exact: true })).toHaveAttribute('aria-current', 'page')
  // Menu geral volta ao menu de sempre, e dá para voltar ao de Estudos
  await nav.getByRole('button', { name: 'Menu geral' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Fechar menu' }).click()
  // o botão para voltar ao menu de Estudos fica no topo da página de Estudos
  await page.getByRole('main').getByRole('button', { name: 'Abrir o menu de Estudos' }).click()
  await expect(nav).toBeVisible()
})

test('Ligar ou cadastrar: filtrar por tipo e cadastrar um livro novo já ligado', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  await page.getByLabel('Mapa de estudos de Inglês').getByRole('button', { name: 'Alfabeto', exact: true }).click()
  await page.getByRole('button', { name: 'Ligar', exact: true }).click()
  const d = page.getByRole('dialog')
  await expect(d.getByRole('radiogroup', { name: 'Tipo' })).toBeVisible()
  await d.getByLabel('Buscar o que ligar').fill('Gramática viva (exemplo)')
  await d.getByRole('button', { name: 'Cadastrar novo' }).click()
  await d.getByRole('group', { name: 'Cadastrar como' }).getByRole('button', { name: 'Livro' }).click()
  // a paginazinha do livro novo abre para completar
  await expect(page.getByRole('dialog').getByText('Gramática viva (exemplo)').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Gramática viva \(exemplo\)/ }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Biblioteca de Estudos: cadastrar um livro na hora, ligar a um idioma e ver o cartão com status', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/idiomas')
  await expect(page.getByRole('button', { name: 'Abrir Inglês' })).toBeVisible()
  await page.goto('/pilares/estudos/biblioteca')
  await page.getByRole('button', { name: 'Ligar ou cadastrar' }).click()
  const d = page.getByRole('dialog', { name: 'Ligar aos estudos' })
  await d.getByLabel('Buscar o item').fill('Inglês sem medo (exemplo)')
  await d.getByRole('group', { name: 'Cadastrar novo' }).getByRole('button', { name: 'Livro' }).click()
  await d.getByLabel('Buscar o que vai estudar').fill('Inglês')
  await d.getByRole('list', { name: 'Resultados' }).getByRole('button').first().click()
  await d.getByRole('button', { name: 'Ligar' }).click()
  const card = page.getByRole('list', { name: 'Itens da Biblioteca de Estudos' }).getByRole('listitem').filter({ hasText: 'Inglês sem medo (exemplo)' })
  await expect(card).toContainText('Quero ler')
  expect(errors).toEqual([])
})

test('Fichário em pasta: divisórias, “Para revisar”, ficha aberta e atalho da área; Acompanhamento com horas e meta', async ({ page }) => {
  const errors = noErrors(page)
  for (const lang of ['Inglês', 'Espanhol']) {
    await page.goto('/pilares/estudos/idiomas')
    await page.getByRole('button', { name: `Abrir ${lang}` }).click()
    await page.getByLabel(`Mapa de estudos de ${lang}`).getByRole('button', { name: 'Alfabeto', exact: true }).click()
    await page.getByRole('group', { name: 'Caderno de Alfabeto' }).getByRole('textbox').first().fill(`Notas de ${lang} (exemplo)`)
    if (lang === 'Inglês') await page.getByLabel('Status de Alfabeto').first().selectOption('concluido')
    await page.waitForTimeout(1200)
  }
  // o atalho Fichário do idioma abre a página do Fichário já na divisória de Inglês
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  await page.getByRole('group', { name: 'Materiais e fichário' }).getByRole('link', { name: /Fichário/ }).click()
  await expect(page).toHaveURL(/\/pilares\/estudos\/fichario\?a=idiomas&g=/)
  const notes = page.getByLabel('Anotações')
  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await expect(notes.getByText('Notas de Inglês (exemplo)')).toBeVisible()
  await expect(notes.getByText('Notas de Espanhol (exemplo)')).toHaveCount(0)
  // é a página de Inglês: só o que foi escrito, Inglês marcado na coluna (que mostra todos os tópicos, até os vazios), e Voltar leva ao idioma
  await expect(page.getByRole('heading', { level: 1, name: 'Inglês' })).toBeVisible()
  await expect(page.getByText('1 página escrita')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Onde você está' }).getByRole('button', { name: 'Fichário' })).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'Divisórias do fichário' })
  if (await page.getByRole('button', { name: 'Divisórias', exact: true }).isVisible()) await page.getByRole('button', { name: 'Divisórias', exact: true }).click()
  await expect(tabs.getByRole('button', { name: /^Inglês( \d+)?$/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(tabs.getByRole('button', { name: 'Abrir A1 · Iniciante Absoluto' })).toBeVisible()
  await page.getByRole('button', { name: 'Voltar para Inglês' }).click()
  await expect(page.getByLabel('Mapa de estudos de Inglês')).toBeVisible()
  // o Fichário tem tudo; “Para revisar” filtra
  await page.goto('/pilares/estudos/fichario')
  await expect(notes.getByText('Notas de Espanhol (exemplo)')).toBeVisible()
  await page.getByRole('button', { name: 'Filtrar' }).click()
  await page.getByRole('checkbox', { name: 'Para revisar 1' }).click()
  await page.keyboard.press('Escape')
  await expect(notes.getByText('Notas de Espanhol (exemplo)')).toHaveCount(0)
  await notes.getByRole('button').first().click()
  const ficha = page.getByRole('article', { name: 'Ficha: Alfabeto' })
  await expect(ficha.getByRole('heading', { level: 1, name: 'Alfabeto' })).toBeVisible()
  await expect(ficha).toContainText('Notas de Inglês (exemplo)')
  // capa, página larga e uma propriedade nova com cápsulas, guardadas
  await ficha.getByRole('button', { name: 'Trocar capa' }).click()
  await page.getByRole('button', { name: 'Capa 3' }).click()
  await ficha.getByRole('button', { name: 'Página larga' }).click()
  await ficha.getByRole('button', { name: 'Nova propriedade' }).click()
  await page.getByRole('dialog', { name: 'Nova propriedade' }).getByRole('button', { name: 'Várias cápsulas' }).click()
  await ficha.getByRole('button', { name: /^Várias cápsulas: vazio/ }).click()
  for (const cap of ['Sons (exemplo)', 'Letras (exemplo)']) {
    await page.getByLabel('Procurar ou criar uma opção').fill(cap)
    await page.getByLabel('Procurar ou criar uma opção').press('Enter')
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(900)
  await page.reload()
  await expect(ficha.getByRole('button', { name: /^Várias cápsulas: Sons \(exemplo\); Letras \(exemplo\)/ })).toBeVisible()
  await expect(ficha.getByRole('button', { name: 'Página larga' })).toHaveAttribute('aria-pressed', 'true')
  await ficha.getByRole('button', { name: 'Marcar como revisada' }).click()
  await expect(ficha.getByRole('checkbox', { name: 'Revisado: Alfabeto' })).toBeChecked()
  await ficha.getByRole('button', { name: /Voltar às fichas/ }).click()
  await page.getByRole('button', { name: 'Filtrar' }).click()
  await expect(page.getByRole('checkbox', { name: 'Para revisar 0' })).toBeVisible()
  // o atalho Materiais abre a página de Materiais filtrada
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('group', { name: 'Materiais e fichário' }).getByRole('link', { name: /Materiais/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Materiais de Idiomas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Voltar para Idiomas' })).toBeVisible()
  // a Biblioteca também tem a página de cada parte
  await page.goto('/pilares/estudos/biblioteca?a=paises')
  // 22/12: três filtros (Categoria, Tópico, Subtópico) na mesma linha da busca
  const cat = page.getByRole('combobox', { name: 'Categoria' })
  await expect(cat.locator('option:checked')).toHaveText('Países')
  await expect(page.getByRole('combobox', { name: 'Tópico' })).toBeVisible()
  await cat.selectOption({ label: 'Todas' })
  await expect(page).toHaveURL(/\/pilares\/estudos\/biblioteca$/)
  await expect(page.getByRole('combobox', { name: 'Tópico' })).toHaveCount(0)

  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('tab', { name: 'Acompanhamento' }).click()
  const prog = page.getByRole('region', { name: 'Progresso de todos os idiomas' })
  await expect(prog).toContainText('Esta semana')
  await prog.getByRole('button', { name: 'Pôr uma meta de horas' }).click()
  await prog.getByLabel('Meta de horas por semana').fill('3')
  await prog.getByLabel('Meta de horas por semana').press('Enter')
  await expect(prog.getByRole('button', { name: 'Meta: 3 h por semana' })).toBeVisible()
  expect(errors).toEqual([])
})
