import { useMemo, useState } from 'react'
import { Check, Link2, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button, Dialog, TextField, PillGroup } from '@/design-system/components'
import { z } from 'zod'
import { type EntityLink, bookSchema, hobbySchema, inspirationSchema, musicTrackSchema, placeSchema, titleSchema, wishlistItemSchema } from '@/domain/entities'
import { newId, nowISO } from '@/lib/id'
import { PREP, PREP_BAG } from '@/domain/trip-prep'
import { LINK_REASONS, LINK_TYPES, linksOf, type LinkType, type Ref } from '@/domain/links'
import { formatCurrency } from '@/lib/format'
import { useAutoLinks } from './autoLinks'
import { matchesQuery } from '@/lib/search'
import { Photo } from '../explore/PhotoField'
import { DiaryWriteButton } from './DiaryWrite'
import { PoemAboutButton } from './ToPoem'
import { ImagesToArchiveButton } from './ToVisualArchive'
import { LifeButton, NOT_IN_LIFE } from '../life/LifeButton'
import { LinkWeb } from './LinkWeb'

import { typeLabel, useLinkables, useOpenRef, type Linkable } from './useLinkables'

const EMPTY: never[] = []

/** As coisas com capa ou imagem que podem ir para o Arquivo visual (M8); lugares mandam as fotos pela página deles (M9). */
const COVER_TYPES: Record<string, string> = { titulo: 'Mandar o pôster para o Arquivo visual', livro: 'Mandar a capa para o Arquivo visual', album: 'Mandar a capa para o Arquivo visual', playlist: 'Mandar a capa para o Arquivo visual', hobby: 'Mandar a imagem para o Arquivo visual', desejo: 'Mandar a imagem para o Arquivo visual' }

/** Os tipos no plural, para os títulos das seções. */
const PLURAL: Partial<Record<LinkType, string>> = { conexao: 'Momentos de conexão', pessoa: 'Pessoas', viagem: 'Viagens', documento: 'Documentos', marco: 'Linha da vida', titulo: 'Filmes e séries', livro: 'Livros', musica: 'Músicas', album: 'Álbuns', artista: 'Artistas', autor: 'Autores', playlist: 'Playlists', lugar: 'Lugares', item: 'Itens dos lugares', hobby: 'Hobbies', desejo: 'Wishlist', inspiracao: 'Inspirações', genero: 'Gêneros', meta: 'Metas', projeto: 'Projetos', poema: 'Poemas', fragmento: 'Fragmentos', peca: 'Peças do Guarda-roupa', look: 'Looks', referencia: 'Referências visuais', painel: 'Painéis', paleta: 'Paletas', combinacao: 'Combinações', produto: 'Produtos de beleza', diario: 'Registros do Diário', gasto: 'Gastos', profissional: 'Profissionais de saúde', consulta: 'Consultas, exames e procedimentos', treino: 'Treinos', exercicio: 'Exercícios', estudo: 'Tópicos de estudo', estudo_grupo: 'Estudos', habito: 'Hábitos', tarefa: 'Tarefas', atividade: 'Atividades da rotina', compromisso: 'Compromissos', situacao: 'Situações de saúde', episodio: 'Episódios de saúde' }
export const pluralOf = (t: string) => PLURAL[t as LinkType] ?? typeLabel(t)

/** Uma ligação pronta para mostrar: a outra coisa, o motivo e de onde veio (você, a avaliação ou o próprio cadastro). */
export type ShownLink = { key: string; ref: Ref; o: Linkable; relation: string; note: string | null; source: 'voce' | 'avaliacao' | 'auto'; linkId?: string }

/** Todas as ligações de uma coisa (feitas por você, das avaliações e as automáticas), sem repetir e só as que ainda existem. */
export function useShownLinks(me: Ref): ShownLink[] {
  const links = useCollection('entity_links').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const auto = useAutoLinks(me)
  const { find } = useLinkables()
  return useMemo(() => {
    const out: ShownLink[] = []
    const seen = new Set<string>()
    for (const l of linksOf(me, links, reviews)) {
      // na página da viagem, essas já estão em “Antes de viajar”
      if (me.type === 'viagem' && (l.relation === PREP || l.relation === PREP_BAG)) continue
      const o = find(l.other)
      if (!o) continue
      seen.add(`${l.other.type}:${l.other.id}`)
      out.push({ key: l.key, ref: l.other, o, relation: l.relation, note: l.note, source: l.fromReview ? 'avaliacao' : 'voce', linkId: l.linkId })
    }
    for (const a of auto) {
      const k = `${a.other.type}:${a.other.id}`
      const o = find(a.other)
      if (!o || seen.has(k)) continue
      seen.add(k)
      out.push({ key: a.key, ref: a.other, o, relation: a.relation, note: null, source: 'auto' })
    }
    return out
  }, [me, links, reviews, auto, find])
}

/**
 * Ligações de uma coisa com qualquer outra do app (filme ↔ música, livro ↔ lugar…), em seções por tipo e com o cartão
 * de cada tipo (música com capa e ▶, livro em pé, lugar com foto e nota, poema com o começo do texto).
 * Aparecem nos dois lados; as automáticas (o álbum da música, a peça do look…) vêm do próprio cadastro.
 */
export function LinksPanel({ me, name }: { me: Ref; name: string }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const remove = useRemove('entity_links')
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ShownLink | null>(null)
  const list = useShownLinks(me)
  const meItem = find(me)
  const [view, setView] = useState<'secoes' | 'teia'>('secoes')
  const [kind, setKind] = useState<string>('tudo')
  const counts = new Map<string, number>()
  for (const l of list) counts.set(l.ref.type, (counts.get(l.ref.type) ?? 0) + 1)
  const types = LINK_TYPES.filter((t) => counts.has(t))
  const shown = kind === 'tudo' || !counts.has(kind) ? list : list.filter((l) => l.ref.type === kind)
  const unlink = (l: ShownLink) => {
    const rec = links.find((x) => x.id === l.linkId)
    if (rec) remove.mutate(rec, 'Ligação desfeita')
  }
  return (
    <div className="flex flex-col gap-3">
      {list.length === 0 && <p className="item-empty">Nada ligado ainda. Ligue {name} a um filme, uma música, um livro, um lugar, um poema, uma peça do Guarda-roupa, um painel, um registro do Diário… e a ligação aparece também na página da outra coisa.</p>}
      {list.length > 0 && (
        <div className="lk-bar">
          {types.length > 1 && (
            <div className="lk-kinds" role="radiogroup" aria-label="Mostrar as ligações de">
              <button type="button" role="radio" aria-checked={kind === 'tudo' || !counts.has(kind)} className="chip chip-sm" onClick={() => setKind('tudo')}>
                Tudo · {list.length}
              </button>
              {types.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={kind === t} className="chip chip-sm" onClick={() => setKind(t)}>
                  {pluralOf(t)} · {counts.get(t)}
                </button>
              ))}
            </div>
          )}
          {list.length > 1 && (
            <div className="seg-mini" role="group" aria-label="Ver as ligações como">
              <button type="button" className="chip chip-sm" aria-pressed={view === 'secoes'} onClick={() => setView('secoes')}>
                Seções
              </button>
              <button type="button" className="chip chip-sm" aria-pressed={view === 'teia'} onClick={() => setView('teia')}>
                Teia
              </button>
            </div>
          )}
        </div>
      )}
      {list.length > 1 && view === 'teia' && <LinkWeb me={meItem} items={shown.map((l) => ({ ref: l.ref, o: l.o, relation: l.relation }))} onOpen={openRef} />}
      {list.length > 0 &&
        (view === 'secoes' || list.length < 2) &&
        LINK_TYPES.filter((t) => shown.some((l) => l.ref.type === t)).map((t) => {
          const items = shown.filter((l) => l.ref.type === t)
          return (
            <section key={t} className="lk-sec" aria-label={pluralOf(t)}>
              <h4 className="lk-sec-h">
                {pluralOf(t)} <small>{items.length}</small>
              </h4>
              <ul className={`lk-cards is-${shapeOf(t)}`} aria-label={pluralOf(t)}>
                {items.map((l) => (
                  <LinkCard key={l.key} l={l} onOpen={() => openRef(l.ref)} onEdit={l.linkId ? () => setEditing(l) : undefined} onUnlink={l.linkId ? () => unlink(l) : undefined} />
                ))}
              </ul>
            </section>
          )
        })}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          <Plus /> Ligar
        </Button>
        {me.type !== 'diario' && <DiaryWriteButton about={me} label={name} />}
        {me.type !== 'poema' && me.type !== 'fragmento' && me.type !== 'diario' && <PoemAboutButton about={me} />}
        {!NOT_IN_LIFE.has(me.type) && <LifeButton me={me} name={meItem?.title ?? name} />}
        {meItem?.image && COVER_TYPES[me.type] && <ImagesToArchiveButton me={me} title={meItem.title} images={[meItem.image]} label={COVER_TYPES[me.type]!} />}
      </div>
      <LinkDialog open={adding} me={me} name={name} onClose={() => setAdding(false)} />
      <EditLinkDialog link={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

/** O formato do cartão de cada tipo. */
type Shape = 'square' | 'book' | 'photo' | 'text' | 'money' | 'chip'
function shapeOf(t: string): Shape {
  if (t === 'musica' || t === 'album' || t === 'artista' || t === 'autor' || t === 'playlist') return 'square'
  if (t === 'livro' || t === 'titulo') return 'book'
  if (t === 'lugar' || t === 'item' || t === 'peca' || t === 'look' || t === 'referencia' || t === 'hobby' || t === 'desejo' || t === 'produto') return 'photo'
  if (t === 'poema' || t === 'fragmento' || t === 'diario') return 'text'
  if (t === 'gasto') return 'money'
  return 'chip'
}

const SOURCE_LABEL = { voce: null, avaliacao: 'na avaliação', auto: 'automática' } as const

/** O cartão de uma ligação, com a cara do tipo. Tocar abre o registro original; ✎ muda o motivo; a lixeira só desfaz a ligação. */
export function LinkCard({ l, onOpen, onEdit, onUnlink, compact }: { l: Pick<ShownLink, 'ref' | 'o' | 'relation' | 'note' | 'source'>; onOpen: () => void; onEdit?: () => void; onUnlink?: () => void; compact?: boolean }) {
  const { o } = l
  const shape = shapeOf(l.ref.type)
  const src = SOURCE_LABEL[l.source]
  return (
    <li className={`lk-card is-${shape}`} style={{ '--c': o.color } as React.CSSProperties}>
      <button type="button" className="lk-open" onClick={onOpen}>
        {shape === 'text' ? (
          <span className="lk-snip">{o.snippet ? `“${o.snippet}”` : o.title}</span>
        ) : shape === 'money' ? (
          <span className="lk-money">{o.amount != null ? formatCurrency(o.amount) : '—'}</span>
        ) : shape === 'chip' ? (
          o.swatches?.length ? (
            <span className="lk-sw" aria-hidden>
              {o.swatches.map((c, i) => (
                <i key={i} style={{ background: c }} />
              ))}
            </span>
          ) : (
            <span className="lk-dot" aria-hidden />
          )
        ) : (
          <span className="lk-img">{o.image ? <Photo src={o.image} alt="" /> : <Link2 aria-hidden />}</span>
        )}
        <span className="lk-txt">
          <b>{o.title}</b>
          <small>{o.meta || o.sub}</small>
          {!compact && (
            <span className="lk-why">
              <span className={src === 'automática' ? 'lk-tag is-auto' : 'lk-tag'}>{l.relation}</span>
              {src && src !== 'automática' && <span className="lk-tag is-src">{src}</span>}
              {l.note && <em>{l.note}</em>}
            </span>
          )}
        </span>
      </button>
      {shape === 'square' && o.url && (
        <a className="lk-play" href={o.url} target="_blank" rel="noreferrer" aria-label={`Tocar ${o.title}`}>
          <Play aria-hidden />
        </a>
      )}
      {(onEdit || onUnlink) && !compact && (
        <span className="lk-acts">
          {onEdit && (
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a ligação com ${o.title}`} onClick={onEdit}>
              <Pencil />
            </button>
          )}
          {onUnlink && (
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Desligar ${o.title}`} onClick={onUnlink}>
              <Trash2 />
            </button>
          )}
        </span>
      )}
    </li>
  )
}

/**
 * Faixa curta de ligações para o Resumo de uma página (“Para ouvir junto”, “Trilha que lembra”, “Ligado a”…).
 * Só aparece quando tem algo; “ver todas” leva para a aba Ligações.
 */
export function LinkStrip({ me, title, types, limit = 6, onAll }: { me: Ref; title: string; types?: string[]; limit?: number; onAll?: () => void }) {
  const list = useShownLinks(me).filter((l) => !types || types.includes(l.ref.type))
  const openRef = useOpenRef()
  if (!list.length) return null
  return (
    <section className="lk-strip" aria-label={title}>
      <div className="lk-strip-h">
        <h3>{title}</h3>
        <small>{list.length}</small>
        {onAll && list.length > limit && (
          <button type="button" className="link-btn" onClick={onAll}>
            ver todas →
          </button>
        )}
      </div>
      <ul className="lk-cards is-strip">
        {list.slice(0, limit).map((l) => (
          <LinkCard key={l.key} l={l} compact onOpen={() => openRef(l.ref)} />
        ))}
      </ul>
    </section>
  )
}

/** “Gastei aqui: R$ …”: a soma dos gastos de Finanças ligados a esta página (os cartões ficam na aba Ligações). */
export function SpentHere({ me, onAll }: { me: Ref; onAll?: () => void }) {
  const list = useShownLinks(me).filter((l) => l.ref.type === 'gasto')
  const openRef = useOpenRef()
  if (!list.length) return null
  const total = list.reduce((n, l) => n + (l.o.amount ?? 0), 0)
  return (
    <section className="lk-spent" aria-label="Gastei aqui">
      <p className="m-0">
        Gastei aqui: <b>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b>
        <small>
          {' '}
          · {list.length} {list.length === 1 ? 'gasto em Finanças' : 'gastos em Finanças'}
        </small>
        {onAll && (
          <button type="button" className="link-btn ml-2" onClick={onAll}>
            ver →
          </button>
        )}
      </p>
      {list.length <= 3 && (
        <ul className="lk-spent-list">
          {list.map((l) => (
            <li key={l.key}>
              <button type="button" onClick={() => openRef(l.ref)}>
                {l.o.title}
                <small>{l.o.sub.replace(/^Gasto · /, '')}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function EditLinkDialog({ link, onClose }: { link: ShownLink | null; onClose: () => void }) {
  return (
    <Dialog open={!!link} onOpenChange={(o) => !o && onClose()} title={link ? `Ligação com ${link.o.title}` : 'Ligação'} eyebrow="Ligações">
      {link && <EditLinkForm link={link} onClose={onClose} />}
    </Dialog>
  )
}
function EditLinkForm({ link, onClose }: { link: ShownLink; onClose: () => void }) {
  const update = useUpdate('entity_links')
  const known = (LINK_REASONS as readonly string[]).includes(link.relation) || link.relation === 'ligado'
  const [reason, setReason] = useState<string>(known ? (link.relation === 'ligado' ? LINK_REASONS[0] : link.relation) : 'outro')
  const [own, setOwn] = useState(known ? '' : link.relation)
  const [note, setNote] = useState(link.note ?? '')
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!link.linkId) return onClose()
    update.mutate({ id: link.linkId, patch: { relation: (reason === 'outro' ? own.trim() : reason) || 'ligado', note: note.trim() || null } })
    onClose()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      <ReasonPicker reason={reason} setReason={setReason} own={own} setOwn={setOwn} />
      <TextField label="Comentário" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} hint="Opcional. Ex.: a cena da estrada" />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

function ReasonPicker({ reason, setReason, own, setOwn }: { reason: string; setReason: (r: string) => void; own: string; setOwn: (s: string) => void }) {
  return (
    <>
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
    </>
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

/** Escolher várias coisas de alguns tipos (ex.: músicas e álbuns do Ouvir para um gênero), com um motivo fixo. */
export function PickLinksDialog({ open, me, title, only, relation, onClose }: { open: boolean; me: Ref; title: string; only: LinkType[]; relation: string; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={title} eyebrow="Ligações">
      {open && <LinkForm me={me} onClose={onClose} only={only} fixedRelation={relation} />}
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

function LinkForm({ me, onClose, only, fixedRelation }: { me: Ref; onClose: () => void; only?: LinkType[]; fixedRelation?: string }) {
  const { all } = useLinkables()
  const openRef = useOpenRef()
  const links = useCollection('entity_links').data ?? EMPTY
  const insert = useInsert('entity_links')
  const remove = useRemove('entity_links')
  const quick = useQuickCreate()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<string>('tudo')
  const [creating, setCreating] = useState(false)
  // as ligações que já existem (feitas por você), pela outra coisa
  const existing = useMemo(() => {
    const m = new Map<string, EntityLink>()
    for (const l of links) {
      if (l.deletedAt) continue
      if (l.fromType === me.type && l.fromId === me.id) m.set(`${l.toType}:${l.toId}`, l)
      else if (l.toType === me.type && l.toId === me.id) m.set(`${l.fromType}:${l.fromId}`, l)
    }
    if (only) for (const k of [...m.keys()]) if (!only.includes(k.split(':')[0] as LinkType)) m.delete(k)
    return m
  }, [links, me, only])
  const [picked, setPicked] = useState<Set<string>>(() => new Set(existing.keys()))
  const [reason, setReason] = useState<string>(LINK_REASONS[0])
  const [own, setOwn] = useState('')
  const [note, setNote] = useState('')
  const others = all.filter((x) => !(x.type === me.type && x.id === me.id) && (!only || only.includes(x.type)))
  const counts = new Map<string, number>()
  for (const x of others) counts.set(x.type, (counts.get(x.type) ?? 0) + 1)
  const kinds = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const found = others.filter((x) => (kind === 'tudo' || x.type === kind) && (!q.trim() || matchesQuery(`${x.title} ${x.sub}`, q))).slice(0, 60)
  const quickName = q.trim()
  const quickKinds = only ? QUICK.filter((k) => only.includes(k.type)) : QUICK
  const keyOf = (x: Linkable) => `${x.type}:${x.id}`
  const adds = [...picked].filter((k) => !existing.has(k))
  const drops = [...existing.keys()].filter((k) => !picked.has(k))
  const toggle = (x: Linkable) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(keyOf(x))) n.delete(keyOf(x))
      else n.add(keyOf(x))
      return n
    })
  const createNew = (k: (typeof QUICK)[number]) => {
    if (!quickName) return
    const id = quick(k, quickName)
    insert.mutate({ fromType: me.type, fromId: me.id, toType: k.type, toId: id, relation: fixedRelation ?? 'ligado', note: null })
    onClose()
    // a paginazinha abre para completar o cadastro
    openRef({ type: k.type, id })
  }
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const relation = fixedRelation ?? ((reason === 'outro' ? own.trim() : reason) || 'ligado')
    for (const k of adds) {
      const [toType, toId] = k.split(':') as [string, string]
      insert.mutate({ fromType: me.type, fromId: me.id, toType, toId, relation, note: note.trim() || null })
    }
    for (const k of drops) {
      const rec = existing.get(k)
      if (rec) remove.mutate(rec, 'Ligação desfeita')
    }
    onClose()
  }
  const selected = [...picked].map((k) => all.find((x) => keyOf(x) === k)).filter((x): x is Linkable => !!x)
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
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
      <ul className="link-pick" aria-label="Para ligar">
        {found.map((o) => {
          const on = picked.has(keyOf(o))
          return (
            <li key={keyOf(o)} style={{ '--c': o.color } as React.CSSProperties} className={on ? 'is-on' : undefined}>
              <button type="button" role="checkbox" aria-checked={on} className="link-open" onClick={() => toggle(o)}>
                <span className={on ? 'lk-box is-on' : 'lk-box'} aria-hidden>
                  {on && <Check />}
                </span>
                <LinkThumb o={o} />
                <span className="min-w-0">
                  <b>{o.title}</b>
                  <small>
                    {o.sub || typeLabel(o.type)}
                    {existing.has(keyOf(o)) ? ' · já ligada' : ''}
                  </small>
                </span>
              </button>
            </li>
          )
        })}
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
              {quickKinds.map((k) => (
                <button key={k.key} type="button" className="chip chip-sm" disabled={!quickName} onClick={() => createNew(k)}>
                  <Plus className="h-3.5 w-3.5" /> {k.label}
                </button>
              ))}
            </div>
            <small className="text-muted">Cria com o nome, já ligado, e abre a paginazinha para você completar.</small>
          </>
        )}
      </div>
      {adds.length > 0 && !fixedRelation && (
        <div className="lk-tray">
          <span className="field-label">
            {adds.length === 1 ? '1 nova' : `${adds.length} novas`}: {selected.filter((x) => adds.includes(keyOf(x))).map((x) => x.title).join(', ')}
          </span>
          <ReasonPicker reason={reason} setReason={setReason} own={own} setOwn={setOwn} />
          <TextField label="Comentário" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} hint="Opcional. Ex.: a cena da estrada" />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {drops.length > 0 && <small className="mr-auto text-muted">{drops.length === 1 ? '1 ligação vai ser desfeita' : `${drops.length} ligações vão ser desfeitas`} (nada é apagado)</small>}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!adds.length && !drops.length}>
          {adds.length ? (adds.length === 1 ? 'Ligar' : `Ligar ${adds.length}`) : 'Salvar'}
        </Button>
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
