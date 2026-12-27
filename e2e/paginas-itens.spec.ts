import { expect, test, type Page } from '@playwright/test'
import { openFullPage } from './peek'
import { homeWith, OLD_BLOCKS } from './home'

/** As páginas completas de cada coisa (abrem no lugar da página, com “← Voltar” e endereço próprio). */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}

test('Tarefa da casa: abre a página, marca feito hoje e volta', async ({ page }) => {
  await withDemo(page)
  await page.goto('/casa/catalogo')
  await page.getByRole('button', { name: 'Lavar a louça (exemplo)', exact: true }).first().click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/casa\//)
  const art = page.getByRole('article', { name: 'Tarefa da casa: Lavar a louça (exemplo)' })
  await expect(art.getByRole('heading', { level: 1, name: 'Lavar a louça (exemplo)' })).toBeVisible()
  await art.getByRole('checkbox', { name: 'Feito hoje' }).click()
  await expect(art.getByRole('checkbox', { name: 'Feito hoje' })).toBeChecked()
  await art.getByRole('tab', { name: 'Dias feitos' }).click()
  await expect(art.getByText('feito ✓').first()).toBeVisible()
  await art.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/\/casa\/catalogo/)
})

test('Álbum: página com as músicas e a avaliação dentro; música e playlist também', async ({ page }) => {
  await page.goto('/ouvir/musica?aba=albuns')
  await page.getByRole('button', { name: 'Pôr álbum' }).click()
  await page.getByRole('dialog').getByLabel('Nome do álbum').fill('Disco (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr álbum' }).click()
  await page.goto('/ouvir/musica?aba=musicas')
  await page.getByRole('button', { name: 'Pôr música' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome da música').fill('Faixa (exemplo)')
  await d.getByLabel('Álbum').selectOption({ label: 'Disco (exemplo)' })
  await d.getByLabel('Notinha').fill('uma linha da letra')
  await d.getByRole('button', { name: 'Pôr música' }).click()

  // a música abre a página dela, com a letra e o álbum
  await page.getByRole('list', { name: 'Músicas' }).getByRole('button', { name: 'Faixa (exemplo)', exact: true }).click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/musica\//)
  await expect(page.getByRole('heading', { level: 1, name: 'Faixa (exemplo)' })).toBeVisible()
  await expect(page.getByText('uma linha da letra')).toBeVisible()
  await page.getByRole('button', { name: 'Disco (exemplo)', exact: true }).click()
  await openFullPage(page)

  // o álbum: a avaliação guiada (igual às outras), com nota, frase e sentimentos
  await expect(page).toHaveURL(/\/ver\/album\//)
  await expect(page.getByRole('list', { name: 'Músicas' })).toContainText('Faixa (exemplo)')
  await page.locator('.bk-hero').getByRole('button', { name: 'Escrever avaliação' }).click()
  const w = page.getByRole('dialog')
  await w.getByRole('button', { name: /Etapa \d+: Primeira impressão/ }).click()
  await w.getByRole('group', { name: 'Sua nota' }).getByRole('button', { name: '5 estrelas' }).click()
  await w.getByLabel('Em uma frase: o que achou do álbum?', { exact: true }).fill('Para ouvir inteiro.')
  await w.getByRole('button', { name: /Etapa \d+: Como te fez sentir/ }).click()
  await w.getByRole('button', { name: 'nostálgica' }).click()
  await w.getByRole('button', { name: /Etapa \d+: Fechamento/ }).click()
  await w.getByRole('button', { name: 'Concluir avaliação' }).click()
  const mine = page.getByRole('region', { name: 'Minha avaliação' })
  await expect(mine.getByText('Para ouvir inteiro.')).toBeVisible()
  await page.getByRole('tab', { name: 'Avaliação completa' }).click()
  await expect(page.getByRole('main').getByText('nostálgica').first()).toBeVisible()
  // a nota vai também para o álbum
  await expect(page.locator('.bk-hero').getByRole('img', { name: 'nota 5 de 5' })).toBeVisible()
})

test('Wishlist e Inspirações: o item abre a página dele', async ({ page }) => {
  await withDemo(page)
  await page.goto('/inspiracoes')
  await page.getByRole('list', { name: 'Categorias' }).getByRole('button', { name: 'Abrir Cabelo (exemplo)', exact: true }).click()
  await page.getByRole('region', { name: 'Penteados (exemplo)' }).getByRole('button', { name: 'Penteados (exemplo)', exact: true }).click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/inspiracao\//)
  const art = page.getByRole('article', { name: 'Inspiração: Penteados (exemplo)' })
  await expect(art.getByRole('region', { name: 'Links' }).getByRole('link').first()).toBeVisible()
  await art.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/\/inspiracoes/)
})

test('Hábito: a página mostra a semana e o mapa do ano', async ({ page }) => {
  await withDemo(page)
  await page.goto('/')
  await homeWith(page, OLD_BLOCKS)
  await page.locator('section.card', { has: page.getByRole('heading', { name: 'Hábitos' }) }).getByRole('button', { name: 'Beber 2 L de água (exemplo)', exact: true }).first().click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/habito\//)
  const art = page.getByRole('article', { name: 'Hábito: Beber 2 L de água (exemplo)' })
  await expect(art.getByRole('list', { name: 'Esta semana' }).getByRole('listitem')).toHaveCount(7)
  await expect(art.getByRole('img', { name: /^Últimos 12 meses de Beber 2 L de água \(exemplo\): \d+ dias? feitos?/ })).toBeVisible()
})

test('Página principal: o título grande das páginas não vaza para as tarefas dos blocos', async ({ page }) => {
  await withDemo(page)
  await page.goto('/')
  await homeWith(page, OLD_BLOCKS)
  const title = page.locator('section.card', { has: page.getByRole('heading', { name: 'Pendências' }) }).getByText('Marcar exame (exemplo)')
  await expect(title).toBeVisible()
  expect(await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThan(18)
})
