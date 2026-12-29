import { expect, test, type Page } from '@playwright/test'

/** Montar a rotina geral com o peso dos dias e Quero pesquisar (29/12, prévia aprovada). */
const now = new Date().toISOString()
const uid = (n: number) => `00000000-0000-4000-8000-${String(78000 + n).padStart(12, '0')}`
const row = (n: number, p: object) => ({ id: uid(n), createdAt: now, updatedAt: now, deletedAt: null, position: n, ...p })
const seed = (page: Page, data: Record<string, unknown[]>) =>
  page.addInitScript((d) => {
    if (sessionStorage.getItem('semeado')) return
    sessionStorage.setItem('semeado', '1')
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`vidari:dev:${k}`, JSON.stringify(v))
  }, data)
const rows = (page: Page, k: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(`vidari:dev:${key}`) ?? '[]'), k)
const block = (n: number, title: string, weekdays: number[], p: object = {}) => row(n, { title, frequency: 'semanal', weekdays, spiritual: false, steps: [], ...p })
const task = (n: number, title: string, minutes: number) => row(n, { title, frequency: 'semanal', weekdays: [], minutes, roomId: null, active: true, steps: [] })

test('Montar a rotina geral: buscar, pôr num turno, o peso do dia, sugerir, desfazer e confirmar', async ({ page }) => {
  await seed(page, {
    routine_blocks: [block(1, 'Mercado (teste)', [1], { startTime: '09:00', endTime: '11:30' }), block(2, 'Ligar (teste)', [])],
    house_tasks: [task(3, 'Tirar o pó (teste)', 50), task(4, 'Passar pano (teste)', 30)],
  })
  await page.goto('/calendario/montar-a-rotina')
  const plan = page.getByRole('region', { name: 'Montar a rotina' })
  const pool = plan.getByRole('region', { name: 'Para encaixar' })
  await expect(pool).toContainText('3 faltando')
  await expect(plan.getByRole('button', { name: /^Ver Segunda de perto: pesado, 1 tarefa, 2h30/ })).toBeVisible()
  await pool.getByRole('searchbox').or(pool.getByLabel('Buscar no que falta encaixar')).first().fill('pano')
  await expect(pool.getByRole('button', { name: /^Escolher/ })).toHaveCount(1)
  await pool.getByRole('button', { name: /^Escolher Passar pano/ }).click()
  await plan.getByRole('region', { name: 'Terça, tarde' }).getByRole('button', { name: '+ pôr aqui' }).click()
  await plan.getByRole('button', { name: /^Ver Terça de perto: leve, 1 tarefa, 30 min/ }).click()
  await expect(plan.getByRole('region', { name: 'Terça, de perto' })).toContainText('Passar pano (teste)')
  await pool.getByLabel('Buscar no que falta encaixar').fill('')
  // sugerir foge do dia pesado, e desfazer volta só a sugestão
  await plan.getByRole('button', { name: 'Sugerir os dias mais leves' }).click()
  await expect(pool).toContainText('nada faltando')
  await expect(plan.getByRole('button', { name: /^Ver Segunda de perto: pesado, 1 tarefa/ })).toBeVisible()
  await plan.getByRole('button', { name: 'Desfazer a sugestão' }).click()
  await expect(pool).toContainText('2 faltando')
  await plan.getByRole('button', { name: 'Sugerir os dias mais leves' }).click()
  await plan.getByRole('button', { name: 'Confirmar rotina' }).click()
  await expect(plan.getByRole('status')).toContainText('Tudo confirmado')
  const house = await rows(page, 'house_tasks')
  expect(house.map((t: { weekdays: number[] }) => t.weekdays.length)).toEqual([1, 1])
  expect(house[1].weekdays).toEqual([2])
})

test('Montar a rotina geral: arrastar da lista para o dia', async ({ page }, info) => {
  test.skip(info.project.name !== 'computador', 'arrastar é com o mouse')
  await seed(page, { house_tasks: [task(3, 'Tirar o pó (teste)', 50)] })
  await page.goto('/calendario/montar-a-rotina')
  const plan = page.getByRole('region', { name: 'Montar a rotina' })
  await plan.getByRole('button', { name: /^Escolher Tirar o pó/ }).dragTo(plan.getByRole('region', { name: 'Quinta', exact: true }))
  await expect(plan.getByRole('button', { name: /^Ver Quinta de perto: leve, 1 tarefa, 50 min/ })).toBeVisible()
  await expect(plan.getByRole('button', { name: '+ pôr aqui' })).toHaveCount(0)
})

test('Quero pesquisar: guardar, os nomes, Artistas, e aparecer em Estudos e na página inicial', async ({ page }) => {
  await page.goto('/pilares/estudos/curiosidades')
  await page.getByRole('tab', { name: /Quero pesquisar/ }).click()
  await page.getByLabel('O que você quer pesquisar?').fill('Cantoras de blues (teste)')
  await page.getByLabel('Onde você viu (se quiser)').fill('exemplo.com/video')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  const one = page.getByRole('region', { name: 'Cantoras de blues (teste)' })
  await expect(one.getByRole('link', { name: 'Abrir onde eu vi' })).toHaveAttribute('href', 'https://exemplo.com/video')
  await one.getByLabel('Mais um nome').fill('Cantora A (teste), Cantora B (teste)')
  await one.getByRole('button', { name: 'Pôr', exact: true }).click()
  await one.getByRole('checkbox', { name: 'Já vi: Cantora A (teste)' }).click()
  await one.getByRole('button', { name: 'Pôr Cantora B (teste) em Artistas' }).click()
  await expect(one).toContainText('em Artistas')
  await expect(page.getByRole('list', { name: 'Assuntos' })).toContainText('1 de 2 vistos')
  expect((await rows(page, 'music_artists')).map((a: { name: string }) => a.name)).toEqual(['Cantora B (teste)'])
  // não fica esquecido: Estudos e a página inicial mostram e abrem direto nele
  await page.goto('/pilares/estudos')
  await expect(page.getByRole('region', { name: 'Quero pesquisar' })).toContainText('guardado hoje')
  await page.goto('/')
  await page.getByRole('button', { name: /Cantoras de blues \(teste\)/ }).click()
  await expect(page).toHaveURL(/curiosidades\?v=pesquisar&t=/)
  await one.getByRole('button', { name: 'Já pesquisei' }).click()
  await page.getByRole('group', { name: 'Mostrar' }).getByRole('button', { name: /Já pesquisei/ }).click()
  await expect(page.getByRole('list', { name: 'Assuntos' })).toContainText('Cantoras de blues (teste)')
  await one.getByRole('button', { name: 'Abrir o caderno' }).click()
  await expect(page).toHaveURL(/estudos\/caderno\//)
})
