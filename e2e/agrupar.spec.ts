import { expect, test } from '@playwright/test'

test('Agrupar vale nos cartões das páginas e a escolha fica guardada', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const t = '2026-12-27T10:00:00.000Z'
    const id = (n: number) => `00000000-0000-4000-8000-00000000090${n}`
    const poem = (n: number, status: string) => ({ id: id(n), createdAt: t, updatedAt: t, title: `Poema ${n} (teste)`, body: 'verso', status, tags: [], favorite: false, archived: false, style: {}, refs: [], favLines: [], reading: {}, editedAt: t, position: n })
    localStorage.setItem('vidari:dev:poems', JSON.stringify([poem(1, 'rascunho'), poem(2, 'pronto')]))
  })
  await page.goto('/palavras/poemas/biblioteca')
  await page.getByRole('button', { name: 'Agrupar', exact: true }).click()
  await page.locator('[role=dialog], .chip-menu').getByRole('button', { name: 'Situação' }).or(page.getByRole('menuitemradio', { name: 'Situação' })).first().click()
  await page.keyboard.press('Escape')
  const ready = page.getByRole('region', { name: 'Pronto', exact: true })
  await expect(ready.getByText('Poema 2 (teste)')).toBeVisible()
  await expect(ready.getByText('Poema 1 (teste)')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Rascunho', exact: true }).getByText('Poema 1 (teste)')).toBeVisible()
})

test('Estoque e Biblioteca da Alimentação: o alimento aparece nas duas, o produto da casa só no Estoque', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const t = '2026-12-27T10:00:00.000Z'
    const item = (n: number, name: string, kind: string, marketCat: string | null) => ({ id: `00000000-0000-4000-8000-00000000091${n}`, createdAt: t, updatedAt: t, name, kind, marketCat, stockQty: 1, position: n })
    localStorage.setItem('vidari:dev:food_items', JSON.stringify([item(1, 'Arroz (teste)', 'ingrediente', null), item(2, 'Detergente (teste)', 'produto', null)]))
  })
  await page.goto('/corpo/alimentacao/biblioteca')
  await expect(page.getByText('Arroz (teste)').first()).toBeVisible()
  await expect(page.getByText('Detergente (teste)')).toHaveCount(0)
  await page.goto('/casa/estoque')
  await expect(page.getByText('Detergente (teste)').first()).toBeVisible()
})
