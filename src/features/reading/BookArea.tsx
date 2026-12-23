import { useState } from 'react'
import { Clock, Pencil, Plus, Repeat } from 'lucide-react'
import { Photo } from '../explore/PhotoField'
import { useRemove } from '@/data/hooks'
import type { Book, BookQuote, ReadingEntry } from '@/domain/entities'
import { currentReadingNumber, finishedReadings, readingNumberAt, readingPoints } from '@/domain/journal'
import { dayMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { EntryView, oldNotes, type EntryTarget } from '../books/ReadingDiary'
import { LogPanel } from '../item/LogPanel'
import { EntryDialog as QuoteDialog, type Entry, type EntryField } from '../watch/EntryDialog'
import { quotesOf, type AnyQuote, type TimelineItem } from './data'

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const longDate = (iso: string) => `${Number(iso.slice(8, 10))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`
export const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`)

/** A área de um livro no Diário de leitura: a faixa com a capa (como na página do livro) e as abas, que ela reordena. */
/* ---------- Linha do tempo (geral) ---------- */

export function TimelineCard({ it, onEdit, onBook }: { it: TimelineItem; onEdit?: (e: ReadingEntry) => void; /** na linha do tempo geral: o nome do livro abre a área dele */ onBook?: () => void }) {
  const book = onBook ? (
    <button type="button" className="rd-tl-book" onClick={onBook}>
      {it.book.title}
    </button>
  ) : null
  if (it.kind === 'start' || it.kind === 'finish')
    return (
      <li className="rd-tl-item is-mark">
        <div className="rd-tl-h">
          {longDate(it.date)} {book}
        </div>
        <b>{it.kind === 'start' ? (it.n > 1 ? `Começou a ${it.n}ª leitura` : 'Começou a ler') : it.n > 1 ? `Terminou a ${it.n}ª leitura` : 'Terminou o livro'}</b>
      </li>
    )
  if (it.kind === 'quote')
    return (
      <li className="rd-tl-item is-quote">
        <div className="rd-tl-h">
          {longDate(it.date)} <span className="rd-tag is-gold">frase</span> {it.quote.page ? `p. ${it.quote.page}` : ''} {book}
        </div>
        <p className="rd-tl-quote">“{it.quote.text}”</p>
      </li>
    )
  if (it.kind === 'old')
    return (
      <li className="rd-tl-item">
        <div className="rd-tl-h">
          {longDate(it.date)} <span className="rd-tag">progresso</span> {book}
        </div>
        <b>Chegou à página {it.page}</b>
        {it.note && <p className="m-0">{it.note}</p>}
      </li>
    )
  const e = it.e
  return (
    <li className="rd-tl-item">
      <div className="rd-tl-h">
        {longDate(e.date)}
        {e.topic ? <span className="rd-tag">{e.topic}</span> : <span className="rd-tag">registro</span>}
        {e.page != null && <span>{e.pageFrom != null ? `p. ${e.pageFrom}–${e.page}` : `até a p. ${e.page}`}</span>}
        {e.pageFrom != null && e.page != null && e.page > e.pageFrom && <span>· {e.page - e.pageFrom} páginas</span>}
        {e.minutes ? (
          <span>
            <Clock aria-hidden className="inline h-3 w-3" /> {hm(e.minutes)}
          </span>
        ) : null}
        {it.n > 1 && <span>· {it.n}ª leitura</span>}
        {book}
        {onEdit && (
          <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Editar o registro de ${longDate(e.date)}`} onClick={() => onEdit(e)}>
            <Pencil aria-hidden />
          </button>
        )}
      </div>
      {e.body && <p className="rd-tl-body">{e.body}</p>}
      {e.reflections && <p className="rd-tl-body is-soft">{e.reflections}</p>}
      {e.feelings.length > 0 && (
        <div className="rd-feel">
          {e.feelings.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      )}
      {e.quotes.map((q) => (
        <p key={q.id} className="rd-tl-quote">
          “{q.text}”{q.page != null && <small> p. {q.page}</small>}
        </p>
      ))}
      {e.photos.length > 0 && (
        <div className="rd-photos">
          {e.photos.map((p) => (
            <Photo key={p} src={p} alt="Foto da leitura" />
          ))}
        </div>
      )}
    </li>
  )
}

/* ---------- Registros ---------- */

export function Entries({ book, entries, onEdit }: { book: Book; entries: ReadingEntry[]; onEdit: (t: EntryTarget) => void }) {
  const olds = oldNotes(book, entries)
  const remove = useRemove('reading_entries')
  const pctOf = (p: number | null | undefined) => (p != null && book.pages ? Math.min(100, Math.round((p / book.pages) * 100)) : null)
  return (
    <section className="card rd" aria-label="Registros de leitura">
      <div className="rd-head">
        <span className="text-sm text-muted">{entries.length ? `${entries.length} ${entries.length === 1 ? 'registro' : 'registros'}, do mais novo ao mais antigo` : 'Nenhum registro ainda'}</span>
        <button type="button" className="btn btn-sm ml-auto" onClick={() => onEdit({ entry: null })}>
          <Plus className="h-4 w-4" aria-hidden /> Registro
        </button>
      </div>
      <ol className="rd-list is-line">
        {entries.map((e) => (
          <EntryView key={e.id} e={e} pct={pctOf(e.page)} onEdit={() => onEdit({ entry: e })} onRemove={() => window.confirm(`Excluir o registro de ${longDate(e.date)}? Fica na Lixeira por 30 dias.`) && remove.mutate(e, 'Registro excluído')} />
        ))}
        {olds.map((l) => (
          <li key={l.id} className="rd-item is-old">
            <div className="rd-when">
              <b>{longDate(l.date)}</b>
              <span>p. {l.page}</span>
              <span className="rd-tag">anotação antiga</span>
            </div>
            <div className="rd-actions">
              <button type="button" className="link-btn" onClick={() => onEdit({ entry: null, from: l })}>
                Escrever mais
              </button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------- Frases (as mesmas da página do livro) ---------- */

export const QUOTE_FIELDS: EntryField[] = [
  { key: 'text', label: 'O trecho', type: 'textarea', required: true, max: 2000 },
  { key: 'page', label: 'Página', type: 'text', max: 20, placeholder: 'ex.: 112' },
  { key: 'who', label: 'Quem disse', type: 'text', max: 120, placeholder: 'o personagem (opcional)' },
  { key: 'note', label: 'Meu comentário', type: 'textarea', max: 1000 },
]

export function Quotes({ book, entries, patch, onEditEntry }: { book: Book; entries: ReadingEntry[]; patch: (p: Partial<Book>) => void; onEditEntry: (e: ReadingEntry) => void }) {
  const [editing, setEditing] = useState<BookQuote | null>(null)
  const [creating, setCreating] = useState(false)
  const all = quotesOf(book, entries)
  const save = (v: Entry) => {
    const q: BookQuote = { ...(editing ?? {}), id: editing?.id ?? newId().slice(0, 8), text: v.text ?? '', page: v.page || undefined, who: v.who || undefined, note: v.note || undefined, date: editing?.date ?? todayISO() }
    patch({ quotes: editing ? book.quotes.map((x) => (x.id === editing.id ? q : x)) : [...book.quotes, q] })
  }
  const open = (q: AnyQuote) => (q.src === 'book' ? (setCreating(false), setEditing(q.q)) : onEditEntry(q.entry))
  return (
    <section aria-label="Frases favoritas" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">É a mesma lista das Frases da página do livro: mudar aqui muda lá.</span>
        <button type="button" className="btn btn-sm ml-auto" onClick={() => (setEditing(null), setCreating(true))}>
          <Plus className="h-4 w-4" aria-hidden /> Frase
        </button>
      </div>
      {!all.length && <p className="card m-0 p-4 text-sm text-muted">Os trechos que você quer guardar, com a página.</p>}
      <div className="rd-quotes">
        {all.map((q) => (
          <button key={q.key} type="button" className="rd-qc" onClick={() => open(q)}>
            <p>“{q.text}”</p>
            <span className="rd-qc-f">
              <span>{[q.page ? `p. ${q.page}` : null, q.src === 'book' && q.q.who ? `disse: ${q.q.who}` : null, q.note].filter(Boolean).join(' · ')}</span>
              <span>{q.date ? dayMonth(q.date) : ''}</span>
            </span>
          </button>
        ))}
      </div>
      <QuoteDialog
        title={editing ? 'Editar frase' : 'Nova frase'}
        eyebrow={book.title}
        fields={QUOTE_FIELDS}
        value={editing as unknown as Entry}
        open={!!editing || creating}
        onOpenChange={(o) => !o && (setEditing(null), setCreating(false))}
        onSave={save}
        onRemove={() => editing && patch({ quotes: book.quotes.filter((x) => x.id !== editing.id) })}
      />
    </section>
  )
}

/* ---------- Leituras (releituras) ---------- */

export function Readings({ book, entries, patch, onReread }: { book: Book; entries: ReadingEntry[]; patch: (p: Partial<Book>) => void; onReread: () => void }) {
  const done = finishedReadings(book)
  const points = readingPoints(book, entries)
  const cur = currentReadingNumber(book)
  const rows = [...done.map((r) => ({ n: r.n, end: r.date as string | null })), ...(book.status !== 'lido' && book.startedOn ? [{ n: cur, end: null }] : [])]
  return (
    <section aria-label="Leituras" className="flex flex-col gap-3">
      <div className="rd-readings">
        {rows.map((r) => {
          const mine = points.filter((p) => readingNumberAt(book, p.date) === r.n)
          const ents = entries.filter((e) => readingNumberAt(book, e.date) === r.n)
          return (
            <div key={r.n} className="card rd-reading">
              <b>{r.n}ª leitura</b>
              <small>{r.end ? `terminou em ${longDate(r.end)}` : `em andamento desde ${longDate(book.startedOn!)}`}</small>
              <span className="text-sm">
                {ents.length} {ents.length === 1 ? 'registro' : 'registros'} · {mine.reduce((s, p) => s + p.read, 0)} páginas
              </span>
            </div>
          )
        })}
        {!rows.length && <p className="card m-0 p-4 text-sm text-muted">Quando você terminar o livro, a leitura aparece aqui. Para reler, use “Começar releitura”: o histórico de cada leitura fica separado, sem cadastrar outro livro.</p>}
      </div>
      {book.status === 'lido' && (
        <button type="button" className="btn btn-ghost self-start" onClick={onReread}>
          <Repeat className="h-4 w-4" aria-hidden /> Começar releitura
        </button>
      )}
      <div className="card p-4">
        <span className="lab">Vezes que li (as mesmas da página do livro)</span>
        <LogPanel entries={book.readLog ?? []} onChange={(r) => patch({ readLog: r })} first="Primeira leitura" addLabel="Registrar uma leitura" empty="Cada vez que terminou o livro: a data, com quem (clube do livro?) e um comentário." />
      </div>
    </section>
  )
}
