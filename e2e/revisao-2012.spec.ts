import { expect, test } from '@playwright/test'

/** Revisão de 20/12 — Etapa 1: busca discreta no topo, agrupar nas tabelas e o filtro combinado do Catálogo. */

test('Busca geral: botão discreto no topo e resultados por módulo, com o tipo de cada um', async ({ page }) => {
  await page.goto('/pilares/estudos')
  await expect(page.getByRole('heading', { level: 1, name: 'Estudos' })).toBeVisible()
  await page.getByRole('button', { name: 'Buscar em tudo (Ctrl+K)' }).click()
  const box = page.getByRole('dialog', { name: 'Buscar em tudo' })
  await box.getByLabel('Buscar em tudo').fill('alfabeto')
  await expect(box.getByRole('group', { name: 'Filtrar por módulo' })).toBeVisible()
  await box.getByRole('group', { name: 'Filtrar por módulo' }).getByRole('button', { name: /^Estudos/ }).click()
  await expect(box.getByRole('option').first()).toContainText('Tópico de estudo')
})

test('Tabelas: agrupar por coluna, abrir e recolher o grupo', async ({ page }) => {
  await page.goto('/pilares/estudos/idiomas')
  await page.getByRole('tab', { name: 'Acompanhamento' }).click()
  await page.getByRole('button', { name: 'Ver em tabela' }).first().click()
  const table = page.getByRole('table', { name: /Idiomas|Acompanhamento/ }).first()
  await expect(table).toBeVisible()
  await page.getByRole('button', { name: /^Agrupar/ }).first().click()
  await page.getByRole('menuitemradio', { name: 'Idioma' }).click()
  await page.keyboard.press('Escape')
  const group = table.getByRole('button', { name: /Inglês/ }).first()
  await expect(group).toHaveAttribute('aria-expanded', 'true')
  await group.click()
  await expect(group).toHaveAttribute('aria-expanded', 'false')
})

test('Catálogo: um cômodo escolhido, agrupado por frequência', async ({ page }) => {
  await page.goto('/casa/catalogo')
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('button', { name: 'Criar 1 cômodo' }).click()
  const rooms = page.getByRole('group', { name: 'Cômodos' })
  await rooms.getByRole('button', { name: /Cozinha · 0/ }).click()
  for (const [title, freq] of [
    ['Lavar a louça (exemplo)', 'Todo dia'],
    ['Limpar a geladeira (exemplo)', 'Todo mês'],
  ]) {
    await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Tarefa').fill(title!)
    await dialog.getByRole('radio', { name: freq! }).click()
    await dialog.getByRole('button', { name: 'Criar tarefa' }).click()
    await expect(dialog).toBeHidden()
  }
  // “Cômodo e frequência” saiu (22/12): só as duas formas
  await expect(page.getByRole('radiogroup', { name: 'Agrupar o catálogo' }).getByRole('radio')).toHaveCount(2)
  await page.getByRole('radio', { name: 'Por frequência' }).click()
  await expect(page.getByRole('region', { name: 'Todo mês' }).getByText('Limpar a geladeira (exemplo)').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Todo mês' }).getByText('Lavar a louça (exemplo)')).toHaveCount(0)
})

test('Registro ao concluir: escolhe ao criar, pergunta ao marcar e mostra o histórico na página do hábito', async ({ page }) => {
  await page.goto('/habitos')
  await page.getByRole('button', { name: 'Novo hábito' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Nome').fill('Ler 1 capítulo (exemplo)')
  await expect(dlg.getByRole('button', { name: /^Sugestão:/ })).toBeVisible()
  await dlg.getByRole('group', { name: 'O que registrar ao concluir' }).getByRole('button', { name: 'Comentário' }).click()
  await dlg.getByRole('group', { name: 'O que registrar ao concluir' }).getByRole('button', { name: 'Número' }).click()
  await dlg.getByLabel('O número conta').fill('páginas')
  await dlg.getByRole('button', { name: 'Criar hábito' }).click()
  await expect(dlg).toBeHidden()

  await page.getByRole('tab', { name: 'Diária' }).click()
  await page.getByRole('checkbox', { name: 'Feito: Ler 1 capítulo (exemplo)' }).click()
  const ask = page.getByRole('dialog', { name: 'Feito! Quer registrar?' })
  await expect(ask).toBeVisible()
  await ask.getByLabel('Quantos (páginas)').fill('12')
  await ask.getByLabel('Comentário').fill('Capítulo lindo')
  await ask.getByRole('button', { name: 'Salvar registro' }).click()
  await expect(ask).toBeHidden()

  await page.goto('/habitos')
  await page.getByRole('tab', { name: 'Diária' }).click()
  await page.getByRole('button', { name: 'Ler 1 capítulo (exemplo)', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Abrir página/ }).click()
  await page.getByRole('tab', { name: /^Registros/ }).click()
  await page.getByRole('radio', { name: 'Dia' }).click()
  await expect(page.getByText('Capítulo lindo')).toBeVisible()
  await expect(page.getByText(/12\s+páginas|^12$/).first()).toBeVisible()
})
