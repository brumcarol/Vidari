import { expect, test } from '@playwright/test'

/** A lista de 28/12 com prévia: estantes, fichário com cadernos, menu encolhido, caderno que cresce e a rotina em duas partes. */
const seed = async (page: import('@playwright/test').Page) => {
  await page.goto('/configuracoes?secao=dados')
  await page.evaluate(() => {
    const at = new Date(Date.now() - 9e8).toISOString()
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
    const base = () => ({ id: crypto.randomUUID(), createdAt: at, updatedAt: at, deletedAt: null, position: 0 })
    const book = (title: string, x: object) => ({ ...base(), title, status: 'lido', pages: 300, genreIds: [], quotes: [], readingLog: [], shelfPose: 'em_pe', favorite: false, spine: {}, ...x })
    localStorage.setItem('vidari:dev:books', JSON.stringify([book('Livro lido (teste)', { finishedOn: day, quotes: [{ id: 'q1', text: 'Uma frase bonita (teste)', page: '12' }] }), book('Livro aberto (teste)', { status: 'lendo', startedOn: day, currentPage: 10 })]))
    const r = (title: string, startTime: string | null) => ({ ...base(), title, startTime, endTime: null, frequency: 'diario', weekdays: [], monthDays: [], target: null, exdates: [], spacedWeeks: null, active: true, steps: [] })
    localStorage.setItem('vidari:dev:routine_blocks', JSON.stringify([r('Café (teste)', '08:00'), r('Regar (teste)', null)]))
  })
}

test('Diário de leitura: a estante do mês e a do ano têm os livros em pé e abrem o livro; o caderno cresce com o texto', async ({ page }) => {
  await seed(page)
  await page.goto('/palavras/diario-de-leitura')
  const mes = page.getByRole('region', { name: 'Estante do mês' })
  await expect(page.getByRole('region', { name: 'Estante do ano' }).getByRole('button', { name: 'Abrir Livro lido (teste)' })).toBeVisible()
  // as frases dos livros ficam aqui, e não mais na Biblioteca
  await expect(page.getByRole('region', { name: 'Citações guardadas' })).toContainText('Uma frase bonita (teste)')
  await mes.getByRole('button', { name: 'Abrir Livro lido (teste)' }).click()
  await expect(page).toHaveURL(/livro=/)
  const panel = page.getByRole('tabpanel', { name: 'Avaliação' })
  await panel.getByRole('button', { name: /escrever|avalia/i }).first().click()
  const box = panel.getByRole('textbox').first()
  const h = () => box.evaluate((e) => (e as HTMLElement).offsetHeight)
  const before = await h()
  await box.fill('uma linha\n'.repeat(30))
  await expect.poll(h).toBeGreaterThan(before + 300)
  expect(await box.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
})

test('Fichário: os tópicos são cadernos dentro da pasta, com nome e cor próprios; o menu encolhe e continua encolhido', async ({ page }, info) => {
  await page.goto('/pilares/estudos/fichario?a=idiomas')
  await page.getByRole('list', { name: 'Divisórias' }).getByRole('button', { name: /Inglês/ }).first().click()
  await page.getByRole('list', { name: 'Divisórias' }).getByRole('button', { name: /A1/ }).first().click()
  const cadernos = page.getByRole('region', { name: 'Cadernos' })
  await expect(cadernos.getByRole('button', { name: 'Alfabeto, em branco' })).toBeVisible()
  await cadernos.getByRole('button', { name: 'Personalizar Alfabeto' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Nome').fill('Letras (teste)')
  await dlg.getByRole('button', { name: 'Cor Rosa' }).or(dlg.getByRole('radio', { name: 'Cor Rosa' })).click()
  await dlg.getByRole('button', { name: 'Salvar' }).click()
  await expect(cadernos.getByRole('button', { name: 'Letras (teste), em branco' })).toBeVisible()
  // no tablet e no celular o menu já é uma gaveta que fecha
  if (info.project.name === 'computador') {
    await page.getByRole('button', { name: 'Encolher o menu do fichário' }).click()
    await expect(page.getByRole('complementary', { name: 'Coluna do fichário' })).toBeHidden()
    await page.reload()
    await page.getByRole('button', { name: 'Abrir o menu do fichário' }).click()
    await expect(page.getByRole('complementary', { name: 'Coluna do fichário' })).toBeVisible()
  }
})

test('Rotina do dia: de um lado o que tem horário, do outro o que é sem horário', async ({ page }) => {
  await seed(page)
  await page.goto('/calendario?visao=dia')
  await expect(page.getByRole('group', { name: 'Com horário' })).toContainText('Café (teste)')
  const sem = page.getByRole('group', { name: 'Sem horário marcado' })
  await expect(sem).toContainText('Regar (teste)')
  await expect(sem).not.toContainText('Café (teste)')
})
