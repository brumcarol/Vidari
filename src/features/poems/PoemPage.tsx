import { useMemo, useState, type CSSProperties } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeft, BookOpen, Copy, FileDown, History, MoreHorizontal, Pencil, Square, Volume2, Wrench } from 'lucide-react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import type { Poem, PoemStyle } from '@/domain/entities'
import { poemName, sortPoems } from '@/domain/poems'
import { useUpdate } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button, Dialog, EmptyState, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { FavStar } from '../common/FavStar'
import { CoverArt, fullStyle, paperById, PoemText, sheetVars, useFont } from './look'
import { usePoemActions, usePoemsData } from './data'
import { bornFromBlank, PoemEditor } from './PoemEditor'
import { AppearancePanel, CoverDialog, DetailsPanel, ReadingPanel, RefsPanel, VersionsPanel } from './PoemPanels'
import { ReadingMode, speechText, useSpeech } from './ReadingMode'
import { PoemPdfDialog } from './PoemPdf'
import { LinksPanel } from '../links/LinksPanel'

export type PoemSearch = { modo?: 'escrever' | 'ler' }
export const validatePoemSearch = (s: Record<string, unknown>): PoemSearch => (s.modo === 'escrever' || s.modo === 'ler' ? { modo: s.modo } : {})

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** /palavras/poemas/poema/<id>: o poema (ler) ou a folha (escrever). /palavras/poemas/poema/novo começa um poema. */
export function PoemRoutePage() {
  const { id } = useParams({ strict: false }) as { id: string }
  const search = useSearch({ strict: false }) as PoemSearch
  const data = usePoemsData()
  const poem = data.poems.find((p) => p.id === id) ?? null
  // a mesma folha continua quando o poema novo ganha endereço (sem piscar nem perder o foco)
  if (id === 'novo') return <WriteView key="novo" poem={null} />
  if (!poem) {
    if (data.loading) return <p className="pm-status">Abrindo o poema…</p>
    if (data.error) return <p className="pm-status">Não deu para abrir o poema agora. Confira a internet e tente de novo.</p>
    return (
      <div className="pm-status">
        <EmptyState title="Este poema não está aqui.">Talvez tenha ido para a Lixeira (Sistema › Lixeira). Lá dá para restaurar por 30 dias.</EmptyState>
        <Link to={'/palavras/poemas' as never} className="font-semibold text-brand">
          Voltar a Poemas
        </Link>
      </div>
    )
  }
  return search.modo === 'escrever' ? <WriteView key={poem.id === bornFromBlank.id ? 'novo' : poem.id} poem={poem} /> : <ReadView key={poem.id} poem={poem} startReading={search.modo === 'ler'} />
}

/* ------------------------------------------------------------------ Escrever */

type Tab = 'aparencia' | 'capa' | 'detalhes' | 'referencias'
const TABS: { id: Tab; label: string }[] = [
  { id: 'aparencia', label: 'Aparência' },
  { id: 'capa', label: 'Capa' },
  { id: 'detalhes', label: 'Detalhes' },
  { id: 'referencias', label: 'Referências' },
]

function WriteView({ poem }: { poem: Poem | null }) {
  const [focus, setFocus] = useState(false)
  const [tab, setTab] = useState<Tab>('aparencia')
  const navigate = useNavigate()
  const data = usePoemsData()
  const update = useUpdate('poems')
  const [cover, setCover] = useState(false)
  const [version, setVersion] = useState(false)
  const actions = usePoemActions()
  const setStyle = (style: PoemStyle) => poem && update.mutate({ id: poem.id, patch: { style } })
  const meta = useMeta(data.poems)
  const aside = (
    <aside className="pm-aside" aria-label="Opções do poema">
      {poem ? (
        <>
          <div className="pm-tabs" role="tablist" aria-label="Opções do poema">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="pm-tab" onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={TABS.find((t) => t.id === tab)!.label}>
            {tab === 'aparencia' && <AppearancePanel poem={poem} onChange={setStyle} />}
            {tab === 'capa' && (
              <div className="pm-panel">
                {poem.cover ? <CoverArt cover={poem.cover} fallbackTitle={poem.title ?? ''} size="sm" /> : <p className="pm-hint">Sem capa. A capa é opcional e fica separada do texto.</p>}
                <Button size="sm" variant="secondary" className="self-start" onClick={() => setCover(true)}>
                  {poem.cover ? 'Mudar a capa' : 'Criar uma capa'}
                </Button>
              </div>
            )}
            {tab === 'detalhes' && <DetailsPanel poem={poem} collections={data.collections} categories={meta.categories} tagSuggestions={meta.tags} />}
            {tab === 'referencias' && <RefsPanel poem={poem} compact />}
          </div>
        </>
      ) : (
        <p className="pm-hint">Escreva a primeira palavra: o poema é guardado na hora e aqui aparecem a aparência, a capa, os detalhes e as referências.</p>
      )}
    </aside>
  )
  return (
    <div className="pm-page is-write">
      {!focus && (
        <div className="pm-toolbar">
          <Link to={'/palavras/poemas' as never} className="pm-back">
            <ArrowLeft aria-hidden /> Poemas
          </Link>
          {poem && (
            <span className="pm-toolbar-acts">
              <Button size="sm" variant="secondary" onClick={() => void navigate({ to: '/palavras/poemas/poema/$id', params: { id: poem.id }, search: {} } as never)}>
                <BookOpen /> Ler
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setVersion(true)}>
                <History /> Salvar versão
              </Button>
              <Button size="sm" variant="ghost" onClick={() => actions.duplicate(poem)}>
                <Copy /> Duplicar
              </Button>
              <FavStar on={poem.favorite} label={`“${poemName(poem)}”`} onChange={() => actions.toggleFav(poem)} />
              <MoreMenu poem={poem} />
            </span>
          )}
        </div>
      )}
      <PoemEditor poem={poem} focusMode={focus} onFocusMode={setFocus} onAside={aside} />
      {poem && <CoverDialog open={cover} onOpenChange={setCover} value={poem.cover} fallbackTitle={poem.title ?? ''} folder="poemas" onSave={(c) => update.mutate({ id: poem.id, patch: { cover: c } })} />}
      {poem && <VersionDialog open={version} onOpenChange={setVersion} poem={poem} />}
    </div>
  )
}

/** Salvar uma versão com uma observação (opcional). Abre num passo à parte: assim o texto que está na folha já foi salvo. */
function VersionDialog({ open, onOpenChange, poem }: { open: boolean; onOpenChange: (o: boolean) => void; poem: Poem }) {
  const data = usePoemsData()
  const actions = usePoemActions()
  const [note, setNote] = useState('')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Salvar versão" eyebrow={poemName(poem)}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          actions.saveVersion(poem, data.versions, note)
          setNote('')
          onOpenChange(false)
          toast({ message: 'Versão salva. Ela fica na página do poema, em Versões.' })
        }}
      >
        <p className="m-0 text-sm text-muted">Guarda o texto de agora como está. Depois dá para comparar e restaurar.</p>
        <TextField label="Observação (opcional)" value={note} maxLength={1000} placeholder="ex.: troquei o final" onChange={(e) => setNote(e.target.value)} autoFocus />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!poem.body.trim()}>
            Salvar versão
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

/** Categorias e etiquetas que ela já usou (para sugerir). */
export function useMeta(poems: Poem[]) {
  return useMemo(() => {
    const cats = new Map<string, string>()
    const tags = new Map<string, string>()
    for (const p of poems) {
      if (p.category?.trim()) cats.set(p.category.trim().toLowerCase(), p.category.trim())
      for (const t of p.tags) tags.set(t.toLowerCase(), t)
    }
    const sort = (m: Map<string, string>) => [...m.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    return { categories: sort(cats), tags: sort(tags) }
  }, [poems])
}

function MoreMenu({ poem }: { poem: Poem }) {
  const actions = usePoemActions()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button size="sm" variant="ghost" aria-label="Mais ações do poema">
          <MoreHorizontal /> Mais
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover pm-menu" align="end" sideOffset={6} collisionPadding={12}>
          <button type="button" onClick={() => (setOpen(false), void navigate({ to: '/palavras/poemas/oficina', search: { poema: poem.id } } as never))}>
            <Wrench aria-hidden /> Revisar na Oficina
          </button>
          <button type="button" onClick={() => (setOpen(false), actions.setArchived(poem, !poem.archived))}>
            {poem.archived ? 'Tirar dos arquivados' : 'Arquivar'}
          </button>
          <button
            type="button"
            className="is-danger"
            onClick={() => {
              setOpen(false)
              if (actions.removeWithConfirm([poem])) void navigate({ to: '/palavras/poemas/biblioteca' } as never)
            }}
          >
            Excluir
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/* ------------------------------------------------------------------ Ler */

function ReadView({ poem, startReading }: { poem: Poem; startReading: boolean }) {
  const data = usePoemsData()
  const navigate = useNavigate()
  const actions = usePoemActions()
  const update = useUpdate('poems')
  const speech = useSpeech()
  const [reading, setReading] = useState(startReading)
  const [cover, setCover] = useState(false)
  const [pdf, setPdf] = useState(false)
  const style = fullStyle(poem.style)
  useFont(style.font)
  const paper = paperById(style.paper)
  const list = useMemo(() => sortPoems(data.poems.filter((p) => !p.archived || p.id === poem.id), 'editado'), [data.poems, poem.id])
  const mine = data.versions.filter((v) => v.poemId === poem.id).length
  const inCollections = data.collections.filter((c) => c.poemIds.includes(poem.id))
  const toggleLine = (line: string) => update.mutate({ id: poem.id, patch: { favLines: poem.favLines.includes(line) ? poem.favLines.filter((l) => l !== line) : [...poem.favLines, line].slice(0, 300) } })
  const edit = () => void navigate({ to: '/palavras/poemas/poema/$id', params: { id: poem.id }, search: { modo: 'escrever' } } as never)
  return (
    <div className="pm-page">
      <div className="pm-toolbar">
        <Link to={'/palavras/poemas/biblioteca' as never} className="pm-back">
          <ArrowLeft aria-hidden /> Biblioteca
        </Link>
        <span className="pm-toolbar-acts">
          <Button size="sm" onClick={edit}>
            <Pencil /> Editar
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setReading(true)}>
            <BookOpen /> Modo leitura
          </Button>
          {speech.supported && (
            <Button size="sm" variant="secondary" aria-pressed={speech.speaking} onClick={() => (speech.speaking ? speech.stop() : speech.speak(speechText(poem)))}>
              {speech.speaking ? <Square /> : <Volume2 />} {speech.speaking ? 'Parar a voz' : 'Ouvir em voz alta'}
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setPdf(true)}>
            <FileDown /> PDF
          </Button>
          <Button size="sm" variant="ghost" onClick={() => actions.duplicate(poem)}>
            <Copy /> Duplicar
          </Button>
          <FavStar on={poem.favorite} label={`“${poemName(poem)}”`} onChange={() => actions.toggleFav(poem)} />
          <MoreMenu poem={poem} />
        </span>
      </div>
      <div className="pm-read-grid">
        <div className="flex min-w-0 flex-col gap-4">
          {poem.archived && (
            <p className="pm-note">
              Este poema está arquivado.{' '}
              <button type="button" className="pm-linkbtn" onClick={() => actions.setArchived(poem, false)}>
                Tirar dos arquivados
              </button>
            </p>
          )}
          <div className="pm-read-head">
            {poem.cover ? (
              <button type="button" className="pm-cover-btn" aria-label="Mudar a capa" onClick={() => setCover(true)}>
                <CoverArt cover={poem.cover} fallbackTitle={poem.title ?? ''} size="sm" />
              </button>
            ) : (
              <button type="button" className="pm-cover-add" onClick={() => setCover(true)}>
                + capa
              </button>
            )}
            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                <span className={cn('pm-badge', poem.status === 'pronto' && 'is-ready')}>{poem.status === 'pronto' ? 'Pronto' : 'Rascunho'}</span>
                {poem.category && <span className="pm-badge">{poem.category}</span>}
                {poem.tags.map((t) => (
                  <span key={t} className="pm-badge is-tag">
                    #{t}
                  </span>
                ))}
                {inCollections.map((c) => (
                  <Link key={c.id} to={'/palavras/poemas/colecoes' as never} search={{ c: c.id } as never} className="pm-badge is-col">
                    {c.name}
                  </Link>
                ))}
              </div>
              <p className="m-0 text-xs text-muted">
                criado {fmt(poem.createdAt)} · editado {fmt(poem.editedAt)}
                {mine ? ` · ${mine} ${mine === 1 ? 'versão' : 'versões'}` : ''}
              </p>
            </div>
          </div>
          <article className={cn('pm-sheet is-read', paper.lines && 'is-lined', paper.dark && 'is-dark')} style={sheetVars(style) as CSSProperties} aria-label="Poema">
            <h1 className="pm-read-title">{poem.title || <span className="text-muted">Sem título</span>}</h1>
            <PoemText body={poem.body} favLines={poem.favLines} onLine={toggleLine} emptyText="Ainda sem texto. Toque em Editar para escrever." />
          </article>
          <p className="pm-hint">Toque num verso para marcar como favorito: ele fica destacado e aparece no Mapa da escrita.</p>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card pm-side-card" aria-labelledby="pm-refs-h">
            <h2 id="pm-refs-h" className="pm-h2">
              Referências
            </h2>
            <RefsPanel poem={poem} />
          </section>
          <section className="card pm-side-card" aria-labelledby="pm-links-h">
            <h2 id="pm-links-h" className="pm-h2">
              Ligações
            </h2>
            <LinksPanel me={{ type: 'poema', id: poem.id }} name="este poema" />
          </section>
          <section className="card pm-side-card" aria-labelledby="pm-leitura-h">
            <h2 id="pm-leitura-h" className="pm-h2">
              Minha leitura
            </h2>
            <ReadingPanel poem={poem} />
          </section>
          <section className="card pm-side-card" aria-labelledby="pm-versoes-h">
            <h2 id="pm-versoes-h" className="pm-h2">
              Versões
            </h2>
            <VersionsPanel poem={poem} versions={data.versions} />
          </section>
        </div>
      </div>
      {reading && <ReadingMode poem={poem} list={list} onClose={() => setReading(false)} onNavigate={(id) => void navigate({ to: '/palavras/poemas/poema/$id', params: { id }, search: { modo: 'ler' }, replace: true } as never)} />}
      <CoverDialog open={cover} onOpenChange={setCover} value={poem.cover} fallbackTitle={poem.title ?? ''} folder="poemas" onSave={(c) => update.mutate({ id: poem.id, patch: { cover: c } })} />
      <PoemPdfDialog open={pdf} onOpenChange={setPdf} poem={poem} />
    </div>
  )
}
