import { expect, test } from '@playwright/test'

/** Pilar Beleza (14/12), no modo local: páginas, o fluxo área → produto → cuidado → tarefa → check → uso registrado, Wishlist e blocos B1/B2. */
test('Beleza: visão geral e as 5 partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/pilares/beleza')
  await expect(page.getByRole('heading', { level: 1, name: 'Beleza' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Partes da Beleza' })).toBeVisible()
  for (const [path, title] of [
    ['areas', 'Áreas'],
    ['tarefas', 'Tarefas'],
    ['rotinas', 'Rotinas'],
    ['cuidados', 'Catálogo de cuidados'],
    ['produtos', 'Produtos'],
  ]) {
    await page.goto(`/pilares/beleza/${path}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Beleza: produto → cuidado → tarefa; o check pergunta e registra o uso', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // área (sugestão)
  await page.goto('/pilares/beleza/areas')
  await page.getByRole('button', { name: /Cabelo/ }).click()
  await expect(page.getByRole('button', { name: 'Editar Cabelo' })).toBeVisible()

  // produto, já em uso, que rende 10 usos
  await page.goto('/pilares/beleza/produtos')
  await page.getByRole('button', { name: 'Produto', exact: true }).click()
  let dlg = page.getByRole('dialog', { name: 'Novo produto' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Shampoo (teste)')
  await dlg.getByLabel('Área').selectOption({ label: '💇‍♀️ Cabelo' })
  await dlg.getByLabel('Rende quantos usos?').fill('10')
  await dlg.getByRole('button', { name: 'Criar produto' }).click()
  await expect(page.getByRole('button', { name: /^Shampoo \(teste\)/ })).toBeVisible()

  // cuidado com uma etapa que usa o produto (escolhido, não digitado)
  await page.goto('/pilares/beleza/cuidados')
  await page.getByRole('button', { name: 'Novo cuidado' }).click()
  dlg = page.getByRole('dialog', { name: 'Novo cuidado' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Lavar o cabelo (teste)')
  await dlg.getByRole('button', { name: 'Etapa' }).click()
  await dlg.getByLabel('Etapa 1', { exact: true }).fill('Shampoo só na raiz')
  await dlg.getByLabel('Produto da etapa 1').selectOption({ label: 'Shampoo (teste)' })
  await dlg.getByRole('button', { name: 'Criar cuidado' }).click()

  // o cuidado vira tarefa de todo dia (sem copiar as etapas)
  await page.getByRole('button', { name: /^Lavar o cabelo \(teste\)/ }).first().click()
  const peek = page.locator('.peek-sheet')
  await expect(peek.getByRole('heading', { name: 'Lavar o cabelo (teste)' })).toBeVisible()
  await peek.getByRole('button', { name: 'Virar tarefa' }).click()
  dlg = page.getByRole('dialog', { name: 'Nova tarefa de beleza' })
  await dlg.getByRole('radio', { name: 'Todo dia' }).click()
  await dlg.getByRole('button', { name: 'Criar tarefa' }).click()
  await page.keyboard.press('Escape')

  // hoje: check → "Registrar o uso destes produtos?" com o produto já marcado
  await page.goto('/pilares/beleza/tarefas')
  await page.getByRole('region', { name: 'Tarefas de hoje' }).getByRole('checkbox', { name: 'Concluir: Lavar o cabelo (teste)' }).click()
  const ask = page.getByRole('dialog', { name: 'Registrar o uso destes produtos?' })
  await expect(ask).toBeVisible()
  await expect(ask.getByRole('checkbox', { name: 'Shampoo (teste)' })).toHaveAttribute('aria-checked', 'true')
  await ask.getByRole('button', { name: 'Registrar' }).click()
  await expect(page.getByText('Uso registrado.')).toBeVisible()

  // o produto mostra o uso (e ainda não inventa previsão: 1 uso só não dá o ritmo)
  await page.goto('/pilares/beleza/produtos')
  await page.getByRole('button', { name: /^Shampoo \(teste\)/ }).click()
  await peek.getByRole('button', { name: /Abrir página/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shampoo (teste)' })).toBeVisible()
  await expect(page.getByText('Lavar o cabelo (teste)').first()).toBeVisible()
  await expect(page.getByText('sem previsão ainda').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Beleza: “Quero comprar” aparece na Wishlist sem virar outro desejo', async ({ page }) => {
  await page.goto('/pilares/beleza/produtos')
  await page.getByRole('button', { name: /Quero comprar/ }).click()
  await page.getByRole('button', { name: 'Produto', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Novo produto' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Máscara capilar (teste)')
  await expect(dlg.getByLabel('Status')).toHaveValue('quero')
  await dlg.getByRole('button', { name: 'Criar produto' }).click()
  await page.goto('/pilares/financas/wishlist')
  const sec = page.getByRole('region', { name: 'Beleza' })
  await expect(sec.getByRole('button', { name: 'Máscara capilar (teste)', exact: true })).toBeVisible()
})

test('blocos B1 e B2 da Beleza: ligar no Personalizar', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Personalizar' })
  await panel.getByRole('tab', { name: 'Blocos' }).click()
  for (const name of ['Cuidados de hoje', 'Perto de acabar']) {
    const btn = panel.getByRole('button', { name: `${name}: bloco`, exact: true })
    await btn.click()
    await expect(btn).toHaveAttribute('aria-pressed', 'true')
  }
  await panel.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('[data-block="x:cuidados-hoje"]')).toContainText('Nada de beleza para hoje.')
  await expect(page.locator('[data-block="x:perto-de-acabar"]')).toContainText('Nenhum produto perto de acabar')
})
