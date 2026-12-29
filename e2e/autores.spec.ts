import { expect, test } from '@playwright/test'

const now = new Date().toISOString()
const book = (n: number, title: string, author: string, extra = {}) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, title, author, status: 'lido', spine: {}, genreIds: [], quotes: [], readingLog: [], readLog: [], position: n, createdAt: now, updatedAt: now, ...extra })

test('Autores: cadastrar pelos livros, paginazinha, lateral, página grande e parecidos', async ({ page }) => {
  await page.goto('/biblioteca')
  await page.evaluate((xs) => localStorage.setItem('vidari:dev:books', JSON.stringify(xs)), [
    book(1, 'O jardim (exemplo)', 'Ana Vale (exemplo)', { rating: 5, quotes: [{ id: 'q1', text: 'Uma frase guardada (exemplo)', page: '12' }] }),
    book(2, 'As ervas (exemplo)', 'Ana Vale (exemplo)', { rating: 4, status: 'quero' }),
    book(3, 'As cartas (exemplo)', 'Rui Prado (exemplo)'),
  ])
  await page.goto('/biblioteca/autores')
  const add = page.getByRole('region', { name: 'Já estão nos seus livros' })
  await add.getByRole('button', { name: 'Cadastrar Ana Vale (exemplo)' }).click()
  await add.getByRole('button', { name: 'Cadastrar Rui Prado (exemplo)' }).click()
  await expect(add).toHaveCount(0)
  const all = page.getByRole('region', { name: 'Todos os autores' })
  await expect(all.getByRole('button', { name: 'Abrir Ana Vale (exemplo)' })).toContainText('2 livros')
  await all.getByRole('button', { name: /Favorit.*Ana Vale \(exemplo\)/ }).click()
  await expect(page.getByRole('region', { name: 'Favoritos' })).toContainText('Ana Vale (exemplo)')
  // a paginazinha, com a estante, e daí a página grande
  await all.getByRole('button', { name: 'Abrir Ana Vale (exemplo)' }).click()
  const mini = page.getByRole('dialog')
  await expect(mini).toContainText('2 livros na sua Biblioteca, 1 lido')
  await mini.getByRole('button', { name: 'Abrir página' }).click()
  await expect(page).toHaveURL(/\/ver\/autor\//)
  const main = page.getByRole('main')
  await expect(main.getByText('4,5')).toBeVisible()
  await expect(main.getByText('“Uma frase guardada (exemplo)”')).toBeVisible()
  await main.getByRole('button', { name: /^Ligar autor parecido/ }).click()
  await page.locator('[data-radix-popper-content-wrapper]').getByText('Rui Prado (exemplo)').click()
  // vale dos dois lados
  await main.getByRole('button', { name: 'Rui Prado (exemplo)', exact: true }).click()
  const other = page.getByRole('dialog').getByRole('button', { name: 'Abrir página' })
  if (await other.isVisible().catch(() => false)) await other.click()
  await expect(page.getByRole('main').getByRole('button', { name: 'Ana Vale (exemplo)', exact: true })).toBeVisible()
})
