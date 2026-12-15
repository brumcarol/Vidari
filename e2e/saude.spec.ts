import { expect, test, type Page } from '@playwright/test'

/** Saúde (17/12), no modo local: Médicos, Treinos (com “Iniciar treino” e o hábito), Progresso e a busca geral. */

async function noErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

test('Saúde: as páginas abrem sem erro, na cor amarela', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/pilares/saude')
  await expect(page.getByRole('heading', { level: 1, name: 'Saúde' })).toBeVisible()
  const color = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-pillar-saude').trim().toLowerCase())
  expect(color).toBe('#d9a21b')
  for (const [path, title] of [
    ['/pilares/saude/medicos', 'Médicos'],
    ['/pilares/saude/treinos', 'Treinos'],
    ['/pilares/saude/progresso', 'Progresso'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  const nav = page.getByRole('tablist', { name: 'Partes do Progresso' })
  for (const tab of ['Comparar fotos', 'Medidas', 'Treinos', 'Registros']) await nav.getByRole('tab', { name: tab }).click()
  expect(errors).toEqual([])
})

test('Médicos: especialidade, profissional e consulta que vira realizada', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/pilares/saude/medicos')
  const specs = page.getByRole('group', { name: 'Especialidades' })
  await expect(specs.getByRole('button', { name: /Dentista/ })).toBeVisible()

  await specs.getByRole('button', { name: 'Especialidade' }).click()
  let dlg = page.getByRole('dialog', { name: 'Nova especialidade' })
  await dlg.getByLabel('Nome').fill('Dermatologista (exemplo)')
  await dlg.getByRole('button', { name: 'Criar especialidade' }).click()
  await expect(dlg).toBeHidden()
  await expect(specs.getByRole('button', { name: /Dermatologista \(exemplo\)/ })).toBeVisible()

  await page.getByRole('button', { name: 'Profissional', exact: true }).click()
  dlg = page.getByRole('dialog', { name: 'Novo profissional ou clínica' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Dra. Exemplo')
  await dlg.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(dlg).toBeHidden()

  await page.getByRole('button', { name: 'Consulta, exame ou procedimento' }).click()
  dlg = page.getByRole('dialog', { name: 'Nova consulta, exame ou procedimento' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Consulta de rotina (exemplo)')
  await dlg.getByLabel('Profissional ou clínica').selectOption({ label: 'Dra. Exemplo' })
  await dlg.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(dlg).toBeHidden()
  const row = page.getByRole('list', { name: 'Consultas, exames e procedimentos' }).getByRole('listitem').filter({ hasText: 'Consulta de rotina (exemplo)' })
  await expect(row).toBeVisible()

  // marcar como realizada: sai de “A fazer” e aparece em “Realizados”
  await row.getByLabel('Situação de Consulta de rotina (exemplo)').selectOption('realizado')
  await expect(row).toBeHidden()
  await page.getByRole('tablist', { name: 'Partes de Médicos' }).getByRole('tab', { name: 'Realizados' }).click()
  await expect(page.getByRole('list', { name: 'Consultas, exames e procedimentos' }).getByText('Consulta de rotina (exemplo)', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('Treinos: exercício sem demonstração, série em todos os dias, Iniciar treino e histórico', async ({ page }) => {
  const errors = await noErrors(page)
  page.on('dialog', (d) => void d.accept())
  await page.goto('/pilares/saude/treinos')
  await page.getByRole('button', { name: 'Exercício', exact: true }).click()
  let dlg = page.getByRole('dialog', { name: 'Novo exercício' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Agachamento (exemplo)')
  await dlg.getByLabel('Modalidade').fill('Musculação')
  await dlg.getByLabel('Séries', { exact: true }).fill('2')
  await dlg.getByLabel('Repetições', { exact: true }).fill('10')
  await dlg.getByRole('button', { name: 'Criar exercício' }).click()
  await expect(dlg).toBeHidden()

  await page.getByRole('tablist', { name: 'Partes de Treinos' }).getByRole('tab', { name: 'Exercícios' }).click()
  const card = page.getByRole('article').filter({ hasText: 'Agachamento (exemplo)' })
  await expect(card.getByText('Sem demonstração')).toBeVisible()

  await page.getByRole('button', { name: 'Série de treino', exact: true }).click()
  dlg = page.getByRole('dialog', { name: 'Nova série de treino' })
  await dlg.getByLabel('Modalidade').fill('Musculação')
  await dlg.getByLabel('Foco do dia').fill('Pernas')
  const days = dlg.getByRole('group', { name: 'Dias da semana' })
  for (const b of await days.getByRole('button').all()) if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
  await dlg.getByLabel('Buscar exercício para adicionar').fill('agacha')
  await dlg.getByRole('button', { name: /Agachamento \(exemplo\)/ }).click()
  await dlg.getByRole('button', { name: 'Criar série' }).click()
  await expect(dlg).toBeHidden()

  await page.getByRole('tablist', { name: 'Partes de Treinos' }).getByRole('tab', { name: 'Hoje' }).click()
  await page.getByRole('button', { name: 'Iniciar treino: Musculação · Pernas' }).click()
  const run = page.getByRole('dialog', { name: 'Musculação · Pernas' })
  await expect(run.getByRole('heading', { name: 'Agachamento (exemplo)' })).toBeVisible()
  await run.getByRole('button', { name: 'Marcar a série 1 como feita' }).click()
  await expect(run.getByRole('timer')).toHaveCount(0)
  await run.getByRole('button', { name: 'Terminar' }).click()
  await run.getByRole('button', { name: 'Salvar treino' }).click()
  await expect(run).toBeHidden()

  await page.getByRole('tablist', { name: 'Partes de Treinos' }).getByRole('tab', { name: 'Histórico' }).click()
  await expect(page.getByRole('button', { name: /Musculação · Pernas/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('Progresso: registro da semana com peso', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/pilares/saude/progresso')
  await page.getByRole('button', { name: 'Registrar' }).first().click()
  const dlg = page.getByRole('dialog', { name: /Registro/ })
  await dlg.getByLabel('Peso (kg)').fill('60,5')
  await dlg.getByRole('button', { name: 'Registrar' }).click()
  await expect(dlg).toBeHidden()
  await expect(page.getByRole('list', { name: 'Registros' }).getByText(/60,5 kg/)).toBeVisible()
  expect(errors).toEqual([])
})

test('Busca geral: lupa e Ctrl+K, acha páginas e o texto do Diário sem acento', async ({ page }) => {
  const errors = await noErrors(page)
  const now = new Date().toISOString()
  const entry = { id: '0b6f0f4e-3c1a-4d55-9a57-6f1b2c3d4e5f', createdAt: now, updatedAt: now, deletedAt: null, kind: 'reflexao', at: now, title: 'Reflexão (exemplo)', body: 'Hoje acordei com o coração tranquilo e fui caminhar.', data: {}, tags: [], favorite: false, position: 0 }
  await page.addInitScript((e) => localStorage.setItem('vidari:dev:therapy_entries', JSON.stringify([e])), entry)
  await page.goto('/')
  await page.getByRole('button', { name: 'Buscar em tudo (Ctrl+K)' }).click()
  const box = page.getByRole('dialog', { name: 'Buscar em tudo' })
  await box.getByLabel('Buscar em tudo').fill('medicos')
  await expect(box.getByRole('option', { name: /Médicos/ }).first()).toBeVisible()
  await box.getByLabel('Buscar em tudo').press('Enter')
  await expect(box).toBeHidden()
  await expect(page).toHaveURL(/\/pilares\/saude\/medicos/)

  await page.keyboard.press('Control+k')
  await expect(box).toBeVisible()
  // dentro do texto do Diário, sem acento: acha e mostra o trecho
  await box.getByLabel('Buscar em tudo').fill('coracao tranquilo')
  const hit = box.getByRole('option', { name: /Reflexão \(exemplo\)/ })
  await expect(hit).toBeVisible()
  await expect(hit).toContainText('coração tranquilo')
  await box.getByLabel('Buscar em tudo').fill('nada que exista xyz')
  await expect(box.getByText('Nada encontrado')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toBeHidden()
  expect(errors).toEqual([])
})
