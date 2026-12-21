import { expect, test } from '@playwright/test'

// Cofre (21/12): só dentro de Sistema, tudo cifrado; mostrar e copiar a senha pedem a senha de novo.
test('Cofre: criar, guardar um acesso, mostrar e copiar a senha com confirmação, fechar e recuperar', async ({ page, context, browserName }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // o endereço antigo leva para a subpágina do Sistema; o Cofre não aparece no menu lateral nem na busca
  await page.goto('/cofre')
  await expect(page).toHaveURL(/\/sistema\/cofre/)
  await expect(page.getByRole('navigation').getByRole('link', { name: /Cofre/ })).toHaveCount(0)

  await page.getByLabel('Senha do cofre', { exact: true }).fill('teste1234')
  await page.getByLabel('Repita a senha do cofre').fill('teste1234')
  await page.getByRole('button', { name: 'Criar o cofre' }).click()
  const code = (await page.getByLabel('Chave de recuperação', { exact: true }).textContent())!.trim()
  expect(code).toMatch(/^([A-Z2-9]{4}-){7}[A-Z2-9]{4}$/)
  await page.getByLabel('Anotei a chave num lugar seguro').check()
  await page.getByRole('button', { name: 'Pronto' }).click()

  await page.getByRole('button', { name: 'Acesso' }).click()
  await page.getByLabel('Nome da plataforma ou serviço').fill('Correio (exemplo)')
  await page.getByLabel('Link de acesso').fill('mail.exemplo.com')
  await page.getByLabel('Login, e-mail ou usuário').fill('eu@exemplo.com')
  await page.getByLabel('Senha', { exact: true }).fill('S3nh4-Exemplo!')
  await page.getByRole('button', { name: 'Salvar' }).click()
  const auth = page.getByRole('dialog', { name: 'Confirme que é você' })
  await auth.getByLabel('Senha do cofre').fill('errada123')
  await auth.getByRole('button', { name: 'Confirmar' }).click()
  await expect(auth.getByRole('alert')).toHaveText('Senha incorreta.')
  await auth.getByLabel('Senha do cofre').fill('teste1234')
  await auth.getByRole('button', { name: 'Confirmar' }).click()

  const list = page.getByRole('list', { name: 'Acessos guardados' })
  await expect(list).toContainText('Correio (exemplo)')
  await expect(list).toContainText('eu@exemplo.com')
  await expect(list).not.toContainText('S3nh4-Exemplo!')
  // nada legível guardado no navegador
  const stored = await page.evaluate(() => Object.values(localStorage).join(' '))
  expect(stored).not.toContain('S3nh4')
  expect(stored).not.toContain('Correio')

  await page.getByRole('button', { name: 'Mostrar a senha de Correio (exemplo)' }).click()
  await expect(page.getByLabel('Senha de Correio (exemplo)', { exact: true })).toHaveText('S3nh4-Exemplo!')
  await page.getByRole('button', { name: 'Esconder a senha de Correio (exemplo)' }).click()
  await expect(list).not.toContainText('S3nh4-Exemplo!')
  await page.getByRole('button', { name: 'Copiar a senha de Correio (exemplo)' }).click()
  await expect(page.getByText('Senha copiada.', { exact: false })).toBeVisible()
  await expect(list).not.toContainText('S3nh4-Exemplo!')

  // fechar: some tudo
  await page.getByRole('button', { name: 'Fechar o cofre' }).click()
  await expect(page.getByRole('heading', { name: 'Cofre fechado' })).toBeVisible()
  await expect(page.getByText('Correio (exemplo)')).toHaveCount(0)

  // chave de recuperação: abre e tranca com a senha nova
  await page.getByRole('button', { name: /Esqueci/ }).click()
  await page.getByLabel('Chave de recuperação', { exact: true }).fill(code.toLowerCase())
  await page.getByLabel('Senha nova do cofre').fill('nova12345')
  await page.getByRole('button', { name: 'Abrir e trancar de novo' }).click()
  await expect(list).toContainText('Correio (exemplo)')

  // sair da página fecha o cofre
  await page.goto('/')
  await page.goto('/sistema?aba=cofre')
  await expect(page.getByRole('heading', { name: 'Cofre fechado' })).toBeVisible()
  await page.getByLabel('Senha do cofre').fill('nova12345')
  await page.getByRole('button', { name: 'Abrir o cofre' }).click()
  await expect(list).toContainText('Correio (exemplo)')

  // excluir apaga de vez
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Editar Correio (exemplo)' }).click()
  await page.getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByText('Nenhum acesso ainda.', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})
