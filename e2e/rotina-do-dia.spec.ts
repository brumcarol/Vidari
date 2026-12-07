import { expect, test } from '@playwright/test'

/** Rotina do dia (Calendário › Diária): barra de progresso, linha do “agora”, mudar de período segurando o ⋮⋮ e a contagem na Semanal. */
const todayBR = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

test('rotina do dia: progresso, “agora” e mudar o que não tem horário de período', async ({ page }) => {
  await page.goto('/sistema?aba=configuracoes&secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(`/calendario?visao=dia&data=${todayBR()}`)

  const bar = page.getByRole('progressbar', { name: 'Feitas do dia' })
  await expect(bar).toHaveAttribute('aria-valuenow', '0')
  await page.getByRole('checkbox', { name: 'Concluir: Regar as plantas (exemplo)' }).check()
  await expect(bar).toHaveAttribute('aria-valuenow', '1')
  await expect(page.locator('.day-now')).toHaveCount(1)
  await expect(page.locator('.day-now')).toContainText('agora ·')

  // “Lavar a louça” (da Casa, à noite) sobe com a seta ↑ no ⋮⋮, passando também pelas que têm horário, até a tarde
  const noite = page.getByRole('region', { name: 'Noite' })
  await expect(noite.getByText('Lavar a louça (exemplo)')).toBeVisible()
  const louca = page.getByRole('button', { name: 'Mudar a ordem ou o período: Lavar a louça (exemplo)', exact: true })
  for (let i = 0; i < 8 && !(await page.getByRole('region', { name: 'Tarde' }).getByText('Lavar a louça (exemplo)').count()); i++) await louca.press('ArrowUp')
  await expect(page.getByRole('region', { name: 'Tarde' }).getByText('Lavar a louça (exemplo)')).toBeVisible()
  await expect(noite.getByText('Lavar a louça (exemplo)')).toHaveCount(0)

  // uma pendência sem horário sobe para a tarde (e continua lá depois de recarregar)
  const t = 'Pagar conta de luz (exemplo)'
  await expect(page.getByRole('region', { name: 'Sem horário' }).getByText(t)).toBeVisible()
  const h = page.getByRole('button', { name: `Mudar a ordem ou o período: ${t}` })
  for (let i = 0; i < 20 && !(await page.getByRole('region', { name: 'Tarde' }).getByText(t).count()); i++) await h.press('ArrowUp')
  await expect(page.getByRole('region', { name: 'Tarde' }).getByText(t)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Tarde' }).getByText(t)).toBeVisible()

  // na Semanal, cada dia com a contagem de feitas
  await page.getByRole('tab', { name: 'Semanal' }).click()
  await expect(page.locator('.week-col.is-today .week-count')).toContainText('1/')
})
