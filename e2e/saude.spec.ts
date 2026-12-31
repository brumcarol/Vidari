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
    ['/pilares/saude/medicos/profissionais', 'Profissionais'],
    ['/pilares/saude/medicos/especialidades', 'Especialidades'],
    ['/corpo/treinos', 'Treinos'],
    ['/corpo/treinos/rotina', 'Rotina de treinos'],
    ['/corpo/treinos/catalogo-de-treinos', 'Catálogo de treinos'],
    ['/corpo/treinos/catalogo-de-exercicios', 'Catálogo de exercícios'],
    ['/pilares/saude/progresso', 'Progresso'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  const areas = page.getByRole('tablist', { name: 'Partes do Progresso' })
  for (const tab of ['Médicos', 'Alimentação', 'Treinos', 'Fotos', 'Corpo', 'Registros', 'Geral']) await areas.getByRole('tab', { name: tab }).click()
  expect(errors).toEqual([])
})

test('Médicos: especialidade, profissional e consulta que vira realizada', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/pilares/saude/medicos/especialidades')
  const specs = page.getByRole('group', { name: 'Especialidades' })
  await expect(specs.getByRole('button', { name: /Dentista/ })).toBeVisible()

  await page.getByRole('button', { name: 'Especialidade', exact: true }).click()
  let dlg = page.getByRole('dialog', { name: 'Nova especialidade' })
  await dlg.getByLabel('Nome').fill('Dermatologista (exemplo)')
  await dlg.getByRole('button', { name: 'Criar especialidade' }).click()
  await expect(dlg).toBeHidden()
  // a especialidade nova abre na mesma página, embaixo dos cartões, com consulta, exame e procedimento
  await expect(page.getByRole('heading', { name: 'Dermatologista (exemplo)' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exame', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Profissional', exact: true }).click()
  dlg = page.getByRole('dialog', { name: 'Novo profissional ou clínica' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Dra. Exemplo')
  await dlg.getByRole('group', { name: 'Outras especialidades' }).getByRole('button', { name: /Dentista/ }).click()
  await dlg.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(dlg).toBeHidden()
  await expect(page.getByRole('group', { name: 'Profissionais' }).getByRole('button', { name: /Dra. Exemplo/ })).toBeVisible()

  await page.getByRole('button', { name: 'Consulta', exact: true }).click()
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
  await page.getByRole('group', { name: 'Partes de Médicos' }).getByRole('button', { name: /Realizados/ }).click()
  await expect(page.getByRole('list', { name: 'Consultas, exames e procedimentos' }).getByText('Consulta de rotina (exemplo)', { exact: true })).toBeVisible()
  // os cartões continuam ali; tocar de novo tira o filtro
  await expect(specs.getByRole('button', { name: /Dermatologista \(exemplo\)/ })).toContainText('última hoje')
  await specs.getByRole('button', { name: /Dermatologista \(exemplo\)/ }).click()
  await expect(page.getByRole('region', { name: 'Dermatologista (exemplo)' })).toHaveCount(0)
  // o catálogo mostra as duas especialidades da mesma pessoa
  await page.goto('/pilares/saude/medicos/profissionais')
  await expect(page.getByRole('group', { name: 'Profissionais' }).getByRole('button', { name: /Dra. Exemplo/ })).toContainText('Dermatologista (exemplo), Dentista')
  // a semana da Saúde mostra no dia o que foi registrado
  await page.goto('/pilares/saude')
  await expect(page.getByRole('group', { name: 'Dias da semana' }).getByRole('button', { pressed: true })).toHaveAccessibleName(/algo feito/)
  await expect(page.getByText('Consulta de rotina (exemplo)')).toBeVisible()
  expect(errors).toEqual([])
})

test('Treinos: exercício com movimento, série em todos os dias, Iniciar treino e histórico', async ({ page }) => {
  const errors = await noErrors(page)
  page.on('dialog', (d) => void d.accept())
  await page.goto('/corpo/treinos/catalogo-de-exercicios')
  await page.getByRole('button', { name: 'Exercício', exact: true }).click()
  let dlg = page.getByRole('dialog', { name: 'Novo exercício' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Agachamento (exemplo)')
  await dlg.getByLabel('Modalidade').fill('Musculação')
  await dlg.getByLabel('Séries', { exact: true }).fill('2')
  await dlg.getByLabel('Repetições', { exact: true }).fill('10')
  await dlg.getByRole('button', { name: 'Criar exercício' }).click()
  await expect(dlg).toBeHidden()

  const card = page.getByRole('article').filter({ hasText: 'Agachamento (exemplo)' })
  // o nome é reconhecido: o exercício já vem com a animação
  await expect(card.getByRole('img', { name: 'Animação: Agachamento' })).toBeVisible()

  await page.goto('/corpo/treinos/catalogo-de-treinos')
  await page.getByRole('button', { name: 'Treino', exact: true }).click()
  dlg = page.getByRole('dialog', { name: 'Novo treino' })
  await dlg.getByLabel('Modalidade').fill('Musculação')
  await dlg.getByLabel('Foco do dia').fill('Pernas')
  const days = dlg.getByRole('group', { name: 'Dias da semana' })
  for (const b of await days.getByRole('button').all()) if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
  await dlg.getByRole('button', { name: 'Criar treino' }).click()
  await expect(dlg).toBeHidden()

  // a página da série abre: escolher vários exercícios de uma vez (um da biblioteca e um novo, criado pelo nome)
  await expect(page.getByRole('heading', { name: 'Musculação · Pernas', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Adicionar exercícios' }).first().click()
  const pick = page.getByRole('dialog', { name: 'Musculação · Pernas' })
  await pick.getByRole('button', { name: /Agachamento \(exemplo\)/ }).click()
  await pick.getByLabel('Buscar ou criar exercício').fill('Prancha (exemplo)')
  await pick.getByRole('button', { name: /Criar “Prancha \(exemplo\)”/ }).click()
  await pick.getByRole('button', { name: 'Adicionar 2 exercícios' }).click()
  await expect(pick).toBeHidden()
  const list = page.getByRole('list', { name: 'Exercícios do treino' })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  // séries só nesta série, numa janela pequena
  await page.getByRole('button', { name: 'Séries e repetições de Prancha (exemplo)' }).click()
  const rx = page.getByRole('dialog', { name: 'Prancha (exemplo)' })
  await rx.getByLabel('Séries', { exact: true }).fill('3')
  await rx.getByLabel('Tempo', { exact: true }).fill('40 s')
  await rx.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('button', { name: 'Séries e repetições de Prancha (exemplo)' })).toContainText('3 × 40 s')
  // mudar a ordem: a Prancha sobe para o primeiro lugar
  await page.getByRole('button', { name: 'Subir Prancha (exemplo)' }).click()
  await expect(list.getByRole('listitem').first()).toContainText('Prancha (exemplo)')
  await page.getByRole('button', { name: 'Tirar Prancha (exemplo) deste treino' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(1)

  await page.goto('/corpo/treinos')
  await page.getByRole('button', { name: 'Iniciar treino: Musculação · Pernas' }).click()
  const run = page.getByRole('dialog', { name: 'Musculação · Pernas' })
  await expect(run.getByRole('heading', { name: 'Agachamento (exemplo)' })).toBeVisible()
  await run.getByRole('button', { name: 'Marcar a série 1 como feita' }).click()
  await expect(run.getByRole('timer')).toHaveCount(0)
  await run.getByRole('button', { name: 'Terminar' }).click()
  await run.getByRole('button', { name: 'Salvar treino' }).click()
  await expect(run).toBeHidden()

  await page.goto('/corpo/treinos/evolucao')
  await expect(page.getByRole('region', { name: 'Histórico de treinos' }).getByRole('button', { name: /Musculação · Pernas/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('Exercícios em movimento: os prontos, guardar, e o nome que não é reconhecido', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/corpo/treinos/catalogo-de-exercicios')
  const cat = page.getByRole('region', { name: 'Catálogo de exercícios' })
  const kinds = cat.getByRole('group', { name: 'Modalidade' })
  // os músculos aparecem ao escolher a modalidade, e ela escolhe quais ficam
  await expect(cat.getByRole('group', { name: 'Músculos' })).toHaveCount(0)
  await kinds.getByRole('button', { name: /^Musculação/ }).click()
  await cat.getByRole('group', { name: 'Músculos' }).getByRole('button', { name: 'Panturrilhas' }).click()
  await expect(cat.getByRole('article', { name: /panturrilha/i }).first()).toBeVisible()
  await expect(cat.getByRole('article', { name: 'Agachamento' })).toHaveCount(0)
  await cat.getByRole('button', { name: 'Escolher músculos' }).click()
  await page.getByRole('group', { name: 'Músculos dos filtros' }).getByRole('button', { name: 'Peito' }).click()
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(cat.getByRole('button', { name: 'Peito', exact: true })).toHaveCount(0)
  await kinds.getByRole('button', { name: /^Pilates/ }).click()
  await expect(cat.getByRole('article', { name: 'Tesoura' })).toBeVisible()

  await kinds.getByRole('button', { name: /^Yoga/ }).click()
  await cat.getByRole('searchbox', { name: 'Buscar exercício' }).fill('postura da criança')
  const child = cat.getByRole('article', { name: 'Postura da criança' })
  await expect(child.getByRole('img', { name: 'Animação: Postura da criança' })).toBeVisible()
  await child.getByRole('button', { name: 'Pausar Postura da criança' }).click()
  await expect(child.getByRole('button', { name: 'Tocar Postura da criança' })).toBeVisible()
  // pôr num treino já guarda o exercício pronto como dela
  await child.getByRole('button', { name: 'pôr num treino' }).click()
  await page.getByRole('dialog', { name: /Postura da criança/ }).getByRole('button', { name: 'Pronto' }).click()
  await expect(child.getByRole('button', { name: 'Favoritar Postura da criança' })).toBeVisible()

  await page.getByRole('button', { name: 'Exercício', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Novo exercício' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Natação (exemplo)')
  const field = dlg.getByRole('region', { name: 'Movimento' })
  await expect(field.getByText('Não reconheci esse nome')).toBeVisible()
  await field.getByLabel('Escolher o movimento').selectOption({ label: 'Superman' })
  await expect(field.getByRole('img', { name: 'Animação: Superman' })).toBeVisible()
  await field.getByLabel('Escolher o movimento').selectOption({ label: 'Sem animação' })
  await dlg.getByRole('button', { name: 'Criar exercício' }).click()
  await expect(dlg).toBeHidden()
  await expect(page.getByRole('article').filter({ hasText: 'Natação (exemplo)' }).getByText('Sem demonstração')).toBeVisible()
  expect(errors).toEqual([])
})

test('Séries: os dias de cada série por toque, a semana da modalidade e o exercício com “Pôr num treino”', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/corpo/treinos/catalogo-de-treinos')
  await page.getByRole('button', { name: 'Treino', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Novo treino' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Musculação A')
  await dlg.getByLabel('Modalidade').fill('Musculação')
  await dlg.getByLabel('Foco do dia').fill('Abdômen')
  await dlg.getByRole('button', { name: 'Criar treino' }).click()
  await expect(page.getByRole('heading', { name: 'Musculação A', level: 1 })).toBeVisible()

  await page.goto('/corpo/treinos/catalogo-de-treinos')
  await page.getByRole('button', { name: 'Domingo: Musculação A' }).click()
  await expect(page.getByRole('button', { name: 'Domingo: Musculação A' })).toHaveAttribute('aria-pressed', 'true')
  // a Rotina mostra o treino no domingo, e o Iniciar
  await page.goto('/corpo/treinos/rotina')
  const domingo = page.getByRole('region', { name: 'Domingo' })
  await expect(domingo).toContainText('Musculação A')
  await expect(domingo.getByRole('button', { name: 'Iniciar Musculação A' })).toBeVisible()
  // e a página de montar abre com ele encaixado
  await page.goto('/corpo/treinos/montar-a-rotina')
  await expect(page.getByRole('heading', { level: 1, name: 'Montar a rotina' })).toBeVisible()
  await expect(page.getByText('Musculação A').first()).toBeVisible()

  await page.goto('/corpo/treinos/catalogo-de-exercicios')
  await page.getByRole('button', { name: 'Exercício', exact: true }).click()
  const ex = page.getByRole('dialog', { name: 'Novo exercício' })
  await ex.getByLabel('Nome', { exact: true }).fill('Abdominal (exemplo)')
  await ex.getByLabel('Modalidade').fill('Musculação')
  // a janela do lado rola até o fim (antes, no computador, a roda do mouse não descia)
  await ex.hover()
  await page.mouse.wheel(0, 2000)
  await expect.poll(() => ex.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await ex.getByRole('button', { name: 'Criar exercício' }).click()
  await page.getByRole('button', { name: /Abdominal \(exemplo\)/ }).first().click()
  await page.getByRole('button', { name: 'Abrir página' }).click()
  await page.getByRole('button', { name: 'Pôr num treino' }).click()
  const put = page.getByRole('dialog', { name: /Pôr “Abdominal \(exemplo\)” num treino/ })
  await put.getByRole('button', { name: /Musculação A/ }).click()
  await put.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByRole('region', { name: 'Nos treinos' })).toContainText('Musculação A')
  // fazer só este exercício, sem série
  await page.getByRole('button', { name: 'Fazer só este agora' }).click()
  const run = page.getByRole('dialog', { name: 'Abdominal (exemplo)' })
  await expect(run.getByRole('heading', { name: 'Abdominal (exemplo)', level: 3 })).toBeVisible()
  expect(errors).toEqual([])
})

test('Rotina do dia: o treino do plano entra sozinho, com check e Iniciar', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/corpo/treinos/catalogo-de-treinos')
  await page.getByRole('button', { name: 'Treino', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Novo treino' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Alongamento (exemplo)')
  await dlg.getByLabel('Modalidade').fill('Alongamento')
  const days = dlg.getByRole('group', { name: 'Dias da semana' })
  for (const b of await days.getByRole('button').all()) if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click()
  await dlg.getByRole('button', { name: 'Criar treino' }).click()
  await expect(page.getByRole('heading', { name: 'Alongamento (exemplo)', level: 1 })).toBeVisible()

  await page.goto('/calendario?visao=dia')
  await expect(page.getByRole('button', { name: 'Iniciar treino: Alongamento (exemplo)' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Concluir: Alongamento (exemplo)' }).click()
  await expect(page.getByRole('checkbox', { name: 'Concluir: Alongamento (exemplo)' })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Iniciar treino: Alongamento (exemplo)' })).toHaveCount(0)

  await page.goto('/corpo/treinos')
  await page.goto('/corpo/treinos/evolucao')
  await expect(page.getByRole('region', { name: 'Histórico de treinos' }).getByRole('button', { name: /Alongamento \(exemplo\)/ })).toBeVisible()

  // tirar o check apaga o registro rápido
  await page.goto('/calendario?visao=dia')
  await page.getByRole('checkbox', { name: 'Concluir: Alongamento (exemplo)' }).click()
  await expect(page.getByRole('checkbox', { name: 'Concluir: Alongamento (exemplo)' })).not.toBeChecked()
  expect(errors).toEqual([])
})

test('Médicos: as visualizações do olho (cartões, tabela, quadro e calendário)', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/pilares/saude/medicos')
  await page.getByRole('button', { name: 'Consulta, exame ou procedimento' }).click()
  const dlg = page.getByRole('dialog', { name: 'Nova consulta, exame ou procedimento' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Ultrassom (exemplo)')
  await dlg.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(dlg).toBeHidden()
  await page.getByRole('group', { name: 'Partes de Médicos' }).getByRole('button', { name: /A fazer/ }).click()
  const views = page.getByRole('tablist', { name: 'Visualização de Médicos' })
  for (const v of ['Lista', 'Cartões', 'Tabela', 'Quadro', 'Calendário']) await expect(views.getByRole('tab', { name: v })).toBeVisible()
  await views.getByRole('tab', { name: 'Cartões' }).click()
  await expect(page.getByRole('article').filter({ hasText: 'Ultrassom (exemplo)' })).toBeVisible()
  await views.getByRole('tab', { name: 'Tabela' }).click()
  await expect(page.getByRole('table').getByText('Ultrassom (exemplo)')).toBeVisible()
  await views.getByRole('tab', { name: 'Quadro' }).click()
  await page.getByLabel('Mover Ultrassom (exemplo) para').selectOption('agendado')
  await expect(page.getByRole('region', { name: 'Agendado' })).toContainText('Ultrassom (exemplo)')
  await views.getByRole('tab', { name: 'Calendário' }).click()
  await expect(page.getByRole('region', { name: 'Calendário' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Escolher as visualizações desta página' })).toBeVisible()
  expect(errors).toEqual([])
})

test('Progresso: registro da semana com peso', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/pilares/saude/progresso')
  await page.getByRole('button', { name: 'Registrar', exact: true }).first().click()
  const dlg = page.getByRole('dialog', { name: /Registro/ })
  await dlg.getByLabel('Peso (kg)').fill('60,5')
  await dlg.getByRole('button', { name: 'Registrar' }).click()
  await expect(dlg).toBeHidden()
  // o Geral junta Médicos, Alimentação, Treinos e Corpo; o registro entra na linha do tempo
  const geral = page.getByRole('region', { name: 'Progresso geral da saúde' })
  await expect(geral.getByRole('region', { name: 'Linha do tempo da saúde' }).getByText(/60,5 kg/)).toBeVisible()
  // a Alimentação já entra no Geral com as refeições de verdade (nada planejado neste teste)
  await expect(geral.getByRole('button', { name: /Refeições/ })).toContainText('nada marcado')
  await expect(page.getByText(/^Este mês: de 1 de/)).toBeVisible()
  await geral.getByText('Números').click()
  await expect(geral.getByText('nada planejado')).toBeVisible()
  await expect(geral.getByRole('region', { name: 'Check-ups em dia' }).getByText('Dentista')).toBeVisible()
  await page.getByRole('tablist', { name: 'Partes do Progresso' }).getByRole('tab', { name: 'Médicos' }).click()
  await expect(page.getByRole('region', { name: 'Feitos por mês' })).toBeVisible()
  await page.getByRole('tablist', { name: 'Partes do Progresso' }).getByRole('tab', { name: 'Registros' }).click()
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
  // textos íntimos só com a chave ligada (28/12): antes, só a contagem
  await expect(box.getByText(/mais 1 em textos íntimos/)).toBeVisible()
  await expect(hit).toHaveCount(0)
  await box.getByRole('switch', { name: 'Mostrar textos íntimos' }).click()
  await expect(hit).toBeVisible()
  await expect(hit).toContainText('coração tranquilo')
  await box.getByLabel('Buscar em tudo').fill('nada que exista xyz')
  await expect(box.getByText('Nada encontrado')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toBeHidden()
  expect(errors).toEqual([])
})

test('Evolução: registrar a semana, comparar e escolher as medidas', async ({ page }) => {
  const errors = await noErrors(page)
  await page.goto('/corpo/treinos/evolucao')
  for (const [date, peso, cintura] of [['2026-01-03', '64', '74'], ['2026-01-17', '62', '70']] as const) {
    await page.getByRole('button', { name: /^(Semana|Registrar esta semana)$/ }).last().click()
    const dlg = page.getByRole('dialog', { name: 'Registro da semana' })
    await dlg.getByLabel('Data').fill(date)
    await dlg.getByLabel('Peso (kg)').fill(peso)
    await dlg.getByLabel('Cintura').fill(cintura)
    await dlg.getByRole('button', { name: 'Registrar' }).click()
    await expect(dlg).toBeHidden()
  }
  const box = page.getByRole('region', { name: 'Medidas' })
  await expect(box.getByRole('listitem').filter({ hasText: 'Peso' })).toContainText('−2 kg')
  await expect(box.getByRole('listitem').filter({ hasText: 'Cintura' })).toContainText('−4 cm')
  await expect(page.getByRole('button', { name: 'Comparar com a semana 3' })).toHaveAttribute('aria-pressed', 'true')
  await box.getByRole('button', { name: 'Escolher as medidas' }).click()
  await page.getByRole('group', { name: 'Escolher as medidas' }).getByRole('button', { name: 'Peso' }).click()
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(box.getByRole('listitem').filter({ hasText: 'Peso' })).toHaveCount(0)
  expect(errors).toEqual([])
})
