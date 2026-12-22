import { useState, type CSSProperties } from 'react'
import { MoodWeatherList } from '../weather/JournalWeather'
import { inPeriod, isAllTime, MONTHS_LONG, MONTHS_SHORT, periodLabel, periodYears, type PeriodSel } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { PeriodPicker } from '../common/PeriodPicker'
import { PillSelect } from '../common/Toolbar'
import { emotionColor } from '../diary/emotion'
import { dataList } from '../diary/data'
import { useJournal } from './data'
import { DayLink, dayMonthLong, JournalFrame } from './ui'

type J = ReturnType<typeof useJournal>

/** Os números de um período: só o que foi escrito, sem interpretação. */
function summary(j: J, sel: PeriodSel) {
  const days = j.written.filter((d) => inPeriod(d, sel))
  const st = days.map((d) => j.statusOf(d).status)
  const emos = days.flatMap((d) => j.emotions.get(d) ?? [])
  const count = new Map<string, number>()
  for (const e of emos) for (const x of dataList(e, 'emotions')) count.set(x, (count.get(x) ?? 0) + 1)
  const perMonth = new Map<string, number>()
  for (const d of days) perMonth.set(d.slice(0, 7), (perMonth.get(d.slice(0, 7)) ?? 0) + 1)
  return {
    days,
    written: days.length,
    full: st.filter((s) => s === 'completo').length,
    partial: st.filter((s) => s === 'parcial').length,
    pages: days.reduce((s, d) => s + (j.pages.get(d)?.length ?? 0), 0),
    emotional: emos.length,
    emotions: [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')),
    perMonth,
  }
}

/** Trechos dela, por categoria (as respostas como foram escritas). */
const WORD_GROUPS = [
  { cat: 'acontecimentos', label: 'Acontecimentos e momentos' },
  { cat: 'conquistas', label: 'Conquistas e gratidão' },
  { cat: 'pensamentos', label: 'Aprendizados e reflexões' },
  { cat: 'encerramento', label: 'O que quis levar dos dias' },
]

const TABS = [
  { id: 'mes', label: 'Mês' },
  { id: 'ano', label: 'Ano' },
  { id: 'comparar', label: 'Comparar' },
] as const

/** Diário › Retrospectiva: o mês, o ano e comparações, só com os registros dela. */
export function RetroPage() {
  const j = useJournal()
  const today = todayISO()
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('mes')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const years = periodYears(j.written, today)
  const [a, setA] = useState<PeriodSel>({ [String(Number(today.slice(0, 4)) - 1)]: [] })
  const [b, setB] = useState<PeriodSel>({ [today.slice(0, 4)]: [] })
  const sel: PeriodSel = tab === 'mes' ? { [month.slice(0, 4)]: [Number(month.slice(5))] } : { [year]: [] }
  const s = summary(j, sel)
  return (
    <JournalFrame pageKey="diario-pessoal-retrospectiva">
      <div className="flex flex-wrap items-center gap-2">
        <div className="jn-tabs" role="tablist" aria-label="Retrospectiva">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="jn-tab" onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        {/* mês e ano no formato dos outros filtros do site (pílula com ⌄) */}
        {tab === 'mes' && <PillSelect label="Mês" value={month} onChange={setMonth} options={[...years].sort().reverse().flatMap((y) => MONTHS_LONG.map((m, i) => ({ value: `${y}-${String(i + 1).padStart(2, '0')}`, label: `${m} de ${y}` })))} />}
        {tab === 'ano' && <PillSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />}
      </div>
      <p className="m-0 text-sm text-muted">Feita só com o que você escreveu: contagens e os seus próprios trechos, sem interpretações.</p>
      {tab !== 'comparar' ? (
        <>
          <h2 className="jn-h2 is-big">{tab === 'mes' ? `${MONTHS_LONG[Number(month.slice(5)) - 1]} de ${month.slice(0, 4)}` : year}</h2>
          <div className="jn-tiles">
            <Tile n={s.written} label="dias escritos" hl />
            <Tile n={s.full} label="dias completos" />
            <Tile n={s.partial} label="dias parciais" />
            <Tile n={s.pages} label="páginas extras" />
            <Tile n={s.emotional} label="registros emocionais" />
          </div>
          <div className="jn-retro-grid">
            {tab === 'ano' && (
              <section className="card jn-side" aria-label="Dias escritos por mês">
                <h3 className="jn-h3">Dias escritos por mês</h3>
                <MonthBars year={year} perMonth={s.perMonth} />
                {s.perMonth.size > 0 && (
                  <p className="m-0 text-sm text-muted">
                    Mês com mais registros: {[...s.perMonth.entries()].sort((x, y) => y[1] - x[1]).slice(0, 1).map(([m, n]) => `${MONTHS_LONG[Number(m.slice(5)) - 1]} (${n})`)}
                  </p>
                )}
              </section>
            )}
            <section className="card jn-side" aria-label="Emoções mais registradas">
              <h3 className="jn-h3">Emoções mais registradas</h3>
              <EmotionBars list={s.emotions} />
            </section>
            <section className="card jn-side" aria-label="Humor e clima">
              <h3 className="jn-h3">Humor e clima</h3>
              <MoodWeatherList j={j} days={s.days} />
            </section>
          </div>
          <Words j={j} days={s.days} />
        </>
      ) : (
        <Compare j={j} years={years} a={a} b={b} setA={setA} setB={setB} />
      )}
    </JournalFrame>
  )
}

function Tile({ n, label, hl }: { n: number; label: string; hl?: boolean }) {
  return (
    <div className={hl ? 'jn-tile is-hl' : 'jn-tile'}>
      <b>{n}</b>
      <small>{label}</small>
    </div>
  )
}

function MonthBars({ year, perMonth }: { year: string; perMonth: Map<string, number> }) {
  const vals = MONTHS_SHORT.map((_, i) => perMonth.get(`${year}-${String(i + 1).padStart(2, '0')}`) ?? 0)
  const top = Math.max(1, ...vals)
  return (
    <div className="jn-cols" role="img" aria-label={MONTHS_SHORT.map((m, i) => `${m}: ${vals[i]}`).join(', ')}>
      {MONTHS_SHORT.map((m, i) => (
        <div key={m} title={`${MONTHS_LONG[i]}: ${vals[i]} ${vals[i] === 1 ? 'dia' : 'dias'}`}>
          <small>{vals[i] || ''}</small>
          <i style={{ height: `${(vals[i]! / top) * 100}%` }} />
          <span>{m}</span>
        </div>
      ))}
    </div>
  )
}

function EmotionBars({ list }: { list: [string, number][] }) {
  if (!list.length) return <p className="m-0 text-sm text-muted">Nenhum registro emocional neste período.</p>
  const top = Math.max(1, ...list.map((x) => x[1]))
  return (
    <div className="jn-bars">
      {list.slice(0, 8).map(([k, v]) => (
        <div key={k} style={{ '--c': emotionColor(k) } as CSSProperties}>
          <span>{k}</span>
          <i>
            <s style={{ width: `${(v / top) * 100}%` }} />
          </i>
          <b>{v}</b>
        </div>
      ))}
    </div>
  )
}

function Words({ j, days }: { j: J; days: string[] }) {
  const groups = WORD_GROUPS.map((g) => ({
    ...g,
    items: days.flatMap((d) => Object.values(j.days.get(d)?.answers ?? {}).filter((v) => v.c === g.cat && v.a.trim()).map((v) => ({ d, q: v.q, a: v.a }))).slice(-6).reverse(),
  })).filter((g) => g.items.length)
  if (!groups.length) return null
  return (
    <section aria-label="Nas suas palavras" className="flex flex-col gap-3">
      <h3 className="jn-h2">Nas suas palavras</h3>
      <div className="jn-words">
        {groups.map((g) => (
          <div key={g.cat} className="jn-paper jn-words-g">
            <span className="jn-kicker">{g.label.toUpperCase()}</span>
            {g.items.map((x, i) => (
              <blockquote key={i} className="jn-quote">
                {x.a.length > 280 ? `${x.a.slice(0, 280)}…` : x.a}
                <small>
                  <DayLink day={x.d}>{dayMonthLong(x.d)}</DayLink> · {x.q}
                </small>
              </blockquote>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

function Compare({ j, years, a, b, setA, setB }: { j: J; years: string[]; a: PeriodSel; b: PeriodSel; setA: (v: PeriodSel) => void; setB: (v: PeriodSel) => void }) {
  const sa = summary(j, a)
  const sb = summary(j, b)
  const rows: [string, number, number][] = [
    ['Dias escritos', sa.written, sb.written],
    ['Dias completos', sa.full, sb.full],
    ['Dias parciais', sa.partial, sb.partial],
    ['Páginas extras', sa.pages, sb.pages],
    ['Registros emocionais', sa.emotional, sb.emotional],
  ]
  return (
    <section className="card jn-side" aria-label="Comparar dois períodos">
      <p className="m-0 text-sm text-muted">Escolha dois períodos (meses de anos diferentes, dois anos, o que quiser).</p>
      <div className="flex flex-wrap gap-2">
        <PeriodPicker label="Período A" value={a} onChange={setA} years={years} />
        <PeriodPicker label="Período B" value={b} onChange={setB} years={years} />
      </div>
      <table className="jn-cmp">
        <caption className="sr-only">Comparação</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">O quê</span>
            </th>
            <th scope="col">A · {isAllTime(a) ? 'tudo' : periodLabel(a)}</th>
            <th scope="col">B · {isAllTime(b) ? 'tudo' : periodLabel(b)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, x, y]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>
                <span className="jn-cmp-bar is-a" style={{ width: `${(x / Math.max(1, x, y)) * 100}%` }} aria-hidden />
                <b>{x}</b>
              </td>
              <td>
                <span className="jn-cmp-bar is-b" style={{ width: `${(y / Math.max(1, x, y)) * 100}%` }} aria-hidden />
                <b>{y}</b>
              </td>
            </tr>
          ))}
          <tr>
            <th scope="row">Emoção mais registrada</th>
            <td>{sa.emotions[0]?.[0] ?? '—'}</td>
            <td>{sb.emotions[0]?.[0] ?? '—'}</td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}
