import { type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { healthGroup, isOverdue, measureSeries, nextAppointments, num, saturdayOf, sessionsOnWeekday, trainingStats, weekStart } from '@/domain/health'
import { addDaysISO, dateShort, dateWithWeekday, relativeDay, todayISO, weekdayOfISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { StatStrip } from '../common/StatStrip'
import { HubPanel, PanelEmpty } from '../common/HubPanel'
import { useOpenItem } from '../item/useOpenItem'
import { since, specSummary } from './DoctorsPage'
import { useHealthData, type HealthData } from './parts'
import { SessionCard } from './TrainingPage'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'

/** Saúde (visão geral): próximas consultas, o que falta agendar, os treinos da semana e o registro de sábado. */
export function HealthHome() {
  const page = pageByKey('saude')!
  const data = useHealthData()
  const today = todayISO()
  const ws = weekStart(today)
  const st = trainingStats(data.sessions, data.logs, ws, addDaysISO(ws, 6))
  const next = nextAppointments(data.items, today)
  const todo = data.items.filter((i) => healthGroup(i.status) === 'afazer')
  const late = todo.filter((i) => isOverdue(i, today))
  const waiting = data.items.filter((i) => i.status === 'aguardando_retorno')
  const sat = saturdayOf(today)
  const thisWeek = data.checkins.find((c) => c.date > addDaysISO(sat, -7) && c.date <= sat)
  const weights = measureSeries(data.checkins, 'peso', 'semana')
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="saude"
          label="Partes da Saúde"
          info={{
            'saude-medicos': next[0] ? `próxima: ${dateShort(next[0].date!)}` : `${todo.length} a fazer`,
            alimentacao: 'em construção',
            'saude-treinos': `semana: ${st.done} de ${st.planned}`,
            'saude-progresso': thisWeek ? 'registro da semana feito' : `próximo: ${dateShort(sat)}`,
          }}
        />
        <StatStrip
          label="Resumo da saúde"
          items={[
            { label: 'Próxima consulta', value: next[0] ? `${dateShort(next[0].date!)}${next[0].time ? ` ${next[0].time}` : ''}` : '—', to: '/pilares/saude/medicos' },
            { label: 'Para agendar ou pesquisar', value: todo.length, to: '/pilares/saude/medicos' },
            { label: 'Treinos da semana', value: `${st.done} de ${st.planned}`, pct: st.planned ? Math.min(100, (st.done / st.planned) * 100) : 0, to: '/pilares/saude/treinos' },
            { label: 'Registro de sábado', value: thisWeek ? 'feito' : 'falta', to: '/pilares/saude/progresso' },
          ]}
        />
        <HubPanel
          pageKey="saude"
          pageLabel="Saúde"
          blocks={[
            { id: 'treinos-hoje', title: 'Treinos de hoje', size: 'm', action: <Link to={'/pilares/saude/treinos' as never} className="text-brand">treinos ›</Link>, body: <TodayWorkouts data={data} /> },
            { id: 'consultas', title: 'Próximas consultas', size: 'm', body: <NextList data={data} /> },
            {
              id: 'pendencias',
              title: 'Para resolver',
              size: 'p',
              body: todo.length || waiting.length ? <TodoList data={data} /> : <PanelEmpty>Nada para pesquisar, agendar ou esperar.</PanelEmpty>,
            },
            { id: 'especialidades', title: 'Especialidades', size: 'p', action: <Link to={'/pilares/saude/medicos' as never} className="text-brand">médicos ›</Link>, body: <SpecRows data={data} /> },
            {
              id: 'progresso',
              title: 'Progresso',
              size: 'p',
              action: <Link to={'/pilares/saude/progresso' as never} className="text-brand">progresso ›</Link>,
              body: data.checkins.length ? (
                <div className="flex flex-col gap-1 text-sm">
                  <span>
                    Último registro: <b>{dateWithWeekday(data.checkins[0]!.date)}</b>
                  </span>
                  {weights.length > 0 && (
                    <span>
                      Peso: <b>{num(weights[weights.length - 1]!.value)} kg</b>
                    </span>
                  )}
                  <span className="text-muted">{thisWeek ? 'O registro desta semana já foi feito.' : `Próximo registro: sábado, ${dateShort(sat)}.`}</span>
                </div>
              ) : (
                <PanelEmpty>Todo sábado: peso, medidas e fotos (nada obrigatório).</PanelEmpty>
              ),
            },
          ]}
        />
        {late.length > 0 && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{late.length === 1 ? '1 item passou do prazo' : `${late.length} itens passaram do prazo`} em Médicos.</p>}
      </div>
    </>
  )
}

export function TodayWorkouts({ data }: { data: HealthData }) {
  const today = todayISO()
  const list = sessionsOnWeekday(data.sessions, weekdayOfISO(today))
  if (!list.length) return <PanelEmpty>Nenhum treino marcado para hoje.</PanelEmpty>
  return (
    <div className="fit-cards is-compact">
      {list.map((s) => (
        <SessionCard key={s.id} data={data} session={s} date={today} done={data.logs.filter((l) => l.date === today && l.sessionId === s.id)} compact />
      ))}
    </div>
  )
}

export function NextList({ data, max = 6 }: { data: HealthData; max?: number }) {
  const openItem = useOpenItem()
  const today = todayISO()
  const next = nextAppointments(data.items, today).slice(0, max)
  if (!next.length) return <PanelEmpty>Nenhuma consulta agendada.</PanelEmpty>
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Próximas consultas">
      {next.map((i) => {
        const spec = data.specialties.find((s) => s.key === i.specialty)
        return (
          <li key={i.id} className="pend-row" style={{ '--p': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('consulta', i.id)}>
              {spec?.icon} {i.name}
            </button>
            <span className="text-xs text-muted">
              {relativeDay(i.date!, today) ?? dateWithWeekday(i.date!)}
              {i.time ? ` ${formatHM(i.time)}` : ''}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function TodoList({ data }: { data: HealthData }) {
  const openItem = useOpenItem()
  const today = todayISO()
  const xs = [...data.items.filter((i) => healthGroup(i.status) === 'afazer'), ...data.items.filter((i) => i.status === 'aguardando_retorno')]
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))
    .slice(0, 8)
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Para resolver">
      {xs.map((i) => {
        const late = isOverdue(i, today)
        return (
          <li key={i.id} className={cn('pend-row', late && 'is-late')} style={{ '--p': late ? 'var(--v-status-atrasado)' : 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('consulta', i.id)}>
              {i.name}
            </button>
            <span className="text-xs text-muted">{i.status === 'aguardando_retorno' ? 'aguardando retorno' : i.deadline ? `${late ? 'vencido' : 'até'} ${dateShort(i.deadline)}` : i.status === 'preciso_agendar' ? 'agendar' : 'pesquisar'}</span>
          </li>
        )
      })}
    </ul>
  )
}

function SpecRows({ data }: { data: HealthData }) {
  const today = todayISO()
  const visible = data.specialties.filter((s) => !s.hidden)
  return (
    <ul className="spec-rows" aria-label="Especialidades">
      {visible.map((s) => {
        const r = specSummary(data, s.key, today)
        return (
          <li key={s.key} style={{ '--sc': s.color } as CSSProperties}>
            <span aria-hidden>{s.icon}</span>
            <b>{s.name}</b>
            <small className="text-muted">{[r.next ? `próxima ${dateShort(r.next.date!)}` : null, r.last ? `última ${since(r.last.date!, today)}` : 'nenhuma registrada', r.todo ? `${r.todo} a fazer` : null].filter(Boolean).join(' · ')}</small>
          </li>
        )
      })}
      <li>
        <Link to={'/pilares/saude/medicos' as never}>
          <Button size="sm" variant="ghost">
            Ver em Médicos
          </Button>
        </Link>
      </li>
    </ul>
  )
}
