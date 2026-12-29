import { expect, test, type Page } from '@playwright/test'

/** Montar prato no café e no lanche: comer e beber, linguiça em bandeja e onde cada produto aparece (30/12). */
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

test('Café da manhã: monta o sanduíche e a vitamina juntos, e a baixa tira 1 linguiça da bandeja', async ({ page }) => {
  await seed(page, { food_items: pantry })
  await page.goto('/corpo/alimentacao/biblioteca')
  await page.getByRole('button', { name: 'Montar prato' }).first().click()
  const m = page.getByRole('dialog', { name: 'Montar prato' })
  await m.getByRole('group', { name: 'Horário' }).getByRole('button', { name: 'Café da manhã' }).click()
  await expect(m.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await m.getByRole('region', { name: 'Pão' }).getByRole('button', { name: /^Pão de forma/ }).click()
  await m.getByRole('region', { name: 'Recheio' }).getByRole('button', { name: /^Linguiça/ }).click()
  await m.getByRole('tab', { name: /Para beber/ }).click()
  await m.getByRole('region', { name: 'Base' }).getByRole('button', { name: /^Leite/ }).click()
  await m.getByRole('region', { name: 'Frutas' }).getByRole('button', { name: /^Banana.*acabou/ }).click()
  await m.getByRole('button', { name: 'Mais Leite (teste)' }).click()
  const side = m.getByRole('complementary', { name: 'Seu prato' })
  await expect(side.getByLabel('Quanto de Pão de forma (teste)')).toHaveValue('fatia')
  await expect(side).toContainText('Falta no estoque: Banana (teste)')
  await m.getByRole('button', { name: 'Salvar e pôr no planejamento' }).click()
  await expect(m).toHaveCount(0)
  const made = (await rows(page, 'food_items')).filter((i: { kind: string }) => i.kind === 'montagem')
  expect(made.map((i: { name: string }) => i.name)).toEqual(['Sanduíche de linguiça (teste)', 'Vitamina de banana (teste)'])
  expect(made[1].category).toBe('vitaminas')
  expect(made[1].parts[0]).toMatchObject({ id: uid(4), qty: 250, unit: 'ml' })
  const [meal] = await rows(page, 'food_meals')
  expect(meal.slot).toBe('cafe')
  expect(meal.items.map((i: { role: string }) => i.role)).toEqual(['comer', 'beber'])
  // a baixa: 1 linguiça e 250 ml; as fatias ficam para ela dizer
  await page.goto(`/corpo/alimentacao/biblioteca?item=${made[0].id}`)
  await page.getByRole('button', { name: /^Fiz agora/ }).click()
  await expect(page.getByLabel('Quanto usou de Linguiça (teste)')).toHaveValue('1')
  await expect(page.getByLabel('Quanto usou de Pão de forma (teste)')).toHaveValue('')
  await expect(page.getByText(/pede 2 fatias/)).toBeVisible()
  await page.getByRole('button', { name: 'Dar baixa', exact: true }).click()
  expect((await rows(page, 'food_items')).find((i: { id: string }) => i.id === uid(2)).stock).toBe(5)
})

test('Onde aparece: ela marca no cadastro, e o que escolhe da Biblioteca passa a aparecer na parte', async ({ page }) => {
  await seed(page, { food_items: pantry })
  await page.goto(`/corpo/alimentacao/biblioteca?item=${uid(2)}`)
  await page.getByRole('button', { name: /^Editar/ }).first().click()
  const d = page.getByRole('dialog')
  await expect(d.getByLabel('Compro por')).toHaveValue('bandeja')
  await expect(d.getByLabel('Quanto vem em 1 bandeja')).toHaveValue('2')
  await d.getByText('Onde aparece no Montar prato').click()
  await expect(d.getByRole('button', { name: 'Proteína', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await d.getByRole('button', { name: 'Recheio do sanduíche' }).click()
  await d.getByRole('button', { name: 'Recheio da tapioca' }).click()
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(d).toHaveCount(0)
  await page.goto('/corpo/alimentacao/biblioteca')
  await page.getByRole('button', { name: 'Montar prato' }).first().click()
  const m = page.getByRole('dialog', { name: 'Montar prato' })
  await expect(m.getByRole('region', { name: 'Proteína' }).getByRole('button', { name: /^Linguiça/ })).toBeVisible()
  await m.getByRole('group', { name: 'Horário' }).getByRole('button', { name: 'Lanche' }).click()
  await expect(m.getByRole('region', { name: 'Recheio' }).getByRole('button', { name: /^Linguiça/ })).toHaveCount(0)
  await m.getByRole('button', { name: 'Tapioca' }).click()
  await expect(m.getByRole('region', { name: 'Recheio' }).getByRole('button', { name: /^Linguiça/ })).toBeVisible()
  // pôr o queijo na massa: fica escolhido e aparecendo ali
  await m.getByRole('button', { name: 'Escolher outro em Massa' }).click()
  const p = page.getByRole('dialog', { name: 'Escolher: Massa' })
  await p.getByRole('button', { name: /Queijo \(teste\)/ }).click()
  await p.getByRole('button', { name: /^(Pôr|Escolher|Adicionar|Usar)/ }).last().click()
  await expect(m.getByRole('region', { name: 'Massa' }).getByRole('button', { name: /^Queijo/ })).toHaveAttribute('aria-pressed', 'true')
  const pref = (await rows(page, 'preferences')).find((x: { key: string }) => x.key === 'alimentacao-onde').data.map
  expect(pref[uid(2)]).toEqual(['proteina', 'c-trecheio'])
  expect(pref[uid(3)]).toContain('c-goma')
})

test('Planejamento: montar direto no lanche do dia, só a bebida', async ({ page }) => {
  await seed(page, { food_items: pantry, food_meals: [row(9, { day: new Date().toISOString().slice(0, 10), slot: 'lanche', items: [{ id: uid(3), servings: 1, role: 'comer' }], done: false, stockDone: false })] })
  await page.goto('/corpo/alimentacao/refeicoes')
  const day = new Date().toISOString().slice(5, 10).split('-').reverse().join('/')
  await page.getByRole('button', { name: new RegExp(`^(Editar )?Lanche da tarde.*${day}`) }).first().click()
  const slot = page.getByRole('region', { name: /^Lanche/ })
  await slot.getByRole('button', { name: 'montar', exact: true }).click()
  const m = page.getByRole('dialog', { name: 'Montar prato' })
  await expect(m.getByRole('button', { name: 'Lanche da tarde', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await m.getByRole('tab', { name: /Para beber/ }).click()
  await m.getByRole('region', { name: 'Base' }).getByRole('button', { name: /^Leite/ }).click()
  await m.getByRole('button', { name: 'Salvar e pôr no planejamento' }).click()
  await expect(m).toHaveCount(0)
  const meals = await rows(page, 'food_meals')
  expect(meals).toHaveLength(1)
  expect(meals[0].items.map((i: { role: string }) => i.role)).toEqual(['comer', 'beber'])
})
