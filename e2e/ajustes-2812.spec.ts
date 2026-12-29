import { expect, test, type Page } from '@playwright/test'

const now = '2026-12-01T12:00:00.000Z'
const rec = (id: string, x: object) => ({ id, createdAt: now, updatedAt: now, deletedAt: null, position: 0, ...x })
const seed = (page: Page, rows: Record<string, object[]>) => page.addInitScript((r) => { for (const [k, v] of Object.entries(r)) if (!localStorage.getItem(`vidari:dev:${k}`)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v)) }, rows)
const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768
const phone = (page: Page) => !wide(page)

test('Ouvir › Artistas: cadastra, junta as músicas pelo nome e cadastra os nomes já escritos com um toque', async ({ page }) => {
  await seed(page, {
    music_tracks: [
      rec('00000000-0000-4000-8000-0000000000a1', { title: 'Maré alta (exemplo)', artist: 'Lua de Vidro (exemplo)', genreIds: [], moods: [], favorite: false }),
      rec('00000000-0000-4000-8000-0000000000a2', { title: 'Varanda (exemplo)', artist: 'Marina Sol (exemplo)', genreIds: [], moods: [], favorite: false }),
    ],
  })
  await page.goto('/ouvir/artistas')
  await page.getByRole('button', { name: 'Cadastrar Marina Sol (exemplo)' }).click()
  await expect(page.getByRole('button', { name: 'Abrir Marina Sol (exemplo)' })).toBeVisible()
  await page.getByRole('button', { name: 'Artista', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Novo artista' })
  await form.getByLabel('Nome', { exact: true }).fill('lua de vidro (exemplo)')
  await form.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Já estão nas suas músicas' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Abrir lua de vidro (exemplo)' }).first().click()
  const sheet = page.getByRole('dialog', { name: 'Página lateral' })
  await expect(sheet.getByText('Maré alta (exemplo)').first()).toBeVisible()
  await sheet.getByRole('textbox', { name: 'Nome e o que toca' }).fill('Ana, voz (exemplo)')
  await sheet.getByRole('textbox', { name: 'Nome e o que toca' }).press('Enter')
  await expect(sheet.getByRole('list', { name: 'Integrantes' })).toContainText('Ana, voz (exemplo)')
  await sheet.getByRole('button', { name: 'Fechar', exact: true }).click()
  await page.getByRole('radio', { name: /^Bandas/ }).or(page.getByRole('button', { name: /^Bandas/ })).first().click()
  await expect(page.getByRole('button', { name: 'Abrir Marina Sol (exemplo)' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Abrir lua de vidro (exemplo)' }).first()).toBeVisible()
})

test('Fichário: o menu some, volta pela beirada e é o que estava aberto', async ({ page }) => {
  test.skip(phone(page), 'no celular o menu é o da barra de baixo')
  await page.goto('/pilares/estudos')
  await expect(page.getByRole('heading', { level: 1, name: 'Estudos' })).toBeVisible()
  await page.mouse.move(600, 400)
  await page.goto('/pilares/estudos/fichario')
  const edge = page.getByRole('button', { name: 'Mostrar o menu' })
  await expect(edge).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('navigation', { name: 'Menu de Estudos' })).toHaveCount(0)
  await edge.hover()
  const menu = page.getByRole('navigation', { name: 'Menu de Estudos' })
  await expect(menu).toBeVisible()
  await menu.getByRole('button', { name: 'Menu geral' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toHaveCount(0)
  await page.goto('/pilares/estudos')
  await expect(page.getByRole('radio', { name: 'Tudo' })).toHaveCount(0)
})

test('Espiritualidade e Bruxaria: cada uma com o seu menu, e o livro esconde o menu', async ({ page }) => {
  await page.goto('/pilares/espiritualidade')
  await expect(page.getByRole('heading', { level: 1, name: 'Espiritualidade' })).toBeVisible()
  const openMenu = async () => {
    if (phone(page)) return page.getByRole('button', { name: /^Abrir o menu de / }).click()
    const grow = page.getByRole('button', { name: 'Expandir menu' })
    if (await grow.isVisible()) await grow.click()
  }
  await openMenu()
  const spirit = page.getByRole('navigation', { name: 'Menu de Espiritualidade' })
  await expect(spirit.getByRole('link', { name: 'Tarô' })).toBeVisible()
  await spirit.getByRole('button', { name: /subpáginas de Bruxaria/ }).click()
  await expect(spirit.getByRole('link', { name: 'Catálogo de práticas' })).toHaveCount(1)
  await spirit.getByRole('link', { name: 'Bruxaria', exact: true }).click()
  if (phone(page)) await openMenu()
  const witch = page.getByRole('navigation', { name: 'Menu de Bruxaria' })
  await expect(witch.getByRole('link', { name: 'Sobre a Bruxaria' })).toBeVisible()
  await witch.getByRole('link', { name: 'Sobre a Bruxaria' }).click()
  await expect(page).toHaveURL(/bruxaria\/grimorio\?p=/)
  if (phone(page)) return
  await page.mouse.move(600, 400)
  await expect(witch).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar o menu' }).hover()
  await witch.getByRole('link', { name: 'Espiritualidade', exact: true }).click()
  await expect(spirit).toBeVisible()
  await spirit.getByRole('button', { name: 'Menu geral' }).click()
  await page.getByRole('button', { name: 'Abrir o menu de Espiritualidade' }).click()
  await expect(spirit).toBeVisible()
})

test('Menu: Viagens, Pessoas, Linha da vida e Artistas aparecem como subpáginas', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1280, 'o menu inteiro fica aberto só no computador')
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Menu principal' })
  for (const name of ['Viagens', 'Pessoas', 'Linha da vida', 'Artistas']) await expect(menu.getByRole('link', { name, exact: true })).toHaveCount(1)
})

test('Página inicial: sem nada para hoje, as atrasadas entram no lugar do desenho', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T15:00:00Z')) // quarta-feira
  const block = { title: 'Hidratação (exemplo)', weekdays: [1], frequency: 'semanal', spiritual: false, pillar: 'beleza', beautyTaskId: '00000000-0000-4000-8000-0000000000b1' }
  await seed(page, {
    beauty_tasks: [rec('00000000-0000-4000-8000-0000000000b1', { title: 'Hidratação (exemplo)', productIds: [], stepIds: [] })],
    routine_blocks: [rec('00000000-0000-4000-8000-0000000000b2', block)],
  })
  await page.goto('/')
  const card = page.locator('.card', { has: page.getByRole('radiogroup', { name: 'Período: Beleza' }) })
  const b = card.getByRole('button', { name: /^Mostrar atrasados/ })
  await expect(b).toBeVisible()
  await expect(b).not.toContainText('Mostrar')
  await expect(card.getByText('Nenhum cuidado para hoje')).toBeVisible()
  await b.click()
  await expect(card.getByRole('button', { name: /^Esconder atrasados/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(card.getByRole('group', { name: 'Atrasadas: Beleza' })).toContainText('Hidratação (exemplo)')
  await expect(card.getByText('Nenhum cuidado para hoje')).toHaveCount(0)
})

test('menu encolhido: em Espiritualidade, Bruxaria e Estudos ficam os ícones de cada um', async ({ page }) => {
  test.skip(phone(page), 'no celular o menu abre inteiro')
  for (const [path, menu, link] of [['espiritualidade', 'Espiritualidade', 'Tarô'], ['espiritualidade/pombagira', 'Pombagira', 'Estudos'], ['espiritualidade/bruxaria', 'Bruxaria', 'Sobre a Bruxaria'], ['estudos', 'Estudos', 'Fichário']] as const) {
    await page.goto(`/pilares/${path}`)
    const edge = page.getByRole('button', { name: /^(Encolher|Expandir) menu$/ })
    if ((await edge.getAttribute('aria-expanded')) === 'true') await edge.click()
    const nav = page.getByRole('navigation', { name: `Menu de ${menu}` })
    await expect(nav.getByRole('link', { name: link, exact: true }).first()).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Menu principal' })).toHaveCount(0)
    expect((await nav.boundingBox())!.width).toBeLessThan(80)
  }
  await page.getByRole('button', { name: 'Menu geral' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
})
