import { expect, test } from '@playwright/test'
import { dock } from './home'

/** Escreva do seu jeito, Fechar o dia, Continuar, hábitos da semana e hábitos que se marcam sozinhos (28/12). */
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T21:40:00Z'))
  await page.goto('/sistema?aba=configuracoes&secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
})

test('escrever do jeito dela guarda no lugar certo e o que não reconhece vai para a Caixa de entrada', async ({ page }) => {
  await page.goto('/')
  const write = async (text: string, save: string) => {
    await dock(page, 'Escrever')
    await page.getByRole('textbox', { name: 'Escreva do seu jeito' }).fill(text)
    await page.getByRole('button', { name: save }).click()
  }
  await write('dentista dia 5 às 14h', 'Guardar no Calendário')
  await expect(page.getByText('Dentista, 05/01/2027 às 14:00, no Calendário.')).toBeVisible()
  await write('comprar leite e café', 'Pôr na lista de compras')
  await expect(page.getByText('2 itens na lista de compras.')).toBeVisible()
  await write('uma ideia qualquer', 'Guardar na Caixa de entrada')
  await page.goto('/caixa-de-entrada')
  await expect(page.getByRole('main').getByText('uma ideia qualquer').first()).toBeVisible()
})

test('fechar o dia pergunta uma coisa por vez e não repete o que já foi respondido', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Fechar o dia/ }).click()
  const dlg = page.getByRole('dialog', { name: 'Fechar o dia' })
  await expect(dlg.getByRole('heading', { name: 'Como você está hoje?' })).toBeVisible()
  await dlg.getByRole('button', { name: 'Calma' }).click()
  await dlg.getByRole('button', { name: 'Médio' }).click()
  for (let i = 0; i < 12 && (await dlg.getByRole('button', { name: 'Pular' }).count()); i++) await dlg.getByRole('button', { name: 'Pular' }).click()
  await expect(dlg.getByText('1 resposta guardada')).toBeVisible()
  await dlg.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByRole('button', { name: /^Fechar o dia/ })).toHaveCount(0)
})

test('um livro em leitura aparece em Continuar, e as páginas marcam o hábito ligado', async ({ page }) => {
  await page.goto('/habitos')
  await page.getByRole('main').getByRole('button', { name: /Novo hábito/ }).first().click()
  const h = page.getByRole('dialog')
  await h.getByLabel('Nome', { exact: true }).fill('Ler (exemplo)')
  // o nome já sugere a ligação
  await h.getByRole('button', { name: 'Ligar a “Registrar uma leitura”' }).click()
  await h.getByRole('button', { name: 'Criar hábito' }).click()
  await page.goto('/biblioteca/livros')
  await page.getByRole('button', { name: 'Novo livro' }).click()
  const b = page.getByRole('dialog')
  await b.getByLabel('Nome do livro').fill('Livro de teste (exemplo)')
  await b.getByLabel('Páginas', { exact: true }).fill('200')
  await b.getByLabel('Status').selectOption('lendo')
  await b.getByRole('button', { name: 'Criar livro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Livro de teste (exemplo)' })).toBeVisible()
  await page.goto('/')
  await page.getByRole('button', { name: 'Li mais páginas de Livro de teste (exemplo)' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '20 páginas' }).click()
  await expect(page.getByText('página 20 de 200')).toBeVisible()
  await expect(page.getByText('Hábito marcado: Ler (exemplo).')).toBeVisible()
})

test('abrir pelo “Compartilhar” do celular pergunta onde guardar o link', async ({ page }) => {
  await page.goto('/?titulo=Um%20link%20(exemplo)&texto=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc')
  await page.getByRole('dialog', { name: 'Guardar no Vidari' }).getByRole('button', { name: 'Inspirações' }).click()
  await page.goto('/inspiracoes')
  await expect(page.getByRole('main').getByText('Um link (exemplo)').first()).toBeVisible()
})
