import { expect, test, type Page } from '@playwright/test'

/** Pedidos de Estudos de 22/12, no modo local: a mesma barra (Buscar + Status), a página do continente, materiais por tipo e a galeria de ícones. */

function noErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

// um GIF de 1 pixel, para enviar como ícone
const GIF = Buffer.from('R0lGODlhAQABAIAAAP8AAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64')

test('barra igual: Buscar e Status antes dos atalhos em Idiomas, Pessoais, Curiosidades e Países; a busca acha os tópicos', async ({ page }) => {
  const errors = noErrors(page)
  for (const path of ['/pilares/estudos/idiomas', '/pilares/estudos/pessoais', '/pilares/estudos/curiosidades', '/pilares/estudos/paises']) {
    await page.goto(path)
    await expect(page.getByRole('searchbox').first()).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toBeVisible()
  }
  await page.goto('/pilares/estudos/pessoais')
  await expect(page.getByRole('heading', { level: 1, name: 'Estudos Pessoais' })).toBeVisible()
  await page.getByRole('searchbox').first().fill('eclipses')
  const found = page.getByRole('list', { name: 'Tópicos encontrados em Estudos Pessoais' })
  await expect(found).toContainText('A Lua: fases, movimentos e eclipses')
  await expect(page.getByText('1 tópico encontrado')).toBeVisible()
  // limpando, voltam os cartões das categorias
  await page.getByRole('searchbox').first().fill('')
  await expect(found).toHaveCount(0)
  // o Status sozinho também filtra: ninguém começou nada ainda
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('concluido')
  await expect(page.getByText('Nenhum tópico encontrado.')).toBeVisible()
  expect(errors).toEqual([])
})

test('página do continente: só a setinha para voltar, os países em cima e o caderno do continente embaixo (sem contar como país)', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/paises')
  await page.getByRole('button', { name: 'Abrir América do Norte' }).click()
  await expect(page.getByRole('heading', { name: 'América do Norte', level: 2, exact: true })).toBeVisible()
  await expect(page.getByText('3 países · 0 iniciados')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Países de América do Norte' }).getByRole('listitem')).toHaveCount(3)
  const study = page.getByRole('region', { name: 'Sobre América do Norte' })
  await study.getByRole('button', { name: /Começar o caderno de América do Norte/ }).click()
  await expect(study.getByRole('region', { name: 'Materiais' })).toBeVisible()
  await expect(study.getByRole('combobox').first()).toBeVisible()
  // continua com 3 países
  await expect(page.getByText('3 países · 0 iniciados')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Países de América do Norte' }).getByRole('listitem')).toHaveCount(3)
  // a setinha volta para todos os continentes
  await page.getByRole('button', { name: 'Todos os continentes' }).click()
  await expect(page.getByRole('button', { name: 'Abrir Europa' })).toBeVisible()
  expect(errors).toEqual([])
})

test('materiais por tipo: E-book novo e a página Materiais separada em grupos com filtro', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/paises')
  await page.getByRole('button', { name: 'Abrir América do Norte' }).click()
  await page.getByRole('list', { name: 'Países de América do Norte' }).getByRole('button', { name: /Canadá/ }).click()
  await page.getByRole('region', { name: 'Materiais' }).getByRole('button', { name: 'Novo material' }).click()
  const d = page.getByRole('dialog', { name: 'Novo material' })
  await d.getByLabel('Tipo').selectOption('ebook')
  await d.getByLabel('Nome').fill('Livro do Canadá (teste)')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('region', { name: 'Materiais' })).toContainText('E-book')
  await page.goto('/pilares/estudos/materiais')
  const types = page.getByRole('group', { name: 'Tipo de material' })
  await expect(types.getByRole('button', { name: /^E-book 1/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'E-book (1)' })).toContainText('Livro do Canadá (teste)')
  await types.getByRole('button', { name: /^Link de vídeo/ }).click()
  await expect(page.getByRole('region', { name: 'E-book (1)' })).toHaveCount(0)
  await expect(page.getByText('Nenhum material do tipo “Link de vídeo”.')).toBeVisible()
  expect(errors).toEqual([])
})

test('galeria de ícones: o tópico ganha uma imagem enviada e ela fica guardada para outro tópico', async ({ page }) => {
  const errors = noErrors(page)
  await page.goto('/pilares/estudos/pessoais')
  await page.getByRole('searchbox').first().fill('eclipses')
  await page.getByRole('button', { name: 'Escolher o ícone de A Lua: fases, movimentos e eclipses' }).click()
  await page.getByRole('button', { name: 'Minhas imagens' }).click()
  await page.locator('input[type=file][aria-label="Escolher a imagem do ícone"]').setInputFiles({ name: 'lua.gif', mimeType: 'image/gif', buffer: GIF })
  await expect(page.getByRole('button', { name: 'Trocar o ícone de A Lua: fases, movimentos e eclipses' }).locator('img')).toBeVisible()
  // a mesma imagem aparece na galeria para outro tópico
  await page.getByRole('searchbox').first().fill('O Sol')
  await page.getByRole('button', { name: 'Escolher o ícone de O Sol' }).click()
  await page.getByRole('button', { name: 'Minhas imagens' }).click()
  await page.getByRole('button', { name: 'Usar a imagem 1 da galeria' }).click()
  await expect(page.getByRole('button', { name: 'Trocar o ícone de O Sol' }).locator('img')).toBeVisible()
  expect(errors).toEqual([])
})
