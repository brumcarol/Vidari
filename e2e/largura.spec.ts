import { expect, test } from '@playwright/test'

/** Arrastar para mudar a largura (21/12): a página, os quadros do dia e as colunas das tabelas; fica guardado. */

test('Largura: arrastar a beirada da página e dos quadros do dia (computador)', async ({ page }, info) => {
  test.skip(info.project.name !== 'computador', 'as alças de largura da página só existem no computador')
  await page.goto('/calendario?visao=dia')
  const card = page.getByRole('region', { name: 'O dia em lista' })
  await expect(card).toBeVisible()
  const before = (await card.boundingBox())!.width
  // quadros do dia: puxar para a esquerda alarga os quadros e estreita o dia
  const side = page.getByRole('separator', { name: 'Largura dos quadros do dia' })
  const sb = (await side.boundingBox())!
  await page.mouse.move(sb.x + 5, sb.y + 40)
  await page.mouse.down()
  await page.mouse.move(sb.x - 95, sb.y + 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await card.boundingBox())!.width).toBeLessThan(before - 60)
  // dois cliques voltam ao tamanho de sempre
  await side.dblclick()
  await expect.poll(async () => Math.round((await card.boundingBox())!.width)).toBe(Math.round(before))
  // a página: as alças nas duas beiradas do conteúdo; estreitar pela direita e ver que fica guardado
  await page.evaluate(() => scrollTo(0, 0))
  const edge = page.getByRole('separator', { name: 'Largura desta página (lado direito)' })
  const eb = (await edge.boundingBox())!
  await page.mouse.move(eb.x + 5, eb.y + 300)
  await page.mouse.down()
  await page.mouse.move(eb.x - 150, eb.y + 300, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await card.boundingBox())!.width).toBeLessThan(before - 150)
  await page.reload()
  await expect(card).toBeVisible()
  expect((await card.boundingBox())!.width).toBeLessThan(before - 150)
  const left = page.getByRole('separator', { name: 'Largura desta página (lado esquerdo)' })
  await left.dblclick()
  await expect.poll(async () => Math.round((await card.boundingBox())!.width)).toBe(Math.round(before))
  // pela esquerda: puxar para dentro estreita os dois lados
  const x0 = (await card.boundingBox())!.x
  const lb = (await left.boundingBox())!
  await page.mouse.move(lb.x + 7, lb.y + 300)
  await page.mouse.down()
  await page.mouse.move(lb.x + 107, lb.y + 300, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await card.boundingBox())!.x).toBeGreaterThan(x0 + 60)
  // cada página tem a sua: a de Hábitos continua como era
  await page.goto('/habitos')
  await expect(page.getByRole('separator', { name: 'Largura desta página (lado esquerdo)' })).toHaveAttribute('aria-valuenow', '1240')
})

test('Largura: arrastar a beirada do título de uma coluna da tabela', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'no celular a tabela rola de lado; arrastar com o dedo fica para o computador e o tablet')
  await page.goto('/generos')
  await page.getByRole('button', { name: 'Começar com a lista pronta' }).click()
  await page.goto('/generos/filmes-series-e-livros')
  await page.getByRole('tab', { name: 'Tabela' }).click()
  const th = page.getByRole('columnheader', { name: 'Tipo' })
  const w0 = (await th.boundingBox())!.width
  const rs = page.getByRole('separator', { name: 'Largura da coluna Tipo' })
  const rb = (await rs.boundingBox())!
  await page.mouse.move(rb.x + 5, rb.y + 5)
  await page.mouse.down()
  await page.mouse.move(rb.x + 125, rb.y + 5, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await th.boundingBox())!.width).toBeGreaterThan(w0 + 80)
  // dois cliques voltam ao automático
  await rs.dblclick()
  await expect.poll(async () => Math.round((await th.boundingBox())!.width)).toBeLessThan(w0 + 20)
})
