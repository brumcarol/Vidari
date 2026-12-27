import { deflateSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

/** Integrações (16/12), no modo local: Escrever no Diário, Virar poema, Lançar como gasto, looks no Calendário e Escolher o look. */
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

test('Diário integrado: escrever pela Identidade Visual, ver na Evolução e virar poema', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/pilares/beleza/identidade-visual')
  await expect(page.getByRole('list', { name: 'Criar', exact: true }).getByRole('listitem')).toHaveCount(3)
  const criar = page.getByRole('list', { name: 'Guardar e registrar' })
  await expect(criar.getByRole('listitem')).toHaveCount(3)
  await criar.getByRole('button', { name: /Escrever no Diário/ }).click()
  const d = page.getByRole('dialog', { name: 'Escrever no Diário' })
  await d.getByLabel('Título').fill('Meu cabelo curto (exemplo)')
  await d.getByRole('textbox', { name: /sua imagem/ }).fill('Gostei de como fiquei\ncom o cabelo curto')
  await d.getByRole('button', { name: 'Guardar no Diário' }).click()
  await expect(d).toBeHidden()

  await page.goto('/pilares/beleza/identidade-visual?parte=evolucao')
  const doDiario = page.getByRole('region', { name: 'Do Diário' })
  await expect(doDiario.getByText('Meu cabelo curto (exemplo)')).toBeVisible()
  await doDiario.getByText('Meu cabelo curto (exemplo)').click()

  const leitor = page.getByRole('dialog', { name: 'Meu cabelo curto (exemplo)' })
  await expect(leitor.getByText('Ligado a', { exact: true })).toBeVisible()
  await leitor.getByRole('button', { name: 'Virar poema' }).click()
  await expect(page).toHaveURL(/\/palavras\/poemas\/poema\//)
  await expect(page.getByRole('textbox', { name: 'Poema' })).toHaveValue(/com o cabelo curto/)
  expect(errors).toEqual([])
})

test('Guarda-roupa: lançar a peça como gasto, looks no Calendário e escolher o look', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}?parte=acervo`)
  await addQuick(page, 'Camisas', 'Camisa listrada (exemplo)')
  // 22/12: tocar abre a paginazinha; o Editar abre a ficha
  await page.getByRole('button', { name: 'Abrir Camisa listrada (exemplo)' }).click()
  await page.getByRole('dialog', { name: 'Paginazinha' }).locator('[data-edit]').click()
  const ficha = page.getByRole('dialog', { name: 'Camisa listrada (exemplo)' })
  await ficha.getByRole('tab', { name: 'Compra e cuidado' }).click()
  await expect(ficha.getByRole('button', { name: 'Lançar como gasto' })).toHaveCount(0)
  await ficha.getByLabel('Valor (R$)').fill('89.9')
  await ficha.getByRole('button', { name: 'Lançar como gasto' }).click()
  const gasto = page.getByRole('dialog', { name: 'Lançar como gasto' })
  await expect(gasto.getByLabel('Descrição')).toHaveValue('Camisa listrada (exemplo)')
  await expect(gasto.getByLabel('Valor')).toHaveValue('89,90')
  await gasto.getByRole('button', { name: 'Registrar gasto' }).click()
  await expect(gasto).toBeHidden()
  await expect(ficha.getByText(/Gasto · R\$\s?89,90/)).toBeVisible()
  await page.keyboard.press('Escape')

  // a caixinha dos looks no Calendário principal
  await page.goto(`${BASE}?parte=calendario`)
  const caixa = page.getByRole('checkbox', { name: 'Mostrar os looks no Calendário principal e na Agenda de hoje' })
  await expect(caixa).toHaveAttribute('aria-checked', 'true')
  await page.goto('/calendario?visao=dia')
  const quadro = page.getByRole('region', { name: 'Look do dia' })
  await expect(quadro.getByText('Nenhum look planejado para este dia.')).toBeVisible()
  await expect(quadro.getByRole('button', { name: 'Escolher um look' })).toBeVisible()
  await quadro.getByRole('button', { name: 'Opções do look do dia' }).click()
  await quadro.getByRole('checkbox', { name: 'Mostrar looks no Calendário' }).click()
  await expect(quadro).toBeHidden()
  await page.goto(`${BASE}?parte=calendario`)
  await expect(caixa).toHaveAttribute('aria-checked', 'false')
  await caixa.click()
  await expect(caixa).toHaveAttribute('aria-checked', 'true')

  // vindo do Explorar: o Planejar look abre com o dia e para quê
  await page.goto(`${BASE}?parte=calendario&aba=dia&dia=2026-12-20&planejar=Cafeteria%20(exemplo)`)
  const plano = page.getByRole('dialog', { name: 'Planejar look' })
  await expect(plano.getByLabel('Dia')).toHaveValue('2026-12-20')
  await expect(plano.getByLabel('Para quê (opcional)')).toHaveValue('Cafeteria (exemplo)')
  await expect(page).not.toHaveURL(/planejar=/)
  expect(errors).toEqual([])
})

test('Mais integrações: desejo comprado vira gasto, poema sobre uma peça, teia das ligações e a emoção no Calendário', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // M1: desejo com preço, "Comprei" → oferece lançar o gasto
  await page.goto('/wishlist')
  await page.getByRole('button', { name: 'Novo desejo' }).first().click()
  let d = page.getByRole('dialog')
  await d.getByLabel('O que você quer').fill('Luminária (exemplo)')
  await d.getByLabel('Valor (R$)').fill('120')
  await d.getByRole('button', { name: 'Criar desejo' }).click()
  await expect(d).toBeHidden()
  await page.getByRole('button', { name: 'Comprei Luminária (exemplo)' }).first().click()
  d = page.getByRole('dialog', { name: 'Comprei: Luminária (exemplo)' })
  await expect(d.getByLabel('Quanto pagou (R$)')).toHaveValue('120')
  await d.getByRole('radio', { name: 'Está a caminho' }).click()
  await d.getByLabel('Chega até').fill('2030-01-10')
  await d.getByRole('button', { name: 'Marcar comprado' }).click()
  await expect(page.getByText('Luminária (exemplo): a caminho, anotado em Despesas variáveis.')).toBeVisible()
  // esperando chegar → chegou → avaliar
  const way = page.getByRole('region', { name: 'Esperando chegar' })
  await expect(way).toContainText('chega até 10/01')
  await way.getByRole('button', { name: 'Luminária (exemplo) chegou' }).click()
  await expect(way).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Partes da Wishlist' }).getByRole('button', { name: /Avaliações/ }).click()
  await page.getByRole('button', { name: /Para escrever/i }).first().click()
  await expect(page.getByText('Luminária (exemplo)').first()).toBeVisible()

  // M6: poema sobre uma peça; M12: a teia com a peça e um registro do Diário
  await page.goto(`${BASE}?parte=acervo`)
  await addQuick(page, 'Camisas', 'Blusa de seda (exemplo)')
  await page.getByRole('button', { name: 'Abrir Blusa de seda (exemplo)' }).click()
  await page.getByRole('dialog', { name: 'Paginazinha' }).locator('[data-edit]').click()
  await page.getByRole('dialog', { name: 'Blusa de seda (exemplo)' }).getByRole('button', { name: 'Escrever um poema sobre isto' }).click()
  await expect(page).toHaveURL(/\/palavras\/poemas\/poema\//)
  await page.goto(page.url().replace(/\?.*$/, ''))
  const lig = page.getByRole('region', { name: 'Ligações' })
  await expect(lig.getByText('Blusa de seda (exemplo)')).toBeVisible()
  await lig.getByRole('button', { name: 'Escrever no Diário' }).click()
  d = page.getByRole('dialog', { name: 'Escrever no Diário' })
  await d.getByRole('textbox').nth(1).fill('Escrevi sobre a blusa (exemplo)')
  await d.getByRole('button', { name: 'Guardar no Diário' }).click()
  await expect(d).toBeHidden()
  await lig.getByRole('button', { name: 'Teia' }).click()
  const teia = page.getByRole('group', { name: 'Mapa das ligações' })
  await expect(teia.getByRole('button')).toHaveCount(2)
  await teia.getByRole('button', { name: /Blusa de seda/ }).click()
  await expect(page.getByRole('dialog', { name: 'Paginazinha' }).getByRole('heading', { name: 'Blusa de seda (exemplo)' })).toBeVisible()

  // M3: a emoção do dia no Calendário, com a caixinha para desligar
  await page.goto('/calendario?visao=dia')
  const emo = page.getByRole('region', { name: 'Como você estava' })
  // tocar numa emoção abre a janelinha já preenchida; salvar guarda no Diário emocional
  await emo.getByRole('group', { name: 'Registrar uma emoção' }).getByRole('button', { name: 'Calma' }).click()
  const dlg = page.getByRole('dialog', { name: 'Registrar como estou' })
  await expect(dlg.getByLabel('Emoção')).toHaveValue('Calma')
  await dlg.getByRole('radio', { name: '4', exact: true }).click()
  await dlg.getByRole('button', { name: 'Salvar' }).click()
  await expect(emo.getByText('intensidade 4')).toBeVisible()
  await emo.getByRole('button', { name: 'Opções de como você está' }).click()
  await emo.getByRole('checkbox', { name: 'Mostrar a emoção do dia no Calendário' }).click()
  await expect(emo).toBeHidden()
  await page.goto('/palavras/diario/emocional')
  const caixa = page.getByRole('checkbox', { name: 'Mostrar a emoção do dia no Calendário principal' })
  await expect(caixa).toHaveAttribute('aria-checked', 'false')
  await caixa.click()
  await expect(caixa).toHaveAttribute('aria-checked', 'true')
  expect(errors).toEqual([])
})
