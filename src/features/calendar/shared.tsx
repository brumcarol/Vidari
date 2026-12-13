import { Cake, CalendarCheck, PartyPopper, Plane, Stethoscope, Users } from 'lucide-react'
import type { EventKind } from '@/domain/entities'
import { LOCALE } from '@/config/locale'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { originColor, type PillarKey } from '@/domain/pillars'
import { formatTime } from '@/lib/format'
import { moonDayLabel, type MoonDay } from '@/lib/moon'
import { cn } from '@/lib/cn'

/**
 * Cor de um item do Calendário: a própria (cor do compromisso, do tipo, do cômodo ou a da página de origem, ver `originColor`)
 * ou a do pilar. `--p` = faixa; `--pc` = a do quadradinho de marcar (a do pilar, para o que tem cor de cômodo).
 */
export const itemStyle = (i: { pillar: PillarKey | null | undefined; color?: string | null }) =>
  i.color ? ({ '--p': i.color, '--pc': i.pillar ? originColor(null, i.pillar) : i.color } as React.CSSProperties) : pillarStyle(i.pillar)

/** Cor do pilar (com a cor que ela escolheu para a página do pilar no menu); sem pilar, um cinza-lavanda neutro. */
export const pillarStyle = (pillar: PillarKey | null | undefined) =>
  ({
    '--p': originColor(null, pillar),
  }) as React.CSSProperties

export const longDayFmt = new Intl.DateTimeFormat(LOCALE.language, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
export const monthFmt = new Intl.DateTimeFormat(LOCALE.language, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
export const weekdayShortFmt = new Intl.DateTimeFormat(LOCALE.language, {
  weekday: 'short',
  timeZone: 'UTC',
})
/** A hora de agora (no fuso do app), em minutos desde a meia-noite. */
export function nowMinutes() {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: LOCALE.timeZone }).format(new Date()).split(':').map(Number) as [number, number]
  return h * 60 + m
}
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const noon = (iso: string) => new Date(iso + 'T12:00:00Z')
export const WEEKDAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/**
 * Lua de um dia: o nome aparece ao passar o mouse (e é lido por leitores de tela).
 * No 1º dia de cada fase, um anel fino discreto em volta.
 */
export function MoonMark({ moon, onOpen, size = 'sm' }: { moon: MoonDay; onOpen?: () => void; size?: 'sm' | 'md' }) {
  const label = moonDayLabel(moon, formatTime)
  const icon = <MoonPhaseIcon phase={moon.phase} className={size === 'md' ? 'h-5 w-5' : 'h-4 w-4'} />
  const cls = cn('moon-mark', moon.exact && 'is-exact')
  return onOpen ? (
    <button type="button" className={cls} title={label} aria-label={`${label}: ver detalhes da Lua`} onClick={onOpen}>
      {icon}
    </button>
  ) : (
    <span className={cls} title={label} role="img" aria-label={label}>
      {icon}
    </span>
  )
}

/** Símbolo de cada tipo de compromisso. */
const KIND_ICONS: Record<string, typeof Cake> = { compromisso: CalendarCheck, consulta: Stethoscope, aniversario: Cake, evento: PartyPopper, viagem: Plane, encontro: Users }
/** O símbolo do tipo (os que ela cria usam o do Compromisso). */
export const kindIcon = (k: EventKind | null | undefined) => KIND_ICONS[k ?? 'compromisso'] ?? CalendarCheck
