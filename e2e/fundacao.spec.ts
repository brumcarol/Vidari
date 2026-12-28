import { expect, test } from '@playwright/test'
import { homeWith, OLD_BLOCKS } from './home'

test('abre o Dashboard sem erros e sem rolagem lateral', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.dash-cell')).toHaveCount(11)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('todas as páginas do menu têm rota', async ({ page }) => {
  for (const path of ['/caixa-de-entrada', '/calendario', '/habitos', '/pendencias', '/casa', '/metas-e-projetos', '/pilares/financas/mercado', '/pilares/saude/alimentacao', '/wishlist', '/explorar', '/inspiracoes', '/assistir', '/hobbies', '/biblioteca', '/generos', '/pilares/financas', '/pilares/saude', '/pilares/estudos', '/pilares/espiritualidade', '/pilares/beleza', '/cofre', '/configuracoes', '/guia', '/ajuda']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Página não encontrada')).toHaveCount(0)
  }
})

test('concluir tarefa no Dashboard persiste depois de recarregar', async ({ page }) => {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/')
  await homeWith(page, OLD_BLOCKS)
  const box = page.getByRole('checkbox', { name: /Concluir: Marcar exame/ })
  await box.click()
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await expect(page.getByRole('checkbox', { name: /Concluir: Marcar exame/ })).toHaveAttribute('aria-checked', 'true')
})

test('personalização por página não afeta as outras', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia&pagina=estudos')
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('Jardim botânico')
  await page.getByRole('button', { name: /^Jardim botânico/ }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const brand = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-brand').trim())
  await page.goto('/pilares/estudos')
  await expect.poll(brand).toBe('#3f6e52')
  await page.goto('/pilares/saude')
  await page.waitForLoadState('networkidle')
  await expect.poll(brand).toBe('#6b4c9a')
  // as cores dos pilares continuam as mesmas
  const pillar = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-pillar-beleza').trim())
  expect(pillar).toBe('#c23e74')
})

test('paleta escura clareia os pilares e o modo automático liga e desliga', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await expect(page.getByRole('heading', { name: 'Paletas prontas' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('Noite de lua')
  await page.getByRole('button', { name: /^Noite de lua/ }).last().click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const scheme = () => page.evaluate(() => document.documentElement.dataset.scheme)
  const cssVar = (v: string) => page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(), v)
  await page.goto('/')
  await expect.poll(scheme).toBe('dark')
  expect(await cssVar('--v-bg')).toBe('#1b1726')
  expect(await cssVar('--v-pillar-beleza')).not.toBe('#c23e74')

  // Automático: liga, escolhe as paletas e volta a desligar ao escolher uma paleta fixa
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('button', { name: /^Ver as \d+/ }).click()
  await page.getByRole('button', { name: 'Claro e escuro automático' }).click()
  await page.getByRole('switch', { name: /Desligado/ }).click()
  await expect(page.getByLabel('De dia')).toBeVisible()
  await page.getByLabel('De dia').selectOption('nuvem')
  await page.getByLabel('À noite').selectOption('berinjela-escura')
  const night = await page.evaluate(() => {
    const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date()))
    return h < 6 || h >= 18
  })
  await expect.poll(() => cssVar('--v-bg')).toBe(night ? '#1d1320' : '#f0f0f3')
  await page.getByRole('searchbox', { name: 'Buscar paleta' }).fill('Céu da manhã')
  await page.getByRole('button', { name: /^Céu da manhã/ }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('switch', { name: /Desligado/ })).toBeVisible()
  await expect.poll(() => cssVar('--v-bg')).toBe('#ecf3f8')
  await expect.poll(scheme).toBe('light')
})

test('menu: grupos recolhem e lembram, Espiritualidade tem subpáginas', async ({ page }, info) => {
  await page.goto('/')
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (info.project.name === 'tablet') await page.getByRole('button', { name: 'Expandir menu' }).click()
  const nav = page.getByRole('navigation', { name: 'Menu principal' })
  const grupo = nav.getByRole('button', { name: 'Interesses' })
  await expect(grupo).toHaveAttribute('aria-expanded', 'true')
  await grupo.click()
  await expect(nav.getByRole('link', { name: 'Explorar' })).toHaveCount(0)
  // a Espiritualidade fica só em Pilares (D232)
  const esp = nav.getByRole('button', { name: 'Mostrar as páginas de Espiritualidade' })
  if (await esp.count()) await esp.click()
  await nav.locator('#menu-grupo-espiritualidade').getByRole('link', { name: /Bruxaria/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bruxaria' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Abrir Grimório' })).toBeVisible()
  // dentro da Bruxaria o menu é o dela (28/12); o principal continua lembrando dos grupos
  await page.goto('/')
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (info.project.name === 'tablet') await page.getByRole('button', { name: 'Expandir menu' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Interesses' })).toHaveAttribute('aria-expanded', 'false')
})

test('trocar o ícone de uma página', async ({ page }) => {
  await page.goto('/configuracoes?secao=aparencia&pagina=casa')
  await page.getByRole('button', { name: 'Símbolos e enfeites' }).click()
  await page.getByRole('button', { name: 'Trocar o ícone e a cor de Casa', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Gato' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/casa')
  // o canto do cabeçalho não tem mais ornamento
  await expect(page.locator('header svg.orn')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:appearance_layers') ?? '[]'))
  const global = saved.find((l: { scope: string }) => l.scope === 'global')
  expect(global.tokens['icon.casa']).toBe('cat')
})

test('Dashboard: relógio pode ser escondido', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('horário de Brasília')).toBeVisible()
  await page.goto('/configuracoes?secao=aparencia')
  await page.getByRole('button', { name: 'Blocos, cartões e botões' }).click()
  await page.getByRole('radio', { name: 'Esconder' }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await page.goto('/')
  await expect(page.getByText('horário de Brasília')).toBeHidden()
})
