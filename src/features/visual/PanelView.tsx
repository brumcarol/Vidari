import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { PanelElement, VisualLook, VisualPanel, VisualRef } from '@/domain/entities'
import { inkOn } from '@/domain/visual'
import { Photo } from '../explore/PhotoField'
import { TextureFill } from './Art'
import { LookFigure } from './look'
import type { TextureKey } from './content/art'

export const PANEL_FONTS: { value: string; label: string; css: string }[] = [
  { value: 'serif', label: 'Clássica (serifa)', css: "'Cormorant Garamond', Georgia, serif" },
  { value: 'sans', label: 'Moderna', css: "'Josefin Sans', 'Montserrat', system-ui, sans-serif" },
  { value: 'script', label: 'Manuscrita', css: "'Great Vibes', 'Tangerine', cursive" },
  { value: 'body', label: 'Simples', css: 'system-ui, sans-serif' },
]
export const fontCss = (f?: string) => PANEL_FONTS.find((x) => x.value === f)?.css ?? PANEL_FONTS[0]!.css

/** Mede a largura do espaço e devolve a escala para caber o painel. */
export function useFit(width: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(el.clientWidth / width || 0.3))
    ro.observe(el)
    setScale(el.clientWidth / width || 0.3)
    return () => ro.disconnect()
  }, [width])
  return { ref, scale }
}

/** Um elemento desenhado (o mesmo no editor e nas miniaturas). */
export function ElementBody({ el, refs, looks }: { el: PanelElement; refs: Map<string, VisualRef>; looks: Map<string, VisualLook> }): ReactNode {
  switch (el.type) {
    case 'image':
      return <CroppedImage el={el} refs={refs} />
    case 'text':
      return (
        <div className="vp-text" style={{ fontFamily: fontCss(el.font), fontSize: el.size ?? 40, fontWeight: el.bold ? 700 : 400, fontStyle: el.italic ? 'italic' : 'normal', textAlign: el.align ?? 'left', color: el.color ?? '#2a2238' }}>
          {el.text}
        </div>
      )
    case 'color':
      return (
        <div className="vp-color" style={{ background: el.color ?? '#cccccc', color: inkOn(el.color ?? '#cccccc'), borderRadius: el.radius ?? 0 }}>
          {el.label !== '' && <span>{el.label ?? (el.color ?? '').toUpperCase()}</span>}
        </div>
      )
    case 'shape':
      return <ShapeBody el={el} />
    case 'texture':
      return (
        <svg width="100%" height="100%" viewBox={`0 0 ${el.w} ${el.h}`} preserveAspectRatio="none" style={{ borderRadius: el.radius ?? 0, display: 'block' }}>
          <TextureFill t={(el.texture ?? 'linho') as TextureKey} uid={el.id} w={el.w} h={el.h} />
        </svg>
      )
    case 'look': {
      const l = el.lookId ? looks.get(el.lookId) : undefined
      return l ? <LookFigure parts={l.parts} label={l.name} className="vp-look" /> : <span className="vp-img-empty">Combinação excluída</span>
    }
  }
}

function ShapeBody({ el }: { el: PanelElement }) {
  const c = el.color ?? '#b5838d'
  const s = el.shape ?? 'rect'
  const style: CSSProperties = { width: '100%', height: '100%', background: c }
  if (s === 'circle') style.borderRadius = '50%'
  if (s === 'pill') style.borderRadius = 9999
  if (s === 'arch') style.borderRadius = `${el.w / 2}px ${el.w / 2}px 0 0`
  if (s === 'rect') style.borderRadius = el.radius ?? 0
  if (s === 'line') return <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center' }}><div style={{ width: '100%', height: Math.max(2, Math.min(el.h, 8)), background: c }} /></div>
  return <div style={style} />
}

/** Estilo de posição de um elemento (tamanho lógico do painel). */
export const elStyle = (el: PanelElement): CSSProperties => ({ position: 'absolute', left: el.x, top: el.y, width: el.w, height: el.h, transform: el.rot ? `rotate(${el.rot}deg)` : undefined, opacity: el.opacity ?? 1 })

/** O painel só para ver (miniatura, capa, página inicial). */
export function PanelView({ panel, refs, looks, className, label }: { panel: Pick<VisualPanel, 'width' | 'height' | 'background' | 'elements' | 'name'>; refs: Map<string, VisualRef>; looks: Map<string, VisualLook>; className?: string; label?: string }) {
  const { ref, scale } = useFit(panel.width)
  return (
    <div ref={ref} className={className ?? 'vp-thumb'} style={{ aspectRatio: `${panel.width} / ${panel.height}` }} role="img" aria-label={label ?? `Painel ${panel.name}`}>
      <div className="vp-stage" style={{ width: panel.width, height: panel.height, background: panel.background ?? '#ffffff', transform: `scale(${scale})` }}>
        {panel.elements.map((el) => (
          <div key={el.id} style={elStyle(el)}>
            <ElementBody el={el} refs={refs} looks={looks} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Imagem do Arquivo com o corte (zoom e posição) — por variáveis de CSS no quadro. */
export function CroppedImage({ el, refs }: { el: PanelElement; refs: Map<string, VisualRef> }) {
  const r = el.refId ? refs.get(el.refId) : undefined
  const cx = `${(el.cx ?? 0.5) * 100}%`
  const cy = `${(el.cy ?? 0.5) * 100}%`
  return (
    <div className="vp-img" style={{ borderRadius: el.radius ?? 0, '--cx': cx, '--cy': cy, '--z': el.zoom ?? 1 } as CSSProperties}>
      <Photo src={r?.image} alt={r?.title ?? ''} className="vp-img-el" fallback={<span className="vp-img-empty">{r ? 'Imagem indisponível' : 'Escolher imagem'}</span>} />
    </div>
  )
}
