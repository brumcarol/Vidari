import { deflateSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

/** Guarda-roupa (16/12), no modo local: cadastro rápido e em lote, ficha, filtros, combinação, editor, calendário com “Usei”, histórico, estatísticas e organizar. */
const BASE = '/pilares/beleza/guarda-roupa'
// foto de verdade (PNG 40×40 de uma cor), feita aqui mesmo, só para o teste
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (b: Buffer) => {
  let c = 0xffffffff
  for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const sum = Buffer.alloc(4)
  sum.writeUInt32BE(crc(body))
  return Buffer.concat([len, body, sum])
}
const SIZE = 40
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr.set([8, 2, 0, 0, 0], 8)
const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: SIZE }, () => [40, 70, 160]).flat())])
const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array(SIZE).fill(row)))), chunk('IEND', Buffer.alloc(0))])
const file = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG })

/** 22/12: tocar na peça abre a paginazinha; “Editar” abre a ficha (do lado). */
async function openSheet(page: Page, name: string) {
  await page.getByRole('button', { name: `Abrir ${name}` }).click()
  const peek = page.getByRole('dialog', { name: 'Paginazinha' })
  await expect(peek.getByRole('heading', { name })).toBeVisible()
  await peek.locator('[data-edit]').click()
}

async function addQuick(page: Page, cat: string, name: string) {
  await page.getByRole('button', { name: 'Cadastrar peça' }).first().click()
  const dlg = page.getByRole('dialog', { name: 'Cadastrar peça' })
  await dlg.getByLabel('Escolher fotos').setInputFiles(file(`${name}.png`))
  await expect(dlg.getByRole('img', { name: 'Foto principal' })).toBeVisible()
  await dlg.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: cat, exact: true }).click()
  await dlg.getByLabel(/^Nome/).fill(name)
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(dlg).toBeHidden()
}

test('Guarda-roupa: as partes abrem sem erro', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE)
  await expect(page.getByRole('heading', { level: 1, name: 'Guarda-roupa' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Partes do Guarda-roupa' })
  for (const [tab, text] of [
    ['Meu acervo', 'Seu acervo ainda está vazio'],
    ['Looks', 'Escolha a peça principal'],
    ['Calendário', 'Nenhum look neste dia'],
    ['Favoritos', 'Peças favoritas'],
    ['Estatísticas', 'As estatísticas aparecem'],
    ['Organizar', 'Cada categoria diz que parte'],
  ]) {
    await nav.getByRole('button', { name: tab }).click()
    await expect(page.getByText(text).first()).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Guarda-roupa: cadastrar, combinar, planejar, usar e ver os números', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}?parte=acervo`)
  await addQuick(page, 'Camisas', 'Camisa azul (exemplo)')
  await addQuick(page, 'Calças', 'Calça preta (exemplo)')

  // em lote: duas fotos da mesma peça viram uma, a categoria vale para todas
  await page.getByRole('button', { name: 'Em lote' }).click()
  const lote = page.getByRole('dialog', { name: 'Cadastrar várias peças' })
  await lote.getByLabel('Escolher várias fotos').setInputFiles([file('a.png'), file('b.png'), file('c.png')])
  await expect(lote.getByRole('list', { name: 'Fila de peças' }).getByRole('listitem')).toHaveCount(3)
  await lote.getByLabel('Selecionar a peça 1').check()
  await lote.getByLabel('Selecionar a peça 2').check()
  await lote.getByRole('button', { name: /Juntar selecionadas/ }).click()
  await expect(lote.getByRole('list', { name: 'Fila de peças' }).getByRole('listitem')).toHaveCount(2)
  await expect(lote.getByText('2 fotos')).toBeVisible()
  await lote.getByRole('region', { name: 'Informações em comum' }).getByRole('combobox', { name: 'Categoria' }).selectOption({ label: 'Sapatos' })
  await lote.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await lote.getByLabel('Nome da peça 1').fill('Tênis branco (exemplo)')
  await lote.getByLabel('Nome da peça 2').fill('Sandália (exemplo)')
  await lote.getByRole('button', { name: 'Salvar 2 peças' }).click()
  await expect(lote).toBeHidden()
  await expect(page.getByText('4 de 4 peças')).toBeVisible()

  // filtro por categoria e busca
  await page.getByRole('group', { name: 'Categorias' }).getByRole('button', { name: /Sapatos/ }).click()
  await expect(page.getByText('2 de 4 peças')).toBeVisible()
  await page.getByRole('group', { name: 'Categorias' }).getByRole('button', { name: /Todas/ }).click()
  await page.getByLabel('Buscar no acervo').fill('camisa')
  await expect(page.getByText('1 de 4 peças')).toBeVisible()
  await page.getByLabel('Buscar no acervo').fill('')

  // ficha: estado e duas fotos (o tênis ficou com duas)
  await openSheet(page, 'Tênis branco (exemplo)')
  const ficha = page.getByRole('dialog', { name: 'Tênis branco (exemplo)' })
  await expect(ficha.getByRole('img', { name: 'Foto 2' })).toBeVisible()
  await ficha.getByRole('button', { name: 'Tornar a foto 2 a principal' }).click()
  await ficha.getByRole('group', { name: 'Estado' }).getByRole('button', { name: 'Na lavanderia' }).click()
  await ficha.getByRole('button', { name: 'Close' }).or(ficha.getByRole('button', { name: 'Fechar' })).first().click()

  // combinação: a peça na lavanderia não entra
  await page.getByRole('navigation', { name: 'Partes do Guarda-roupa' }).getByRole('button', { name: 'Looks' }).click()
  await page.getByRole('button', { name: /Camisa azul/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Parte de baixo' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Tênis branco/ })).toHaveCount(0)
  await page.getByRole('button', { name: /Calça preta/ }).click()
  await page.getByRole('button', { name: 'Salvar e ajustar no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Novo look' })
  await editor.getByLabel('Nome do look').fill('Trabalho (exemplo)')
  await editor.getByRole('button', { name: 'Salvar look' }).click()
  await page.getByRole('dialog', { name: 'Trabalho (exemplo)' }).getByRole('button', { name: 'Planejar' }).click()
  const plan = page.getByRole('dialog', { name: 'Planejar look' })
  await plan.getByRole('button', { name: /Trabalho \(exemplo\)/ }).click()
  await plan.getByRole('button', { name: 'Planejar', exact: true }).click()
  await expect(plan).toBeHidden()
  await page.keyboard.press('Escape')

  // calendário: Usei registra cada peça; desfazer tira
  await page.goto(`${BASE}?parte=calendario&aba=dia`)
  await page.getByRole('button', { name: 'Usei' }).click()
  await expect(page.getByText('pelo “Usei”')).toHaveCount(2)
  await page.getByRole('button', { name: 'Desfazer “Usei”' }).click()
  await expect(page.getByText('pelo “Usei”')).toHaveCount(0)
  await page.getByRole('button', { name: 'Usei' }).click()
  await expect(page.getByText('pelo “Usei”')).toHaveCount(2)

  // o quadro do dia no Calendário: o look, “Desfazer”/“Usei” e “Trocar” ali mesmo
  await page.goto('/calendario?visao=dia')
  const quadro = page.getByRole('region', { name: 'Look do dia' })
  await expect(quadro.getByText('Trabalho (exemplo)')).toBeVisible()
  await quadro.getByRole('button', { name: 'Desfazer “Usei”' }).click()
  await quadro.getByRole('button', { name: 'Usei' }).click()
  await expect(quadro.getByRole('button', { name: 'Desfazer “Usei”' })).toBeVisible()
  await quadro.getByRole('button', { name: 'Trocar' }).click()
  await expect(page.getByRole('dialog', { name: 'Trocar o look' }).getByRole('list', { name: 'Seus looks' }).getByRole('button')).toHaveCount(1)
  await page.keyboard.press('Escape')

  // histórico na ficha e estatísticas
  await page.goto(`${BASE}?parte=acervo`)
  await openSheet(page, 'Camisa azul (exemplo)')
  const camisa = page.getByRole('dialog', { name: 'Camisa azul (exemplo)' })
  await camisa.getByRole('tab', { name: /Uso/ }).click()
  await expect(camisa.getByText('pelo calendário · Trabalho (exemplo)')).toBeVisible()
  await page.goto(`${BASE}?parte=estatisticas`)
  await expect(page.getByRole('heading', { name: 'Mais usadas' })).toBeVisible()
  await expect(page.getByText('Você já usou 2 de 4 peças', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})

test('Guarda-roupa: excluir um estado pede para onde vão as peças', async ({ page }) => {
  await page.goto(`${BASE}?parte=acervo`)
  await addQuick(page, 'Saias', 'Saia (exemplo)')
  await openSheet(page, 'Saia (exemplo)')
  await page.getByRole('dialog').getByRole('group', { name: 'Estado' }).getByRole('button', { name: 'Guardada' }).click()
  await page.keyboard.press('Escape')
  await page.goto(`${BASE}?parte=organizar`)
  await page.getByRole('tablist', { name: 'O que organizar' }).getByRole('tab', { name: /Estados/ }).click()
  await page.getByRole('button', { name: 'Excluir Guardada' }).click()
  const dlg = page.getByRole('dialog', { name: 'Excluir “Guardada”?' })
  await expect(dlg.getByText('1 peça usa este estado.')).toBeVisible()
  await dlg.getByLabel('Mudar estas peças para').selectOption({ label: 'Na lavanderia' })
  await dlg.getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByText('Voltar “Guardada”')).toBeVisible()
  await page.goto(BASE)
  await expect(page.getByRole('region', { name: 'Peças por estado' }).getByText('Na lavanderia 1')).toBeVisible()
})
