import { expect, test } from '@playwright/test'

test('abre o Dashboard sem erros e sem rolagem lateral', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Agenda de hoje')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('todas as páginas do menu têm rota', async ({ page }) => {
  for (const path of ['/caixa-de-entrada', '/calendario', '/habitos', '/pendencias', '/casa', '/metas-e-projetos', '/mercado-e-cardapio', '/wishlist', '/explorar', '/inspiracoes', '/assistir', '/hobbies', '/biblioteca', '/generos', '/pilares/financas', '/pilares/saude', '/pilares/estudos', '/pilares/espiritualidade', '/pilares/beleza', '/cofre', '/configuracoes', '/guia', '/ajuda']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Página não encontrada')).toHaveCount(0)
  }
})

test('concluir tarefa no Dashboard persiste depois de recarregar', async ({ page }) => {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/')
  const box = page.getByRole('checkbox', { name: /Concluir: Marcar exame/ })
  await box.click()
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await expect(page.getByRole('checkbox', { name: /Concluir: Marcar exame/ })).toHaveAttribute('aria-checked', 'true')
})

test('personalização por página não afeta as outras', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia&pagina=estudos')
  await page.getByRole('tab', { name: 'Paletas' }).click()
  await page.getByRole('button', { name: /Jardim botânico/ }).click()
  await page.getByRole('button', { name: 'Aplicar…' }).click()
  await page.getByLabel(/Somente a página atual/).check()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const brand = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-brand').trim())
  await page.goto('/pilares/estudos')
  await expect.poll(brand).toBe('#3f6e52')
  await page.goto('/pilares/saude')
  await page.waitForLoadState('networkidle')
  await expect.poll(brand).toBe('#b04a82')
  // as cores dos pilares continuam as mesmas
  const pillar = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-pillar-beleza').trim())
  expect(pillar).toBe('#c23e74')
})
