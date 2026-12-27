import { expect, test } from '@playwright/test'
import { homeWith, OLD_BLOCKS } from './home'

/* Pedidos de 09/12: Pendências em Todas, Sem prazo na página principal, Casa por cômodo e por frequência,
   avaliação de livro excluído, + livro do tamanho de uma capa, Avaliações sem abas nas subpáginas e blocos sem faixa no meio. */

test('Pendências abre em Todas, e a página principal filtra Sem prazo', async ({ page }) => {
  await page.goto('/pendencias')
  await page.getByRole('button', { name: /^Nova/ }).first().click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Título').fill('Sem prazo (exemplo)')
  await d.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(page.getByText('Sem prazo (exemplo)').first()).toBeVisible()
  await page.reload()
  // abre direto em Todas (antes a lista abria em Hoje e escondia o que não tinha prazo)
  await expect(page.getByText('Sem prazo (exemplo)').first()).toBeVisible()

  await page.goto('/')
  await homeWith(page, OLD_BLOCKS)
  const seg = page.getByRole('radiogroup', { name: 'Filtrar Pendências' })
  await seg.getByRole('radio', { name: 'Sem prazo' }).click()
  await expect(page.getByText('Sem prazo (exemplo)').first()).toBeVisible()
  await seg.getByRole('radio', { name: 'Hoje' }).click()
  await expect(page.getByText('Sem prazo (exemplo)')).toHaveCount(0)
})

test('Casa: Por cômodo e Por frequência no jeito do Catálogo; a lista agrupa por cômodo', async ({ page }) => {
  await page.goto('/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('button', { name: 'Criar 1 cômodo' }).click()
  await page.getByRole('group', { name: 'Cômodos' }).getByRole('button', { name: /Cozinha · 0/ }).click()
  await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Tarefa').fill('Lavar a louça (exemplo)')
  await d.getByRole('radio', { name: 'Todo dia' }).click()
  await d.getByRole('button', { name: 'Criar tarefa' }).click()
  await expect(page.getByText('Lavar a louça (exemplo)').first()).toBeVisible()

  await page.goto('/casa')
  await page.getByRole('tab', { name: 'Por cômodo' }).click()
  const room = page.getByRole('region', { name: /Cozinha/ })
  await expect(room.locator('.room-block-head')).toBeVisible()
  await page.getByRole('tab', { name: 'Por frequência' }).click()
  const daily = page.getByRole('region', { name: 'Todo dia' })
  await expect(daily.locator('.room-block-head')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Toda semana' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Todo mês' })).toBeVisible()

  await page.getByRole('tab', { name: 'Lista' }).click()
  await page.getByRole('radiogroup', { name: 'Agrupar a lista da casa' }).getByRole('radio', { name: 'Por cômodo' }).click()
  await expect(page.getByRole('region', { name: 'Lista da casa por cômodo' }).getByRole('group', { name: /Cozinha/ })).toBeVisible()
})

test('Avaliação de um livro excluído some; Avaliações geral sem abas nas subpáginas', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const now = new Date().toISOString()
    const r = { id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: null, targetType: 'livro', targetId: crypto.randomUUID(), status: 'feita', rating: 3, feelings: [], answers: { frase: 'Teste apagado (exemplo)' }, aspects: {}, finishedOn: null, links: [] }
    localStorage.setItem('vidari:dev:reviews', JSON.stringify([r]))
  })
  await page.goto('/avaliacoes?aba=escritas')
  await expect(page.getByRole('heading', { level: 1, name: 'Escritas' })).toBeVisible()
  await expect(page.getByRole('tablist', { name: 'Partes das Avaliações' })).toHaveCount(0)
  await expect(page.getByText('Livro excluído')).toHaveCount(0)
  await expect(page.getByText('Teste apagado (exemplo)')).toHaveCount(0)
})

test('Livros: o “+ livro” das Capas fica do tamanho de uma capa', async ({ page }) => {
  await page.goto('/biblioteca/livros')
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do livro').fill('Livro (exemplo)')
  await d.getByRole('button', { name: 'Criar livro' }).click()
  // criar abre a página do livro; voltar para a lista (Capas é a primeira visualização)
  await expect(page.getByRole('heading', { level: 1, name: 'Livro (exemplo)' })).toBeVisible()
  await page.goBack()
  await page.getByRole('tab', { name: 'Capas' }).click()
  const add = page.locator('.book-covers .book-add')
  await expect(add).toBeVisible()
  const w = (await add.boundingBox())!.width
  const cover = (await page.locator('.book-covers > li').first().boundingBox())!.width
  expect(Math.abs(w - cover)).toBeLessThan(2)
})

test('Painéis: o corpo do bloco não encolhe (sem faixa no meio ao rolar)', async ({ page }) => {
  await page.goto('/ouvir')
  const body = page.locator('.hub-blk-body').first()
  await expect(body).toBeVisible()
  expect(await body.evaluate((e) => getComputedStyle(e).flexShrink)).toBe('0')
})

test('Cápsulas coloridas: escolher a cor de uma resposta vale na planilha e na lista; lista Coloridas branca', async ({ page }) => {
  await page.goto('/biblioteca/livros')
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome do livro').fill('Livro (exemplo)')
  await d.getByLabel('Autora').fill('Autora (exemplo)')
  await d.getByRole('button', { name: 'Criar livro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Livro (exemplo)' })).toBeVisible()
  await page.goBack()
  await page.getByRole('tab', { name: 'Planilha' }).click()
  const cap = page.locator('.nt-table .nt-val', { hasText: 'Autora (exemplo)' })
  await expect(cap).toBeVisible()
  await cap.click()
  await page.getByRole('radiogroup', { name: 'Cor de Autora (exemplo)' }).getByRole('radio', { name: 'Cor Verde' }).click()
  await expect(cap).toHaveAttribute('style', /#4e8a6a/)
  await page.keyboard.press('Escape')
  // na Lista Coloridas a linha é branca e a mesma resposta tem a cor escolhida
  await page.getByRole('tab', { name: 'Lista' }).click()
  const row = page.locator('.c-row').first()
  await expect(row).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(row.locator('.nt-val', { hasText: 'Autora (exemplo)' })).toHaveAttribute('style', /#4e8a6a/)
})
