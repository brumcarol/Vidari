import { useEffect, type CSSProperties, type ReactNode } from 'react'
import type { PoemCover, PoemStyle } from '@/domain/entities'
import { FONT_OPTIONS } from '@/design-system/tokens/fonts'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'

/**
 * Aparência do Caderno de Poemas: fontes, papéis, larguras e a capa.
 * As fontes são as que já vêm com o app (carregadas só quando usadas).
 */
export type PoemFont = { id: string; label: string; stack: string; pdf: string }
const FROM_APP = (id: string, label: string, pdf: string): PoemFont => {
  const f = FONT_OPTIONS.find((x) => x.id === id)
  return { id, label, stack: f?.stack ?? 'Georgia, serif', pdf }
}
/** `pdf` = qual arquivo de fonte vai para o PDF (ver pdf.ts). */
export const POEM_FONTS: PoemFont[] = [
  FROM_APP('eb-garamond', 'Garamond', 'cormorant'),
  FROM_APP('cormorant', 'Cormorant', 'cormorant'),
  FROM_APP('spectral', 'Spectral', 'spectral'),
  FROM_APP('libre-baskerville', 'Baskerville', 'baskerville'),
  FROM_APP('cardo', 'Cardo', 'cardo'),
  FROM_APP('old-standard-tt', 'Antiga', 'oldstandard'),
  FROM_APP('im-fell-english', 'Tipografia antiga', 'imfell'),
  FROM_APP('alice', 'Alice', 'alice'),
  { id: 'maquina', label: 'Máquina de escrever', stack: '"Courier New", Courier, monospace', pdf: 'courier' },
  FROM_APP('manrope', 'Sem serifa', 'lato'),
]
/** Fontes de título da capa (as do poema e as de caligrafia). */
export const COVER_FONTS: PoemFont[] = [...POEM_FONTS.filter((f) => f.id !== 'manrope'), FROM_APP('great-vibes', 'Caligrafia', 'greatvibes'), FROM_APP('tangerine', 'Caligrafia fina', 'tangerine'), FROM_APP('cinzel', 'Romana', 'cinzel'), FROM_APP('playfair', 'Playfair', 'cormorant')]
export const fontById = (id: string | undefined, list = POEM_FONTS) => list.find((f) => f.id === id) ?? list[0]!

/** Carrega a fonte do app quando a folha ou a capa usa (as fontes ficam junto com o app). */
export function useFont(...ids: (string | undefined)[]) {
  const key = ids.filter(Boolean).join('|')
  useEffect(() => {
    for (const id of key.split('|')) {
      const f = FONT_OPTIONS.find((x) => x.id === id)
      if (f) void f.load().catch(() => undefined)
    }
  }, [key])
}

export type Paper = { id: string; label: string; bg: string; ink: string; lines?: boolean; dark?: boolean }
export const PAPERS: Paper[] = [
  { id: 'papel', label: 'Papel', bg: '#fffdf8', ink: '#33291f' },
  { id: 'envelhecido', label: 'Envelhecido', bg: '#f3ead7', ink: '#3a2e20' },
  { id: 'pautado', label: 'Pautado', bg: '#fdfdfb', ink: '#2b2f3a', lines: true },
  { id: 'lavanda', label: 'Lavanda', bg: '#f1ecf8', ink: '#2b2140' },
  { id: 'salvia', label: 'Sálvia', bg: '#eef2ea', ink: '#26332a' },
  { id: 'rosa', label: 'Rosa antigo', bg: '#f8ecec', ink: '#3d2328' },
  { id: 'branco', label: 'Branco', bg: '#ffffff', ink: '#1f1b2b' },
  { id: 'noite', label: 'Noite', bg: '#1f1b2b', ink: '#efe8dc', dark: true },
]
export const paperById = (id: string | undefined) => PAPERS.find((p) => p.id === id) ?? PAPERS[0]!
export const INKS = ['#33291f', '#1f1b2b', '#2b3a55', '#5a2a35', '#3c4f45', '#5b3f8c', '#7a5b33', '#efe8dc']
export const WIDTHS = { estreita: '26rem', media: '34rem', larga: '46rem' } as const
export const STANZA_GAPS = { pequeno: 0.6, medio: 1, grande: 1.6 } as const

/** O estilo completo (o do poema por cima do padrão dela, por cima do padrão do app). */
export const APP_STYLE: Required<PoemStyle> = { font: 'eb-garamond', size: 20, color: '', paper: 'papel', width: 'media', align: 'left', lineHeight: 1.7, stanzaGap: 'medio' }
export const fullStyle = (s: PoemStyle | undefined, defaults?: PoemStyle): Required<PoemStyle> => ({ ...APP_STYLE, ...clean(defaults), ...clean(s) })
const clean = (s: PoemStyle | undefined) => Object.fromEntries(Object.entries(s ?? {}).filter(([, v]) => v !== undefined && v !== '')) as PoemStyle

/** Variáveis CSS da folha (a folha e a leitura usam as mesmas). */
export function sheetVars(s: Required<PoemStyle>): CSSProperties {
  const paper = paperById(s.paper)
  return {
    '--pm-font': fontById(s.font).stack,
    '--pm-size': `${s.size}px`,
    '--pm-ink': s.color || paper.ink,
    '--pm-paper': paper.bg,
    '--pm-width': WIDTHS[s.width],
    '--pm-align': s.align,
    '--pm-lh': String(s.lineHeight),
    '--pm-gap': `${STANZA_GAPS[s.stanzaGap]}em`,
  } as CSSProperties
}

/**
 * O texto do poema, exatamente como foi escrito: cada linha do jeito que está (com os espaços do começo),
 * e as linhas em branco viram o espaço entre estrofes. Tocar num verso marca como favorito (quando `onLine`).
 */
export function PoemText({ body, favLines = [], onLine, className, emptyText = 'Página em branco.' }: { body: string; favLines?: string[]; onLine?: (line: string) => void; className?: string; emptyText?: string }) {
  const lines = body.replace(/\r\n?/g, '\n').split('\n')
  if (!body.trim()) return <p className={cn('pm-text pm-empty', className)}>{emptyText}</p>
  return (
    <div className={cn('pm-text', className)}>
      {lines.map((l, i) => {
        if (!l.trim()) return <span key={i} className="pm-blank" aria-hidden="true" />
        const fav = favLines.includes(l)
        return onLine ? (
          <button key={i} type="button" className={cn('pm-line is-btn', fav && 'is-fav')} aria-pressed={fav} title={fav ? 'Tirar dos versos favoritos' : 'Marcar como verso favorito'} onClick={() => onLine(l)}>
            {l}
          </button>
        ) : (
          <span key={i} className={cn('pm-line', fav && 'is-fav')}>
            {l}
          </span>
        )
      })}
    </div>
  )
}

export const COVER_COLORS = ['#3c4f45', '#2b3a55', '#5a2a35', '#5b3f8c', '#7a5b33', '#1f1b2b', '#cdb9d9', '#e9dcc4', '#b8cbd0', '#f2d7c9']
/** Cor clara pede letra escura (e vice-versa). */
export function inkFor(bg: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(bg)
  if (!m) return '#ffffff'
  const n = parseInt(m[1]!, 16)
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return l > 0.6 ? '#2b2140' : '#f7f1e6'
}

/** A capa desenhada (poema ou coleção). `fallbackTitle` aparece quando a capa não tem título próprio. */
export function CoverArt({ cover, fallbackTitle, className, size = 'md', children }: { cover: PoemCover; fallbackTitle?: string; className?: string; size?: 'sm' | 'md' | 'lg'; children?: ReactNode }) {
  const tf = fontById(cover.titleFont, COVER_FONTS)
  const sf = fontById(cover.textFont, COVER_FONTS)
  useFont(cover.titleFont, cover.textFont)
  const bg = cover.bg || '#3c4f45'
  const ink = cover.ink || inkFor(bg)
  const title = cover.title ?? fallbackTitle ?? ''
  return (
    <div
      className={cn('pm-cover', `is-${size}`, `place-${cover.place ?? 'baixo'}`, `align-${cover.align ?? 'left'}`, className)}
      style={{ '--cv-bg': bg, '--cv-ink': ink, '--cv-title': tf.stack, '--cv-text': sf.stack, '--cv-shade': String(cover.kind === 'foto' ? (cover.shade ?? 0.35) : 0) } as CSSProperties}
    >
      {cover.kind === 'foto' && cover.image ? <Photo src={cover.image} alt="" className="pm-cover-img" /> : null}
      {cover.kind === 'foto' && <span className="pm-cover-shade" aria-hidden="true" />}
      <Ornament kind={cover.ornament ?? 'nenhum'} />
      <span className="pm-cover-words">
        {title && <span className="pm-cover-title">{title}</span>}
        {cover.subtitle && <span className="pm-cover-sub">{cover.subtitle}</span>}
      </span>
      {children}
    </div>
  )
}

function Ornament({ kind }: { kind: NonNullable<PoemCover['ornament']> }) {
  if (kind === 'nenhum') return null
  if (kind === 'moldura') return <span className="pm-orn-frame" aria-hidden="true" />
  if (kind === 'filete')
    return (
      <span className="pm-orn-rule" aria-hidden="true">
        <i />
        <b>✦</b>
        <i />
      </span>
    )
  if (kind === 'estrelas')
    return (
      <svg className="pm-orn-stars" viewBox="0 0 100 60" aria-hidden="true">
        {[
          [12, 10, 1.6],
          [30, 22, 1],
          [52, 8, 1.3],
          [70, 18, 0.9],
          [86, 6, 1.5],
          [92, 30, 0.8],
          [20, 36, 0.8],
        ].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="currentColor" />
        ))}
      </svg>
    )
  return (
    <svg className="pm-orn-branch" viewBox="0 0 90 120" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M45 118C45 80 40 50 20 18" />
      <path d="M38 70c-14-4-22-14-24-26 12 2 22 10 24 26z" />
      <path d="M42 48c10-8 22-10 32-6-6 10-18 14-32 6z" />
      <path d="M30 34c-10-6-14-16-12-24 10 4 14 14 12 24z" />
      <path d="M44 92c12-6 24-6 32 0-8 8-20 8-32 0z" />
    </svg>
  )
}

/** Miniatura do poema sem capa: o começo do texto num papel. */
export function PoemThumb({ body, style, className }: { body: string; style?: PoemStyle; className?: string }) {
  const s = fullStyle(style)
  const paper = paperById(s.paper)
  useFont(s.font)
  const lines = body.replace(/\r\n?/g, '\n').split('\n').slice(0, 9).join('\n')
  return (
    <div className={cn('pm-thumb', className)} style={{ background: paper.bg, color: s.color || paper.ink, fontFamily: fontById(s.font).stack }} aria-hidden="true">
      {lines.trim() ? lines : '…'}
    </div>
  )
}
