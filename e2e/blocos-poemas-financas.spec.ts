import { expect, test } from '@playwright/test'

/** Blocos de Poemas e de Finanças na página inicial (14/12), no modo local. */
test('blocos de Poemas e Finanças: ligar no Personalizar, guardar fragmento e registrar', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Personalizar' })
  await panel.getByRole('tab', { name: 'Blocos' }).click()
  for (const name of ['Fragmentos', 'Saldo e o mês', 'Contas a pagar', 'Gastos do mês', 'Registrar em Finanças', 'Reserva e investimentos']) {
    const btn = panel.getByRole('button', { name: `${name}: bloco`, exact: true })
    await btn.click()
    await expect(btn).toHaveAttribute('aria-pressed', 'true')
  }
  await panel.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('[data-block^="x:"]')).toHaveCount(6)

  const frags = page.locator('[data-block="x:fragmentos-passando"]')
  await frags.scrollIntoViewIfNeeded()
  await expect(frags.getByText('Os fragmentos que você guardar passam aqui')).toBeVisible()
  await frags.getByRole('textbox', { name: 'Novo fragmento' }).fill('a casa respira quando ninguém olha')
  await frags.getByRole('button', { name: 'Guardar fragmento' }).click()
  await expect(frags.getByRole('link', { name: /a casa respira/ })).toBeVisible()

  const reg = page.locator('[data-block="x:registrar-rapido"]')
  await reg.scrollIntoViewIfNeeded()
  await reg.getByRole('button', { name: 'Gasto' }).click()
  await expect(page.getByRole('dialog', { name: 'Novo gasto' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-block="x:contas-pagar"]').getByText('Nenhuma conta para pagar neste mês.')).toBeVisible()
})

test('menu: título Pilares recolhe os pilares e os cartões das partes ficam numa linha', async ({ page }, info) => {
  await page.goto('/pilares/financas')
  const cards = page.getByRole('navigation', { name: 'Partes de Finanças' }).locator('.sub-hub-card')
  await expect(cards).toHaveCount(6)
  const tops = await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
  expect(new Set(tops).size).toBe(1)
  await expect(page.getByRole('navigation', { name: 'Partes de Poemas' })).toHaveCount(0)

  const project = info.project.name
  if (project === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (project === 'tablet' && (await page.getByRole('button', { name: 'Expandir menu' }).count())) await page.getByRole('button', { name: 'Expandir menu' }).click()
  const nav = page.getByRole('navigation', { name: 'Menu principal' })
  const pilares = nav.getByRole('button', { name: 'Pilares' })
  await expect(pilares).toHaveAttribute('aria-expanded', 'true')
  await pilares.click()
  await expect(nav.getByRole('link', { name: 'Saúde' })).toHaveCount(0)
  await pilares.click()
  await expect(nav.getByRole('link', { name: 'Saúde' })).toHaveCount(1)
})
