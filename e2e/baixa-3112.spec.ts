import { expect, test, type Page } from '@playwright/test'
import { homeWith } from './home'

/** Marcar a refeição na página inicial pergunta da baixa no estoque, igual à página de Refeições (31/12). */
const now = '2026-12-01T12:00:00.000Z'
const uid = (n: number) => `00000000-0000-4000-8000-${String(80000 + n).padStart(12, '0')}`
const row = (n: number, p: object) => ({ id: uid(n), createdAt: now, updatedAt: now, deletedAt: null, position: n, ...p })
const seed = (page: Page, data: Record<string, unknown[]>) =>
  page.addInitScript((d) => {
    if (sessionStorage.getItem('semeado')) return
    sessionStorage.setItem('semeado', '1')
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))
  }, data)
const food = (n: number, name: string, p: object) => row(n, { name, kind: 'preparo', category: null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, ...p })
const rows = (page: Page, k: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(`vidari:dev:${key}`) ?? '[]'), k)



const pantry = [
  food(1, 'Pão de forma (teste)', { kind: 'ingrediente', unit: 'pacote', stock: 1 }),
  food(2, 'Linguiça (teste)', { kind: 'ingrediente', category: 'proteinas', unit: 'un', stock: 6, yieldText: 'bandeja de 2 un' }),
  food(3, 'Queijo (teste)', { kind: 'ingrediente', unit: 'kg', stock: 1 }),
  food(4, 'Leite (teste)', { kind: 'ingrediente', unit: 'L', stock: 2 }),
  food(5, 'Banana (teste)', { kind: 'ingrediente', unit: 'un', stock: 0 }),
]

test('refeição marcada no Início: pergunta da baixa e desconta do estoque', async ({ page }) => {
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await seed(page, { food_items: pantry, food_meals: [row(9, { day, slot: 'almoco', items: [{ id: uid(2), servings: 1, role: 'comer' }], done: false, stockDone: false, position: 1 })] })
  await page.goto('/')
  await homeWith(page, [['refeicoes', 1.5, 2]])
  await page.getByLabel(/^Feita: /).first().click({ force: true })
  await expect(page.getByRole('dialog', { name: /^Dar baixa no estoque/ })).toBeVisible()
  await page.getByRole('button', { name: 'Dar baixa', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForTimeout(500)
  const [meal] = await rows(page, 'food_meals')
  expect([meal.done, meal.stockDone]).toEqual([true, true])
  expect((await rows(page, 'stock_moves')).length).toBe(1)
})
