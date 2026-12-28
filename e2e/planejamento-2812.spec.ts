import { expect, test, type Page } from '@playwright/test'

const P = '/planejamento'
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const t = { createdAt: '2026-12-01T12:00:00Z', updatedAt: '2026-12-20T12:00:00Z' }
const task = (n: number, title: string, area: string, x = {}) => ({ id: U(n), ...t, title, area, status: 'pendente', position: n, ...x })
const event = (n: number, title: string, date: string, startTime: string, endTime: string | null = null, x = {}) => ({ id: U(n), ...t, title, date, startTime, endTime, allDay: false, kind: 'compromisso', exdates: [], ...x })
const SEED = {
  tasks: [task(1, 'Ideia solta (exemplo)', 'inbox'), task(2, 'Entregar o documento (exemplo)', 'pendencias', { dueDate: '2026-12-20' }), task(3, 'Comprar tinta (exemplo)', 'casa')],
  events: [event(11, 'Dentista (exemplo)', '2027-01-06', '10:00', '11:00'), event(12, 'Reunião (exemplo)', '2027-01-06', '10:30'), event(13, 'Fim de ano (exemplo)', '2026-12-30', '20:00')],
  habits: [{ id: U(21), ...t, name: 'Caminhar (exemplo)', frequency: 'diario', weekdays: [], archived: false, position: 1 }],
  projects: [{ id: U(31), ...t, title: 'Estante (exemplo)', status: 'em_andamento' }],
  books: [{ id: U(41), ...t, title: 'O jardim (exemplo)', author: 'Autora Exemplo', status: 'lendo', spine: {}, shelfPose: 'em_pe', readingLog: [], position: 0, genreIds: [], quotes: [] }],
  fin_bills: [{ id: U(51), ...t, name: 'Aluguel (exemplo)', amount: 900, dueDate: '2027-01-05', status: 'pendente' }],
}
const rows = async (page: Page, c: string) => (await page.evaluate((k) => JSON.parse(localStorage.getItem(`vidari:dev:${k}`) ?? '[]') as Record<string, never>[], c)).filter((r) => !r.deletedAt)
const start = async (page: Page, url = P, today = '2026-12-29T12:00:00', extra: Record<string, unknown[]> = {}) => {
  await page.clock.setFixedTime(new Date(today))
  await page.goto('/')
  await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))), { ...SEED, ...extra } as Record<string, unknown[]>)
  await page.goto(url)
}
const leaf = (page: Page) => page.locator('.pl-leaf')
const step = (page: Page, name: string) => expect(leaf(page).getByRole('heading', { level: 2, name })).toBeVisible()
const line = (page: Page, name: string) => leaf(page).locator('.pl-li li', { hasText: name })

test('começa, revisa, pula, sai e volta na mesma etapa, sem copiar nada', async ({ page }, info) => {
  await start(page)
  await expect(page.getByRole('heading', { name: 'Janeiro de 2027' }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Planejar janeiro' }).first().click()
  await step(page, 'Caixa de entrada')
  await leaf(page).getByRole('button', { name: 'Revisado, próximo' }).click()
  await step(page, 'Calendário')
  await expect(line(page, 'Dentista (exemplo) e Reunião (exemplo)')).toBeVisible()
  await leaf(page).getByRole('button', { name: 'Pular' }).click()
  await step(page, 'Hábitos e rotinas')
  await expect(page.locator('.pl-band')).toContainText('2 de')
  // editar daqui muda o registro de verdade
  await line(page, 'Caminhar').getByLabel(/Mais ações/).selectOption({ label: 'Pausar ou encerrar' })
  await expect.poll(async () => (await rows(page, 'habits'))[0]!.archived).toBe(true)
  await line(page, 'Caminhar').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(async () => (await rows(page, 'habits'))[0]!.archived).toBe(false)
  await leaf(page).getByRole('button', { name: 'Anterior' }).click()
  await step(page, 'Calendário')
  await leaf(page).getByRole('button', { name: 'Salvar e sair' }).click()
  await page.getByRole('button', { name: 'Continuar em Calendário' }).click()
  await step(page, 'Calendário')
  // abrir a página e voltar para a mesma etapa
  await leaf(page).getByRole('button', { name: 'Abrir a página' }).click()
  await expect(page).toHaveURL(/calendario/)
  await page.getByRole('button', { name: /Voltar ao planejamento/ }).click()
  await step(page, 'Calendário')
  const cycles = await rows(page, 'plan_cycles')
  expect(cycles).toHaveLength(1)
  expect(cycles[0]).toMatchObject({ kind: 'mes', key: '2027-01', done: false })
  expect(await rows(page, 'events')).toHaveLength(3)
  if (info.project.name === 'celular') expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('resolve pendência, organiza a caixa, acrescenta tarefa e guarda a anotação', async ({ page }) => {
  await start(page, `${P}?parte=mes&m=2027-01&e=pendencias`)
  await line(page, 'Entregar o documento').getByLabel(/Mais ações/).selectOption({ label: 'Outro dia' })
  await page.getByRole('dialog').getByLabel('Dia').fill('2027-01-08')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => (await rows(page, 'tasks')).find((x) => x.id === U(2))!.dueDate).toBe('2027-01-08')
  await leaf(page).getByLabel('Nova tarefa de Pendências').fill('Ligar para o banco (exemplo)')
  await leaf(page).getByRole('button', { name: 'Pôr', exact: true }).click()
  await expect(line(page, 'Ligar para o banco')).toBeVisible()
  await leaf(page).getByLabel(/Anotação desta etapa/).fill('Semana cheia')
  await leaf(page).getByRole('button', { name: 'Revisado, próximo' }).click()
  await step(page, 'Casa')
  await expect.poll(async () => (await rows(page, 'plan_cycles'))[0]!.notes as unknown).toEqual({ pendencias: 'Semana cheia' })
  await page.goto(`${P}?parte=mes&m=2027-01&e=inbox`)
  await line(page, 'Ideia solta').getByLabel(/Mais ações/).selectOption({ label: 'Excluir' })
  await expect.poll(async () => (await rows(page, 'tasks')).some((x) => x.id === U(1))).toBe(false)
  await line(page, 'Ideia solta').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(async () => (await rows(page, 'tasks')).some((x) => x.id === U(1))).toBe(true)
  await line(page, 'Ideia solta').getByLabel(/Mais ações/).selectOption({ label: 'Vira projeto' })
  await expect.poll(async () => (await rows(page, 'projects')).length).toBe(2)
  expect((await rows(page, 'tasks')).filter((x) => x.area === 'inbox' && x.status === 'pendente')).toHaveLength(0)
})

test('a semana mostra os dias de outro mês, o conflito e muda o dia de um item', async ({ page }) => {
  await start(page, `${P}?parte=mes&m=2027-01&e=semana-1`)
  await step(page, 'Semana 1')
  await expect(leaf(page).locator('.pl-day.is-out')).toHaveCount(5)
  await page.goto(`${P}?parte=mes&m=2027-01&e=semana-2`)
  await expect(leaf(page).getByText('Horários que se encostam')).toBeVisible()
  await leaf(page).locator('.pl-ev', { hasText: 'Reunião' }).click()
  await leaf(page).getByLabel('Mudar o dia').selectOption('2027-01-07')
  await expect.poll(async () => (await rows(page, 'events')).find((x) => x.id === U(12))!.date).toBe('2027-01-07')
  await expect(leaf(page).getByText('Horários que se encostam')).toHaveCount(0)
})

test('sábado revisa a semana seguinte e mostra o que mudou desde o plano do mês', async ({ page }) => {
  const at = '2026-12-29T12:00:00Z'
  await start(page, `${P}?parte=semana`, '2027-01-02T19:00:00', { plan_cycles: [{ id: U(90), ...t, kind: 'mes', key: '2027-01', done: false, steps: {}, notes: {}, priorities: [], picks: [], roster: [], snaps: { '2027-01-03': { at, items: [{ k: `e:${U(11)}`, t: 'Dentista (exemplo)', d: '2027-01-05', s: '10:00' }] } } }] })
  await expect(page.getByRole('heading', { name: 'Semana de 3 a 9 de janeiro' })).toBeVisible()
  const changed = page.getByRole('region', { name: 'O que mudou' })
  await expect(changed).toContainText('era terça')
  await expect(changed).toContainText('agora é quarta')
  await page.getByRole('checkbox', { name: 'Casa: revisado' }).click()
  await page.getByRole('button', { name: 'Ajustar Metas e projetos' }).click()
  await expect(page.locator('.pl-in')).toContainText('Estante (exemplo)')
  await page.getByRole('button', { name: 'Concluir a revisão' }).click()
  await expect(page.getByText('Semana revisada')).toBeVisible()
  const weeks = (await rows(page, 'plan_cycles')).filter((x) => x.kind === 'semana')
  expect(weeks).toHaveLength(1)
  expect(weeks[0]).toMatchObject({ key: '2027-01-03', done: true })
})

test('a tarefa do Calendário é o próprio planejamento: conclui, reabre e adia', async ({ page }) => {
  await start(page, '/calendario?visao=dia&data=2026-12-30')
  await page.getByRole('checkbox', { name: /Planejar janeiro/ }).first().click()
  await expect.poll(async () => (await rows(page, 'plan_cycles'))[0]?.done).toBe(true)
  await page.goto('/calendario?visao=dia&data=2026-12-31')
  await expect(page.getByRole('checkbox', { name: /Planejar janeiro/ }).first()).toBeChecked()
  await page.goto('/calendario?visao=dia&data=2026-12-27')
  await expect(page.getByText('Planejar janeiro')).toHaveCount(0)
  await page.goto(P)
  const box = page.getByRole('region', { name: 'No Calendário' })
  await box.getByRole('button', { name: 'Reabrir: Planejar janeiro' }).click()
  await box.getByRole('button', { name: 'Adiar: Planejar janeiro' }).click()
  await page.getByRole('dialog').getByLabel('Novo dia').fill('2027-01-02')
  await page.getByRole('dialog').getByRole('button', { name: 'Adiar', exact: true }).click()
  await expect(box).toContainText('adiada para sábado')
  expect(await rows(page, 'plan_cycles')).toHaveLength(1)
  await page.goto('/calendario?visao=dia&data=2027-01-02')
  await expect(page.getByText('Planejar janeiro').first()).toBeVisible()
  await expect(page.getByText('Revisar a próxima semana').first()).toBeVisible()
})

test('conclui o mês, fica no histórico, e o roteiro personalizado não reabre o antigo', async ({ page }) => {
  await start(page, `${P}?parte=ajustes`)
  await page.getByRole('switch', { name: 'Usar Casa' }).click()
  await page.getByLabel('Etapa sua').fill('Conferir a agenda (exemplo)')
  await page.getByRole('button', { name: 'Pôr', exact: true }).click()
  await page.getByRole('button', { name: 'Subir Metas e projetos' }).click()
  await expect(page.locator('.pl-pan').first()).toContainText('Conferir a agenda')
  await page.getByLabel(/Começar quantos dias/).selectOption('5')
  await expect(page.getByText(/aparece de 26/)).toBeVisible()
  await page.goto(`${P}?parte=mes&m=2027-01&e=sua-x`)
  await expect(leaf(page)).toBeVisible()
  for (let i = 0; i < 45 && (await leaf(page).count()); i++) await leaf(page).getByRole('button', { name: 'Revisado, próximo' }).click()
  await expect(page.getByText('Está planejado')).toBeVisible()
  await page.getByRole('tab', { name: 'Histórico' }).click()
  await expect(page.locator('.pl-his')).toContainText('concluído em')
  await page.goto(`${P}?parte=ajustes`)
  await page.getByLabel('Etapa sua').fill('Outra etapa (exemplo)')
  await page.getByRole('button', { name: 'Pôr', exact: true }).click()
  await page.goto(`${P}?parte=mes&m=2027-01`)
  await expect(page.getByText('Está planejado')).toBeVisible()
  await expect(page.locator('.pl-cols')).not.toContainText('Outra etapa')
})
