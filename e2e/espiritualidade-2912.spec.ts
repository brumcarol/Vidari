import { expect, test, type Page } from '@playwright/test'

const R = '/pilares/espiritualidade'
const rows = (page: Page, t: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(`vidari:dev:${k}`) ?? '[]') as Record<string, unknown>[], t)

test('Tarô: as partes são subpáginas e a tiragem vira folha no Livro das Sombras', async ({ page }) => {
  await page.goto(`${R}/taro`)
  const hub = page.getByRole('navigation', { name: 'Partes de Tarô' })
  await expect(hub.getByRole('link')).toHaveCount(7)
  await hub.getByRole('link', { name: /Naipes/ }).click()
  await expect(page).toHaveURL(/taro\/naipes$/)
  // o endereço antigo continua valendo
  await page.goto(`${R}/taro?parte=sombras`)
  await expect(page).toHaveURL(/taro\/livro-das-sombras$/)
  await page.locator('.sb-toc-go', { hasText: 'Tiragens' }).click()
  await page.getByRole('region', { name: 'Tiragens' }).getByRole('button', { name: 'Tiragem', exact: true }).click()
  await page.getByRole('textbox', { name: 'Título' }).fill('Lua nova (exemplo)')
  await page.getByRole('combobox', { name: 'Tipo de tiragem' }).selectOption({ label: 'Três cartas' })
  await page.getByRole('combobox', { name: 'Carta 1', exact: true }).selectOption({ label: 'O Mago' })
  await page.getByRole('textbox', { name: 'Interpretação' }).fill('começo (exemplo)')
  await expect.poll(async () => JSON.stringify(await rows(page, 'spirit_records'))).toMatch(/Lua nova \(exemplo\)[\s\S]*começo \(exemplo\)/)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Interpretação' })).toHaveValue('começo (exemplo)')
  await page.getByRole('button', { name: 'Abrir O Mago' }).click()
  await expect(page).toHaveURL(/taro\?p=/)
})

test('Sabá: a cápsula ganha cor e abre a página ligada no Grimório', async ({ page }) => {
  await page.goto(`${R}/rota-do-ano`)
  await expect.poll(async () => (await rows(page, 'spirit_nodes')).length).toBeGreaterThan(200)
  const id = (await rows(page, 'spirit_nodes')).find((n) => n.builtinKey === 'saba:Mabon')!.id
  await page.goto(`${R}/rota-do-ano?p=${id as string}`)
  await page.getByRole('textbox', { name: 'Acrescentar em Elemento' }).fill('Equilíbrio (exemplo)')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Equilíbrio (exemplo): cor e página' }).click()
  await page.getByRole('radiogroup', { name: 'Cor de Equilíbrio (exemplo)' }).getByRole('radio').nth(3).click()
  await page.getByRole('textbox', { name: 'Procurar a página' }).fill('Wicca')
  await page.locator('.cap-page-opt').first().click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Abrir Wicca/ }).click()
  await expect(page).toHaveURL(/bruxaria\/grimorio\?p=/)
  await expect(page.getByRole('heading', { level: 1, name: /Wicca/ })).toBeVisible()
})

test('Estoque de Espiritualidade: item na estante, fora do estoque da casa', async ({ page }) => {
  await page.goto(`${R}/estoque`)
  await page.getByRole('button', { name: 'Produto', exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('textbox', { name: 'Nome' }).first().fill('Alecrim seco (exemplo)')
  await d.getByRole('button', { name: /^(Salvar|Guardar|Adicionar|Criar)/ }).first().click()
  await expect(page.getByText('Alecrim seco (exemplo)').first()).toBeVisible()
  expect((await rows(page, 'food_items'))[0]!.marketCat).toBe('b-ervas')
  await page.goto('/casa/estoque')
  await expect(page.getByRole('button', { name: 'Produto', exact: true })).toBeVisible()
  await expect(page.getByText('Alecrim seco (exemplo)')).toHaveCount(0)
})
