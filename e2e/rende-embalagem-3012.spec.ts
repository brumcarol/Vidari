import { expect, test, type Page } from '@playwright/test'

/** 30/12: o app aprende quanto cada produto rende, e a compra em saco ou pacote fechado. */
const now = '2026-12-01T12:00:00.000Z'
const uid = (n: number) => `00000000-0000-4000-8000-${String(79000 + n).padStart(12, '0')}`
const row = (n: number, p: object) => ({ id: uid(n), createdAt: now, updatedAt: now, deletedAt: null, position: n, ...p })
const seed = (page: Page, data: Record<string, unknown[]>) =>
  page.addInitScript((d) => {
    if (sessionStorage.getItem('semeado')) return
    sessionStorage.setItem('semeado', '1')
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))
  }, data)
const food = (n: number, name: string, p: object) => row(n, { name, kind: 'preparo', category: null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, ...p })
const rows = (page: Page, k: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(`vidari:dev:${key}`) ?? '[]'), k)


test('Cadastrar um saco de 5 kg: a compra entra em kg, o preço sai por kg e a lista pede sacos', async ({ page }) => {
  await seed(page, { food_items: [food(1, 'Arroz (teste)', { kind: 'ingrediente', unit: 'pacote', stock: 2, stockMin: 1, stockIdeal: 3 })], stock_moves: [row(2, { itemId: uid(1), day: '2026-12-01', delta: 2, reason: 'compra', price: 50 })] })
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(1)}`)
  await page.getByRole('button', { name: /^Editar/ }).first().click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Quanto vem em 1 pacote').fill('5')
  await expect(d).toContainText('R$ 5,00')
  await expect(d).toContainText('1 pacote de 5 kg')
  await expect(d.getByLabel('Porções por kg')).toHaveValue('')
  await d.getByRole('button', { name: 'Salvar' }).click()
  // o que já tinha foi junto: 2 pacotes viraram 10 kg, com o mínimo e a compra
  const [it] = await rows(page, 'food_items')
  expect(it).toMatchObject({ unit: 'kg', stock: 10, stockMin: 5, stockIdeal: 15, yieldText: 'pacote de 5 kg' })
  expect((await rows(page, 'stock_moves'))[0].delta).toBe(10)
  await page.getByRole('button', { name: 'Registrar compra' }).click()
  const c = page.getByRole('dialog')
  await expect(c.getByLabel('Unidade')).toHaveValue('pacote')
  await c.getByLabel('Quantidade').fill('1')
  await c.getByLabel('Valor pago (R$)').fill('40')
  await c.getByRole('button', { name: 'Registrar compra' }).click()
  await expect(page.getByRole('region', { name: 'Estoque' })).toContainText('15 kg')
  // usou 12 kg: faltam 12 para o ideal, e a lista pede 3 pacotes
  await page.getByRole('button', { name: 'Usei', exact: true }).click()
  await page.getByLabel('Quanto usou de Arroz (teste)').fill('12')
  await page.getByRole('button', { name: 'Dar baixa', exact: true }).click()
  await page.getByRole('button', { name: /^Repor 12 kg no Mercado/ }).click()
  expect((await rows(page, 'shop_items'))[0]).toMatchObject({ qty: 3, unit: 'pacote' })
})

test('O app aprende quantas porções rende pelo que ela usou, e o número escrito por ela vale mais', async ({ page }) => {
  await seed(page, {
    food_items: [
      food(1, 'Frango (teste)', { kind: 'ingrediente', unit: 'kg', stock: 3 }),
      food(2, 'Feijão (teste)', { kind: 'ingrediente', unit: 'kg', stock: 2, yieldText: '12 porções por kg' }),
      food(3, 'Frango com feijão (teste)', { category: 'receitas:principal', servings: 4, ingredients: [{ id: uid(1), qty: 500, unit: 'g' }, { id: uid(2), qty: 1, unit: 'xícara' }] }),
    ],
  })
  await page.goto(`/corpo/alimentacao/receitas?item=${uid(3)}`)
  await page.getByRole('button', { name: /^Fiz/ }).first().click()
  const d = page.getByRole('dialog')
  await expect(d.getByLabel('Quanto usei de Frango (teste)')).toHaveValue('0,5')
  await expect(d.getByLabel('Quanto usei de Feijão (teste)')).toHaveValue('')
  await expect(d).toContainText('a receita pede 1 xícara')
  await d.getByLabel('Quanto usei de Feijão (teste)').fill('0,2')
  await expect(d.getByLabel('Deu quantas porções?')).toHaveValue('4')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText(/Anotei quanto rende: Frango \(teste\)\./)).toBeVisible()
  const its = await rows(page, 'food_items')
  const of = (n: number) => its.find((x: { id: string }) => x.id === uid(n))
  expect(of(1)).toMatchObject({ stock: 2.5, yieldText: '8 porções por kg (pelo uso)' })
  expect(of(2)).toMatchObject({ stock: 1.8, yieldText: '12 porções por kg' })
  // sem receita também: Usei, na página do produto, melhora a conta
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(1)}`)
  await expect(page.getByText('pelo que você usou')).toBeVisible()
  await page.getByRole('button', { name: 'Usei', exact: true }).click()
  await page.getByLabel('Quanto usou de Frango (teste)').fill('0,5')
  await page.getByLabel('Deu quantas porções?').fill('6')
  await page.getByRole('button', { name: 'Dar baixa', exact: true }).click()
  await expect(page.getByText('10 porções').first()).toBeVisible()
  await page.getByRole('button', { name: /^Editar/ }).first().click()
  await expect(page.getByRole('dialog').getByLabel('Porções por kg')).toHaveAttribute('placeholder', '10 pelo uso')
})
