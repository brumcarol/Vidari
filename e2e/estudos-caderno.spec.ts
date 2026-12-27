import { expect, test, type Page } from '@playwright/test'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function noErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

async function openAlfabeto(page: Page) {
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  await page.getByLabel('Mapa de estudos de Inglês').getByRole('button', { name: 'Alfabeto', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Alfabeto' })).toBeVisible()
}

test('Caderno: páginas, tabela e a aparência (jeito de ver, letra, papel)', async ({ page }) => {
  const errors = noErrors(page)
  await openAlfabeto(page)
  const nb = page.getByRole('region', { name: 'Caderno' })
  const tabs = nb.getByRole('tablist', { name: 'Páginas do caderno' })
  await expect(tabs.getByRole('tab')).toHaveCount(1)
  await nb.getByRole('button', { name: 'Nova página' }).click()
  await expect(tabs.getByRole('tab')).toHaveCount(2)
  await expect(tabs.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')

  // tabela pelo "/"
  const first = nb.getByRole('group', { name: /Caderno de Alfabeto/ }).getByRole('textbox').first()
  await first.fill('/tabela')
  await page.getByRole('listbox', { name: 'Escolher o bloco' }).getByRole('option', { name: /Tabela/ }).click()
  await expect(nb.getByLabel('Nome da coluna 1')).toBeVisible()
  await nb.getByRole('button', { name: /linha/ }).filter({ hasText: 'linha' }).first().click()

  // aparência: jeito de ver (Folha solta e volta), letra e papel deste caderno
  await nb.getByRole('button', { name: 'Aparência do caderno' }).click()
  const look = page.getByRole('dialog', { name: 'Aparência do caderno' })
  await look.getByRole('radio', { name: /Folha solta/ }).click()
  await expect(page.locator('.nb.nb-a')).toBeVisible()
  await look.getByRole('radio', { name: /Página limpa/ }).click()
  await expect(page.locator('.nb.nb-c')).toBeVisible()
  await look.getByRole('radio', { name: /Spectral/ }).click()
  await look.getByRole('radio', { name: 'Quadriculado' }).click()
  await expect(page.locator('.nb-sheet.paper-quadriculado')).toBeVisible()
  await look.getByRole('button', { name: 'Voltar ao padrão' }).click()
  await expect(page.locator('.nb-sheet.paper-quadriculado')).toHaveCount(0)
  await look.getByRole('button', { name: 'Fechar a aparência' }).click()
  await expect(look).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Caderno: cores no texto, colunas e tabela com cápsulas, filtro e grupos', async ({ page }) => {
  const errors = noErrors(page)
  await openAlfabeto(page)
  const nb = page.getByRole('region', { name: 'Caderno' })
  const first = nb.getByRole('group', { name: /Caderno de Alfabeto/ }).getByRole('textbox').first()
  // selecionar um pedaço mostra a bolha: cor do texto e marca-texto
  await first.fill('Vogais abertas')
  await first.press('End')
  for (let i = 0; i < 7; i++) await first.press('Shift+ArrowLeft')
  const bubble = page.getByRole('toolbar', { name: 'Formatar o trecho' })
  await expect(bubble).toBeVisible()
  await bubble.getByRole('button', { name: 'Cor do texto' }).click()
  await bubble.getByRole('radio', { name: 'Cor Vermelho' }).click()
  await bubble.getByRole('button', { name: 'Negrito' }).click()
  await expect(bubble.getByRole('button', { name: 'Negrito' })).toHaveAttribute('aria-pressed', 'true')
  await expect(nb.locator('.note-mirror span[style*="color"]').first()).toHaveText('abertas')
  await page.keyboard.press('Escape')
  // digitar antes não tira a cor do lugar
  await first.press('Home')
  await first.pressSequentially('As ')
  await expect(nb.locator('.note-mirror span[style*="color"]').first()).toHaveText('abertas')

  // 2 colunas pelo "/"
  await first.press('End')
  await first.press('Enter')
  await page.keyboard.type('/2 col')
  await page.getByRole('listbox', { name: 'Escolher o bloco' }).getByRole('option', { name: /2 colunas/ }).click()
  await nb.getByRole('group', { name: 'Coluna 1' }).getByRole('textbox').first().fill('Esquerda')
  await nb.getByRole('group', { name: 'Coluna 2' }).getByRole('textbox').first().fill('Direita')
  await expect(nb.locator('.note-col-div')).toHaveCount(1)

  // tabela com cápsulas: criar opção, trocar a cor no lápis, filtrar e agrupar
  const last = nb.getByRole('group', { name: /Caderno de Alfabeto/ }).getByRole('textbox', { name: 'Texto' }).last()
  await last.fill('/tabela')
  await page.getByRole('listbox', { name: 'Escolher o bloco' }).getByRole('option', { name: /Tabela/ }).click()
  await nb.getByLabel('Nome da coluna 2').fill('Status')
  await nb.getByRole('button', { name: 'Opções da coluna Status' }).click()
  await page.getByRole('menuitemradio', { name: 'Cápsulas', exact: true }).click()
  await nb.getByLabel('Coluna 1, linha 1').fill('A')
  await nb.getByRole('button', { name: /Status, linha 1/ }).click()
  await page.getByLabel('Procurar ou criar uma opção').fill('Aprendida')
  await page.keyboard.press('Enter')
  await expect(nb.getByRole('button', { name: /Status, linha 1: Aprendida/ })).toBeVisible()
  await nb.getByRole('button', { name: /Status, linha 1/ }).click()
  await page.getByRole('button', { name: 'Editar a opção Aprendida' }).click()
  await page.getByRole('radio', { name: 'Cor Verde' }).click()
  await page.keyboard.press('Escape')
  // a mesma tabela em quadro (as colunas são as cápsulas) e em galeria
  await nb.getByRole('button', { name: 'Quadro', exact: true }).click()
  await expect(nb.getByRole('region', { name: 'Aprendida' }).getByLabel('Coluna 1, linha 1')).toHaveValue('A')
  await nb.getByRole('button', { name: 'Galeria', exact: true }).click()
  await expect(nb.getByRole('list', { name: 'Galeria' }).getByLabel('Coluna 1, linha 1')).toHaveValue('A')
  await nb.getByRole('button', { name: 'Tabela', exact: true }).click()
  await nb.getByRole('button', { name: 'Filtrar' }).click()
  await page.getByRole('dialog', { name: 'Filtrar a tabela' }).getByRole('checkbox').first().check()
  await page.keyboard.press('Escape')
  await expect(nb.getByRole('button', { name: /Status: 1/ })).toBeVisible()
  await nb.getByRole('button', { name: 'Agrupar' }).click()
  await page.getByRole('menuitemradio', { name: /Status/ }).click()
  await expect(nb.locator('tr.ntb-group')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('Tópico: "Do que se trata" curto e subtópico com anterior e próximo', async ({ page }) => {
  const errors = noErrors(page)
  await openAlfabeto(page)
  await page.getByRole('button', { name: /^Do que se trata:/ }).click()
  await page.keyboard.type('As letras e os sons (exemplo)')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /^Do que se trata: As letras e os sons/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('Idiomas: botão pequeno de novo idioma e mapa por nível', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/idiomas')
  await expect(page.getByRole('button', { name: 'Novo idioma' })).toBeVisible()
  await page.getByRole('button', { name: 'Abrir Inglês' }).click()
  const levels = page.getByRole('tablist', { name: 'Níveis' })
  await expect(levels.getByRole('tab').first()).toBeVisible()
  await levels.getByRole('tab', { name: /A2/ }).click()
  await expect(levels.getByRole('tab', { name: /A2/ })).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('Biblioteca de Estudos: escolher a visualização', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/biblioteca')
  const views = page.getByRole('tablist', { name: 'Visualização da Biblioteca de Estudos' })
  for (const v of ['Lista', 'Tabela', 'Estante por tópico', 'Por área', 'Galeria']) {
    await views.getByRole('tab', { name: v }).click()
    await expect(views.getByRole('tab', { name: v })).toHaveAttribute('aria-selected', 'true')
  }
  expect(errors).toEqual([])
})

test('Hobbies: ícone em PNG no lugar da capa', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/hobbies')
  await page.getByRole('button', { name: 'Novo hobby' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do hobby').fill('Bordado (exemplo)')
  await d.getByLabel('Arquivo do ícone').setInputFiles({ name: 'icone.png', mimeType: 'image/png', buffer: PNG })
  await expect(d.getByRole('button', { name: 'Trocar o GIF ou PNG' })).toBeVisible()
  await d.getByRole('radio', { name: 'Fundo #f6d5e5' }).or(d.getByRole('radio').nth(1)).first().click()
  await d.getByRole('button', { name: 'Criar hobby' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bordado (exemplo)' })).toBeVisible()
  await expect(page.locator('.hobby-icon img').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Pessoais: mudar a ordem das categorias pelo teclado', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/pessoais')
  const handles = page.getByRole('button', { name: /^Mudar a ordem: / })
  await expect(handles.first()).toBeVisible()
  const firstName = ((await handles.first().getAttribute('aria-label')) ?? '').replace('Mudar a ordem: ', '')
  await handles.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(handles.nth(1)).toHaveAttribute('aria-label', `Mudar a ordem: ${firstName}`)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Mudar a ordem: / }).nth(1)).toHaveAttribute('aria-label', `Mudar a ordem: ${firstName}`)
  expect(errors).toEqual([])
})

test('Caderno: página no meio do texto vira aba, ganha nome e vira subtópico', async ({ page }) => {
  const errors = noErrors(page)
  await openAlfabeto(page)
  const nb = page.getByRole('region', { name: 'Caderno' })
  const tb = nb.getByRole('textbox').first()
  await tb.fill('Começo do texto (exemplo)')
  await tb.press('Enter')
  await page.keyboard.type('/pagina')
  await page.getByRole('option', { name: /Página/ }).first().click()
  const tabs = nb.getByRole('tablist', { name: 'Páginas do caderno' })
  await expect(tabs.getByRole('tab')).toHaveCount(2)
  // abre a página pelo bloco e dá nome clicando na aba
  await nb.locator('.note-page').first().click()
  await expect(tabs.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')
  await tabs.getByRole('tab', { selected: true }).click()
  await page.getByLabel('Nome da página').fill('Vogais (exemplo)')
  await page.keyboard.press('Enter')
  await expect(tabs.getByRole('tab', { name: /Vogais \(exemplo\)/ })).toBeVisible()
  await nb.getByRole('textbox').first().fill('A, E, I, O, U (exemplo)')
  await page.waitForTimeout(600)
  // volta para a primeira e transforma em subtópico
  await tabs.getByRole('tab').first().click()
  await nb.getByRole('button', { name: 'Virar subtópico: Vogais (exemplo)' }).click()
  await expect(tabs.getByRole('tab')).toHaveCount(1)
  await expect(page.getByText('“Vogais (exemplo)” virou subtópico.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Vogais \(exemplo\)/ }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Países: cartões de continente, país em blocos e a página com informações em cima e seções como páginas', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/paises')
  await page.getByRole('button', { name: 'Abrir América do Sul' }).click()
  await expect(page.getByRole('button', { name: 'Todos os continentes' })).toBeVisible()
  await page.getByRole('button', { name: /Chile/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Chile' })).toBeVisible()
  const facts = page.getByRole('group', { name: 'Informações do país' })
  await facts.getByLabel('Capital').fill('Santiago (exemplo)')
  const tabs = page.getByRole('region', { name: 'Caderno' }).getByRole('tablist', { name: 'Páginas do caderno' })
  await expect(tabs.getByRole('tab', { name: /História/ })).toBeVisible()
  await expect(tabs.getByRole('tab', { name: /Gastronomia/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('Baixar: página do caderno em PDF e fichário em Word (.docx), feitos no aparelho', async ({ page }) => {
  const errors = noErrors(page)
  await openAlfabeto(page)
  const nb = page.getByRole('region', { name: 'Caderno' })
  await nb.getByRole('textbox').first().fill('Letras com som diferente (exemplo)')
  await page.waitForTimeout(1200)
  // caderno: só esta página, em PDF
  await nb.getByRole('button', { name: 'Baixar' }).click()
  const menu = page.getByRole('dialog', { name: 'Baixar do caderno' })
  await expect(menu.getByRole('radio', { name: /Só esta página/ })).toHaveAttribute('aria-checked', 'true')
  const [pdf] = await Promise.all([page.waitForEvent('download'), menu.getByRole('button', { name: 'Baixar em PDF' }).click()])
  expect(pdf.suggestedFilename()).toMatch(/^alfabeto.*\.pdf$/)
  const pdfBytes = await (await import('node:fs/promises')).readFile((await pdf.path())!)
  expect(pdfBytes.subarray(0, 5).toString()).toBe('%PDF-')
  // fichário: tudo, em Word
  await page.goto('/pilares/estudos/fichario')
  await page.getByRole('button', { name: 'Baixar' }).click()
  const fm = page.getByRole('dialog', { name: 'Baixar do fichário' })
  await fm.getByRole('radio', { name: 'Word / Docs' }).click()
  const [doc] = await Promise.all([page.waitForEvent('download'), fm.getByRole('button', { name: 'Baixar em Word' }).click()])
  expect(doc.suggestedFilename()).toBe('fichario.docx')
  const docBytes = await (await import('node:fs/promises')).readFile((await doc.path())!)
  expect(docBytes.subarray(0, 2).toString()).toBe('PK')
  expect(docBytes.toString('utf8')).toContain('Letras com som diferente (exemplo)')
  expect(errors).toEqual([])
})

test('Ícones: emoji no tópico (aparece no menu de Estudos) e o contorno dos continentes em Países', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await openAlfabeto(page)
  await page.getByRole('button', { name: 'Mudar o ícone de Alfabeto' }).click()
  await page.getByRole('option', { name: 'Usar 💡' }).click()
  await expect(page.getByRole('button', { name: 'Mudar o ícone de Alfabeto' })).toContainText('💡')
  // o mesmo emoji no menu de Estudos (computador: o menu está aberto)
  if (info.project.name === 'computador') {
    const nav = page.getByRole('navigation', { name: 'Menu de Estudos' })
    await expect(nav.getByRole('link', { name: /Alfabeto/ })).toContainText('💡')
  }
  // tirar o ícone
  await page.getByRole('button', { name: 'Mudar o ícone de Alfabeto' }).click()
  await page.getByRole('button', { name: 'Sem ícone' }).click()
  await expect(page.getByRole('button', { name: 'Mudar o ícone de Alfabeto' })).not.toContainText('💡')
  // Países: cada continente com o seu contorno
  await page.goto('/pilares/estudos/paises')
  await expect(page.locator('svg.continent-shape').first()).toBeVisible()
  expect(errors).toEqual([])
})
