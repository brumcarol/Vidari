import { expect, test } from '@playwright/test'

/** Ocorrências (22/12): “Está acontecendo de novo”, registrar o dia, a linha do tempo, a comparação com a última vez e “Acabou”. */
test('Ocorrências: começa de novo, registra os dias, compara com a última vez e encerra', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => void d.accept())
  await page.goto('/pilares/saude/ocorrencias')
  await page.getByRole('group', { name: 'Situações' }).getByRole('button', { name: /^Bartolinite/ }).click()

  // um episódio passado, com a intensidade, para comparar depois
  await page.getByRole('button', { name: 'Registrar um episódio passado' }).click()
  const d = page.getByRole('dialog', { name: 'Novo episódio' })
  const past = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10)
  await d.getByLabel('Começou em').fill(past)
  await d.getByLabel('Terminou em').fill(new Date(Date.now() - 35 * 864e5).toISOString().slice(0, 10))
  await d.getByLabel('Intensidade (0 a 10)').fill('8')
  await d.getByText('Mais detalhes').click()
  await d.getByRole('button', { name: 'Remédio ou tratamento' }).click()
  await d.getByLabel('Remédio 1').fill('Remédio A (exemplo)')
  await d.getByLabel('Fez efeito?').selectOption('sim')
  await d.getByRole('button', { name: 'Salvar episódio' }).click()
  await expect(d).toBeHidden()

  // voltou: o episódio começa hoje
  await page.getByRole('button', { name: 'Está acontecendo de novo' }).click()
  const now = page.getByRole('region', { name: 'Bartolinite: em andamento' })
  await expect(now).toContainText('em andamento · dia 1')
  const day = now.getByRole('group', { name: 'Registrar o dia' })
  await day.getByRole('radio', { name: '4', exact: true }).click()
  await day.getByRole('radio', { name: 'Melhor' }).click()
  await day.getByRole('button', { name: 'Comecei um remédio' }).click()
  await day.getByRole('button', { name: 'Remédio A (exemplo)' }).click()
  await day.getByLabel('Como estou (opcional)').fill('Menos inchado (exemplo)')
  await day.getByRole('button', { name: 'Salvar o dia' }).click()

  const tl = now.getByRole('list', { name: 'Os dias deste episódio' })
  await expect(tl.getByRole('listitem')).toHaveCount(1)
  await expect(tl).toContainText('Menos inchado (exemplo)')
  await expect(tl).toContainText('Comecei: Remédio A (exemplo)')
  await expect(tl).toContainText('↑ melhor')
  // compara no mesmo dia: da última vez estava 8, agora 4
  await expect(now.getByRole('status')).toContainText('Melhorando mais rápido que da última vez.')
  await expect(now.getByRole('status')).toContainText('o que ajudou: Remédio A (exemplo)')
  // registrar de novo no mesmo dia atualiza (não duplica)
  await day.getByRole('radio', { name: '3', exact: true }).click()
  await day.getByRole('button', { name: 'Atualizar o dia' }).click()
  await expect(tl.getByRole('listitem')).toHaveCount(1)
  await expect(tl.getByLabel('Intensidade 3')).toBeVisible()

  // comparar mostra os dois, com as mudanças
  await page.getByRole('tab', { name: 'Comparar' }).click()
  await expect(page.getByRole('region', { name: 'Comparar episódios' })).toContainText('dia 1: comecei Remédio A (exemplo)')

  // acabou
  await now.getByRole('button', { name: 'Acabou' }).click()
  await expect(page.getByRole('button', { name: 'Está acontecendo de novo' })).toBeVisible()
  expect(errors).toEqual([])
})
