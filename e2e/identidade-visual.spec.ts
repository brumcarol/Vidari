import { expect, test } from '@playwright/test'

/** Identidade Visual (15/12), no modo local: as 8 partes abrem, a Jornada guarda resposta, painel com editor livre e registro de evolução. */
const BASE = '/pilares/beleza/identidade-visual'

test('Identidade Visual: as 8 partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE)
  await expect(page.getByRole('heading', { level: 1, name: 'Identidade Visual' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Meu universo visual' })).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'Partes da Identidade Visual' })
  for (const [tab, heading] of [
    ['Jornada', 'Meus gostos'],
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
