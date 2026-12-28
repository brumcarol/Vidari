import { expect, test, type Page } from '@playwright/test'
import { openFullPage } from './peek'

/** Rotina, mini página dos itens do Calendário e pendências sem prazo (modo local, com exemplos). */
async function withDemo(page: Page, path: string) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
const todayBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

test('rotina no Calendário: diária por período, check e atividade "X vezes" nova', async ({ page }) => {
  await withDemo(page, '/rotina')
  await expect(page).toHaveURL(/\/calendario\?visao=dia/)
  const list = page.getByRole('region', { name: 'O dia em lista' })
  const estudos = list.getByRole('checkbox', { name: 'Concluir: Estudos (exemplo)' })
  await estudos.click()
  await expect(estudos).toBeChecked()
  // a de "1 vez no mês" fica na diária até ser feita
  await expect(list.getByText('Cortar o cabelo (exemplo)')).toBeVisible()

  // a lista é dividida por período; o que não tem horário fica em "Sem horário" e os hábitos viram pílulas
  await expect(list.getByRole('heading', { name: 'Manhã' })).toBeVisible()
  await expect(list.getByRole('region', { name: 'Noite' }).getByText('Momento espiritual (exemplo)')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Hábitos de hoje' })).toBeVisible()

  // nova atividade "X vezes por semana", pelo + Novo
  await page.getByRole('button', { name: 'Novo', exact: true }).click()
  await page.getByRole('menuitem', { name: /Atividade da rotina/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Atividade').fill('Caminhada no parque')
  await dialog.getByRole('radio', { name: 'Semanal' }).click()
  await dialog.getByRole('radio', { name: 'X vezes por semana' }).click()
  await dialog.getByLabel('Vezes por semana').fill('3')
  await dialog.getByRole('button', { name: 'Criar atividade' }).click()
  await expect(list.getByText('Caminhada no parque')).toBeVisible()
  await expect(list.getByText(/3 vezes por semana · 0 de 3/)).toBeVisible()
})

test('calendário: página do compromisso e excluir só este dia', async ({ page }) => {
  const today = todayBR()
  await withDemo(page, `/calendario?visao=semana&data=${today}`)
  await page.getByRole('button', { name: 'Terapia semanal (exemplo)', exact: true }).first().click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/compromisso\//)
  const item = page.getByRole('article', { name: 'Compromisso: Terapia semanal (exemplo)' })
  await expect(item.getByRole('heading', { level: 1, name: 'Terapia semanal (exemplo)' })).toBeVisible()
  await expect(item.getByText('Semanal e Diária (automático)')).toBeVisible()
  await item.getByRole('button', { name: 'Excluir' }).click()
  await expect(item.getByText('Excluir só este dia ou todos?')).toBeVisible()
  await item.getByRole('button', { name: /^Só este dia/ }).click()
  await expect(page).toHaveURL(/\/calendario/)
  // some só desta semana; na próxima continua
  await expect(page.getByRole('button', { name: 'Terapia semanal (exemplo)', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Próxima semana', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Terapia semanal (exemplo)', exact: true })).toHaveCount(1)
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
  await expect(page.getByRole('heading', { name: /Quando der/ })).toBeVisible()
  await expect(page.getByText('Organizar fotos antigas')).toBeVisible()
})
