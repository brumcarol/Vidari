import { expect, test, type Page } from '@playwright/test'

/** Ordem (3.14): a ordem das abas de visualização e a “Minha ordem” das Sagas e dos Gêneros, guardadas depois de recarregar. */
async function seed(page: Page, data: Record<string, unknown[]>) {
  await page.goto('/')
  await page.evaluate((data) => {
    const now = new Date().toISOString()
    for (const [k, rows] of Object.entries(data)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(rows.map((r) => ({ createdAt: now, updatedAt: now, deletedAt: null, ...(r as object) }))))
  }, data)
}
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const saga = (n: number, name: string) => ({ id: id(n), name, author: null, totalBooks: 2, links: [], favorite: false, position: n })

test('Ordem das abas: o ⋮⋮ no olho muda só as abas (não a ordem das coisas) e fica guardada', async ({ page }) => {
  await seed(page, { sagas: [saga(1, 'Alfa (exemplo)'), saga(2, 'Beta (exemplo)')] })
  await page.goto('/biblioteca/sagas')
  const tabs = page.getByRole('tablist', { name: 'Visualização das sagas' }).getByRole('tab')
  await expect(tabs).toHaveText(['Coleções', 'Ordem de leitura', 'Lista', 'Planilha'])
  const before = await page.getByRole('list', { name: 'Sagas' }).getByRole('listitem').allTextContents()
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  const order = page.getByRole('list', { name: 'Ordem das abas' })
  await order.getByRole('button', { name: 'Mudar a ordem: Planilha' }).focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')
  await expect(tabs).toHaveText(['Planilha', 'Coleções', 'Ordem de leitura', 'Lista'])
  await page.reload()
  await expect(tabs).toHaveText(['Planilha', 'Coleções', 'Ordem de leitura', 'Lista'])
  // a primeira aba abre sozinha, e as sagas continuam na mesma ordem
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: 'Coleções' }).click()
  await expect(page.getByRole('list', { name: 'Sagas' }).getByRole('listitem')).toHaveText(before)
})

test('Minha ordem nas Sagas: o ⋮⋮ das Coleções vale na Lista e fica guardado', async ({ page }) => {
  await seed(page, { sagas: [saga(1, 'Alfa (exemplo)'), saga(2, 'Beta (exemplo)')] })
  await page.goto('/biblioteca/sagas')
  const cards = page.getByRole('list', { name: 'Sagas' }).getByRole('listitem')
  await expect(cards.first()).toContainText('Alfa (exemplo)')
  await page.getByRole('button', { name: 'Mudar a ordem: Beta (exemplo)' }).focus()
  await page.keyboard.press('ArrowUp')
  await expect(cards.first()).toContainText('Beta (exemplo)')
  await page.reload()
  await expect(cards.first()).toContainText('Beta (exemplo)')
  await page.getByRole('tab', { name: 'Lista' }).click()
  await expect(page.getByRole('list', { name: 'Sagas' }).getByRole('listitem').first()).toContainText('Beta (exemplo)')
})

test('Minha ordem nos Gêneros: o ⋮⋮ dos cartões fica guardado', async ({ page }) => {
  const g = (n: number, name: string) => ({ id: id(n), name, parentId: null, appliesTo: ['filme'], vibe: [], refs: [], answers: {}, music: [], favorite: false, position: n })
  await seed(page, { genres: [g(1, 'Aventura (exemplo)'), g(2, 'Comédia (exemplo)')] })
  await page.goto('/generos/filmes-series-e-livros')
  const cards = page.getByRole('list', { name: 'Gêneros de filmes, séries e livros' }).getByRole('listitem')
  await expect(cards.first()).toContainText('Aventura (exemplo)')
  await page.getByRole('button', { name: 'Mudar a ordem: Comédia (exemplo)' }).focus()
  await page.keyboard.press('ArrowUp')
  await expect(cards.first()).toContainText('Comédia (exemplo)')
  await page.reload()
  await expect(cards.first()).toContainText('Comédia (exemplo)')
})
