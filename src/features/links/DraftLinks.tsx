import { useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import type { EntityLink } from '@/domain/entities'
import type { LinkType } from '@/domain/links'
import { matchesQuery } from '@/lib/search'
import { Photo } from '../explore/PhotoField'
import { useLinkables, type Linkable } from './useLinkables'

type Key = { type: LinkType; id: string }
const keyOf = (x: Key) => `${x.type}:${x.id}`

/** As ligações escolhidas num formulário: uma, duas, quantas ela quiser (livro, álbum, filme…). Só são gravadas ao salvar. */
export function useDraftLinks(type: LinkType, id: string | undefined) {
  const links = useCollection('entity_links').data
  const insert = useInsert('entity_links')
  const remove = useRemove('entity_links')
  const saved = useMemo(() => {
    const m = new Map<string, EntityLink>()
    if (id)
      for (const l of links ?? []) {
        if (l.deletedAt) continue
        if (l.fromType === type && l.fromId === id) m.set(`${l.toType}:${l.toId}`, l)
        else if (l.toType === type && l.toId === id) m.set(`${l.fromType}:${l.fromId}`, l)
      }
    return m
  }, [links, type, id])
  const [draft, setDraft] = useState<string[] | null>(null)
  const picked = draft ?? [...saved.keys()]
  const commit = (ownId: string) => {
    for (const k of picked)
      if (!saved.has(k)) {
        const i = k.indexOf(':')
        insert.mutate({ fromType: type, fromId: ownId, toType: k.slice(0, i) as LinkType, toId: k.slice(i + 1), relation: 'ligado', note: null })
      }
    for (const [k, l] of saved) if (!picked.includes(k)) remove.mutate(l)
  }
  return { picked, toggle: (k: string) => setDraft(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]), commit }
}

export function DraftLinksField({ draft, legend, hint, not }: { draft: ReturnType<typeof useDraftLinks>; legend: string; hint: string; not?: string }) {
  const { all } = useLinkables()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const byKey = useMemo(() => new Map(all.map((x) => [keyOf(x), x])), [all])
  const found = open ? all.filter((x) => keyOf(x) !== not && !draft.picked.includes(keyOf(x)) && (!q.trim() || matchesQuery(`${x.title} ${x.sub}`, q))).slice(0, 30) : []
  const pic = (x: Linkable) => (x.image ? <Photo src={x.image} alt="" className="lp-img" /> : <i style={{ background: x.color }} aria-hidden />)
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="field-label mb-1">{legend}</legend>
      {draft.picked.length > 0 && (
        <ul className="lp-list" aria-label={legend}>
          {draft.picked.map((k) => {
            const x = byKey.get(k)
            return (
              x && (
                <li key={k} className="flex items-center gap-1">
                  <button type="button" onClick={() => draft.toggle(k)} aria-label={`Tirar ${x.title}`}>
                    {pic(x)}
                    <span>
                      <b>{x.title}</b>
                      <small>{x.sub}</small>
                    </span>
                    <X aria-hidden className="ml-auto h-4 w-4 flex-none text-muted" />
                  </button>
                </li>
              )
            )
          })}
        </ul>
      )}
      {open ? (
        <div className="link-picker" role="group" aria-label="Escolher para ligar">
          <input className="lp-find" aria-label="Buscar para ligar" placeholder="Livro, álbum, filme, playlist…" value={q} autoFocus onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), found[0] && draft.toggle(keyOf(found[0])))} />
          <ul className="lp-list" aria-label="O que já está no app">
            {found.map((x) => (
              <li key={keyOf(x)}>
                <button type="button" onClick={() => draft.toggle(keyOf(x))}>
                  {pic(x)}
                  <span>
                    <b>{x.title}</b>
                    <small>{x.sub}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!found.length && <p className="m-0 text-sm text-muted">Nada com esse nome.</p>}
          <Button size="sm" variant="secondary" className="self-end" onClick={() => setOpen(false)}>
            Pronto
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setOpen(true)}>
          <Plus /> Ligar {draft.picked.length ? 'mais uma' : ''}
        </Button>
      )}
      <p className="m-0 text-xs text-muted">{hint}</p>
    </fieldset>
  )
}
