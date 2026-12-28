import { ToStudyButton } from '../links/ToStudy'
import { useMemo, useRef, useState } from 'react'
import { Heart, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import type { Book, ReadingEntry, ReadingLog, ReadingQuote } from '@/domain/entities'
import { logPage } from '@/domain/books'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { Photo, PhotoField } from '../explore/PhotoField'
import { BASE_EMOTIONS } from '../diary/content/tools'

const EMPTY: never[] = []
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const longDate = (iso: string) => `${Number(iso.slice(8, 10))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]}${iso.slice(0, 4) !== todayISO().slice(0, 4) ? ` de ${iso.slice(0, 4)}` : ''}`
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** As entradas do diário de um livro (as que não foram para a Lixeira), da mais nova para a mais velha. */
export function useBookEntries(bookId: string) {
  const all = useCollection('reading_entries').data ?? EMPTY
  return useMemo(() => all.filter((e) => e.bookId === bookId && !e.deletedAt).sort((a, b) => b.date.localeCompare(a.date) || (b.page ?? 0) - (a.page ?? 0) || b.createdAt.localeCompare(a.createdAt)), [all, bookId])
}

/** As anotações antigas de página (“Estou na página”) que ainda não viraram uma entrada no mesmo dia e página. */
export function oldNotes(book: Pick<Book, 'readingLog'>, entries: Pick<ReadingEntry, 'date' | 'page'>[]) {
  return book.readingLog.filter((l) => !entries.some((e) => e.date === l.date && (e.page == null || e.page === l.page)))
}

/** Os trechos marcados no diário, para a aba Frases (só leitura lá; editar abre a entrada). */
export function diaryQuotes(entries: ReadingEntry[]) {
  return entries.flatMap((e) => e.quotes.filter((q) => q.text.trim()).map((q) => ({ entry: e, q })))
}

type Item = { kind: 'entry'; e: ReadingEntry } | { kind: 'old'; l: ReadingLog }
/** O que abrir no formulário: um registro (ou impressão) existente, uma anotação antiga para completar, ou um novo. */
export type EntryTarget = { entry: ReadingEntry | null; from?: ReadingLog; /** nova impressão (sem página), com este assunto */ topic?: string }

/** Os assuntos das impressões (anotações livres sem página). */
export const IMPRESSION_TOPICS = ['Personagens', 'Acontecimentos', 'História', 'Escrita e narrativa', 'Teorias', 'Expectativas', 'Emoções', 'Momentos favoritos', 'Decepções', 'Outro'] as const

/**
 * O Diário de leitura do livro: cada atualização é uma entrada separada (data, página, capítulo, o que li, como me senti,
 * gostei e não gostei, reflexões, trechos com página e fotos). Nenhuma apaga a anterior. As anotações antigas de página
 * aparecem do jeito que estão e podem virar uma entrada completa. A página atual do livro acompanha a última entrada.
 */
export function ReadingDiary({ book, patch, openNew, onOpenedNew }: { book: Book; patch: (p: Partial<Book>) => void; /** abrir já a “Nova entrada” (botão do topo) */ openNew?: boolean; onOpenedNew?: () => void }) {
  const entries = useBookEntries(book.id)
  const view = usePreference('livro:diario', { vista: 'linha' as 'linha' | 'cartoes' })
  const [editing, setEditing] = useState<EntryTarget | null>(null)
  const remove = useRemove('reading_entries')
  const shownNew = openNew && !editing
  const olds = oldNotes(book, entries)
  const items: Item[] = [...entries.map((e) => ({ kind: 'entry' as const, e })), ...olds.map((l) => ({ kind: 'old' as const, l }))].sort((a, b) => {
    const da = a.kind === 'entry' ? a.e.date : a.l.date
    const db = b.kind === 'entry' ? b.e.date : b.l.date
    return db.localeCompare(da)
  })
  const dates = items.map((i) => (i.kind === 'entry' ? i.e.date : i.l.date))
  const first = dates[dates.length - 1]
  const today = todayISO()
  const pctOf = (p: number | null | undefined) => (p != null && book.pages ? Math.min(100, Math.round((p / book.pages) * 100)) : null)
  const cards = view.value.vista === 'cartoes'

  return (
    <section className="card rd" aria-label="Diário de leitura">
      <div className="rd-head">
        <div className="min-w-0">
          <h2 className="m-0 font-display text-xl font-semibold">Diário de leitura</h2>
          <span className="text-sm text-muted">
            {items.length ? `${items.length} ${items.length === 1 ? 'registro' : 'registros'} · de ${shortDate(first!)} a ${dates[0] === today ? 'hoje' : shortDate(dates[0]!)}` : 'Nenhum registro ainda'}
          </span>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <div className="seg" role="group" aria-label="Ver o diário como">
              <button type="button" className="seg-btn" aria-pressed={!cards} onClick={() => view.save({ vista: 'linha' })}>
                Linha do tempo
              </button>
              <button type="button" className="seg-btn" aria-pressed={cards} onClick={() => view.save({ vista: 'cartoes' })}>
                Cartões
              </button>
            </div>
          )}
          <Button size="sm" onClick={() => setEditing({ entry: null })}>
            <Plus /> Novo registro
          </Button>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="m-0 text-sm text-muted">Cada atualização vira uma página do diário: a página em que você está, o capítulo, o que leu, como se sentiu, o que gostou ou não, reflexões, trechos e fotos. Só a página é obrigatória.</p>
      ) : (
        <ol className={cn('rd-list', cards ? 'is-cards' : 'is-line')}>
          {items.map((it) =>
            it.kind === 'entry' ? (
              <EntryView key={it.e.id} e={it.e} pct={pctOf(it.e.page)} onEdit={() => setEditing({ entry: it.e })} onRemove={() => window.confirm(`Excluir a entrada de ${longDate(it.e.date)}? Fica na Lixeira por 30 dias.`) && remove.mutate(it.e, 'Entrada excluída')} />
            ) : (
              <li key={`old:${it.l.id}`} className="rd-item is-old">
                <div className="rd-when">
                  <b>{longDate(it.l.date)}</b>
                  <span>
                    p. {it.l.page}
                    {pctOf(it.l.page) != null ? ` (${pctOf(it.l.page)}%)` : ''}
                  </span>
                  <span className="rd-tag">anotação antiga</span>
                </div>
                {it.l.note ? <p className="rd-body">{it.l.note}</p> : <p className="rd-body text-muted">Entrada curtinha, só com a página.</p>}
                <div className="rd-actions">
                  <button type="button" className="link-btn" onClick={() => setEditing({ entry: null, from: it.l })}>
                    Escrever mais
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir a anotação de ${longDate(it.l.date)}`} onClick={() => window.confirm(`Excluir a anotação de ${longDate(it.l.date)}?`) && patch({ readingLog: book.readingLog.filter((x) => x.id !== it.l.id) })}>
                    <Trash2 aria-hidden />
                  </button>
                </div>
              </li>
            ),
          )}
        </ol>
      )}
      <EntryDialog
        book={book}
        entries={entries}
        target={shownNew ? { entry: null } : editing}
        patch={patch}
        onClose={() => {
          setEditing(null)
          if (openNew) onOpenedNew?.()
        }}
      />
    </section>
  )
}

export function EntryView({ e, pct, onEdit, onRemove }: { e: ReadingEntry; pct: number | null; onEdit: () => void; onRemove: () => void }) {
  const book = useCollection('books').data?.find((b) => b.id === e.bookId)
  return (
    <li className="rd-item">
      <div className="rd-when">
        <b>{longDate(e.date)}</b>
        {e.page != null && (
          <span>
            {e.pageFrom != null ? `p. ${e.pageFrom}–` : 'p. '}
            {e.page}
            {pct != null ? ` (${pct}%)` : ''}
          </span>
        )}
        {e.pageFrom != null && e.page != null && e.page > e.pageFrom && <span>· {e.page - e.pageFrom} páginas lidas</span>}
        {e.minutes ? <span>· {e.minutes >= 60 ? `${Math.floor(e.minutes / 60)}h${e.minutes % 60 ? String(e.minutes % 60).padStart(2, '0') : ''}` : `${e.minutes} min`}</span> : null}
        {e.chapter && <span>· {e.chapter}</span>}
        {e.topic && <span className="rd-tag">{e.topic}</span>}
      </div>
      {e.feelings.length > 0 && (
        <div className="rd-feel" aria-label="Como me senti">
          {e.feelings.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      )}
      {e.body ? <p className="rd-body">{e.body}</p> : null}
      {(e.liked || e.disliked) && (
        <div className="rd-ld">
          {e.liked && (
            <p>
              <Heart aria-hidden /> <b>Gostei:</b> {e.liked}
            </p>
          )}
          {e.disliked && (
            <p>
              <X aria-hidden /> <b>Não gostei:</b> {e.disliked}
            </p>
          )}
        </div>
      )}
      {e.reflections && (
        <p className="rd-refl">
          <b>Reflexões:</b> {e.reflections}
        </p>
      )}
      {e.quotes.map((q) => (
        <blockquote key={q.id} className="rd-quote">
          “{q.text}”{q.page != null && <small> p. {q.page}</small>}
        </blockquote>
      ))}
      {e.photos.length > 0 && (
        <div className="rd-photos">
          {e.photos.map((p) => (
            <Photo key={p} src={p} alt="Foto da leitura" />
          ))}
        </div>
      )}
      {!e.body && !e.feelings.length && !e.liked && !e.disliked && !e.reflections && !e.quotes.length && !e.photos.length && <p className="rd-body text-muted">Entrada curtinha, só com a página.</p>}
      <div className="rd-actions">
        <ToStudyButton compact quote={!e.body && e.quotes.length > 0} text={e.body?.trim() || e.reflections?.trim() || e.quotes.map((q) => q.text).join('\n')} source={[book?.title, longDate(e.date)].filter(Boolean).join(', ')} from={{ type: 'livro', id: e.bookId }} />
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a entrada de ${longDate(e.date)}`} onClick={onEdit}>
          <Pencil aria-hidden />
        </button>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir a entrada de ${longDate(e.date)}`} onClick={onRemove}>
          <Trash2 aria-hidden />
        </button>
      </div>
    </li>
  )
}

export function EntryDialog({ book, entries, target, patch, onClose }: { book: Book; entries: ReadingEntry[]; target: EntryTarget | null; patch: (p: Partial<Book>) => void; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()} title={target?.entry ? (target.entry.topic ? `Impressão de ${longDate(target.entry.date)}` : `Registro de ${longDate(target.entry.date)}`) : target?.topic ? 'Nova impressão' : 'Novo registro de leitura'} eyebrow={`Diário de leitura · ${book.title}`}>
      {target && <EntryForm key={target.entry?.id ?? target.from?.id ?? 'nova'} book={book} entries={entries} entry={target.entry} from={target.from} topic={target.topic} patch={patch} onDone={onClose} />}
    </Dialog>
  )
}

function EntryForm({ book, entries, entry, from, topic: newTopic, patch, onDone }: { book: Book; entries: ReadingEntry[]; entry: ReadingEntry | null; from?: ReadingLog; topic?: string; patch: (p: Partial<Book>) => void; onDone: () => void }) {
  const insert = useInsert('reading_entries')
  const update = useUpdate('reading_entries')
  const today = todayISO()
  const uploaded = useRef<string[]>([])
  const [date, setDate] = useState(entry?.date ?? from?.date ?? today)
  const topic = entry ? (entry.topic ?? null) : (newTopic ?? null)
  const impression = !!topic
  const lastPage = entries.filter((x) => x.id !== entry?.id && !x.topic && x.page != null).sort((a, b) => b.date.localeCompare(a.date) || (b.page ?? 0) - (a.page ?? 0))[0]?.page
  const [page, setPage] = useState(entry?.page != null ? String(entry.page) : from ? String(from.page) : impression ? '' : book.currentPage ? String(book.currentPage) : '')
  const [pageFrom, setPageFrom] = useState(entry?.pageFrom != null ? String(entry.pageFrom) : entry || impression || from ? '' : String(lastPage ?? book.currentPage ?? ''))
  const [minutes, setMinutes] = useState(entry?.minutes ? String(entry.minutes) : '')
  const [subject, setSubject] = useState(topic ?? '')
  const entryId = useRef(entry?.id ?? newId())
  const [chapter, setChapter] = useState(entry?.chapter ?? '')
  const [body, setBody] = useState(entry?.body ?? from?.note ?? '')
  const [feelings, setFeelings] = useState<string[]>(entry?.feelings ?? [])
  const [liked, setLiked] = useState(entry?.liked ?? '')
  const [disliked, setDisliked] = useState(entry?.disliked ?? '')
  const [reflections, setReflections] = useState(entry?.reflections ?? '')
  // os trechos antigos ficam no registro; os novos vão para as Frases do livro (a mesma lista da página do livro)
  const [quotes, setQuotes] = useState<{ id: string; text: string; page: string; src: 'entry' | 'book'; note?: string }[]>(() => [
    ...(entry?.quotes ?? []).map((q) => ({ id: q.id, text: q.text, page: q.page != null ? String(q.page) : '', src: 'entry' as const, note: q.note })),
    ...(entry ? book.quotes.filter((q) => q.entryId === entry.id).map((q) => ({ id: q.id, text: q.text, page: q.page ?? '', src: 'book' as const, note: q.note })) : []),
  ])
  const [photos, setPhotos] = useState<string[]>(entry?.photos ?? [])
  const [error, setError] = useState<string | null>(null)

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const p = Number(page)
    const hasPage = page.trim() !== '' && Number.isFinite(p) && p >= 0
    if (!impression && !hasPage) return setError('Diga até que página você leu.')
    if (impression && !body.trim() && !quotes.some((q) => q.text.trim())) return setError('Escreva a sua impressão.')
    if (hasPage && book.pages && p > book.pages) return setError(`O livro tem ${book.pages} páginas.`)
    const pf = pageFrom.trim() ? Number(pageFrom) : null
    if (pf != null && hasPage && pf > p) return setError('A página de início precisa ser antes da página final.')
    const mins = minutes.trim() ? Math.round(Number(minutes)) : null
    if (mins != null && (!Number.isFinite(mins) || mins < 0 || mins > 1440)) return setError('O tempo vai de 0 a 1440 minutos.')
    if (!date) return setError('Escolha a data.')
    if (date > today) return setError('A data não pode ser depois de hoje.')
    const qs: ReadingQuote[] = quotes.filter((q) => q.src === 'entry' && q.text.trim()).map((q) => ({ id: q.id, text: q.text.trim().slice(0, 4000), page: q.page.trim() && Number.isFinite(Number(q.page)) ? Math.round(Number(q.page)) : null, note: q.note?.trim() || undefined }))
    const id = entryId.current
    const bookQs = quotes.filter((q) => q.src === 'book' && q.text.trim()).map((q) => ({ id: q.id, text: q.text.trim().slice(0, 2000), page: q.page.trim() ? q.page.trim().slice(0, 20) : undefined, note: q.note?.trim() || undefined, date, entryId: id }))
    const data = { bookId: book.id, date, page: hasPage ? Math.round(p) : null, pageFrom: hasPage && pf != null ? Math.round(pf) : null, minutes: mins, topic: impression ? subject.trim().slice(0, 40) || 'Outro' : null, chapter: chapter.trim() || null, body: body.trim() || null, feelings, liked: liked.trim() || null, disliked: disliked.trim() || null, reflections: reflections.trim() || null, quotes: qs, photos }
    for (const r of entry?.photos ?? []) if (!photos.includes(r)) void deletePhoto(r)
    if (entry) update.mutate({ id: entry.id, patch: data })
    else insert.mutate({ ...data, id })
    const bookPatch: Partial<Book> = {}
    const otherQuotes = book.quotes.filter((q) => q.entryId !== id)
    if (bookQs.length || otherQuotes.length !== book.quotes.length) bookPatch.quotes = [...otherQuotes, ...bookQs]
    // a página atual do livro acompanha o último registro com página (pela data)
    const others = entries.filter((x) => x.id !== entry?.id && !x.topic && x.page != null)
    const latest = hasPage && !impression ? [...others, { ...data, createdAt: 'z' }].sort((a, b) => b.date.localeCompare(a.date) || (b.page ?? 0) - (a.page ?? 0))[0]! : null
    if (from) bookPatch.readingLog = book.readingLog.filter((x) => x.id !== from.id)
    if (latest && data.page != null && latest.date === data.date && latest.page === data.page) {
      // hoje: também entra no ritmo (páginas por dia), como o “Estou na página”
      if (date === today) Object.assign(bookPatch, logPage({ ...book, readingLog: bookPatch.readingLog ?? book.readingLog }, data.page, today, newId().slice(0, 8)), bookPatch.quotes ? { quotes: bookPatch.quotes } : {})
      else Object.assign(bookPatch, { currentPage: data.page, ...(book.status === 'quero' ? { status: 'lendo' as const, startedOn: book.startedOn ?? date } : {}) })
    }
    if (Object.keys(bookPatch).length) patch(bookPatch)
    onDone()
  }
  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {impression ? (
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Data" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
          <label className="field">
            <span className="field-label">Sobre</span>
            <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {[...new Set([...IMPRESSION_TOPICS, ...(subject ? [subject] : [])])].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 tablet:grid-cols-4">
            <TextField label="Data" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
            <TextField label="Da página" inputMode="numeric" value={pageFrom} onChange={(e) => setPageFrom(e.target.value.replace(/\D/g, '').slice(0, 5))} placeholder="opcional" />
            <TextField label="Até a página" inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, '').slice(0, 5))} hint={book.pages ? `de ${book.pages}` : undefined} required autoFocus={!entry} />
            <TextField label="Tempo (minutos)" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="opcional" />
          </div>
          {page.trim() && pageFrom.trim() && Number(page) >= Number(pageFrom) && (
            <p className="m-0 text-sm text-muted" aria-live="polite">
              {Number(page) - Number(pageFrom)} {Number(page) - Number(pageFrom) === 1 ? 'página lida' : 'páginas lidas'} neste registro
            </p>
          )}
          <TextField label="Capítulo" value={chapter} onChange={(e) => setChapter(e.target.value)} maxLength={200} placeholder="opcional" />
        </>
      )}
      <TextArea label={impression ? 'A minha impressão' : 'Comentários sobre o trecho'} value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} rows={impression ? 6 : 4} placeholder={impression ? 'Personagens, teorias, o que espera, o que decepcionou…' : 'Escreva quanto quiser (ou nada).'} autoFocus={impression && !entry} />
      <div className="flex flex-col gap-1.5">
        <span className="field-label">Como me senti</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Como me senti">
          {BASE_EMOTIONS.map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={feelings.includes(f)} onClick={() => setFeelings((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f].slice(0, 20)))}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextArea label="Gostei" value={liked} onChange={(e) => setLiked(e.target.value)} maxLength={4000} rows={2} />
        <TextArea label="Não gostei" value={disliked} onChange={(e) => setDisliked(e.target.value)} maxLength={4000} rows={2} />
      </div>
      <TextArea label="Impressões, teorias e observações" value={reflections} onChange={(e) => setReflections(e.target.value)} maxLength={8000} rows={2} />
      <fieldset className="rd-quotes-field">
        <legend className="field-label">Frases favoritas (vão também para as Frases do livro)</legend>
        {quotes.map((q, i) => (
          <div key={q.id} className="rd-quote-row">
            <TextArea label={`Frase ${i + 1}`} value={q.text} onChange={(e) => setQuotes((l) => l.map((x) => (x.id === q.id ? { ...x, text: e.target.value } : x)))} maxLength={4000} rows={2} />
            <TextField label="Página" inputMode="numeric" value={q.page} onChange={(e) => setQuotes((l) => l.map((x) => (x.id === q.id ? { ...x, page: e.target.value.replace(/\D/g, '').slice(0, 5) } : x)))} />
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar a frase ${i + 1}`} onClick={() => setQuotes((l) => l.filter((x) => x.id !== q.id))}>
              <X aria-hidden />
            </button>
            <TextArea label={`Meu comentário sobre a frase ${i + 1}`} value={q.note ?? ''} onChange={(e) => setQuotes((l) => l.map((x) => (x.id === q.id ? { ...x, note: e.target.value } : x)))} maxLength={1000} rows={2} />
          </div>
        ))}
        {quotes.length < 60 && (
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setQuotes((l) => [...l, { id: newId().slice(0, 8), text: '', page, src: 'book' }])}>
            <Plus /> Frase
          </Button>
        )}
      </fieldset>
      <PhotoField label="Fotos" value={photos} onChange={setPhotos} folder="leitura" max={12} onUploaded={(r) => uploaded.current.push(r)} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{entry ? 'Salvar' : impression ? 'Salvar impressão' : 'Salvar registro'}</Button>
      </div>
    </form>
  )
}
