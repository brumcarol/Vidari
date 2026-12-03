import { useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Icon } from '@/design-system/icons/Icon'
import { pillarVar } from '@/domain/pillars'
import { effectiveStatus, statusVar } from '@/domain/statuses'
import { isOpen, useHabitsForDay, useTasks } from '@/domain/hooks'
import { useEventsForDay, useRoutineForDay, useSpiritualForDay } from '@/domain/day'
import type { TaskArea } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { SpiritualConnectionDialog } from '@/features/spirituality/SpiritualConnectionDialog'

/**
 * Resumo numérico do dia. Todos os números são calculados das mesmas
 * coleções usadas pelas páginas — nada é copiado ou guardado à parte.
 */
export function DaySummary() {
  const today = todayISO()
  const routine = useRoutineForDay(today)
  const { events } = useEventsForDay(today)
  const { tasks } = useTasks()
  const { items: habits } = useHabitsForDay(today)
  const { items: spiritual } = useSpiritualForDay(today)
  const [registering, setRegistering] = useState(false)

  const openIn = (area: TaskArea) => tasks.filter((t) => t.area === area && isOpen(t))
  const lateIn = (area: TaskArea) => openIn(area).filter((t) => effectiveStatus(t, today) === 'atrasado').length
  const rDone = routine.items.filter((i) => i.log?.done).length
  const hDone = habits.filter((i) => i.log?.done).length

  return (
    <section aria-label="Resumo do dia" className="mb-5 grid grid-cols-2 gap-2 min-[30rem]:grid-cols-3 tablet:grid-cols-4 desktop:grid-cols-7">
      <Indicator to="/calendario" search={{ visao: 'dia', data: today }} icon="sunrise" label="Rotina" value={routine.items.length - rDone} unit="pendentes" sub={<Done n={rDone} />} />
      <Indicator to="/calendario" icon="calendar" label="Agenda" value={events.length} unit={events.length === 1 ? 'compromisso' : 'compromissos'} />
      <Indicator to="/pendencias" icon="list-todo" label="Pendências" value={openIn('pendencias').length} unit="pendentes" sub={<Late n={lateIn('pendencias')} />} />
      <Indicator to="/casa" icon="house" label="Casa" value={openIn('casa').length} unit="pendentes" sub={<Late n={lateIn('casa')} />} />
      <Indicator to="/pilares/beleza" icon="sparkles" label="Beleza" pillar="beleza" value={openIn('beleza').length} unit="pendentes" sub={<Late n={lateIn('beleza')} />} />
      <Indicator to="/habitos" icon="repeat" label="Hábitos" value={habits.length - hDone} unit="a fazer" sub={<Done n={hDone} />} />
      <div className="relative col-span-2 min-[30rem]:col-span-1">
        <Indicator to="/pilares/espiritualidade" icon="moon-star" label="Conexão espiritual" pillar="espiritualidade" value={spiritual.length} unit={spiritual.length === 1 ? 'registro hoje' : 'registros hoje'} neutral padRight />
        <button type="button" onClick={() => setRegistering(true)} className="indicator-add" aria-label="Registrar conexão espiritual" title="Registrar conexão espiritual">
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <SpiritualConnectionDialog open={registering} onOpenChange={setRegistering} />
    </section>
  )
}

function Done({ n }: { n: number }) {
  return <span style={{ color: statusVar('concluido') }}>{n} {n === 1 ? 'concluída' : 'concluídas'}</span>
}
function Late({ n }: { n: number }) {
  return n > 0 ? <strong style={{ color: statusVar('atrasado') }}>{n} {n === 1 ? 'atrasada' : 'atrasadas'}</strong> : null
}

function Indicator({ to, search, icon, label, value, unit, sub, pillar, neutral, padRight }: { padRight?: boolean; to: string; search?: Record<string, string>; icon: string; label: string; value: number; unit: string; sub?: ReactNode; pillar?: 'beleza' | 'espiritualidade'; neutral?: boolean }) {
  // número pendente usa a cor do status "pendente"; registros (conexão) usam cor neutra
  const numberColor = neutral || value === 0 ? 'var(--v-ink)' : statusVar('pendente')
  return (
    <Link to={to} search={search} className="indicator" style={pillar ? ({ '--p': pillarVar(pillar) } as React.CSSProperties) : undefined} aria-label={`${label}: ${value} ${unit}`}>
      <span className={cn('flex items-center gap-1.5 truncate text-xs font-semibold text-muted', padRight && 'pr-0')}>
        <Icon name={icon} className="h-3.5 w-3.5 shrink-0" style={{ color: pillar ? pillarVar(pillar) : 'var(--v-ornament)' }} />
        <span className="truncate">{label}</span>
      </span>
      <span className={cn('mt-1 flex items-baseline gap-1', padRight && 'pr-8')}>
        <span className="indicator-number" style={{ color: numberColor }}>
          {value}
        </span>
        <span className="truncate text-xs text-muted">{unit}</span>
      </span>
      <span className="mt-0.5 block min-h-4 truncate text-[0.6875rem]">{sub}</span>
    </Link>
  )
}
