import { useDiaryMirror } from './useDiaryMirror'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import type { TherapyEntry } from '@/domain/entities'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { addDaysISO, localDayOf, todayISO } from '@/lib/format'
import { reflectionOf } from './content/reflections'
import { EMOTION_FIELD_SHORT, EMOTION_FIELDS } from './content/tools'
import { dataList, dataText, useDiaryData, useEntrySaver, whenShort } from './data'
import { strongestByDay } from './emotion'
import { EmotionInCalendarToggle } from './DayEmotion'
import { AutoArea, DiaryPage, EmotionPicker, emotionColor, IntensityPicker, useDeleteEntry } from './ui'
import { PillSelect } from '../common/Toolbar'
import { cn } from '@/lib/cn'

const PERIODS = [
  { key: '7', label: 'Últimos 7 dias', days: 7 },
  { key: '30', label: 'Últimos 30 dias', days: 30 },
  { key: '90', label: 'Últimos 3 meses', days: 90 },
  { key: '365', label: 'Último ano', days: 365 },
  { key: 'tudo', label: 'Desde o começo', days: 0 },
] as const

/** Diário › Diário emocional: registrar o que sente, a reflexão do dia e o histórico (sem interpretação). */
export function EmotionalPage() {
  const data = useDiaryData()
  const [editing, setEditing] = useState<TherapyEntry | null>(null)
  useEffect(() => {
    if (location.hash === '#reflexao') document.getElementById('reflexao')?.scrollIntoView({ block: 'start' })
  }, [])
  return (
    <DiaryPage pageKey="diario-emocional" wide>
      <EmotionForm key={editing?.id ?? 'novo'} entry={editing} onDone={() => setEditing(null)} />
      <section className="dt-mbox flex flex-col gap-3" aria-label="O seu mês">
        <div className="pm-tt">
          <h2>O seu mês</h2>
          <span>a cor é a emoção principal</span>
        </div>
        <MonthSquares entries={data.entries.filter((e) => e.kind === 'emocao')} />
      </section>
      <ReflectionCard entries={data.entries} />
      <History entries={data.entries} onEdit={setEditing} />
      <EmotionInCalendarToggle />
    </DiaryPage>
  )
}

/** Data e hora local (AAAA-MM-DDTHH:MM) para o campo de data e hora. */
const localInput = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** A intensidade de cada emoção de um registro (os antigos só têm uma: vale para a principal). */
export function levelsOf(e: TherapyEntry): Record<string, number> {
  const raw = e.data?.levels
  const out: Record<string, number> = {}
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (Number(v) > 0) out[k] = Number(v)
  const first = dataList(e, 'emotions')[0]
  if (first && !out[first] && Number(e.data?.intensity) > 0) out[first] = Number(e.data?.intensity)
  return out
}

/**
 * Registrar o que sente (o mesmo registro aparece aqui e no Diário › Meu emocional).
 * A primeira emoção é a principal; cada emoção pode ter a sua intensidade (a da principal fica em `intensity`, como antes).
 */
export function EmotionForm({ entry, onDone, defaultDay, title }: { entry: TherapyEntry | null; onDone: () => void; /** o dia do Diário em que o registro novo nasce */ defaultDay?: string; title?: string }) {
  const saver = useEntrySaver()
  const [emotions, setEmotions] = useState<string[]>(entry ? dataList(entry, 'emotions') : [])
  const [levels, setLevels] = useState<Record<string, number>>(() => (entry ? levelsOf(entry) : {}))
  const [fields, setFields] = useState<Record<string, string>>(() => Object.fromEntries(EMOTION_FIELDS.map((f) => [f.id, entry ? dataText(entry, f.id) : ''])))
  const [notes, setNotes] = useState(entry?.body ?? '')
  const startAt = () => (defaultDay && defaultDay !== todayISO() ? new Date(`${defaultDay}T21:00`).toISOString() : new Date().toISOString())
  const [when, setWhen] = useState(localInput(entry?.at ?? startAt()))
  // os campos ficam fechados ("+ Situação") até tocar; os que já têm texto abrem sozinhos
  const [opened, setOpened] = useState<string[]>(() => [...EMOTION_FIELDS.filter((f) => entry && dataText(entry, f.id)).map((f) => f.id), ...(entry?.body ? ['notes'] : [])])
  const openField = (id: string) => setOpened((o) => (o.includes(id) ? o : [...o, id]))
  const main = emotions[0]
  const setMain = (e: string) => setEmotions([e, ...emotions.filter((x) => x !== e)])
  const setLevel = (e: string, n: number | null) => setLevels((l) => {
    const next = { ...l }
    if (n) next[e] = n
    else delete next[e]
    return next
  })
  const save = () => {
    if (!emotions.length) return
    const at = new Date(when).toISOString()
    const lv = Object.fromEntries(emotions.filter((e) => levels[e]).map((e) => [e, levels[e]!]))
    const payload = { at, day: localDayOf(at), title: emotions.join(', '), body: notes, data: { ...(entry?.data ?? {}), emotions, intensity: main ? (lv[main] ?? null) : null, levels: lv, ...fields } }
    if (entry) saver.update(entry.id, payload)
    else saver.create('emocao', payload)
    toast({ message: entry ? 'Registro atualizado.' : defaultDay ? 'Registro emocional guardado (aparece também no Diário emocional).' : 'Registro emocional guardado.' })
    onDone()
    if (!entry) {
      setEmotions([])
      setLevels({})
      setFields(Object.fromEntries(EMOTION_FIELDS.map((f) => [f.id, ''])))
      setNotes('')
      setOpened([])
      setWhen(localInput(startAt()))
    }
  }
  return (
    <section className="dt-es" aria-label={entry ? 'Editar registro' : 'Novo registro'}>
      <div className="dt-es-pick">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="dt-h2">{entry ? 'Editar registro' : (title ?? 'Como você está?')}</h2>
        <label className="flex items-center gap-2 text-xs text-muted">
          Quando
          <input type="datetime-local" className="input input-sm" value={when} onChange={(e) => e.target.value && setWhen(e.target.value)} />
        </label>
      </div>
      <EmotionPicker value={emotions} onChange={setEmotions} label="Emoções (a primeira é a principal)" />
      </div>
      <div className="dt-es-side">
      {main ? <h3 className="dt-es-main">{main}</h3> : <p className="m-0 text-muted">Toque numa emoção para começar.</p>}
      {emotions.length === 1 && <IntensityPicker value={levels[main!] ?? null} onChange={(n) => setLevel(main!, n)} />}
      {emotions.length > 1 && (
        <div className="dt-field" role="group" aria-label="Intensidade de cada emoção">
          <span className="dt-label">Intensidade de cada emoção</span>
          <div className="dt-levels">
            {emotions.map((e) => (
              <div key={e} className="dt-level-row" style={{ '--ec': emotionColor(e) } as CSSProperties}>
                <span className="dt-level-name">
                  <i aria-hidden />
                  {e}
                  {e === main ? (
                    <small className="dt-main-tag">principal</small>
                  ) : (
                    <button type="button" className="dt-main-btn" onClick={() => setMain(e)} aria-label={`Fazer de ${e} a emoção principal`}>
                      tornar principal
                    </button>
                  )}
                </span>
                <IntensityPicker value={levels[e] ?? null} onChange={(n) => setLevel(e, n)} label={`Intensidade de ${e}`} />
              </div>
            ))}
          </div>
        </div>
      )}
      {opened.length > 0 && (
        <div className="dt-grid2">
          {EMOTION_FIELDS.filter((f) => opened.includes(f.id)).map((f) => (
            <label key={f.id} className="dt-field">
              <span className="dt-label">{f.label}</span>
              <textarea className="input dt-area" rows={3} autoFocus={!entry} value={fields[f.id]} onChange={(e) => setFields({ ...fields, [f.id]: e.target.value })} />
            </label>
          ))}
          {opened.includes('notes') && (
            <label className="dt-field">
              <span className="dt-label">Observações livres</span>
              <textarea className="input dt-area" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
          )}
        </div>
      )}
      {opened.length < EMOTION_FIELDS.length + 1 && (
        <div className="dt-more" role="group" aria-label="Mais campos (opcionais)">
          {[...EMOTION_FIELDS.map((f) => ({ id: f.id, label: EMOTION_FIELD_SHORT[f.id] ?? f.label })), { id: 'notes', label: 'Observações' }]
            .filter((f) => !opened.includes(f.id))
            .map((f) => (
              <button key={f.id} type="button" onClick={() => openField(f.id)}>
                + {f.label}
              </button>
            ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={save} disabled={!emotions.length}>
          {entry ? 'Salvar alterações' : 'Salvar registro'}
        </Button>
        {entry && (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        )}
        <span className="dt-hint">nenhum campo é obrigatório além de uma emoção</span>
      </div>
      </div>
    </section>
  )
}

/** "Minha reflexão de hoje": uma pergunta por dia; escolher outra data mostra a reflexão daquele dia. */
export function ReflectionCard({ entries, closed }: { entries: TherapyEntry[]; /** na página inicial: a caixa de escrever só abre ao tocar em Responder */ closed?: boolean }) {
  const today = todayISO()
  const [day, setDay] = useState(today)
  return (
    <section id="reflexao" className="dt-calm" aria-label="Minha reflexão de hoje">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="dt-calm-h">{day === today ? 'Minha reflexão de hoje' : 'Reflexão do dia'}</h2>
        <label className={closed ? 'hidden' : 'flex items-center gap-2 text-sm'}>
          Data
          <input type="date" className="input input-sm" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
      </div>
      <ReflectionDay key={day} day={day} entry={entries.find((e) => e.kind === 'reflexao' && e.day === day)} closed={closed} />
      {!closed && <span className="dt-calm-s">Salva sozinha. Fica separada das jornadas. Para reler as anteriores, escolha a data aqui ou veja no Arquivo pessoal.</span>}
    </section>
  )
}

function ReflectionDay({ day, entry, closed }: { day: string; entry: TherapyEntry | undefined; closed?: boolean }) {
  const [open, setOpen] = useState(!closed)
  const saver = useEntrySaver()
  const [shift, setShift] = useState(0)
  const created = useRef<string | null>(null)
  const suggested = reflectionOf(day, shift)
  const q = entry ? String(entry.data?.q ?? suggested.q) : suggested.q
  const theme = entry ? String(entry.title ?? suggested.theme.label) : suggested.theme.label
  const mirror = useDiaryMirror()
  const save = (body: string) => {
    mirror.fromTherapy(day, q, body, entry?.body)
    const id = entry?.id ?? created.current
    if (id) saver.update(id, { body })
    else if (body.trim()) created.current = saver.create('reflexao', { day, at: new Date().toISOString(), title: suggested.theme.label, body, data: { q: suggested.q, theme: suggested.theme.key } })
  }
  return (
    <>
      <p className="dt-calm-q">{q}</p>
      <span className="dt-calm-s">{theme}</span>
      {closed && !open && entry?.body.trim() && <p className="dt-calm-a">“{entry.body.length > 220 ? `${entry.body.slice(0, 220).trimEnd()}…` : entry.body}”</p>}
      {open && <AutoArea label="Sua reflexão" hideLabel value={entry?.body ?? ''} onSave={save} rows={5} placeholder="Escreva livremente…" />}
      <div className="flex flex-wrap items-center gap-2">
        {!open && (
          <button type="button" className="xfeat-btn is-main" onClick={() => setOpen(true)}>
            {entry?.body.trim() ? 'Continuar a reflexão' : 'Responder'}
          </button>
        )}
      {!entry?.body.trim() && !created.current && (
        <button type="button" className="xfeat-btn" onClick={() => setShift((s) => s + 1)}>
          Outra pergunta
        </button>
      )}
      </div>
    </>
  )
}

function History({ entries, onEdit }: { entries: TherapyEntry[]; onEdit: (e: TherapyEntry) => void }) {
  const del = useDeleteEntry()
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['key']>('30')
  const [emotion, setEmotion] = useState('')
  const [min, setMin] = useState(1)
  const [max, setMax] = useState(10)
  const [table, setTable] = useState(false)
  const all = useMemo(() => entries.filter((e) => e.kind === 'emocao').sort((a, b) => a.at.localeCompare(b.at)), [entries])
  const emotionsUsed = useMemo(() => [...new Set(all.flatMap((e) => dataList(e, 'emotions')))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [all])
  const days = PERIODS.find((p) => p.key === period)!.days
  const from = days ? addDaysISO(todayISO(), -(days - 1)) : ''
  const list = all.filter((e) => {
    const i = Number(e.data?.intensity) || 0
    return (!from || localDayOf(e.at) >= from) && (!emotion || dataList(e, 'emotions').includes(emotion)) && (i === 0 ? min === 1 && max === 10 : i >= min && i <= max)
  })
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of list) for (const x of dataList(e, 'emotions')) m.set(x, (m.get(x) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
  }, [list])
  const top = Math.max(1, ...counts.map((c) => c[1]))
  const withIntensity = list.filter((e) => Number(e.data?.intensity) > 0)
  return (
    <section className="card dt-form" aria-labelledby="dt-hist">
      <h2 id="dt-hist" className="dt-h2">
        Histórico
      </h2>
      <div className="filter-bar" role="group" aria-label="Filtrar o histórico">
        <PillSelect label="Período" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.key, label: p.label.toLowerCase() }))} />
        <PillSelect label="Emoção" value={emotion} neutral="" onChange={setEmotion} options={[{ value: '', label: 'todas' }, ...emotionsUsed.map((x) => ({ value: x, label: x }))]} />
        <PillSelect label="Intensidade" value={String(min)} neutral="1" onChange={(v) => setMin(Math.min(Number(v), max))} options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `de ${i + 1}` }))} />
        <PillSelect label="Até" value={String(max)} neutral="10" onChange={(v) => setMax(Math.max(Number(v), min))} options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
      </div>
      {!list.length ? (
        <p className="m-0 text-sm text-muted">{all.length ? 'Nenhum registro com estes filtros.' : 'Nenhum registro ainda. O primeiro aparece aqui assim que você salvar.'}</p>
      ) : (
        <>
          <span className="dt-label">Quantas vezes cada emoção foi registrada</span>
          {table ? null : (
            <div className="dt-hbars" role="img" aria-label={counts.map(([k, v]) => `${k}: ${v}`).join(', ')}>
              {counts.slice(0, 12).map(([k, v]) => (
                <div key={k} className="dt-hbar" style={{ '--ec': emotionColor(k) } as CSSProperties} title={`${k}: ${v} ${v === 1 ? 'vez' : 'vezes'}`}>
                  <span>{k}</span>
                  <i>
                    <s style={{ width: `${(v / top) * 100}%` }} />
                  </i>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          )}
          {withIntensity.length > 0 && !table && (
            <>
              <span className="dt-label">Intensidade de cada registro, na ordem</span>
              <div className="dt-vbars" role="img" aria-label={`Intensidades: ${withIntensity.map((e) => e.data?.intensity).join(', ')}`}>
                {withIntensity.slice(-40).map((e) => (
                  <span key={e.id} title={`${whenShort(e.at)} · ${dataList(e, 'emotions').join(', ')} · intensidade ${String(e.data?.intensity)}`}>
                    <i style={{ height: `${Number(e.data?.intensity) * 10}%`, background: emotionColor(dataList(e, 'emotions')[0] ?? '') }} />
                  </span>
                ))}
              </div>
            </>
          )}
          {table && (
            <table className="dt-table">
              <caption className="sr-only">Registros emocionais</caption>
              <thead>
                <tr>
                  <th scope="col">Quando</th>
                  <th scope="col">Emoções</th>
                  <th scope="col">Intensidade</th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id}>
                    <td>{whenShort(e.at)}</td>
                    <td>{dataList(e, 'emotions').join(', ')}</td>
                    <td>{String(e.data?.intensity ?? '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="pm-linkbtn" onClick={() => setTable((t) => !t)}>
              {table ? 'Ver em gráfico' : 'Ver em tabela'}
            </button>
            <span className="dt-hint">Só conta o que você registrou. Nada é interpretado.</span>
          </div>
          <ul className="dt-records">
            {[...list].reverse().map((e) => (
              <li key={e.id}>
                <div className="min-w-0 flex-1">
                  <b>
                    {whenShort(e.at)} · {dataList(e, 'emotions').join(', ')}
                    {e.data?.intensity ? ` · ${String(e.data.intensity)}` : ''}
                  </b>
                  {dataText(e, 'situation') && <span className="block truncate text-sm text-muted">{dataText(e, 'situation')}</span>}
                </div>
                <button type="button" className="dt-icon" aria-label="Editar registro" onClick={() => onEdit(e)}>
                  <Pencil aria-hidden />
                </button>
                <button type="button" className="dt-icon" aria-label="Excluir registro" onClick={() => del(e)}>
                  <Trash2 aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

const MONTH_FMT = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export { strongestByDay } from './emotion'

/** O mês em quadradinhos: cada dia na cor da emoção mais forte registrada. */
function MonthSquares({ entries }: { entries: TherapyEntry[] }) {
  const today = todayISO()
  const [month, setMonth] = useState(today.slice(0, 7))
  const byDay = useMemo(() => strongestByDay(entries), [entries])
  const first = `${month}-01`
  const [y, m] = month.split('-').map(Number) as [number, number]
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const lead = new Date(`${first}T12:00:00Z`).getUTCDay()
  const shift = (d: number) => setMonth(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7))
  const used = [...new Set(Array.from({ length: days }, (_, i) => byDay.get(`${month}-${String(i + 1).padStart(2, '0')}`)?.emotion).filter((x): x is string => !!x))]
  const title = MONTH_FMT.format(new Date(`${first}T12:00:00Z`))
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="O mês em cores">
      <div className="flex items-center gap-2">
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Mês anterior" onClick={() => shift(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <b className="text-sm">{title.charAt(0).toUpperCase() + title.slice(1)}</b>
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Próximo mês" disabled={month >= today.slice(0, 7)} onClick={() => shift(1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="dt-month">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
          <span key={i} className="is-head" aria-hidden>
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} aria-hidden style={{ background: 'none' }} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const iso = `${month}-${String(i + 1).padStart(2, '0')}`
          const d = byDay.get(iso)
          return (
            <span key={iso} className={cn(d && 'is-on', iso === today && 'is-today')} style={d ? ({ '--ec': emotionColor(d.emotion) } as CSSProperties) : undefined} title={d ? `${i + 1}: ${d.emotion}${d.intensity ? ` · ${d.intensity}` : ''}` : `${i + 1}: sem registro`}>
              {i + 1}
            </span>
          )
        })}
      </div>
      {used.length > 0 ? (
        <p className="dt-month-legend m-0">
          {used.map((e) => (
            <span key={e} style={{ '--ec': emotionColor(e) } as CSSProperties}>
              <i aria-hidden />
              {e}
            </span>
          ))}
        </p>
      ) : (
        <p className="dt-hint m-0">Nenhum registro neste mês.</p>
      )}
    </div>
  )
}
