import { expect, test } from '@playwright/test'

const todayBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

test('Casa: cômodos, catálogo com o "quando", rotina da casa e Calendário', async ({ page }, info) => {
  await page.goto('/casa/catalogo')
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo de cômodos' })).toBeVisible()

  // primeiro uso: ela escolhe os cômodos (nada é criado sem tocar)
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Cozinha/ }).click()
  await page.getByRole('group', { name: 'Cômodos sugeridos' }).getByRole('button', { name: /Banheiro/ }).click()
  await page.getByRole('button', { name: 'Criar 2 cômodos' }).click()
  const rooms = page.getByRole('group', { name: 'Cômodos' })
  await expect(rooms.getByRole('button', { name: /Cozinha · 0/ })).toBeVisible()

  // editar o cômodo: nome e ícone
  await rooms.getByRole('button', { name: /Banheiro · 0/ }).click()
  await page.getByRole('button', { name: 'Editar Banheiro' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome do cômodo').fill('Banheiro social')
  await dialog.getByRole('button', { name: 'Ícone 🚿' }).click()
  await dialog.getByRole('button', { name: 'Salvar' }).click()
  await expect(rooms.getByRole('button', { name: /🚿 Banheiro social/ })).toBeVisible()

  // tarefa semanal no dia de hoje, com produtos
  const wd = new Date(todayBR() + 'T12:00:00Z').getUTCDay()
  await rooms.getByRole('button', { name: /Cozinha · 0/ }).click()
  await page.getByRole('button', { name: 'Nova tarefa', exact: true }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tarefa').fill('Limpar o fogão')
  await dialog.getByRole('radio', { name: 'Toda semana' }).click()
  await dialog.getByRole('button', { name: WEEKDAYS[wd]!, exact: true }).click()
  await dialog.getByLabel('Tempo (minutos)').fill('25')
  await dialog.getByLabel('Novo produto').fill('bicarbonato')
  await dialog.getByRole('button', { name: 'Pôr', exact: true }).click()
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click()
  const semana = page.getByRole('region', { name: 'Toda semana' })
  await expect(semana.getByRole('button', { name: 'Limpar o fogão' })).toBeVisible()
  await expect(semana.getByText(/✓ na rotina/)).toBeVisible()
  await expect(semana.getByText('bicarbonato')).toBeVisible()

  // tarefa diária com período (noite), fora da rotina, depois posta pelo "+ pôr na rotina"
  await page.getByRole('button', { name: 'Nova tarefa de todo dia' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tarefa').fill('Lavar a louça')
  await dialog.getByRole('radio', { name: 'Noite' }).click()
  await dialog.getByRole('switch').click()
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click()
  const dia = page.getByRole('region', { name: 'Todo dia' })
  await expect(dia.getByText('todo dia · noite')).toBeVisible()
  await dia.getByRole('button', { name: /pôr na rotina/ }).click()
  await expect(dia.getByText('✓ na rotina · todo dia · noite')).toBeVisible()

  // Rotina da casa: Diária com check
  await page.goto('/casa/rotina')
  await page.getByRole('radio', { name: 'Diária' }).click()
  const hoje = page.getByRole('region', { name: 'O dia da casa' })
  await expect(hoje.getByText('0 de 2 feitas')).toBeVisible()
  await hoje.getByRole('checkbox', { name: 'Concluir: Lavar a louça' }).click()
  await expect(hoje.getByText('1 de 2 feitas')).toBeVisible()

  // e no Calendário geral: a louça na Noite, vinda da Casa
  await page.goto('/calendario?visao=dia')
  const list = page.getByRole('region', { name: 'O dia em lista' })
  await expect(list.getByRole('region', { name: 'Noite' }).getByText('Lavar a louça')).toBeVisible()
  await expect(list.getByRole('checkbox', { name: 'Concluir: Lavar a louça' })).toBeChecked()

  // a Casa principal resume e a Wishlist da casa recebe um desejo
  await page.goto('/casa')
  await expect(page.getByRole('list', { name: 'Resumo da casa' }).getByText('1/2')).toBeVisible()
  await page.getByRole('button', { name: 'Novo desejo' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('O que você quer').fill('Tapete do banheiro')
  await dialog.getByLabel('Preço (R$)').fill('89,90')
  await dialog.getByRole('button', { name: 'Criar desejo' }).click()
  const wish = page.getByRole('region', { name: 'Wishlist da casa' })
  await expect(wish.getByRole('button', { name: 'Tapete do banheiro' })).toBeVisible()
  await expect(wish.getByText('R$ 89,90')).toBeVisible()
  await wish.getByRole('button', { name: /Status: Quero/ }).click()
  await page.getByRole('menuitemradio', { name: 'Comprado' }).click()
  await expect(wish.getByRole('button', { name: /Status: Comprado/ })).toBeVisible()

  // as 2 subpáginas aparecem no menu, dentro da Casa
  if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menu' }).click()
  if (info.project.name === 'tablet') await page.getByRole('button', { name: 'Expandir menu' }).click()
  const nav = page.getByRole('navigation', { name: 'Menu principal' })
  await expect(nav.getByRole('link', { name: 'Catálogo de cômodos' })).toBeVisible()
  await nav.getByRole('link', { name: 'Rotina da casa' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Rotina da casa' })).toBeVisible()
})

test('Casa: os exemplos aparecem no bloco Casa do Dashboard e abrem a tarefa', async ({ page }) => {
  await page.goto('/configuracoes?secao=dados')
  await page.getByRole('button', { name: 'Carregar exemplos' }).click()
  await page.getByRole('button', { name: 'Apagar exemplos' }).waitFor()
  await page.goto('/')
  const casa = page.getByRole('group', { name: 'Rotina da casa de hoje' })
  await expect(casa.getByRole('checkbox', { name: 'Concluir: Limpar o fogão (exemplo)' })).toBeVisible()
  await casa.getByRole('button', { name: 'Limpar o fogão (exemplo)' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Limpar o fogão (exemplo)' })).toBeVisible()
  await expect(dialog.getByLabel('Cuidados')).toHaveValue(/Fogão frio/)
})
