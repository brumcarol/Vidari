import { expect, test, type Page } from '@playwright/test'

/** Temperos: categoria na Biblioteca, o mesmo produto em duas categorias, e o tempero separado na receita (30/12). */
const now = '2026-12-01T12:00:00.000Z'
const uid = (n: number) => `00000000-0000-4000-8000-${String(81000 + n).padStart(12, '0')}`
const row = (n: number, p: object) => ({ id: uid(n), createdAt: now, updatedAt: now, deletedAt: null, position: n, ...p })
const seed = (page: Page, data: Record<string, unknown[]>) =>
  page.addInitScript((d) => {
    if (sessionStorage.getItem('semeado')) return
    sessionStorage.setItem('semeado', '1')
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))
  }, data)
const food = (n: number, name: string, p: object) => row(n, { name, kind: 'preparo', category: null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, ...p })




test('Tomate é tempero e acompanhamento, e na receita entra em Temperos', async ({ page }) => {
  await seed(page, { food_items: [food(1, 'Alho (teste)', { kind: 'ingrediente', unit: 'un', stock: 3 }), food(2, 'Arroz (teste)', { kind: 'ingrediente', category: 'acompanhamentos', unit: 'g', stock: 500 }), food(3, 'Molho da casa (teste)', { kind: 'preparo', category: 'receitas:molho', ingredients: [{ id: uid(2), qty: 100, unit: 'g' }] })] })
  await page.goto('/corpo/alimentacao/biblioteca')
  const cats = page.getByRole('group', { name: 'Categorias' }).or(page.getByRole('radiogroup', { name: 'Categorias' })).or(page.getByRole('tablist', { name: 'Categorias' })).first()
  await page.getByRole('button', { name: 'Ver todas as categorias' }).click()
  await cats.getByText(/^Temperos/).click()
  await page.getByRole('button', { name: 'Novo em Temperos' }).click()
  const d = page.getByRole('dialog').last()
  await d.getByLabel('Nome', { exact: true }).fill('Tomate (teste)')
  const what = d.getByRole('group', { name: 'O que é?', exact: true }).last()
  await expect(what.getByRole('button', { name: 'Temperos' })).toHaveAttribute('aria-pressed', 'true')
  await what.getByRole('button', { name: 'Acompanhamentos' }).click()
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  const card = page.getByRole('button', { name: /Tomate \(teste\)/ })
  await expect(card).toContainText('Temperos')
  await expect(card).toContainText('Acompanhamentos')
  await cats.getByText(/^Acompanhamentos/).click()
  await expect(card).toBeVisible()
  // na receita: o alho e o tomate vão para Temperos; o tomate pode virar ingrediente só nela
  await page.goto(`/corpo/alimentacao/receitas?item=${uid(3)}`)
  await page.getByRole('button', { name: /^Editar/ }).first().click()
  const r = page.getByRole('dialog', { name: /^Editar Molho/ })
  await r.getByRole('button', { name: 'Tempero', exact: true }).click()
  const p = page.getByRole('dialog', { name: 'Temperos da Biblioteca' })
  // só temperos (e o tomate, que também é): o arroz fica em Ingrediente
  await expect(p.getByRole('button', { name: /Arroz \(teste\)/ })).toHaveCount(0)
  await p.getByRole('button', { name: /Alho \(teste\)/ }).click()
  await p.getByRole('button', { name: /Tomate \(teste\)/ }).click()
  await p.getByRole('button', { name: /^Adicionar/ }).click()
  const g = r.getByRole('group', { name: 'Temperos' })
  await expect(g).toContainText('Alho (teste)')
  await expect(g).not.toContainText('Arroz (teste)')
  await r.getByRole('button', { name: 'Tomate (teste) é tempero nesta receita' }).click()
  await expect(g).not.toContainText('Tomate (teste)')
  await r.getByRole('button', { name: 'Tomate (teste) é tempero nesta receita' }).click()
  // em Ingrediente aparece o resto, e entra como ingrediente
  await r.getByRole('button', { name: 'Ingrediente', exact: true }).click()
  const q = page.getByRole('dialog', { name: 'Ingredientes da Biblioteca' })
  await expect(q.getByRole('button', { name: /Arroz \(teste\)/ })).toBeVisible()
  await expect(q.getByRole('button', { name: /Alho \(teste\)/ })).toHaveCount(0)
  await q.getByRole('button', { name: 'Cancelar' }).click()
  await r.getByRole('button', { name: 'Salvar', exact: true }).click()
  const l = page.getByRole('list', { name: 'Temperos' })
  await expect(l.getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('list', { name: 'Ingredientes' }).getByRole('listitem')).toHaveCount(1)
})
