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
