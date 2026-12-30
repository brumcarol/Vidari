import { expect, test, type Page } from '@playwright/test'
import { dock } from './home'

/** O Altar de hoje, a vela com uma folha dos Livros das Sombras e a ordem dos botões do canto (29/12). */
const rows = (page: Page, t: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(`vidari:dev:${k}`) ?? '[]') as Record<string, unknown>[], t)

test('acender a vela com uma folha: boa para hoje, fica no altar e no histórico da folha', async ({ page }) => {
  await page.goto('/pilares/espiritualidade/bruxaria/livro-das-sombras')
  await expect.poll(async () => (await rows(page, 'spirit_nodes')).length).toBeGreaterThan(200)
  // uma folha dela marcada para todos os dias da semana
  await page.evaluate(() => {
    const k = 'vidari:dev:spirit_nodes'
    const list = JSON.parse(localStorage.getItem(k)!) as { title: string; meta: object; book: string }[]
    const n = list.find((x) => x.title === 'Mabon' && x.book === 'bruxaria-sombras')!
    n.meta = { ...n.meta, weekdays: [0, 1, 2, 3, 4, 5, 6] }
    localStorage.setItem(k, JSON.stringify(list))
  })
  await page.goto('/')
  await dock(page, 'Vela')
  const vela = page.getByRole('dialog', { name: 'Acender a vela' })
  await vela.getByLabel('Buscar nos livros').fill('mabon')
  await expect(vela.getByRole('heading', { name: 'Boas para hoje' })).toBeVisible()
  await vela.getByRole('button', { name: /Mabon/ }).click()
  await vela.getByRole('button', { name: '15 min' }).click()
  await vela.getByLabel('Como foi').fill('calmo (exemplo)')
  await vela.getByRole('button', { name: 'Acender a vela' }).click()
  const altar = page.getByRole('dialog', { name: 'Altar de hoje' })
  await expect(altar.getByRole('region', { name: 'Feito hoje' }).getByRole('button', { name: /Mabon/ })).toBeVisible()
  await expect(altar.getByRole('region', { name: 'Boas para hoje' }).getByRole('button', { name: /Mabon/ })).toBeVisible()
  expect((await rows(page, 'spirit_records')).at(-1)).toMatchObject({ kind: 'realizacao', title: 'Mabon', done: true, data: { experiencia: 'calmo (exemplo)', duracao: 15 } })
  await altar.getByRole('button', { name: 'Livro das Sombras' }).click()
  await page.getByRole('dialog', { name: 'Livro das Sombras' }).getByRole('button', { name: 'Pombagira' }).click()
  await expect(page).toHaveURL(/pombagira\/livro-das-sombras/)
  // no celular a vela mora dentro do + (31/12): ela está lá, acesa, fora da vista
  await expect(page.locator('.candle[aria-label*="vela acesa"]')).toHaveCount(1)
})

test('a ordem dos botões do canto: ela escolhe, fica guardada e volta à de sempre', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'no celular a coluna virou um botão só (31/12)')
  await page.goto('/calendario')
  const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y
  const vela = page.locator('.floating-candle')
  const captura = page.getByRole('button', { name: 'Captura rápida' })
  expect(await y(vela)).toBeLessThan(await y(captura))
  await page.getByRole('button', { name: 'Mudar a ordem dos botões' }).click()
  const dlg = page.getByRole('dialog', { name: 'Ordem dos botões' })
  for (let i = 0; i < 4; i++) await dlg.getByRole('button', { name: 'Descer Vela' }).click()
  await dlg.getByRole('button', { name: 'Pronto' }).click()
  await page.reload()
  await expect.poll(async () => (await y(vela)) > (await y(captura))).toBe(true)
  // segurar um botão também abre, sem abrir o painel dele
  const b = (await captura.boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await expect(dlg).toBeVisible()
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await dlg.getByRole('button', { name: 'Voltar à ordem de sempre' }).click()
  await dlg.getByRole('button', { name: 'Pronto' }).click()
  await expect.poll(async () => (await y(vela)) < (await y(captura))).toBe(true)
})
