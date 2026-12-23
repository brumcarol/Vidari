import { useMemo, useState, type CSSProperties } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, List, CalendarRange } from 'lucide-react'
import { dayText, inPeriod, MONTHS_LONG, MONTHS_SHORT, periodYears, type PeriodSel } from '@/domain/journal'
import { todayISO, weekOrder } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PeriodPicker } from '../common/PeriodPicker'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop } from '../common/Toolbar'
import { EMOTION_FIELDS } from '../diary/content/tools'
import { dataList, dataText } from '../diary/data'
import { useJournal } from './data'
import { DayLink, dayMood, JournalFrame, longDay, WEEKDAYS_SHORT } from './ui'

type V = 'calendar' | 'year' | 'list'
const OPTIONS: ViewOption<V>[] = [
  { id: 'calendar', label: 'Calendário', icon: CalendarDays, hint: 'um mês' },
  { id: 'year', label: 'Ano', icon: CalendarRange, hint: 'os 12 meses' },
  { id: 'list', label: 'Lista', icon: List, hint: 'os dias com o começo do texto' },
]
type St = 'todos' | 'completo' | 'parcial'
type Ex = '' | 'paginas' | 'emocional'
const EXTRAS: { value: Ex; label: string }[] = [
  { value: '', label: 'tudo' },
  { value: 'paginas', label: 'com páginas extras' },
  { value: 'emocional', label: 'com emocional' },
]

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const daysIn = (ym: string) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate()
const shiftMonth = (ym: string, d: number) => {
  const t = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + d, 1)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`
}

/** Diário › Arquivo: os dias escritos no calendário (mês, ano ou lista), com busca, período e filtros. */
export function JournalArchivePage() {
  const j = useJournal()
  const today = todayISO()
  const views = usePageViews<V>('diario-pessoal-arquivo', 'journal_days', OPTIONS, ['calendar', 'year', 'list'])
  const [view, setView] = useState<V | null>(null)
  const cur = view && views.enabled.includes(view) ? view : views.enabled[0]!
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState<PeriodSel>({})
  const [st, setSt] = useState<St>('todos')
  const [extra, setExtra] = useState<Ex>('')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))

  const texts = useMemo(() => {
    const m = new Map<string, string>()
    for (const d of j.written) {
      const rec = j.days.get(d)
      const parts = [rec ? dayText(rec) : '', ...(j.pages.get(d) ?? []).map((p) => `${p.title}\n${p.plain ?? ''}`), ...(j.emotions.get(d) ?? []).map((e) => [dataList(e, 'emotions').join(' '), e.body ?? '', ...EMOTION_FIELDS.map((f) => dataText(e, f.id))].join('\n'))]
      m.set(d, fold(parts.join('\n')))
    }
    return m
  }, [j])
  // tudo menos o “completo/parcial” (as contagens dos chips usam isto)
  const base = (d: string) => {
    if (!inPeriod(d, period)) return false
    if (q.trim() && !texts.get(d)?.includes(fold(q.trim()))) return false
    if (extra === 'paginas' && !j.pages.get(d)?.length) return false
    if (extra === 'emocional' && !j.emotions.get(d)?.length) return false
    return true
  }
  const baseList = j.written.filter(base)
  const isFull = (d: string) => j.statusOf(d).status === 'completo'
  const shown = baseList.filter((d) => st === 'todos' || (st === 'completo' ? isFull(d) : !isFull(d)))
  const shownSet = new Set(shown)
  const inMonth = shown.filter((d) => d.startsWith(month)).reverse()
  const years = periodYears(j.written, today)

  const cell = (d: string) => {
    const has = j.written.includes(d)
    const st = has ? j.statusOf(d).status : 'vazio'
    const mood = has && shownSet.has(d) ? dayMood(j.emotions.get(d)) : null
    const cls = cn('jn-cal-day', mood && 'has-mood', !mood && has && shownSet.has(d) && 'is-written', has && !shownSet.has(d) && 'is-dim', d === today && 'is-today')
    const label = `${longDay(d)}${has ? ` · ${st === 'vazio' ? 'só emocional ou páginas' : st}${j.pages.get(d)?.length ? ' · com páginas extras' : ''}${j.emotions.get(d)?.length ? ' · com emocional' : ''}` : ' · sem registro'}`
    return (
      <DayLink key={d} day={d} className={cls}>
        {mood && <i style={{ background: mood.color }} aria-hidden />}
        <span aria-hidden>{Number(d.slice(8))}</span>
        <em aria-hidden>
          {j.emotions.get(d)?.length ? <u className="is-e" /> : null}
          {Object.values(j.days.get(d)?.answers ?? {}).some((v) => v.a.trim()) ? <u className="is-q" /> : null}
          {j.days.get(d)?.freeText?.trim() ? <u className="is-l" /> : null}
        </em>
        <span className="sr-only">{label}</span>
      </DayLink>
    )
  }
  const monthGrid = (ym: string, mini = false) => {
    const first = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).getDay()
    const lead = weekOrder().indexOf(first)
    return (
      <div className={cn('jn-cal', mini && 'is-mini')}>
        {weekOrder().map((w) => (
          <b key={w} aria-hidden>
            {mini ? WEEKDAYS_SHORT[w]![0] : WEEKDAYS_SHORT[w]}
          </b>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`o${i}`} className="jn-cal-off" aria-hidden />
        ))}
        {Array.from({ length: daysIn(ym) }, (_, i) => cell(`${ym}-${String(i + 1).padStart(2, '0')}`))}
      </div>
    )
  }

  return (
    <JournalFrame pageKey="diario-pessoal-arquivo">
      {/* a barra padrão do site: abas + olho; chips com contagem + busca; filtros em pílula */}
      <ToolbarTop tabs={<ViewTabs options={OPTIONS} enabled={views.enabled} value={cur} onChange={setView} label="Jeito de ver o Arquivo" />}>
        <ViewsMenu pageLabel="Arquivo do Diário" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
      </ToolbarTop>
      <ToolbarRow>
        <CountChips<St>
          label="Dias"
          value={st}
          onChange={setSt}
          options={[
            { value: 'todos', label: 'Todos', n: baseList.length },
            { value: 'completo', label: 'Completos', n: baseList.filter(isFull).length },
            { value: 'parcial', label: 'Parciais', n: baseList.filter((d) => !isFull(d)).length },
          ]}
        />
        <input type="search" className="input input-sm jn-search ml-auto" placeholder="Buscar nas palavras do Diário" aria-label="Buscar nas palavras do Diário" value={q} onChange={(e) => setQ(e.target.value)} />
      </ToolbarRow>
      <ToolbarRow>
        <PeriodPicker value={period} onChange={setPeriod} years={years} />
        <PillSelect<Ex> label="Mostrar" value={extra} options={EXTRAS} onChange={setExtra} neutral="" />
      </ToolbarRow>
      <p className="m-0 text-sm text-muted" aria-live="polite">
        {shown.length} {shown.length === 1 ? 'dia encontrado' : 'dias encontrados'}
      </p>
      {cur === 'calendar' && (
        <div className="jn-arq">
        <section className="jn-cal-card" aria-label={`${MONTHS_LONG[Number(month.slice(5)) - 1]} de ${month.slice(0, 4)}`}>
          <div className="jn-cal-head">
            <button type="button" className="jn-round" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
              <ChevronLeft aria-hidden />
            </button>
            <h2 className="jn-h2">
              {MONTHS_LONG[Number(month.slice(5)) - 1]} <span>{month.slice(0, 4)}</span>
            </h2>
            <button type="button" className="jn-round" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mês seguinte">
              <ChevronRight aria-hidden />
            </button>
          </div>
          {monthGrid(month)}
          <Legend />
        </section>
        <section className="jn-arq-list" aria-label="Os dias deste mês">
          {!inMonth.length && <p className="m-0 text-muted">Nenhum dia escrito neste mês{j.written.length ? ' com estes filtros' : ''}.</p>}
          {inMonth.map((d) => (
            <DayLink key={d} day={d}>
              <b style={{ '--c': dayMood(j.emotions.get(d))?.color ?? 'var(--v-brand)' } as CSSProperties}>{Number(d.slice(8))}</b>
              <span>{j.days.get(d)?.title || dayText(j.days.get(d) ?? ({ answers: {} } as never)).split('\n')[0]?.slice(0, 90) || 'Só emocional ou páginas extras'}</span>
            </DayLink>
          ))}
        </section>
        </div>
      )}
      {cur === 'year' && (
        <section className="jn-cal-card" aria-label={`Ano ${year}`}>
          <div className="jn-cal-head">
            <button type="button" className="jn-round" onClick={() => setYear(String(Number(year) - 1))} aria-label="Ano anterior">
              <ChevronLeft aria-hidden />
            </button>
            <h2 className="jn-h2">{year}</h2>
            <button type="button" className="jn-round" onClick={() => setYear(String(Number(year) + 1))} aria-label="Ano seguinte">
              <ChevronRight aria-hidden />
            </button>
          </div>
          <div className="jn-year">
            {MONTHS_SHORT.map((m, i) => {
              const ym = `${year}-${String(i + 1).padStart(2, '0')}`
              return (
                <div key={m} className="jn-year-m">
                  <button type="button" className="jn-year-name" onClick={() => (setMonth(ym), setView('calendar'))}>
                    {MONTHS_LONG[i]} <small>{shown.filter((d) => d.startsWith(ym)).length || ''}</small>
                  </button>
                  {monthGrid(ym, true)}
                </div>
              )
            })}
          </div>
          <Legend />
        </section>
      )}
      {cur === 'list' && (
        <section className="flex flex-col gap-2" aria-label="Dias">
          {!shown.length && <p className="card m-0 p-4 text-sm text-muted">{j.written.length ? 'Nenhum dia com estes filtros.' : 'Os dias que você escrever aparecem aqui.'}</p>}
          {[...shown].reverse().map((d) => {
            const rec = j.days.get(d)
            const st = j.statusOf(d).status
            const line = rec ? (Object.values(rec.answers).find((v) => v.a.trim())?.a ?? rec.freeText ?? '') : ''
            return (
              <DayLink key={d} day={d} className="card jn-list-row">
                <span className={cn('jn-list-dot', st === 'completo' && 'is-full', st === 'parcial' && 'is-part')} aria-hidden />
                <span className="min-w-0 flex-1">
                  <b>{rec?.title || longDay(d)}</b>
                  <small>
                    {rec?.title ? `${longDay(d)} · ` : ''}
                    {st === 'vazio' ? 'só emocional ou páginas' : st}
                    {j.pages.get(d)?.length ? ` · ${j.pages.get(d)!.length} pág. extra` : ''}
                    {j.emotions.get(d)?.length ? ` · ${j.emotions.get(d)!.map((e) => dataList(e, 'emotions')[0]).filter(Boolean).join(', ')}` : ''}
                  </small>
                  {line && <span className="jn-list-line">{line.slice(0, 180)}</span>}
                </span>
              </DayLink>
            )
          })}
        </section>
      )}
    </JournalFrame>
  )
}

function Legend() {
  return (
    <p className="jn-leg">
      <span>a cor é a emoção do dia</span>
      <span>
        <i className="is-part" /> escrito, sem registro emocional
      </span>
      <span>
        <u className="is-e" /> emocional
      </span>
      <span>
        <u className="is-q" /> perguntas
      </span>
      <span>
        <u className="is-l" /> escrita livre
      </span>
    </p>
  )
}
