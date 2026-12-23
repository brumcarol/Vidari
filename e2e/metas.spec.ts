import { expect, test } from '@playwright/test'
import { openFullPage } from './peek'

test('Metas e projetos: meta que conta sozinha, meta manual, projeto com etapas e visualizações', async ({ page }) => {
  // um hábito feito hoje
  await page.goto('/habitos')
  await page.getByRole('button', { name: 'Novo hábito' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome').fill('Ler 10 páginas')
  await dialog.getByRole('button', { name: 'Criar hábito' }).click()
  await page.getByRole('tab', { name: 'Diária' }).click()
  await page.getByRole('checkbox', { name: 'Feito: Ler 10 páginas' }).click()

  // meta ligada ao hábito, por mês
  await page.goto('/metas-e-projetos')
  await expect(page.getByRole('heading', { level: 1, name: 'Metas e projetos' })).toBeVisible()
  await expect(page.getByText('Nenhuma meta ainda')).toBeVisible()
  await page.getByRole('button', { name: 'Nova meta' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Meta', { exact: true }).fill('Ler 20 dias no mês')
  await dialog.getByLabel('Pilar').selectOption('estudos')
  await dialog.getByRole('radio', { name: 'Conta sozinho' }).click()
  await dialog.getByRole('combobox', { name: /^Hábito/ }).selectOption({ label: 'Ler 10 páginas' })
  await dialog.getByRole('radio', { name: 'Por mês' }).click()
  await dialog.getByLabel('Meta por mês').fill('20')
  await dialog.getByLabel('Unidade').fill('dias')
  await dialog.getByRole('button', { name: 'Criar meta' }).click()
  const ler = page.getByRole('article', { name: 'Meta: Ler 20 dias no mês' })
  await expect(ler.getByText('1 de 20 dias neste mês')).toBeVisible()
  await expect(ler.getByText('ligada a Hábitos')).toBeVisible()
  await expect(ler.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5')

  // meta manual com +1
  await page.getByRole('button', { name: 'Nova meta' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Meta', { exact: true }).fill('Juntar para a viagem')
  await dialog.getByLabel('Meta (número)').fill('10')
  await dialog.getByLabel('Valor atual').fill('4')
  await dialog.getByRole('button', { name: 'Criar meta' }).click()
  const viagem = page.getByRole('article', { name: 'Meta: Juntar para a viagem' })
  await expect(viagem.getByText('4 de 10', { exact: true })).toBeVisible()
  await viagem.getByRole('button', { name: 'Somar 1 em Juntar para a viagem' }).click()
  await expect(viagem.getByText('5 de 10', { exact: true })).toBeVisible()

  // projeto ligado à meta, com etapas (que viram pendências)
  await page.getByRole('button', { name: 'Novo projeto' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Projeto', { exact: true }).fill('Planejar a viagem')
  await dialog.getByRole('combobox', { name: /^Meta/ }).selectOption({ label: 'Juntar para a viagem' })
  await dialog.getByRole('button', { name: 'Criar projeto' }).click()
  const proj = page.getByRole('article', { name: 'Projeto: Planejar a viagem' })
  await expect(proj.getByText('0 de 0 etapas')).toBeVisible()
  // tocar no projeto abre a página dele; Editar abre a janela com as etapas
  await proj.getByRole('button', { name: 'Abrir Planejar a viagem', exact: true }).click()
  await openFullPage(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Planejar a viagem' })).toBeVisible()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nova etapa').fill('Escolher o destino')
  await dialog.getByRole('button', { name: 'Etapa' }).click()
  await dialog.getByLabel('Nova etapa').fill('Comprar passagem')
  await dialog.getByLabel('Nova etapa').press('Enter')
  await expect(dialog.getByText('Etapas · 0 de 2')).toBeVisible()
  await dialog.getByRole('checkbox', { name: 'Concluir etapa: Escolher o destino' }).click()
  await expect(dialog.getByText('Etapas · 1 de 2')).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('button', { name: 'Metas e projetos', exact: true }).click()
  await expect(proj.getByText('1 de 2 etapas')).toBeVisible()
  await expect(proj.getByText('Comprar passagem')).toBeVisible()

  // resumo
  const stats = page.getByRole('list', { name: 'Resumo das metas' })
  await expect(stats.getByText('Metas ativas')).toBeVisible()
  await expect(stats.getByText('Projeto em andamento')).toBeVisible()

  // filtro em pílulas
  const filtro = page.getByRole('group', { name: 'Quais mostrar' })
  await filtro.getByRole('button', { name: 'Concluídas' }).click()
  await expect(page.getByText('Nada aqui com este filtro')).toBeVisible()
  await filtro.getByRole('button', { name: 'Em progresso' }).click()

  // visualizações
  await expect(page.getByRole('region', { name: 'Metas', exact: true }).getByRole('article')).toHaveCount(2)
  await expect(page.getByRole('region', { name: 'Projetos', exact: true }).getByRole('article')).toHaveCount(1)
  await page.getByRole('tab', { name: 'Por pilar' }).click()
  await expect(page.getByRole('region', { name: 'Estudos' })).toBeVisible()
  await page.getByRole('tab', { name: 'Linha do tempo' }).click()
  await expect(page.getByRole('region', { name: 'Linha do tempo' }).getByRole('button', { name: 'Planejar a viagem', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Tabela' }).click()
  await expect(page.getByRole('cell', { name: 'ligada a Hábitos' })).toBeVisible()
  await expect(page.getByRole('cell', { name: '1 de 2 etapas' })).toBeVisible()

  // a etapa é uma pendência de verdade
  await page.goto('/pendencias')
  await page.getByRole('button', { name: 'Sem prazo', exact: true }).click()
  await expect(page.getByText('Comprar passagem').first()).toBeVisible()

  // o hábito mostra para qual meta ele conta
  await page.goto('/habitos')
  await page.getByRole('tab', { name: 'Diária' }).click()
  await page.getByRole('button', { name: 'Ler 10 páginas' }).first().click()
  const edit = page.getByRole('button', { name: /Editar/ })
  if (await edit.count()) await edit.first().click()
  await expect(page.getByRole('dialog').getByText('Ler 20 dias no mês')).toBeVisible()
})
