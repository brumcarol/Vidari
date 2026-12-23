import { expect, test, type Page } from '@playwright/test'

/** Alimentação + Compras (22/12): um Mercado só, estoque com confirmação, compra que atualiza estoque e histórico. */
const shot = async (page: Page, n: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: true })
}
const dialog = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name })

test('fluxo real: ingrediente → receita → refeição → gerar lista → comprar → estoque, nas duas portas do Mercado', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  // 1) estoque: um ingrediente com pouco em casa
  await page.goto('/corpo/alimentacao/estoque')
  await expect(page.getByRole('heading', { level: 1, name: 'Estoque' })).toBeVisible()
  await page.locator('button.btn-primary', { hasText: 'Produto' }).click()
  let d = dialog(page, 'Novo na Biblioteca')
  await d.getByLabel('Nome', { exact: true }).fill('Arroz teste')
  await d.getByLabel('Unidade (g, kg, ml, L, un…)').fill('g')
  await d.getByLabel('Tenho agora').fill('100')
  await d.getByLabel('Mínimo').fill('500')
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Arroz teste', exact: true })).toBeVisible()

  // 2) biblioteca: uma receita que usa o ingrediente
  await page.goto('/corpo/alimentacao/biblioteca')
  await page.getByRole('button', { name: /^Novo/ }).click()
  d = dialog(page, 'Novo na Biblioteca')
  await d.getByLabel('Nome', { exact: true }).fill('Arroz soltinho')
  await d.getByRole('button', { name: 'Da Biblioteca' }).click()
  const pick = dialog(page, 'Ingredientes da Biblioteca')
  await pick.getByRole('button', { name: /Arroz teste/ }).click()
  await pick.getByRole('button', { name: /^Adicionar/ }).click()
  await d.getByLabel('Quantidade de Arroz teste').fill('200')
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(page.getByRole('button', { name: /Arroz soltinho/ }).first()).toBeVisible()

  // 3) início: pôr no almoço de hoje → aparece o alerta de falta
  await page.goto('/corpo/alimentacao')
  const almoco = page.getByRole('region', { name: /^Almoço/ })
  await almoco.getByRole('button', { name: '+ item' }).click()
  const p2 = dialog(page, /Almoço: escolher/)
  await p2.getByRole('button', { name: /Arroz soltinho/ }).click()
  await p2.getByRole('button', { name: /^Adicionar/ }).click()
  await expect(almoco.getByText('Arroz soltinho')).toBeVisible()
  await expect(page.getByText(/ingrediente faltando/)).toBeVisible()
  await shot(page, 'inicio')
  await page.goto('/corpo/alimentacao/refeicoes')
  await shot(page, 'semana')

  // 4) mercado da Alimentação: gerar lista (soma, desconta o estoque e completa o mínimo)
  await page.goto('/corpo/alimentacao/mercado')
  await page.getByRole('button', { name: 'Gerar lista' }).click()
  const g = dialog(page, 'Gerar lista')
  await expect(g.getByLabel('Comprar de Arroz teste')).toHaveValue('600')
  await shot(page, 'gerar')
  await g.getByRole('button', { name: /^Criar \(1\)/ }).click()
  await expect(page.getByRole('tab', { name: 'Compra da semana' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Arroz teste', exact: true })).toBeVisible()

  // 5) o mesmo item no Mercado de Compras (Finanças); marcar comprado soma ao estoque e guarda o preço
  await page.goto('/pilares/financas/compras/mercado')
  await expect(page.getByRole('heading', { level: 1, name: 'Mercado' })).toBeVisible()
  await page.getByRole('button', { name: 'Marcar comprado: Arroz teste' }).click()
  const b = dialog(page, 'Comprado: Arroz teste')
  await b.getByLabel('Preço pago (R$)').fill('12,50')
  await b.getByLabel('Estabelecimento').fill('Mercado do bairro')
  await b.getByRole('button', { name: 'Marcar comprado' }).click()
  await expect(page.getByRole('button', { name: 'Desmarcar: Arroz teste' })).toBeVisible()
  await shot(page, 'mercado')

  // 6) página do ingrediente: estoque 700 g e a compra no histórico
  await page.getByRole('button', { name: 'Arroz teste', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Arroz teste' })).toBeVisible()
  await expect(page.getByText('700 g').first()).toBeVisible()
  await expect(page.getByText('Mercado do bairro').first()).toBeVisible()
  await shot(page, 'item')
  await page.goto('/corpo/alimentacao/estoque')
  await shot(page, 'estoque')

  // 7) concluir a lista e lançar em Finanças uma vez só
  await page.goto('/pilares/financas/compras/listas')
  await page.getByRole('button', { name: 'Compra da semana' }).click()
  await page.getByRole('button', { name: 'Concluir lista' }).click()
  const c = dialog(page, /Concluir: Compra da semana/)
  await expect(c.getByLabel('Valor (R$)')).toHaveValue('12,5')
  await c.getByRole('button', { name: 'Concluir' }).click()
  await expect(page.getByText('lançada em Finanças')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lançar em Finanças' })).toHaveCount(0)
  await page.goto('/pilares/financas/despesas-variaveis')
  await expect(page.getByText('Compra da semana').first()).toBeVisible()

  expect(errors).toEqual([])
})

test('Compras gerais: item avulso, status e comprado; endereço antigo leva ao Mercado', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/pilares/financas/mercado')
  await expect(page).toHaveURL(/\/pilares\/financas\/compras\/mercado/)
  await page.goto('/pilares/financas/compras/gerais')
  await expect(page.getByRole('heading', { level: 1, name: 'Compras gerais' })).toBeVisible()
  await page.locator('button.btn-primary', { hasText: 'Item' }).click()
  const d = dialog(page, 'Novo item de compra')
  await d.getByLabel('Nome', { exact: true }).fill('Luminária teste')
  await d.getByLabel('Preço estimado (R$)').fill('80')
  await d.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Luminária teste' })).toBeVisible()
  await shot(page, 'gerais')
  await page.getByRole('button', { name: 'Kanban' }).click()
  await expect(page.getByRole('region', { name: 'Desejado' }).getByText('Luminária teste')).toBeVisible()
  await page.getByLabel('Mover Luminária teste').selectOption('comprado')
  const b = dialog(page, 'Comprado: Luminária teste')
  await b.getByLabel('Preço pago (R$)').fill('75')
  await b.getByRole('button', { name: 'Marcar comprado' }).click()
  await expect(page.getByRole('region', { name: 'Comprado' }).getByText('Luminária teste')).toBeVisible()
  await page.goto('/pilares/financas/compras')
  await expect(page.getByText('R$ 75,00').first()).toBeVisible()
  expect(errors).toEqual([])
})
