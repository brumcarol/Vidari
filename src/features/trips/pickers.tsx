import { useMemo, useState } from 'react'
import { Button, Checkbox, TextField } from '@/design-system/components'
import { useCollection, useInsert } from '@/data/hooks'
import type { BagItem } from '@/domain/entities'
import { itemTitle } from '@/domain/wardrobe'
import { matchesQuery } from '@/lib/search'
import { CountChips } from '../common/Toolbar'
import { AddRow } from '../central/kit'
import { Photo } from '../explore/PhotoField'
import { useFood } from '../food/useFood'
import { useWardrobe } from '../wardrobe/useWardrobe'

const EMPTY: never[] = []
export const SOURCE_LABEL: Record<BagItem['from'], string> = { meu: 'Escrito por você', roupa: 'Guarda-roupa', casa: 'Casa', comida: 'Comida', beleza: 'Beleza' }
type Src = Exclude<BagItem['from'], 'meu'>
type Row = { ref: string; t: string; sub?: string | null; image?: string | null }

/** Tudo o que ela já tem, para pôr na mala: Guarda-roupa, estoque da casa e de comida, e produtos de beleza. */
export function BagPicker({ bag, onDone }: { bag: BagItem[]; onDone: (more: Pick<BagItem, 't' | 'from' | 'ref'>[]) => void }) {
  const w = useWardrobe()
  const food = useFood()
  const beauty = useCollection('beauty_products').data ?? EMPTY
  const [src, setSrc] = useState<Src>('roupa')
  const [q, setQ] = useState('')
  const [on, setOn] = useState<Record<string, Pick<BagItem, 't' | 'from' | 'ref'>>>({})
  const rows = useMemo<Record<Src, Row[]>>(() => {
    const stock = food.items.filter((i) => !i.deletedAt && (i.kind === 'produto' || i.kind === 'ingrediente'))
    const row = (i: (typeof stock)[number]): Row => ({ ref: i.id, t: i.name, sub: food.stockCatOf(i)?.label, image: i.photo })
    const house = (i: (typeof stock)[number]) => food.stockCatOf(i)?.group === 'casa'
    return {
      roupa: w.items.map((i) => ({ ref: i.id, t: itemTitle(i, w.o), sub: i.brand, image: i.photos[0] })),
      casa: stock.filter(house).map(row),
      comida: stock.filter((i) => !house(i)).map(row),
      beleza: beauty.filter((p) => !p.deletedAt).map((p) => ({ ref: p.id, t: p.name, sub: p.brand, image: p.photo })),
    }
  }, [w.items, w.o, food, beauty])
  const has = new Set(bag.map((b) => b.ref).filter(Boolean))
  const list = rows[src].filter((r) => matchesQuery(`${r.t} ${r.sub ?? ''}`, q))
  const n = Object.keys(on).length
  return (
    <div className="ce flex flex-col gap-3">
      <CountChips label="De onde" value={src} onChange={setSrc} options={(['roupa', 'casa', 'comida', 'beleza'] as const).map((value) => ({ value, label: SOURCE_LABEL[value], n: rows[value].length }))} />
      <TextField label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="ce-pickl" role="group" aria-label={SOURCE_LABEL[src]}>
        {!list.length && <p className="ce-none">Nada aqui{q ? ' com esse nome' : ' ainda'}.</p>}
        {list.slice(0, 200).map((r) => (
          <label key={r.ref}>
            <Checkbox
              label={has.has(r.ref) ? `${r.t}, já está na mala` : r.t}
              checked={!!on[r.ref] || has.has(r.ref)}
              disabled={has.has(r.ref)}
              onChange={(v) => {
                const next = { ...on }
                if (v) next[r.ref] = { t: r.t.slice(0, 200), from: src, ref: r.ref }
                else delete next[r.ref]
                setOn(next)
              }}
            />
            {r.image && <Photo src={r.image} alt="" />}
            <span className="ce-t">
              {r.t}
              {(has.has(r.ref) || r.sub) && <small>{has.has(r.ref) ? 'já está na mala' : r.sub}</small>}
            </span>
          </label>
        ))}
      </div>
      <Button disabled={!n} onClick={() => onDone(Object.values(on))}>
        {n ? `Pôr ${n} na mala` : 'Escolha o que levar'}
      </Button>
    </div>
  )
}

/** Os lugares do Explorar; o que ela escrever novo nasce lá, em “quero conhecer”. */
export function PlacePicker({ taken, city, onDone }: { taken: string[]; city: string; onDone: (ids: string[]) => void }) {
  const places = (useCollection('places').data ?? EMPTY).filter((p) => !p.deletedAt && !taken.includes(p.id))
  const insert = useInsert('places')
  const [q, setQ] = useState('')
  const [on, setOn] = useState<string[]>([])
  const near = (c?: string | null) => (city && c && matchesQuery(`${c} ${city}`, c) && matchesQuery(city, c) ? 0 : 1)
  const list = places.filter((p) => matchesQuery(`${p.name} ${p.kind ?? ''} ${p.city ?? ''}`, q)).sort((a, b) => near(a.city) - near(b.city) || a.name.localeCompare(b.name, 'pt-BR'))
  return (
    <div className="ce flex flex-col gap-3">
      <TextField label="Procurar no Explorar" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="ce-pickl" role="group" aria-label="Lugares do Explorar">
        {!list.length && <p className="ce-none">Nenhum lugar {q ? 'com esse nome' : 'por aqui ainda'}.</p>}
        {list.slice(0, 200).map((p) => (
          <label key={p.id}>
            <Checkbox label={p.name} checked={on.includes(p.id)} onChange={(v) => setOn(v ? [...on, p.id] : on.filter((x) => x !== p.id))} />
            {p.photo && <Photo src={p.photo} alt="" />}
            <span className="ce-t">
              {p.name}
              <small>{[p.kind, p.city].filter(Boolean).join(', ')}</small>
            </span>
          </label>
        ))}
      </div>
      <AddRow label="Um lugar novo" max={200} onAdd={(name) => setOn([...on, insert.mutate({ name, kind: null, city: city.slice(0, 120) || null, photo: null, photos: [], links: [], tags: [], status: 'quero', review: {}, position: Date.now() })])} />
      <Button disabled={!on.length} onClick={() => onDone(on)}>
        {on.length ? `Pôr ${on.length} na viagem` : 'Escolha os lugares'}
      </Button>
    </div>
  )
}
