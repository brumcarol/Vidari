import { expect, test } from '@playwright/test'
import { openFullPage } from './peek'

const todayBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

test('Casa: cômodos, catálogo com o "quando", rotina da casa e Calendário', async ({ page }, info) => {
  await page.goto('/casa/catalogo')
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo de cômodos' })).toBeVisible()

  // primeiro uso: ela escolhe os cômodos (nada é criado sem tocar)
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Banheiro/ }).click()
  await page.getByRole('button', { name: 'Criar 2 cômodos' }).click()
  const rooms = page.getByRole('group', { name: 'Cômodos' })
  await expect(rooms.getByRole('button', { name: /Cozinha · 0/ })).toBeVisible()

  // editar o cômodo: nome e ícone
  await rooms.getByRole('button', { name: /Banheiro · 0/ }).click()
  await page.getByRole('button', { name: 'Editar Banheiro' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome do cômodo').fill('Banheiro social')
  await dialog.getByRole('button', { name: 'Ícone 🚿' }).click()
  await dialog.getByRole('button', { name: 'Salvar' }).click()
  await expect(rooms.getByRole('button', { name: /🚿 Banheiro social/ })).toBeVisible()

  // tarefa semanal no dia de hoje, com produtos
  const wd = new Date(todayBR() + 'T12:00:00Z').getUTCDay()
  await rooms.getByRole('button', { name: /Cozinha · 0/ }).click()
  await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tarefa').fill('Limpar o fogão')
  await dialog.getByRole('radio', { name: 'Toda semana' }).click()
  await dialog.getByRole('button', { name: WEEKDAYS[wd]!, exact: true }).click()
  await dialog.getByLabel('Tempo (minutos)').fill('25')
  await dialog.getByLabel('Novo produto').fill('bicarbonato')
  await dialog.getByRole('button', { name: 'Pôr', exact: true }).click()
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click()
  // o catálogo abre Por cômodo; Por frequência separa todo dia, toda semana e todo mês
  await page.getByRole('radio', { name: 'Por frequência' }).click()
  const semana = page.getByRole('region', { name: 'Toda semana' })
  await expect(semana.getByRole('button', { name: 'Limpar o fogão', exact: true })).toBeVisible()
  await expect(semana.getByRole('switch', { name: 'Na rotina: Limpar o fogão' })).toHaveAttribute('aria-checked', 'true')
  await expect(semana.getByText('bicarbonato')).toBeVisible()

  // tarefa diária com período (noite), fora da rotina, depois posta pelo botão “na rotina”
  await page.getByRole('button', { name: 'Nova tarefa de todo dia' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tarefa').fill('Lavar a louça')
  await dialog.getByRole('radio', { name: 'Noite' }).click()
  await dialog.getByRole('switch').click()
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click()
  const dia = page.getByRole('region', { name: 'Todo dia' })
  await expect(dia.locator('.ct-when', { hasText: 'todo dia' })).toBeVisible()
  await expect(dia.getByText('noite', { exact: true })).toBeVisible()
  const sw = dia.getByRole('switch', { name: 'Na rotina: Lavar a louça' })
  await expect(sw).toHaveAttribute('aria-checked', 'false')
  await sw.click()
  await expect(sw).toHaveAttribute('aria-checked', 'true')

  // Rotina da casa: Diária com check
  await page.goto('/casa/rotina')
  await page.getByRole('tab', { name: 'Diária' }).click()
  const hoje = page.getByRole('region', { name: 'O dia da casa' })
  await expect(hoje.getByText('0 de 2 feitas')).toBeVisible()
  await hoje.getByRole('checkbox', { name: 'Concluir: Lavar a louça' }).click()
  await expect(hoje.getByText('1 de 2 feitas')).toBeVisible()

  // e no Calendário geral: a louça na Noite, vinda da Casa
  await page.goto('/calendario?visao=dia')
  const list = page.getByRole('region', { name: 'O dia em lista' })
  await expect(list.getByRole('region', { name: 'Noite' }).getByText('Lavar a louça')).toBeVisible()
  await expect(list.getByRole('checkbox', { name: 'Concluir: Lavar a louça' })).toBeChecked()

  // a Casa principal resume e a Wishlist da casa recebe um desejo
  await page.goto('/casa')
  await expect(page.getByRole('list', { name: 'Resumo da casa' }).getByText('1 de 2')).toBeVisible()
  await page.getByRole('button', { name: 'Novo desejo' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('O que você quer').fill('Tapete do banheiro')
  await dialog.getByLabel('Valor (R$)').fill('89,90')
  await dialog.getByRole('button', { name: 'Criar desejo' }).click()
  const wish = page.getByRole('region', { name: 'Wishlist da casa' })
  await expect(wish.getByRole('button', { name: 'Tapete do banheiro', exact: true })).toBeVisible()
  await expect(wish.getByRole('cell', { name: 'R$ 89,90', exact: true })).toBeVisible()
  await wish.getByRole('button', { name: /Status: Quero/ }).click()
  await page.getByRole('menuitemradio', { name: 'Comprado' }).click()
  await expect(wish.getByRole('button', { name: /Status: Comprado/ })).toBeVisible()
  // tocar no item abre a página dele; dá para editar
  await wish.getByRole('button', { name: 'Tapete do banheiro', exact: true }).click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/desejo\//)
  const wpage = page.getByRole('article', { name: 'Wishlist: Tapete do banheiro' })
  await expect(wpage.getByRole('radio', { name: 'Comprado' })).toHaveAttribute('aria-checked', 'true')
  await expect(wpage.getByText('R$ 89,90').first()).toBeVisible()
  await wpage.getByRole('button', { name: 'Editar' }).click()
  await page.getByRole('dialog').getByLabel('Loja').fill('Loja da esquina')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  // volta para a página, já com a loja
  await expect(wpage.getByText('Loja da esquina').first()).toBeVisible()
  await wpage.getByRole('button', { name: 'Voltar' }).click()
  await expect(wish.getByRole('cell', { name: 'Loja da esquina' })).toBeVisible()

  // as 2 subpáginas aparecem no menu, dentro da Casa
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (info.project.name === 'tablet') await page.getByRole('button', { name: 'Expandir menu' }).click()
  const nav = page.getByRole('navigation', { name: 'Menu principal' })
  await expect(nav.getByRole('link', { name: 'Catálogo de cômodos' })).toBeVisible()
  await nav.getByRole('link', { name: 'Rotina da casa' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Rotina da casa' })).toBeVisible()
})

test('Casa: os exemplos aparecem no bloco Casa do Dashboard e abrem a tarefa', async ({ page }) => {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/')
  const casa = page.getByRole('group', { name: 'Rotina da casa de hoje' })
  await expect(casa.getByRole('checkbox', { name: 'Concluir: Limpar o fogão (exemplo)' })).toBeVisible()
  await casa.getByRole('button', { name: 'Limpar o fogão (exemplo)', exact: true }).click()
  await openFullPage(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Limpar o fogão (exemplo)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Cuidados' })).toContainText('Fogão frio')
})

test('Casa no Calendário principal: semanal na Semanal e Diária; mensal nas 3; todo dia só na Diária', async ({ page }, info) => {
  const today = todayBR()
  const wd = new Date(today + 'T12:00:00Z').getUTCDay()
  const day = Number(today.slice(8))
  await page.goto('/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('button', { name: 'Criar 1 cômodo' }).click()
  const nova = async (title: string, freq: 'Todo dia' | 'Toda semana' | 'Todo mês') => {
    await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Tarefa').fill(title)
    await d.getByRole('radio', { name: freq }).click()
    if (freq === 'Toda semana') await d.getByRole('button', { name: WEEKDAYS[wd]!, exact: true }).click()
    if (freq === 'Todo mês') await d.getByRole('button', { name: `dia ${day}`, exact: true }).click()
    await d.getByRole('button', { name: 'Criar tarefa' }).click()
    await expect(d).toHaveCount(0)
  }
  await nova('Semanal da casa', 'Toda semana')
  await nova('Mensal da casa', 'Todo mês')
  await nova('Diária da casa', 'Todo dia')

  // Semanal: no dia de hoje, a semanal e a mensal; a de todo dia não
  await page.goto('/calendario?visao=semana')
  const col = page.getByRole('region', { name: new RegExp(`, dia ${day}$`) })
  await expect(col.getByText('Semanal da casa')).toBeVisible()
  await expect(col.getByText('Mensal da casa')).toBeVisible()
  await expect(page.getByText('Diária da casa')).toHaveCount(0)
  // na semana que vem, a semanal volta no mesmo dia da semana
  await page.getByRole('button', { name: 'Próxima semana' }).click()
  await expect(page.getByRole('region', { name: new RegExp(`^${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][wd]}`) }).getByText('Semanal da casa')).toBeVisible()

  // Diária: as 3
  await page.goto('/calendario?visao=dia')
  const list = page.getByRole('region', { name: 'O dia em lista' })
  for (const t of ['Semanal da casa', 'Mensal da casa', 'Diária da casa']) await expect(list.getByText(t, { exact: true })).toBeVisible()

  // Mensal: só a mensal (no celular, o mês mostra só os pontinhos)
  if (info.project.name !== 'celular') {
    await page.goto('/calendario?visao=mes')
    await expect(page.getByRole('button', { name: 'Mensal da casa', exact: true })).toBeVisible()
    await expect(page.getByText('Semanal da casa')).toHaveCount(0)
    await expect(page.getByText('Diária da casa')).toHaveCount(0)
  }
})

test('Catálogo de cômodos: situação de cada tarefa, filtro Para fazer / Feitas e o que comprar ou repor no cômodo', async ({ page }) => {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/casa/catalogo')
  const cozinha = page.getByRole('region', { name: '🍳 Cozinha (exemplo)' })
  const louca = cozinha.locator('.ct').filter({ hasText: 'Lavar a louça (exemplo)' })
  await expect(louca.locator('.ct-state')).toHaveText('para hoje')
  await page.getByRole('button', { name: /^Feitas\D*0/ }).click()
  await expect(cozinha).toContainText('Nenhuma feita ainda.')

  // check na Rotina da casa: no Catálogo vira “feita hoje” e entra em Feitas
  await page.goto('/casa/rotina')
  await page.getByRole('checkbox', { name: 'Concluir: Lavar a louça (exemplo)' }).first().click()
  await page.goto('/casa/catalogo')
  await expect(louca.locator('.ct-state')).toHaveText('feita hoje')
  await expect(cozinha.locator('.room-sum')).toContainText('1 feita')
  await page.getByRole('button', { name: /^Feitas\D*1/ }).click()
  await expect(cozinha.locator('.ct')).toHaveCount(1)
  await page.getByRole('button', { name: /^Para fazer/ }).click()
  await expect(louca).toHaveCount(0)
  await page.getByRole('button', { name: /^Todas/ }).click()

  // comprar ou repor: um desejo da Casa já ligado ao cômodo (o mesmo da Wishlist)
  await page.getByRole('button', { name: 'Comprar ou repor em 🍳 Cozinha (exemplo)' }).click()
  const d = page.getByRole('dialog')
  await expect(d.getByLabel('Cômodo')).toHaveValue(/.+/)
  await d.getByLabel('O que você quer').fill('Esponja nova')
  await d.getByRole('button', { name: /Salvar|Adicionar|Criar/ }).last().click()
  await expect(cozinha.getByRole('group', { name: /^Para comprar ou repor/ }).getByRole('button', { name: 'Esponja nova' })).toBeVisible()
  await expect(cozinha.locator('.room-sum')).toContainText('para comprar')
})

test('Casa: tarefa de várias vezes no dia (lavar a louça 3 vezes) conta cada check', async ({ page }) => {
  await page.goto('/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('button', { name: 'Criar 1 cômodo' }).click()
  await page.getByRole('radio', { name: 'Por frequência' }).click()
  await page.getByRole('button', { name: 'Nova tarefa de todo dia' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tarefa').fill('Louça (exemplo)')
  await dialog.getByLabel('Vezes no dia').fill('3')
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click()

  await page.goto('/casa/rotina')
  const box = page.getByRole('checkbox', { name: 'Concluir: Louça (exemplo)' })
  const count = page.getByLabel(/de 3 vezes hoje/).first()
  await expect(count).toHaveAccessibleName('0 de 3 vezes hoje')
  await box.click()
  await expect(count).toHaveAccessibleName('1 de 3 vezes hoje')
  await expect(box).not.toBeChecked()
  await box.click()
  await box.click()
  await expect(count).toHaveAccessibleName('3 de 3 vezes hoje')
  await expect(box).toBeChecked()
  // desmarcar tira uma vez
  await box.click()
  await expect(count).toHaveAccessibleName('2 de 3 vezes hoje')
  await expect(box).not.toBeChecked()
})

test('Montar a rotina (Casa): a tarefa “2 vezes na semana” vai para os dias e é confirmada', async ({ page }) => {
  await page.goto('/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('button', { name: 'Criar 1 cômodo' }).click()
  await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Nova tarefa da casa' })
  await dlg.getByLabel('Tarefa', { exact: true }).fill('Limpar a geladeira (teste)')
  await dlg.getByRole('radio', { name: 'Toda semana' }).click()
  await dlg.getByLabel('Quantas vezes na semana').fill('2')
  await dlg.getByRole('button', { name: /Criar/ }).click()
  await expect(dlg).toBeHidden()

  await page.goto('/casa/rotina')
  await page.getByRole('tab', { name: 'Montar a rotina' }).click()
  const plan = page.getByRole('region', { name: 'Montar a rotina' })
  // 2 vezes na semana = 2 cartões, um para cada vez
  await expect(plan.getByRole('button', { name: 'Escolher Limpar a geladeira (teste) (1 de 2) para pôr num dia' })).toBeVisible()
  await expect(plan.getByRole('button', { name: 'Escolher Limpar a geladeira (teste) (2 de 2) para pôr num dia' })).toBeVisible()
  const pick = plan.getByRole('button', { name: /^Escolher Limpar a geladeira \(teste\)/ }).first()
  for (const day of ['Segunda', 'Quinta']) {
    await pick.click()
    await plan.getByRole('region', { name: day }).getByRole('button', { name: '+ pôr aqui' }).click()
  }
  await plan.getByRole('button', { name: 'Confirmar rotina' }).click()
  await expect(plan.getByRole('status')).toContainText('Tudo confirmado')
  // tirar de um dia volta a ser rascunho; desfazer volta ao confirmado
  await plan.getByRole('button', { name: 'Tirar Limpar a geladeira (teste) de Quinta' }).click()
  await expect(plan.getByRole('status')).toContainText('Rascunho')
  await plan.getByRole('button', { name: 'Desfazer mudanças' }).click()
  await expect(plan.getByRole('status')).toContainText('Tudo confirmado')
})
