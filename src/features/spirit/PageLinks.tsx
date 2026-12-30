import { useMemo, useState } from 'react'
import { BookOpen, Check, Flame, Link2, X } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import type { SpiritNode } from '@/domain/entities'
import type { LinkType, Ref } from '@/domain/links'
import { bookLabel, KIND_LABEL, pathOf, RECORD_LABEL, SPIRIT_COLOR } from '@/domain/spirit'
import { dateFriendly } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { useShownLinks } from '../links/LinksPanel'
import { useOpenRef } from '../links/useLinkables'

const EMPTY: never[] = []
type Want = 'folha' | 'momento'
type Option = Ref & { title: string; sub: string }
const keyOf = (r: Ref) => `${r.type}:${r.id}`
const PAGES = new Set<SpiritNode['kind']>(['capitulo', 'pagina', 'ficha', 'pratica', 'celebracao'])

/** As folhas que ela pode escolher: as dos Livros das Sombras primeiro, depois as dos Grimórios. */
function useLeaves(): Option[] {
  const nodes = useCollection('spirit_nodes').data ?? EMPTY
  return useMemo(() => {
    const alive = nodes.filter((n) => !n.deletedAt)
    const byId = new Map(alive.map((n) => [n.id, n]))
    return alive
      .filter((n) => PAGES.has(n.kind) && (n.book.endsWith('-sombras') || n.book.endsWith('-grimorio')))
      .sort((a, b) => Number(b.book.endsWith('-sombras')) - Number(a.book.endsWith('-sombras')) || b.updatedAt.localeCompare(a.updatedAt))
      .map((n) => ({ type: 'espirito', id: n.id, title: n.title, sub: [bookLabel(n.book), ...pathOf(n, byId).filter((x) => x.kind !== 'livro').map((x) => x.title), KIND_LABEL[n.kind]].join(' › ') }))
  }, [nodes])
}
/** Os momentos da Conexão espiritual: os rápidos e as práticas e celebrações feitas, do mais novo para o mais antigo. */
function useMoments(): Option[] {
  const free = useCollection('spiritual_connections').data ?? EMPTY
  const records = useCollection('spirit_records').data ?? EMPTY
  return useMemo(
    () =>
      [
        ...free.filter((c) => !c.deletedAt).map((c) => ({ type: 'conexao', id: c.id, title: c.title || c.type, day: c.date, what: c.title ? c.type : 'Conexão espiritual' })),
        ...records.filter((r) => !r.deletedAt && r.date && r.done && (r.kind === 'realizacao' || r.kind === 'ano')).map((r) => ({ type: 'espirito_registro', id: r.id, title: r.title || RECORD_LABEL[r.kind], day: r.date!, what: RECORD_LABEL[r.kind] })),
      ]
        .sort((a, b) => b.day.localeCompare(a.day))
        .map(({ day, what, ...x }) => ({ ...x, sub: `${dateFriendly(day)}, ${what.toLowerCase()}` })),
    [free, records],
  )
}

/**
 * Vincular, só quando ela quiser, um momento da Conexão espiritual a uma folha do livro (31/12). Aparece dos dois lados e
 * nenhuma folha é criada: é uma ligação entre duas coisas que já existem. Desvincular não apaga nenhuma das duas.
 */
export function PageLinks({ me, want }: { me: Ref & { type: LinkType }; want: Want }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const remove = useRemove('entity_links')
  const openRef = useOpenRef(true)
  const link = useLinkTo()
  const [picking, setPicking] = useState(false)
  const list = useShownLinks(me).filter((l) => (want === 'folha' ? l.ref.type === 'espirito' : l.ref.type === 'conexao' || l.ref.type === 'espirito_registro'))
  const unlink = (id?: string) => {
    const rec = links.find((x) => x.id === id)
    if (rec) remove.mutate(rec, 'Vínculo desfeito')
  }
  const Icon = want === 'folha' ? BookOpen : Flame
  return (
    <div className="pl" role="group" aria-label={want === 'folha' ? 'Páginas vinculadas' : 'Momentos vinculados'}>
      {list.map((l) => (
        <span key={l.key} className="pl-chip">
          <button type="button" onClick={() => openRef(l.ref)} title={l.o.sub}>
            <Icon aria-hidden /> <span>{l.o.title}</span>
          </button>
          {l.linkId && (
            <button type="button" aria-label={`Desvincular ${l.o.title}`} title="Desvincular" onClick={() => unlink(l.linkId)}>
              <X aria-hidden />
            </button>
          )}
        </span>
      ))}
      <button type="button" className="link-btn pl-add" onClick={() => setPicking(true)}>
        <Link2 aria-hidden /> {want === 'folha' ? 'Vincular página' : 'Vincular momento'}
      </button>
      {picking && <Picker want={want} have={list.map((l) => keyOf(l.ref))} onSave={(ks) => link(me, ks)} onClose={() => setPicking(false)} />}
    </div>
  )
}

/** Grava os vínculos escolhidos. */
export function useLinkTo() {
  const insert = useInsert('entity_links')
  return (me: Ref & { type: LinkType }, picked: string[]) => {
    for (const k of picked) {
      const i = k.indexOf(':')
      insert.mutate({ fromType: me.type, fromId: me.id, toType: k.slice(0, i) as LinkType, toId: k.slice(i + 1), relation: 'ligado', note: null })
    }
  }
}

/** As páginas escolhidas num momento que ainda não foi guardado. */
export function DraftPages({ picked, onChange }: { picked: string[]; onChange: (ks: string[]) => void }) {
  const leaves = useLeaves()
  const [picking, setPicking] = useState(false)
  return (
    <div className="pl" role="group" aria-label="Páginas vinculadas">
      {leaves
        .filter((x) => picked.includes(keyOf(x)))
        .map((x) => (
          <span key={x.id} className="pl-chip">
            <button type="button" aria-label={`Tirar ${x.title}`} onClick={() => onChange(picked.filter((k) => k !== keyOf(x)))}>
              <BookOpen aria-hidden /> <span>{x.title}</span> <X aria-hidden />
            </button>
          </span>
        ))}
      <button type="button" className="link-btn pl-add" onClick={() => setPicking(true)}>
        <Link2 aria-hidden /> Vincular página
      </button>
      {picking && <Picker want="folha" have={picked} onSave={(ks) => onChange([...picked, ...ks])} onClose={() => setPicking(false)} />}
    </div>
  )
}

function Picker({ want, have, onSave, onClose }: { want: Want; have: string[]; onSave: (ks: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const save = () => {
    onSave(picked)
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={want === 'folha' ? 'Vincular uma página' : 'Vincular um momento'} eyebrow={want === 'folha' ? 'Livro das Sombras' : 'Conexão espiritual'} accent={SPIRIT_COLOR}>
      <PickList want={want} hide={new Set(have)} picked={picked} onToggle={(k) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))} />
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={!picked.length} onClick={save}>
          Vincular
        </Button>
      </div>
    </Dialog>
  )
}

function PickList({ hide, picked, onToggle, want }: { hide: Set<string>; picked: string[]; onToggle: (k: string) => void; want: Want }) {
  const leaves = useLeaves()
  const moments = useMoments()
  const all = want === 'folha' ? leaves : moments
  const [q, setQ] = useState('')
  const list = all.filter((x) => !hide.has(keyOf(x)) && (!q.trim() || matchesQuery(`${x.title} ${x.sub}`, q)))
  return (
    <div className="pl-pick">
      <input type="search" className="input" aria-label={want === 'folha' ? 'Buscar a página' : 'Buscar o momento'} placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul>
        {list.slice(0, 80).map((x) => (
          <li key={keyOf(x)}>
            <button type="button" aria-pressed={picked.includes(keyOf(x))} onClick={() => onToggle(keyOf(x))}>
              <i aria-hidden>{picked.includes(keyOf(x)) && <Check />}</i>
              <span>
                <b>{x.title}</b>
                <small>{x.sub}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="m-0 text-sm text-muted">{all.length ? 'Nada com esse nome.' : want === 'folha' ? 'Ainda não há páginas nos livros.' : 'Ainda não há momentos registrados.'}</p>}
    </div>
  )
}
