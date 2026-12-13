import { expect, test, type Page } from '@playwright/test'

/** Visualizações especiais de cada módulo (3.13), com dados guardados direto no modo local, todos marcados “(exemplo)”. */
async function seed(page: Page, data: Record<string, unknown[]>) {
  await page.goto('/')
  await page.evaluate((data) => {
    const now = new Date().toISOString()
    for (const [k, rows] of Object.entries(data)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(rows.map((r) => ({ createdAt: now, updatedAt: now, deletedAt: null, ...(r as object) }))))
  }, data)
}
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

test('Séries › Temporadas: o andamento de cada temporada e o check do próximo episódio', async ({ page }) => {
  const ep = (s: number, n: number, watched: boolean) => ({ id: `e${s}-${n}`, number: n, watched })
  await seed(page, {
    titles: [
      {
        id: id(1),
        kind: 'serie',
        title: 'Série (exemplo)',
        status: 'assistindo',
        genreIds: [],
        seasons: [
          { id: 's1', number: 1, episodes: [ep(1, 1, true), ep(1, 2, true)] },
          { id: 's2', number: 2, episodes: [ep(2, 1, true), ep(2, 2, false), ep(2, 3, false)] },
        ],
        characters: [],
        soundtrack: [],
        favorites: [],
        position: 0,
      },
    ],
  })
  await page.goto('/assistir/series')
  await expect(page.getByRole('tab', { name: 'Temporadas' })).toHaveAttribute('aria-selected', 'true')
  const card = page.getByRole('article', { name: 'Série (exemplo)' })
  await expect(card.getByRole('listitem', { name: 'Temporada 1: 2 de 2 episódios' })).toBeVisible()
  await expect(card.getByRole('listitem', { name: 'Temporada 2: 1 de 3 episódios' })).toBeVisible()
  await expect(card).toContainText('A seguir: T2 E2')
  await card.getByRole('button', { name: 'Marcar T2 E2 de Série (exemplo) como visto' }).click()
  await expect(card.getByRole('listitem', { name: 'Temporada 2: 2 de 3 episódios' })).toBeVisible()
  await expect(card).toContainText('A seguir: T2 E3')
  await card.getByRole('button', { name: 'Favoritar Série (exemplo)' }).click()
  await expect(card.getByRole('button', { name: 'Tirar Série (exemplo) dos favoritos' })).toBeVisible()
})

test('Sagas › Ordem de leitura e Álbuns › Por ano', async ({ page }) => {
  const book = (n: number, title: string, status: string, order: number) => ({ id: id(n), title, author: 'Autora (exemplo)', status, spine: {}, genreIds: [], shelfPose: 'em_pe', quotes: [], readingLog: [], position: n, sagaId: id(10), seriesOrder: order })
  await seed(page, {
    sagas: [{ id: id(10), name: 'Saga (exemplo)', author: 'Autora (exemplo)', totalBooks: 4, links: [], favorite: false, position: 0 }],
    books: [book(11, 'Um (exemplo)', 'lido', 1), book(12, 'Dois (exemplo)', 'quero', 2), book(13, 'Três (exemplo)', 'quero', 3)],
    music_albums: [
      { id: id(20), title: 'Novo (exemplo)', artist: 'Banda (exemplo)', year: 2024, genreIds: [], moods: [], favorite: false, position: 0 },
      { id: id(21), title: 'Antigo (exemplo)', artist: 'Banda (exemplo)', year: 1999, genreIds: [], moods: [], favorite: false, position: 1 },
    ],
  })
  await page.goto('/biblioteca/sagas')
  await page.getByRole('tab', { name: 'Ordem de leitura' }).click()
  const books = page.getByRole('list', { name: 'Livros de Saga (exemplo), em ordem' })
  await expect(books.getByRole('button')).toHaveText([/Um \(exemplo\)\s*Lido/, /Dois \(exemplo\)\s*próximo/, /Três \(exemplo\)\s*Quero ler/])
  await expect(books.getByRole('listitem', { name: 'Volume 4: ainda não está na Biblioteca' })).toBeVisible()
  await expect(page.getByRole('listitem', { name: 'Saga (exemplo)' })).toContainText('1 de 4 lidos')

  await page.goto('/ouvir/musica?aba=albuns')
  await page.getByRole('tab', { name: 'Por ano' }).click()
  await expect(page.getByRole('region', { name: /^Álbuns de / })).toHaveCount(2)
  await expect(page.getByRole('region', { name: /^Álbuns de / }).first()).toHaveAccessibleName('Álbuns de 2024')
  await page.getByRole('region', { name: 'Álbuns de 1999' }).getByRole('button', { name: 'Favoritar Antigo (exemplo)' }).click()
  await page.getByRole('tab', { name: 'Discos' }).click()
  await expect(page.getByRole('button', { name: 'Tirar Antigo (exemplo) dos favoritos' })).toBeVisible()
})
