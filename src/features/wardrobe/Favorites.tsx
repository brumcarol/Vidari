import { itemTitle } from '@/domain/wardrobe'
import { dateShort } from '@/lib/format'
import { FavStar } from '../common/FavStar'
import { VHead } from '../visual/parts'
import { Empty, ItemCard } from './parts'
import { LookCanvas } from './lookView'
import { useWardrobeActions, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'

/** Favoritos: peças e looks marcados com o coração. */
export function FavoritesPart({ w }: { w: Wardrobe }) {
  const ui = useWardrobeUI()
  const act = useWardrobeActions()
  const items = w.items.filter((i) => i.favorite && !i.archived)
  const looks = w.looks.filter((l) => l.favorite)
  return (
    <div className="gr-favs">
      <section className="vi-card">
        <VHead title="Peças favoritas" text="A estrela fica no cartão da peça e na ficha." level={3} />
        {items.length ? (
          <ul className="gr-grid ph-grid">
            {items.map((it) => (
              <li key={it.id}>
                <ItemCard item={it} o={w.o} uses={w.usage.get(it.id)?.count ?? 0} onOpen={() => ui.openItem(it.id)} extra={<FavStar className="gr-card-fav" on label={itemTitle(it, w.o)} onChange={(v) => act.updateItem(it.id, { favorite: v })} />} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nenhuma peça favorita ainda.</Empty>
        )}
      </section>
      <section className="vi-card">
        <VHead title="Looks favoritos" level={3} />
        {looks.length ? (
          <ul className="gr-look-grid">
            {looks.map((l) => {
              const u = w.lookUsage.get(l.id)
              return (
                <li key={l.id} className="gr-look-card">
                  <button type="button" className="gr-look-open" onClick={() => ui.openLook(l.id)} aria-label={`Abrir o look ${l.name}`}>
                    <LookCanvas look={l} itemById={w.itemById} o={w.o} />
                  </button>
                  <div className="gr-look-meta">
                    <b className="truncate">{l.name}</b>
                    <FavStar on label={l.name} onChange={(v) => act.updateLook(l.id, { favorite: v })} />
                  </div>
                  <small className="text-muted">{u ? `usado ${u.count}× · ${dateShort(u.last!)}` : 'ainda não usado'}</small>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty>Nenhum look favorito ainda.</Empty>
        )}
      </section>
    </div>
  )
}
