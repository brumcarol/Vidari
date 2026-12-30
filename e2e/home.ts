import type { Page } from '@playwright/test'

/** Liga estes blocos na página inicial (a preferência `dashboard`), sem passar pelo Personalizar. Chamar com a página já aberta; ela recarrega. */
export async function homeWith(page: Page, blocks: [id: string, w: number, h: number][]) {
  await page.evaluate((list) => {
    const key = 'vidari:dev:preferences'
    const all = (JSON.parse(localStorage.getItem(key) ?? '[]') as { key: string }[]).filter((p) => p.key !== 'dashboard')
    const now = new Date().toISOString()
    const data = { home27: true, active: 'principal', auto: false, arrangements: [{ id: 'principal', name: 'Principal', blocks: list.map(([id, w, h]) => ({ id, w, h })) }] }
    localStorage.setItem(key, JSON.stringify([...all, { id: crypto.randomUUID(), key: 'dashboard', data, createdAt: now, updatedAt: now }]))
  }, blocks)
  await page.reload()
}
/** Os blocos de antes que ainda dá para ligar. */
export const OLD_BLOCKS: [string, number, number][] = [
  ['rotina', 1.5, 2],
  ['habitos', 1.5, 1],
  ['pendencias', 1.5, 2],
  ['casa', 1, 2],
  ['minicalendario', 1, 2],
]
/** Abre um botão do canto. No celular eles ficam dentro do + (31/12). */
export async function dock(page: Page, which: 'Vela' | 'Escrever' | 'Música' | 'Gasto' | 'Caixa') {
  const one = page.getByRole('button', { name: 'Adicionar', exact: true })
  if ((page.viewportSize()?.width ?? 1440) < 768) {
    await one.click()
    if (which !== 'Escrever') await page.getByRole('group', { name: 'Outros botões' }).getByRole('button', { name: which === 'Música' ? /^(Música|Tocando)$/ : which }).click()
    return
  }
  if (which === 'Vela') return page.locator('.floating-candle .candle, .candle').first().click()
  const name = { Escrever: 'Escreva do seu jeito', Música: /^Música e sons de ambiente/, Gasto: 'Gasto rápido', Caixa: 'Captura rápida' }[which]
  await page.getByRole('button', { name }).click()
}
