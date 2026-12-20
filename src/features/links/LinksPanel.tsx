import { useMemo, useState } from 'react'
import { Link2, Plus, Search, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { Button, Dialog, TextField, PillGroup } from '@/design-system/components'
import { z } from 'zod'
import { bookSchema, hobbySchema, inspirationSchema, musicTrackSchema, placeSchema, titleSchema, wishlistItemSchema } from '@/domain/entities'
import { newId, nowISO } from '@/lib/id'
import { LINK_REASONS, linksOf, type LinkType, type Ref } from '@/domain/links'
import { matchesQuery } from '@/lib/search'
import { Photo } from '../explore/PhotoField'
import { DiaryWriteButton } from './DiaryWrite'
import { PoemAboutButton } from './ToPoem'
import { ImagesToArchiveButton } from './ToVisualArchive'
import { LinkWeb } from './LinkWeb'

import { typeLabel, useLinkables, useOpenRef, type Linkable } from './useLinkables'

const EMPTY: never[] = []

/** As coisas com capa ou imagem que podem ir para o Arquivo visual (M8); lugares mandam as fotos pela página deles (M9). */
const COVER_TYPES: Record<string, string> = { titulo: 'Mandar o pôster para o Arquivo visual', livro: 'Mandar a capa para o Arquivo visual', album: 'Mandar a capa para o Arquivo visual', playlist: 'Mandar a capa para o Arquivo visual', hobby: 'Mandar a imagem para o Arquivo visual', desejo: 'Mandar a imagem para o Arquivo visual' }

/**
 * Ligações de uma coisa com qualquer outra do app (filme ↔ música, livro ↔ lugar…). Aparecem nos dois lados.
 * As “me lembra” das avaliações entram aqui também.
 */
export function LinksPanel({ me, name }: { me: Ref; name: string }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const remove = useRemove('entity_links')
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const [adding, setAdding] = useState(false)
  const list = useMemo(() => linksOf(me, links, reviews), [me, links, reviews])
  const meItem = find(me)
  const [view, setView] = useState<'lista' | 'teia'>('lista')
  return (
    <div className="flex flex-col gap-2">
      {list.length === 0 && <p className="item-empty">Nada ligado ainda. Ligue {name} a um filme, uma música, um livro, um lugar, um poema, uma peça do Guarda-roupa, um painel, um registro do Diário… e a ligação aparece também na página da outra coisa.</p>}
      {list.length > 1 && (
        <div className="seg-mini" role="group" aria-label="Ver as ligações como">
          <button type="button" className="chip chip-sm" aria-pressed={view === 'lista'} onClick={() => setView('lista')}>
            Lista
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={view === 'teia'} onClick={() => setView('teia')}>
            Teia
          </button>
        </div>
      )}
      {list.length > 1 && view === 'teia' && (
        <LinkWeb
          me={meItem}
          items={list.flatMap((l) => {
            const o = find(l.other)
            return o ? [{ ref: l.other, o, relation: l.relation }] : []
          })}
          onOpen={openRef}
        />
      )}
      {list.length > 0 && (view === 'lista' || list.length < 2) && (
        <ul className="link-list">
          {list.map((l) => {
            const o = find(l.other)
            if (!o) return null
            return (
              <li key={l.key} className="link-row" style={{ '--c': o.color } as React.CSSProperties}>
                <button type="button" className="link-open" onClick={() => openRef(l.other)}>
                  <LinkThumb o={o} />
                  <span className="min-w-0">
                    <b>{o.title}</b>
                    <small>
                      {o.sub} · {l.relation}
                      {l.note ? ` · ${l.note}` : ''}
                      {l.fromReview ? ' · na avaliação' : ''}
                    </small>
                  </span>
                </button>
                {l.linkId && (
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm"
                    aria-label={`Desligar ${o.title}`}
                    onClick={() => {
                      const rec = links.find((x) => x.id === l.linkId)
                      if (rec) remove.mutate(rec, 'Ligação desfeita')
                    }}
                  >
                    <Trash2 />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          <Plus /> Ligar
        </Button>
        {me.type !== 'diario' && <DiaryWriteButton about={me} label={name} />}
        {me.type !== 'poema' && me.type !== 'fragmento' && me.type !== 'diario' && <PoemAboutButton about={me} />}
        {meItem?.image && COVER_TYPES[me.type] && <ImagesToArchiveButton me={me} title={meItem.title} images={[meItem.image]} label={COVER_TYPES[me.type]!} />}
      </div>
      <LinkDialog open={adding} me={me} name={name} onClose={() => setAdding(false)} />
    </div>
  )
}

function LinkThumb({ o }: { o: Linkable }) {
  return <span className="link-thumb">{o.image ? <Photo src={o.image} alt="" /> : <Link2 aria-hidden />}</span>
}

function LinkDialog({ open, me, name, onClose }: { open: boolean; me: Ref; name: string; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={`Ligar ${name} a…`} eyebrow="Ligações">
      {open && <LinkForm me={me} onClose={onClose} />}
    </Dialog>
  )
}

/** O que dá para cadastrar na hora, só com o nome (depois a paginazinha abre para completar). */
/** Cadastrar na hora, só com o nome (Ligações e Biblioteca de Estudos). */
export const QUICK: { key: string; label: string; type: LinkType; create: (ins: Inserts, name: string) => string }[] = [
  { key: 'livro', label: 'Livro', type: 'livro', create: (i, n) => i.books.mutate(fresh(bookSchema, { title: n, status: 'quero' })) },
  { key: 'filme', label: 'Filme', type: 'titulo', create: (i, n) => i.titles.mutate(fresh(titleSchema, { title: n, kind: 'filme', status: 'quero' })) },
  { key: 'serie', label: 'Série', type: 'titulo', create: (i, n) => i.titles.mutate(fresh(titleSchema, { title: n, kind: 'serie', status: 'quero' })) },
  { key: 'musica', label: 'Música', type: 'musica', create: (i, n) => i.music_tracks.mutate(fresh(musicTrackSchema, { title: n })) },
  { key: 'lugar', label: 'Lugar', type: 'lugar', create: (i, n) => i.places.mutate(fresh(placeSchema, { name: n, status: 'quero' })) },
  { key: 'hobby', label: 'Hobby', type: 'hobby', create: (i, n) => i.hobbies.mutate(fresh(hobbySchema, { name: n, status: 'quero' })) },
  { key: 'desejo', label: 'Desejo (Wishlist)', type: 'desejo', create: (i, n) => i.wishlist_items.mutate(fresh(wishlistItemSchema, { title: n, status: 'quero' })) },
  { key: 'inspiracao', label: 'Inspiração', type: 'inspiracao', create: (i, n) => i.inspirations.mutate(fresh(inspirationSchema, { name: n })) },
]
type Inserts = { books: ReturnType<typeof useInsert<'books'>>; titles: ReturnType<typeof useInsert<'titles'>>; music_tracks: ReturnType<typeof useInsert<'music_tracks'>>; places: ReturnType<typeof useInsert<'places'>>; hobbies: ReturnType<typeof useInsert<'hobbies'>>; wishlist_items: ReturnType<typeof useInsert<'wishlist_items'>>; inspirations: ReturnType<typeof useInsert<'inspirations'>> }
export function useQuickCreate() {
  const ins: Inserts = { books: useInsert('books'), titles: useInsert('titles'), music_tracks: useInsert('music_tracks'), places: useInsert('places'), hobbies: useInsert('hobbies'), wishlist_items: useInsert('wishlist_items'), inspirations: useInsert('inspirations') }
  return (k: (typeof QUICK)[number], name: string) => k.create(ins, name.trim().slice(0, 200))
}
/** Um registro novo com todos os valores padrão do tipo (listas vazias etc.), como os formulários de cada página fazem. */
function fresh<T extends z.ZodTypeAny>(schema: T, fields: Record<string, unknown>): z.infer<T> {
  const now = nowISO()
  return schema.parse({ id: newId(), createdAt: now, updatedAt: now, ...fields })
}

function LinkForm({ me, onClose }: { me: Ref; onClose: () => void }) {
  const { all } = useLinkables()
  const openRef = useOpenRef()
  const insert = useInsert('entity_links')
  const quick = useQuickCreate()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<string>('tudo')
  const [creating, setCreating] = useState(false)
  const [picked, setPicked] = useState<Linkable | null>(null)
  const [reason, setReason] = useState<string>(LINK_REASONS[0])
  const [own, setOwn] = useState('')
  const [note, setNote] = useState('')
  const others = all.filter((x) => !(x.type === me.type && x.id === me.id))
  const counts = new Map<string, number>()
  for (const x of others) counts.set(x.type, (counts.get(x.type) ?? 0) + 1)
  const kinds = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const found = others.filter((x) => (kind === 'tudo' || x.type === kind) && (!q.trim() || matchesQuery(`${x.title} ${x.sub}`, q))).slice(0, 60)
  const quickName = q.trim()
  const createNew = (k: (typeof QUICK)[number]) => {
    if (!quickName) return
    const id = quick(k, quickName)
    insert.mutate({ fromType: me.type, fromId: me.id, toType: k.type, toId: id, relation: 'ligado', note: null })
    onClose()
    // a paginazinha abre para completar o cadastro
    openRef({ type: k.type, id })
  }
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!picked) return
    const relation = (reason === 'outro' ? own.trim() : reason) || 'ligado'
    insert.mutate({ fromType: me.type, fromId: me.id, toType: picked.type, toId: picked.id, relation, note: note.trim() || null })
    onClose()
  }
  if (!picked)
    return (
      <div className="flex flex-col gap-3">
        <label className="inspo-search">
          <Search className="h-4 w-4 text-muted" aria-hidden />
          <input type="search" autoFocus aria-label="Buscar o que ligar" placeholder="Buscar filme, livro, poema, peça, painel, Diário…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {kinds.length > 1 && (
          <div className="link-kinds" role="radiogroup" aria-label="Tipo">
            <button type="button" role="radio" aria-checked={kind === 'tudo'} className="chip chip-sm" onClick={() => setKind('tudo')}>
              Tudo · {others.length}
            </button>
            {kinds.map(([t, n]) => (
              <button key={t} type="button" role="radio" aria-checked={kind === t} className="chip chip-sm" onClick={() => setKind(t)}>
                {typeLabel(t)} · {n}
              </button>
            ))}
          </div>
        )}
        <ul className="link-pick">
          {found.map((o) => (
            <li key={`${o.type}:${o.id}`} style={{ '--c': o.color } as React.CSSProperties}>
              <button type="button" className="link-open" onClick={() => setPicked(o)}>
                <LinkThumb o={o} />
                <span className="min-w-0">
                  <b>{o.title}</b>
                  <small>{o.sub || typeLabel(o.type)}</small>
                </span>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="text-sm text-muted">Nada com esse nome{kind !== 'tudo' ? ` em ${typeLabel(kind)}` : ''}.</li>}
        </ul>
        <div className="link-new">
          {!creating ? (
            <button type="button" className="es-chip is-add" onClick={() => setCreating(true)}>
              <Plus className="h-3.5 w-3.5" /> Cadastrar novo
            </button>
          ) : (
            <>
              <span className="field-label">{quickName ? `Cadastrar “${quickName}” como…` : 'Escreva o nome na busca e escolha o que é:'}</span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Cadastrar como">
                {QUICK.map((k) => (
                  <button key={k.key} type="button" className="chip chip-sm" disabled={!quickName} onClick={() => createNew(k)}>
                    <Plus className="h-3.5 w-3.5" /> {k.label}
                  </button>
                ))}
              </div>
              <small className="text-muted">Cria com o nome, já ligado, e abre a paginazinha para você completar.</small>
            </>
          )}
        </div>
      </div>
    )
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      <div className="link-row" style={{ '--c': picked.color } as React.CSSProperties}>
        <span className="link-open">
          <LinkThumb o={picked} />
          <span className="min-w-0">
            <b>{picked.title}</b>
            <small>{picked.sub}</small>
          </span>
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicked(null)}>
          Trocar
        </button>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="field-label">Por quê?</span>
        <PillGroup active={reason} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Motivo">
          {[...LINK_REASONS, 'outro'].map((r) => (
            <button key={r} type="button" role="radio" aria-checked={reason === r} className="chip" onClick={() => setReason(r)}>
              {r === 'outro' ? 'Escrever o meu' : r}
            </button>
          ))}
        </PillGroup>
      </div>
      {reason === 'outro' && <TextField label="Motivo" value={own} onChange={(e) => setOwn(e.target.value)} maxLength={60} autoFocus required />}
      <TextField label="Comentário" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} hint="Opcional. Ex.: a cena da estrada" />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Ligar</Button>
      </div>
    </form>
  )
}

/** As Ligações com um título, para pôr no fim de uma ficha ou janela. */
export function LinksBlock({ me, name, title = 'Ligações' }: { me: Ref; name: string; title?: string }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <span className="field-label">{title}</span>
      <LinksPanel me={me} name={name} />
    </section>
  )
}
