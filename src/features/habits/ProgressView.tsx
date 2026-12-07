import { PillGroup } from '@/design-system/components'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Habit, HabitFrequency, HabitLog } from '@/domain/entities'
import { deltaLabel, PERIOD_UNITS, periodLabel, PREVIOUS_LABEL, rangeOf, shiftPeriod, THIS_LABEL, type PeriodRange, type PeriodUnit } from '@/domain/habit-periods'
import { completion, doneDates, frequencyOf, streakOf, weekStartOf } from '@/domain/habits'
import { addDaysISO, dayMonth, localDayOf } from '@/lib/format'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'
import { StatStrip } from '../common/StatStrip'

type Compare = 'anterior' | 'escolher' | 'nenhum'
const FREQS: { value: HabitFrequency | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'diario', label: 'Diários' },
  { value: 'semanal', label: 'Semanais' },
  { value: 'mensal', label: 'Mensais' },
]
const pct = (d: number, e: number) => (e ? Math.round((d / e) * 100) : null)

/**
 * Evolução: quanto de cada hábito foi feito, sequências e a tendência semana a semana.
 * Anda no tempo (‹ ›) em dias, semanas, meses e anos e compara com o período anterior ou com outro à escolha.
 */
export function ProgressView({ habits, logs, today }: { habits: Habit[]; logs: HabitLog[]; today: string }) {
  const [unit, setUnit] = useState<PeriodUnit>('mes')
  const [anchor, setAnchor] = useState(today)
  const [compare, setCompare] = useState<Compare>('anterior')
  const [other, setOther] = useState(() => shiftPeriod('mes', today, -1))
  const [freq, setFreq] = useState<HabitFrequency | 'todos'>('todos')
  const list = habits.filter((h) => freq === 'todos' || frequencyOf(h) === freq)
  const range = rangeOf(unit, anchor)
  const isCurrent = range.from <= today && today <= range.to
  const canNext = shiftPeriod(unit, anchor, 1) <= today
  const prevAnchor = compare === 'anterior' ? shiftPeriod(unit, anchor, -1) : compare === 'escolher' ? other : null
  const prevRange = prevAnchor ? rangeOf(unit, prevAnchor) : null
  const nowName = isCurrent ? THIS_LABEL[unit] : periodLabel(unit, anchor)
  const prevName = !prevAnchor ? '' : compare === 'anterior' && isCurrent ? PREVIOUS_LABEL[unit] : periodLabel(unit, prevAnchor)
  const changeUnit = (u: PeriodUnit) => {
    setUnit(u)
    setOther(shiftPeriod(u, anchor, -1))
  }

  const calc = useMemo(
    () => (r: PeriodRange) =>
      new Map(
        list.map((h) => {
          // não conta dias antes de o hábito existir
          const created = (h.createdAt ? localDayOf(h.createdAt) : undefined)
          const start = created && created > r.from ? created : r.from
          const c = completion(h, doneDates(logs, h.id), start, r.to, today)
          return [h.id, { ...c, pct: pct(c.done, c.expected) }]
        }),
      ),
    [list, logs, today],
  )
  const cur = useMemo(() => calc(range), [calc, range.from, range.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const prev = useMemo(() => (prevRange ? calc(prevRange) : null), [calc, prevRange?.from, prevRange?.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const stats = useMemo(() => list.map((h) => ({ h, ...cur.get(h.id)!, before: prev?.get(h.id) ?? null, streak: streakOf(h, doneDates(logs, h.id), today) })), [list, cur, prev, logs, today])
  const sumOf = (m: Map<string, { done: number; expected: number }> | null) => (m ? [...m.values()].reduce((s, x) => ({ done: s.done + x.done, expected: s.expected + x.expected }), { done: 0, expected: 0 }) : null)
  const totalBefore = sumOf(prev)
  const total = stats.reduce((s, x) => ({ done: s.done + x.done, expected: s.expected + x.expected }), { done: 0, expected: 0 })
  const ranked = stats.filter((s) => s.pct != null && s.expected >= 2).sort((a, b) => b.pct! - a.pct!)
  const best = ranked[0]
  const worst = ranked.length > 1 ? ranked[ranked.length - 1] : undefined
  const longest = [...stats].sort((a, b) => b.streak.value - a.streak.value)[0]

  const weeks = useMemo(() => {
    const out: { label: string; value: number | null; tip: string; parts: { pillar: PillarKey | null; pct: number }[] }[] = []
    const thisWeek = weekStartOf(range.to < today ? range.to : today)
    for (let i = 7; i >= 0; i--) {
      const ws = addDaysISO(thisWeek, -7 * i)
      const we = addDaysISO(ws, 6)
      let d = 0
      let e = 0
      const byPillar = new Map<PillarKey | null, number>()
      for (const h of list) {
        const start = (h.createdAt ? localDayOf(h.createdAt) : undefined) ?? ws
        if (start > we) continue
        const c = completion(h, doneDates(logs, h.id), start > ws ? start : ws, we, today)
        d += c.done
        e += c.expected
        const k = h.pillar ?? null
        byPillar.set(k, (byPillar.get(k) ?? 0) + Math.min(c.done, c.expected))
      }
      const v = pct(d, e)
      const label = dayMonth(ws)
      // a barra é dividida na cor do pilar de cada hábito feito
      const order: (PillarKey | null)[] = [...PILLAR_KEYS, null]
      const raw = order.filter((k) => byPillar.get(k)).map((k) => ({ pillar: k, n: byPillar.get(k)! }))
      const sum = raw.reduce((a, x) => a + x.n, 0)
      const parts = raw.map((x) => ({ pillar: x.pillar, pct: sum ? ((v ?? 0) * x.n) / sum : 0 }))
      out.push({ label, value: v, parts, tip: `Semana de ${label}: ${v == null ? 'sem hábitos' : `${v}% (${d} de ${e})`}` })
    }
    return out
  }, [list, logs, today, range.to])

  if (!habits.length) return <p className="m-0 text-sm text-muted">Crie hábitos para acompanhar a evolução aqui.</p>

  return (
    <div className="flex flex-col gap-5">
      <div className="evo-bar">
        <PillGroup active={unit} className="flex flex-wrap gap-1.5" role="group" aria-label="Tamanho do período">
          {PERIOD_UNITS.map((u) => (
            <button key={u.value} type="button" className="chip" aria-pressed={unit === u.value} onClick={() => changeUnit(u.value)}>
              {u.label}
            </button>
          ))}
        </PillGroup>
        <div className="evo-nav">
          <button type="button" className="icon-btn" onClick={() => setAnchor(shiftPeriod(unit, anchor, -1))} aria-label="Período anterior">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <b aria-live="polite">{periodLabel(unit, anchor)}</b>
          <button type="button" className="icon-btn" onClick={() => setAnchor(shiftPeriod(unit, anchor, 1))} disabled={!canNext} aria-label="Próximo período">
            <ChevronRight className="h-5 w-5" />
          </button>
          {!isCurrent && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAnchor(today)}>
              Voltar para hoje
            </button>
          )}
        </div>
        <PillGroup active={compare} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Comparar com">
          <span className="text-xs font-semibold text-muted">Comparar com</span>
          <button type="button" className="chip" aria-pressed={compare === 'anterior'} onClick={() => setCompare('anterior')}>
            {isCurrent ? PREVIOUS_LABEL[unit].replace(/^o |^a /, '') : 'o anterior'}
          </button>
          <button type="button" className="chip" aria-pressed={compare === 'escolher'} onClick={() => setCompare('escolher')}>
            escolher…
          </button>
          <button type="button" className="chip" aria-pressed={compare === 'nenhum'} onClick={() => setCompare('nenhum')}>
            não comparar
          </button>
          {compare === 'escolher' && <OtherPicker unit={unit} value={other} today={today} onChange={setOther} />}
        </PillGroup>
      </div>
      <PillGroup active={freq} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quais hábitos">
        {FREQS.map((f) => (
          <button key={f.value} type="button" className="chip" aria-pressed={freq === f.value} onClick={() => setFreq(f.value)}>
            {f.label}
          </button>
        ))}
      </PillGroup>

      <StatStrip
        label="Resumo dos hábitos"
        items={[
          { label: 'Feitos no período', value: total.expected ? `${pct(total.done, total.expected)}%` : '—', sub: `${total.done} de ${total.expected} marcações`, pct: total.expected ? pct(total.done, total.expected) : 0 },
          { label: 'Maior sequência atual', value: longest && longest.streak.value ? `${longest.streak.value} ${longest.streak.unit === 'dia' ? (longest.streak.value === 1 ? 'dia' : 'dias') : longest.streak.unit === 'semana' ? (longest.streak.value === 1 ? 'semana' : 'semanas') : longest.streak.value === 1 ? 'mês' : 'meses'}` : '—', sub: longest?.streak.value ? longest.h.name : 'nenhuma sequência ainda' },
          { label: 'Mais constante', value: best?.h.name ?? '—', sub: best ? `${best.pct}% do esperado` : 'ainda sem dados', pct: best?.pct },
          { label: 'Precisa de atenção', value: worst?.h.name ?? '—', sub: worst ? `${worst.pct}% do esperado` : 'ainda sem dados', pct: worst?.pct },
        ]}
      />

      <div className="cal-layout">
        <section className="card min-w-0">
          <header className="card-head">
            <h2 className="card-title">Cada hábito no período</h2>
          </header>
          {prev && (
            <div className="evo-legend">
              <span>
                <i className="is-now" /> {nowName}
              </span>
              <span>
                <i className="is-before" /> {prevName}
              </span>
            </div>
          )}
          <div className="evo-rows">
            {stats.map((s) => {
              const d = s.before && s.before.expected > 0 ? deltaLabel(s.done, s.before.done) : null
              return (
                <div key={s.h.id} className="evo-row" style={pillarStyle(s.h.pillar)}>
                  <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                    <i className="legend-dot shrink-0" />
                    <span className="truncate">{s.h.name}</span>
                  </span>
                  <span className="evo-bars">
                    <span className="h-bar is-wide" role="img" aria-label={`${nowName}: ${s.done} de ${s.expected}`}>
                      <i style={{ width: `${s.pct ?? 0}%` }} />
                    </span>
                    {s.before && (
                      <span className="h-bar is-wide is-before" role="img" aria-label={`${prevName}: ${s.before.done} de ${s.before.expected}`}>
                        <i style={{ width: `${s.before.pct ?? 0}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="evo-num">
                    <b>{s.pct == null ? '—' : `${s.pct}%`}</b>
                    {d && (
                      <small className={cn('evo-delta', `is-${d.dir}`)} title={`${s.done} agora × ${s.before!.done} em ${prevName}`}>
                        {d.text}
                      </small>
                    )}
                  </span>
                </div>
              )
            })}
          </div>
          {total.expected > 0 && (
            <p className="evo-total">
              <b>No total: {pct(total.done, total.expected)}%</b> {nowName}
              {totalBefore && totalBefore.expected > 0 && (
                <>
                  {' '}
                  × {pct(totalBefore.done, totalBefore.expected)}% em {prevName}.{' '}
                  <TotalDelta now={pct(total.done, total.expected)!} before={pct(totalBefore.done, totalBefore.expected)!} />
                </>
              )}
            </p>
          )}
        </section>
        <section className="card min-w-0">
          <header className="card-head">
            <h2 className="card-title">Semana a semana</h2>
          </header>
          <p className="mb-2 mt-0 text-xs text-muted">% dos hábitos feitos em cada uma das últimas 8 semanas, dividido pela cor do pilar</p>
          <div className="mb-3 flex flex-wrap gap-3 text-xs font-semibold text-muted">
            {legendOf(list).map((p) => (
              <span key={p ?? 'none'} className="inline-flex items-center gap-1.5" style={pillarStyle(p)}>
                <i className="legend-dot" /> {p ? PILLARS[p].name : 'Sem pilar'}
              </span>
            ))}
          </div>
          <div className="bars" role="list">
            {weeks.map((w, i) => (
              <span key={w.label} className="bar-col" role="listitem" title={w.tip} aria-label={w.tip}>
                <span className="text-[0.6875rem] font-bold tabular-nums">{w.value == null ? '' : `${w.value}%`}</span>
                <span className={cn('bar-stack', i === weeks.length - 1 && 'is-now')} style={{ height: `${(w.value ?? 0) * 1.3}px` }}>
                  {w.parts.map((p) => (
                    <i key={p.pillar ?? 'none'} style={{ ...pillarStyle(p.pillar), flexGrow: p.pct }} />
                  ))}
                </span>
              </span>
            ))}
          </div>
          <div className="flex gap-2 pt-1 text-[0.625rem] tabular-nums text-muted">
            {weeks.map((w) => (
              <span key={w.label} className="flex-1 text-center">
                {w.label}
              </span>
            ))}
          </div>
        </section>
      </div>
      <p className="m-0 text-xs text-muted">Percentual = marcações feitas ÷ esperadas até hoje (dias do hábito, ou a meta de vezes da semana/mês). Dias antes de o hábito ser criado não contam.</p>
    </div>
  )
}

function TotalDelta({ now, before }: { now: number; before: number }) {
  const d = now - before
  if (d === 0) return <span className="evo-delta is-same">igual</span>
  return <span className={cn('evo-delta', d > 0 ? 'is-up' : 'is-down')}>{d > 0 ? `+${d}` : `−${-d}`} {Math.abs(d) === 1 ? 'ponto' : 'pontos'} {d > 0 ? '▲' : '▼'}</span>
}

/** Escolher com qual período comparar: um dia, uma semana (qualquer dia dela), um mês ou um ano. */
function OtherPicker({ unit, value, today, onChange }: { unit: PeriodUnit; value: string; today: string; onChange: (iso: string) => void }) {
  if (unit === 'ano') {
    const y = Number(today.slice(0, 4))
    return (
      <select className="input input-sm w-auto" aria-label="Ano para comparar" value={value.slice(0, 4)} onChange={(e) => onChange(`${e.target.value}-01-01`)}>
        {Array.from({ length: 6 }, (_, i) => y - i).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    )
  }
  if (unit === 'mes')
    return <input type="month" className="input input-sm w-auto" aria-label="Mês para comparar" max={today.slice(0, 7)} value={value.slice(0, 7)} onChange={(e) => e.target.value && onChange(`${e.target.value}-01`)} />
  return <input type="date" className="input input-sm w-auto" aria-label={unit === 'dia' ? 'Dia para comparar' : 'Um dia da semana para comparar'} max={today} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
}

function legendOf(habits: Habit[]): (PillarKey | null)[] {
  const used = new Set(habits.map((h) => h.pillar ?? null))
  return [...PILLAR_KEYS.filter((k) => used.has(k)), ...(used.has(null) ? [null] : [])]
}
