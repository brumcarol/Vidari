import { expect, test } from '@playwright/test'

/** Identidade Visual (15/12), no modo local: as 9 partes abrem, Sobre mim (coloração e corpo), a Jornada guarda resposta, painel com editor livre e registro de evolução. */
const BASE = '/pilares/beleza/identidade-visual'

test('Identidade Visual: as 9 partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE)
  await expect(page.getByRole('heading', { level: 1, name: 'Identidade Visual' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Meu universo visual' })).toBeVisible()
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
  await expect(page.getByText('Chega na próxima entrega.').first()).toBeVisible()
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
