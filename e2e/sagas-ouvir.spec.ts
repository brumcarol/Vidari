import { expect, test } from '@playwright/test'
import { openFullPage } from './peek'

test('Sagas: subpágina com filtros, saga nova com livros da Biblioteca na ordem e a página dela', async ({ page }) => {
  for (const t of ['Livro A (exemplo)', 'Livro B (exemplo)']) {
    await page.goto('/biblioteca/livros')
    await page.getByRole('button', { name: 'Novo livro' }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Nome do livro').fill(t)
    await d.getByLabel('Status').selectOption('lido')
    await d.getByRole('button', { name: 'Criar livro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: t })).toBeVisible()
  }
  await page.goto('/biblioteca/sagas')
  await expect(page.getByRole('heading', { level: 1, name: 'Sagas' })).toBeVisible()
  await page.getByRole('button', { name: 'Nova saga' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome da saga').fill('Saga Nova (exemplo)')
  await d.getByLabel('Quantos livros a saga tem').fill('3')
  const pick = d.getByRole('combobox', { name: 'Pôr um livro da Biblioteca' })
  // rola até os livros: o rodapé fixo da janela pode cobrir o botão
  await pick.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await pick.selectOption({ label: 'Livro A (exemplo)' })
  await d.getByRole('button', { name: 'Pôr', exact: true }).click()
  await pick.selectOption({ label: 'Livro B (exemplo)' })
  await d.getByRole('button', { name: 'Pôr', exact: true }).click()
  await d.getByRole('button', { name: 'Subir Livro B (exemplo)' }).click()
  await d.getByRole('button', { name: 'Criar saga' }).click()

  // abre a página da saga, com B antes de A e um lugar vazio para o 3º
  const saga = page.getByRole('article', { name: 'Saga: Saga Nova (exemplo)' })
  await expect(saga.getByRole('heading', { level: 1, name: 'Saga Nova (exemplo)' })).toBeVisible()
  await expect(saga.getByRole('list', { name: 'Os livros da saga em ordem' }).getByRole('button')).toHaveText([/Livro B/, /Livro A/, /Pôr livro/])
  await saga.getByRole('button', { name: 'Favoritar Saga Nova (exemplo)' }).click()

  // na lista das sagas: filtro Lendo (2 de 3 lidos) e não Completas; o selo diz o próximo
  await page.goto('/biblioteca/sagas')
  const filters = page.getByRole('group', { name: 'Filtrar as sagas' })
  await filters.getByRole('button', { name: /^Completas/ }).click()
  await expect(page.getByRole('button', { name: 'Abrir Saga Nova (exemplo)' })).toHaveCount(0)
  await filters.getByRole('button', { name: /^Lendo/ }).click()
  await expect(page.getByRole('button', { name: 'Abrir Saga Nova (exemplo)' })).toBeVisible()
  await expect(page.getByText('Lendo · próximo: nº 3').first()).toBeVisible()

  // tocar abre a paginazinha; “Abrir página” leva para a página grande
  await page.getByRole('button', { name: 'Abrir Saga Nova (exemplo)' }).click()
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Saga Nova (exemplo)' })).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('2 de 3 lidos')
  await openFullPage(page)

  // com 2 livros (os dois lidos), ela fica completa e a avaliação abre; aparece nas Avaliações da Biblioteca
  await saga.getByRole('button', { name: 'Editar a saga' }).click()
  await page.getByRole('dialog').getByLabel('Quantos livros a saga tem').fill('2')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await saga.getByRole('button', { name: 'Escrever avaliação da saga' }).click()
  const w = page.getByRole('dialog')
  await w.getByRole('button', { name: /Etapa \d+: Primeira impressão/ }).click()
  await w.getByLabel('Em uma frase: o que achou?', { exact: true }).fill('Saga linda.')
  await w.getByRole('button', { name: /Etapa \d+: Fechamento/ }).click()
  await w.getByRole('button', { name: 'Concluir avaliação' }).click()
  await expect(saga.getByRole('region', { name: 'Minha avaliação da saga' }).getByText('Saga linda.')).toBeVisible()
  await page.goto('/biblioteca/avaliacoes')
  await page.getByRole('tablist', { name: 'Partes das Avaliações' }).getByRole('tab', { name: /^Escritas/ }).click()
  await expect(page.getByRole('region', { name: 'Escritas' }).getByText('Saga Nova (exemplo)').first()).toBeVisible()
})

test('Álbum: colar a lista de músicas com a duração, total, mudar a ordem, letra e pôr na playlist', async ({ page }) => {
  await page.goto('/ouvir/musica?aba=playlists')
  await page.getByRole('button', { name: 'Nova playlist' }).click()
  await page.getByRole('dialog').getByLabel('Nome da playlist').fill('Lista (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Criar playlist' }).click()
  await page.goto('/ouvir/musica?aba=albuns')
  await page.getByRole('button', { name: 'Novo álbum' }).click()
  await page.getByRole('dialog').getByLabel('Nome do álbum').fill('Disco Colado (exemplo)')
  await page.getByRole('dialog').getByLabel('Artista ou banda').fill('Banda (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr álbum' }).click()
  await page.getByRole('list', { name: 'Álbuns' }).getByRole('button', { name: /^Disco Colado/ }).click()
  await openFullPage(page)

  await page.getByRole('button', { name: 'Colar a lista de músicas' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('A lista, uma música por linha').fill('1. Primeira 3:00\n2. Segunda (4:30)\n3 - Terceira\n4. Quarta 2:30\n5. Quinta 1:00\n6. Sexta 1:00\n7. Sétima 1:00')
  await expect(d.getByText('Vão entrar 7 músicas')).toBeVisible()
  await d.getByRole('button', { name: 'Pôr 7 músicas' }).click()
  const list = page.getByRole('list', { name: 'Músicas' })
  await expect(list.getByRole('listitem')).toHaveCount(7)
  await expect(list.getByRole('listitem').first()).toContainText('3:00')
  await expect(page.locator('.bk-hero')).toContainText('7 músicas · 13 min')

  // mudar a ordem e favoritar
  await list.getByRole('button', { name: 'Subir Segunda' }).click()
  await expect(list.getByRole('listitem').first()).toContainText('Segunda')
  await list.getByRole('button', { name: 'Favoritar Terceira' }).click()
  await expect(list.getByRole('button', { name: 'Tirar Terceira das favoritas' })).toHaveAttribute('aria-pressed', 'true')
  await list.getByRole('combobox', { name: 'Pôr Quarta numa playlist' }).selectOption({ label: 'Lista (exemplo)' })
  await expect(list.getByRole('listitem').nth(3)).toContainText('em “Lista (exemplo)”')

  // no cartão Discos: 5 músicas e “+ 2 músicas”
  await page.goto('/ouvir/musica?aba=albuns')
  const card = page.getByRole('list', { name: 'Músicas de Disco Colado (exemplo)' })
  await expect(card.getByRole('listitem')).toHaveCount(6)
  await expect(card.getByRole('listitem').first()).toContainText('Segunda')
  await expect(card).toContainText('+ 2 músicas · abrir o álbum')

  // a letra fica na música, na aba Letra e notas
  await page.goto('/ouvir/musica')
  await page.getByRole('list', { name: 'Músicas' }).getByRole('button', { name: 'Quarta', exact: true }).click()
  await openFullPage(page)
  await expect(page.locator('.bk-hero')).toContainText('Música · 2:30')
  await page.getByRole('tab', { name: 'Letra e notas' }).click()
  await page.getByRole('textbox', { name: 'Letra' }).fill('Um verso (exemplo)')
  await page.getByRole('tab', { name: 'Sobre' }).click()
  await expect(page.getByText('Um verso (exemplo)')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Músicas de Disco Colado (exemplo)' }).getByRole('button', { name: /^Quarta/ })).toHaveAttribute('aria-current', 'true')
})

test('Avaliação antiga do álbum passa sozinha para a avaliação guiada', async ({ page }) => {
  await page.goto('/')
  const albumId = '11111111-1111-4111-8111-111111111111'
  await page.evaluate((albumId) => {
    const now = new Date().toISOString()
    const base = { createdAt: now, updatedAt: now, deletedAt: null }
    localStorage.setItem('vidari:dev:music_albums', JSON.stringify([{ ...base, id: albumId, title: 'Antigo (exemplo)', artist: null, year: null, cover: null, url: null, genreIds: [], moods: [], notes: null, rating: 4, favorite: false, position: 0 }]))
    localStorage.setItem('vidari:dev:preferences', JSON.stringify([{ ...base, id: '22222222-2222-4222-8222-222222222222', key: `avaliacao:album:${albumId}`, data: { phrase: 'Frase antiga (exemplo)', favorite: 'A segunda', felt: '', moment: '', feelings: ['leve'], links: [] } }]))
  }, albumId)
  await page.goto('/ouvir/avaliacoes')
  await page.getByRole('tablist', { name: 'Partes das Avaliações' }).getByRole('tab', { name: /^Escritas/ }).click()
  await expect(page.getByRole('region', { name: 'Escritas' })).toContainText('Antigo (exemplo)')
  await page.goto(`/ver/album/${albumId}?aba=avaliacao`)
  await expect(page.getByRole('main').getByText('Frase antiga (exemplo)').first()).toBeVisible()
  await expect(page.getByRole('main').getByText('A segunda').first()).toBeVisible()
})
