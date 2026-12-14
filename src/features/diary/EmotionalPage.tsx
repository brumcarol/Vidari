import { useEffect, useMemo, useRef, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { TherapyEntry } from '@/domain/entities'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { addDaysISO, localDayOf, todayISO } from '@/lib/format'
import { reflectionOf } from './content/reflections'
import { EMOTION_FIELDS } from './content/tools'
import { dataList, dataText, useDiaryData, useEntrySaver, whenShort } from './data'
import { AutoArea, DiaryPage, EmotionPicker, IntensityPicker, useDeleteEntry } from './ui'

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
      <div className="dt-two">
        <EmotionForm key={editing?.id ?? 'novo'} entry={editing} onDone={() => setEditing(null)} />
        <div className="flex min-w-0 flex-col gap-5">
          <ReflectionCard entries={data.entries} />
          <History entries={data.entries} onEdit={setEditing} />
        </div>
      </div>
    </DiaryPage>
  )
}

/** Data e hora local (AAAA-MM-DDTHH:MM) para o campo de data e hora. */
const localInput = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function EmotionForm({ entry, onDone }: { entry: TherapyEntry | null; onDone: () => void }) {
  const saver = useEntrySaver()
  const [emotions, setEmotions] = useState<string[]>(entry ? dataList(entry, 'emotions') : [])
  const [intensity, setIntensity] = useState<number | null>(entry ? Number(entry.data?.intensity) || null : null)
  const [fields, setFields] = useState<Record<string, string>>(() => Object.fromEntries(EMOTION_FIELDS.map((f) => [f.id, entry ? dataText(entry, f.id) : ''])))
  const [notes, setNotes] = useState(entry?.body ?? '')
  const [when, setWhen] = useState(localInput(entry?.at ?? new Date().toISOString()))
  const save = () => {
    if (!emotions.length) return
    const at = new Date(when).toISOString()
    const payload = { at, day: localDayOf(at), title: emotions.join(', '), body: notes, data: { emotions, intensity, ...fields } }
    if (entry) saver.update(entry.id, payload)
    else saver.create('emocao', payload)
    toast({ message: entry ? 'Registro atualizado.' : 'Registro emocional guardado.' })
    onDone()
    if (!entry) {
      setEmotions([])
      setIntensity(null)
      setFields(Object.fromEntries(EMOTION_FIELDS.map((f) => [f.id, ''])))
      setNotes('')
      setWhen(localInput(new Date().toISOString()))
    }
  }
  return (
    <section className="card dt-form" aria-label={entry ? 'Editar registro' : 'Novo registro'}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="dt-h2">{entry ? 'Editar registro' : 'Novo registro'}</h2>
        <label className="flex items-center gap-2 text-xs text-muted">
          Quando
          <input type="datetime-local" className="input input-sm" value={when} onChange={(e) => e.target.value && setWhen(e.target.value)} />
        </label>
      </div>
      <EmotionPicker value={emotions} onChange={setEmotions} />
      <IntensityPicker value={intensity} onChange={setIntensity} />
      <div className="dt-grid2">
        {EMOTION_FIELDS.map((f) => (
          <label key={f.id} className="dt-field">
            <span className="dt-label">{f.label}</span>
            <textarea className="input dt-area" rows={2} value={fields[f.id]} onChange={(e) => setFields({ ...fields, [f.id]: e.target.value })} />
          </label>
        ))}
      </div>
      <label className="dt-field">
        <span className="dt-label">Observações livres</span>
        <textarea className="input dt-area" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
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
    </section>
  )
}

/** "Minha reflexão de hoje": uma pergunta por dia; escolher outra data mostra a reflexão daquele dia. */
export function ReflectionCard({ entries }: { entries: TherapyEntry[] }) {
  const today = todayISO()
  const [day, setDay] = useState(today)
  return (
    <section id="reflexao" className="card dt-form" aria-label="Minha reflexão de hoje">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="dt-h2">{day === today ? 'Minha reflexão de hoje' : 'Reflexão do dia'}</h2>
        <label className="flex items-center gap-2 text-xs text-muted">
          Data
          <input type="date" className="input input-sm" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
      </div>
      <ReflectionDay key={day} day={day} entry={entries.find((e) => e.kind === 'reflexao' && e.day === day)} />
      <span className="dt-hint">Salva sozinha. Fica separada das jornadas. Para reler as anteriores, escolha a data aqui ou veja no Arquivo pessoal.</span>
    </section>
  )
}

function ReflectionDay({ day, entry }: { day: string; entry: TherapyEntry | undefined }) {
  const saver = useEntrySaver()
  const [shift, setShift] = useState(0)
  const created = useRef<string | null>(null)
  const suggested = reflectionOf(day, shift)
  const q = entry ? String(entry.data?.q ?? suggested.q) : suggested.q
  const theme = entry ? String(entry.title ?? suggested.theme.label) : suggested.theme.label
  const save = (body: string) => {
    const id = entry?.id ?? created.current
    if (id) saver.update(id, { body })
    else if (body.trim()) created.current = saver.create('reflexao', { day, at: new Date().toISOString(), title: suggested.theme.label, body, data: { q: suggested.q, theme: suggested.theme.key } })
  }
  return (
    <>
      <span className="dt-eyebrow">{theme}</span>
      <p className="dt-today-q">{q}</p>
      {!entry?.body.trim() && !created.current && (
        <button type="button" className="pm-linkbtn self-start" onClick={() => setShift((s) => s + 1)}>
          Outra pergunta
        </button>
      )}
      <AutoArea label="Sua reflexão" hideLabel value={entry?.body ?? ''} onSave={save} rows={5} placeholder="Escreva livremente…" />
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
        <select className="input input-sm" aria-label="Período" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
          {PERIODS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <select className="input input-sm" aria-label="Emoção" value={emotion} onChange={(e) => setEmotion(e.target.value)}>
          <option value="">Emoção: todas</option>
          {emotionsUsed.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted">
          Intensidade
          <select className="input input-sm" aria-label="Intensidade mínima" value={min} onChange={(e) => setMin(Math.min(Number(e.target.value), max))}>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          a
          <select className="input input-sm" aria-label="Intensidade máxima" value={max} onChange={(e) => setMax(Math.max(Number(e.target.value), min))}>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!list.length ? (
        <p className="m-0 text-sm text-muted">{all.length ? 'Nenhum registro com estes filtros.' : 'Nenhum registro ainda. O primeiro aparece aqui assim que você salvar.'}</p>
      ) : (
        <>
          <span className="dt-label">Quantas vezes cada emoção foi registrada</span>
          {table ? null : (
            <div className="dt-hbars" role="img" aria-label={counts.map(([k, v]) => `${k}: ${v}`).join(', ')}>
              {counts.slice(0, 12).map(([k, v]) => (
                <div key={k} className="dt-hbar" title={`${k}: ${v} ${v === 1 ? 'vez' : 'vezes'}`}>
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
                    <i style={{ height: `${Number(e.data?.intensity) * 10}%` }} />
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
