import { expect, test, type Page, type TestInfo } from '@playwright/test'

/** Parte 1 da revisão geral (06/12/2026): menu, ordem das páginas, olho das visualizações, sem “Como usar”. */
async function openMenu(page: Page, info: TestInfo) {
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (info.project.name === 'tablet') await page.getByRole('button', { name: 'Expandir menu' }).click()
  return page.getByRole('navigation', { name: 'Menu principal' })
}

test('mudar a ordem das páginas no menu e lembrar', async ({ page }, info) => {
  await page.goto('/')
  let nav = await openMenu(page, info)
  await nav.getByRole('button', { name: 'Mudar a ordem' }).click()
  await nav.getByRole('button', { name: 'Descer Dashboard' }).click()
  // subpáginas também: Rotina da casa sobe
  await nav.getByRole('button', { name: 'Subir Rotina da casa' }).click()
  await nav.getByRole('button', { name: 'Pronto' }).click()
  const first = nav.locator('#menu-grupo-organizacao > li').first()
  await expect(first).toContainText('Caixa de entrada')
  await page.reload()
  nav = await openMenu(page, info)
  await expect(nav.locator('#menu-grupo-organizacao > li').first()).toContainText('Caixa de entrada')
  // a mesma ordem nos cartões das subpáginas da Casa
  await page.goto('/casa')
  await expect(page.locator('nav.sub-hub .sub-hub-card').first()).toContainText('Rotina da casa')
})

test('cartões das subpáginas: mudar a posição pelo lápis', async ({ page }) => {
  await page.goto('/assistir')
  await page.getByRole('button', { name: 'Trocar a cor e o símbolo de Séries' }).click()
  await page.getByRole('button', { name: 'Mais para o começo' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('nav.sub-hub .sub-hub-card').first()).toContainText('Séries')
})

test('visualizações só com o olho e sem “Como usar”', async ({ page }) => {
  await page.goto('/pendencias')
  await expect(page.getByRole('button', { name: 'Escolher as visualizações desta página' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Escolher as visualizações desta página' })).not.toContainText('Visualizações')
  await expect(page.getByText('Como usar esta página')).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByText('Como usar esta página')).toHaveCount(0)
})

test('menu flutuante é o padrão e a Lavanda é a paleta principal', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-menustyle', 'flutuante')
  await expect(page.locator('html')).toHaveAttribute('data-items', 'media')
  await expect(page.locator('html')).toHaveAttribute('data-hub', 'degrade')
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-bg').trim())
  expect(bg).toBe('#efedf5')
  if (info.project.name === 'computador') await expect(page.getByRole('button', { name: 'Encolher menu' })).toBeVisible()
})
