import { expect, test, type Page } from '@playwright/test'

/** Revisão de 08/12: Casa, Para escrever, Álbuns e uma busca só por página. */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}

test('Casa: Resumo com Hoje, Esta semana e Este mês; a frequência aparece em cada tarefa', async ({ page }) => {
  await withDemo(page)
  await page.goto('/casa')
  for (const name of ['Hoje na casa', 'Esta semana', 'Este mês']) await expect(page.getByRole('region', { name })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Esta semana' }).getByRole('list', { name: 'Tarefas da semana' })).toContainText('Limpar o fogão (exemplo)')
  await expect(page.getByRole('region', { name: 'Hoje na casa' }).locator('.freq-tag', { hasText: 'diária' }).first()).toBeVisible()
  // Rotina da casa: o ⋮⋮ para mudar a ordem
  await page.goto('/casa/rotina')
  await expect(page.getByRole('button', { name: 'Mudar a ordem: Lavar a louça (exemplo)' })).toBeVisible()
})

test('Avaliações: Para escrever com filtros e visualizações; cartões das outras avaliações na geral', async ({ page }) => {
  await withDemo(page)
  await page.goto('/avaliacoes')
  await expect(page.getByRole('navigation', { name: 'Avaliações de cada página' }).getByRole('button', { name: /Explorar/ })).toBeVisible()
  await page.goto('/avaliacoes?aba=escrever')
  await expect(page.getByRole('combobox', { name: 'Estado:' })).toBeVisible()
  await page.getByRole('tab', { name: 'Cartões' }).click()
  await expect(page.getByRole('region', { name: 'Para escrever' }).getByRole('button', { name: 'Escrever' })).toBeVisible()
  // uma busca só (a da página), sem a busca da tabela
  await page.getByRole('tab', { name: 'Tabela' }).click()
  await expect(page.getByRole('searchbox')).toHaveCount(1)
})

test('Álbum: pôr música nova, escolher das músicas e o botão Avaliar', async ({ page }) => {
  await page.goto('/ouvir/musica?aba=musicas')
  await page.getByRole('button', { name: 'Pôr música' }).click()
  await page.getByRole('dialog').getByLabel('Nome da música').fill('Solta (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr música' }).click()
  await page.goto('/ouvir/musica?aba=albuns')
  await page.getByRole('button', { name: 'Pôr álbum' }).click()
  await page.getByRole('dialog').getByLabel('Nome do álbum').fill('Disco (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr álbum' }).click()
  await page.getByRole('button', { name: 'Avaliar: Disco (exemplo)' }).click()
  await expect(page).toHaveURL(/\/ver\/album\/.*aba=avaliacao/)
  await expect(page.getByRole('group', { name: 'Nota do álbum' })).toBeVisible()
  await page.getByRole('tab', { name: 'Músicas' }).click()
  await page.getByRole('button', { name: 'Escolher das minhas músicas' }).click()
  await page.getByRole('checkbox', { name: /Solta \(exemplo\)/ }).check()
  await expect(page.getByRole('list', { name: 'Músicas' }).first()).toContainText('Solta (exemplo)')
  await page.getByRole('button', { name: 'Nova música' }).click()
  await page.getByRole('dialog').getByLabel('Nome da música').fill('Nova (exemplo)')
  await page.getByRole('dialog').getByRole('button', { name: 'Pôr música' }).click()
  await expect(page.getByRole('list', { name: 'Músicas' }).first()).toContainText('Nova (exemplo)')
})

test('Lista padrão e editar pela cápsula: Pendências Notion com a barra; status muda com um toque', async ({ page }) => {
  await withDemo(page)
  await page.goto('/pendencias')
  await page.getByRole('group', { name: 'Jeito da lista' }).getByRole('button', { name: 'Notion' }).click()
  await expect(page.getByRole('button', { name: /^Classificar/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Agrupar/ })).toBeVisible()
  await expect(page.locator('.nt-foot')).toContainText('pendência')
  // Explorar: a cápsula “Quero conhecer” troca o status ali mesmo
  await page.goto('/explorar')
  await page.getByRole('button', { name: /^Status de Café com jardim \(exemplo\)/ }).first().click()
  await page.getByRole('menuitemradio', { name: 'Visitado' }).click()
  // sai de “Quero conhecer” e aparece em Visitados
  await expect(page.getByRole('button', { name: /^Status de Café com jardim \(exemplo\)/ })).toHaveCount(0)
})
