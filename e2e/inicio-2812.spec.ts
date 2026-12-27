import { expect, test } from '@playwright/test'

/** 28/12: a ordem dos números da página inicial e o botão de alargar a página. */
test('números da página inicial mudam de ordem no modo editar, e a ordem fica', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Editar página' }).click()
  const strip = page.getByRole('list', { name: 'Resumo do dia' })
  const names = () => strip.locator('.stat-label').allTextContents()
  await expect.poll(async () => (await names()).length).toBeGreaterThan(2)
  const before = await names()
  await strip.getByRole('button', { name: `Mudar a ordem: ${before[0]}`, exact: true }).press('ArrowRight')
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)])
  await page.waitForTimeout(400)
  await page.reload()
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)])
})

test('o botão de cima alarga a página e volta à largura de sempre', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'no celular a página já ocupa a tela toda')
  await page.goto('/casa')
  const main = page.locator('#conteudo')
  const width = () => main.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--page-w'))
  await expect.poll(width).toBe('1240px')
  await page.getByRole('button', { name: 'Alargar a página' }).click()
  await expect.poll(width).toBe('2400px')
  await page.getByRole('button', { name: 'Estreitar a página' }).click()
  await expect.poll(width).toBe('1240px')
})
