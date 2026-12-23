import { expect, test } from '@playwright/test'

/** Diário terapêutico (14/12), no modo local: páginas, sessão com salvamento automático, registro emocional e blocos D1–D3. */
test('Diário: visão geral e as 6 partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/palavras/diario')
  await expect(page.getByRole('heading', { level: 1, name: 'Diário terapêutico' })).toBeVisible()
  for (const [path, title] of [
    ['jornadas', 'Jornadas'],
    ['emocional', 'Diário emocional'],
    ['ferramentas', 'Ferramentas'],
    ['evolucao', 'Minha evolução'],
    ['revisoes', 'Revisões'],
    ['arquivo', 'Arquivo pessoal'],
    // a antiga Privacidade (15/12) leva para o Arquivo pessoal
    ['privacidade', 'Arquivo pessoal'],
  ]) {
    await page.goto(`/palavras/diario/${path}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  await page.goto('/palavras/diario/jornadas')
  await expect(page.getByRole('list', { name: 'Jornadas' }).getByRole('listitem')).toHaveCount(20)
  expect(errors).toEqual([])
})

test('Diário: sessão guiada salva sozinha e aparece no Arquivo', async ({ page }) => {
  await page.goto('/palavras/diario/jornadas')
  await page.getByRole('list', { name: 'Jornadas' }).getByRole('link', { name: /Quem sou eu/ }).click()
  await page.getByRole('link', { name: 'Iniciar a jornada' }).click()
  await expect(page.getByRole('article', { name: 'Preparação' })).toBeVisible()
  await page.getByRole('button', { name: /Próxima/ }).click()
  await expect(page.getByRole('article', { name: 'Contextualização' })).toBeVisible()
  await page.getByRole('button', { name: /Próxima/ }).click()
  const inv = page.getByRole('article', { name: 'Investigação' })
  await expect(inv).toBeVisible()
  await inv.getByRole('textbox').first().fill('gosto de silêncio de manhã (teste)')
  await inv.getByRole('textbox').first().blur()
  await page.waitForTimeout(1200)
  await page.reload()
  await page.getByRole('list', { name: 'Etapas do capítulo' }).getByRole('button', { name: /Investigação/ }).click()
  await expect(page.getByRole('article', { name: 'Investigação' }).getByRole('textbox').first()).toHaveValue('gosto de silêncio de manhã (teste)')

  await page.goto('/palavras/diario/arquivo')
  await page.getByRole('searchbox', { name: 'Buscar em tudo que você escreveu no Diário' }).fill('silêncio de manhã')
  await page.getByRole('region', { name: 'Registros' }).getByRole('button', { name: /Capítulo 1/ }).click()
  await expect(page.getByRole('dialog').getByText(/gosto de silêncio de manhã/)).toBeVisible()
})

test('Diário emocional: registrar uma emoção e ver no histórico', async ({ page }) => {
  await page.goto('/palavras/diario/emocional')
  const form = page.getByRole('region', { name: 'Novo registro' })
  await form.getByRole('group', { name: 'Emoções (a primeira é a principal)' }).getByRole('button', { name: 'Calma', exact: true }).click()
  await form.getByRole('button', { name: 'Intensidade 4' }).click()
  await form.getByRole('button', { name: 'Salvar registro' }).click()
  await expect(page.getByText('Registro emocional guardado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Excluir registro' })).toHaveCount(1)
})

test('blocos D1–D3 do Diário: ligar no Personalizar e fazer um check-in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Personalizar' })
  await panel.getByRole('tab', { name: 'Blocos' }).click()
  for (const name of ['Um momento para você', 'Continuar minha jornada', 'Como estou agora']) {
    const btn = panel.getByRole('button', { name: `${name}: bloco`, exact: true })
    await btn.click()
    await expect(btn).toHaveAttribute('aria-pressed', 'true')
  }
  await panel.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('[data-block^="x:"]')).toHaveCount(3)

  const d3 = page.locator('[data-block="x:como-estou-agora"]')
  await d3.scrollIntoViewIfNeeded()
  const reg = d3.getByRole('button', { name: 'Registrar' })
  await expect(reg).toBeDisabled()
  await d3.getByRole('group', { name: 'Emoções de agora' }).getByRole('button').first().click()
  await reg.click()
  await expect(page.getByText('Check-in guardado no Diário emocional.')).toBeVisible()
  await expect(page.locator('[data-block="x:continuar-jornada"]')).toBeVisible()
})
