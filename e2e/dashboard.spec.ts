import { expect, test, type Page } from '@playwright/test'

/** Testes do Dashboard no modo local, com os exemplos de demonstração (só existem no modo local). */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
const indicator = (page: Page, label: string) => page.getByRole('link', { name: new RegExp(`^${label}:`) })

test('indicadores vêm dos dados reais e atualizam ao concluir', async ({ page }) => {
  await withDemo(page)
  await expect(indicator(page, 'Rotina')).toHaveAccessibleName('Rotina: 3 pendentes')
  await expect(indicator(page, 'Agenda')).toHaveAccessibleName(/Agenda: 2 compromissos/) // aula de hoje + terapia semanal
  await expect(indicator(page, 'Pendências')).toHaveAccessibleName('Pendências: 3 pendentes')
  await expect(indicator(page, 'Casa')).toHaveAccessibleName('Casa: 2 pendentes')
  await expect(indicator(page, 'Beleza')).toHaveAccessibleName('Beleza: 1 pendentes')
  await expect(indicator(page, 'Hábitos')).toHaveAccessibleName('Hábitos: 3 a fazer')
  await expect(indicator(page, 'Conexão espiritual')).toHaveAccessibleName('Conexão espiritual: 0 registros hoje')

  await page.getByRole('checkbox', { name: 'Concluir: Estudos (exemplo)' }).click()
  await expect(indicator(page, 'Rotina')).toHaveAccessibleName('Rotina: 2 pendentes')
  await page.getByRole('checkbox', { name: 'Marcar hábito: Leitura (exemplo)' }).click()
  await expect(indicator(page, 'Hábitos')).toHaveAccessibleName('Hábitos: 2 a fazer')
  await page.getByRole('checkbox', { name: 'Concluir: Regar as plantas (exemplo)' }).click()
  await expect(indicator(page, 'Casa')).toHaveAccessibleName('Casa: 1 pendentes')

  // indicador leva à página de origem
  await indicator(page, 'Pendências').click()
  await expect(page).toHaveURL(/\/pendencias$/)
})

test('filtros da rotina e das pendências', async ({ page }) => {
  await withDemo(page)
  const routine = page.locator('section.card', { has: page.getByRole('heading', { name: /Rotina de hoje/ }) })
  await routine.getByRole('radio', { name: 'Espiritual' }).click()
  await expect(routine.getByText('Momento espiritual (exemplo)')).toBeVisible()
  await expect(routine.getByText('Estudos (exemplo)')).toHaveCount(0)
  await routine.getByRole('radio', { name: 'Todas' }).click()
  await expect(routine.getByText('Estudos (exemplo)')).toBeVisible()

  const pend = page.locator('section.card', { has: page.getByRole('heading', { name: 'Pendências' }) })
  await pend.getByRole('radio', { name: 'Atrasadas' }).click()
  await expect(pend.getByText('Revisar orçamento do mês (exemplo)')).toBeVisible()
  await expect(pend.getByText('Marcar exame (exemplo)')).toHaveCount(0)
  await pend.getByRole('radio', { name: 'Hoje' }).click()
  await expect(pend.getByText('Nada com prazo para hoje')).toBeVisible()
  await pend.getByRole('radio', { name: 'Todas' }).click()
  await expect(pend.getByText('Marcar exame (exemplo)')).toBeVisible()
  // Caixa de entrada não se mistura com Pendências
  await expect(pend.getByText(/Caixa/)).toHaveCount(0)
})

test('registrar conexão espiritual atualiza o indicador e aparece no dia', async ({ page }) => {
  await withDemo(page)
  await page.getByRole('button', { name: 'Registrar conexão espiritual' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Tipo de conexão').selectOption('Tarô')
  await dlg.getByLabel('Nome ou título (opcional)').fill('Leitura da semana')
  await dlg.getByRole('button', { name: '15 min' }).click()
  // novo tipo criado pela usuária
  await dlg.getByLabel('Tipo de conexão').selectOption('__novo__')
  await dlg.getByLabel('Nome do novo tipo').fill('Banho de ervas')
  await dlg.getByRole('button', { name: 'Adicionar' }).click()
  await expect(dlg.getByLabel('Tipo de conexão')).toHaveValue('Banho de ervas')
  await dlg.getByRole('button', { name: 'Registrar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(indicator(page, 'Conexão espiritual')).toHaveAccessibleName('Conexão espiritual: 1 registro hoje')
  // o mini calendário mostra o registro na mini página do dia
  await page.locator('.minical-day.is-today').click()
  await expect(page.getByRole('dialog').getByText('Leitura da semana')).toBeVisible()
  await expect(page.getByRole('dialog').getByText('15 min')).toBeVisible()
  // o novo tipo continua disponível
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Registrar conexão espiritual' }).click()
  await expect(page.getByRole('dialog').getByRole('option', { name: 'Banho de ervas' })).toHaveCount(1)
})

test('captura rápida salva na Caixa de entrada e não cobre a navegação', async ({ page }) => {
  await withDemo(page)
  const fab = page.getByRole('button', { name: 'Captura rápida' })
  const nav = page.getByRole('navigation', { name: 'Atalhos' })
  if (await nav.isVisible()) {
    const f = (await fab.boundingBox())!
    const n = (await nav.boundingBox())!
    expect(f.y + f.height).toBeLessThanOrEqual(n.y)
  }
  await fab.click()
  await page.getByLabel('O que você não quer esquecer?').fill('Ligar para a costureira')
  await page.getByLabel('Descrição (opcional)').fill('Ajustar o vestido')
  await page.getByRole('button', { name: 'Salvar na Caixa de entrada' }).click()
  await expect(page.getByText('Salvo na Caixa de entrada.')).toBeVisible()
  const inbox = await page.evaluate(() => (JSON.parse(localStorage.getItem('vidari:dev:tasks') ?? '[]') as { title: string; area: string; notes: string }[]).filter((t) => t.area === 'inbox'))
  expect(inbox).toEqual([expect.objectContaining({ title: 'Ligar para a costureira', notes: 'Ajustar o vestido' })])
  // não entra em Pendências
  await expect(page.getByText('Ligar para a costureira')).toHaveCount(0)
})

test('Lua do dia e mini calendário', async ({ page }) => {
  await withDemo(page)
  await page.getByRole('button', { name: /iluminada\. Ver detalhes da fase da Lua/ }).click()
  await expect(page.getByRole('dialog').getByText('Próximas fases principais')).toBeVisible()
  await page.keyboard.press('Escape')

  const cal = page.locator('section.card', { has: page.getByRole('heading', { name: 'Calendário' }) })
  const month = await cal.locator('[aria-live]').textContent()
  await cal.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(cal.locator('[aria-live]')).not.toHaveText(month!)
  await cal.getByRole('button', { name: 'Mês anterior' }).click()
  await expect(cal.locator('[aria-live]')).toHaveText(month!)
  // dia com compromisso marcado (aula de hoje)
  await expect(cal.getByRole('button', { name: /com compromissos/ }).first()).toBeVisible()
  // fase da Lua no calendário abre a visualização da fase
  await cal.getByRole('button', { name: /: ver detalhes$/ }).first().click()
  await expect(page.getByRole('dialog').getByText(/% iluminada/)).toBeVisible()
  await page.keyboard.press('Escape')
  // mini página do dia
  await cal.locator('.minical-day.is-today').click()
  const day = page.getByRole('dialog')
  await expect(day.getByText('Aula on-line (exemplo)')).toBeVisible()
  await expect(day.getByText('Despertar e alongar (exemplo)')).toBeVisible()
})

test('paletas próprias: criar, editar, duplicar e excluir', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('tab', { name: 'Paletas' }).click()
  await page.getByRole('button', { name: /Lavanda/ }).click()
  await page.getByRole('button', { name: 'Criar com as cores atuais' }).click()
  await page.getByLabel('Nome da paleta').fill('Minha lavanda')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Minha lavanda na prévia' })).toBeVisible()

  await page.getByRole('button', { name: 'Editar Minha lavanda' }).click()
  await page.getByRole('tab', { name: 'Cores gerais' }).click()
  await page.getByLabel('Cor principal (código)', { exact: true }).fill('#7a3fa0')
  await page.getByRole('status').getByLabel('Nome').fill('Lavanda escura')
  await page.getByRole('button', { name: 'Salvar paleta' }).click()
  await page.getByRole('tab', { name: 'Paletas' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Lavanda escura na prévia' })).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:palettes') ?? '[]'))
  expect(saved[0].tokens['color.brand']).toBe('#7a3fa0')
  expect(Object.keys(saved[0].tokens).some((k: string) => k.startsWith('pillar.') || k.startsWith('status.'))).toBe(false)

  await page.getByRole('button', { name: 'Duplicar Lavanda escura' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Lavanda escura (cópia) na prévia' })).toBeVisible()
  await page.getByRole('button', { name: 'Excluir Lavanda escura (cópia)' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Lavanda escura (cópia) na prévia' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeVisible()
})
