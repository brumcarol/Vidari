import { expect, test, type Page } from '@playwright/test'

/**
 * Finanças (14/12): o menu por pilar e o caminho completo do dinheiro, conferindo as regras:
 * previsto não conta, pendente não é pago, reserva e aporte não são consumo, saldo só com o que está disponível.
 * (Modo local temporário: os valores abaixo são só do teste.)
 */
const todayBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const brl = (s: string) => new RegExp(`R\\$\\s${s.replace(/\./g, '\\.')}`)

async function openMenu(page: Page, project: string) {
  if (project === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  // no tablet o trilho fica aberto depois de escolher uma página
  if (project === 'tablet' && (await page.getByRole('button', { name: 'Expandir menu' }).count())) await page.getByRole('button', { name: 'Expandir menu' }).click()
  return page.getByRole('navigation', { name: 'Menu principal' })
}
const stat = (page: Page, label: string) => page.locator('.stat-item, .fin-tile').filter({ hasText: label }).first()

test('menu: o nome do pilar abre o painel e a setinha mostra as páginas', async ({ page }, info) => {
  await page.goto('/')
  let nav = await openMenu(page, info.project.name)
  // a ordem nova, sem o grupo "Pilares"
  await expect(nav.getByRole('link', { name: 'Pilares', exact: true })).toHaveCount(0)
  const toggle = nav.getByRole('button', { name: /as páginas de Finanças/ })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
  await expect(nav.getByRole('link', { name: 'Entradas' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Wishlist', exact: true })).toBeVisible()
  // a setinha só recolhe, sem sair da página
  await toggle.click()
  await expect(nav.getByRole('link', { name: 'Entradas' })).toHaveCount(0)
  await expect(page).toHaveURL(/\/$/)
  // o nome abre a Visão geral
  await nav.getByRole('link', { name: 'Finanças', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Finanças' })).toBeVisible()
  await expect(page).toHaveURL(/\/pilares\/financas$/)
  nav = await openMenu(page, info.project.name)
  await expect(nav.getByRole('button', { name: /as páginas de Finanças/ })).toHaveAttribute('aria-expanded', 'false')
})

test('Finanças: entradas, contas, gastos, reserva e investimento fecham o mês sem contar duas vezes', async ({ page }) => {
  test.setTimeout(120_000)
  const today = todayBR()
  const first = `${today.slice(0, 7)}-01`

  // 1) começo: saldo de hoje, data de início e limite do mês
  await page.goto('/pilares/financas')
  await page.getByRole('button', { name: 'Informar o saldo de hoje' }).click()
  let d = page.getByRole('dialog')
  await d.getByLabel('Saldo inicial disponível').fill('1.000,00')
  await d.getByLabel('Data de início').fill(first)
  await d.getByLabel('Limite do mês para despesas variáveis').fill('500')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(stat(page, 'Saldo disponível')).toContainText(brl('1.000,00'))

  // 2) entrada que se repete: prevista não conta; "Recebi" entra no saldo
  await page.goto('/pilares/financas/entradas')
  await page.getByRole('button', { name: 'Registrar a primeira entrada' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Descrição').fill('Salário')
  await d.getByLabel('Valor').fill('3.000,00')
  await d.getByLabel('Data prevista').fill(today)
  await d.getByLabel('Repetir').selectOption('mensal')
  await d.getByRole('button', { name: 'Adicionar entrada' }).click()
  // 22/12: o Painel do mês vem primeiro, com “Recebi”
  await expect(page.getByRole('button', { name: 'Recebi Salário' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Recebi Salário' }).click()
  await expect(stat(page, 'Já recebi')).toContainText(brl('3.000,00'))
  // tocar na entrada abre a paginazinha (não mais direto o editar)
  await page.getByRole('region', { name: 'Entradas do mês' }).getByRole('button', { name: /^Salário/ }).click()
  await expect(page.getByRole('dialog', { name: 'Paginazinha' })).toContainText('Recebido')
  await page.keyboard.press('Escape')

  // 3) conta fixa mensal: pendente não sai do saldo; marcada como paga, sai
  await page.goto('/pilares/financas/despesas-fixas')
  await page.getByRole('button', { name: 'Cadastrar a primeira conta' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Nome').fill('Aluguel')
  await d.getByLabel('Valor').fill('1.200,00')
  await d.getByLabel('Vencimento').fill(today)
  await d.getByRole('button', { name: 'Adicionar conta' }).click()
  // 22/12: o Painel do mês vem primeiro: “✓ Paguei” leva a conta para Pagas
  const panelF = page.getByRole('group', { name: /^Despesas fixas de / })
  await expect(panelF).toContainText('Próxima')
  await page.getByRole('button', { name: 'Paguei Aluguel' }).click()
  await expect(page.getByRole('button', { name: 'Aluguel: paga. Desfazer' })).toBeVisible()
  await expect(page.getByText(/paga em/).first()).toBeVisible()
  await expect(panelF.locator('.fin-tile').filter({ hasText: 'Já paguei' })).toContainText(brl('1.200,00'))
  await page.getByRole('tablist', { name: 'Visualização das Despesas fixas' }).getByRole('tab', { name: 'Do mês', exact: true }).click()

  // o vencimento do mês que vem já existe; mudar "este e os próximos" não mexe no que já foi pago
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await page.getByRole('button', { name: /^Aluguel/ }).first().click()
  await page.getByRole('dialog', { name: 'Paginazinha' }).locator('[data-edit]').click()
  d = page.getByRole('dialog').last()
  await d.getByRole('button', { name: 'Este e os próximos em aberto' }).click()
  await d.getByLabel('Valor').fill('1.300,00')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.fin-row').filter({ hasText: 'Aluguel' }).first()).toContainText(brl('1.300,00'))
  await page.getByRole('button', { name: 'Mês anterior' }).click()
  await expect(page.locator('.fin-row').filter({ hasText: 'Aluguel' }).first()).toContainText(brl('1.200,00'))

  // 4) dois gastos no mesmo dia ("salvar e registrar outro") e o limite avisando, sem bloquear
  await page.goto('/pilares/financas/despesas-variaveis')
  await page.getByRole('tablist', { name: 'Visualização das Despesas variáveis' }).getByRole('tab', { name: 'Por dia' }).click()
  await page.getByRole('button', { name: 'Registrar um gasto' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Descrição').fill('Mercado')
  await d.getByLabel('Valor').fill('450')
  await d.getByRole('button', { name: 'Salvar e registrar outro' }).click()
  await expect(d.getByText('1 gasto registrado.')).toBeVisible()
  await d.getByLabel('Descrição').fill('Café')
  await d.getByLabel('Valor').fill('80')
  await d.getByRole('button', { name: 'Registrar gasto' }).click()
  await expect(page.getByText('2 gastos').first()).toBeVisible()
  const limits = page.getByRole('region', { name: 'Limites do mês' })
  await expect(limits).toContainText('106%')
  await expect(limits).toContainText('passou do limite')

  // 22/12: o Painel do mês mostra quanto passou do limite, e anota um gasto sem abrir janela
  await page.getByRole('tablist', { name: 'Visualização das Despesas variáveis' }).getByRole('tab', { name: 'Painel do mês' }).click()
  const tiles = page.getByRole('group', { name: /^Resumo de / })
  await expect(tiles.locator('.fin-tile').filter({ hasText: 'Gastei no mês' })).toContainText(brl('530,00'))
  await expect(tiles.locator('.fin-tile').filter({ hasText: 'Falta para o limite' })).toContainText('acima')
  const quick = page.getByRole('form', { name: 'Anotar um gasto' })
  await quick.getByLabel('Valor').fill('0')
  await quick.getByLabel('O quê').fill('Teste zero (exemplo)')
  await quick.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('region', { name: 'Gastos do mês' })).toContainText('Teste zero (exemplo)')

  // 5) reserva: depositar é transferência, não gasto
  await page.goto('/pilares/financas/investimentos-e-reservas?aba=reserva')
  await page.getByRole('button', { name: 'Criar a reserva' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Valor da meta').fill('6.000')
  await d.getByRole('button', { name: 'Criar reserva' }).click()
  await page.getByRole('button', { name: 'Depositar' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Valor').fill('300')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '5')

  // 6) investimento: aporte sai do saldo; o valor atual só muda quando ela informa
  await page.getByRole('tab', { name: 'Investimentos' }).click()
  await page.getByRole('button', { name: 'Adicionar o primeiro investimento' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Nome').fill('Tesouro Selic')
  await d.getByLabel('Valor').fill('1.000')
  await d.getByRole('button', { name: 'Adicionar investimento' }).click()
  await page.getByRole('button', { name: 'Atualizar valor' }).click()
  d = page.getByRole('dialog')
  await d.getByLabel('Valor atual').fill('1.010')
  await d.getByRole('button', { name: 'Salvar' }).click()
  await expect(stat(page, 'Rendeu')).toContainText(brl('10,00'))

  // 7) a Visão geral: 1.000 + 3.000 − 1.200 − 530 − 300 − 1.000 = 970; consumo 1.730; guardado 1.300
  await page.goto('/pilares/financas')
  await expect(stat(page, 'Saldo disponível')).toContainText(brl('970,00'))
  await expect(stat(page, 'Saiu no mês')).toContainText(brl('1.730,00'))
  await expect(stat(page, 'Guardado no mês')).toContainText(brl('1.300,00'))
  // 22/12: o painel novo mostra o que ainda dá para gastar e a reserva perto da meta
  await expect(page.getByRole('region', { name: 'Ainda posso gastar' })).toContainText('acima')
  await expect(stat(page, '5% de')).toContainText(/R\$\s300,00\s*5% de R\$\s6\.000,00/)
  await expect(page.getByRole('region', { name: 'Onde foi o dinheiro' }).locator('.fin-flow').filter({ hasText: 'Contas sem categoria' })).toContainText('69%')
  await page.getByText('Comparar com o mês passado e ver os gráficos').click()
  // patrimônio = 970 + 300 + 1.010
  await expect(page.getByRole('region', { name: /^Resumo de/ }).getByRole('row', { name: /Patrimônio no fim do mês/ })).toContainText(brl('2.280,00'))
  await expect(page.getByRole('region', { name: 'Entradas × saídas' })).toBeVisible()

  // 27/12: “Tudo” junta investimentos e reserva, e a busca de Finanças acha qualquer lançamento
  await page.getByLabel('Buscar nas Finanças').fill('aluguel')
  await expect(page.getByText('Aluguel').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Ainda posso gastar' })).toHaveCount(0)
  await page.goto('/pilares/financas/investimentos-e-reservas')
  await expect(stat(page, 'Guardado')).toContainText(brl('1.310,00'))
  await expect(page.getByRole('region', { name: 'Carteira' })).toContainText('Tesouro Selic')
  await page.goto('/pilares/financas')

  // 8) fechamentos: o mês aparece com o saldo final
  await page.getByRole('tab', { name: 'Fechamentos' }).click()
  await expect(page.getByRole('region', { name: /^Fechamento de / }).first()).toContainText(brl('970,00'))
  await expect(page.getByRole('region', { name: /^O ano de / })).toContainText(brl('1.300,00'))
  await page.getByRole('button', { name: 'Ver em tabela' }).click()
  await expect(page.locator('.fin-table').first()).toContainText(brl('970,00'))
})
