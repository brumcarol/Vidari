import type { Page } from '@playwright/test'

/** Tocar numa coisa abre a paginazinha (por cima da página); “Abrir página” leva para a página grande. */
export async function openFullPage(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir página' }).click()
}
