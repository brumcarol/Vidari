import { useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { lookupBook, LookupError, type FoundBook } from '@/data/book-lookup'
import { BOOK_FORMATS, BOOK_MEDIA, BOOK_STATUSES, BOOK_VERSION_LABELS, BOOK_VERSIONS, type BookVersion, type Book, type BookMedia, type BookSize, type BookStatus } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_SIZE_LABELS, BOOK_STATUS_LABELS, bookStatusPatch } from '@/domain/books'
import { todayISO } from '@/lib/format'
import { GenrePicker, Poster, PosterField } from '../watch/parts'
import { cleanLinks, LinkListField, type NamedLink } from '../common/LinkListField'
import { FlowAnother, useCreateFlow } from '../common/createFlow'

/** Criar ou editar um livro. No livro novo, dá para buscar os dados pelo ISBN ou pelo título. */
export function BookDialog({ book, open, onOpenChange, onCreated }: { book: Book | null; open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={book ? `Editar ${book.title}` : 'Novo livro'} eyebrow="Biblioteca › Livros">
      {open && <Form key={book?.id ?? 'novo'} book={book} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

const num = (s: string) => (s.trim() && Number.isFinite(Number(s.replace(',', '.'))) ? Number(s.replace(',', '.')) : null)
const int = (s: string) => {
  const n = num(s)
  return n === null ? null : Math.round(n)
}
const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','))

function Form({ book, onDone, onCreated }: { book: Book | null; onDone: () => void; onCreated?: (id: string) => void }) {
  const flow = useCreateFlow()
  const insert = useInsert('books')
  const update = useUpdate('books')
  const remove = useRemove('books')
  const uploaded = useRef<string[]>([])
  const sagas = useCollection('sagas').data ?? []
  const insertSaga = useInsert('sagas')
  const [title, setTitle] = useState(book?.title ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [publisher, setPublisher] = useState(book?.publisher ?? '')
  const [year, setYear] = useState(book?.year ? String(book.year) : '')
  const [isbn, setIsbn] = useState(book?.isbn ?? '')
  const [pages, setPages] = useState(book?.pages ? String(book.pages) : '')
  const [status, setStatus] = useState<BookStatus>(book?.status ?? 'quero')
  const [media, setMedia] = useState<BookMedia | ''>(book?.bookFormat ?? 'fisico')
  const [size, setSize] = useState<BookSize>(book?.format ?? 'padrao')
  const [cover, setCover] = useState<string | null>(book?.cover ?? null)
  const [coverType, setCoverType] = useState<'brochura' | 'capa_dura'>(book?.coverType ?? 'brochura')
  const [heightCm, setHeightCm] = useState(str(book?.heightCm))
  const [widthCm, setWidthCm] = useState(str(book?.widthCm))
  const [thickCm, setThickCm] = useState(str(book?.thicknessCm))
  const [genreIds, setGenreIds] = useState<string[]>(book?.genreIds ?? [])
  const [synopsis, setSynopsis] = useState(book?.synopsis ?? '')
  const [language, setLanguage] = useState(book?.language ?? '')
  const [seriesName, setSeriesName] = useState(sagas.find((x) => x.id === book?.sagaId)?.name ?? book?.seriesName ?? '')
  const [links, setLinks] = useState<NamedLink[]>(book?.links ?? [])
  const [seriesOrder, setSeriesOrder] = useState(book?.seriesOrder ? String(book.seriesOrder) : '')
  const [startedOn, setStartedOn] = useState(book?.startedOn ?? '')
  const [finishedOn, setFinishedOn] = useState(book?.finishedOn ?? '')
  const [boughtAt, setBoughtAt] = useState(book?.boughtAt ?? '')
  const [lentTo, setLentTo] = useState(book?.lentTo ?? '')
  const [versions, setVersions] = useState<BookVersion[]>(book?.versions ?? [])
  const [kindle, setKindle] = useState(!!book?.kindle)
  const [audiobookUrl, setAudiobookUrl] = useState(book?.audiobookUrl ?? '')
  const [pdfUrl, setPdfUrl] = useState(book?.pdfUrl ?? '')
  const [playlistUrl, setPlaylistUrl] = useState(book?.playlistUrl ?? book?.spine.playlist ?? '')
  const [error, setError] = useState<string | null>(null)

  const fill = (f: FoundBook) => {
    setTitle(f.title)
    if (f.author) setAuthor(f.author)
    if (f.publisher) setPublisher(f.publisher)
    if (f.year) setYear(String(f.year))
    if (f.isbn) setIsbn(f.isbn)
    if (f.pages) setPages(String(f.pages))
    if (f.cover) setCover(f.cover)
    if (f.synopsis) setSynopsis(f.synopsis)
    if (f.language) setLanguage(f.language)
  }

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê o nome do livro.')
    const y = int(year)
    if (y !== null && (y < 0 || y > 2200)) return setError('O ano precisa estar entre 0 e 2200.')
    const p = int(pages)
    if (p !== null && (p < 1 || p > 30000)) return setError('O número de páginas precisa estar entre 1 e 30000.')
    const h = num(heightCm)
    const w = num(widthCm)
    const th = num(thickCm)
    if (h !== null && (h < 5 || h > 80)) return setError('A altura precisa estar entre 5 e 80 cm.')
    if (w !== null && (w < 3 || w > 60)) return setError('A largura precisa estar entre 3 e 60 cm.')
    if (th !== null && (th < 0.1 || th > 30)) return setError('A grossura precisa estar entre 0,1 e 30 cm.')
    const ln = cleanLinks(links)
    if (ln.error) return setError(ln.error)
    const urls = { audiobookUrl: audiobookUrl.trim(), pdfUrl: pdfUrl.trim(), playlistUrl: playlistUrl.trim() }
    if (Object.values(urls).some((u) => u && !/^https?:\/\//i.test(u))) return setError('Os links de “Onde ler e ouvir” precisam começar com http:// ou https://')
    // a saga: a que já existe com este nome (sem ligar para maiúsculas), ou uma nova
    const sagaName = seriesName.trim().replace(/\s+/g, ' ')
    const saga = sagaName ? sagas.find((x) => x.name.trim().toLowerCase() === sagaName.toLowerCase()) : null
    const sagaId = !sagaName ? null : (saga?.id ?? insertSaga.mutate({ name: sagaName.slice(0, 200), author: author.trim() || null, links: [], favorite: false, position: Date.now() }))
    const today = todayISO()
    const dates = bookStatusPatch({ startedOn: startedOn || null, finishedOn: finishedOn || null, pages: p, currentPage: book?.currentPage ?? null }, status, today)
    const data: Partial<Book> = {
      title: t,
      author: author.trim() || null,
      publisher: publisher.trim() || null,
      year: y,
      isbn: isbn.trim().slice(0, 20) || null,
      pages: p,
      status,
      bookFormat: media || null,
      format: size,
      coverType,
      heightCm: size === 'outro' ? h : null,
      widthCm: size === 'outro' ? w : null,
      thicknessCm: th,
      cover,
      genreIds,
      synopsis: synopsis.trim() || null,
      language: language.trim() || null,
      seriesName: saga?.name ?? (sagaName || null),
      seriesOrder: sagaName ? int(seriesOrder) : null,
      sagaId,
      links: ln.links,
      versions,
      kindle,
      audiobookUrl: urls.audiobookUrl || null,
      pdfUrl: urls.pdfUrl || null,
      playlistUrl: urls.playlistUrl || null,
      // a playlist antiga (da aba Na estante) passa a morar em playlistUrl
      ...(book?.spine.playlist ? { spine: { ...book.spine, playlist: undefined } } : {}),
      startedOn: dates.startedOn ?? (startedOn || null),
      finishedOn: dates.finishedOn ?? (finishedOn || null),
      ...(dates.currentPage !== undefined ? { currentPage: dates.currentPage } : {}),
      boughtAt: boughtAt.trim() || null,
      lentTo: lentTo.trim() || null,
    }
    if (book?.cover && book.cover !== cover) void deletePhoto(book.cover)
    if (book) update.mutate({ id: book.id, patch: data })
    else {
      const id = insert.mutate({ ...(data as Omit<Book, 'id' | 'createdAt' | 'updatedAt'>), rating: null, currentPage: data.currentPage ?? null, spine: {}, shelfPose: 'em_pe', stackOn: null, quotes: [], readingLog: [], position: Date.now() })
      if (flow.ctx?.another) return flow.after(id, onDone, 'Livro criado')
      onCreated?.(id)
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {!book && <Lookup onPick={fill} />}
      <TextField label="Nome do livro" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Autora ou autor" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={300} />
        <TextField label="Editora" value={publisher} onChange={(e) => setPublisher(e.target.value)} maxLength={200} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Ano" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <TextField label="Páginas" inputMode="numeric" value={pages} onChange={(e) => setPages(e.target.value.replace(/\D/g, '').slice(0, 5))} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as BookStatus)} options={BOOK_STATUSES.map((s) => ({ value: s, label: BOOK_STATUS_LABELS[s] }))} />
        <SelectField label="Tipo" value={media} onChange={(e) => setMedia(e.target.value as BookMedia)} options={BOOK_MEDIA.map((m) => ({ value: m, label: BOOK_MEDIA_LABELS[m] }))} />
      </div>
      <GenrePicker kind="livro" value={genreIds} onChange={setGenreIds} />
      <PosterField label="Capa" value={cover} onChange={setCover} folder="capas" onUploaded={(r) => uploaded.current.push(r)} />

      <fieldset className="m-0 flex flex-col gap-3 rounded-[var(--v-radius-md)] border border-line p-3">
        <legend className="field-label px-1">O livro de verdade (para a Estante)</legend>
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          <SelectField label="Tamanho" value={size} onChange={(e) => setSize(e.target.value as BookSize)} options={BOOK_FORMATS.map((f) => ({ value: f, label: BOOK_SIZE_LABELS[f] }))} />
          <SelectField
            label="Tipo de capa"
            value={coverType}
            onChange={(e) => setCoverType(e.target.value as 'brochura' | 'capa_dura')}
            options={[
              { value: 'brochura', label: 'Brochura (capa mole)' },
              { value: 'capa_dura', label: 'Capa dura' },
            ]}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {size === 'outro' && (
            <>
              <TextField label="Altura (cm)" inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value.replace(/[^\d,.]/g, '').slice(0, 5))} />
              <TextField label="Largura (cm)" inputMode="decimal" value={widthCm} onChange={(e) => setWidthCm(e.target.value.replace(/[^\d,.]/g, '').slice(0, 5))} />
            </>
          )}
          <TextField label="Grossura (cm)" inputMode="decimal" value={thickCm} onChange={(e) => setThickCm(e.target.value.replace(/[^\d,.]/g, '').slice(0, 5))} hint="Opcional: sem ela, vem das páginas." />
        </div>
      </fieldset>

      <TextArea label="Sinopse" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} maxLength={6000} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="ISBN" value={isbn} onChange={(e) => setIsbn(e.target.value.slice(0, 20))} />
        <TextField label="Idioma" value={language} onChange={(e) => setLanguage(e.target.value)} maxLength={40} placeholder="ex.: Português" />
        <TextField label="Saga" value={seriesName} onChange={(e) => setSeriesName(e.target.value)} maxLength={200} placeholder="se fizer parte de uma" list="vidari-sagas" hint={sagas.length ? 'Escolha uma da lista ou escreva o nome de uma nova.' : 'Escreva o nome; a saga é criada sozinha.'} />
        <datalist id="vidari-sagas">
          {sagas.map((x) => (
            <option key={x.id} value={x.name} />
          ))}
        </datalist>
        {seriesName.trim() && <TextField label="Número na saga" inputMode="numeric" value={seriesOrder} onChange={(e) => setSeriesOrder(e.target.value.replace(/\D/g, '').slice(0, 3))} />}
      </div>
      <fieldset className="m-0 flex flex-col gap-3 rounded-[var(--v-radius-md)] border border-line p-3">
        <legend className="field-label px-1">Onde ler e ouvir</legend>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Versões que eu tenho">
          <span className="text-sm text-muted">Tenho em:</span>
          {BOOK_VERSIONS.map((v) => (
            <button key={v} type="button" className="chip" aria-pressed={versions.includes(v)} onClick={() => setVersions((l) => (l.includes(v) ? l.filter((x) => x !== v) : BOOK_VERSIONS.filter((x) => x === v || l.includes(x))))}>
              {BOOK_VERSION_LABELS[v]}
            </button>
          ))}
          <button type="button" className="chip" aria-pressed={kindle} onClick={() => setKindle((k) => !k)}>
            Tenho no Kindle
          </button>
        </div>
        <TextField label="Audiobook (link)" type="url" value={audiobookUrl} onChange={(e) => setAudiobookUrl(e.target.value)} maxLength={2000} placeholder="https://" />
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          <TextField label="PDF (link)" type="url" value={pdfUrl} onChange={(e) => setPdfUrl(e.target.value)} maxLength={2000} placeholder="https://" />
          <TextField label="Playlist (link)" type="url" value={playlistUrl} onChange={(e) => setPlaylistUrl(e.target.value)} maxLength={2000} placeholder="Spotify, YouTube…" hint="As playlists do Ouvir você liga em Ligações." />
        </div>
      </fieldset>
      <LinkListField label="Outros links e materiais (Goodreads, Skoob, onde comprar…)" value={links} onChange={setLinks} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Comecei" type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} />
        <TextField label="Terminei" type="date" value={finishedOn} onChange={(e) => setFinishedOn(e.target.value)} />
        <TextField label="Onde comprei" value={boughtAt} onChange={(e) => setBoughtAt(e.target.value)} maxLength={200} />
        <TextField label="Emprestado para" value={lentTo} onChange={(e) => setLentTo(e.target.value)} maxLength={200} />
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {book && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(book, 'Livro excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!book && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{book ? 'Salvar' : 'Criar livro'}</Button>
      </div>
    </form>
  )
}

/** Buscar os dados pelo ISBN ou pelo título (Google Livros e Open Library). */
function Lookup({ onPick }: { onPick: (f: FoundBook) => void }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<FoundBook[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const run = async () => {
    if (!q.trim() || busy) return
    setBusy(true)
    setError(null)
    setFound(null)
    try {
      setFound(await lookupBook(q))
    } catch (e) {
      setError(e instanceof LookupError ? e.message : 'Não deu para buscar agora.')
    }
    setBusy(false)
  }
  return (
    <section className="book-lookup" aria-label="Buscar os dados do livro">
      <span className="field-label">Buscar os dados sozinho</span>
      <div className="flex items-center gap-2">
        <input
          className="input min-w-0 flex-1"
          aria-label="ISBN ou título do livro"
          placeholder="ISBN ou título do livro"
          value={q}
          maxLength={200}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void run()
            }
          }}
        />
        <Button variant="secondary" onClick={() => void run()} disabled={!q.trim() || busy}>
          <Search /> {busy ? 'Buscando…' : 'Buscar'}
        </Button>
      </div>
      <span className="text-xs text-muted">O ISBN fica na contracapa, perto do código de barras. Escolha o resultado e os campos se preenchem; dá para mudar tudo depois.</span>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      {found && found.length === 0 && <p className="m-0 text-sm text-muted">Nada encontrado. Tente o título com o nome da autora, ou preencha à mão.</p>}
      {found && found.length > 0 && (
        <ul className="book-found" aria-label="Resultados">
          {found.map((f) => (
            <li key={f.key}>
              <button
                type="button"
                className="book-found-item"
                aria-pressed={picked === f.key}
                onClick={() => {
                  setPicked(f.key)
                  onPick(f)
                }}
              >
                <Poster src={f.cover} title={f.title} className="poster-xs" />
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="line-clamp-2 text-sm">{f.title}</b>
                  <span className="truncate text-xs text-muted">{[f.author, f.publisher, f.year, f.pages ? `${f.pages} pág.` : null].filter(Boolean).join(' · ')}</span>
                  <span className="text-[0.68rem] text-muted">{f.source}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
