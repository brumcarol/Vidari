import { expect, test, type Page } from '@playwright/test'

/** Lápis → janela de editar (a paginazinha fica escondida por trás) e fecha tudo junto; Lista Notion; cor do menu. */
async function withDemo(page: Page) {
  await page.goto('/sistema?aba=configuracoes&secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
}

test('lápis: abre direto a janela de editar, a paginazinha fica escondida, e fechar fecha tudo', async ({ page }) => {
  await withDemo(page)
  await page.goto('/pendencias')
  const name = 'Revisar orçamento do mês (exemplo)'
  await page.getByRole('button', { name: `Editar: ${name}`, exact: true }).first().click()
  const peek = page.getByRole('dialog', { name: 'Paginazinha' })
  const edit = page.getByRole('dialog').filter({ hasNot: page.locator('.peek-sheet') }).last()
  await expect(edit).toBeVisible()
  await expect(edit.getByRole('textbox').first()).toHaveValue(name)
  // a paginazinha existe por trás, mas escondida
  await expect(page.locator('.peek-sheet.is-peek-hidden')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(peek).toHaveCount(0)
  await expect(page).toHaveURL(/\/pendencias/)
})

test('Lista: troca entre linhas coloridas e o jeito Notion, e a escolha fica guardada', async ({ page }) => {
  await withDemo(page)
  await page.goto('/casa')
  await page.getByRole('tab', { name: 'Lista' }).click()
  await expect(page.getByRole('region', { name: 'Lista da casa' })).toBeVisible()
  const style = page.getByRole('group', { name: 'Jeito da lista' })
  await style.getByRole('button', { name: 'Notion' }).click()
  await expect(page.getByRole('list', { name: 'Lista', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Lista da casa' })).toHaveCount(0)
  await page.reload()
  await page.getByRole('tab', { name: 'Lista' }).click()
  await expect(page.getByRole('group', { name: 'Jeito da lista' }).getByRole('button', { name: 'Notion' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('group', { name: 'Jeito da lista' }).getByRole('button', { name: 'Coloridas' }).click()
  await expect(page.getByRole('region', { name: 'Lista da casa' })).toBeVisible()
})

test('Aparência › Menu: cor do menu Branco, Lavanda, Escuro ou Cor livre', async ({ page }) => {
  await page.goto('/sistema?aba=aparencia')
  await page.getByRole('tab', { name: 'Menu', exact: true }).click()
  const tone = page.getByRole('radiogroup', { name: 'Cor do menu' })
  await expect(tone.getByRole('radio', { name: 'Branco' })).toHaveAttribute('aria-checked', 'true')
  await tone.getByRole('radio', { name: 'Escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-menutone', 'escuro')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-menutone', 'escuro')
})
