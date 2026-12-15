import { useMemo, useState } from 'react'
import { Link2, Plus, Search, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { Button, Dialog, TextField, PillGroup } from '@/design-system/components'
import { LINK_REASONS, linksOf, type Ref } from '@/domain/links'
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

function LinkForm({ me, onClose }: { me: Ref; onClose: () => void }) {
  const { all } = useLinkables()
  const insert = useInsert('entity_links')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Linkable | null>(null)
  const [reason, setReason] = useState<string>(LINK_REASONS[0])
  const [own, setOwn] = useState('')
  const [note, setNote] = useState('')
  const found = all.filter((x) => !(x.type === me.type && x.id === me.id) && (!q.trim() || matchesQuery(`${x.title} ${x.sub}`, q))).slice(0, 40)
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
          {found.length === 0 && <li className="text-sm text-muted">Nada com esse nome.</li>}
        </ul>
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
