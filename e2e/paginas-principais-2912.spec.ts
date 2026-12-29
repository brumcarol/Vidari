import { expect, test } from '@playwright/test'

const today = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
const row = (n: number, x: object) => ({ id: `00000000-0000-4000-8000-0000000006${String(n).padStart(2, '0')}`, createdAt: '2026-11-01T12:00:00.000Z', updatedAt: '2026-11-01T12:00:00.000Z', deletedAt: null, position: n, ...x })
const task = (n: number, title: string, area: string, dueDate: string | null) => row(n, { title, area, pillar: null, status: 'pendente', priority: null, dueDate, dueTime: null, recurrence: null, views: ['dia', 'semana', 'mes'], notes: null, completedAt: null })

test.beforeEach(async ({ page }) => {
  const seed = {
    tasks: [task(1, 'Marcar a manicure (teste)', 'beleza', today()), task(2, 'Pesquisar protetor (teste)', 'beleza', null), task(3, 'Buscar o exame (teste)', 'saude', null), task(4, 'Descongelar (teste)', 'alimentacao', null)],
    shop_lists: [row(10, { name: 'Feira de sábado (teste)', status: 'aberta' })],
    shop_items: [row(11, { kind: 'mercado', listId: row(10, {}).id, itemId: null, name: 'Banana (teste)', category: 'frutas', qty: 6, unit: 'un', status: 'pendente', sources: [] })],
    beauty_products: [row(20, { name: 'Sérum (teste)', status: 'em_uso', favorite: false })],
  }
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('semeado')) return
    sessionStorage.setItem('semeado', '1')
    for (const [k, v] of Object.entries(s)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))
  }, seed)
})

test('Beleza: rotina, pendências com filtro, busca, olho e nada de Tudo | Hoje', async ({ page }) => {
  await page.goto('/pilares/beleza')
  for (const name of ['Hoje na beleza', 'Pendências', 'Perto de acabar', 'Look de hoje', 'Identidade Visual']) await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Modo' })).toHaveCount(0)
  const pend = page.getByRole('region', { name: 'Pendências', exact: true })
  await expect(pend).toContainText('Marcar a manicure (teste)')
  await expect(pend).not.toContainText('Buscar o exame')
  await pend.getByText('Sem prazo', { exact: true }).click()
  await expect(pend).not.toContainText('Marcar a manicure')
  await pend.getByText('Todas', { exact: true }).click()
  await pend.getByRole('checkbox', { name: 'Concluir: Marcar a manicure (teste)' }).click()
  await expect(pend).not.toContainText('Marcar a manicure')
  await expect(page.getByRole('button', { name: 'Personalizar' })).toBeVisible()
  await page.getByLabel('Buscar em Beleza').fill('serum')
  await expect(page.getByRole('region', { name: 'Resultados da busca' })).toContainText('Sérum (teste)')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('Beleza: criar pendência já marcada e ver tudo filtrado', async ({ page }) => {
  await page.goto('/pilares/beleza')
  const pend = page.getByRole('region', { name: 'Pendências', exact: true })
  await pend.getByRole('button', { name: 'Pendência', exact: true }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByRole('textbox').first().fill('Comprar algodão (teste)')
  await dlg.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(pend).toContainText('Comprar algodão (teste)')
  await pend.getByRole('link', { name: 'Ver tudo' }).click()
  await expect(page).toHaveURL(/pendencias\?pagina=beleza/)
  await expect(page.getByText('Comprar algodão (teste)').first()).toBeVisible()
  await expect(page.getByText('Buscar o exame (teste)')).toHaveCount(0)
})

test('Saúde: cardápio de hoje e de amanhã, busca e visões', async ({ page }) => {
  await page.goto('/pilares/saude')
  for (const name of ['Cardápio de hoje', 'Cardápio de amanhã']) await expect(page.getByRole('region', { name, exact: true }).getByText('Almoço')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Pendências', exact: true })).toContainText('Buscar o exame (teste)')
  await page.getByLabel('Buscar em Saúde').fill('exame')
  await expect(page.getByRole('region', { name: 'Resultados da busca' })).toContainText('Buscar o exame (teste)')
  await page.getByLabel('Buscar em Saúde').fill('')
  await page.getByRole('tab', { name: 'Lista' }).or(page.getByRole('button', { name: 'Lista', exact: true })).first().click()
  await expect(page.getByText('Buscar o exame (teste)').first()).toBeVisible()
})

test('Alimentação: pendências e a lista de mercado aberta', async ({ page }) => {
  await page.goto('/corpo/alimentacao')
  const mk = page.getByRole('region', { name: 'Mercado', exact: true })
  await expect(mk.getByRole('heading')).toHaveText('Feira de sábado (teste)')
  await expect(mk).toContainText('Banana (teste)')
  await expect(page.getByRole('region', { name: 'Pendências', exact: true })).toContainText('Descongelar (teste)')
})

test('Espiritualidade: registrar conexão acende a vela de hoje', async ({ page }) => {
  await page.goto('/pilares/espiritualidade')
  const c = page.getByRole('region', { name: 'Conexão da semana' })
  await expect(c.getByRole('listitem', { name: 'hoje: apagada' })).toBeVisible()
  await c.getByRole('button', { name: 'Registrar conexão' }).click()
  await expect(c.getByRole('listitem', { name: 'hoje: acesa' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Último sonho' })).toHaveCount(0)
})
