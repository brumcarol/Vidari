import { expect, test } from '@playwright/test'

/** Revisão de 21/12 — Etapas 3 a 5: Ocorrências de saúde (remédios → Finanças) e compras planejadas na Visão geral de Finanças. */

test('Ocorrências: situações iniciais, episódio com remédio que vai para Finanças, comparar e resumo', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/pilares/saude/ocorrencias')
  await expect(page.getByRole('heading', { level: 1, name: 'Ocorrências' })).toBeVisible()
  const chips = page.getByRole('group', { name: 'Situações' })
  await expect(chips.getByRole('button', { name: /^Bartolinite/ })).toBeVisible()
  await expect(chips.getByRole('button', { name: /^Inchaço intenso/ })).toBeVisible()
  await chips.getByRole('button', { name: /^Bartolinite/ }).click()
  await expect(page.getByText('Nenhum episódio anotado', { exact: true })).toBeVisible()

  // episódio novo com os campos próprios da Bartolinite e um remédio com gasto
  await page.getByRole('button', { name: 'Novo episódio' }).first().click()
  const d = page.getByRole('dialog', { name: 'Novo episódio' })
  await d.getByLabel('Intensidade (0 a 10)').fill('7')
  await d.getByText('Mais detalhes').click()
  await d.getByLabel('Lado').selectOption('Esquerdo')
  await d.getByRole('button', { name: 'Remédio ou tratamento' }).click()
  await d.getByLabel('Remédio 1').fill('Anti-inflamatório (exemplo)')
  await d.getByLabel('Fez efeito?').selectOption('sim')
  await d.getByLabel('Quanto gastei (R$)').fill('32,50')
  await expect(d.getByText('Total deste episódio: R$ 32,50')).toBeVisible()
  await d.getByRole('button', { name: 'Salvar episódio' }).click()
  await expect(d).toBeHidden()

  const eps = page.getByRole('list', { name: 'Episódios de Bartolinite' })
  await expect(eps.getByRole('listitem')).toHaveCount(1)
  await expect(eps).toContainText('em andamento')
  await expect(eps).toContainText('Lado: Esquerdo')
  await expect(eps).toContainText('ajudou: Anti-inflamatório (exemplo)')
  await expect(page.getByRole('region', { name: 'Resumo: Bartolinite' }).or(page.getByLabel('Resumo: Bartolinite'))).toContainText('R$ 32,50')

  // 22/12: tocar no cartão abre a paginazinha (não a janela de editar); “Editar” é um botão; “Abrir página” leva à página grande
  await eps.getByRole('button').first().click()
  const peek = page.getByRole('dialog').filter({ hasText: 'Episódio · Bartolinite' })
  await expect(peek).toContainText('Anti-inflamatório (exemplo)')
  await peek.getByRole('button', { name: 'Editar' }).click()
  const ed = page.getByRole('dialog', { name: /^Episódio de / })
  await expect(ed.getByLabel('Remédio 1')).toHaveValue('Anti-inflamatório (exemplo)')
  await ed.getByRole('button', { name: 'Cancelar' }).click()
  await page.keyboard.press('Escape')
  await eps.getByRole('button').first().click()
  await peek.getByRole('button', { name: 'Abrir página' }).click()
  await expect(page).toHaveURL(/\/ver\/episodio\//)
  await expect(page.getByRole('article', { name: /^Episódio de Bartolinite/ })).toContainText('Lado')
  await page.getByRole('button', { name: 'Voltar' }).first().click()
  await expect(eps).toBeVisible()

  // comparar já mostra com um episódio (22/12); o resumo para o médico lista o que foi anotado
  await page.getByRole('tab', { name: 'Comparar' }).click()
  await expect(page.getByRole('region', { name: 'Comparar episódios' })).toContainText('Anti-inflamatório (exemplo)')
  await page.getByRole('tab', { name: 'Resumo para o médico' }).click()
  await expect(page.getByRole('region', { name: 'Resumo para o médico' })).toContainText('Anti-inflamatório (exemplo)')

  // o gasto do remédio está em Finanças, com o nome da situação
  await page.goto('/pilares/financas/despesas-variaveis')
  await expect(page.getByText('Anti-inflamatório (exemplo) · Bartolinite').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Wishlist “Quero comprar em” aparece nos Planejamentos do mês em Finanças', async ({ page }) => {
  const now = new Date()
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  await page.goto('/wishlist')
  await page.getByRole('button', { name: 'Novo desejo' }).first().click()
  const d = page.getByRole('dialog')
  await d.getByLabel('O que você quer').fill('Abajur (exemplo)')
  await d.getByLabel('Valor (R$)').fill('150')
  await d.getByLabel('Quero comprar em').fill(ym)
  await d.getByRole('button', { name: 'Criar desejo' }).click()
  await expect(d).toBeHidden()

  // Finanças começa com o saldo de hoje (sem ele, a Visão geral mostra só o começo)
  await page.goto('/pilares/financas')
  await page.getByRole('button', { name: 'Informar o saldo de hoje' }).click()
  const s = page.getByRole('dialog')
  await s.getByLabel('Saldo inicial disponível').fill('1.000,00')
  await s.getByLabel('Data de início').fill(`${ym}-01`)
  await s.getByRole('button', { name: 'Salvar' }).click()
  await expect(s).toBeHidden()
  const plans = page.getByRole('region', { name: /^Planejamentos de/ })
  await expect(plans).toContainText('Compras planejadas')
  await expect(plans.getByRole('list', { name: 'Compras planejadas' })).toContainText('Abajur (exemplo)')
  await expect(plans).toContainText('R$ 150')
  await expect(plans).toContainText('Sobra prevista')
  // tocar abre o desejo
  await plans.getByRole('button', { name: /Abajur \(exemplo\)/ }).click()
  await expect(page.getByText('Abajur (exemplo)').first()).toBeVisible()
})
