import { expect, test, type Page } from '@playwright/test'

/** Melhorias de 29/12: Caderno da Conexão espiritual, ícone das tarefas da casa, criar lista escolhendo, Biblioteca de produtos e Montar prato. */
const now = '2026-12-01T12:00:00.000Z'
const uid = (n: number) => `00000000-0000-4000-8000-${String(77000 + n).padStart(12, '0')}`
const row = (n: number, p: object) => ({ id: uid(n), createdAt: now, updatedAt: now, deletedAt: null, position: n, ...p })
const seed = (page: Page, data: Record<string, unknown[]>) =>
  page.addInitScript((d) => {
    if (sessionStorage.getItem('semeado')) return
    sessionStorage.setItem('semeado', '1')
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))
  }, data)
const food = (n: number, name: string, p: object) => row(n, { name, kind: 'preparo', category: null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, ...p })
const rows = (page: Page, k: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(`vidari:dev:${key}`) ?? '[]'), k)

test('Caderno da Conexão espiritual: um dia em cada página, calendário por mês e ano, e busca por nome ou data', async ({ page }) => {
  await seed(page, {
    spiritual_connections: [
      row(1, { date: '2026-11-03', time: '07:30', type: 'Meditação', title: 'Meditação (teste)', notes: 'Silêncio', extraNotes: null }),
      row(2, { date: '2026-12-05', time: '21:00', type: 'Oração', title: 'Oração (teste)', notes: null, extraNotes: null }),
    ],
  })
  await page.goto('/pilares/espiritualidade/conexao-espiritual')
  await expect(page.getByRole('article', { name: 'Oração (teste)' })).toBeVisible()
  await page.getByRole('button', { name: 'Dia anterior' }).click()
  await expect(page.getByRole('article', { name: 'Meditação (teste)' })).toContainText('Silêncio')
  await expect(page.getByRole('button', { name: 'Dia anterior' })).toBeDisabled()
  await page.getByRole('tab', { name: 'Calendário' }).click()
  await expect(page.getByRole('region', { name: 'Calendário de Novembro de 2026' }).or(page.getByRole('region', { name: 'Calendário de novembro de 2026' }))).toBeVisible()
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await page.getByRole('region', { name: 'Calendário de Dezembro de 2026' }).or(page.getByRole('region', { name: 'Calendário de dezembro de 2026' })).getByRole('button', { name: /Oração \(teste\)/ }).click()
  await expect(page.getByRole('article', { name: 'Oração (teste)' })).toBeVisible()
  await page.getByLabel('Buscar ritual ou data').fill('03/11')
  await page.getByRole('region', { name: 'O que encontrei' }).getByRole('button', { name: /Meditação \(teste\)/ }).click()
  await expect(page.getByRole('article', { name: 'Meditação (teste)' })).toBeVisible()
})

test('Casa: escolher o ícone de uma tarefa nova, e ele fica guardado', async ({ page }) => {
  await seed(page, { house_tasks: [row(1, { title: 'Outra (teste)', frequency: 'semanal', weekdays: [], monthDays: [], steps: [], products: [] })] })
  await page.goto('/casa/catalogo')
  await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Tarefa').first().fill('Varrer (teste)')
  await d.getByRole('button', { name: 'Escolher ícone' }).click()
  await expect(d.getByRole('button', { name: 'Minhas imagens' })).toBeVisible()
  await d.getByRole('button', { name: 'Chama', exact: true }).click()
  await d.getByRole('button', { name: 'Criar tarefa' }).click()
  await expect(page.getByText('Varrer (teste)').first()).toBeVisible()
  const pref = (await rows(page, 'preferences')).find((p: { key: string }) => p.key === 'casa-icones')
  expect(Object.values(pref.data)).toEqual(['flame'])
})

test('Criar lista: itens de cada estoque, da Wishlist e de Compras gerais, categoria e estabelecimento que já existem', async ({ page }) => {
  await seed(page, {
    food_items: [food(1, 'Arroz (teste)', { kind: 'ingrediente', unit: 'kg', stock: 1, marketCat: 'graos' }), food(4, 'Sabão (teste)', { kind: 'produto', marketCat: 'limpeza' }), food(5, 'Incenso (teste)', { kind: 'produto', marketCat: 'b-incensos' })],
    beauty_products: [row(6, { name: 'Creme (teste)', status: 'em_uso', price: 30, favorite: false })],
    shop_items: [row(7, { kind: 'geral', name: 'Cabide (teste)', qty: 1, origin: 'avulso', originId: null, sources: [], status: 'desejado' })],
    wishlist_items: [row(2, { title: 'Panela (teste)', status: 'quero', price: 90, priority: null })],
    stock_moves: [row(3, { itemId: uid(1), day: '2026-12-01', delta: 1, reason: 'compra', price: 6, store: 'Mercado do bairro' })],
  })
  await page.goto('/pilares/financas/compras/mercado')
  await page.getByRole('button', { name: 'Escrever lista' }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('button', { name: 'Compra rápida' }).click()
  await d.getByRole('button', { name: 'Escolher do que já tenho' }).click()
  for (const [from, name] of [['Alimentação', 'Arroz'], ['Casa', 'Sabão'], ['Espiritualidade', 'Incenso'], ['Beleza', 'Creme'], ['Wishlist', 'Panela'], ['Compras gerais', 'Cabide']] as const) {
    await d.getByRole('group', { name: 'De onde' }).getByRole('button', { name: new RegExp(`^${from}`) }).click()
    await d.getByRole('list', { name: `Itens de ${from}` }).getByRole('button', { name: new RegExp(name) }).click()
  }
  await expect(d.getByRole('list', { name: 'Itens da lista nova' }).getByRole('listitem')).toHaveCount(6)
  await d.getByLabel('Estabelecimento').selectOption('Mercado do bairro')
  await d.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Casa')
  await d.getByRole('button', { name: 'Criar lista' }).click()
  await expect(d).toHaveCount(0)
  const [list] = await rows(page, 'shop_lists')
  expect(list).toMatchObject({ store: 'Mercado do bairro', category: 'Casa' })
  const items = await rows(page, 'shop_items')
  expect(items).toHaveLength(6)
  expect(items.every((i: { listId: string }) => i.listId === list.id)).toBe(true)
  expect(items.find((i: { name: string }) => i.name === 'Creme (teste)')).toMatchObject({ kind: 'geral', origin: 'beleza', originId: uid(6) })
  expect(items.find((i: { name: string }) => i.name === 'Panela (teste)')).toMatchObject({ origin: 'wishlist', originId: uid(2), priceEst: 90 })
})

test('Biblioteca: produto com porções e valor calculado; Montar prato junta Biblioteca e Receitas', async ({ page }) => {
  await seed(page, {
    food_items: [
      food(1, 'Frango (teste)', { category: 'proteinas', unit: 'kg' }),
      food(2, 'Arroz (teste)', { category: 'acompanhamentos' }),
      food(3, 'Legumes assados (teste)', { category: 'receitas:legume', steps: ['Assar'] }),
      food(4, 'Lasanha (teste)', { category: 'receitas:principal', steps: ['Montar'] }),
    ],
    stock_moves: [row(5, { itemId: uid(1), day: '2026-12-01', delta: 2, reason: 'compra', price: 48, store: null })],
  })
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(1)}`)
  await page.getByRole('button', { name: 'Editar Frango (teste)' }).click()
  const f = page.getByRole('dialog', { name: 'Editar Frango (teste)' })
  await expect(f.getByLabel('Descrição')).toHaveCount(0)
  await f.getByLabel(/^Porções por/).fill('8')
  await expect(f.getByText('R$ 3,00')).toBeVisible()
  await f.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('rende 1 kg')).toBeVisible()
  expect((await rows(page, 'food_items')).find((i: { id: string }) => i.id === uid(1))).toMatchObject({ kind: 'ingrediente', category: 'proteinas', yieldText: '8 porções por kg' })
  // o mesmo Montar prato abre em Receitas
  await page.goto('/corpo/alimentacao/receitas')
  await page.getByRole('button', { name: 'Montar prato' }).click()
  const m = page.getByRole('dialog', { name: 'Montar prato' })
  await m.getByRole('region', { name: 'Proteína' }).getByRole('button', { name: /Frango/ }).click()
  await m.getByRole('region', { name: 'Acompanhamento' }).getByRole('button', { name: /Arroz/ }).click()
  await m.getByRole('region', { name: 'Legumes e vegetais' }).getByRole('button', { name: /Legumes assados/ }).click()
  await m.getByRole('button', { name: 'Salvar montagem' }).click()
  await expect(m).toHaveCount(0)
  expect((await rows(page, 'food_items')).find((i: { kind: string }) => i.kind === 'montagem').parts.map((p: { id: string }) => p.id)).toEqual([uid(1), uid(2), uid(3)])
  // prato inteiro: uma receita pronta basta
  await page.getByRole('button', { name: 'Montar prato' }).click()
  await m.getByRole('button', { name: 'Prato inteiro' }).click()
  await m.getByRole('button', { name: /Lasanha/ }).click()
  await expect(m.getByRole('button', { name: 'Salvar montagem' })).toBeEnabled()
})

test('Página do produto: os preparos com ele e as receitas completas que saem de cada um', async ({ page }) => {
  await seed(page, {
    food_items: [
      food(1, 'Frango (teste)', { category: 'proteinas', unit: 'kg' }),
      food(2, 'Frango em cubinhos (teste)', { category: 'receitas:proteina', ingredients: [{ id: uid(1), qty: 0.5, unit: 'kg' }] }),
      food(3, 'Estrogonofe (teste)', { category: 'receitas:principal', ingredients: [{ id: uid(2), qty: 2, unit: 'porções' }] }),
    ],
  })
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(1)}`)
  const s = page.getByRole('region', { name: 'Receitas com Frango (teste)' })
  await expect(s.getByRole('list', { name: 'Receitas dele' })).toContainText('Estrogonofe (teste)')
  await s.getByRole('button', { name: /Frango em cubinhos \(teste\)/ }).first().click()
  const c = page.getByRole('region', { name: 'Receitas com Frango em cubinhos (teste)' })
  await c.getByRole('button', { name: /Estrogonofe/ }).click()
  await expect(page.getByRole('article', { name: 'Estrogonofe (teste)' })).toBeVisible()
})

test('Jeito de preparar: cria pela página do produto, pela receita e pelo Montar prato', async ({ page }) => {
  await seed(page, { food_items: [food(1, 'Frango (teste)', { category: 'proteinas', unit: 'kg' })] })
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(1)}`)
  const s = page.getByRole('region', { name: 'Receitas com Frango (teste)' })
  const d = page.getByRole('dialog', { name: 'Nova receita' })
  await s.getByRole('button', { name: 'Receita com ele' }).click()
  await d.getByLabel('Nome', { exact: true }).fill('Em cubos (teste)')
  await expect(d.getByRole('button', { name: 'Tipo: Proteína. Trocar' })).toBeVisible()
  await expect(d.getByLabel('Feita com')).toHaveValue(uid(1))
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(s.getByRole('list', { name: 'Receitas dele' })).toContainText('Em cubos (teste)')
  // pela receita: marcar o produto muda o tipo e põe nos ingredientes
  await page.goto('/corpo/alimentacao/receitas')
  await page.getByRole('button', { name: 'Receita', exact: true }).first().click()
  await d.getByRole('button', { name: 'Proteína', exact: true }).click()
  await d.getByLabel('Nome', { exact: true }).fill('Desfiado (teste)')
  await d.getByLabel('Feita com').selectOption(uid(1))
  await expect(d.getByLabel('Quantidade de Frango (teste)')).toBeVisible()
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(d).toHaveCount(0)
  // no Montar prato: os dois aparecem, e um novo já fica escolhido
  await page.getByRole('button', { name: 'Montar prato' }).first().click()
  const m = page.getByRole('dialog', { name: 'Montar prato' })
  await m.getByRole('region', { name: 'Proteína' }).getByRole('button', { name: /Frango/ }).click()
  const ways = m.getByRole('group', { name: 'Como preparar Frango (teste)' })
  for (const n of ['Em cubos (teste)', 'Desfiado (teste)']) await expect(ways).toContainText(n)
  await ways.getByRole('button', { name: 'Nova receita' }).click()
  await d.getByLabel('Nome', { exact: true }).fill('Grelhado (teste)')
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(ways.getByRole('button', { name: /Grelhado \(teste\)/ })).toHaveAttribute('aria-pressed', 'true')
})

test('Caderno: escolher o dia no calendário, também um sem registro', async ({ page }) => {
  await seed(page, { spiritual_connections: [row(1, { date: '2026-11-03', time: '07:30', type: 'Meditação', title: 'Meditação (teste)', notes: null, extraNotes: null })] })
  await page.goto('/pilares/espiritualidade/conexao-espiritual')
  await page.getByRole('button', { name: /^Escolher o dia/ }).click()
  await page.getByRole('button', { name: '4 de novembro de 2026', exact: true }).click()
  await expect(page.getByText('Nada registrado neste dia.')).toBeVisible()
  await expect(page).toHaveURL(/d=2026-11-04/)
})

test('Produto novo com o preço dela, e Montar prato com o jeito de preparar ou a receita completa', async ({ page }) => {
  await seed(page, {
    food_items: [
      food(1, 'Frango (teste)', { category: 'proteinas', unit: 'kg', yieldText: '8 porções por kg' }),
      food(2, 'Frango em cubinhos (teste)', { category: 'receitas:proteina', ingredients: [{ id: uid(1), qty: 0.5, unit: 'kg' }] }),
      food(3, 'Estrogonofe (teste)', { category: 'receitas:principal', ingredients: [{ id: uid(2), qty: 2, unit: 'porções' }] }),
    ],
  })
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(1)}`)
  await page.getByRole('button', { name: 'Editar Frango (teste)' }).click()
  const f = page.getByRole('dialog', { name: 'Editar Frango (teste)' })
  await f.getByLabel('Quanto custa (1 kg)').fill('24')
  await expect(f.getByText('R$ 3,00')).toBeVisible()
  await f.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('por kg, o que você pôs')).toBeVisible()
  await page.goto('/corpo/alimentacao/receitas')
  await page.getByRole('button', { name: 'Montar prato' }).click()
  const m = page.getByRole('dialog', { name: 'Montar prato' })
  const prot = m.getByRole('region', { name: 'Proteína' })
  await prot.getByRole('button', { name: /^Frango \(teste\)/ }).click()
  const ways = m.getByRole('group', { name: 'Como preparar Frango (teste)' })
  await ways.getByRole('button', { name: /cubinhos/ }).click()
  await expect(ways.getByRole('button', { name: /cubinhos/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(ways.getByRole('button', { name: /Simples/ })).toHaveAttribute('aria-pressed', 'false')
  await ways.getByRole('button', { name: /Estrogonofe/ }).click()
  await expect(m.getByRole('button', { name: 'Prato inteiro' })).toHaveAttribute('aria-pressed', 'true')
  await m.getByRole('button', { name: 'Salvar montagem' }).click()
  await expect(m).toHaveCount(0)
  expect((await rows(page, 'food_items')).find((i: { kind: string }) => i.kind === 'montagem').parts.map((p: { id: string }) => p.id)).toEqual([uid(3)])
})

test('Altar: o botão Caderno abre a Conexão espiritual já no caderno', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /altar/i }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Caderno' }).click()
  await expect(page).toHaveURL(/conexao-espiritual#caderno/)
  await expect(page.getByRole('heading', { name: 'Caderno' })).toBeInViewport()
})
