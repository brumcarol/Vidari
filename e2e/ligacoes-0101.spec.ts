import { expect, test, type Page } from '@playwright/test'

/** Ligações de 01/01: presente → Wishlist, viagem → Pendências e desejo da casa → Estoque. */
test.beforeEach(async ({ page }) => void (await page.clock.setFixedTime(new Date('2027-01-01T15:00:00Z'))))
const main = (page: Page) => page.getByRole('main')
const create = async (page: Page, path: string, what: string, field: string, name: string, more: [string, string][] = []) => {
  await page.goto(path)
  await main(page).getByRole('button', { name: what, exact: true }).first().click()
  const box = page.getByRole('dialog')
  await box.getByLabel(field, { exact: true }).fill(name)
  for (const [l, v] of more) await box.getByLabel(l, { exact: true }).fill(v)
  await box.getByRole('button', { name: 'Salvar' }).click()
  await expect(box).toBeHidden()
}
const noSide = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
const rows = (page: Page, c: string) => page.evaluate((k) => (JSON.parse(localStorage.getItem(`vidari:dev:${k}`) ?? '[]') as Record<string, unknown>[]).filter((x) => !x.deletedAt), c)

test('a ideia de presente vai para a Wishlist uma vez só, com o nome da pessoa', async ({ page }) => {
  await create(page, '/palavras/meu-diario/pessoas', 'Pessoa', 'Nome', 'Ana (exemplo)')
  await main(page).getByLabel('Uma ideia de presente', { exact: true }).fill('Vaso azul')
  await page.keyboard.press('Enter')
  await main(page).getByRole('button', { name: 'Pôr na Wishlist: Vaso azul' }).click()
  await expect(main(page).getByRole('button', { name: 'Abrir na Wishlist: Vaso azul' })).toBeVisible()
  await expect(main(page).getByRole('button', { name: 'Pôr na Wishlist: Vaso azul' })).toHaveCount(0)
  await noSide(page)
  await page.goto('/pilares/financas/wishlist')
  await expect(main(page).getByText('Vaso azul').first()).toBeVisible()
  expect((await rows(page, 'wishlist_items')).map((w) => [w.title, w.notes])).toEqual([['Vaso azul', 'Presente para Ana (exemplo)']])
})

test('o que falta para a viagem é pendência de verdade; a mala cheia marca a dela', async ({ page }) => {
  await create(page, '/explorar/viagens', 'Viagem', 'Nome da viagem', 'Praia (exemplo)', [['Ida', '2027-02-10']])
  const prep = main(page).getByRole('region', { name: 'Antes de viajar' })
  await prep.getByLabel('O que falta preparar', { exact: true }).fill('Reservar o hotel (exemplo)')
  await page.keyboard.press('Enter')
  await expect(prep.getByText(/até .*09/)).toBeVisible()
  await prep.getByRole('button', { name: 'Arrumar a mala' }).click()
  await expect(prep.getByRole('button', { name: 'Arrumar a mala', exact: true })).toHaveCount(0)
  await noSide(page)
  await main(page).getByRole('button', { name: 'Mala', exact: true }).click()
  await main(page).getByLabel('Mais uma coisa para levar', { exact: true }).fill('Chapéu')
  await page.keyboard.press('Enter')
  await main(page).getByRole('checkbox', { name: 'Chapéu' }).click()
  await expect.poll(async () => (await rows(page, 'tasks')).map((t) => [t.title, t.status, t.dueDate])).toEqual([['Reservar o hotel (exemplo)', 'pendente', '2027-02-09'], ['Arrumar a mala: Praia (exemplo)', 'concluido', '2027-02-09']])
  await page.goto('/pendencias')
  await expect(main(page).getByText('Reservar o hotel (exemplo)').first()).toBeVisible()
})

test('desejo da casa comprado entra no Estoque uma vez; desmarcado, não entra', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const now = new Date().toISOString()
    localStorage.setItem('vidari:dev:wishlist_items', JSON.stringify(['Luminária (exemplo)', 'Quadro (exemplo)'].map((title, i) => ({ id: `00000000-0000-4000-8000-00000009700${i}`, createdAt: now, updatedAt: now, deletedAt: null, title, area: 'casa', status: 'quero', price: 50, position: i }))))
  })
  for (const [i, keep] of [[0, true], [1, false]] as const) {
    await page.goto(`/ver/desejo/00000000-0000-4000-8000-00000009700${i}`)
    await main(page).getByRole('button', { name: /^Comprei/ }).first().click()
    const box = page.getByRole('dialog')
    if (!keep) await box.getByLabel('Pôr no Estoque da casa').uncheck()
    await box.getByRole('button', { name: 'Marcar comprado' }).click()
    await expect(box).toBeHidden()
  }
  await expect.poll(async () => (await rows(page, 'food_items')).filter((x) => String(x.name).includes('(exemplo)')).map((x) => [x.name, x.kind, x.stock, x.marketCat])).toEqual([['Luminária (exemplo)', 'produto', 1, 'casa']])
  // voltar o status e comprar de novo não soma outra vez
  await page.goto('/ver/desejo/00000000-0000-4000-8000-000000097000')
  await main(page).getByRole('radio', { name: 'Quero', exact: true }).click()
  await main(page).getByRole('radio', { name: 'Comprado', exact: true }).click()
  await expect.poll(async () => (await rows(page, 'stock_moves')).length).toBe(1)
})
