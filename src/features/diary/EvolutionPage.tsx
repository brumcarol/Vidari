import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { addDaysISO, localDayOf, todayISO } from '@/lib/format'
import { JOURNEYS, journeyByKey } from './content/journeys'
import { REFLECTION_THEMES } from './content/reflections'
import { REVIEW_TYPES } from './content/tools'
import { chapterHref, dataList, useDiaryData, whenShort, type DiaryData } from './data'
import { DiaryPage } from './ui'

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

/** Diário › Minha evolução: linha do tempo e antes × agora, sem interpretação. */
export function EvolutionPage() {
  const data = useDiaryData()
  return (
    <DiaryPage pageKey="diario-evolucao" wide>
      <div className="dt-two is-even">
        <Timeline data={data} />
        <Compare data={data} />
      </div>
    </DiaryPage>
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
  return (
    <section className="card dt-form" aria-labelledby="dt-tl">
      <h2 id="dt-tl" className="dt-h2">
        Linha do tempo do Diário
      </h2>
      <div className="filter-bar" role="group" aria-label="Filtrar a linha do tempo">
        <select className="input input-sm" aria-label="Período" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
          {PERIODS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <select className="input input-sm" aria-label="Tipo" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          {TYPES.map((t) => (
            <option key={t.key} value={t.key}>
              Tipo: {t.label.toLowerCase()}
            </option>
          ))}
        </select>
      </div>
      {list.length ? (
        <ol className="dt-timeline">
          {list.slice(0, limit).map((e) => (
            <li key={e.id} className={`is-${e.type}`}>
              <span className="dt-tl-when">{whenShort(e.at)}</span>
              <i aria-hidden />
              <Link to={e.to as never} search={e.search as never}>
                <b>{e.label}</b>
                {e.sub && <span>{e.sub}</span>}
              </Link>
            </li>
          ))}
        </ol>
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
        <button type="button" className="chip" aria-pressed={mode === 'capitulo'} onClick={() => setMode('capitulo')}>
          Capítulo feito de novo
        </button>
        <button type="button" className="chip" aria-pressed={mode === 'reflexao'} onClick={() => setMode('reflexao')}>
          Reflexões do mesmo tema
        </button>
      </div>
      {mode === 'capitulo' ? (
        multi.length ? (
          <div className="dt-grid2">
            <label className="dt-field is-wide">
              <span className="dt-label">Capítulo</span>
              <select className="input input-sm" value={chapKey} onChange={(e) => (setChap(e.target.value), setQid(''), setA(0), setB(1))}>
                {multi.map((k) => (
                  <option key={k} value={k}>
                    {name(k)}
                  </option>
                ))}
              </select>
            </label>
            <label className="dt-field is-wide">
              <span className="dt-label">Pergunta</span>
              <select className="input input-sm" value={q} onChange={(e) => setQid(e.target.value)}>
                {qs.map(([id, text]) => (
                  <option key={id} value={id}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label className="dt-field">
              <span className="dt-label">Antes</span>
              <select className="input input-sm" value={a} onChange={(e) => setA(Number(e.target.value))}>
                {rounds.map((r, i) => (
                  <option key={r.id} value={i}>
                    {r.round}ª vez
                  </option>
                ))}
              </select>
            </label>
            <label className="dt-field">
              <span className="dt-label">Agora</span>
              <select className="input input-sm" value={b} onChange={(e) => setB(Number(e.target.value))}>
                {rounds.map((r, i) => (
                  <option key={r.id} value={i}>
                    {r.round}ª vez
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Quando você fizer um capítulo de novo (botão “Fazer de novo” no fim de um capítulo concluído), as respostas das duas vezes aparecem aqui lado a lado.</p>
        )
      ) : (
        <div className="dt-grid2">
          <label className="dt-field is-wide">
            <span className="dt-label">Tema</span>
            <select className="input input-sm" value={theme} onChange={(e) => (setTheme(e.target.value), setFa(''), setFb(''))}>
              <option value="">Todos os temas</option>
              {REFLECTION_THEMES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {reflections.length > 1 ? (
            <>
              <label className="dt-field">
                <span className="dt-label">Antes</span>
                <select className="input input-sm" value={fa || reflections[0]!.id} onChange={(e) => setFa(e.target.value)}>
                  {reflections.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.day?.split('-').reverse().join('/')} · {r.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="dt-field">
                <span className="dt-label">Agora</span>
                <select className="input input-sm" value={fb || reflections[reflections.length - 1]!.id} onChange={(e) => setFb(e.target.value)}>
                  {reflections.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.day?.split('-').reverse().join('/')} · {r.title}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <p className="is-wide m-0 text-sm text-muted">São precisas pelo menos duas reflexões{theme ? ' deste tema' : ''} para comparar.</p>
          )}
        </div>
      )}
      {left && right && (mode === 'reflexao' ? reflections.length > 1 : multi.length > 0) && (
        <div className="dt-compare">
          {[
            ['Antes', left],
            ['Agora', right],
          ].map(([k, s]) => (
            <div key={k as string}>
              <span className="dt-eyebrow">
                {k as string} · {(s as Side).label}
              </span>
              <p className="dt-book m-0 whitespace-pre-wrap">{(s as Side).text || <span className="text-muted">(sem resposta)</span>}</p>
            </div>
          ))}
        </div>
      )}
      <span className="dt-hint">A resposta antiga nunca é apagada. O app não diz o que mudou: quem percebe é você.</span>
    </section>
  )
}
