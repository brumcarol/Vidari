import type { CSSProperties, ReactNode } from 'react'
import type { TokenDef } from '@/design-system/tokens/definitions'

const S = (style: CSSProperties) => style
const box: CSSProperties = { position: 'absolute' }
const brand = 'var(--v-brand)'
const surface = 'var(--v-surface)'
const line = 'var(--v-line)'
const ink = 'var(--v-ink)'
const pillar = 'var(--v-pillar-saude, #3c8a5c)'

const HUB: Record<string, ReactNode> = {
  degrade: <i style={S({ ...box, inset: 8, borderRadius: 10, background: `linear-gradient(135deg, ${brand}, color-mix(in srgb, ${brand} 35%, ${surface}))` })} />,
  bolinha: (
    <>
      <i style={S({ ...box, inset: 8, borderRadius: 10, background: surface, boxShadow: `0 0 0 1px ${line}` })} />
      <i style={S({ ...box, left: 15, top: 15, width: 14, height: 14, borderRadius: 99, background: brand })} />
    </>
  ),
  pastel: (
    <>
      <i style={S({ ...box, inset: 8, borderRadius: 10, background: `color-mix(in srgb, ${brand} 22%, ${surface})` })} />
      <i style={S({ ...box, right: 12, bottom: 10, width: 22, height: 22, borderRadius: 99, background: `color-mix(in srgb, ${brand} 40%, ${surface})` })} />
    </>
  ),
  cheia: <i style={S({ ...box, inset: 8, borderRadius: 10, background: brand })} />,
  faixa: (
    <>
      <i style={S({ ...box, inset: 8, borderRadius: 10, background: surface, boxShadow: `0 0 0 1px ${line}` })} />
      <i style={S({ ...box, left: 8, right: 8, top: 8, height: 12, borderRadius: '10px 10px 0 0', background: brand })} />
    </>
  ),
  pilula: <i style={S({ ...box, left: 10, right: 10, top: 18, bottom: 18, borderRadius: 99, background: `color-mix(in srgb, ${brand} 25%, ${surface})` })} />,
  contorno: <i style={S({ ...box, inset: 8, borderRadius: 10, boxShadow: `inset 0 0 0 2px ${brand}` })} />,
  vidro: <i style={S({ ...box, inset: 8, borderRadius: 10, background: `color-mix(in srgb, ${brand} 12%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${brand} 30%, transparent)`, backdropFilter: 'blur(2px)' })} />,
  numero: (
    <>
      <i style={S({ ...box, inset: 8, borderRadius: 10, background: surface, boxShadow: `0 0 0 1px ${line}` })} />
      <b style={S({ ...box, right: 14, bottom: 6, font: '700 26px/1 var(--font-display)', color: brand })}>3</b>
    </>
  ),
  polaroid: (
    <>
      <i style={S({ ...box, left: '28%', right: '28%', top: 6, bottom: 6, borderRadius: 4, background: '#fff', boxShadow: '0 2px 6px -2px rgb(0 0 0 / .35)' })} />
      <i style={S({ ...box, left: 'calc(28% + 4px)', right: 'calc(28% + 4px)', top: 10, bottom: 16, background: `repeating-linear-gradient(45deg, ${brand} 0 4px, color-mix(in srgb, ${brand} 45%, #fff) 4px 8px)` })} />
    </>
  ),
}

const ITEMS: Record<string, number> = { clarinho: 16, suave: 42, media: 68, forte: 100 }

/** O desenhinho de cada escolha da Aparência (feito com as cores da prévia). */
export function ChoicePic({ def, value }: { def: TokenDef; value: string }): ReactNode {
  switch (def.key) {
    case 'menu.style':
      return value === 'fixo' ? (
        <i style={S({ ...box, left: 0, top: 0, bottom: 0, width: '32%', background: surface, borderRight: `1px solid ${line}` })} />
      ) : (
        <i style={S({ ...box, left: 8, top: 8, bottom: 8, width: '30%', borderRadius: 8, background: surface, boxShadow: '0 4px 10px -4px rgb(40 20 60 / .4)' })} />
      )
    case 'menu.tone': {
      const bg = value === 'lavanda' ? `color-mix(in srgb, ${brand} 13%, ${surface})` : value === 'escuro' ? `color-mix(in srgb, ${brand} 14%, #231d2c)` : value === 'livre' ? 'conic-gradient(from 200deg, #f6d9e4, #e6dcf6, #d8ecf2, #e4f2dc, #f7ecd4, #f6d9e4)' : surface
      const bar = value === 'escuro' ? 'rgb(255 255 255 / .35)' : `color-mix(in srgb, ${ink} 22%, transparent)`
      return (
        <>
          <i style={S({ ...box, left: 8, top: 8, bottom: 8, width: '42%', borderRadius: 8, background: bg, boxShadow: `0 0 0 1px ${line}, 0 4px 10px -6px rgb(40 20 60 / .4)` })} />
          <i style={S({ ...box, left: 13, top: 15, width: 'calc(42% - 10px)', height: 7, borderRadius: 99, background: brand })} />
          {[27, 37, 47].map((t) => (
            <i key={t} style={S({ ...box, left: 15, top: t, width: 'calc(42% - 22px)', height: 4, borderRadius: 99, background: bar })} />
          ))}
        </>
      )
    }
    case 'card.style': {
      const look: CSSProperties =
        value === 'bordered' ? { boxShadow: `0 0 0 1.5px ${line}` } : value === 'elevated' ? { boxShadow: '0 6px 14px -6px rgb(40 20 60 / .45)' } : value === 'flat' ? {} : { boxShadow: `0 0 0 1px color-mix(in srgb, ${line} 60%, transparent), 0 3px 10px -8px rgb(40 20 60 / .4)` }
      return <i style={S({ ...box, inset: '10px 18%', borderRadius: 10, background: surface, ...look })} />
    }
    case 'shape.radius':
      return <i style={S({ ...box, inset: '12px 26%', borderRadius: value, background: surface, boxShadow: `0 0 0 1.5px ${brand}` })} />
    case 'button.style': {
      const look: CSSProperties = value === 'soft' ? { background: `color-mix(in srgb, ${brand} 18%, ${surface})`, color: brand } : value === 'outline' ? { boxShadow: `inset 0 0 0 1.5px ${brand}`, color: brand } : { background: brand, color: 'var(--v-brand-ink, #fff)' }
      return <b style={S({ ...box, inset: '18px 16%', borderRadius: 99, display: 'grid', placeItems: 'center', font: '700 11px/1 var(--font-body)', ...look })}>Salvar</b>
    }
    case 'hub.style':
      return HUB[value] ?? null
    case 'items.style':
      return <i style={S({ ...box, inset: '14px 12%', borderRadius: 8, background: `color-mix(in srgb, ${pillar} ${ITEMS[value] ?? 68}%, #fff)` })} />
    case 'items.text':
      return <b style={S({ ...box, inset: '12px 22%', borderRadius: 8, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${pillar} 75%, #fff)`, color: value === 'preta' ? '#1d1820' : '#fff', font: '700 16px/1 var(--font-body)' })}>Aa</b>
    case 'font.scale':
      return <b style={S({ ...box, inset: 0, display: 'grid', placeItems: 'center', color: ink, font: `600 ${Math.round(18 * Number(value))}px/1 var(--font-display)` })}>Aa</b>
    case 'density': {
      const gap = Math.round(6 * Number(value))
      return (
        <span style={S({ ...box, inset: '0 18%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap })}>
          {[0, 1, 2].map((i) => (
            <i key={i} style={S({ height: 7, borderRadius: 99, background: i ? `color-mix(in srgb, ${ink} 25%, transparent)` : brand })} />
          ))}
        </span>
      )
    }
    case 'dashboard.clock':
      return <b style={S({ ...box, inset: 0, display: 'grid', placeItems: 'center', color: value === 'off' ? `color-mix(in srgb, ${ink} 30%, transparent)` : ink, font: '600 17px/1 var(--font-display)', textDecoration: value === 'off' ? 'line-through' : 'none' })}>9:41</b>
    case 'ornaments': {
      const n = value === 'none' ? 0 : value === 'subtle' ? 1 : 4
      return (
        <span style={S({ ...box, inset: 0, display: 'grid', placeItems: 'center', color: 'var(--v-ornament)', fontSize: 15, letterSpacing: 2 })}>{n ? '✦'.repeat(n) : <i style={S({ width: 30, height: 2, background: line })} />}</span>
      )
    }
    default:
      return null
  }
}
