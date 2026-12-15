import { useId } from 'react'
import type { LookPart } from '@/domain/entities'
import { TEXTURES, TEXTURE_LABELS, type TextureKey } from './content/art'
import { TextureFill } from './Art'

/** As partes de uma combinação do Laboratório. */
export const LOOK_SLOTS = [
  { key: 'cabelo', label: 'Cabelo', def: '#5b3a29' },
  { key: 'maquiagem', label: 'Maquiagem (boca)', def: '#c98a88' },
  { key: 'acessorios', label: 'Acessórios', def: '#d4af37' },
  { key: 'cima', label: 'Parte de cima', def: '#efe3d0' },
  { key: 'casaco', label: 'Casaco', def: '' },
  { key: 'baixo', label: 'Parte de baixo', def: '#1f3a5f' },
  { key: 'sapato', label: 'Sapato', def: '#5b3a29' },
  { key: 'bolsa', label: 'Bolsa', def: '#8b5a3c' },
] as const
export type LookSlot = (typeof LOOK_SLOTS)[number]['key']
/** A estampa ou textura vai na parte de cima (ou no vestido); o formato de baixo muda o desenho. */
export const BOTTOM_SHAPES = [
  { value: 'calca', label: 'Calça' },
  { value: 'saia', label: 'Saia' },
  { value: 'saia-longa', label: 'Saia longa' },
  { value: 'vestido', label: 'Vestido (junto com a parte de cima)' },
] as const

export const lookColors = (parts: Record<string, LookPart>) => LOOK_SLOTS.map((s) => parts[s.key]?.color).filter((c): c is string => !!c)

/** O desenho da combinação: uma figura simples com as cores, a estampa e os acessórios escolhidos. */
export function LookFigure({ parts, className, label }: { parts: Record<string, LookPart>; className?: string; label: string }) {
  const uid = useId().replace(/:/g, '')
  const c = (k: string, fb: string) => parts[k]?.color || fb
  const shape = parts.baixo?.label && ['calca', 'saia', 'saia-longa', 'vestido'].includes(parts.baixo.label) ? parts.baixo.label : 'calca'
  const tex = parts.cima?.texture && (TEXTURES as readonly string[]).includes(parts.cima.texture) ? (parts.cima.texture as TextureKey) : null
  const top = c('cima', '#efe3d0')
  const bottom = shape === 'vestido' ? top : c('baixo', '#1f3a5f')
  const pat = `lk-${uid}`
  return (
    <svg viewBox="0 0 120 200" className={className ?? 'vi-look'} role="img" aria-label={label}>
      <defs>
        {tex && (
          <clipPath id={`${pat}-top`}>
            <path d="M40 52 L80 52 L84 104 L36 104 Z" />
          </clipPath>
        )}
      </defs>
      <rect width="120" height="200" fill="#f6f1ea" />
      {/* cabelo atrás */}
      <path d="M44 30 Q42 6 60 6 Q78 6 76 30 L80 54 L40 54 Z" fill={c('cabelo', '#5b3a29')} />
      <ellipse cx="60" cy="26" rx="13" ry="16" fill="#e9c8ad" />
      <path d="M47 22 Q50 8 60 8 Q70 8 73 22 Q64 14 47 22 Z" fill={c('cabelo', '#5b3a29')} />
      <ellipse cx="60" cy="34" rx="4" ry="1.8" fill={c('maquiagem', '#c98a88')} />
      <rect x="56" y="40" width="8" height="10" fill="#e9c8ad" />
      {/* parte de cima */}
      <path d="M40 52 L80 52 L84 104 L36 104 Z" fill={top} />
      {tex && (
        <g clipPath={`url(#${pat}-top)`}>
          <g transform="translate(30 50)">
            <TextureFill t={tex} uid={`${uid}t`} w={60} h={60} c={[top, contrastOf(top)]} />
          </g>
        </g>
      )}
      <path d="M40 52 L30 96 L36 98 L44 62 Z M80 52 L90 96 L84 98 L76 62 Z" fill={top} />
      {/* parte de baixo */}
      {shape === 'calca' && <path d="M36 104 L84 104 L82 180 L64 180 L60 120 L56 180 L38 180 Z" fill={bottom} />}
      {shape === 'saia' && <path d="M36 104 L84 104 L94 146 L26 146 Z" fill={bottom} />}
      {(shape === 'saia-longa' || shape === 'vestido') && <path d="M36 104 L84 104 L96 182 L24 182 Z" fill={bottom} />}
      {(shape === 'saia' || shape === 'saia-longa' || shape === 'vestido') && <path d="M44 146 L44 184 L50 184 L50 146 Z M70 146 L70 184 L76 184 L76 146 Z" fill="#e9c8ad" opacity={shape === 'saia' ? 1 : 0} />}
      {/* casaco */}
      {parts.casaco?.color && <path d="M38 52 L52 52 L50 112 L34 112 Z M82 52 L68 52 L70 112 L86 112 Z M38 52 L28 100 L34 102 L42 64 Z M82 52 L92 100 L86 102 L78 64 Z" fill={parts.casaco.color} />}
      {/* sapatos */}
      <path d="M36 182 L52 182 L54 190 L34 190 Z M68 182 L84 182 L86 190 L66 190 Z" fill={c('sapato', '#5b3a29')} />
      {/* bolsa */}
      {parts.bolsa?.color && (
        <g>
          <path d="M88 96 Q96 80 104 96" stroke={parts.bolsa.color} strokeWidth="2" fill="none" />
          <rect x="86" y="96" width="20" height="16" rx="3" fill={parts.bolsa.color} />
        </g>
      )}
      {/* acessórios: colar e brincos */}
      {parts.acessorios?.color && (
        <g fill="none" stroke={parts.acessorios.color} strokeWidth="1.6">
          <path d="M50 52 Q60 66 70 52" />
          <circle cx="47" cy="30" r="1.8" fill={parts.acessorios.color} />
          <circle cx="73" cy="30" r="1.8" fill={parts.acessorios.color} />
        </g>
      )}
    </svg>
  )
}

const contrastOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
  return l > 140 ? '#2a2238' : '#f5f0e6'
}

export const textureOptions = () => [{ value: '', label: 'Sem estampa' }, ...TEXTURES.filter((t) => t !== 'liso').map((t) => ({ value: t, label: TEXTURE_LABELS[t] }))]
