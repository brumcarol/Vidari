import { GoodDays } from './GoodDays'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { addDaysISO, localDayOf, todayISO } from '@/lib/format'
import { JOURNEYS, journeyByKey } from './content/journeys'
import { REFLECTION_THEMES } from './content/reflections'
import { REVIEW_TYPES } from './content/tools'
import { chapterHref, dataList, useDiaryData, whenShort, type DiaryData } from './data'
import { emotionColor } from './emotion'
import { DiaryPage } from './ui'
import { toneAt } from '../common/tones'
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
          <MoodRiver entries={data.entries} />
          <ThenAndNow data={data} />
          <Milestones data={data} />
          <Timeline data={data} />
          <GoodDays />
          <HabitsAndMood entries={data.entries} />
        </>
      ) : (
        <Compare data={data} />
      )}
    </DiaryPage>
  )
}

const MONTH_ABBR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTH_NAME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** O rio das emoções: quantas vezes cada emoção apareceu nos registros de cada mês (as 5 mais registradas em 6 meses). */
function MoodRiver({ entries }: { entries: TherapyEntry[] }) {
  const { months, rows } = useMemo(() => {
    const now = todayISO()
    const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(Number(now.slice(0, 4)), Number(now.slice(5, 7)) - 6 + i, 1)).toISOString().slice(0, 7))
    const count = new Map<string, number[]>()
    for (const e of entries) {
      if (e.kind !== 'emocao') continue
      const i = months.indexOf(localDayOf(e.at).slice(0, 7))
      if (i < 0) continue
      for (const name of dataList(e, 'emotions')) {
        const r = count.get(name) ?? months.map(() => 0)
        r[i] = r[i]! + 1
        count.set(name, r)
      }
    }
    const sum = (r: number[]) => r.reduce((a, b) => a + b, 0)
    return { months, rows: [...count].sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 5) }
  }, [entries])
  const W = 600
  const H = 190
  const max = Math.max(1, ...months.map((_, i) => rows.reduce((s, r) => s + r[1][i]!, 0)))
  const k = (H - 14) / max
  let base = months.map((_, i) => (H - rows.reduce((s, r) => s + r[1][i]!, 0) * k) / 2)
  const x = (i: number) => (i * W) / 5
  const line = (ys: number[], back = false) => ys.map((y, i) => (i ? `C${x(back ? 5.5 - i : i - 0.5)} ${ys[i - 1]} ${x(back ? 5.5 - i : i - 0.5)} ${y} ${x(back ? 5 - i : i)} ${y}` : '')).join('')
  const bands = rows.map(([name, v]) => {
    const top = base
    const bottom = base.map((y, i) => y + v[i]! * k)
    base = bottom
    const rb = [...bottom].reverse()
    return { name, v, d: `M0 ${top[0]}${line(top)}L${W} ${rb[0]}${line(rb, true)}Z` }
  })
  return (
    <section className="dt-river" aria-label="As suas emoções, mês a mês">
      <header>
        <h2 className="dt-h2">As suas emoções, mês a mês</h2>
        <small>só o que você registrou</small>
      </header>
      {rows.length ? (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Emoções de ${MONTH_NAME[Number(months[0]!.slice(5)) - 1]} a ${MONTH_NAME[Number(months[5]!.slice(5)) - 1]}`}>
            {bands.map((b) => (
              <path key={b.name} d={b.d} fill={emotionColor(b.name)}>
                <title>{`${b.name}: ${b.v.map((n, i) => `${MONTH_ABBR[Number(months[i]!.slice(5)) - 1]} ${n}`).join(', ')}`}</title>
              </path>
            ))}
          </svg>
          <div className="dt-river-ms" aria-hidden>
            {months.map((m) => (
              <small key={m}>{MONTH_ABBR[Number(m.slice(5)) - 1]}</small>
            ))}
          </div>
          <ul>
            {rows.map(([name]) => (
              <li key={name}>
                <i style={{ background: emotionColor(name) }} aria-hidden />
                {name}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="m-0 text-sm text-muted">O rio se forma com os seus registros de emoção dos últimos 6 meses.</p>
      )}
    </section>
  )
}

/** A primeira e a última reflexão que ela escreveu, lado a lado (só quando há pelo menos duas, de dias diferentes). */
function ThenAndNow({ data }: { data: DiaryData }) {
  const list = data.entries.filter((e) => e.kind === 'reflexao' && e.body.trim()).sort((a, b) => a.at.localeCompare(b.at))
  const [first, now] = [list[0], list.at(-1)]
  if (!first || !now || localDayOf(first.at) === localDayOf(now.at)) return null
  const same = localDayOf(first.at).slice(0, 7) === localDayOf(now.at).slice(0, 7)
  const part = (e: TherapyEntry) => {
    const d = localDayOf(e.at)
    return (
      <div>
        <small>{same ? `Você em ${whenShort(e.at)}` : `Você em ${MONTH_NAME[Number(d.slice(5, 7)) - 1]}${d.slice(0, 4) === todayISO().slice(0, 4) ? '' : ` de ${d.slice(0, 4)}`}`}</small>
        <p>“{e.body.length > 240 ? `${e.body.slice(0, 240).trimEnd()}…` : e.body}”</p>
        {!!e.data?.q && <small>{String(e.data.q)}</small>}
      </div>
    )
  }
  return (
    <section className="dt-an" aria-label="Antes e agora">
      {part(first)}
      {part(now)}
    </section>
  )
}

/** Os marcos: a primeira jornada, a última descoberta, a última jornada concluída e os registros do ano. */
function Milestones({ data }: { data: DiaryData }) {
  const all = useMemo(() => timelineOf(data), [data])
  const year = todayISO().slice(0, 4)
  const n = data.entries.filter((e) => localDayOf(e.at).startsWith(year)).length
  const list = [
    all.filter((e) => e.type === 'jornada' && e.label === 'Jornada iniciada').at(-1),
    all.find((e) => e.type === 'descoberta'),
    all.find((e) => e.type === 'jornada' && e.label === 'Jornada concluída'),
  ].filter((e): e is TimelineEvent => !!e)
  if (!list.length && !n) return null
  return (
    <section className="dt-marks" aria-label="Marcos">
      {list.map((e, i) => (
        <Link key={e.id} to={e.to as never} search={e.search as never} style={{ '--c': toneAt([0, 3, 2][i]!) } as CSSProperties}>
          <small>{whenShort(e.at)}</small>
          <b>{e.type === 'descoberta' ? 'Guardou uma descoberta' : `${e.label === 'Jornada iniciada' ? 'Começou' : 'Concluiu'} “${e.sub}”`}</b>
        </Link>
      ))}
      {n > 0 && (
        <div style={{ '--c': toneAt(1) } as CSSProperties}>
          <small>{year}</small>
          <b>
            {n} {n === 1 ? 'registro' : 'registros'} no ano
          </b>
        </div>
      )}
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
    <section className="dt-river" aria-labelledby="dt-tl">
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
