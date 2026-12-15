import type { NewRecord } from '@/data/collections'
import type { VisualColor, VisualPalette } from '@/domain/entities'
import { colorName, inkOn } from '@/domain/visual'
import { newId } from '@/lib/id'

export const colorItem = (hex: string, role: VisualColor['role'] = 'apoio', name?: string): VisualColor => ({ id: newId().slice(0, 12), hex, name: name ?? colorName(hex), role, note: null })

/** Paleta nova (vazia, com 3 cores de partida que ela troca). */
export const newPalette = (n: number, colors: string[] = ['#efe3d0', '#b5838d', '#6a4c93']): NewRecord<'visual_palettes'> => ({
  name: `Paleta ${n + 1}`,
  colors: colors.map((c, i) => colorItem(c, i === 0 ? 'principal' : i === colors.length - 1 ? 'destaque' : 'complementar')),
  notes: null,
  tags: [],
  favorite: false,
  archived: false,
  position: Date.now(),
})

/** Baixa a paleta como imagem PNG (feita no próprio aparelho). */
export async function exportPalettePng(p: Pick<VisualPalette, 'name' | 'colors'>) {
  const w = 1600
  const h = 1000
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  await document.fonts?.ready
  ctx.fillStyle = '#2a2238'
  ctx.font = "600 64px 'Cormorant Garamond', Georgia, serif"
  ctx.fillText(p.name, 80, 130)
  const n = Math.max(1, p.colors.length)
  const cw = (w - 160) / n
  p.colors.forEach((c, i) => {
    const x = 80 + i * cw
    ctx.fillStyle = c.hex
    ctx.fillRect(x, 190, cw - 12, 600)
    ctx.fillStyle = inkOn(c.hex)
    ctx.font = "600 30px system-ui, sans-serif"
    ctx.fillText(c.hex.toUpperCase(), x + 24, 750)
    ctx.fillStyle = '#2a2238'
    ctx.font = "500 30px system-ui, sans-serif"
    ctx.fillText((c.name ?? '').slice(0, 22), x, 850)
    ctx.fillStyle = '#7a7088'
    ctx.font = "400 24px system-ui, sans-serif"
    ctx.fillText(c.role === 'principal' ? 'principal' : c.role === 'destaque' ? 'destaque' : c.role === 'complementar' ? 'complementar' : 'apoio', x, 892)
  })
  await downloadCanvas(cv, `${slug(p.name)}.png`)
}

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'arquivo'

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export const downloadCanvas = (cv: HTMLCanvasElement, name: string) =>
  new Promise<void>((ok, fail) => cv.toBlob((b) => (b ? (downloadBlob(b, name), ok()) : fail(new Error('png'))), 'image/png'))
