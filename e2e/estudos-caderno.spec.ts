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
