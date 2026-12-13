import type { CSSProperties, ReactNode } from 'react'
import { Card } from '@/design-system/components'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { pageByKey } from '@/config/navigation'
import { usePreference } from '@/features/prefs/usePreference'
import { Icon } from '@/design-system/icons/Icon'
import { Photo } from '@/features/explore/PhotoField'

/**
 * Os blocos a mais de cada página (escolhidos em Personalizar › Blocos, embaixo do bloco da página).
 * Cada um é um cartão com o símbolo e a cor da página e o “Abrir” dela.
 */
export function XCard({ page, title, to, search, tools, children }: { page: string; title: ReactNode; to?: string; search?: Record<string, string>; tools?: ReactNode; children: ReactNode }) {
  const tokens = useGlobalTokens()
  const p = pageByKey(page)!
  return (
    <Card icon={iconOf(p, tokens)} title={title} action={{ label: 'Abrir', to: to ?? p.path, search }} tools={tools}>
      <div className="xb" style={{ '--c': pageIconColor(p, tokens) } as CSSProperties}>
        {children}
      </div>
    </Card>
  )
}

/** Foto de um item; sem foto, o símbolo da página num fundo da cor dela (nunca só uma letra). */
export function XPic({ src, page, className = 'xb-thumb' }: { src: string | null | undefined; page: string; className?: string }) {
  const tokens = useGlobalTokens()
  const p = pageByKey(page)!
  return (
    <Photo
      src={src}
      alt=""
      className={className}
      fallback={
        <span className={`${className} is-empty`} aria-hidden>
          <Icon name={iconOf(p, tokens)} />
        </span>
      }
    />
  )
}

export const XEmpty = ({ children }: { children: ReactNode }) => <p className="m-0 text-sm text-muted">{children}</p>

/** Barra de andamento (0 a 100) na cor dada ou na da página. */
export function XBar({ pct, color, label }: { pct: number; color?: string | null; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)))
  return (
    <span className="xb-bar" role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} style={color ? ({ '--bc': color } as CSSProperties) : undefined}>
      <i style={{ width: `${v}%` }} />
    </span>
  )
}

/** O que ela escolhe dentro de um bloco (qual meta, qual gênero…), guardado em todos os aparelhos. */
export interface ExtraPrefs extends Record<string, unknown> {
  goalId: string | null
  genreId: string | null
}
export const useExtraPrefs = () => usePreference<ExtraPrefs>('dashboard-extra', { goalId: null, genreId: null })

/** Um número por dia: sempre o mesmo no mesmo dia (para a frase do dia, o gênero do dia…). */
export const dayIndex = (today: string, n: number) => (n ? Math.abs(Math.floor(Date.parse(today) / 86400000)) % n : 0)

export const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const WD_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const WD_LETTER = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
/** "qui, 10/12" */
export const dayLabel = (iso: string) => `${WD_SHORT[new Date(iso + 'T12:00:00').getDay()]}, ${iso.slice(8)}/${iso.slice(5, 7)}`
