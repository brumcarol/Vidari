import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import type { SpiritNode } from '@/domain/entities'
import type { LinkType } from '@/domain/links'
import { AREA_NAME, areaOfBook, pathOf } from '@/domain/spirit'
import { matchesQuery } from '@/lib/search'
import { PillSelect } from '../common/Toolbar'
import { SearchBox } from '../common/SearchBox'
import { Photo } from '../explore/PhotoField'
import { PickLinksDialog } from '../links/LinksPanel'
import { useLinkables, useOpenRef, type Linkable } from '../links/useLinkables'
import type { SpiritData } from './data'

const EMPTY: never[] = []
const LIB: LinkType[] = ['livro', 'titulo', 'musica', 'album', 'playlist']
type Cat = 'bruxaria' | 'pombagira' | 'adivinhacoes'
const CAT_LABEL: Record<Cat, string> = { bruxaria: 'Bruxaria', pombagira: 'Pombagira', adivinhacoes: 'Adivinhações' }
const TYPE: Record<string, string> = { livro: 'Livros', titulo: 'Filmes e séries', musica: 'Músicas', album: 'Álbuns', playlist: 'Playlists' }

/** A Biblioteca geral, só com o que está ligado à Espiritualidade: os mesmos registros, uma única vez. */
export function SpiritLibrary({ area, data }: { area: 'bruxaria' | 'pombagira'; data: SpiritData }) {
  const links = useCollection('entity_links').data ?? EMPTY
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const [cat, setCat] = useState<Cat | 'tudo'>(area)
  const [type, setType] = useState('tudo')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const catsOf = useMemo(
    () => (n: SpiritNode): Cat[] => {
      const a = areaOfBook(n.book)
      const div = a === 'taro' || a === 'cigano' || [n, ...pathOf(n, data.byId)].some((x) => x.builtinKey?.endsWith(':adivinhacoes'))
      return [...(div ? (['adivinhacoes'] as Cat[]) : []), ...(a === 'pombagira' ? (['pombagira'] as Cat[]) : a === 'bruxaria' ? (['bruxaria'] as Cat[]) : [])]
    },
    [data.byId],
  )
  const items = useMemo(() => {
    const m = new Map<string, { item: Linkable; cats: Set<Cat>; nodes: Map<string, string> }>()
    for (const l of links) {
      if (l.deletedAt) continue
      const [node, other] = l.fromType === 'espirito' ? [l.fromId, { type: l.toType, id: l.toId }] : l.toType === 'espirito' ? [l.toId, { type: l.fromType, id: l.fromId }] : [null, null]
      if (!node || !other || !LIB.includes(other.type as LinkType)) continue
      const n = data.byId.get(node)
      const item = find(other as never)
      if (!n || !item) continue
      const k = `${other.type}:${other.id}`
      const row = m.get(k) ?? { item, cats: new Set<Cat>(), nodes: new Map() }
      catsOf(n).forEach((c) => row.cats.add(c))
      row.nodes.set(n.id, n.title)
      m.set(k, row)
    }
    return [...m.values()].sort((a, b) => a.item.title.localeCompare(b.item.title, 'pt-BR'))
  }, [links, find, data.byId, catsOf])
  const list = items.filter((x) => (cat === 'tudo' || x.cats.has(cat)) && (type === 'tudo' || x.item.type === type) && (!q.trim() || matchesQuery(`${x.item.title} ${x.item.sub} ${[...x.nodes.values()].join(' ')}`, q)))
  const target = cat === 'adivinhacoes' ? data.nodes.find((n) => n.builtinKey?.endsWith(':adivinhacoes')) : data.of('livro', `${cat === 'tudo' ? area : cat}-grimorio` as never)[0]
  return (
    <section aria-label="Biblioteca">
      <div className="page-toolbar">
        <PillSelect label="Categoria" value={cat} neutral="tudo" onChange={setCat} options={[{ value: 'tudo', label: 'Toda a Espiritualidade' }, ...(Object.keys(CAT_LABEL) as Cat[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))]} />
        <PillSelect label="Tipo" value={type} neutral="tudo" onChange={setType} options={[{ value: 'tudo', label: 'Tudo' }, ...LIB.map((t) => ({ value: t as string, label: TYPE[t]! }))]} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <SearchBox className="tb-search" label="Buscar na Biblioteca" value={q} onChange={setQ} />
          {target && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden /> Da Biblioteca
            </Button>
          )}
        </span>
      </div>
      <p className="sp-count my-3">
        {list.length} {list.length === 1 ? 'material' : 'materiais'}
      </p>
      <ul className="sp-lib">
        {list.map((x) => (
          <li key={`${x.item.type}:${x.item.id}`}>
            <button type="button" onClick={() => openRef({ type: x.item.type, id: x.item.id })}>
              <span className="sp-lib-img">{x.item.image ? <Photo src={x.item.image} alt="" /> : <i aria-hidden>{x.item.title.slice(0, 1)}</i>}</span>
              <b>{x.item.title}</b>
              <small>{x.item.sub}</small>
              <small className="text-muted">{[...x.nodes.values()].slice(0, 3).join(', ')}</small>
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-muted">Ligue livros, filmes, séries e músicas da Biblioteca geral a {cat === 'tudo' ? AREA_NAME[area] : CAT_LABEL[cat]} e eles aparecem aqui. O item continua sendo um só.</p>}
      {target && <PickLinksDialog open={adding} me={{ type: 'espirito', id: target.id }} title={`Materiais de ${target.kind === 'livro' ? AREA_NAME[areaOfBook(target.book) ?? ''] : target.title}`} only={LIB} relation="material de estudo" onClose={() => setAdding(false)} />}
    </section>
  )
}
