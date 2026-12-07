import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button, TextField } from '@/design-system/components'
import { todayISO } from '@/lib/format'
import { Stars } from '../watch/parts'

export type LogEntry = { id: string; date: string; withWhom?: string | null; note?: string | null; rating?: number | null }

const dmy = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

/**
 * Lista de vezes (visitas a um lugar, vezes que viu um filme…): cada uma com data, com quem, um comentário e,
 * se `withRating`, a nota. Mais nova em cima. "+ Registrar" abre o formulário ali mesmo.
 */
export function LogPanel({ entries, onChange, addLabel, empty, withRating = false, first }: { entries: LogEntry[]; onChange: (e: LogEntry[]) => void; addLabel: string; empty: string; withRating?: boolean; first: string }) {
  const [adding, setAdding] = useState(false)
  const [date, setDate] = useState(todayISO())
  const [who, setWho] = useState('')
  const [note, setNote] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date))
  const oldest = [...entries].sort((a, b) => a.date.localeCompare(b.date))[0]?.id
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return
    onChange([...entries, { id: Math.random().toString(36).slice(2, 10), date, withWhom: who.trim() || null, note: note.trim() || null, ...(withRating ? { rating } : {}) }])
    setAdding(false)
    setWho('')
    setNote('')
    setRating(null)
    setDate(todayISO())
  }
  return (
    <div className="flex flex-col gap-2">
      {sorted.length === 0 && !adding && <p className="item-empty">{empty}</p>}
      {sorted.length > 0 && (
        <ol className="log-list">
          {sorted.map((e) => (
            <li key={e.id} className="log-row">
              <b className="log-date">{dmy(e.date)}</b>
              <span className="log-text">
                <span>
                  {e.id === oldest ? first : 'De novo'}
                  {e.withWhom ? ` · com ${e.withWhom}` : ''}
                </span>
                {e.rating ? <Stars value={e.rating} /> : null}
                {e.note && <small>{e.note}</small>}
              </span>
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Apagar a vez de ${dmy(e.date)}`} onClick={() => onChange(entries.filter((x) => x.id !== e.id))}>
                <Trash2 />
              </button>
            </li>
          ))}
        </ol>
      )}
      {adding ? (
        <form className="log-form" onSubmit={save}>
          <div className="grid grid-cols-1 gap-2 tablet:grid-cols-2">
            <TextField label="Quando" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            <TextField label="Com quem" value={who} onChange={(e) => setWho(e.target.value)} maxLength={200} hint="Opcional" />
          </div>
          {withRating && (
            <div className="flex items-center gap-2" role="radiogroup" aria-label="Nota desta vez">
              <span className="field-label">Nota</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} de 5`} className={rating && n <= rating ? 'log-star is-on' : 'log-star'} onClick={() => setRating(rating === n ? null : n)}>
                  ★
                </button>
              ))}
            </div>
          )}
          <TextField label="Comentário" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} hint="Opcional" />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
            <Button size="sm" type="submit">
              Salvar
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => setAdding(true)}>
          <Plus /> {addLabel}
        </Button>
      )}
    </div>
  )
}
