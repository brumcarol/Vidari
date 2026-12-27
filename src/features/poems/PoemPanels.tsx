import { CropButton } from '../common/CropButton'
import { useRef, useState } from 'react'
import { ExternalLink, ImagePlus, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import type { Poem, PoemCollection, PoemCover, PoemRef, PoemRefKind, PoemStyle, PoemVersion } from '@/domain/entities'
import { POEM_REF_KINDS } from '@/domain/entities'
import { diffLines, READING_QUESTIONS } from '@/domain/poems'
import { useUpdate } from '@/data/hooks'
import { useAutosave } from '@/data/useAutosave'
import { deletePhoto, MediaError, uploadPhoto } from '@/data/media'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { Button, Dialog, Segmented, TagInput, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { embedUrl } from '../music/embed'
import { COVER_COLORS, COVER_FONTS, CoverArt, fullStyle, INKS, PAPERS, POEM_FONTS, useFont } from './look'
import { usePoemActions, usePoemPrefs } from './data'

/* ------------------------------------------------------------------ Aparência */

/** Fonte, tamanho, cor, papel, largura, alinhamento e espaços. “Usar como padrão” vale para os poemas novos. */
export function AppearancePanel({ poem, onChange }: { poem: Poem | null; onChange: (s: PoemStyle) => void }) {
  const prefs = usePoemPrefs()
  const s = fullStyle(poem?.style ?? prefs.value.style)
  useFont(...POEM_FONTS.map((f) => f.id))
  const set = (p: PoemStyle) => onChange({ ...(poem?.style ?? prefs.value.style), ...p })
  return (
    <div className="pm-panel" role="group" aria-label="Aparência do poema">
      <div className="pm-field">
        <span className="field-label">Fonte</span>
        <div className="pm-fonts">
          {POEM_FONTS.map((f) => (
            <button key={f.id} type="button" className="pm-font" aria-pressed={s.font === f.id} style={{ fontFamily: f.stack }} onClick={() => set({ font: f.id })}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <div className="pm-field">
        <span className="field-label">Tamanho: {s.size}</span>
        <input type="range" min={14} max={34} step={1} value={s.size} aria-label="Tamanho da letra" onChange={(e) => set({ size: Number(e.target.value) })} />
      </div>
      <div className="pm-field">
        <span className="field-label">Cor do texto</span>
        <div className="pm-swatches" role="radiogroup" aria-label="Cor do texto">
          <button type="button" role="radio" aria-checked={!s.color} className="pm-swatch is-auto" onClick={() => set({ color: '' })} title="A do papel">
            A
          </button>
          {INKS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={s.color === c} aria-label={`Cor ${c}`} className="pm-swatch" style={{ background: c }} onClick={() => set({ color: c })} />
          ))}
        </div>
      </div>
      <div className="pm-field">
        <span className="field-label">Fundo</span>
        <div className="pm-papers" role="radiogroup" aria-label="Fundo">
          {PAPERS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={s.paper === p.id} className={cn('pm-paper-btn', p.lines && 'is-lined')} style={{ background: p.bg, color: p.ink }} onClick={() => set({ paper: p.id })}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="pm-field">
        <span className="field-label">Largura da escrita</span>
        <Segmented label="Largura da escrita" value={s.width} onChange={(width) => set({ width })} options={[{ value: 'estreita', label: 'Estreita' }, { value: 'media', label: 'Média' }, { value: 'larga', label: 'Larga' }]} />
      </div>
      <div className="pm-field">
        <span className="field-label">Alinhamento</span>
        <Segmented label="Alinhamento" value={s.align} onChange={(align) => set({ align })} options={[{ value: 'left', label: 'Esquerda' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Direita' }]} />
      </div>
      <div className="pm-field">
        <span className="field-label">Entre versos: {String(s.lineHeight).replace('.', ',')}</span>
        <input type="range" min={1.2} max={2.4} step={0.05} value={s.lineHeight} aria-label="Espaço entre versos" onChange={(e) => set({ lineHeight: Number(e.target.value) })} />
      </div>
      <div className="pm-field">
        <span className="field-label">Entre estrofes</span>
        <Segmented label="Espaço entre estrofes" value={s.stanzaGap} onChange={(stanzaGap) => set({ stanzaGap })} options={[{ value: 'pequeno', label: 'Pequeno' }, { value: 'medio', label: 'Médio' }, { value: 'grande', label: 'Grande' }]} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            prefs.save({ style: poem?.style ?? prefs.value.style })
            toast({ message: 'Pronto: os próximos poemas começam com esta aparência.' })
          }}
        >
          Usar como padrão nos novos
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onChange({ ...prefs.value.style })}>
          Voltar ao padrão
        </Button>
      </div>
      <p className="pm-hint">Os espaços e as quebras de linha do poema nunca mudam: só a aparência.</p>
    </div>
  )
}

/* ------------------------------------------------------------------ Capa */

/** Criar ou mudar a capa (do poema ou da coleção). A capa é separada do texto e pode não existir. */
export function CoverDialog({ open, onOpenChange, value, fallbackTitle, folder, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; value: PoemCover | null | undefined; fallbackTitle: string; folder: string; onSave: (c: PoemCover | null) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Capa" eyebrow="Poemas">
      {open && <CoverForm key={String(open)} value={value} fallbackTitle={fallbackTitle} folder={folder} onDone={(c) => (c !== undefined && onSave(c), onOpenChange(false))} />}
    </Dialog>
  )
}

function CoverForm({ value, fallbackTitle, folder, onDone }: { value: PoemCover | null | undefined; fallbackTitle: string; folder: string; onDone: (c: PoemCover | null | undefined) => void }) {
  const [c, setC] = useState<PoemCover>(value ?? { kind: 'cor', bg: COVER_COLORS[0], title: null, place: 'baixo', align: 'left', ornament: 'ramo', titleFont: 'cormorant', textFont: 'eb-garamond' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const uploaded = useRef<string[]>([])
  const input = useRef<HTMLInputElement>(null)
  useFont(...COVER_FONTS.map((f) => f.id))
  const set = (p: Partial<PoemCover>) => setC({ ...c, ...p })
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    setError(null)
    try {
      const ref = await uploadPhoto(f, folder)
      uploaded.current.push(ref)
      set({ kind: 'foto', image: ref })
    } catch (e) {
      setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
    }
    setBusy(false)
  }
  const finish = (out: PoemCover | null | undefined) => {
    // fotos enviadas e não usadas saem do armazenamento
    for (const r of uploaded.current) if (out?.image !== r) void deletePhoto(r)
    if (out !== undefined && value?.image && value.image !== out?.image) void deletePhoto(value.image)
    onDone(out)
  }
  return (
    <div className="pm-cover-form">
      <div className="pm-cover-preview">
        <CoverArt cover={c} fallbackTitle={fallbackTitle} size="lg" />
      </div>
      <div className="flex flex-col gap-3">
        <div className="pm-field">
          <span className="field-label">Fundo</span>
          <Segmented label="Tipo de capa" value={c.kind} onChange={(kind) => set({ kind })} options={[{ value: 'cor', label: 'Cor' }, { value: 'foto', label: 'Foto' }]} />
          {c.kind === 'cor' ? (
            <div className="pm-swatches" role="radiogroup" aria-label="Cor da capa">
              {COVER_COLORS.map((x) => (
                <button key={x} type="button" role="radio" aria-checked={c.bg === x} aria-label={`Cor ${x}`} className="pm-swatch" style={{ background: x }} onClick={() => set({ bg: x, ink: undefined })} />
              ))}
              <label className="pm-swatch is-custom" title="Outra cor">
                <input type="color" aria-label="Outra cor da capa" value={c.bg || '#3c4f45'} onChange={(e) => set({ bg: e.target.value, ink: undefined })} />
              </label>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
                <ImagePlus /> {busy ? 'Enviando…' : c.image ? 'Trocar a foto' : 'Escolher foto'}
              </Button>
              <CropButton src={c.image} folder={folder} className="btn btn-ghost btn-sm" onDone={(image) => (uploaded.current.push(image), set({ image }))} />
              <label className="flex items-center gap-2 text-sm">
                Escurecer
                <input type="range" min={0} max={0.8} step={0.05} value={c.shade ?? 0.35} aria-label="Escurecer a foto" onChange={(e) => set({ shade: Number(e.target.value) })} />
              </label>
              <input ref={input} type="file" accept="image/*" hidden aria-label="Enviar foto da capa" onChange={(e) => void pick(e.target.files?.[0])} />
            </div>
          )}
          {error && (
            <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
              {error}
            </p>
          )}
        </div>
        <TextField label="Título da capa" value={c.title ?? ''} placeholder={fallbackTitle} maxLength={200} onChange={(e) => set({ title: e.target.value || null })} />
        <TextField label="Subtítulo" value={c.subtitle ?? ''} maxLength={300} onChange={(e) => set({ subtitle: e.target.value || null })} />
        <div className="pm-field">
          <span className="field-label">Fonte do título</span>
          <div className="pm-fonts">
            {COVER_FONTS.map((f) => (
              <button key={f.id} type="button" className="pm-font" aria-pressed={c.titleFont === f.id} style={{ fontFamily: f.stack }} onClick={() => set({ titleFont: f.id })}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="pm-field">
          <span className="field-label">Fonte do subtítulo</span>
          <div className="pm-fonts">
            {POEM_FONTS.map((f) => (
              <button key={f.id} type="button" className="pm-font" aria-pressed={c.textFont === f.id} style={{ fontFamily: f.stack }} onClick={() => set({ textFont: f.id })}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="pm-field">
          <span className="field-label">Cor das letras</span>
          <div className="pm-swatches" role="radiogroup" aria-label="Cor das letras da capa">
            <button type="button" role="radio" aria-checked={!c.ink} className="pm-swatch is-auto" onClick={() => set({ ink: undefined })} title="Automática">
              A
            </button>
            {['#ffffff', '#f7f1e6', '#e7bf62', '#2b2140', '#1f1b2b', '#5a2a35'].map((x) => (
              <button key={x} type="button" role="radio" aria-checked={c.ink === x} aria-label={`Letras ${x}`} className="pm-swatch" style={{ background: x }} onClick={() => set({ ink: x })} />
            ))}
          </div>
        </div>
        <div className="grid gap-3 tablet:grid-cols-2">
          <div className="pm-field">
            <span className="field-label">Posição</span>
            <Segmented label="Posição do texto" value={c.place ?? 'baixo'} onChange={(place) => set({ place })} options={[{ value: 'topo', label: 'Topo' }, { value: 'meio', label: 'Meio' }, { value: 'baixo', label: 'Baixo' }]} />
          </div>
          <div className="pm-field">
            <span className="field-label">Alinhar</span>
            <Segmented label="Alinhar o texto da capa" value={c.align ?? 'left'} onChange={(align) => set({ align })} options={[{ value: 'left', label: 'Esq.' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Dir.' }]} />
          </div>
        </div>
        <div className="pm-field">
          <span className="field-label">Detalhe</span>
          <Segmented
            label="Detalhe decorativo"
            value={c.ornament ?? 'nenhum'}
            onChange={(ornament) => set({ ornament })}
            options={[
              { value: 'nenhum', label: 'Nenhum' },
              { value: 'ramo', label: 'Ramo' },
              { value: 'moldura', label: 'Moldura' },
              { value: 'filete', label: 'Filete' },
              { value: 'estrelas', label: 'Estrelas' },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {value && (
            <Button variant="ghost" className="mr-auto" onClick={() => finish(null)}>
              Ficar sem capa
            </Button>
          )}
          <Button variant="secondary" onClick={() => finish(undefined)}>
            Cancelar
          </Button>
          <Button onClick={() => finish(c.kind === 'foto' && !c.image ? { ...c, kind: 'cor' } : c)}>Salvar capa</Button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Detalhes */

/** Rascunho/pronto, categoria, etiquetas, coleções e arquivar. Nada aqui é obrigatório. */
export function DetailsPanel({ poem, collections, categories, tagSuggestions }: { poem: Poem; collections: PoemCollection[]; categories: string[]; tagSuggestions: string[] }) {
  const actions = usePoemActions()
  const update = useUpdate('poems')
  const [cat, setCat, flushCat] = useAutosave(poem.category ?? '', (v) => update.mutate({ id: poem.id, patch: { category: v.trim() || null } }))
  const listId = `pm-cats-${poem.id}`
  return (
    <div className="pm-panel" role="group" aria-label="Detalhes do poema">
      <div className="pm-field">
        <span className="field-label">Situação</span>
        <Segmented label="Situação do poema" value={poem.status} onChange={(status) => update.mutate({ id: poem.id, patch: { status } })} options={[{ value: 'rascunho', label: 'Rascunho' }, { value: 'pronto', label: 'Pronto' }]} />
      </div>
      <label className="field">
        <span className="field-label">Categoria</span>
        <input className="input" list={listId} value={cat} maxLength={60} placeholder="ex.: Amor, Natureza, Cidade" onChange={(e) => setCat(e.target.value)} onBlur={flushCat} />
        <datalist id={listId}>
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <TagInput label="Etiquetas" values={poem.tags} max={30} maxLength={60} suggestions={tagSuggestions} onChange={(tags) => update.mutate({ id: poem.id, patch: { tags } })} />
      <div className="pm-field" role="group" aria-label="Coleções do poema">
        <span className="field-label">Coleções</span>
        {collections.length ? (
          <div className="flex flex-wrap gap-1.5">
            {collections.map((c) => {
              const inside = c.poemIds.includes(poem.id)
              return (
                <button key={c.id} type="button" className="chip" aria-pressed={inside} onClick={() => actions.setInCollection(c, poem.id, !inside)}>
                  {c.name}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="pm-hint">Crie coleções em Coleções para reunir poemas por tema.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button size="sm" variant="secondary" onClick={() => actions.setArchived(poem, !poem.archived)}>
          {poem.archived ? 'Tirar dos arquivados' : 'Arquivar'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => actions.duplicate(poem)}>
          Duplicar
        </Button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Referências */

export const REF_LABELS: Record<PoemRefKind, string> = { musica: 'Música', filme: 'Filme', serie: 'Série', livro: 'Livro', outro: 'Outro' }

/** Músicas, filmes, séries e livros ligados ao poema: título, informações e o link de origem. */
export function RefsPanel({ poem, compact }: { poem: Poem; compact?: boolean }) {
  const update = useUpdate('poems')
  const [editing, setEditing] = useState<PoemRef | 'novo' | null>(null)
  const save = (refs: PoemRef[]) => update.mutate({ id: poem.id, patch: { refs } })
  return (
    <div className="pm-panel" role="group" aria-label="Referências do poema">
      {poem.refs.length === 0 && <p className="pm-hint">Uma música, um filme, uma série ou um livro que tem a ver com este poema.</p>}
      <ul className={cn('pm-refs', compact && 'is-compact')}>
        {poem.refs.map((r) => (
          <RefCard key={r.id} r={r} onEdit={() => setEditing(r)} onRemove={() => save(poem.refs.filter((x) => x.id !== r.id))} />
        ))}
      </ul>
      {poem.refs.length < 30 && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => setEditing('novo')}>
          <Plus /> Referência
        </Button>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'novo' ? 'Nova referência' : 'Referência'} eyebrow="Poemas">
        {editing && (
          <RefForm
            value={editing === 'novo' ? null : editing}
            onDone={(r) => {
              if (r) save(editing === 'novo' ? [...poem.refs, r] : poem.refs.map((x) => (x.id === r.id ? r : x)))
              setEditing(null)
            }}
          />
        )}
      </Dialog>
    </div>
  )
}

function RefCard({ r, onEdit, onRemove }: { r: PoemRef; onEdit: () => void; onRemove: () => void }) {
  const [playing, setPlaying] = useState(false)
  const embed = r.url ? embedUrl(r.url) : null
  return (
    <li className="pm-ref">
      <span className="pm-ref-kind">{REF_LABELS[r.kind]}</span>
      <b className="pm-ref-title">{r.title}</b>
      {r.info && <span className="pm-ref-info">{r.info}</span>}
      {playing && embed && <iframe title={`Tocando: ${r.title}`} src={embed} className={cn('pm-ref-player', embed.includes('spotify') ? 'is-spotify' : 'is-video')} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />}
      <span className="pm-ref-acts">
        {embed && (
          <Button size="sm" variant={playing ? 'secondary' : 'primary'} onClick={() => setPlaying(!playing)}>
            {playing ? <X /> : <Play />} {playing ? 'Fechar o player' : 'Tocar aqui'}
          </Button>
        )}
        {r.url && (
          <a className="pm-ref-link" href={r.url} target="_blank" rel="noopener noreferrer">
            Abrir no site <ExternalLink aria-hidden />
          </a>
        )}
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a referência ${r.title}`} onClick={onEdit}>
          <Pencil aria-hidden />
        </button>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar a referência ${r.title}`} onClick={onRemove}>
          <Trash2 aria-hidden />
        </button>
      </span>
    </li>
  )
}

function RefForm({ value, onDone }: { value: PoemRef | null; onDone: (r: PoemRef | null) => void }) {
  const [kind, setKind] = useState<PoemRefKind>(value?.kind ?? 'musica')
  const [title, setTitle] = useState(value?.title ?? '')
  const [info, setInfo] = useState(value?.info ?? '')
  const [url, setUrl] = useState(value?.url ?? '')
  const [error, setError] = useState<string | null>(null)
  const embed = url.trim() ? embedUrl(url.trim()) : null
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return setError('Dê um título.')
        const u = url.trim()
        if (u && !/^https?:\/\/\S+$/i.test(u)) return setError('O link precisa começar com https://')
        onDone({ id: value?.id ?? newId(), kind, title: title.trim(), info: info.trim() || null, url: u || null })
      }}
    >
      <div className="pm-field">
        <span className="field-label">Tipo</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de referência">
          {POEM_REF_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className="chip" onClick={() => setKind(k)}>
              {REF_LABELS[k]}
            </button>
          ))}
        </div>
      </div>
      <TextField label="Título" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} autoFocus />
      <TextArea label="Informações" rows={2} value={info} maxLength={1000} placeholder={kind === 'musica' ? 'artista, álbum, o trecho que inspirou…' : kind === 'livro' ? 'autora, página, o trecho…' : 'ano, direção, a cena…'} onChange={(e) => setInfo(e.target.value)} />
      <TextField label="Link de origem" value={url} inputMode="url" placeholder="https://" maxLength={2000} onChange={(e) => setUrl(e.target.value)} />
      {kind === 'musica' && url.trim() && <p className="pm-hint">{embed ? 'Este link toca aqui dentro (player oficial).' : 'Este link não tem player para tocar aqui: vai aparecer o botão “Abrir no site”.'}</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onDone(null)}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ Minha leitura */

/** As perguntas da Minha leitura. As respostas ficam separadas do texto do poema. */
export function ReadingPanel({ poem }: { poem: Poem }) {
  return (
    <div className="pm-reading" role="group" aria-label="Minha leitura">
      <p className="pm-hint">Guardada à parte do poema: não entra nas versões nem no PDF.</p>
      {READING_QUESTIONS.map((q) => (
        <ReadingAnswer key={q.id} poem={poem} id={q.id} q={q.q} />
      ))}
    </div>
  )
}

function ReadingAnswer({ poem, id, q }: { poem: Poem; id: string; q: string }) {
  const update = useUpdate('poems')
  const latest = useRef(poem.reading)
  latest.current = poem.reading
  const [v, setV, flush] = useAutosave(poem.reading[id] ?? '', (val) => {
    const next = { ...latest.current }
    if (val.trim()) next[id] = val
    else delete next[id]
    update.mutate({ id: poem.id, patch: { reading: next } })
  })
  return <TextArea label={q} rows={2} maxLength={5000} value={v} onChange={(e) => setV(e.target.value)} onBlur={flush} />
}

/* ------------------------------------------------------------------ Versões */

/** Versões salvas à mão: criar com observação, comparar duas e restaurar (com confirmação). */
export function VersionsPanel({ poem, versions }: { poem: Poem; versions: PoemVersion[] }) {
  const actions = usePoemActions()
  const mine = versions.filter((v) => v.poemId === poem.id).sort((a, b) => b.number - a.number)
  const [note, setNote] = useState('')
  const [a, setA] = useState<string>('atual')
  const [b, setB] = useState<string>(mine[0]?.id ?? 'atual')
  const textOf = (k: string) => (k === 'atual' ? poem.body : (mine.find((v) => v.id === k)?.body ?? ''))
  const labelOf = (k: string) => (k === 'atual' ? 'o texto de agora' : `a versão ${mine.find((v) => v.id === k)?.number ?? ''}`)
  const same = mine[0] && mine[0].body === poem.body && (mine[0].title ?? '') === (poem.title ?? '')
  const restore = (v: PoemVersion) => {
    if (!window.confirm(`Restaurar a versão ${v.number}? O texto de agora é guardado antes como uma versão nova, para não se perder.`)) return
    if (poem.body !== v.body || (poem.title ?? '') !== (v.title ?? '')) actions.saveVersion(poem, versions, `antes de restaurar a versão ${v.number}`)
    actions.update.mutate({ id: poem.id, patch: { body: v.body, title: v.title ?? null, editedAt: new Date().toISOString() } })
    toast({ message: `Versão ${v.number} restaurada.` })
  }
  const diff = a !== b ? diffLines(textOf(b), textOf(a)) : null
  return (
    <div className="pm-panel" role="group" aria-label="Versões do poema">
      <form
        className="pm-version-new"
        onSubmit={(e) => {
          e.preventDefault()
          actions.saveVersion(poem, versions, note)
          setNote('')
          toast({ message: 'Versão salva.' })
        }}
      >
        <TextField label="Observação da versão (opcional)" value={note} maxLength={1000} placeholder="ex.: troquei o final" onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" size="sm" disabled={!poem.body.trim()}>
          Salvar versão agora
        </Button>
      </form>
      <p className="pm-hint">{same ? 'O texto de agora é igual à última versão.' : 'Só cria versão quando você pede. Nunca a cada letra.'}</p>
      {mine.length ? (
        <ol className="pm-versions" aria-label="Versões salvas">
          {mine.map((v) => (
            <li key={v.id}>
              <span>
                <b>Versão {v.number}</b> · {new Date(v.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                {v.note ? ` · “${v.note}”` : ''}
              </span>
              <span className="flex gap-1.5">
                <button type="button" className="pm-linkbtn" onClick={() => (setA('atual'), setB(v.id))}>
                  comparar com agora
                </button>
                <button type="button" className="pm-linkbtn" onClick={() => restore(v)}>
                  restaurar
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="pm-hint">Nenhuma versão salva ainda.</p>
      )}
      {mine.length > 0 && (
        <div className="pm-compare">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Comparar</span>
            <select className="input input-sm w-auto" aria-label="Versão mais antiga" value={b} onChange={(e) => setB(e.target.value)}>
              <option value="atual">texto de agora</option>
              {mine.map((v) => (
                <option key={v.id} value={v.id}>
                  versão {v.number}
                </option>
              ))}
            </select>
            <span>com</span>
            <select className="input input-sm w-auto" aria-label="Versão mais nova" value={a} onChange={(e) => setA(e.target.value)}>
              <option value="atual">texto de agora</option>
              {mine.map((v) => (
                <option key={v.id} value={v.id}>
                  versão {v.number}
                </option>
              ))}
            </select>
          </div>
          {diff ? (
            <>
              <p className="pm-hint">
                Em vermelho, o que está em {labelOf(b)} e saiu; em verde, o que entrou em {labelOf(a)}.
              </p>
              <div className="pm-diff" aria-label="Diferenças">
                {diff.map((d, i) =>
                  d.op === 'same' ? (
                    <span key={i} className="pm-diff-line">
                      {d.text || ' '}
                    </span>
                  ) : d.op === 'del' ? (
                    <del key={i} className="pm-diff-line">
                      {d.text || ' '}
                    </del>
                  ) : (
                    <ins key={i} className="pm-diff-line">
                      {d.text || ' '}
                    </ins>
                  ),
                )}
              </div>
            </>
          ) : (
            <p className="pm-hint">Escolha duas versões diferentes.</p>
          )}
        </div>
      )}
    </div>
  )
}
