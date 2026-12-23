import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { addDaysISO, localDayOf, todayISO } from '@/lib/format'
import { JOURNEYS, journeyByKey } from './content/journeys'
import { REFLECTION_THEMES } from './content/reflections'
import { REVIEW_TYPES } from './content/tools'
import { chapterHref, dataList, useDiaryData, whenShort, type DiaryData } from './data'
import { DiaryPage } from './ui'
import { BookOpen, ChartGantt, Columns2, Feather, Heart, Lightbulb, Map as MapIcon, RotateCcw, Sparkles, Wrench, type LucideIcon } from 'lucide-react'
import { CountChips, PillSelect, ToolbarTop } from '../common/Toolbar'
import { ViewTabs, type ViewOption } from '../common/PageViews'
import { useCollection } from '@/data/hooks'
import type { Habit, HabitLog, TherapyEntry } from '@/domain/entities'
import { moodByHabit } from '@/domain/mood-habits'

/** Um acontecimento da linha do tempo (sem o texto das respostas: tocar abre o registro). */
export interface TimelineEvent {
  id: string
  at: string
  type: 'jornada' | 'capitulo' | 'integracao' | 'emocao' | 'reflexao' | 'descoberta' | 'revisao' | 'ferramenta'
  label: string
  sub: string
  to: string
  search?: Record<string, unknown>
}

const TYPES: { key: TimelineEvent['type'] | 'tudo'; label: string }[] = [
  { key: 'tudo', label: 'Tudo' },
  { key: 'jornada', label: 'Jornadas' },
  { key: 'capitulo', label: 'Capítulos' },
  { key: 'integracao', label: 'Integrações' },
  { key: 'reflexao', label: 'Reflexões' },
  { key: 'emocao', label: 'Registros emocionais' },
  { key: 'descoberta', label: 'Descobertas' },
  { key: 'revisao', label: 'Revisões' },
  { key: 'ferramenta', label: 'Ferramentas' },
]

const TOOL_LABEL: Record<string, string> = { gatilho: 'Mapa dos meus gatilhos', padrao: 'Identificando meus padrões', estrategia: 'Caixa de ferramentas', inventario: 'Meu inventário pessoal' }

export function timelineOf(data: Pick<DiaryData, 'journeys' | 'sessions' | 'entries'>): TimelineEvent[] {
  const out: TimelineEvent[] = []
  for (const j of data.journeys) {
    const m = journeyByKey(j.journey)
    if (!m) continue
    out.push({ id: `${j.id}:i`, at: j.startedAt, type: 'jornada', label: 'Jornada iniciada', sub: m.title, to: '/palavras/diario/jornadas', search: { j: m.key } })
    if (j.completedAt) out.push({ id: `${j.id}:c`, at: j.completedAt, type: 'jornada', label: 'Jornada concluída', sub: m.title, to: '/palavras/diario/jornadas', search: { j: m.key } })
  }
  for (const s of data.sessions) {
    const m = journeyByKey(s.journey)
    if (!m || s.status !== 'concluida' || !s.completedAt) continue
    const integ = s.chapter === 0
    out.push({
      id: s.id,
      at: s.completedAt,
      type: integ ? 'integracao' : 'capitulo',
      label: integ ? 'Integração da jornada' : s.round > 1 ? `Capítulo feito de novo (${s.round}ª vez)` : 'Capítulo concluído',
      sub: integ ? m.title : `${m.title} › ${m.chapters[s.chapter - 1] ?? ''}`,
      to: chapterHref(m.key, s.chapter),
      search: { rodada: s.round },
    })
  }
  for (const e of data.entries) {
    const open = { to: '/palavras/diario/arquivo', search: { abrir: e.id } }
    if (e.kind === 'emocao') out.push({ id: e.id, at: e.at, type: 'emocao', label: 'Registro emocional', sub: dataList(e, 'emotions').join(', '), ...open })
    else if (e.kind === 'reflexao') out.push({ id: e.id, at: e.at, type: 'reflexao', label: 'Reflexão diária', sub: e.title ?? '', ...open })
    else if (e.kind === 'descoberta') out.push({ id: e.id, at: e.at, type: 'descoberta', label: 'Descoberta salva', sub: e.title || 'sem título', ...open })
    else if (e.kind === 'revisao') out.push({ id: e.id, at: e.at, type: 'revisao', label: `Revisão ${REVIEW_TYPES.find((r) => r.key === e.data?.type)?.label.toLowerCase() ?? ''}`.trim(), sub: e.title ?? '', ...open })
    else out.push({ id: e.id, at: e.createdAt, type: 'ferramenta', label: TOOL_LABEL[e.kind] ?? 'Ferramenta', sub: e.kind === 'inventario' || e.kind === 'estrategia' ? 'item novo' : 'registro novo', ...open })
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}

const PERIODS = [
  { key: '7', label: 'Últimos 7 dias', days: 7 },
  { key: '30', label: 'Este mês (30 dias)', days: 30 },
  { key: '90', label: 'Últimos 3 meses', days: 90 },
  { key: '365', label: 'Último ano', days: 365 },
  { key: 'tudo', label: 'Desde o começo', days: 0 },
] as const

const EVO_TABS: ViewOption[] = [
  { id: 'timeline', label: 'Linha do tempo', icon: ChartGantt },
  { id: 'history', label: 'Antes e agora', icon: Columns2 },
]
const TYPE_ICON: Record<TimelineEvent['type'], LucideIcon> = { jornada: MapIcon, capitulo: BookOpen, integracao: Sparkles, emocao: Heart, reflexao: Feather, descoberta: Lightbulb, revisao: RotateCcw, ferramenta: Wrench }
const MONTH_FMT = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

/** Diário › Minha evolução: linha do tempo e antes × agora, sem interpretação. */
export function EvolutionPage() {
  const data = useDiaryData()
  const [tab, setTab] = useState<'timeline' | 'history'>('timeline')
  return (
    <DiaryPage pageKey="diario-evolucao" wide>
      <ToolbarTop tabs={<ViewTabs label="Minha evolução" options={EVO_TABS} enabled={['timeline', 'history']} value={tab} onChange={setTab} />} />
      {tab === 'timeline' ? (
        <>
          <ThenAndNow data={data} />
          <Timeline data={data} />
          <HabitsAndMood entries={data.entries} />
        </>
      ) : (
        <Compare data={data} />
      )}
    </DiaryPage>
  )
}

/** No topo: a primeira e a última reflexão que ela escreveu, lado a lado (só quando há pelo menos duas, de dias diferentes). */
function ThenAndNow({ data }: { data: DiaryData }) {
  const list = data.entries.filter((e) => e.kind === 'reflexao' && e.body.trim()).sort((a, b) => a.at.localeCompare(b.at))
  const [first, now] = [list[0], list.at(-1)]
  if (!first || !now || localDayOf(first.at) === localDayOf(now.at)) return null
  const part = (e: TherapyEntry) => (
    <div>
      <small>{whenShort(e.at)}, você escreveu</small>
      <p>“{e.body.length > 240 ? `${e.body.slice(0, 240).trimEnd()}…` : e.body}”</p>
      {!!e.data?.q && <small>{String(e.data.q)}</small>}
    </div>
  )
  return (
    <section className="dt-an" aria-label="Antes e agora">
      {part(first)}
      {part(now)}
    </section>
  )
}

function Timeline({ data }: { data: DiaryData }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['key']>('30')
  const [type, setType] = useState<TimelineEvent['type'] | 'tudo'>('tudo')
  const [limit, setLimit] = useState(40)
  const all = useMemo(() => timelineOf(data), [data])
  const days = PERIODS.find((p) => p.key === period)!.days
  const from = days ? addDaysISO(todayISO(), -(days - 1)) : ''
  const list = all.filter((e) => (!from || localDayOf(e.at) >= from) && (type === 'tudo' || e.type === type))
  // agrupada por mês (o mais novo em cima)
  const months: { key: string; label: string; items: TimelineEvent[] }[] = []
  for (const e of list.slice(0, limit)) {
    const key = localDayOf(e.at).slice(0, 7)
    let g = months.find((x) => x.key === key)
    if (!g) {
      const l = MONTH_FMT.format(new Date(`${key}-15T12:00:00`))
      months.push((g = { key, label: l.charAt(0).toUpperCase() + l.slice(1), items: [] }))
    }
    g.items.push(e)
  }
  return (
    <section className="flex flex-col gap-3" aria-labelledby="dt-tl">
      <h2 id="dt-tl" className="dt-h2">
        Linha do tempo do Diário
      </h2>
      <div className="filter-bar" role="group" aria-label="Filtrar a linha do tempo">
        <PillSelect label="Período" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.key, label: p.label.toLowerCase() }))} />
        <PillSelect label="Tipo" value={type} neutral="tudo" onChange={setType} options={TYPES.map((t) => ({ value: t.key, label: t.label.toLowerCase() }))} />
      </div>
      {list.length ? (
        months.map((m) => (
          <section key={m.key} className="dt-tl-month" aria-label={m.label}>
            <h3 className="dt-tl-mh">{m.label}</h3>
            <ol className="dt-timeline">
              {m.items.map((e) => {
                const I = TYPE_ICON[e.type]
                return (
                  <li key={e.id} className={`is-${e.type}`}>
                    <span className="dt-tl-when">{whenShort(e.at)}</span>
                    <span className="dt-tl-ico" aria-hidden>
                      <I />
                    </span>
                    <Link to={e.to as never} search={e.search as never}>
                      <b>{e.label}</b>
                      {e.sub && <span>{e.sub}</span>}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </section>
        ))
      ) : (
        <p className="m-0 text-sm text-muted">{all.length ? 'Nada neste período ou tipo.' : 'A linha do tempo começa quando você inicia uma jornada, faz uma reflexão ou um registro.'}</p>
      )}
      {list.length > limit && (
        <button type="button" className="pm-linkbtn self-start" onClick={() => setLimit((l) => l + 40)}>
          Ver mais
        </button>
      )}
      <span className="dt-hint">Só o que acontece aqui no Diário. Sem o texto das respostas na linha do tempo: tocar abre o registro.</span>
    </section>
  )
}

type Side = { label: string; text: string }

/** Antes e agora: a mesma pergunta em rodadas diferentes de um capítulo, ou reflexões do mesmo tema. */
function Compare({ data }: { data: DiaryData }) {
  const [mode, setMode] = useState<'capitulo' | 'reflexao'>('capitulo')
  // capítulos com mais de uma rodada
  const multi = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of data.sessions) if (s.chapter > 0) m.set(`${s.journey}|${s.chapter}`, (m.get(`${s.journey}|${s.chapter}`) ?? 0) + 1)
    return [...m.entries()].filter(([, n]) => n > 1).map(([k]) => k)
  }, [data.sessions])
  const [chap, setChap] = useState('')
  const [qid, setQid] = useState('')
  const [a, setA] = useState(0)
  const [b, setB] = useState(1)
  const [theme, setTheme] = useState('')
  const chapKey = chap || multi[0] || ''
  const [jk, cn] = chapKey.split('|') as [string, string]
  const rounds = data.sessions.filter((s) => s.journey === jk && s.chapter === Number(cn)).sort((x, y) => x.round - y.round)
  const qs = useMemo(() => {
    const seen = new Map<string, string>()
    for (const r of rounds) for (const [id, ans] of Object.entries(r.answers ?? {})) if (!seen.has(id)) seen.set(id, ans.q)
    return [...seen.entries()]
  }, [rounds])
  const q = qid && qs.some(([id]) => id === qid) ? qid : (qs[0]?.[0] ?? '')
  const ra = rounds[Math.min(a, rounds.length - 1)]
  const rb = rounds[Math.min(b, rounds.length - 1)]
  const reflections = data.entries.filter((e) => e.kind === 'reflexao' && (!theme || e.data?.theme === theme)).sort((x, y) => (x.day ?? '').localeCompare(y.day ?? ''))
  const [fa, setFa] = useState('')
  const [fb, setFb] = useState('')
  const left: Side | null =
    mode === 'capitulo'
      ? ra ? { label: `${ra.round}ª vez · ${whenShort(ra.completedAt ?? ra.lastAt)}`, text: ra.answers?.[q]?.a ?? '' } : null
      : (() => {
          const e = reflections.find((r) => r.id === fa) ?? reflections[0]
          return e ? { label: `${whenShort(e.at)} · ${String(e.data?.q ?? '')}`, text: e.body } : null
        })()
  const right: Side | null =
    mode === 'capitulo'
      ? rb ? { label: `${rb.round}ª vez · ${whenShort(rb.completedAt ?? rb.lastAt)}`, text: rb.answers?.[q]?.a ?? '' } : null
      : (() => {
          const e = reflections.find((r) => r.id === fb) ?? reflections[reflections.length - 1]
          return e ? { label: `${whenShort(e.at)} · ${String(e.data?.q ?? '')}`, text: e.body } : null
        })()
  const name = (k: string) => {
    const [j, c] = k.split('|') as [string, string]
    const m = JOURNEYS.find((x) => x.key === j)
    return m ? `${m.title} › ${m.chapters[Number(c) - 1] ?? ''}` : k
  }
  return (
    <section className="card dt-form" aria-labelledby="dt-cmp">
      <h2 id="dt-cmp" className="dt-h2">
        Antes e agora
      </h2>
      <div className="filter-bar" role="group" aria-label="O que comparar">
        <CountChips
          label="Comparar"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'capitulo', label: 'Capítulo feito de novo' },
            { value: 'reflexao', label: 'Reflexões do mesmo tema' },
          ]}
        />
      </div>
      {mode === 'capitulo' ? (
        multi.length ? (
          <div className="filter-bar" role="group" aria-label="Escolher o capítulo">
            <PillSelect label="Capítulo" value={chapKey} onChange={(v) => (setChap(v), setQid(''), setA(0), setB(1))} options={multi.map((k) => ({ value: k, label: name(k) }))} />
            <PillSelect label="Pergunta" value={q} onChange={setQid} options={qs.map(([id, text]) => ({ value: id, label: text }))} />
            <PillSelect label="Antes" value={String(a)} onChange={(v) => setA(Number(v))} options={rounds.map((r, i) => ({ value: String(i), label: `${r.round}ª vez` }))} />
            <PillSelect label="Agora" value={String(b)} onChange={(v) => setB(Number(v))} options={rounds.map((r, i) => ({ value: String(i), label: `${r.round}ª vez` }))} />
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Quando você fizer um capítulo de novo (botão “Fazer de novo” no fim de um capítulo concluído), as respostas das duas vezes aparecem aqui lado a lado.</p>
        )
      ) : (
        <div className="filter-bar" role="group" aria-label="Escolher as reflexões">
          <PillSelect label="Tema" value={theme} neutral="" onChange={(v) => (setTheme(v), setFa(''), setFb(''))} options={[{ value: '', label: 'todos' }, ...REFLECTION_THEMES.map((t) => ({ value: t.key, label: t.label }))]} />
          {reflections.length > 1 ? (
            <>
              <PillSelect label="Antes" value={fa || reflections[0]!.id} onChange={setFa} options={reflections.map((r) => ({ value: r.id, label: `${r.day?.split('-').reverse().join('/')} · ${r.title}` }))} />
              <PillSelect label="Agora" value={fb || reflections[reflections.length - 1]!.id} onChange={setFb} options={reflections.map((r) => ({ value: r.id, label: `${r.day?.split('-').reverse().join('/')} · ${r.title}` }))} />
            </>
          ) : (
            <p className="m-0 text-sm text-muted">São precisas pelo menos duas reflexões{theme ? ' deste tema' : ''} para comparar.</p>
          )}
        </div>
      )}
      {left && right && (mode === 'reflexao' ? reflections.length > 1 : multi.length > 0) && (
        <div className="dt-an">
          {[
            ['Antes', left],
            ['Agora', right],
          ].map(([k, s]) => (
            <div key={k as string}>
              <small>
                {k as string} · {(s as Side).label}
              </small>
              <p className="whitespace-pre-wrap">{(s as Side).text || '(sem resposta)'}</p>
            </div>
          ))}
        </div>
      )}
      <span className="dt-hint">A resposta antiga nunca é apagada. O app não diz o que mudou: quem percebe é você.</span>
    </section>
  )
}

/** Hábitos e emoções (16/12, M5): a intensidade média nos dias em que fez cada hábito e nos que não fez, nos últimos 90 dias. Sem interpretação. */
function HabitsAndMood({ entries }: { entries: TherapyEntry[] }) {
  const habits = useCollection('habits').data ?? EMPTY_H
  const logs = useCollection('habit_logs').data ?? EMPTY_L
  const to = todayISO()
  const from = addDaysISO(to, -89)
  const rows = useMemo(() => moodByHabit(entries, habits, logs, from, to), [entries, habits, logs, from, to])
  return (
    <section className="card dt-form" aria-labelledby="dt-hm">
      <h2 id="dt-hm" className="dt-h2">
        Hábitos e emoções
      </h2>
      <p className="m-0 text-sm text-muted">Nos últimos 90 dias, a intensidade média das suas emoções (de 1 a 10) nos dias em que você fez cada hábito e nos dias em que não fez. São só os seus números, não uma conclusão.</p>
      {rows.length ? (
        <table className="dt-table">
          <thead>
            <tr>
              <th scope="col">Hábito</th>
              <th scope="col">Dias que fez</th>
              <th scope="col">Dias que não fez</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.habitId}>
                <th scope="row">{r.name}</th>
                <td>
                  {String(r.withAvg).replace('.', ',')} <small className="text-muted">({r.withDays} dias)</small>
                </td>
                <td>
                  {String(r.withoutAvg).replace('.', ',')} <small className="text-muted">({r.withoutDays} dias)</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="m-0 text-sm text-muted">Aparece quando houver pelo menos 5 dias com registro emocional (com intensidade) em que você fez um hábito e 5 em que não fez.</p>
      )}
    </section>
  )
}
const EMPTY_H: Habit[] = []
const EMPTY_L: HabitLog[] = []
