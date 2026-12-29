import { expect, test, type Page } from '@playwright/test'

/** Os Grimórios e Livros das Sombras como páginas do Notion, e o menu geral escondido em todas as páginas (29/12). */
const R = '/pilares/espiritualidade'
const GIF = { name: 'x.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }
const nodes = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('vidari:dev:spirit_nodes') ?? '[]') as Record<string, unknown>[]).filter((x) => !x.deletedAt))
const phone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768

test.describe('de fábrica', () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  test('o menu geral começa escondido em qualquer página e o alfinete deixa ele aberto', async ({ page }) => {
    test.skip(phone(page), 'no celular o menu é o da barra de baixo')
    await page.goto('/metas')
    const menu = page.getByRole('navigation', { name: 'Menu principal' })
    await expect(page.getByRole('button', { name: 'Mostrar o menu' })).toBeVisible()
    await expect(menu).toHaveCount(0)
    await page.getByRole('button', { name: 'Mostrar o menu' }).click()
    await expect(menu).toBeVisible()
    await page.getByRole('button', { name: 'Deixar o menu aberto' }).click()
    await expect(page.getByRole('button', { name: 'Mostrar o menu' })).toHaveCount(0)
    await page.reload()
    const grow = page.getByRole('button', { name: 'Expandir menu' })
    if ((page.viewportSize()?.width ?? 0) < 1280) await grow.click()
    await expect(menu).toBeVisible()
    await page.getByRole('button', { name: 'Esconder o menu' }).click()
    await expect(page.getByRole('button', { name: 'Mostrar o menu' })).toBeVisible()
  })
})

test('sumário com os tópicos; divisória, folha, capa em GIF, outra capa na galeria, ícone e cor', async ({ page }) => {
  await page.goto(`${R}/bruxaria/grimorio`)
  await expect(page.getByRole('list', { name: 'Tópicos de Tempo Sagrado' }).getByRole('button', { name: 'Sabás', exact: true })).toBeVisible()
  await expect(page.getByText('Caderno de dúvidas')).toHaveCount(0)
  await page.locator('.sb-toc-go', { hasText: 'Altar e Ferramentas' }).click()
  await expect(page.getByRole('list', { name: 'Divisórias' }).getByRole('button', { name: /^Velas/ })).toBeVisible()
  // as divisórias vêm antes do texto e as propriedades ficam em cima
  const y = async (l: ReturnType<Page['getByRole']>) => (await l.boundingBox())!.y
  expect(await y(page.getByRole('group', { name: 'Propriedades da página' }))).toBeLessThan(await y(page.getByRole('region', { name: 'Divisórias' })))
  expect(await y(page.getByRole('region', { name: 'Divisórias' }))).toBeLessThan(await y(page.getByRole('region', { name: 'Texto', exact: true })))
  await page.getByRole('button', { name: 'Folha', exact: true }).click()
  await page.getByRole('textbox', { name: 'Título' }).fill('Folha nova (exemplo)')
  await page.getByRole('textbox', { name: 'Título' }).press('Tab')
  await page.getByRole('button', { name: 'Aparência: capa, ícone e cor' }).click()
  const d = page.getByRole('dialog', { name: /Aparência/ })
  await d.getByLabel('Foto ou GIF da capa').setInputFiles(GIF)
  await expect(d.locator('.lk-prev img')).toHaveAttribute('src', /^data:image\/gif/)
  await d.getByRole('radio', { name: 'Na galeria' }).click()
  await d.getByRole('button', { name: 'Capa pronta 1', exact: true }).click()
  await d.getByRole('radio', { name: 'Ícone' }).click()
  await d.getByRole('button', { name: 'Usar 🔮' }).click()
  await d.getByRole('radio', { name: 'Cor' }).click()
  await d.getByRole('radio', { name: /^Cor ./ }).nth(2).click()
  await expect.poll(async () => { const n = (await nodes(page)).find((x) => x.title === 'Folha nova (exemplo)'); const l = n?.look as { cover?: string; card?: string }; return [l?.cover?.slice(0, 14), l?.card, n?.icon, !!n?.color] }).toEqual(['data:image/gif', 's:samhain', '🔮', true])
  await page.keyboard.press('Escape')
  await page.getByRole('navigation', { name: 'Onde você está no livro' }).getByRole('button', { name: 'Altar e Ferramentas' }).click()
  await expect(page.getByRole('button', { name: 'Folha nova (exemplo)' }).locator('.cov img')).toHaveAttribute('src', '/cenas/samhain.svg')
  await page.getByRole('tab', { name: 'Lista' }).click()
  await expect(page.locator('.lf-list').getByText('Folha nova (exemplo)')).toBeVisible()
  // duplicar e excluir ficam nos três pontinhos
  await page.locator('.lf-list').getByText('Folha nova (exemplo)').click()
  await page.getByRole('button', { name: 'Mais opções de Folha nova (exemplo)' }).click()
  await page.getByRole('button', { name: 'Duplicar', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Título' })).toHaveValue('Folha nova (exemplo) (cópia)')
})

test('o menu do livro encolhe para os símbolos e continua encolhido', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, 'em telas menores o menu do livro já é uma gaveta')
  await page.goto(`${R}/pombagira/grimorio`)
  await page.getByRole('button', { name: 'Encolher o menu do livro' }).click()
  await page.reload()
  const mini = page.getByRole('navigation', { name: 'Menu encolhido de Grimório de Pombagira' })
  await mini.getByRole('button', { name: 'Orações' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Orações' })).toBeVisible()
  await mini.getByRole('button', { name: 'Buscar neste livro' }).click()
  await expect(page.getByRole('searchbox', { name: /^Buscar em Grim/ })).toBeFocused()
})

test('Sabá, Esbá e propriedade abrem a folha do próprio livro, com a ida e a volta para a Roda do Ano', async ({ page }) => {
  await page.goto(`${R}/bruxaria/grimorio`)
  await page.getByRole('list', { name: 'Tópicos de Tempo Sagrado' }).getByRole('button', { name: 'Sabás', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Folhas' }).getByRole('listitem')).toHaveCount(8)
  await page.getByRole('list', { name: 'Folhas' }).getByRole('button', { name: /Yule/ }).click()
  await expect(page).toHaveURL(/\/bruxaria\/grimorio\?p=/)
  const links = page.getByRole('navigation', { name: 'Outras páginas dele' })
  await links.getByRole('button', { name: 'Livro das Sombras' }).click()
  await expect(page).toHaveURL(/\/bruxaria\/livro-das-sombras\?p=/)
  await expect(page.getByRole('article', { name: 'Yule' })).toBeVisible()
  await links.getByRole('button', { name: 'Roda do Ano' }).click()
  await expect(page).toHaveURL(/\/rota-do-ano\?p=/)
  await page.locator('.bnd-links').getByRole('button', { name: 'Grimório' }).click()
  await expect(page).toHaveURL(/\/bruxaria\/grimorio\?p=/)
  await expect(page.getByRole('article', { name: 'Yule' })).toBeVisible()
  await page.goto(`${R}/bruxaria/grimorio`)
  await page.locator('.sb-toc-go', { hasText: 'Propriedades Mágicas' }).click()
  await expect(page.getByRole('list', { name: 'Folhas' }).getByRole('listitem')).toHaveCount(16)
  await page.getByRole('list', { name: 'Folhas' }).getByRole('button', { name: /Coragem/ }).click()
  await expect(page).toHaveURL(/\/bruxaria\/grimorio\?p=/)
})

test('quem já usava o app recebe as folhas novas sem perder nem repetir nada', async ({ page }) => {
  await page.goto(`${R}/bruxaria/livro-das-sombras`)
  const leaf = async () => (await nodes(page)).filter((x) => (x.meta as { of?: string }).of)
  await expect.poll(async () => (await leaf()).length).toBe(56)
  // volta para como estava antes: sem as folhas, com uma celebração na Lixeira e uma folha dela com o mesmo nome
  await page.evaluate(() => {
    const k = 'vidari:dev:spirit_nodes'
    type N = { id: string; title: string; kind: string; parentId: string | null; builtinKey: string | null; meta: { of?: string }; deletedAt?: string | null }
    const all = JSON.parse(localStorage.getItem(k)!) as N[]
    const chapter = all.find((n) => n.builtinKey === 'bruxaria-sombras:Rituais grandes/Sabás')!
    const old = all.filter((n) => !n.meta.of).map((n) => (n.builtinKey === 'saba:Mabon' ? { ...n, deletedAt: new Date().toISOString() } : n))
    localStorage.setItem(k, JSON.stringify([...old, { ...chapter, id: crypto.randomUUID(), kind: 'pagina', title: 'Yule', builtinKey: null, parentId: chapter.id }]))
    const pk = 'vidari:dev:preferences'
    localStorage.setItem(pk, localStorage.getItem(pk)!.replace(/("espiritualidade-estrutura"[^}]*?"version":)5/, '$13'))
  })
  await page.reload()
  await expect.poll(async () => (await leaf()).length).toBe(53)
  await page.reload()
  await expect(page.locator('.sb-toc').first()).toBeVisible()
  expect((await leaf()).length).toBe(53)
})
