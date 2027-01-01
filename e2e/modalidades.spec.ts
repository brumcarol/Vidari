import { expect, test, type Page } from '@playwright/test'

/** Modalidades dos treinos (31/12): cartões, tipos do yoga, músculos em todas, editar e criar, e as posturas dos treinos dela. */
const EX = '/corpo/treinos/catalogo-de-exercicios', TR = '/corpo/treinos/catalogo-de-treinos'
const seed = async (page: Page, names: string[]) => {
  await page.goto('/')
  await page.evaluate((list) => {
    const now = new Date().toISOString()
    localStorage.setItem('vidari:dev:fit_sessions', JSON.stringify(list.map((name, i) => ({ id: `00000000-0000-4000-8000-00000009600${i}`, createdAt: now, updatedAt: now, deletedAt: null, name, modality: 'Yoga', weekdays: [], items: [], planOrder: {}, archived: false, position: i }))))
  }, names)
}

test('catálogo de exercícios: cartões, tipos só no yoga e músculos em todas', async ({ page }) => {
  await page.goto(EX)
  const cat = page.getByRole('region', { name: 'Catálogo de exercícios' })
  const mods = cat.getByRole('group', { name: 'Modalidade' }), parts = cat.getByRole('group', { name: 'Músculos' })
  await expect(parts).toHaveCount(0)
  for (const [name, part] of [['Pilates', 'Glúteos'], ['Postura', 'Pés'], ['Alongamento', 'Panturrilhas'], ['Musculação', 'Bíceps']] as const) {
    await mods.getByRole('button', { name: new RegExp(`^${name}`) }).click()
    await expect(cat.getByRole('group', { name: /^Tipo de/ })).toHaveCount(0)
    await parts.getByRole('button', { name: part, exact: true }).click()
    await expect(cat.getByRole('article').first()).toBeVisible()
  }
  await mods.getByRole('button', { name: /^Yoga/ }).click()
  await cat.getByRole('group', { name: 'Tipo de yoga' }).getByRole('button', { name: /^Restaurativa/ }).click()
  await cat.getByRole('button', { name: /^Ver mais/ }).click()
  await expect(cat.getByRole('article')).toHaveCount(17)
  await expect(cat.getByRole('article', { name: 'Criança na almofada' })).toBeVisible()
  await expect(cat.getByRole('article', { name: 'Corvo' })).toHaveCount(0)
  // nada passa da largura da tela
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('editar e criar modalidade: o nome novo vale para os exercícios e treinos', async ({ page }) => {
  await seed(page, ['Meu treino (exemplo)'])
  await page.goto(TR)
  const cat = page.getByRole('region', { name: 'Catálogo de treinos' })
  const mods = cat.getByRole('group', { name: 'Modalidade' })
  await mods.getByRole('button', { name: /^Yoga/ }).click()
  await mods.getByRole('button', { name: 'Editar Yoga' }).click()
  let d = page.getByRole('dialog', { name: 'Editar Yoga' })
  await d.getByLabel('Nome', { exact: true }).fill('Ioga')
  await d.getByRole('button', { name: 'Tirar o tipo Yin' }).click()
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(mods.getByRole('button', { name: /^Ioga/ })).toContainText('1 treino')
  await expect(cat.getByRole('group', { name: 'Tipo de ioga' }).getByRole('button')).toHaveCount(4)
  await expect(cat.getByRole('article')).toContainText('Ioga')

  await cat.getByRole('button', { name: 'Modalidade', exact: true }).click()
  d = page.getByRole('dialog', { name: 'Nova modalidade' })
  await d.getByLabel('Nome', { exact: true }).fill('ioga')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(d.getByRole('alert')).toContainText('Já existe')
  await d.getByLabel('Nome', { exact: true }).fill('Dança (exemplo)')
  await d.getByRole('button', { name: 'Tipo', exact: true }).click()
  await d.getByLabel('Tipo 1', { exact: true }).fill('Lenta')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(mods.getByRole('button', { name: /^Dança/ }).first()).toHaveAttribute('aria-pressed', 'true')

  // continua lá depois de recarregar, no outro catálogo
  await page.goto(EX)
  const ex = page.getByRole('region', { name: 'Catálogo de exercícios' }).getByRole('group', { name: 'Modalidade' })
  await expect(ex.getByRole('button', { name: /^Dança/ }).first()).toBeVisible()
  await expect(ex.getByRole('button', { name: /^Ioga/ }).first()).toContainText('exercícios')
})

test('os treinos de yoga dela ganham as posturas uma vez, entram nos tipos e não voltam se ela esvaziar', async ({ page }) => {
  await seed(page, ['Saudação ao Sol', 'Hip Opening Flow', 'Spinal Mobility Flow'])
  await page.goto(TR)
  const cat = page.getByRole('region', { name: 'Catálogo de treinos' })
  await expect(cat.getByRole('article').filter({ hasText: 'Saudação ao Sol' })).toContainText('Montanha')
  await expect(cat.getByRole('article').filter({ hasText: 'Saudação ao Sol' })).toContainText('e mais 7')
  await cat.getByRole('group', { name: 'Modalidade' }).getByRole('button', { name: /^Yoga/ }).click()
  await cat.getByRole('group', { name: 'Tipo de yoga' }).getByRole('button', { name: /^Yin/ }).click()
  await expect(cat.getByRole('article')).toHaveCount(1)
  await expect(cat.getByRole('article')).toContainText('Hip Opening Flow')
  const read = () => page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('vidari:dev:fit_sessions')!) as { items: { exerciseId: string }[] }[], e: JSON.parse(localStorage.getItem('vidari:dev:fit_exercises')!) as { id: string; name: string }[] }))
  await expect.poll(async () => (await read()).s.map((x) => x.items.length)).toEqual([12, 14, 13, 9, 9]) // os dois últimos: coluna e lombar (01/01)
  const { s, e } = await read()
  expect(new Set(e.map((x) => x.name)).size).toBe(e.length)
  for (const x of s) for (const it of x.items) expect(e.some((y) => y.id === it.exerciseId)).toBe(true)
  // ela esvazia o treino: ele continua vazio
  await expect.poll(() => page.evaluate(() => (localStorage.getItem('vidari:dev:preferences') ?? '').includes('treinos-yoga-posturas'))).toBe(true)
  await page.evaluate(() => {
    const k = 'vidari:dev:fit_sessions', all = JSON.parse(localStorage.getItem(k)!)
    all[0].items = []
    localStorage.setItem(k, JSON.stringify(all))
  })
  await page.reload()
  await expect(cat.getByRole('article').filter({ hasText: 'Saudação ao Sol' })).toContainText('Escolha os exercícios')
})
