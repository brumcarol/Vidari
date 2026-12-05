import { expect, test, type Page } from '@playwright/test'

/**
 * TESTE REAL CONTRA O SUPABASE (salvar, recuperar, sincronizar, sem conexão, aparência).
 * Só roda quando recebe uma conta de TESTE pelas variáveis de ambiente
 * VIDARI_TEST_EMAIL e VIDARI_TEST_PASSWORD (nunca gravadas em arquivo).
 * Use uma conta descartável, nunca a sua conta pessoal.
 */
const email = process.env.VIDARI_TEST_EMAIL
const password = process.env.VIDARI_TEST_PASSWORD
test.skip(!email || !password, 'sem conta de teste')
test.describe.configure({ mode: 'serial' })

async function login(page: Page) {
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email!)
  await page.getByLabel('Senha').fill(password!)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: /^Hábitos/ })).toBeVisible({ timeout: 15_000 })
}

test('login, salvamento automático, sincronização entre aparelhos, sem conexão e aparência', async ({ browser }) => {
  // dois "aparelhos" independentes
  const a = await (await browser.newContext()).newPage()
  const b = await (await browser.newContext({ viewport: { width: 412, height: 915 } })).newPage()
  await login(a)
  await login(b)
  await expect(a.getByText('Modo local temporário')).toHaveCount(0)

  // 1) aparelho A tira um bloco da página principal (grava nas preferências)
  await a.getByRole('button', { name: 'Personalizar', exact: true }).click()
  await a.getByRole('button', { name: 'Hábitos: bloco' }).click()
  await a.getByRole('button', { name: 'Pronto' }).click()
  await expect(a.getByText('Salvo', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(a.getByRole('heading', { name: /^Hábitos/ })).toHaveCount(0)

  // 2) aparelho B recebe a mudança sozinho, sem recarregar
  await expect(b.getByRole('heading', { name: /^Hábitos/ })).toHaveCount(0, { timeout: 20_000 })

  // 3) recarregar mostra o dado salvo no servidor
  await a.reload()
  await expect(a.getByText('Pendências').first()).toBeVisible()
  await expect(a.getByRole('heading', { name: /^Hábitos/ })).toHaveCount(0)

  // 4) sem conexão: a alteração aguarda e é enviada quando a internet volta
  await a.context().setOffline(true)
  await a.getByRole('button', { name: 'Personalizar', exact: true }).click()
  await a.getByRole('button', { name: 'Hábitos: bloco' }).click()
  await a.getByRole('button', { name: 'Pronto' }).click()
  await expect(a.getByText(/Sem conexão · 1 alteração aguardando/)).toBeVisible({ timeout: 15_000 })
  await expect(a.getByRole('heading', { name: /^Hábitos/ })).toBeVisible() // a tela já mostra a mudança
  await a.context().setOffline(false)
  await expect(a.getByText('Salvo', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(b.getByRole('heading', { name: /^Hábitos/ })).toBeVisible({ timeout: 20_000 })

  // 5) aparência: aplicar na página atual e conferir no outro aparelho
  await a.goto('/configuracoes?secao=aparencia&pagina=estudos')
  await a.getByRole('searchbox', { name: 'Buscar paleta' }).fill('Jardim botânico')
  await a.getByRole('button', { name: /Jardim botânico/ }).click()
  await a.getByRole('button', { name: 'Salvar…' }).click()
  await a.getByLabel(/Somente a página atual/).check()
  await a.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(a.getByText('Salvo', { exact: true })).toBeVisible({ timeout: 15_000 })
  await b.goto('/pilares/estudos')
  const brand = () => b.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--v-brand').trim())
  await expect.poll(brand, { timeout: 15_000 }).toBe('#3f6e52')

  // limpeza: remove a personalização de teste
  await a.getByText('Personalizações salvas').scrollIntoViewIfNeeded()
  await a.getByRole('button', { name: 'Remover exceção' }).click()
  await expect(a.getByText('Salvo', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect.poll(brand, { timeout: 20_000 }).toBe('#b04a82')
})
