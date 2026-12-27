import type { CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { Apple, Dumbbell, Ruler, Stethoscope } from 'lucide-react'
import { EmptyState, Segmented } from '@/design-system/components'
import { usePreference } from '../prefs/usePreference'
import { useCollection } from '@/data/hooks'
import type { BodyCheckin } from '@/domain/entities'
import { addDaysISO, dateShort, formatCurrency, todayISO } from '@/lib/format'
import { num, saturdayOf, trainingStats } from '@/domain/health'
import { CHECKUP_LABELS, checkups, doctorBySpecialty, doctorMonths, doctorSummary, healthTimeline, PERIOD_LABELS, periodRange, trainingStreak, weightInPeriod, type CheckupStatus, type ProgressPeriod, type TimelineEvent } from '@/domain/health-progress'
import { ChartBox, BarsChart } from '../finance/charts'
import { useOpenItem } from '../item/useOpenItem'
import type { HealthData } from './parts'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`
const PERIOD_MONTHS: Record<ProgressPeriod, number> = { mes: 6, '3meses': 6, ano: 12 }
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** O período (mês, 3 meses, ano), na régua das abas. */
export function PeriodPill({ value, onChange }: { value: ProgressPeriod; onChange: (p: ProgressPeriod) => void }) {
  return (
    <label className="filter-pill is-on">
      <span className="filter-pill-label">Período:</span>
      <select value={value} onChange={(e) => onChange(e.target.value as ProgressPeriod)} aria-label="Período do progresso">
        {(Object.keys(PERIOD_LABELS) as ProgressPeriod[]).map((p) => (
          <option key={p} value={p}>
            {PERIOD_LABELS[p]}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Por escrito, os dias que entram na conta (75). */
export function PeriodText({ period }: { period: ProgressPeriod }) {
  const { from, to } = periodRange(period, todayISO())
  const long = (d: string) => `${Number(d.slice(8))} de ${new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { month: 'long' })}`
  return (
    <p className="hp-period">
      {PERIOD_LABELS[period]}: de {long(from)} a {long(to)} de {to.slice(0, 4)}.
    </p>
  )
}

function Ring({ label, done, total, sub, color, onClick }: { label: string; done: number; total: number; sub: string; color: string; onClick: () => void }) {
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : null
  return (
    <button type="button" className="card hp-ring" onClick={onClick}>
      <span className="fin-ring" style={{ '--p': `${pct ?? 0}%`, '--r': color } as CSSProperties}>
        <b>{pct == null ? '—' : `${pct}%`}</b>
      </span>
      <b>{label}</b>
      <small>{total ? sub : 'nada marcado no período'}</small>
    </button>
  )
}

/* ---------- Geral ---------- */

export function ProgressGeneral({ data, period, onTab, onOpenCheckin }: { data: HealthData; period: ProgressPeriod; onTab: (t: 'treinos' | 'alimentacao' | 'medicos' | 'registros') => void; onOpenCheckin: (c: BodyCheckin) => void }) {
  const today = todayISO()
  const { from, to } = periodRange(period, today)
  const doc = doctorSummary(data.items, from, to, today)
  // planejados só até hoje (os dias que ainda não chegaram não contam)
  const tr = trainingStats(data.sessions, data.logs, from, to < today ? to : today)
  const streak = trainingStreak(data.logs, today)
  const weight = weightInPeriod(data.checkins, from, to)
  const lastCk = data.checkins[0]
  const ups = checkups(data.items, data.specialties, today)
  const timeline = healthTimeline(data, from, to)
  const per = PERIOD_LABELS[period].toLowerCase()
  const look = usePreference('progresso-ver', { como: 'aneis' as 'aneis' | 'numeros' })
  const food = useFoodStats(from, to)
  const withDate = ups.filter((u) => u.status !== 'sem_registro')
  const okUps = withDate.filter((u) => u.status !== 'atrasado')
  // os sábados do período até esta semana: um registro em qualquer dia da semana já vale
  const sats: string[] = []
  for (let d = saturdayOf(from); d <= saturdayOf(today) && d <= to; d = addDaysISO(d, 7)) sats.push(d)
  const kept = sats.filter((d) => data.checkins.some((c) => c.date > addDaysISO(d, -7) && c.date <= d)).length
  return (
    <section className="flex flex-col gap-4" aria-label="Progresso geral da saúde">
      <div className="flex justify-end">
        <Segmented
          label="Ver o Progresso em"
          value={look.value.como}
          onChange={(v) => look.save({ como: v })}
          options={[
            { value: 'aneis', label: 'Anéis' },
            { value: 'numeros', label: 'Números' },
          ]}
        />
      </div>
      {look.value.como === 'aneis' && (
        <div className="hp-tiles">
          <Ring label="Treinos" done={tr.done} total={tr.planned || tr.done} sub={tr.planned ? (tr.done > tr.planned ? `${tr.done} feitos, ${tr.planned} marcados` : `${tr.done} de ${tr.planned}`) : `${tr.done} feitos`} color="#6b4a9a" onClick={() => onTab('treinos')} />
          <Ring label="Refeições" done={food.done} total={food.planned} sub={`${food.done} de ${food.planned}`} color="#2f7a52" onClick={() => onTab('alimentacao')} />
          <Ring label="Consultas" done={okUps.length} total={withDate.length} sub={`${okUps.length} de ${withDate.length} em dia`} color="#3f659c" onClick={() => onTab('medicos')} />
          <Ring label="Registro de sábado" done={kept} total={sats.length} sub={`${kept} de ${sats.length}`} color="#c08a1b" onClick={() => onTab('registros')} />
        </div>
      )}
      {look.value.como === 'numeros' && <div className="hp-tiles">
        <Link to={'/pilares/saude/medicos' as never} className="hp-tile">
          <span className="hp-tile-k">
            <Stethoscope aria-hidden /> Médicos
          </span>
          <b className="hp-big">{doc.done}</b>
          <span>{doc.done === 1 ? 'consulta ou exame feito' : 'consultas e exames feitos'} ({per})</span>
          <small className="text-muted">{[doc.toDo ? `${doc.toDo} a fazer` : null, doc.scheduled ? plural(doc.scheduled, 'agendado', 'agendados') : null, doc.returnsSoon ? plural(doc.returnsSoon, 'retorno perto', 'retornos perto') : null, doc.paid ? `${formatCurrency(doc.paid)} pagos` : null].filter(Boolean).join(' · ') || 'nada pendente'}</small>
        </Link>
        <FoodTile from={from} to={to} per={per} />
        <Link to={'/corpo/treinos' as never} className="hp-tile">
          <span className="hp-tile-k">
            <Dumbbell aria-hidden /> Treinos
          </span>
          <b className="hp-big">{tr.planned ? `${tr.done} de ${tr.planned}` : tr.done}</b>
          <span>treinos feitos ({per})</span>
          <small className="text-muted">{streak ? `${plural(streak, 'semana seguida', 'semanas seguidas')} treinando` : tr.minutes ? `${tr.minutes} min treinando` : 'nenhuma semana seguida ainda'}</small>
        </Link>
        <div className="hp-tile">
          <span className="hp-tile-k">
            <Ruler aria-hidden /> Corpo
          </span>
          <b className="hp-big">{weight ? (weight.change ? `${weight.change > 0 ? '+' : '−'}${num(Math.abs(weight.change))} kg` : `${num(weight.last)} kg`) : '—'}</b>
          <span>{weight ? (weight.change ? 'de diferença no peso no período' : 'último peso do período') : 'sem peso no período'}</span>
          <small className="text-muted">{lastCk ? `último registro: ${dateShort(lastCk.date)}` : 'nenhum registro de sábado ainda'}</small>
        </div>
      </div>}
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
        <section className="hp-panel" aria-label="Check-ups em dia">
          <h3>Check-ups em dia</h3>
          <p className="m-0 text-xs text-muted">Pelo último realizado de cada especialidade e pelo “repetir a cada X meses”.</p>
          <CheckupList list={ups} />
        </section>
        <section className="hp-panel" aria-label="Linha do tempo da saúde">
          <h3>Seu período na Saúde</h3>
          <p className="m-0 text-xs text-muted">O que você fez, do mais recente ao mais antigo.</p>
          <Timeline list={timeline} data={data} onOpenCheckin={onOpenCheckin} />
        </section>
      </div>
    </section>
  )
}

const CHECKUP_TONE: Record<CheckupStatus, string> = { em_dia: 'ok', agendado: 'info', vence_logo: 'warn', atrasado: 'late', sem_prazo: 'none', sem_registro: 'none' }

function CheckupList({ list }: { list: ReturnType<typeof checkups> }) {
  if (!list.length) return <p className="m-0 text-sm text-muted">Nenhuma especialidade visível.</p>
  return (
    <ul className="hp-checkups">
      {list.map((c) => (
        <li key={c.specialty.key} style={{ '--m': c.specialty.color } as CSSProperties}>
          <span className={`hp-st is-${CHECKUP_TONE[c.status]}`}>{CHECKUP_LABELS[c.status]}</span>
          <b>
            {c.specialty.icon} {c.specialty.name}
          </b>
          <small className="text-muted">
            {c.status === 'sem_registro'
              ? 'nenhum realizado ainda'
              : [c.last ? `último ${dateShort(c.last)}` : null, c.scheduled ? `agendado ${dateShort(c.scheduled)}` : c.next ? `${c.status === 'atrasado' ? 'era para' : 'próximo'} ${monthLabel(c.next.slice(0, 7))}` : null].filter(Boolean).join(' · ')}
          </small>
        </li>
      ))}
    </ul>
  )
}

const AREA_ICON = { medicos: Stethoscope, treinos: Dumbbell, corpo: Ruler }

function Timeline({ list, data, onOpenCheckin }: { list: TimelineEvent[]; data: HealthData; onOpenCheckin: (c: BodyCheckin) => void }) {
  const openItem = useOpenItem()
  if (!list.length) return <EmptyState title="Nada no período">Consultas realizadas, treinos feitos e registros de sábado aparecem aqui.</EmptyState>
  return (
    <ol className="hp-timeline">
      {list.map((e) => {
        const I = AREA_ICON[e.area]
        const ck = e.ref.kind === 'checkin' ? data.checkins.find((c) => c.id === e.ref.id) : null
        const click = e.ref.kind === 'consulta' ? () => openItem('consulta', e.ref.id) : ck ? () => onOpenCheckin(ck) : null
        const body = (
          <>
            <span className="hp-tl-date">{dateShort(e.date)}</span>
            <I aria-hidden className="hp-tl-icon" />
            <span className="min-w-0 flex-1">
              <b>{e.title}</b>
              {e.sub && <small className="text-muted"> · {e.sub}</small>}
            </span>
          </>
        )
        return (
          <li key={e.key} className={`is-${e.area}`}>
            {click ? (
              <button type="button" className="hp-tl-row" onClick={click}>
                {body}
              </button>
            ) : (
              <div className="hp-tl-row">{body}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Médicos ---------- */

export function ProgressDoctors({ data, period }: { data: HealthData; period: ProgressPeriod }) {
  const today = todayISO()
  const { from, to } = periodRange(period, today)
  const months = doctorMonths(data.items, today, PERIOD_MONTHS[period])
  const bySpec = doctorBySpecialty(data.items, data.specialties, from, to)
  const doc = doctorSummary(data.items, from, to, today)
  const hasAny = data.items.some((i) => i.status === 'realizado' && i.date)
  const fmtN = (v: number) => num(v)
  const maxN = Math.max(1, ...bySpec.map((x) => x.n))
  return (
    <section className="flex flex-col gap-4" aria-label="Progresso de Médicos">
      <div className="hp-tiles is-3">
        <div className="hp-tile">
          <span className="hp-tile-k">Feitos ({PERIOD_LABELS[period].toLowerCase()})</span>
          <b className="hp-big">{doc.done}</b>
          <small className="text-muted">consultas, exames, procedimentos e retornos realizados</small>
        </div>
        <div className="hp-tile">
          <span className="hp-tile-k">Pago no período</span>
          <b className="hp-big">{formatCurrency(doc.paid)}</b>
          <small className="text-muted">pelo valor pago que você anotou</small>
        </div>
        <div className="hp-tile">
          <span className="hp-tile-k">Em aberto</span>
          <b className="hp-big">{doc.toDo + doc.scheduled}</b>
          <small className="text-muted">{`${doc.toDo} a fazer · ${doc.scheduled} ${doc.scheduled === 1 ? 'agendado' : 'agendados'}`}</small>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
        <ChartBox title="Feitos por mês" sub="Consultas, exames, procedimentos e retornos marcados como Realizado." fmt={fmtN} table={{ head: ['Mês', 'Feitos'], rows: months.map((m) => [monthLabel(m.month), m.done]) }} empty={hasAny ? null : 'Quando você marcar uma consulta como Realizado (com a data), ela aparece aqui.'}>
          <BarsChart labels={months.map((m) => monthLabel(m.month))} series={[{ key: 'n', label: 'Feitos', color: 'var(--v-pillar-saude, #d9a21b)', values: months.map((m) => m.done) }]} fmt={fmtN} tick={fmtN} height={180} />
        </ChartBox>
        <ChartBox title="Gasto com saúde por mês" sub="Soma do valor pago de cada item realizado." table={{ head: ['Mês', 'Pago'], rows: months.map((m) => [monthLabel(m.month), m.paid]) }} empty={months.some((m) => m.paid) ? null : 'Sem valores pagos anotados nesses meses.'}>
          <BarsChart labels={months.map((m) => monthLabel(m.month))} series={[{ key: 'p', label: 'Pago', color: 'var(--v-pillar-saude, #d9a21b)', values: months.map((m) => m.paid) }]} height={180} />
        </ChartBox>
      </div>
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
        <ChartBox title="Por especialidade" sub="Realizados no período." fmt={fmtN} table={{ head: ['Especialidade', 'Feitos', 'Pago'], rows: bySpec.map((x) => [x.name, x.n, formatCurrency(x.paid)]) }} empty={bySpec.length ? null : 'Nada realizado no período.'}>
          <ul className="fit-bars" aria-label="Realizados por especialidade">
            {bySpec.map((x) => (
              <li key={x.name} style={{ '--m': x.color } as CSSProperties}>
                <span>{x.name}</span>
                <i style={{ width: `${(x.n / maxN) * 100}%` }} aria-hidden />
                <b>{x.n}</b>
              </li>
            ))}
          </ul>
        </ChartBox>
        <section className="hp-panel" aria-label="Check-ups em dia (Médicos)">
          <h3>Check-ups em dia</h3>
          <p className="m-0 text-xs text-muted">Pelo último realizado de cada especialidade e pelo “repetir a cada X meses”.</p>
          <CheckupList list={checkups(data.items, data.specialties, today)} />
        </section>
      </div>
    </section>
  )
}

/* ---------- Alimentação (23/12: dados de verdade das Refeições) ---------- */

function useFoodStats(from: string, to: string) {
  const meals = useCollection('food_meals').data ?? []
  const items = useCollection('food_items').data ?? []
  const inP = meals.filter((m) => !m.deletedAt && m.day >= from && m.day <= to && (m.items.length || m.title))
  const done = inP.filter((m) => m.done)
  const count = new Map<string, number>()
  for (const m of done) for (const x of m.items) count.set(x.id, (count.get(x.id) ?? 0) + 1)
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ it: items.find((i) => i.id === id), n })).filter((x) => x.it)
  return { planned: inP.length, done: done.length, top, favorites: items.filter((i) => !i.deletedAt && i.favorite).length }
}

function FoodTile({ from, to, per }: { from: string; to: string; per: string }) {
  const f = useFoodStats(from, to)
  return (
    <Link to={'/corpo/alimentacao' as never} className="hp-tile">
      <span className="hp-tile-k">
        <Apple aria-hidden /> Alimentação
      </span>
      <b className="hp-big">{f.done}</b>
      <span>{f.done === 1 ? 'refeição feita' : 'refeições feitas'} ({per})</span>
      <small className="text-muted">{f.planned ? `${f.planned} planejadas` : 'nada planejado'}</small>
    </Link>
  )
}

export function ProgressFood({ period }: { period: ProgressPeriod }) {
  const { from, to } = periodRange(period, todayISO())
  const f = useFoodStats(from, to)
  return (
    <section className="hp-panel" aria-label="Progresso da Alimentação">
      <div className="hp-tiles">
        <div className="hp-tile">
          <span className="hp-tile-k">Feitas</span>
          <b className="hp-big">{f.done}</b>
          <span>de {f.planned} planejadas</span>
        </div>
        <div className="hp-tile">
          <span className="hp-tile-k">Cumprido</span>
          <b className="hp-big">{f.planned ? Math.round((f.done / f.planned) * 100) : 0}%</b>
          <span>{PERIOD_LABELS[period].toLowerCase()}</span>
        </div>
        <div className="hp-tile">
          <span className="hp-tile-k">Favoritos</span>
          <b className="hp-big">{f.favorites}</b>
          <span>na Biblioteca</span>
        </div>
      </div>
      <h3>O que mais fez</h3>
      {f.top.length ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {f.top.map((x) => (
            <li key={x.it!.id}>
              <b>{x.it!.name}</b> <span className="text-muted">· {x.n} {x.n === 1 ? 'vez' : 'vezes'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState ornament="sprig" title="Nenhuma refeição marcada como feita nesse período" />
      )}
    </section>
  )
}
