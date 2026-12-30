import { expect, test, type Page } from '@playwright/test'
import { dock, homeWith, OLD_BLOCKS } from './home'

/** Testes do Dashboard no modo local, com os exemplos de demonstração (só existem no modo local). */
async function withDemo(page: Page) {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/')
  await homeWith(page, OLD_BLOCKS)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
const indicator = (page: Page, label: string) => page.getByRole('link', { name: new RegExp(`^${label}:`) })
/** Dia da semana de hoje no fuso do app (0 = domingo). A "Academia (exemplo)" é seg, qua e sex. */
const weekdayBR = () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date()))
const habitsToday = () => 3 + ([1, 3, 5].includes(weekdayBR()) ? 1 : 0)
/** Rotina de hoje: as 2 diárias + a "Feira (exemplo)", que é aos sábados. */
// a matinal fica no bloco Beleza, a espiritual no da Espiritualidade e a da casa no bloco Casa (28/12)
const routineToday = () => 2 + (weekdayBR() === 6 ? 1 : 0)
/** Casa (só o de hoje): regar as plantas + a roupa de cama se hoje for terça + 2 da Rotina da casa de hoje. Nada atrasado de outros dias. */
const casaToday = () => 3 + (weekdayBR() === 2 ? 1 : 0)

test('indicadores vêm dos dados reais e atualizam ao concluir', async ({ page }) => {
  await withDemo(page)
  await expect(indicator(page, 'Rotina')).toHaveAccessibleName(`Rotina: ${routineToday()} pendentes`)
  await expect(indicator(page, 'Agenda')).toHaveAccessibleName(/Agenda: 3 compromissos/) // aula e reunião de hoje + terapia semanal
  await expect(indicator(page, 'Pendências')).toHaveAccessibleName('Pendências: 3 pendentes')
  await expect(indicator(page, 'Casa')).toHaveAccessibleName(`Casa: ${casaToday()} pendentes`)
  await expect(indicator(page, 'Beleza')).toHaveAccessibleName('Beleza: 2 pendentes')
  await expect(indicator(page, 'Hábitos')).toHaveAccessibleName(`Hábitos: ${habitsToday()} a fazer`)
  await expect(indicator(page, 'Conexão espiritual')).toHaveAccessibleName('Conexão espiritual: 0 registros hoje')

  await page.getByRole('checkbox', { name: 'Concluir: Estudos (exemplo)' }).click()
  await expect(indicator(page, 'Rotina')).toHaveAccessibleName(`Rotina: ${routineToday() - 1} pendentes`)
  await page.getByRole('checkbox', { name: 'Concluir: Leitura (exemplo)' }).click()
  await expect(indicator(page, 'Hábitos')).toHaveAccessibleName(`Hábitos: ${habitsToday() - 1} a fazer`)
  await page.locator('section.card', { has: page.getByRole('heading', { name: 'Casa' }) }).getByRole('checkbox', { name: 'Concluir: Regar as plantas (exemplo)' }).click()
  await expect(indicator(page, 'Casa')).toHaveAccessibleName(`Casa: ${casaToday() - 1} pendentes`)

  // indicador leva à página de origem
  await indicator(page, 'Pendências').click()
  await expect(page).toHaveURL(/\/pendencias$/)
})

test('filtros da rotina e das pendências', async ({ page }) => {
  await withDemo(page)
  const routine = page.locator('section.card', { has: page.getByRole('heading', { name: /^Rotina/ }) })
  // cada coisa só no seu bloco (28/12): a espiritual fica no bloco Espiritualidade
  await expect(routine.getByText('Estudos (exemplo)')).toBeVisible()
  await expect(routine.getByText('Momento espiritual (exemplo)')).toHaveCount(0)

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

test('a vela aparece em todas as páginas, mesmo apagada', async ({ page }, info) => {
  // no celular a vela mora dentro do + (31/12)
  const phone = info.project.name === 'celular'
  for (const path of ['/', '/pendencias', '/ouvir', '/caixa-de-entrada']) {
    await page.goto(path)
    if (phone) await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(phone ? page.getByRole('group', { name: 'Outros botões' }).getByRole('button', { name: 'Vela' }) : page.getByRole('button', { name: 'Registrar conexão espiritual (vela apagada' })).toBeVisible()
  }
})

test('registrar conexão espiritual atualiza o indicador e aparece no dia', async ({ page }) => {
  await withDemo(page)
  // a vela no canto, acima dos botões redondos, abre o registro (o indicador não tem mais "+")
  await dock(page, 'Vela')
  const dlg = page.getByRole('dialog', { name: 'Acender a vela' })
  await dlg.getByRole('button', { name: 'Momento de conexão' }).click()
  await dlg.getByRole('button', { name: 'Mais detalhes' }).click()
  await dlg.getByLabel('Tipo de conexão').selectOption('Tarô')
  await dlg.getByLabel('Nome ou título (opcional)').fill('Leitura da semana')
  await dlg.getByRole('button', { name: '15 min' }).click()
  // novo tipo criado pela usuária
  await dlg.getByLabel('Tipo de conexão').selectOption('__novo__')
  await dlg.getByLabel('Nome do novo tipo').fill('Banho de ervas')
  await dlg.getByRole('button', { name: 'Adicionar' }).click()
  await expect(dlg.getByLabel('Tipo de conexão')).toHaveValue('Banho de ervas')
  await dlg.getByRole('button', { name: 'Registrar' }).click()
  // a vela acesa aparece no Altar
  const altar = page.getByRole('dialog', { name: 'Altar de hoje' })
  await expect(altar.getByRole('region', { name: 'Feito hoje' }).getByText('Leitura da semana')).toBeVisible()
  await altar.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(indicator(page, 'Conexão espiritual')).toHaveAccessibleName('Conexão espiritual: 1 registro hoje')
  // o mini calendário mostra o registro na mini página do dia
  await page.locator('.minical-day.is-today').click()
  await expect(page.getByRole('dialog').getByText('Leitura da semana')).toBeVisible()
  await expect(page.getByRole('dialog').getByText('15 min')).toBeVisible()
  // o novo tipo continua disponível
  await page.keyboard.press('Escape')
  await dock(page, 'Vela')
  await dlg.getByRole('button', { name: 'Momento de conexão' }).click()
  await dlg.getByRole('button', { name: 'Mais detalhes' }).click()
  await expect(page.getByRole('dialog').getByRole('option', { name: 'Banho de ervas' })).toHaveCount(1)
})

test('gasto rápido: escreve do seu jeito e vai para Despesas variáveis', async ({ page }) => {
  await page.goto('/')
  await dock(page, 'Gasto')
  const d = page.getByRole('dialog', { name: 'Gasto rápido' })
  await d.getByLabel('Escreva o gasto').fill('mercado da esquina, pão e leite, 23,50 pix')
  await expect(d.getByText('Onde: Mercado da esquina')).toBeVisible()
  await expect(d.getByLabel('Categoria')).toHaveValue('alimentacao')
  await d.getByRole('button', { name: 'Guardar em Despesas variáveis' }).click()
  await expect(d).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:fin_expenses') ?? '[]') as Record<string, unknown>[])
  expect(saved).toEqual([expect.objectContaining({ description: 'Pão e leite', amount: 23.5, notes: 'Mercado da esquina', paymentMethod: 'Pix' })])
})

test('captura rápida em formato de chat salva na Caixa de entrada', async ({ page }) => {
  await withDemo(page)
  const fab = page.getByRole('button', { name: /^(Captura rápida|Adicionar)$/ })
  const nav = page.getByRole('navigation', { name: 'Atalhos' })
  if (await nav.isVisible()) {
    const f = (await fab.boundingBox())!
    const n = (await nav.boundingBox())!
    expect(f.y + f.height).toBeLessThanOrEqual(n.y)
  }
  await dock(page, 'Caixa')
  const chat = page.getByRole('dialog', { name: 'Captura rápida' })
  await expect(chat.getByText('A caixa de entrada está vazia')).toBeVisible()
  const input = chat.getByLabel('O que você não quer esquecer?')
  await input.fill('Ligar para a costureira')
  await input.press('Shift+Enter')
  await input.pressSequentially('Ajustar o vestido')
  await input.press('Enter')
  await expect(input).toHaveValue('')
  await expect(chat.getByText('Ligar para a costureira')).toBeVisible()
  await expect(chat.getByText('Ajustar o vestido')).toBeVisible()
  await expect(chat.getByText('Hoje')).toBeVisible()
  await input.fill('Comprar velas')
  await chat.getByRole('button', { name: 'Guardar na Caixa de entrada' }).click()
  await expect(chat.getByText('Comprar velas')).toBeVisible()
  const inbox = await page.evaluate(() => (JSON.parse(localStorage.getItem('vidari:dev:tasks') ?? '[]') as { title: string; area: string; notes: string | null }[]).filter((t) => t.area === 'inbox'))
  expect(inbox).toEqual([expect.objectContaining({ title: 'Ligar para a costureira', notes: 'Ajustar o vestido' }), expect.objectContaining({ title: 'Comprar velas', notes: null })])
  // as mensagens continuam lá ao reabrir
  await page.keyboard.press('Escape')
  await dock(page, 'Caixa')
  await expect(page.getByRole('dialog', { name: 'Captura rápida' }).getByText('Comprar velas')).toBeVisible()
  await page.keyboard.press('Escape')
  // não entra em Pendências
  await expect(page.getByText('Ligar para a costureira')).toHaveCount(0)
})

test('editar página: mudar o tamanho e a ordem de um bloco, e desfazer', async ({ page, isMobile }) => {
  await withDemo(page)
  const habits = page.locator('[data-block="habitos"]')
  const main = page.locator('main')
  const mw = (await main.boundingBox())!.width
  await page.getByRole('button', { name: 'Editar página' }).click()
  if (!isMobile) {
    // a borda da direita, pelo teclado: anda de ¼ em ¼ (1½ → 1¾ → 2)
    const rx = page.getByRole('button', { name: /^Largura de Hábitos/ })
    await rx.focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(rx).toHaveAccessibleName('Largura de Hábitos: 2')
  }
  await page.getByRole('button', { name: /^Altura de Hábitos/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: /^Altura de Hábitos/ })).toHaveAccessibleName('Altura de Hábitos: 1,2')
  // a alça, pelo teclado: Hábitos vai para o começo
  await page.getByRole('button', { name: /^Mover Hábitos/ }).focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('.dash-cell').first()).toHaveAttribute('data-block', 'habitos')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.dash-cell').first()).toHaveAttribute('data-block', 'rotina')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByRole('button', { name: /^Mover/ })).toHaveCount(0)
  await page.reload()
  expect((await habits.boundingBox())!.width).toBeGreaterThan(mw * 0.55)
  expect((await habits.boundingBox())!.height).toBeGreaterThan(190)
})

test('Personalizar: ligar um bloco, números, jeito dos números e botão redondo', async ({ page }) => {
  await withDemo(page)
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Personalizar' })
  // só os 11 novos (com Memórias, 28/12), o Meu ano em livros e os seis de antes
  await expect(panel.getByRole('button', { name: /: bloco$/ })).toHaveCount(19)
  await panel.getByRole('button', { name: 'Meu ano em livros: bloco' }).click()
  await panel.getByRole('tab', { name: 'Números' }).click()
  await panel.getByLabel('Pôr um número').selectOption({ label: 'Finanças › Wishlist' })
  await panel.getByRole('radio', { name: /Selos/ }).click()
  await panel.getByRole('button', { name: 'Tirar Agenda' }).click()
  await panel.getByRole('tab', { name: 'Botões' }).click()
  await panel.getByRole('combobox').first().selectOption({ label: 'Finanças › Wishlist' })
  await panel.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('.stat-strip.st-selos').first()).toBeVisible()
  await expect(page.getByRole('link', { name: /^Agenda:/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Wishlist: 1 desejo/ })).toBeVisible()
  await expect(page.locator('[data-block="x:ano-leitura"]')).toContainText('nota média')
  // o botão redondo aparece em outra página e abre a mini página
  await page.goto('/pendencias')
  await page.getByRole('button', { name: 'Abrir a mini página de Wishlist' }).click()
  const mini = page.getByRole('dialog', { name: 'Wishlist' })
  await expect(mini.getByText('Organizador de gaveta (exemplo)')).toBeVisible()
  await mini.getByRole('link', { name: 'Abrir a página Wishlist' }).click()
  await expect(page).toHaveURL(/\/wishlist/)
})

test('arrumações salvas: criar a da noite e trocar', async ({ page }) => {
  await withDemo(page)
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Personalizar' })
  await panel.getByRole('tab', { name: 'Layouts' }).click()
  await panel.getByRole('button', { name: 'Salvar a arrumação de agora' }).click()
  await panel.getByRole('button', { name: 'Domingo' }).click()
  await panel.getByLabel('Nome').fill('Calmo')
  await panel.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'Usar a arrumação Calmo' })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByText('aos domingos')).toBeVisible()
  await panel.getByRole('tab', { name: 'Blocos' }).click()
  await panel.getByRole('button', { name: 'Pendências: bloco' }).click()
  await panel.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('[data-block="pendencias"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  await panel.getByRole('tab', { name: 'Layouts' }).click()
  await panel.getByRole('button', { name: 'Usar a arrumação Principal' }).click()
  await panel.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('[data-block="pendencias"]')).toHaveCount(1)
})

test('Lua do dia e mini calendário', async ({ page }) => {
  await withDemo(page)
  await page.getByRole('button', { name: /Ver o painel da Lua/ }).click()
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
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('Lavanda')
  await page.getByRole('button', { name: /^Lavanda Lilás/ }).click()
  await page.getByRole('button', { name: 'Com as cores atuais' }).click()
  await page.getByLabel('Nome da paleta').fill('Minha lavanda')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Minha lavanda na prévia' })).toBeVisible()

  // editar abre o editor à mão: cor por elemento, com antes e depois
  await page.getByRole('button', { name: 'Editar Minha lavanda' }).click()
  const ed = page.getByRole('region', { name: 'Editar a paleta Minha lavanda' })
  await ed.getByLabel('Código HEX de Destaque').fill('#7a3fa0')
  await ed.getByLabel('Nome da paleta').fill('Lavanda escura')
  await ed.getByRole('button', { name: 'Lado a lado' }).click()
  await expect(ed.getByRole('figure', { name: 'Antes' })).toBeVisible()
  await ed.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Lavanda escura na prévia' })).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:palettes') ?? '[]'))
  expect(saved[0].tokens['color.brand']).toBe('#7a3fa0')
  expect(Object.keys(saved[0].tokens).some((k: string) => k.startsWith('pillar.') || k.startsWith('status.'))).toBe(false)

  await page.getByRole('button', { name: 'Duplicar Lavanda escura' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Lavanda escura (cópia) na prévia' })).toBeVisible()
  await page.getByRole('button', { name: 'Excluir Lavanda escura (cópia)' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Lavanda escura (cópia) na prévia' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Desfazer', exact: true })).toBeVisible()
})

test('paleta à mão: criar do zero, ver o contraste e usar', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('button', { name: 'Criar a minha' }).click()
  const ed = page.getByRole('region', { name: 'Criar minha paleta' })
  await ed.getByRole('button', { name: 'Salvar e usar' }).click()
  await expect(ed.getByText('Dê um nome para a paleta.')).toBeVisible()
  await ed.getByLabel('Nome da paleta').fill('Rosa antigo')
  await ed.getByLabel('Código HEX de Fundo').fill('#f6ece9')
  await ed.getByLabel('Código HEX de Destaque').fill('#a35468')
  // texto quase da cor do fundo: avisa do contraste
  await ed.getByLabel('Código HEX de Texto', { exact: true }).fill('#eee2df')
  await expect(ed.getByRole('status')).toContainText('atenção')
  await expect(ed.getByRole('figure', { name: 'Como fica' })).toBeVisible()
  await ed.getByLabel('Código HEX de Texto', { exact: true }).fill('#3a2a2e')
  await expect(ed.getByRole('status')).toContainText('bom de ler')
  await ed.getByRole('button', { name: 'Salvar e usar' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Rosa antigo na prévia' })).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:palettes') ?? '[]'))
  expect(saved[0].tokens['color.bg']).toBe('#f6ece9')
  expect(saved[0].tokens['color.brand']).toBe('#a35468')
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-brand').trim().toLowerCase())).toBe('#a35468')
})

test('minha própria paleta: Redefinir uma cor e Restaurar a original', async ({ page }) => {
  await page.goto('/sistema/aparencia')
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('button', { name: 'Criar a minha' }).click()
  const ed = page.getByRole('region', { name: 'Criar minha paleta' })
  const hex = ed.getByLabel('Código HEX de Destaque')
  const original = await hex.inputValue()
  await expect(ed.getByRole('button', { name: 'Redefinir Destaque' })).toBeDisabled()
  await hex.fill('#123456')
  await ed.getByLabel('Código HEX de Fundo').fill('#fafafa')
  await ed.getByRole('button', { name: 'Redefinir Destaque' }).click()
  await expect(hex).toHaveValue(original)
  await expect(ed.getByLabel('Código HEX de Fundo')).toHaveValue('#fafafa')
  await ed.getByRole('button', { name: 'Restaurar a original' }).click()
  await expect(ed.getByLabel('Código HEX de Fundo')).not.toHaveValue('#fafafa')
  await expect(ed.getByRole('button', { name: 'Restaurar a original' })).toBeDisabled()
  await ed.getByRole('button', { name: 'Cancelar' }).click()
  await expect(ed).toHaveCount(0)
})

test('Página por página: várias páginas de uma vez, só elas mudam', async ({ page }) => {
  await page.goto('/sistema/aparencia')
  await page.getByRole('button', { name: 'Escolher páginas' }).click()
  await page.getByRole('radio', { name: 'Várias páginas' }).click()
  await page.getByRole('checkbox', { name: 'Casa', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Hábitos', exact: true }).check()
  await expect(page.getByText('2 selecionadas')).toBeVisible()
  await page.getByRole('button', { name: 'Editar a aparência delas' }).click()
  await expect(page.getByText('Editando 2 páginas:')).toBeVisible()
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('Lavanda')
  await page.getByRole('button', { name: /^Lavanda Lilás/ }).click()
  await page.getByRole('region', { name: 'Salvar aparência' }).getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => {
    const layers = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:appearance_layers') ?? '[]'))
    return layers.filter((l: { scope: string; tokens: object }) => l.scope === 'page' && Object.keys(l.tokens).length).map((l: { pageKey: string }) => l.pageKey).sort()
  }).toEqual(['casa', 'habitos'])
  const layers = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:appearance_layers') ?? '[]'))
  expect(Object.keys(layers.find((l: { scope: string }) => l.scope === 'global')?.tokens ?? {}).length).toBe(0)
})

test('paleta a partir de uma foto', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('button', { name: 'Da foto' }).click()
  // imagem de teste com três faixas de cor, gerada no navegador
  const png = await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 90
    c.height = 30
    const x = c.getContext('2d')!
    ;['#f2e6ea', '#b04a82', '#3c6e52'].forEach((col, i) => {
      x.fillStyle = col
      x.fillRect(i * 30, 0, 30, 30)
    })
    return c.toDataURL('image/png').split(',')[1]!
  })
  await page.locator('input[type=file]').setInputFiles({ name: 'paleta.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  const dlg = page.getByRole('dialog')
  await expect(dlg.getByText('Paleta gerada')).toBeVisible()
  await expect(dlg.getByRole('button', { name: /como cor principal/ })).toHaveCount(3)
  await dlg.getByRole('button', { name: 'Usar #3c6e52 como cor principal' }).click()
  await dlg.getByLabel('Nome da paleta').fill('Do Pinterest')
  await dlg.getByRole('button', { name: 'Salvar em Minhas paletas' }).click()
  await expect(page.getByRole('button', { name: 'Ver a paleta Do Pinterest na prévia' })).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:palettes') ?? '[]'))
  expect(saved[0].tokens['color.brand']).toBe('#3c6e52')
})

test('a página inicial começa com os 10 blocos: marcar treino, conta e o que acaba no estoque', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-block]')).toHaveCount(12)
  await page.evaluate(() => {
    const now = new Date()
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now)
    const day = new Date(`${today}T12:00:00Z`)
    const base = (n: number) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, createdAt: now.toISOString(), updatedAt: now.toISOString(), position: n })
    const put = (c: string, rows: object[]) => localStorage.setItem(`vidari:dev:${c}`, JSON.stringify(rows))
    const due = new Date(day.getTime() + 3 * 86400000).toISOString().slice(0, 10)
    const far = new Date(day.getTime() + 20 * 86400000).toISOString().slice(0, 10)
    put('routine_blocks', [{ ...base(1), title: 'Rotina de beleza (teste)', frequency: 'diario', pillar: 'beleza', steps: [{ id: 'a', text: 'Lavar o rosto', miniId: 'm' }], weekdays: [] }])
    put('fit_sessions', [{ ...base(2), name: 'Abdômen (teste)', modality: 'Musculação', weekdays: [day.getUTCDay()], durationMin: 35, items: [] }])
    put('fin_bills', [{ ...base(3), name: 'Internet (teste)', amount: 99.9, dueDate: due, status: 'pendente' }, { ...base(4), name: 'Longe (teste)', amount: 10, dueDate: far, status: 'pendente' }])
    put('food_items', [{ ...base(5), kind: 'ingrediente', name: 'Arroz (teste)', unit: 'kg', stock: 0.5, stockMin: 1, stockIdeal: 2.5, priceEst: 13.8, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false }])
  })
  await page.reload()
  const rows = (c: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(`vidari:dev:${k}`) ?? '[]') as Record<string, unknown>[], c)
  const block = (id: string) => page.locator(`[data-block="x:${id}"]`)

  // a rotina de beleza com mini rotina também aparece
  await block('beleza-hoje').getByRole('checkbox', { name: 'Concluir: Rotina de beleza (teste)' }).click()
  await expect(block('beleza-hoje')).toContainText('1/1')
  await block('treinos').getByRole('checkbox', { name: 'Concluir: Abdômen (teste)' }).click()
  await expect(block('treinos')).toContainText('1/1')
  // 28/12: no Semanal, o treino da semana na mesma lista; no Mensal, só o que é do mês (e o filtro fica guardado)
  await block('treinos').getByRole('radio', { name: 'Semanal' }).click()
  await expect(block('treinos').getByRole('checkbox', { name: 'Concluir: Abdômen (teste), hoje' })).toHaveAttribute('aria-checked', 'true')
  await block('treinos').getByRole('radio', { name: 'Mensal' }).click()
  await expect(block('treinos')).toContainText('Nenhum treino mensal neste mês')
  await expect(block('beleza-hoje').getByRole('radio', { name: 'Diária' })).toHaveAttribute('aria-checked', 'true')
  await expect(block('contas')).toContainText('vence em 3 dias')
  await expect(block('contas')).not.toContainText('Longe (teste)')
  await block('contas').getByRole('button', { name: 'Pagar Internet (teste)' }).click()
  await expect(block('contas')).toContainText('paga hoje')

  // o que acaba: marcar abre a compra já preenchida, lança em Finanças e volta ao estoque
  await expect(block('acabando')).toContainText('comprar 2 kg')
  await block('acabando').getByRole('checkbox', { name: 'Comprei: Arroz (teste)' }).click()
  await page.getByRole('dialog', { name: 'Comprado: Arroz (teste)' }).getByRole('button', { name: 'Marcar comprado' }).click()
  await expect(block('acabando')).toContainText('Nada acabando')
  expect(await rows('food_items')).toEqual([expect.objectContaining({ stock: 2.5 })])
  expect(await rows('fin_expenses')).toEqual([expect.objectContaining({ description: 'Arroz (teste)', amount: 13.8 })])
  expect(await rows('shop_items')).toEqual([expect.objectContaining({ status: 'comprado', paid: 13.8 })])
})
