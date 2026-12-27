import { expect, test } from '@playwright/test'

/** 23/12: o topo das páginas muda com o nível e com a escolha em Aparência › Blocos e cartões. */
test('o topo tem três jeitos e a escolha vale no site todo', async ({ page }) => {
  await page.goto('/calendario')
  await expect(page.locator('.topo')).toHaveClass(/is-l1/)
  await page.goto('/explorar/avaliacoes')
  await expect(page.locator('.topo')).toHaveClass(/is-l2/)
  await page.goto('/pilares/financas/compras/mercado')
  await expect(page.locator('.topo')).toHaveClass(/is-l3/)
  await expect(page.locator('html')).toHaveAttribute('data-topo', 'faixa')

  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('main').getByRole('button', { name: 'Blocos, cartões e botões' }).click()
  const pick = page.getByRole('radiogroup', { name: 'Topo das páginas' })
  await expect(pick.getByRole('radio')).toHaveCount(3)
  await pick.getByRole('radio', { name: 'Nome no centro' }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).last().click()
  await expect(page.getByText('Nenhuma mudança')).toBeVisible()
  await page.goto('/habitos')
  await expect(page.locator('html')).toHaveAttribute('data-topo', 'centro')
  await expect(page.getByRole('heading', { level: 1, name: 'Hábitos' })).toBeVisible()
})
