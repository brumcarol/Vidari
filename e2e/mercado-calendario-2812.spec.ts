import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const now = '2026-12-01T12:00:00.000Z'
const base = () => ({ id: randomUUID(), createdAt: now, updatedAt: now, deletedAt: null, position: 0 })
const isoIn = (days: number) => new Date(Date.now() - 3 * 36e5 + days * 864e5).toISOString().slice(0, 10)

test('agendar a ida ao mercado: aparece nas três visões e abre com a lista dentro', async ({ page }) => {
  const list = { ...base(), name: 'Feira (exemplo)', kind: 'mercado', status: 'aberta', store: 'Mercado Exemplo', plannedFor: null, notes: null, budget: null }
  await page.addInitScript((l) => { if (!localStorage.getItem('vidari:dev:shop_lists')) localStorage.setItem('vidari:dev:shop_lists', JSON.stringify([l])) }, list)
  await page.goto(`/pilares/financas/compras/listas?lista=${list.id}`)
  await page.getByRole('button', { name: 'Agendar ida' }).click()
  const d = page.getByRole('dialog')
  await expect(d.getByRole('radio', { name: 'Feira (exemplo)' })).toHaveAttribute('aria-checked', 'true')
  await d.getByLabel('Dia', { exact: true }).fill(isoIn(0))
  await d.getByRole('button', { name: 'Pôr no Calendário' }).click()
  await expect(d).toBeHidden()
  await page.goto('/calendario?visao=mes')
  await expect(page.locator('.month-cell.is-today .day-marks')).toBeVisible()
  await page.goto('/calendario?visao=semana')
  await expect(page.getByText('Mercado: Mercado Exemplo').first()).toBeVisible()
  await page.goto(`/calendario?visao=dia&data=${isoIn(0)}`)
  await page.getByText('Mercado: Mercado Exemplo').first().click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Abrir a lista' })).toBeVisible()
})
