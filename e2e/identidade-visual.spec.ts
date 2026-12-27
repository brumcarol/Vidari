import { expect, test } from '@playwright/test'

/** Identidade Visual (15/12), no modo local: as 9 partes abrem, Sobre mim (coloração e corpo), a Jornada guarda resposta, painel com editor livre e registro de evolução. */
const BASE = '/pilares/beleza/identidade-visual'

test('Identidade Visual: as 9 partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE)
  await expect(page.getByRole('heading', { level: 1, name: 'Identidade Visual' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Até agora, o seu estilo' })).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'Partes da Identidade Visual' })
  for (const [tab, heading] of [
    ['Jornada', 'Meus gostos'],
    ['Sobre mim', 'Sobre mim'],
    ['Biblioteca', 'Biblioteca estética'],
    ['Laboratório', 'Laboratório'],
    ['Meu estilo', 'Meu estilo'],
    ['Arquivo', 'Arquivo visual'],
    ['Painéis', 'Painéis de inspiração'],
    ['Evolução', 'Minha evolução'],
  ]) {
    await tabs.getByRole('button', { name: tab }).click()
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Identidade Visual: responder a Jornada, montar um painel e registrar o momento', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Jornada: primeira atividade
  await page.goto(`${BASE}?parte=jornada&aba=gostos`)
  await page.getByRole('button', { name: /Começar/ }).click()
  await page.getByRole('button', { name: /Aconchegante/ }).click()
  await page.getByRole('button', { name: 'Responder' }).click()
  await expect(page.getByText('Atividade 2 de', { exact: false }).or(page.getByRole('button', { name: 'Atualizar resposta' }))).toBeVisible()

  // Painel por modelo + texto no editor livre
  await page.goto(`${BASE}?parte=paineis`)
  await page.getByRole('button', { name: /Novo painel/ }).first().click()
  await page.getByRole('button', { name: 'Criar painel' }).click()
  await expect(page.getByRole('toolbar', { name: 'Ferramentas do painel' })).toBeVisible()
  await page.getByRole('button', { name: 'Adicionar texto' }).click()
  await expect(page.getByRole('heading', { name: 'Texto', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Desfazer/ }).click()
  await expect(page.getByRole('heading', { name: 'Texto', exact: true })).toBeHidden()
  await page.getByRole('button', { name: /Refazer/ }).click()
  await expect(page.getByRole('heading', { name: 'Texto', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Painéis', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Favoritar Identidade visual 1' })).toBeVisible()

  // Evolução: um registro fica guardado
  await page.goto(`${BASE}?parte=evolucao`)
  await page.getByRole('button', { name: /Registrar este momento/ }).first().click()
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(page.getByText('registro guardado', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})

test('Identidade Visual: Sobre mim, teste de coloração e medidas do corpo', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}?parte=sobre`)
  await expect(page.getByRole('heading', { name: 'Minha coloração' })).toBeVisible()
  await expect(page.getByText('Chega na próxima entrega.')).toHaveCount(0)
  await page.getByRole('button', { name: /Começar/ }).first().click()
  await page.getByRole('button', { name: /Ir para o teste/ }).click()
  for (const q of ['No sol, a sua pele…', 'As veias do pulso parecem…', 'Perto do rosto, o que te favorece mais?', 'Cabelo, olhos e pele, juntos, têm…', 'Seus olhos e seu cabelo natural são…']) await page.getByRole('group', { name: q }).getByRole('button').first().click()
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Esta fica melhor' }).first().click()
  await expect(page.getByText('Estação provável:')).toBeVisible()
  await page.getByRole('button', { name: /Faz sentido/ }).click()
  await page.getByRole('button', { name: /Praticar com a paleta/ }).click()
  await page.getByRole('button', { name: /Me ilumina/ }).click()
  await page.getByRole('button', { name: /Salvar como paleta \(1 cor\)/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Paleta guardada' })).toBeVisible()

  await page.goto(`${BASE}?parte=sobre&aba=corpo&id=testar`)
  for (const [l, v] of [['Ombros (contorno)', '98'], ['Cintura', '72'], ['Quadril', '104']]) await page.getByLabel(l).fill(v)
  await page.getByRole('button', { name: 'Ver minhas proporções' }).click()
  await expect(page.getByText('Triângulo', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Faz sentido/ }).click()
  await page.goto(`${BASE}?parte=sobre&aba=corpo&id=conclusoes`)
  await page.getByLabel('Nova conclusão').fill('Gosto de marcar a cintura.')
  await page.getByRole('button', { name: 'Guardar conclusão' }).click()
  await expect(page.getByText('Gosto de marcar a cintura.')).toBeVisible()
  expect(errors).toEqual([])
})

test('Identidade Visual: Sobre mim parte 2 — rosto, escala, provador e guia', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Meu rosto: perguntas, hipótese, prática e conclusão
  await page.goto(`${BASE}?parte=sobre&aba=rosto&id=testar`)
  for (const [q, a] of [
    ['Comparando o comprimento com a largura, o rosto é…', 'quase igual'],
    ['O maxilar e o queixo são…', 'arredondados'],
  ])
    await page.getByRole('group', { name: q }).getByRole('button', { name: a }).click()
  await page.getByRole('button', { name: 'Ver o formato que lembra' }).click()
  await expect(page.getByText('Redondo', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Faz sentido' }).click()
  await page.goto(`${BASE}?parte=sobre&aba=rosto&id=praticar`)
  await page.getByRole('button', { name: 'Escolho Brinco comprido' }).click()
  await expect(page.getByText(/Para o rosto redondo, costuma funcionar mais: brinco comprido\. Você escolheu a mesma/)).toBeVisible()
  await page.goto(`${BASE}?parte=sobre&aba=rosto&id=conclusoes`)
  await page.getByLabel('Nova conclusão').fill('Brincos compridos me deixam mais leve.')
  await page.getByRole('button', { name: 'Guardar conclusão' }).click()
  await expect(page.getByText('Brincos compridos me deixam mais leve.')).toBeVisible()

  // Escala e linhas
  await page.goto(`${BASE}?parte=sobre&aba=escala&id=testar`)
  for (const [q, a] of [
    ['Envolvendo o pulso com o polegar e o dedo médio da outra mão…', 'os dedos passam um do outro'],
    ['Os traços do rosto (olhos, nariz, boca) são…', 'pequenos, delicados'],
    ['O contorno do rosto tem…', 'mais curvas'],
  ])
    await page.getByRole('group', { name: q }).getByRole('button', { name: a }).click()
  await page.getByRole('button', { name: 'Ver a minha escala' }).click()
  await expect(page.getByText('Delicada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Faz sentido' }).click()

  // Provador: roteiro e decisão guardada
  await page.goto(`${BASE}?parte=sobre&aba=provador`)
  await expect(page.getByText('Seu rosto: Redondo.')).toBeVisible()
  await page.getByLabel('Que peça é?').fill('Blusa de linho')
  await page.getByRole('group', { name: 'A cor perto do rosto me ilumina?' }).getByRole('button', { name: 'Sim' }).click()
  await page.getByRole('group', { name: 'É confortável para o meu dia?' }).getByRole('button', { name: 'Não' }).click()
  await expect(page.getByText(/1 de 2 a favor/)).toBeVisible()
  await page.getByRole('button', { name: 'Pensar mais' }).click()
  const list = page.getByRole('region', { name: 'Minhas decisões' })
  await expect(list.getByText('Blusa de linho')).toBeVisible()
  await expect(list.getByText('Pensar mais', { exact: true })).toBeVisible()

  // Meu guia pessoal: junta tudo e baixa em PDF
  await page.goto(`${BASE}?parte=sobre&aba=guia`)
  await expect(page.getByRole('region', { name: 'Meu rosto' }).getByText('Brincos compridos me deixam mais leve.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Escala e linhas' }).getByText('Delicada')).toBeVisible()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar PDF' }).click()])
  expect(dl.suggestedFilename()).toBe('meu-guia-pessoal.pdf')
  expect(errors).toEqual([])
})

test('Identidade Visual: Jornada em ciclos, etapa própria, descoberta e o que mudou', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}?parte=jornada&aba=gostos`)
  const cycles = page.getByRole('region', { name: 'Ciclos da jornada' })
  await expect(cycles.getByText('Ciclo 1 · em andamento')).toBeVisible()

  // etapa criada por ela, com uma pergunta aberta
  await page.getByRole('button', { name: 'Criar uma etapa minha' }).click()
  await page.getByLabel('Nome da etapa').fill('Joias')
  await page.getByLabel('Perguntas (uma por linha)').fill('Que joia eu uso todo dia?')
  await page.getByRole('button', { name: 'Criar etapa' }).click()
  await expect(page.getByRole('heading', { name: 'Joias' })).toBeVisible()
  await page.getByRole('button', { name: /Começar/ }).click()
  await page.getByLabel('Sua resposta').fill('Brincos pequenos')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()

  // descoberta e conclusão do ciclo
  await cycles.getByRole('button', { name: 'Descoberta' }).click()
  await page.getByLabel('O que você descobriu').fill('Dourado combina comigo')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(cycles.getByText('1 descoberta', { exact: false })).toBeVisible()
  await cycles.getByRole('button', { name: 'Concluir o ciclo 1' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Concluir o ciclo 1' }).click()
  await expect(cycles.getByText('Ciclo 1 · concluído')).toBeVisible()
  await cycles.getByRole('button', { name: /Começar novo ciclo/ }).click()
  await expect(cycles.getByText('Ciclo 2 · em andamento')).toBeVisible()

  // muda a resposta e compara com o ciclo 1
  await page.getByRole('complementary', { name: 'Etapas da jornada' }).getByRole('button', { name: /Joias/ }).click()
  await page.getByText(/Respostas anteriores desta etapa/).click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByLabel('Sua resposta').fill('Colar dourado')
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click()
  await cycles.getByRole('button', { name: 'O que mudou desde o ciclo 1' }).click()
  const dlg = page.getByRole('dialog', { name: 'O que mudou desde o ciclo 1' })
  await expect(dlg.getByText('1 resposta mudou')).toBeVisible()
  await expect(dlg.getByText('Brincos pequenos')).toBeVisible()
  await expect(dlg.getByText('Colar dourado')).toBeVisible()
  await expect(dlg.getByText('Dourado combina comigo')).toBeHidden()
  expect(errors).toEqual([])
})
