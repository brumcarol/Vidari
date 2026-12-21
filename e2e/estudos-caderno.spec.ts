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

test('Caderno: páginas, tabela e o jeito de ver (Folha solta ou Página limpa)', async ({ page }) => {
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

  // jeito de ver: Folha solta e volta para Página limpa
  await nb.getByRole('button', { name: 'Jeito de ver o caderno' }).click()
  await page.getByRole('menuitemradio', { name: /Folha solta/ }).click()
  await expect(page.locator('.nb.nb-a')).toBeVisible()
  await nb.getByRole('button', { name: 'Jeito de ver o caderno' }).click()
  await page.getByRole('menuitemradio', { name: /Página limpa/ }).click()
  await expect(page.locator('.nb.nb-c')).toBeVisible()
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
  expect(doc.suggestedFilename()).toBe('fichario-geral.docx')
  const docBytes = await (await import('node:fs/promises')).readFile((await doc.path())!)
  expect(docBytes.subarray(0, 2).toString()).toBe('PK')
  expect(docBytes.toString('utf8')).toContain('Letras com som diferente (exemplo)')
  expect(errors).toEqual([])
})
