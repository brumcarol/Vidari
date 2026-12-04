import { expect, test } from '@playwright/test'

const todayBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
// PNG 1x1 (cor sólida)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('Explorar: lugar com foto, visita no Calendário, check vira Visitado e avaliação', async ({ page }) => {
  await page.goto('/explorar')
  await expect(page.getByRole('heading', { level: 1, name: 'Explorar' })).toBeVisible()
  await expect(page.getByText('Nenhum lugar ainda')).toBeVisible()

  await page.getByRole('button', { name: 'Novo lugar' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome do lugar').fill('Jardim botânico')
  await dialog.getByLabel('Tipo').fill('Natureza')
  await dialog.getByLabel('Cidade').fill('Rio')
  await dialog.getByLabel('Endereço').fill('Rua Jardim Botânico, 1008')
  await dialog.getByLabel('Enviar fotos').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG })
  await expect(dialog.getByRole('img', { name: 'Foto principal' })).toBeVisible()
  await dialog.getByLabel('Etiquetas').fill('dia inteiro, ao ar livre')
  await dialog.getByRole('button', { name: 'Criar lugar' }).click()

  const card = page.getByRole('article', { name: 'Jardim botânico' })
  await expect(card.getByText('Quero conhecer')).toBeVisible()
  await expect(card.getByRole('link', { name: /abrir no mapa/ })).toHaveAttribute('href', /google\.com\/maps\/search.*Jardim/)
  await expect(page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /Quero conhecer\s*1/ })).toBeVisible()

  // agendar a visita para hoje
  await card.getByRole('button', { name: 'Agendar visita' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Dia').fill(todayBR())
  await dialog.getByLabel('Início').fill('10:00')
  await dialog.getByLabel('Fim').fill('12:00')
  await dialog.getByRole('button', { name: 'Agendar', exact: true }).click()
  await expect(card.getByText(/Planejado · .* às 10:00/)).toBeVisible()
  await expect(page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /Planejado\s*1/ })).toBeVisible()

  // a visita está no Calendário; o check lá faz o lugar virar Visitado
  await page.goto('/calendario?visao=dia')
  const list = page.getByRole('region', { name: 'O dia em lista' })
  await list.getByRole('checkbox', { name: 'Concluir: Visita: Jardim botânico' }).click()
  await page.goto('/explorar')
  await page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /Visitado/ }).click()
  await expect(card.getByText(/^Visitado/)).toBeVisible()

  // avaliar: a escrita guiada do lugar
  await card.getByRole('button', { name: 'Avaliar' }).click()
  const w = page.getByRole('dialog')
  await expect(w.getByText('Avaliação · Lugar')).toBeVisible()
  await w.getByRole('button', { name: /Etapa \d+: Primeira impressão/ }).click()
  await w.getByLabel('Em uma frase: como foi?', { exact: true }).fill('Um respiro no meio da cidade')
  // jeito de escrever: Conversa
  await w.getByRole('radio', { name: 'Conversa' }).click()
  await expect(w.locator('section.wbox.ws-conversa')).toBeVisible()
  // esconder uma pergunta e mostrar de volta
  await w.getByRole('button', { name: 'Esconder a pergunta “Em três palavras”' }).click()
  await expect(w.getByLabel('Em três palavras', { exact: true })).toHaveCount(0)
  await w.getByRole('button', { name: 'Mostrar a pergunta escondida' }).click()
  await expect(w.getByLabel('Em três palavras', { exact: true })).toBeVisible()
  // me lembra
  await w.getByRole('button', { name: /Etapa \d+: Me lembra/ }).click()
  await w.getByRole('button', { name: 'Me lembra: ligar algo a “O lugar te lembra o quê?”' }).click()
  await w.getByRole('radio', { name: 'Música' }).click()
  await w.getByLabel('Nome do que me lembra', { exact: true }).fill('Garota de Ipanema')
  await w.getByRole('button', { name: 'Ligar', exact: true }).click()
  await expect(w.getByRole('list', { name: 'Me lembra' }).getByText('Garota de Ipanema')).toBeVisible()
  await w.getByRole('button', { name: /Etapa \d+: Fechamento/ }).click()
  await w.getByRole('group', { name: 'Sua nota' }).getByRole('button', { name: '4 estrelas' }).click()
  await w.getByRole('button', { name: 'Concluir avaliação' }).click()
  await expect(card.getByLabel('nota 4 de 5')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Ver a avaliação' })).toBeVisible()

  // as anotações rápidas continuam na ficha do lugar
  await card.getByRole('button', { name: 'Abrir Jardim botânico' }).click()
  dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('checkbox', { name: 'Já visitei' })).toBeChecked()
  await dialog.getByLabel('O que mais gostei').fill('O orquidário')
  await dialog.getByRole('group', { name: 'Voltaria?' }).getByRole('button', { name: 'Voltaria', exact: true }).click()
  await dialog.getByRole('button', { name: 'Salvar' }).click()
  await expect(card.getByText('“O orquidário” · Voltaria')).toBeVisible()

  // Explorar › Avaliações: a escrita pronta, com o "me lembra"
  await page.goto('/explorar/avaliacoes')
  await expect(page.getByRole('heading', { level: 1, name: 'Avaliações' })).toBeVisible()
  await page.getByRole('tab', { name: /Escritas · 1/ }).click()
  await expect(page.getByRole('region', { name: 'Escritas' }).getByText('“Um respiro no meio da cidade”')).toBeVisible()
  await page.getByLabel('Buscar nas reviews').fill('ipanema')
  await expect(page.getByRole('region', { name: 'Escritas' }).getByText('Jardim botânico')).toBeVisible()
  await page.goto('/explorar')
  await page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /Todos/ }).click()

  // tabela (a visualização Por cidade saiu a pedido dela)
  await page.getByRole('tab', { name: 'Tabela' }).click()
  await expect(page.getByRole('cell', { name: 'Natureza' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Por cidade' })).toHaveCount(0)
})

test('Inspirações: categoria, subcategoria com links, favoritos e busca', async ({ page }) => {
  await page.goto('/inspiracoes')
  await expect(page.getByRole('heading', { level: 1, name: 'Inspirações' })).toBeVisible()
  await page.getByRole('button', { name: 'Criar categoria' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome', { exact: true }).fill('Cabelo')
  await expect(dialog.getByLabel('Pilar ou área')).toHaveValue('beleza')
  // categoria não tem links (só as subcategorias)
  await expect(dialog.getByLabel('Link do Instagram', { exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Criar' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Cabelo' })).toBeVisible()
  await expect(page.getByText('0 subcategorias · 0 links')).toBeVisible()

  await page.getByRole('button', { name: 'Subcategoria' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome', { exact: true }).fill('Penteados')
  await dialog.getByLabel('Link do Pinterest', { exact: true }).fill('https://www.pinterest.com/minhapasta/')
  await dialog.getByLabel('Nome do link do Pinterest').fill('pasta penteados')
  await dialog.getByLabel('Link do Instagram', { exact: true }).fill('instagram.com/sem-http')
  await dialog.getByRole('button', { name: 'Criar' }).click()
  await expect(dialog.getByLabel('Link do Instagram', { exact: true })).toBeVisible()
  expect(await dialog.getByLabel('Link do Instagram', { exact: true }).evaluate((el) => (el as HTMLInputElement).validity.valid)).toBe(false)
  await dialog.getByLabel('Link do Instagram', { exact: true }).fill('')
  await dialog.getByRole('button', { name: 'Outro link' }).click()
  await dialog.getByLabel('Outro link 1', { exact: true }).fill('https://blog.example.com/trancas')
  await dialog.getByLabel('Nome do outro link 1').fill('blog de tranças')
  await dialog.getByRole('button', { name: 'Criar' }).click()

  const block = page.getByRole('region', { name: 'Penteados' })
  await expect(block.getByRole('link', { name: 'Abrir Pinterest' })).toHaveAttribute('href', 'https://www.pinterest.com/minhapasta/')
  await expect(block.getByRole('link', { name: /Pinterest pasta penteados/ })).toBeVisible()
  await expect(block.getByRole('link', { name: /Outro blog de tranças/ })).toBeVisible()
  await expect(block.getByRole('button', { name: 'Pôr link do Instagram' })).toBeVisible()
  await expect(page.getByText('1 subcategoria · 2 links')).toBeVisible()

  // favoritar e ver no filtro
  await block.getByRole('button', { name: 'Favoritar Penteados' }).click()
  await page.getByRole('group', { name: 'Filtrar' }).getByRole('button', { name: '★ Favoritos' }).click()
  await expect(page.getByRole('region', { name: 'Penteados' }).getByText('Beleza › Cabelo')).toBeVisible()

  // busca sem acento
  await page.getByRole('group', { name: 'Filtrar' }).getByRole('button', { name: 'Todos' }).click()
  await page.getByLabel('Buscar inspirações').fill('pente')
  await expect(page.getByRole('heading', { name: 'Busca: “pente”' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Penteados' })).toBeVisible()
})
