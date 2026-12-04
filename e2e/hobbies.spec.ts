import { expect, test, type Page } from '@playwright/test'

// PNG 1x1 (cor sólida), para testar o envio de fotos (no modo local vira um data URL)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

async function newHobby(page: Page, name: string, status = 'quero') {
  await page.goto('/hobbies')
  await page.getByRole('button', { name: 'Novo hobby' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do hobby').fill(name)
  await d.getByLabel('Categoria', { exact: true }).fill('Arte')
  await d.getByLabel('Subcategoria', { exact: true }).fill('aquarela')
  await d.getByLabel('Status').selectOption(status)
  await d.getByRole('textbox', { name: 'Materiais' }).fill('bloco A5')
  await page.keyboard.press('Enter')
  await d.getByRole('textbox', { name: 'Materiais' }).fill('aquarela 24 cores')
  await page.keyboard.press('Enter')
  await d.getByRole('button', { name: 'Criar hobby' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

test('Hobbies: criar, diário, fotos com legenda e capa, wishlist, links, Calendário e meta', async ({ page }) => {
  await newHobby(page, 'Desenho')
  await expect(page.getByLabel('Status')).toHaveValue('quero')
  // materiais em etiquetas, editáveis direto na página
  const mats = page.getByRole('region', { name: 'Materiais' })
  await expect(mats.getByText('aquarela 24 cores', { exact: true })).toBeVisible()
  await mats.getByRole('button', { name: 'Tirar bloco A5' }).click()
  await mats.getByRole('textbox', { name: 'Materiais' }).fill('pincel 6')
  await page.keyboard.press('Enter')
  await expect(mats.getByText('pincel 6', { exact: true })).toBeVisible()
  await expect(mats.getByText('bloco A5', { exact: true })).toHaveCount(0)

  // diário: anotar passa para Praticando
  await page.getByLabel('Minutos de prática').fill('90')
  await page.getByLabel('Nota da prática').fill('Primeira rosa')
  await page.getByRole('button', { name: 'Anotar' }).click()
  await expect(page.getByRole('list', { name: 'Dias de prática' }).getByText('“Primeira rosa”')).toBeVisible()
  await expect(page.getByLabel('Status')).toHaveValue('praticando')
  await expect(page.getByText(/última vez hoje · 1h30 este mês/)).toBeVisible()

  // fotos: envia, põe legenda e vira capa
  await page.getByLabel('Enviar fotos do hobby').setInputFiles({ name: 'rosa.png', mimeType: 'image/png', buffer: PNG })
  const pd = page.getByRole('dialog')
  await pd.getByLabel('Legenda').fill('primeira rosa')
  await pd.getByRole('button', { name: 'Usar como capa' }).click()
  await expect(page.getByRole('button', { name: /Foto 1 de .*: primeira rosa/ })).toHaveClass(/is-cover/)

  // wishlist e link para aprender
  await page.getByLabel('Item da wishlist do hobby').fill('pincel chato')
  await page.getByRole('region', { name: 'Wishlist do hobby' }).getByRole('button', { name: 'Adicionar' }).click()
  await page.getByLabel('Comprei pincel chato').check()
  await expect(page.getByLabel('Comprei pincel chato')).toBeChecked()
  await page.getByLabel('Link para aprender').fill('aula de aquarela')
  await page.getByRole('region', { name: 'Aprender' }).getByRole('button', { name: 'Adicionar' }).click()
  await expect(page.getByRole('alert')).toContainText('http')
  await page.getByLabel('Link para aprender').fill('https://example.com/aquarela')
  await page.getByLabel('Nome do link').fill('Curso de aquarela')
  await page.getByRole('region', { name: 'Aprender' }).getByRole('button', { name: 'Adicionar' }).click()
  await expect(page.getByRole('link', { name: 'Curso de aquarela' })).toBeVisible()

  // na rotina: toda semana no Calendário
  await page.getByRole('button', { name: 'Pôr no Calendário' }).click()
  const sd = page.getByRole('dialog')
  await sd.getByLabel('Início').fill('15:00')
  await sd.getByLabel(/Repetir toda semana/).check()
  await sd.getByRole('button', { name: 'Pôr no Calendário' }).click()
  await expect(page.getByRole('region', { name: 'Na rotina' }).getByText(/^tod[ao] .* · 15:00$/)).toBeVisible()

  // meta: dias praticando o hobby
  await page.goto('/metas-e-projetos')
  await page.getByRole('button', { name: 'Nova meta' }).first().click()
  const gd = page.getByRole('dialog')
  await gd.getByLabel('Meta', { exact: true }).fill('Desenhar 30 dias')
  await gd.getByRole('radio', { name: 'Conta sozinho' }).click()
  await gd.getByLabel('O que conta').selectOption('hobby')
  await gd.getByRole('combobox', { name: 'Hobby', exact: true }).selectOption({ label: 'Desenho' })
  await gd.getByLabel('Meta (número)').fill('30')
  await gd.getByLabel('Unidade').fill('dias')
  await gd.getByRole('button', { name: 'Criar meta' }).click()
  await expect(page.getByText('1 de 30 dias').first()).toBeVisible()

  // a página do hobby mostra a meta; a galeria mostra a foto
  await page.goto('/hobbies')
  await page.getByRole('button', { name: 'Abrir Desenho' }).click()
  await expect(page.getByText('Desenhar 30 dias', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '‹ Hobbies' }).click()
  await page.getByRole('tab', { name: 'Galeria de fotos' }).click()
  await expect(page.getByRole('list', { name: 'Galeria de fotos dos hobbies' }).getByRole('button', { name: /Desenho, .*: primeira rosa/ })).toBeVisible()
})

test('Hobbies: contadores, tabela e status', async ({ page }) => {
  await newHobby(page, 'Crochê')
  await newHobby(page, 'Jardinagem', 'praticando')
  await page.goto('/hobbies')
  const stats = page.getByRole('group', { name: 'Contadores' })
  await expect(stats.getByRole('button', { name: /Todos/ })).toContainText('2')
  await stats.getByRole('button', { name: /Praticando/ }).click()
  await expect(page.getByRole('article', { name: 'Jardinagem' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Crochê' })).toHaveCount(0)
  await stats.getByRole('button', { name: /Todos/ }).click()
  await page.getByRole('tab', { name: 'Tabela' }).click()
  await page.getByLabel('Status de Crochê').selectOption('pausado')
  await expect(stats.getByRole('button', { name: /Pausados/ })).toContainText('1')
})

test('Sorteio: em Hobbies já vem só com hobbies; Bora! passa para Praticando; na página principal, Geral com filtros', async ({ page }) => {
  await newHobby(page, 'Bordado')
  await page.goto('/hobbies')
  await page.getByRole('button', { name: 'Sortear' }).click()
  const d = page.getByRole('dialog')
  await expect(d.getByRole('button', { name: 'Hobby' })).toHaveAttribute('aria-pressed', 'true')
  await d.getByRole('button', { name: 'Sortear', exact: true }).click()
  await expect(d.getByRole('group', { name: 'A carta escolhida: Bordado' })).toBeVisible()
  await d.getByRole('button', { name: /Bora! \(marcar como Praticando\)/ }).click()
  await expect(d.getByText('Agora está em Praticando')).toBeVisible()
  // já está em Praticando: com "Só o que está em Quero" a rodada acaba
  await d.getByRole('button', { name: 'Sortear de novo' }).click()
  await expect(d.getByText(/Acabaram as cartas|Nenhuma carta/)).toBeVisible()
  await expect(d.getByRole('list', { name: 'Últimos sorteios' })).toContainText('Bordado ✓')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('article', { name: 'Bordado' })).toContainText('Praticando')

  // um filme curto e um longo; na página principal (Geral), "até 2h" só deixa o curto
  for (const [name, min] of [
    ['Filme Curto', '95'],
    ['Filme Longo', '170'],
  ]) {
    await page.goto('/assistir/filmes')
    await page.getByRole('button', { name: 'Novo filme' }).click()
    const fd = page.getByRole('dialog')
    await fd.getByLabel('Nome do filme').fill(name)
    await fd.getByLabel('Duração (minutos)').fill(min)
    await fd.getByRole('button', { name: 'Criar filme' }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'Sortear' }).click()
  const g = page.getByRole('dialog')
  await expect(g.getByRole('button', { name: 'Geral' })).toHaveAttribute('aria-pressed', 'true')
  await g.getByRole('button', { name: 'Filme' }).click()
  await g.getByLabel('Tempo do filme').selectOption('120')
  await expect(g.getByText('1 carta no baralho')).toBeVisible()
  await g.getByRole('button', { name: 'Sortear', exact: true }).click()
  await expect(g.getByRole('group', { name: 'A carta escolhida: Filme Curto' })).toBeVisible()
  await g.getByRole('button', { name: 'Abrir a página' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Filme Curto' })).toBeVisible()
})
