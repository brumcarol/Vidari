import type { PanelElement } from '@/domain/entities'
import { newId } from '@/lib/id'

/** Os modelos de painel (editáveis depois, como qualquer painel). */
export const TEMPLATES = [
  { key: 'identidade', label: 'Identidade visual', text: 'Título, imagens, paleta e três palavras.' },
  { key: 'estilo', label: 'Estilo pessoal', text: 'Peças, formas e texturas em grade.' },
  { key: 'paleta', label: 'Paleta', text: 'Cores grandes com nome e código.' },
  { key: 'referencias', label: 'Referências', text: 'Uma grade de imagens com título.' },
  { key: 'atmosfera', label: 'Atmosfera', text: 'Uma imagem grande, formas e sensações.' },
  { key: 'livre', label: 'Livre', text: 'Em branco, do seu jeito.' },
] as const
export type TemplateKey = (typeof TEMPLATES)[number]['key']

export const SIZES = [
  { key: 'paisagem', label: 'Paisagem', w: 1200, h: 900 },
  { key: 'retrato', label: 'Retrato', w: 900, h: 1200 },
  { key: 'quadrado', label: 'Quadrado', w: 1080, h: 1080 },
  { key: 'story', label: 'Celular (vertical)', w: 1080, h: 1920 },
] as const

const id = () => newId().slice(0, 12)
const img = (x: number, y: number, w: number, h: number, refId: string | null = null, radius = 12): PanelElement => ({ id: id(), type: 'image', x, y, w, h, refId, radius })
const txt = (x: number, y: number, w: number, h: number, text: string, size: number, font = 'serif', extra: Partial<PanelElement> = {}): PanelElement => ({ id: id(), type: 'text', x, y, w, h, text, size, font, color: '#2a2238', ...extra })
const col = (x: number, y: number, w: number, h: number, color: string, label?: string): PanelElement => ({ id: id(), type: 'color', x, y, w, h, color, radius: 10, ...(label !== undefined ? { label } : {}) })

/** Elementos iniciais de um modelo, com as cores e imagens dela quando houver (nada inventado). */
export function templateElements(t: TemplateKey, W: number, H: number, opts: { colors: string[]; refIds: string[]; words: string }): PanelElement[] {
  const colors = opts.colors.length ? opts.colors : ['#efe3d0', '#d9c2a5', '#b5838d', '#6a4c93', '#2a2238']
  const r = (i: number) => opts.refIds[i] ?? null
  const m = Math.round(W * 0.05)
  switch (t) {
    case 'identidade': {
      const iw = (W - m * 4) / 3
      return [
        txt(m, m, W - 2 * m, 80, 'Minha identidade visual', 64),
        img(m, m + 110, iw, H * 0.45, r(0)),
        img(m * 2 + iw, m + 110, iw, H * 0.45, r(1)),
        img(m * 3 + iw * 2, m + 110, iw, H * 0.45, r(2)),
        ...colors.slice(0, 5).map((c, i) => col(m + i * ((W - 2 * m) / 5), H * 0.45 + m + 140, (W - 2 * m) / 5 - 12, 90, c)),
        txt(m, H - m - 60, W - 2 * m, 60, opts.words || 'três palavras · que me descrevem · hoje', 34, 'sans', { align: 'center', color: '#5d5470' }),
      ]
    }
    case 'estilo': {
      const cw = (W - m * 3) / 2
      const ch = (H - m * 3 - 90) / 2
      return [
        txt(m, m, W - 2 * m, 70, 'Meu estilo pessoal', 56),
        img(m, m + 90, cw, ch, r(0)),
        img(m * 2 + cw, m + 90, cw, ch, r(1)),
        img(m, m * 2 + 90 + ch, cw, ch, r(2)),
        { id: id(), type: 'texture', x: m * 2 + cw, y: m * 2 + 90 + ch, w: cw, h: ch, texture: 'linho', radius: 12 },
        txt(m * 2 + cw + 24, m * 2 + 110 + ch, cw - 48, 60, 'peças · formas · texturas', 30, 'sans'),
      ]
    }
    case 'paleta': {
      const n = Math.min(6, colors.length)
      const w = (W - m * 2) / n
      return [txt(m, m, W - 2 * m, 70, 'Minha paleta', 56), ...colors.slice(0, n).map((c, i) => col(m + i * w, m + 110, w - 14, H - m * 2 - 110, c))]
    }
    case 'referencias': {
      const cw = (W - m * 4) / 3
      const ch = (H - m * 3 - 90) / 2
      return [txt(m, m, W - 2 * m, 70, 'Referências', 56), ...[0, 1, 2, 3, 4, 5].map((i) => img(m + (i % 3) * (cw + m), m + 90 + Math.floor(i / 3) * (ch + m), cw, ch, r(i)))]
    }
    case 'atmosfera':
      return [
        img(0, 0, W * 0.62, H, r(0), 0),
        { id: id(), type: 'shape', x: W * 0.66, y: m, w: W * 0.28, h: W * 0.28, shape: 'arch', color: colors[2] ?? '#b5838d' },
        { id: id(), type: 'shape', x: W * 0.7, y: m + W * 0.2, w: W * 0.12, h: W * 0.12, shape: 'circle', color: colors[3] ?? '#6a4c93', opacity: 0.85 },
        txt(W * 0.65, H * 0.55, W * 0.32, 200, 'escreva aqui\nas sensações\ndeste painel', 40, 'script'),
        ...colors.slice(0, 4).map((c, i) => col(W * 0.65 + i * (W * 0.08), H - m - 70, W * 0.07, 70, c, '')),
      ]
    default:
      return []
  }
}
