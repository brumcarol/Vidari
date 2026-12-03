import { expect, test, type Page } from '@playwright/test'

/** Rotina, mini página dos itens do Calendário e pendências sem prazo (modo local, com exemplos). */
async function withDemo(page: Page, path: string) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
const todayBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

test('rotina: check na diária, atividade semanal nova e mensal', async ({ page }) => {
  await withDemo(page, '/rotina')
  await expect(page.getByRole('tab', { name: 'Diária' })).toHaveAttribute('aria-selected', 'true')
  const estudos = page.getByRole('checkbox', { name: 'Feito: Estudos (exemplo)' })
  await estudos.click()
  await expect(estudos).toBeChecked()

  // filtro espiritual
  await page.getByRole('button', { name: 'Espiritual', exact: true }).click()
  await expect(page.getByText('Momento espiritual (exemplo)')).toBeVisible()
  await expect(page.getByText('Estudos (exemplo)')).toHaveCount(0)
  await page.getByRole('button', { name: 'Todas', exact: true }).click()

  // nova atividade semanal, "X vezes por semana"
  await page.getByRole('tab', { name: 'Semanal' }).click()
  await page.getByRole('button', { name: 'Nova atividade' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Atividade').fill('Caminhada no parque')
  await dialog.getByRole('radio', { name: 'X vezes por semana' }).click()
  await dialog.getByLabel('Vezes por semana').fill('3')
  await dialog.getByRole('button', { name: 'Criar atividade' }).click()
  await expect(page.getByText('3 vezes por semana')).toBeVisible()
  await expect(page.getByText('0/3 na semana')).toBeVisible()

  // mensal: a de "1 vez no mês" pode ser marcada em qualquer dia que já passou
  await page.getByRole('tab', { name: 'Mensal' }).click()
  await expect(page.getByText('Cortar o cabelo (exemplo)')).toBeVisible()
  const hoje = Number(todayBR().slice(8))
  await page.getByRole('checkbox', { name: `Cortar o cabelo (exemplo), dia ${hoje}: não feito` }).click()
  await expect(page.getByText('1/1').first()).toBeVisible()
})

test('calendário: mini página do compromisso e excluir só este dia', async ({ page }) => {
  const today = todayBR()
  await withDemo(page, `/calendario?visao=semana&data=${today}`)
  await page.getByRole('button', { name: 'Terapia semanal (exemplo)' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Terapia semanal (exemplo)' })).toBeVisible()
  await expect(dialog.getByText('Mensal, Semanal e Diária')).toBeVisible()
  await dialog.getByRole('button', { name: 'Excluir' }).click()
  await expect(dialog.getByText('Excluir só este dia ou todos?')).toBeVisible()
  await dialog.getByRole('button', { name: /^Só este dia/ }).click()
  await expect(dialog).toHaveCount(0)
  // some só desta semana; na próxima continua
  await expect(page.getByRole('button', { name: 'Terapia semanal (exemplo)' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Próxima semana' }).click()
  await expect(page.getByRole('button', { name: 'Terapia semanal (exemplo)' })).toHaveCount(1)
})

test('pendências: criar sem prazo e ver em "Quando der"', async ({ page }) => {
  await withDemo(page, '/pendencias')
  await page.getByRole('button', { name: 'Nova pendência' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Título').fill('Organizar fotos antigas')
  await dialog.getByRole('radio', { name: 'Sem prazo' }).click()
  await expect(dialog.getByText('nunca atrasa')).toBeVisible()
  await dialog.getByRole('button', { name: 'Adicionar' }).click()
  await page.getByRole('button', { name: 'Sem prazo', exact: true }).click()
  await expect(page.getByText(/Quando der/i)).toBeVisible()
  await expect(page.getByText('Organizar fotos antigas')).toBeVisible()
})
