import { expect, test, type Page } from '@playwright/test'

/** “Ao tocar, abrir:” (22/12): paginazinha, página lateral ou página grande, escolhido no olho de cada página. */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}
const place = (page: Page) => page.getByRole('main').getByText('Museu de arte (exemplo)').first()

test('Abrir as coisas: paginazinha, lateral pelo botão, e a escolha do olho', async ({ page }) => {
  await withDemo(page)
  await page.goto('/explorar')
  // padrão: a paginazinha, com “Lateral” e “Abrir página”
  await place(page).click()
  const mini = page.getByRole('dialog', { name: 'Paginazinha' })
  await expect(mini.getByRole('heading', { name: 'Museu de arte (exemplo)' })).toBeVisible()
  await mini.getByRole('button', { name: 'Lateral' }).click()
  const side = page.getByRole('dialog', { name: 'Página lateral' })
  await expect(side.getByRole('heading', { name: 'Museu de arte (exemplo)' })).toBeVisible()
  // o Editar abre a janela de sempre, no centro (a lateral é só para ver)
  await side.locator('[data-edit]').first().click()
  await expect(page.locator('.dialog-content:not(.dialog-side) form')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  // no olho: “Ao tocar, abrir: Página lateral” fica guardado para esta página
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('radiogroup', { name: 'Ao tocar, abrir' }).getByRole('radio', { name: 'Página lateral' }).click()
  await page.keyboard.press('Escape')
  await place(page).click()
  await expect(page.getByRole('dialog', { name: 'Página lateral' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Página lateral' }).getByRole('button', { name: 'Abrir a página grande' }).click()
  await expect(page).toHaveURL(/\/ver\/lugar\//)

  // “Página grande”: vai direto
  await page.goto('/explorar')
  await page.getByRole('button', { name: 'Escolher as visualizações desta página' }).click()
  await page.getByRole('radiogroup', { name: 'Ao tocar, abrir' }).getByRole('radio', { name: 'Página grande' }).click()
  await page.keyboard.press('Escape')
  await place(page).click()
  await expect(page).toHaveURL(/\/ver\/lugar\//)
  await expect(page.getByRole('heading', { level: 1, name: 'Museu de arte (exemplo)' })).toBeVisible()
})

test('Abrir as coisas: a paleta da Identidade Visual abre para ver; Editar abre o editor', async ({ page }) => {
  await page.goto('/pilares/beleza/identidade-visual?parte=biblioteca&aba=paletas')
  await page.getByRole('button', { name: /Nova paleta/ }).first().click()
  await expect(page.getByRole('button', { name: 'Todas as paletas' })).toBeVisible()
  await page.goto('/pilares/beleza/identidade-visual?parte=biblioteca&aba=paletas')
  await page.locator('.vi-pal-open').first().click()
  const mini = page.getByRole('dialog', { name: 'Paginazinha' })
  await expect(mini.getByText('Identidade Visual · Paleta')).toBeVisible()
  await mini.locator('[data-edit]').click()
  await expect(page).toHaveURL(/id=/)
  await expect(page.getByRole('dialog', { name: 'Paginazinha' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Todas as paletas' })).toBeVisible()
})

test('janela de cadastrar: “+ outro depois” fica aberta e limpa; “Criar e abrir” abre a paginazinha', async ({ page }) => {
  await page.goto('/habitos')
  await page.getByRole('button', { name: /Novo hábito/ }).first().click()
  const d = page.getByRole('dialog', { name: 'Novo hábito' })
  await d.getByLabel('Nome').fill('Beber água (exemplo)')
  await d.getByLabel('criar outro depois').check()
  await d.getByRole('button', { name: 'Criar hábito' }).click()
  await expect(d).toBeVisible()
  await expect(d.getByLabel('Nome')).toHaveValue('')
  await expect(d.getByLabel('criar outro depois')).toBeChecked()
  await d.getByLabel('Nome').fill('Alongar (exemplo)')
  await d.getByRole('button', { name: 'Criar e abrir' }).click()
  await expect(page.getByRole('dialog').filter({ hasText: 'Alongar (exemplo)' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo hábito' })).toHaveCount(0)
})
