import { expect, test } from '@playwright/test'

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
