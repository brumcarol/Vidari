import { useState } from 'react'
import { Checkbox, Segmented } from '@/design-system/components'
import { calendarItemsOn, type CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { ItemDialog, type ItemTarget } from '../calendar/ItemDialog'

/** O que é “de hoje” em cada página principal (o mesmo dia do Calendário, sem copiar nada). */
const MATCH: Record<string, (i: CalendarItem) => boolean> = {
  casa: (i) => i.origin.startsWith('Casa'),
  beleza: (i) => i.origin.startsWith('Beleza'),
  saude: (i) => i.pillar === 'saude' || i.kind === 'workout' || i.kind === 'meal' || i.eventKind === 'consulta',
  alimentacao: (i) => i.kind === 'meal',
  mercado: (i) => i.kind === 'shop' || i.origin.startsWith('Compras'),
  financas: (i) => i.pillar === 'financas' || i.origin.startsWith('Finanças'),
  estudos: (i) => i.pillar === 'estudos' || i.origin.startsWith('Estudos'),
}
export const hasTodayMode = (page: string) => !!MATCH[page]

type Mode = 'tudo' | 'hoje'
const MODES: { value: Mode; label: string }[] = [
  { value: 'tudo', label: 'Tudo' },
  { value: 'hoje', label: 'Hoje' },
]

/**
 * Modo Hoje (23/12, prévia aprovada): Tudo | Hoje embaixo dos atalhos das subpáginas. Em “Hoje”, a página mostra só
 * o que é do dia (com check) e o resto some até voltar para “Tudo”. A escolha fica guardada por página.
 */
export function TodayMode({ page }: { page: string }) {
  const pref = usePreference<Record<string, Mode>>('modo-hoje', {})
  const mode = pref.value[page] ?? 'tudo'
  const { data } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const today = todayISO()
  const match = MATCH[page]
  if (!match) return null
  const items = mode === 'hoje' ? calendarItemsOn(data, today, null).filter(match) : []
  return (
    <div className={mode === 'hoje' ? 'today-mode is-on' : 'today-mode'}>
      <Segmented<Mode> label="Mostrar" value={mode} onChange={(m) => pref.save({ ...pref.value, [page]: m })} options={MODES} />
      {mode === 'hoje' &&
        (items.length ? (
          <div className="mt-3 flex flex-col gap-1.5">
            {items.map((it) => (
              <div key={it.key} className={it.done ? 'week-item house-item rt-item is-done' : 'week-item house-item rt-item'} style={{ '--p': it.color ?? 'var(--v-brand)' } as React.CSSProperties}>
                {it.checkable ? <Checkbox checked={it.done} onChange={(v) => toggle(it, today, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden />}
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                  <button type="button" className="week-item-title text-left" onClick={() => setTarget({ kind: it.kind, id: it.id, date: today })}>
                    {it.title}
                  </button>
                  <span className="house-item-meta">{[it.start, it.origin].filter(Boolean).join(' · ')}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Nada desta página para hoje. Toque em Tudo para ver o resto.</p>
        ))}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </div>
  )
}
