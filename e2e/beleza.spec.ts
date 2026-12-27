import { expect, test } from '@playwright/test'

/** Beleza no formato da Casa (14/12), no modo local: Catálogo de beleza, Rotina de beleza (com Montar a rotina), Produtos, usos pelo check, Finanças, Wishlist e blocos B1/B2. */
test('Beleza: visão geral e as 3 partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/pilares/beleza')
  await expect(page.getByRole('heading', { level: 1, name: 'Beleza' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Partes da Beleza' })).toBeVisible()
  for (const [path, title] of [
    ['catalogo', 'Catálogo de beleza'],
    ['rotina', 'Rotina de beleza'],
    ['produtos', 'Produtos'],
  ]) {
    await page.goto(`/pilares/beleza/${path}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Beleza: área → produto → cuidado com o produto; cada check conta um uso; a compra vai para Finanças', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // área (sugestão)
  await page.goto('/pilares/beleza/catalogo')
  await page.getByRole('group', { name: 'Áreas sugeridas' }).getByRole('button', { name: /Cabelo/ }).click()
  await page.getByRole('button', { name: 'Criar 1 área' }).click()

  // produto da área
  await page.goto('/pilares/beleza/produtos')
  await page.getByRole('button', { name: 'Produto', exact: true }).click()
  let dlg = page.getByRole('dialog', { name: 'Novo produto' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Shampoo (teste)')
  await dlg.getByLabel('Área').selectOption({ label: '💇‍♀️ Cabelo' })
  await dlg.getByLabel('Link').fill('https://loja.exemplo/shampoo')
  await dlg.getByRole('button', { name: 'Criar produto' }).click()
  await expect(page.getByRole('button', { name: /^Shampoo \(teste\)/ })).toBeVisible()
  // cada área é uma prateleira; “abrir” mostra só ela
  await page.getByRole('button', { name: 'Abrir 💇‍♀️ Cabelo' }).click()
  await expect(page.getByRole('button', { name: 'Ver todas as prateleiras' })).toBeVisible()
  await expect(page.getByRole('region', { name: '💇‍♀️ Cabelo' }).getByRole('button', { name: /^Shampoo \(teste\)/ })).toBeVisible()

  // cuidado de todo dia que usa o produto
  await page.goto('/pilares/beleza/catalogo')
  await page.getByRole('button', { name: 'Novo cuidado', exact: true }).click()
  dlg = page.getByRole('dialog', { name: 'Novo cuidado' })
  await dlg.getByLabel('Cuidado', { exact: true }).fill('Lavar o cabelo (teste)')
  await dlg.getByLabel('Área').selectOption({ label: '💇‍♀️ Cabelo' })
  await dlg.getByRole('radio', { name: 'Todo dia' }).click()
  await dlg.getByRole('group', { name: 'Produtos que uso' }).getByRole('button', { name: 'Shampoo (teste)' }).click()
  await dlg.getByRole('button', { name: 'Criar cuidado' }).click()
  await expect(dlg).toBeHidden()

  // o check na Rotina de beleza conta o uso, sem perguntar
  await page.goto('/pilares/beleza/rotina')
  await page.getByRole('checkbox', { name: /Lavar o cabelo \(teste\)/ }).first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // dentro do app (sem recarregar a página), como no uso normal
  await page.evaluate(() => {
    history.pushState({}, '', '/pilares/beleza/produtos')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await page.getByRole('button', { name: /^Shampoo \(teste\)/ }).click()
  await page.getByRole('button', { name: /Abrir página/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shampoo (teste)' })).toBeVisible()
  await expect(page.locator('.item-hero')).toContainText(/Usos\s*1/)
  await expect(page.getByRole('button', { name: 'Lavar o cabelo (teste)' }).first()).toBeVisible()

  // nova embalagem com preço → despesa em Finanças
  await page.getByRole('button', { name: 'Nova embalagem' }).click()
  dlg = page.getByRole('dialog', { name: 'Nova embalagem' })
  await dlg.getByLabel('Preço (R$)').fill('32,90')
  await dlg.getByRole('button', { name: 'Guardar embalagem' }).click()
  await expect(page.getByText('Compra lançada em Finanças (Despesas variáveis).')).toBeVisible()
  await page.goto('/pilares/financas/despesas-variaveis')
  await expect(page.getByText('Shampoo (teste)').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Montar a rotina (Beleza): escolher, pôr nos dias e confirmar', async ({ page }) => {
  await page.goto('/pilares/beleza/catalogo')
  await page.getByRole('group', { name: 'Áreas sugeridas' }).getByRole('button', { name: /Unhas/ }).click()
  await page.getByRole('button', { name: 'Criar 1 área' }).click()
  await page.getByRole('button', { name: 'Novo cuidado', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Novo cuidado' })
  await dlg.getByLabel('Cuidado', { exact: true }).fill('Hidratar as cutículas (teste)')
  await dlg.getByRole('radio', { name: 'Toda semana' }).click()
  await dlg.getByLabel('Quantas vezes na semana').fill('2')
  await dlg.getByRole('button', { name: 'Criar cuidado' }).click()
  await expect(dlg).toBeHidden()

  await page.goto('/pilares/beleza/rotina')
  await page.getByRole('button', { name: 'Montar a rotina' }).click()
  const plan = page.getByRole('region', { name: 'Montar a rotina' })
  const pick = plan.getByRole('button', { name: /^Escolher Hidratar as cutículas \(teste\)/ }).first()
  for (const day of ['Terça', 'Sexta']) {
    await pick.click()
    await plan.getByRole('region', { name: day }).getByRole('button', { name: '+ pôr aqui' }).click()
  }
  await expect(plan.getByRole('status')).toContainText('mudança')
  await plan.getByRole('button', { name: 'Confirmar rotina' }).click()
  await expect(page.getByText('Rotina confirmada.', { exact: false })).toBeVisible()
  await expect(plan.getByRole('status')).toContainText('Tudo confirmado')
  // o cuidado ficou com os dias marcados
  await page.goto('/pilares/beleza/catalogo')
  const days = page.locator('.cr').filter({ hasText: 'Hidratar as cutículas (teste)' }).locator('.cr-days .is-on')
  await expect(days).toHaveText(['T', 'S'])
})

test('Beleza: “Quero comprar” aparece na Wishlist e em Para comprar', async ({ page }) => {
  await page.goto('/pilares/beleza/produtos')
  await page.getByRole('button', { name: /Quero comprar/ }).click()
  await page.getByRole('button', { name: 'Produto', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Novo produto' })
  await dlg.getByLabel('Nome', { exact: true }).fill('Máscara capilar (teste)')
  await expect(dlg.getByLabel('Status')).toHaveValue('quero')
  await dlg.getByRole('button', { name: 'Criar produto' }).click()
  await expect(page.getByRole('button', { name: /^Máscara capilar \(teste\)/ })).toBeVisible()
  await page.goto('/pilares/financas/wishlist')
  await page.getByRole('group', { name: 'Agrupar por' }).getByRole('button', { name: 'Categoria' }).click()
  const sec = page.getByRole('region', { name: 'Beleza' })
  await expect(sec.getByRole('button', { name: 'Máscara capilar (teste)', exact: true })).toBeVisible()
})

test('Beleza: cuidado com várias ligações; produto acabando vai para as Compras', async ({ page }) => {
  await page.goto('/pilares/beleza')
  await page.evaluate(() => {
    const t = new Date().toISOString()
    const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
    const b = { createdAt: t, updatedAt: t, position: 1 }
    localStorage.setItem('vidari:dev:books', JSON.stringify(['Livro A (teste)', 'Livro B (teste)'].map((title, i) => ({ ...b, id: id(i + 1), title, status: 'quero' }))))
    localStorage.setItem('vidari:dev:beauty_areas', JSON.stringify([{ ...b, id: id(8), name: 'Corpo (teste)', icon: '🧴' }]))
    localStorage.setItem('vidari:dev:beauty_products', JSON.stringify([{ ...b, id: id(9), name: 'Sérum (teste)', status: 'em_uso', yieldUses: 2, favorite: false }]))
    localStorage.setItem('vidari:dev:beauty_packs', JSON.stringify([{ ...b, id: id(10), productId: id(9), openedOn: t.slice(0, 10) }]))
    localStorage.setItem('vidari:dev:beauty_uses', JSON.stringify([{ ...b, id: id(11), productId: id(9), packId: id(10), date: t.slice(0, 10) }]))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Comprar Sérum (teste)' }).click()
  await expect(page.getByRole('link', { name: 'Nas Compras' })).toBeVisible()
  await page.goto('/pilares/beleza/catalogo')
  await page.getByRole('button', { name: 'Novo cuidado', exact: true }).first().click()
  const d = page.getByRole('dialog', { name: 'Novo cuidado' })
  await d.getByLabel('Cuidado', { exact: true }).fill('Banho longo (teste)')
  await d.getByRole('button', { name: 'Ligar', exact: true }).click()
  for (const n of ['Livro A (teste)', 'Livro B (teste)']) await d.getByRole('button', { name: n }).click()
  await d.getByRole('button', { name: 'Criar cuidado' }).click()
  await expect(d).toBeHidden()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vidari:dev:entity_links') ?? '[]').length)).toBe(2)
})
