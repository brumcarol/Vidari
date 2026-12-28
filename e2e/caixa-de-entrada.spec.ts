import { expect, test, type Page } from '@playwright/test'
import { homeWith } from './home'
import { openFullPage } from './peek'

/** Testes da Caixa de entrada no modo local (cada teste começa com o navegador vazio). */
const capture = async (page: Page, text: string) => {
  const box = page.getByLabel('Capturar algo novo')
  await box.fill(text)
  await box.press('Enter')
}
const list = (page: Page) => page.getByRole('list', { name: 'Itens da Caixa de entrada' })
/** abre os lugares de uma anotação da lista (28/12: todas aparecem, com a sugestão de cada uma) */
const row = (page: Page, title: string) => list(page).getByRole('listitem').filter({ has: page.getByRole('button', { name: title, exact: true }) })
const front = async (page: Page, title: string) => {
  const more = page.getByRole('button', { name: `Outro lugar: ${title}` })
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
}
const counter = (page: Page) => page.locator('header p[aria-live]')

test('capturar, buscar, editar, resolver e excluir com desfazer', async ({ page }) => {
  await page.goto('/caixa-de-entrada')
  await expect(page.getByText('Tudo organizado')).toBeVisible()

  await capture(page, 'Comprar presente da Ana\nalgo de cerâmica')
  await capture(page, 'Ligar para a ótica')
  await expect(list(page).getByRole('listitem')).toHaveCount(2)
  await expect(list(page).getByRole('listitem').first()).toContainText('Ligar para a ótica') // mais recente primeiro
  await front(page, 'Comprar presente da Ana')
  await expect(list(page).getByText(/Registrado hoje às/)).toBeVisible()
  await expect(list(page).getByText('algo de cerâmica')).toBeVisible()
  await front(page, 'Ligar para a ótica')
  await expect(counter(page)).toHaveText('2 itens esperando para ser organizados.')

  // busca sem acento encontra a descrição
  await page.getByRole('searchbox').fill('ceramica')
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('searchbox').fill('')
  await page.getByRole('radio', { name: 'Parados há mais de 7 dias' }).click()
  await expect(page.getByText('Nada encontrado')).toBeVisible()
  await page.getByRole('radio', { name: 'Todas' }).click()

  // editar
  await page.getByRole('button', { name: 'Editar: Ligar para a ótica' }).click()
  await page.getByRole('dialog').getByLabel('Título').fill('Ligar para a ótica Bella')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect(list(page).getByText('Ligar para a ótica Bella')).toBeVisible()

  // resolver e desfazer
  await page.getByRole('checkbox', { name: 'Marcar como resolvido: Ligar para a ótica Bella' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(2)

  // excluir e desfazer
  await front(page, 'Comprar presente da Ana')
  await page.getByRole('button', { name: 'Excluir: Comprar presente da Ana' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(2)

  // continua salvo depois de recarregar
  await page.reload()
  await expect(list(page).getByRole('listitem')).toHaveCount(2)
  // tocar no nome abre a paginazinha do item, como em todo o app
  await front(page, 'Comprar presente da Ana')
  await list(page).getByRole('button', { name: 'Comprar presente da Ana', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Paginazinha' })).toContainText('Comprar presente da Ana')
})

test('organizar como tarefa e como compromisso aparece no Dashboard', async ({ page }) => {
  await page.goto('/caixa-de-entrada')
  await capture(page, 'Trocar a lâmpada da sala')
  await capture(page, 'Consulta com a dermatologista')
  await capture(page, 'Aniversário da prima')

  await front(page, 'Trocar a lâmpada da sala')
  await page.getByRole('button', { name: 'Organizar: Trocar a lâmpada da sala' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Vai para').selectOption('casa')
  await dlg.getByLabel('Prazo (opcional)').fill(await page.evaluate(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })))
  await dlg.getByRole('button', { name: 'Mover' }).click()
  await expect(page.getByText('Movido para Casa.')).toBeVisible()
  await expect(list(page).getByRole('listitem')).toHaveCount(2)

  // tocar em “Calendário” já abre a janela em compromisso
  await front(page, 'Consulta com a dermatologista')
  await list(page).getByRole('button', { name: 'Calendário', exact: true }).click()
  await expect(dlg.getByRole('radio', { name: 'Compromisso no Calendário' })).toBeChecked()
  await dlg.getByLabel('Início (opcional)').fill('23:30')
  await dlg.getByLabel('Local (opcional)').fill('Clínica')
  await expect(dlg.getByRole('button', { name: 'Automático' })).toHaveAttribute('aria-pressed', 'true')
  await dlg.getByRole('button', { name: 'Criar compromisso' }).click()

  // só na visão mensal: fica fora da Agenda da semana
  await front(page, 'Aniversário da prima')
  await page.getByRole('button', { name: 'Organizar: Aniversário da prima' }).click()
  await dlg.getByRole('radio', { name: 'Compromisso no Calendário' }).click()
  await dlg.getByRole('button', { name: 'Mensal' }).click()
  await expect(dlg.getByRole('button', { name: 'Automático' })).toHaveAttribute('aria-pressed', 'false')
  await expect(dlg.getByRole('button', { name: 'Diária' })).toHaveAttribute('aria-pressed', 'false')
  await dlg.getByRole('button', { name: 'Mensal' }).click()
  await dlg.getByRole('button', { name: 'Criar compromisso' }).click()
  await expect(dlg.getByText('Escolha pelo menos uma visão do Calendário.')).toBeVisible()
  await dlg.getByRole('button', { name: 'Mensal' }).click()
  await dlg.getByRole('button', { name: 'Criar compromisso' }).click()
  await expect(page.getByText('Tudo organizado')).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('link', { name: /^Casa: 1 pendente/ })).toBeVisible()
  // o compromisso de hoje conta no resumo do dia (o bloco Agenda saiu da página principal)
  await expect(page.getByRole('link', { name: /^Agenda: 1 compromisso$/ })).toBeVisible()
  // o mini calendário (visão mensal), ligado como bloco, marca o dia
  await homeWith(page, [['minicalendario', 1, 2]])
  await expect(page.locator('section.card', { has: page.getByRole('heading', { name: 'Calendário' }) }).locator('.minical-day.is-today')).toHaveAttribute('aria-label', /com compromissos/)

  // a página da tarefa conta de onde ela veio
  const today = await page.evaluate(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }))
  await page.goto(`/calendario?visao=semana&data=${today}`)
  await page.getByRole('button', { name: 'Trocar a lâmpada da sala', exact: true }).first().click()
  await openFullPage(page)
  await expect(page).toHaveURL(/\/ver\/tarefa\//)
  await expect(page.getByRole('article', { name: 'Tarefa: Trocar a lâmpada da sala' }).getByText(/^Caixa de entrada · /)).toBeVisible()
})

test('selecionar vários itens e mover de uma vez; contador no menu', async ({ page }, info) => {
  await page.goto('/caixa-de-entrada')
  for (const t of ['Item um', 'Item dois', 'Item três']) await capture(page, t)
  await expect(counter(page)).toHaveText('3 itens esperando para ser organizados.')
  if (info.project.name === 'computador') await expect(page.getByRole('link', { name: /Caixa de entrada/ }).locator('.nav-badge')).toHaveText('3')

  await page.getByRole('button', { name: 'Selecionar', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Selecionar: Item um' }).click()
  await page.getByRole('checkbox', { name: 'Selecionar: Item dois' }).click()
  await page.getByRole('toolbar', { name: 'Ações para os itens selecionados' }).getByRole('button', { name: 'Mover para…' }).click()
  await page.getByRole('dialog').getByLabel('Vai para').selectOption('pendencias')
  await page.getByRole('dialog').getByRole('button', { name: 'Mover' }).click()
  await expect(page.getByText('2 itens movidos para Pendências.')).toBeVisible()
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(counter(page)).toHaveText('1 item esperando para ser organizado.')
  if (info.project.name === 'computador') await expect(page.getByRole('link', { name: /Caixa de entrada/ }).locator('.nav-badge')).toHaveText('1')

  // sem rolagem lateral no celular
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('tocar no item abre a página da captura (não a de tarefa) e resolver fecha', async ({ page }) => {
  await page.goto('/caixa-de-entrada')
  await capture(page, 'Ideia de presente\nalgo de cerâmica')
  await list(page).getByRole('button', { name: 'Ideia de presente', exact: true }).click()
  const box = page.getByRole('dialog')
  await expect(box.getByText(/Registrado hoje às/)).toBeVisible()
  await expect(box.getByText('algo de cerâmica')).toBeVisible()
  await expect(box.getByRole('button', { name: /Ver o dia|Adiar/ })).toHaveCount(0)
  await box.getByRole('button', { name: 'Organizar' }).click()
  await page.getByRole('dialog', { name: 'Organizar' }).getByRole('button', { name: 'Cancelar' }).click()
  await box.getByRole('button', { name: 'Resolvido' }).click()
  await expect(box).toHaveCount(0)
  await expect(page.getByText('Tudo organizado')).toBeVisible()
})

test('cada anotação vem com uma sugestão: levar, aceitar todas, outro lugar e desfazer', async ({ page }) => {
  await page.goto('/caixa-de-entrada')
  await capture(page, 'dentista amanhã 15h')
  await capture(page, 'gastei 40 no mercado')
  await capture(page, 'Regar as plantas')
  await expect(page.getByText('3 para organizar', { exact: true })).toBeVisible()
  // levar uma: vira compromisso; desfazer devolve a anotação e tira o compromisso
  await page.getByRole('button', { name: 'Levar para Calendário: dentista amanhã 15h' }).click()
  await expect(page.getByText('Levado para Calendário.')).toBeVisible()
  await expect(list(page).getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(3)
  const saved = (k: string) => page.evaluate((c) => (JSON.parse(localStorage.getItem(`vidari:dev:${c}`) ?? '[]') as { deletedAt?: string }[]).filter((x) => !x.deletedAt).length, k)
  await expect.poll(() => saved('events')).toBe(0)
  // outro lugar, num toque
  await front(page, 'Regar as plantas')
  await row(page, 'Regar as plantas').getByRole('button', { name: 'Beleza', exact: true }).click()
  await expect(page.getByText('Movido para Beleza.')).toBeVisible()
  // todas de uma vez
  await page.getByRole('button', { name: /^Aceitar/ }).click()
  await expect(page.getByText('Tudo organizado')).toBeVisible()
  await expect.poll(() => saved('events')).toBe(1)
  await expect.poll(() => saved('fin_expenses')).toBe(1)
})

test('quem tinha outras visualizações salvas abre no desenho novo, e as antigas continuam nas abas', async ({ page }) => {
  await page.goto('/caixa-de-entrada')
  await capture(page, 'Regar as plantas')
  await expect(list(page)).toBeVisible()
  await page.evaluate(() => {
    const at = new Date().toISOString()
    const row = (type: string, position: number) => ({ id: crypto.randomUUID(), pageKey: 'inbox', source: 'tasks', type, name: type, position, config: { filters: [], sorts: [], options: {} }, createdAt: at, updatedAt: at })
    localStorage.setItem('vidari:dev:views', JSON.stringify([row('cards', 0), { ...row('list', 1), config: { filters: [], sorts: [], options: { listStyle: 'notion' } } }]))
  })
  await page.reload()
  await expect(list(page).locator('.ibx-title')).toHaveText('Regar as plantas')
  // nas outras visualizações, tocar abre a paginazinha (não o editar), como no resto do app
  await page.getByRole('tab', { name: 'Cards' }).click()
  await page.getByRole('button', { name: 'Abrir Regar as plantas' }).click()
  await expect(page.getByRole('dialog', { name: 'Paginazinha' })).toContainText('Regar as plantas')
})
