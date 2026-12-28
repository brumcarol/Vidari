import { todayISO } from '@/lib/format'
import { useNavigate } from '@tanstack/react-router'
import { Shirt, Pencil } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useUpdate } from '@/data/hooks'
import { itemTitle, optName, optColor } from '@/domain/wardrobe'
import { dateShort, formatCurrency } from '@/lib/format'
import { FavStar } from '../common/FavStar'
import { ItemBadge, ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from '../item/ItemShell'
import { useInPeek } from '../item/peek'
import { useOpenItem } from '../item/useOpenItem'
import { LinksPanel } from '../links/LinksPanel'
import { ItemPhoto } from './parts'
import { LookCanvas } from './lookView'
import { useWardrobe } from './useWardrobe'
import { WARDROBE_PATH } from './search'

const COLOR = '#a8506e'
const vezes = (n: number) => `${n} ${n === 1 ? 'vez' : 'vezes'}`

function Missing({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color={COLOR} label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Sistema.'} />
    </ItemPage>
  )
}

/**
 * A peça do Guarda-roupa (22/12, prévia aprovada): tocar abre para ver (paginazinha, lateral ou página grande);
 * “Editar” abre a ficha de sempre, do lado, que salva sozinha.
 */
export function PecaPage({ id }: { id: string }) {
  const w = useWardrobe()
  const navigate = useNavigate()
  const peek = useInPeek()
  const openItem = useOpenItem()
  const update = useUpdate('wardrobe_items')
  const back = useGoBack(() => navigate({ to: WARDROBE_PATH, search: { parte: 'acervo' } } as never))
  const item = w.itemById.get(id)
  if (!item) return <Missing kind="Peça" loading={w.loading} back={back} />
  const title = itemTitle(item, w.o)
  const cat = optName(w.o, 'categoria', item.subcategory) ?? optName(w.o, 'categoria', item.category)
  const u = w.usage.get(item.id)
  const looks = w.looks.filter((l) => l.itemIds.includes(item.id))
  const colors = item.colors.map((k) => optName(w.o, 'cor', k)).filter(Boolean).join(', ')
  const place = optName(w.o, 'local', item.location)
  const state = item.status ? w.o.byKey.get(`estado:${item.status}`) : null
  const perUse = item.price && u?.count ? item.price / u.count : null
  const edit = () => navigate({ to: WARDROBE_PATH, search: { parte: 'acervo', id: item.id } } as never)
  const list = (keys: string[], kind: Parameters<typeof optName>[1]) => keys.map((k) => optName(w.o, kind, k)).filter(Boolean).join(', ') || null
  return (
    <ItemPage color={COLOR} label={`Peça: ${title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={`Guarda-roupa${cat ? ` · ${cat}` : ''}`}
        title={title}
        subtitle={[colors, place].filter(Boolean).join(' · ') || undefined}
        media={<ItemPhoto item={item} o={w.o} className="gr-item-media" />}
        facts={[
          { k: 'Usada', v: vezes(u?.count ?? 0) },
          { k: 'Última vez', v: u?.last ? dateShort(u.last) : '—' },
          { k: 'Looks', v: String(looks.length) },
          { k: 'Custo por uso', v: perUse ? formatCurrency(perUse) : '—' },
        ]}
        peekInfo={{
          caps: (
            <>
              {state && <span className="occ-st is-soft">{state.name}</span>}
              {item.brand && <span className="occ-st is-soft">{item.brand}</span>}
            </>
          ),
          facts: [
            { k: 'Cor', v: colors || null },
            { k: 'Usada', v: vezes(u?.count ?? 0) },
            { k: 'Onde fica', v: place },
            { k: 'Looks', v: looks.length ? String(looks.length) : null },
            { k: 'Tamanho', v: item.size },
            { k: 'Custo por uso', v: perUse ? formatCurrency(perUse) : null },
          ],
          text: item.notes,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={edit} data-edit>
              <Pencil /> Editar
            </Button>
            <FavStar on={item.favorite} label={title} onChange={(v) => update.mutate({ id: item.id, patch: { favorite: v } })} />
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <>
              {item.photos.length > 1 && (
                <Panel title="Fotos" count={item.photos.length}>
                  <div className="gr-item-photos">
                    {item.photos.map((p) => (
                      <ItemPhoto key={p} item={item} o={w.o} src={p} className="gr-item-photo" />
                    ))}
                  </div>
                </Panel>
              )}
              <Panel title="Looks com ela" count={looks.length}>
                {looks.length ? (
                  <div className="gr-item-looks">
                    {looks.map((l) => (
                      <button key={l.id} type="button" className="gr-look-mini" onClick={() => openItem('look', l.id)} aria-label={`Abrir o look ${l.name}`}>
                        <LookCanvas look={l} itemById={w.itemById} o={w.o} />
                        <span>{l.name}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="m-0 text-sm text-muted">Nenhum look com esta peça ainda.</p>
                )}
              </Panel>
              <Panel title="Usos" count={u?.count ?? 0}>
                {u?.dates.length ? <p className="m-0 text-sm">{u.dates.slice(0, 12).map((d) => dateShort(d)).join(' · ')}</p> : <p className="m-0 text-sm text-muted">Ainda sem uso registrado.</p>}
              </Panel>
            </>
          }
          side={
            <>
              <Panel title="Características">
                <Props
                  rows={[
                    { k: 'Categoria', v: cat },
                    { k: 'Tipo / modelo', v: item.kind },
                    { k: 'Cores', v: colors || null },
                    { k: 'Estampa', v: list(item.patterns, 'estampa') },
                    { k: 'Material', v: list(item.materials, 'material') },
                    { k: 'Estação', v: list(item.seasons, 'estacao') },
                    { k: 'Estilo', v: list(item.styles, 'estilo') },
                    { k: 'Ocasiões', v: list(item.occasions, 'ocasiao') },
                    { k: 'Tamanho', v: item.size },
                    { k: 'Marca', v: item.brand },
                  ]}
                />
              </Panel>
              {(item.acquiredOn || item.price || item.store || place || item.care) && (
              <Panel title="Compra e cuidado">
                <Props
                  rows={[
                    { k: 'Comprada em', v: item.acquiredOn ? dateShort(item.acquiredOn) : null },
                    { k: 'Valor', v: item.price ? formatCurrency(item.price) : null },
                    { k: 'Loja', v: item.store },
                    { k: 'Onde fica', v: place },
                    { k: 'Cuidado', v: item.care },
                  ]}
                />
              </Panel>
              )}
              <LinksPanel me={{ type: 'peca', id: item.id }} name={`a peça ${title}`} />
            </>
          }
        />
      )}
    </ItemPage>
  )
}

/** O look salvo: a montagem, as peças, quantas vezes usou. “Editar” abre o editor de looks. */
export function LookPage({ id }: { id: string }) {
  const w = useWardrobe()
  const navigate = useNavigate()
  const peek = useInPeek()
  const openItem = useOpenItem()
  const update = useUpdate('wardrobe_looks')
  const back = useGoBack(() => navigate({ to: WARDROBE_PATH, search: { parte: 'looks' } } as never))
  const look = w.lookById.get(id)
  if (!look) return <Missing kind="Look" loading={w.loading} back={back} />
  const u = w.lookUsage.get(look.id)
  const pieces = look.itemIds.map((i) => w.itemById.get(i)).filter((x) => !!x)
  const occ = look.occasions.map((k) => optName(w.o, 'ocasiao', k)).filter(Boolean).join(', ')
  const styles = look.styles.map((k) => optName(w.o, 'estilo', k)).filter(Boolean).join(', ')
  const nextPlan = w.plans.filter((x) => x.lookId === look.id && x.status === 'planejado' && x.date >= todayISO()).map((x) => x.date).sort()[0]
  const edit = () => navigate({ to: WARDROBE_PATH, search: { parte: 'looks', look: look.id } } as never)
  return (
    <ItemPage color={COLOR} label={`Look: ${look.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Guarda-roupa · Look"
        title={look.name}
        subtitle={occ || undefined}
        media={<ItemBadge><Shirt /></ItemBadge>}
        facts={[
          { k: 'Peças', v: String(pieces.length) },
          { k: 'Usado', v: vezes(u?.count ?? 0) },
          { k: 'Última vez', v: u?.last ? dateShort(u.last) : '—' },
        ]}
        peekInfo={{
          extra: <LookCanvas look={look} itemById={w.itemById} o={w.o} className="gr-look-peek" />,
          facts: [
            { k: 'Peças', v: String(pieces.length) },
            { k: 'Usado', v: vezes(u?.count ?? 0) },
            { k: 'Quais', v: pieces.map((x) => itemTitle(x, w.o)).join(', ') || null },
            { k: 'Última vez', v: u?.last ? dateShort(u.last) : null },
            { k: 'Próxima', v: nextPlan ? dateShort(nextPlan) : null },
            { k: 'Ocasiões', v: occ || null },
            { k: 'Estilo', v: styles || null },
          ],
          text: look.notes,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={edit} data-edit>
              <Pencil /> Editar
            </Button>
            <FavStar on={look.favorite} label={look.name} onChange={(v) => update.mutate({ id: look.id, patch: { favorite: v } })} />
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <>
              <Panel title="O look">
                <LookCanvas look={look} itemById={w.itemById} o={w.o} className="gr-look-big" />
              </Panel>
              <Panel title="Peças" count={pieces.length}>
                <ul className="gr-look-pieces">
                  {pieces.map((it) => (
                    <li key={it.id}>
                      <button type="button" onClick={() => openItem('peca', it.id)}>
                        <ItemPhoto item={it} o={w.o} className="gr-look-piece-pic" />
                        <span>{itemTitle(it, w.o)}</span>
                        {it.colors[0] && <i style={{ background: optColor(w.o, it.colors[0]) ?? undefined }} aria-hidden />}
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            </>
          }
          side={
            <>
              <Panel title="Resumo">
                <Props
                  rows={[
                    { k: 'Ocasiões', v: occ || null },
                    { k: 'Estilo', v: styles || null },
                    { k: 'Usado', v: vezes(u?.count ?? 0) },
                    { k: 'Última vez', v: u?.last ? dateShort(u.last) : null },
                    { k: 'Observações', v: look.notes },
                  ]}
                />
              </Panel>
              <LinksPanel me={{ type: 'look', id: look.id }} name={`o look ${look.name}`} />
            </>
          }
        />
      )}
    </ItemPage>
  )
}
