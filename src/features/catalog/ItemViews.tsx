import { useState, type ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import type { CollectionName } from '@/data/collections'
import { useUpdate } from '@/data/hooks'
import { FavStar } from '../common/FavStar'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { formatCurrency } from '@/lib/format'
import { EditPencil } from '../common/EditPencil'
import { ItemBlocks } from '../common/ItemBlocks'
import { BlockCard, BlockGrid } from '../common/BlockCard'
import { NotionTable, type NCol, type NotionSettings } from '../common/NotionTable'
import { ColorList, ColorRow } from '../common/ColorRow'
import { PropFacts } from '../common/customProps'
import { DragHandle } from '../common/Reorder'
import { useOrderDrag } from '../common/MyOrder'

/**
 * Uma coisa de qualquer página (tarefa, compromisso, filme, livro, hobby, lugar…) do jeito
 * que as visões gerais precisam: nome, cor, foto, status, informações e o quadradinho.
 * Assim Planilha, Cartão com capa, Pôsteres, Capas, Feed, Rosca e as outras mostram os dados da página.
 */
export interface GItem {
  key: string
  title: string
  /** cor da coisa (pilar, gênero, cômodo…) */
  color: string
  pillar?: PillarKey | null
  image?: string | null
  status?: { label: string; color?: string } | null
  /** cápsulas que se editam com um toque (status, pilar, prazo…); aparecem no lugar da cápsula de status */
  edit?: ReactNode
  /** informações em ordem (as primeiras viram colunas da Planilha) */
  facts: { label: string; value: string }[]
  /** quando (data e hora, já escritas) */
  when?: string | null
  note?: string | null
  /** grupo da Rosca e das colunas (sem ele, o pilar) */
  group?: { key: string; label: string; color: string } | null
  done?: boolean
  onToggle?: (done: boolean) => void
  onOpen: () => void
  /** o lápis: abre direto a janela de editar */
  onEdit?: () => void
  /** de onde vêm as propriedades próprias (colunas que ela criou): tipo e id da coisa */
  props?: { scope: string; id: string }
  /** ★ favorito (só nas coisas que têm favorito); a estrela grava pelo tipo em `props` */
  favorite?: boolean
}

export const ITEM_VIEW_IDS = ['sheet', 'covercards', 'posters', 'posterfull', 'covers', 'feed', 'donut', 'form'] as const

const groupOf = (i: GItem) => i.group ?? (i.pillar ? { key: i.pillar, label: PILLARS[i.pillar].name, color: pillarVar(i.pillar) } : { key: 'none', label: 'Sem pilar', color: 'var(--v-no-pillar)' })
const style = (i: GItem) => ({ '--c': i.color, '--p': i.color }) as React.CSSProperties
type Drag = ReturnType<typeof useOrderDrag>
/** O ⋮⋮ de “Minha ordem” no canto de um cartão. */
function Grip({ d, i, inline }: { d: Drag; i: GItem; inline?: boolean }) {
  if (!d) return null
  return <DragHandle {...d.handleProps(i.key, i.title)} className={inline ? 'drag-handle-auto' : 'drag-handle-over'} />
}
/** As props de cada cartão/linha que se arrasta. */
const rowOf = (d: Drag, i: GItem, cls?: string | false) => (d ? { 'data-reorder-id': i.key, className: cn(cls, d.rowProps(i.key).className) } : { className: cls || undefined })
const keysOf = (items: GItem[]) => items.map((i) => i.key)

const Empty = ({ text }: { text: string }) => <p className="m-0 py-6 text-center text-sm text-muted">{text}</p>

/** O lápis e a ★ de favorito (nas coisas que têm favorito). */
function Pen({ i, over }: { i: GItem; over?: boolean }) {
  return (
    <>
      {!over && <Fav i={i} />}
      {i.onEdit && <EditPencil title={i.title} onClick={i.onEdit} className={over ? 'pencil-over' : i.favorite === undefined ? 'ml-auto' : undefined} />}
      {over && <Fav i={i} over />}
    </>
  )
}

/** Onde cada tipo de coisa guarda o favorito. */
const FAV_COLLECTION: Partial<Record<string, CollectionName>> = { titulo: 'titles', livro: 'books', saga: 'sagas', hobby: 'hobbies', lugar: 'places', desejo: 'wishlist_items', inspiracao: 'inspirations', genero: 'genres', musica: 'music_tracks', album: 'music_albums', playlist: 'music_links', franquia: 'franchises', item: 'place_items' }

function Fav({ i, over }: { i: GItem; over?: boolean }) {
  const c = i.props && FAV_COLLECTION[i.props.scope]
  if (i.favorite === undefined || !c) return null
  return <FavOf collection={c} i={i} over={over} />
}
function FavOf({ collection, i, over }: { collection: CollectionName; i: GItem; over?: boolean }) {
  const update = useUpdate(collection)
  return <FavStar className={over ? 'fav-over' : 'ml-auto'} on={!!i.favorite} label={i.title} onChange={(favorite) => update.mutate({ id: i.props!.id, patch: { favorite } } as never)} />
}

function Check({ i, light }: { i: GItem; light?: boolean }) {
  if (!i.onToggle) return null
  return (
    <span className={cn(light && 'iv-check-light')}>
      <Checkbox checked={!!i.done} onChange={i.onToggle} label={`Concluir: ${i.title}`} />
    </span>
  )
}

/** Os preços já escritos (R$ 1.234,50) somados, para o título do grupo. */
const priceSum = (rows: GItem[]) => {
  const n = rows.reduce((t, i) => t + (parseFloat((i.facts.find((f) => f.label === 'Preço')?.value ?? '').replace(/[^\d,]/g, '').replace(',', '.')) || 0), 0)
  return n > 0 && formatCurrency(n)
}

/** Os cartões próprios de uma página (capas, pôsteres, galeria…) com Agrupar, Filtrar e Ordenar em cima, iguais aos da tabela (23/12). */
export function GroupedCards<T extends { id: string }>({ items, toItem, render, empty = 'Nada por aqui.', stored, onStore }: { items: T[]; toItem: (x: T) => GItem; render: (list: T[]) => ReactNode; empty?: string; stored?: NotionSettings; onStore?: (s: NotionSettings) => void }) {
  const by = new Map(items.map((x) => [x.id, x]))
  return <SheetView layout="cards" items={items.map((x) => ({ ...toItem(x), key: x.id }))} empty={empty} stored={stored} onStore={onStore} renderCards={(l) => render(l.map((i) => by.get(i.key)!))} />
}

/** Planilha (a tabela de Filmes): cada linha clarinha na cor da coisa, com o nome e o status na cor. */
export function SheetView({ items, empty, stored, onStore, layout, renderCards }: { items: GItem[]; empty: string; stored?: NotionSettings; onStore?: (s: NotionSettings) => void; layout?: 'table' | 'list' | 'cards'; renderCards?: (rows: GItem[]) => ReactNode }) {
  if (!items.length) return <Empty text={empty} />
  const labels: string[] = []
  for (const i of items) for (const f of i.facts) if (!labels.includes(f.label) && labels.length < 5) labels.push(f.label)
  const fact = (i: GItem, l: string) => i.facts.find((f) => f.label === l)?.value ?? ''
  const columns: NCol<GItem>[] = [
    {
      key: 'name',
      label: 'Nome',
      fixed: true,
      sort: (i) => i.title.toLocaleLowerCase('pt-BR'),
      cell: (i) => (
        <span className="flex items-center gap-2">
          <button type="button" className="sheet-name" onClick={i.onOpen}>
            {i.title}
          </button>
          <Pen i={i} />
        </span>
      ),
    },
    ...labels.map(
      (l): NCol<GItem> => ({
        key: `f:${l}`,
        label: l,
        sort: (i) => fact(i, l).toLocaleLowerCase('pt-BR'),
        group: (i) => ({ key: fact(i, l) || '—', label: fact(i, l) || 'Sem ' + l.toLowerCase() }),
        filter: (i) => ({ key: fact(i, l) || '—', label: fact(i, l) || '—' }),
        cell: (i) => fact(i, l) || '—',
        groupFoot: l === 'Preço' ? priceSum : undefined,
      }),
    ),
  ]
  if (items.some((i) => i.status))
    columns.push({
      key: 'status',
      label: 'Status',
      sort: (i) => i.status?.label ?? '',
      group: (i) => ({ key: i.status?.label ?? '—', label: i.status?.label ?? 'Sem status' }),
      filter: (i) => ({ key: i.status?.label ?? '—', label: i.status?.label ?? '—' }),
      cell: (i) => i.edit ? <span className="edit-chips">{i.edit}</span> : i.status && <span className="sheet-status" style={i.status.color ? ({ '--c': i.status.color } as React.CSSProperties) : undefined}>{i.status.label}</span>,
    })
  if (items.some((i) => i.group))
    columns.push({
      key: 'group',
      label: 'Grupo',
      hiddenByDefault: true,
      sort: (i) => i.group?.label ?? '',
      group: (i) => ({ key: i.group?.key ?? '—', label: i.group?.label ?? 'Sem grupo' }),
      filter: (i) => ({ key: i.group?.key ?? '—', label: i.group?.label ?? '—' }),
      cell: (i) => i.group?.label ?? '—',
    })
  return (
    <NotionTable
      props={items.every((i) => i.props && i.props.scope === items[0]!.props!.scope) ? items[0]!.props!.scope : undefined}
      propId={(i) => i.props?.id ?? i.key}
      layout={layout}
      renderCards={renderCards}
      icon={(i) => (i.image ? <Photo src={i.image} alt="" /> : undefined)}
      label={layout === 'list' ? 'Lista' : layout === 'cards' ? 'Cartões' : 'Planilha'}
      rows={items}
      columns={columns}
      rowKey={(i) => i.key}
      rowStyle={style}
      rowClass={(i) => i.done && 'is-done'}
      lead={items.some((i) => i.onToggle) ? (i) => <Check i={i} /> : undefined}
      searchText={(i) => [i.title, ...i.facts.map((f) => f.value), i.status?.label, i.note].filter(Boolean).join(' ')}
      countLabel={(n) => (n === 1 ? '1 item' : `${n} itens`)}
      stored={stored}
      onStore={onStore}
    />
  )
}

/** Cartão com capa (o cartão de Hobbies): a capa em cima (ou a cor da coisa) e o resumo embaixo. */
export function CoverCardsView({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <ul className="cover-cards" {...d?.gridProps}>
      {items.map((i) => (
        <li key={i.key} {...rowOf(d, i, cn('cover-card', i.done && 'is-done'))} style={style(i)}>
          <Grip d={d} i={i} />
          <button type="button" className="cover-card-img" onClick={i.onOpen} aria-label={`Abrir ${i.title}`}>
            <Photo src={i.image} alt="" />
          </button>
          <Pen i={i} over />
          {i.onToggle && (
            <span className="cover-card-check">
              <Check i={i} light />
            </span>
          )}
          <div className="cover-card-body">
            <button type="button" className="cover-card-title" onClick={i.onOpen}>
              {i.title}
            </button>
            {i.facts[0] && <span className="text-xs text-muted">{i.facts[0].value}</span>}
            {i.edit ? (
              <span className="edit-chips self-start">{i.edit}</span>
            ) : (
              i.status && (
                <span className="cover-card-status" style={i.status.color ? ({ '--c': i.status.color } as React.CSSProperties) : undefined}>
                  {i.status.label}
                </span>
              )
            )}
            {(i.when || i.facts[1]) && <span className="text-xs text-muted">{i.when ?? i.facts[1]!.value}</span>}
            {i.props && <PropFacts scope={i.props.scope} id={i.props.id} />}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Pôsteres: o pôster (ou a cor da coisa) e o nome embaixo. */
/** Uma linha embaixo do nome: o status e a primeira informação (como em Filmes: ano · status). */
const factText = (f?: { label: string; value: string }) => (!f?.value ? null : /^\d+$/.test(f.value) ? `${f.value} ${f.label.toLowerCase()}` : f.value)
const lineOf = (i: GItem) => [factText(i.facts[0]), i.status?.label].filter(Boolean).join(' · ')

/** Galeria: igual à de Filmes em todas as páginas. Capa grande, o nome e uma linha embaixo. */
export function GalleryGrid({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <ul className="g-posters g-gallery" {...d?.gridProps}>
      {items.map((i) => (
        <li key={i.key} style={style(i)} {...rowOf(d, i, i.done && 'is-done')}>
          <Grip d={d} i={i} />
          <button type="button" className="g-gallery-item" onClick={i.onOpen} aria-label={`Abrir ${i.title}`}>
            <span className="g-poster">
              <Photo src={i.image} alt="" fallback={<span className="g-poster-name" aria-hidden="true">{i.title}</span>} />
            </span>
            <span className="text-sm font-semibold">{i.title}</span>
            {lineOf(i) && <span className="text-xs text-muted">{lineOf(i)}</span>}
          </button>
          <Pen i={i} over />
        </li>
      ))}
    </ul>
  )
}

/** Pôsteres: maiores, o nome por cima da imagem, sem texto embaixo (como pôster de cinema). */
export function PostersGrid({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <ul className="g-posters g-bigposters" {...d?.gridProps}>
      {items.map((i) => (
        <li key={i.key} style={style(i)} {...rowOf(d, i, i.done && 'is-done')}>
          <Grip d={d} i={i} />
          <button type="button" className="g-poster" onClick={i.onOpen} aria-label={`Abrir ${i.title}`}>
            <Photo src={i.image} alt="" />
            <span className="g-poster-cap">
              <b>{i.title}</b>
              {lineOf(i) && <small>{lineOf(i)}</small>}
            </span>
          </button>
          <Pen i={i} over />
          <Check i={i} light />
        </li>
      ))}
    </ul>
  )
}

/** Moodboard: um mural, com alturas diferentes e um pouco tortas, como fotos coladas na parede. */
export function MoodView({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <ul className="g-mood" {...d?.gridProps}>
      {items.map((i, n) => (
        <li key={i.key} style={{ ...style(i), '--tilt': `${[-2, 1.5, -1, 2, -1.5, 1][n % 6]}deg`, '--ar': ['3 / 4', '1 / 1', '4 / 5', '2 / 3', '5 / 4', '3 / 5'][n % 6] } as React.CSSProperties} {...rowOf(d, i)}>
          <Grip d={d} i={i} />
          <button type="button" className={cn('g-mood-item', !i.image && 'is-text')} onClick={i.onOpen} aria-label={`Abrir ${i.title}`}>
            <Photo src={i.image} alt="" />
            <span className="g-mood-name">{i.title}</span>
          </button>
          <Pen i={i} over />
          <span className="g-mood-check">
            <Check i={i} light />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Pôster completo: o pôster com as informações ao lado (como em Filmes). */
export function PosterFullView({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <div className="poster-grid" {...d?.gridProps}>
      {items.map((i) => (
        <article key={i.key} {...rowOf(d, i, 'poster-card relative')} style={style(i)} aria-label={i.title}>
          <Grip d={d} i={i} />
          <button type="button" className="g-poster" onClick={i.onOpen} aria-label={`Abrir ${i.title}`}>
            <Photo src={i.image} alt="" fallback={<span className="g-poster-name" aria-hidden="true">{i.title}</span>} />
          </button>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="flex items-start gap-2">
              <Check i={i} />
              <button type="button" className="goal-card-title" onClick={i.onOpen}>
                {i.title}
              </button>
              <Pen i={i} />
            </span>
            <span className="text-xs text-muted">{i.facts.map((f) => f.value).join(' · ') || i.when}</span>
            {i.props && <PropFacts scope={i.props.scope} id={i.props.id} />}
            {i.edit ? (
              <span className="edit-chips self-start">{i.edit}</span>
            ) : (
              i.status && (
                <span className="cover-card-status self-start" style={i.status.color ? ({ '--c': i.status.color } as React.CSSProperties) : undefined}>
                  {i.status.label}
                </span>
              )
            )}
          </div>
        </article>
      ))}
    </div>
  )
}

/** Capas: só as capas, juntinhas, como numa livraria. */
export function CoversView({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <ul className="g-covers" {...d?.gridProps}>
      {items.map((i) => (
        <li key={i.key} style={style(i)} {...rowOf(d, i)}>
          <Grip d={d} i={i} />
          <button type="button" className="g-poster" onClick={i.onOpen} aria-label={`Abrir ${i.title}`} title={i.title}>
            <Photo src={i.image} alt="" fallback={<span className="g-poster-name" aria-hidden="true">{i.title}</span>} />
          </button>
          <Pen i={i} over />
        </li>
      ))}
    </ul>
  )
}

/** Feed: um cartão por coisa, com a capa (ou a cor) ao lado, o nome, o quando e a anotação. */
export function FeedView({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <ul className="g-feed" {...d?.listProps}>
      {items.map((i) => (
        <li key={i.key} {...rowOf(d, i, cn('g-feed-item', i.done && 'is-done'))} style={style(i)}>
          <span className="g-feed-thumb" aria-hidden="true">
            <Photo src={i.image} alt="" fallback={<span>{i.title.slice(0, 1)}</span>} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex items-start gap-2">
              <Grip d={d} i={i} inline />
              <Check i={i} />
              <button type="button" className="g-feed-title" onClick={i.onOpen}>
                {i.title}
              </button>
              {i.when && <small className="ml-auto whitespace-nowrap">{i.when}</small>}
              {i.onEdit && <EditPencil title={i.title} onClick={i.onEdit} className={i.when ? '' : 'ml-auto'} />}
            </span>
            <span className="g-feed-sub">{[groupOf(i).label, i.status?.label, ...i.facts.slice(0, 2).map((f) => f.value)].filter(Boolean).join(' · ')}</span>
            {i.props && <PropFacts scope={i.props.scope} id={i.props.id} />}
            {i.note && <span className="g-feed-note">{i.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Lista “Coloridas” padrão: a mesma linha (ColorRow) de todas as páginas. */
export function ColorListView({ items, empty, label = 'Lista' }: { items: GItem[]; empty: string; label?: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  const covers = items.some((i) => i.image)
  return (
    <ColorList label={label} reorder={!!d}>
      {items.map((i) => (
        <ColorRow
          key={i.key}
          reorderId={d ? i.key : undefined}
          className={d?.rowProps(i.key).className || undefined}
          handle={d ? <DragHandle {...d.handleProps(i.key, i.title)} className="drag-handle-auto c-row-grip" /> : undefined}
          color={i.color}
          title={i.title}
          onOpen={i.onOpen}
          done={i.done}
          onToggle={i.onToggle}
          cover={covers && !i.onToggle ? (i.image ?? null) : undefined}
          chips={[groupOf(i).label, i.edit ?? i.status?.label, i.edit ? null : i.when, ...i.facts.filter((f) => f.value !== i.when && !(i.edit && f.label === 'Quando')).slice(0, 2).map((f) => f.value)]}
          onEdit={i.onEdit}
        />
      ))}
    </ColorList>
  )
}

/** Rosca: quanto de cada pilar (ou grupo), com o total no meio e a lista com a porcentagem. */
export function DonutView({ items, empty, unit = 'coisas' }: { items: GItem[]; empty: string; unit?: string }) {
  if (!items.length) return <Empty text={empty} />
  const map = new Map<string, { label: string; color: string; n: number }>()
  for (const i of items) {
    const g = groupOf(i)
    map.set(g.key, { label: g.label, color: g.color, n: (map.get(g.key)?.n ?? 0) + 1 })
  }
  const order = (k: string) => {
    const p = (PILLAR_KEYS as readonly string[]).indexOf(k)
    return p < 0 ? 99 : p
  }
  const rows = [...map.entries()].sort((a, b) => b[1].n - a[1].n || order(a[0]) - order(b[0]))
  const total = items.length
  const r = 46
  const C = 2 * Math.PI * r
  const gap = rows.length > 1 ? 4 : 0
  let acc = 0
  return (
    <div className="g-donut">
      <svg viewBox="0 0 140 140" width="160" height="160" role="img" aria-label={`${total} ${unit}: ${rows.map(([, v]) => `${v.label} ${Math.round((v.n / total) * 100)}%`).join(', ')}`}>
        {rows.map(([k, v]) => {
          const len = (v.n / total) * C
          const el = (
            <circle key={k} cx="70" cy="70" r={r} fill="none" stroke={v.color} strokeWidth="20" strokeDasharray={`${Math.max(0, len - gap)} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />
          )
          acc += len
          return el
        })}
        <text x="70" y="72" textAnchor="middle" className="g-donut-total">
          {total}
        </text>
        <text x="70" y="90" textAnchor="middle" className="g-donut-unit">
          {unit}
        </text>
      </svg>
      <ul className="g-donut-list">
        {rows.map(([k, v]) => (
          <li key={k} style={{ '--c': v.color } as React.CSSProperties}>
            <span className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1.5">
                <i className="g-dot" aria-hidden="true" />
                {v.label}
              </span>
              <b>
                {Math.round((v.n / total) * 100)}% <span className="font-normal text-muted">({v.n})</span>
              </b>
            </span>
            <span className="g-donut-bar" aria-hidden="true">
              <i style={{ width: `${(v.n / rows[0]![1].n) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Formulário: cabeçalho colorido, campos macios e o pilar escolhido nas cores. */
export function FormView({ title, onCreate, withDate = true }: { title: string; onCreate: (v: { title: string; date: string | null; pillar: PillarKey | null }) => void; withDate?: boolean }) {
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [pillar, setPillar] = useState<PillarKey | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  return (
    <form
      className="g-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        onCreate({ title: name.trim(), date: date || null, pillar })
        setSent(name.trim())
        setName('')
        setDate('')
      }}
    >
      <div className="g-form-head">
        <b>{title}</b>
        <span>Preencha e aparece na página</span>
      </div>
      <div className="g-form-body">
        <label className="g-form-field">
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={300} required />
        </label>
        {withDate && (
          <label className="g-form-field">
            Data (se tiver)
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <div className="g-form-field" role="group" aria-label="Pilar">
          Pilar
          <span className="flex flex-wrap gap-1.5">
            {PILLAR_KEYS.map((k) => (
              <button key={k} type="button" className="g-form-pillar" aria-pressed={pillar === k} style={{ '--c': pillarVar(k) } as React.CSSProperties} onClick={() => setPillar(pillar === k ? null : k)}>
                {PILLARS[k].name}
              </button>
            ))}
          </span>
        </div>
        <span className="flex items-center gap-2">
          {sent && (
            <span className="text-xs text-muted" role="status">
              “{sent}” criado.
            </span>
          )}
          <button type="submit" className="btn btn-primary ml-auto">
            Criar
          </button>
        </span>
      </div>
    </form>
  )
}

/** Colunas por grupo (status ou pilar), clarinhas na cor, para páginas que não são de tarefas. */
export function GroupLanes({ items, by, empty }: { items: GItem[]; by: 'status' | 'pillar'; empty: string }) {
  if (!items.length) return <Empty text={empty} />
  const lanes = new Map<string, { label: string; color: string; items: GItem[] }>()
  for (const i of items) {
    const g = by === 'pillar' ? groupOf(i) : { key: i.status?.label ?? '—', label: i.status?.label ?? 'Sem status', color: i.status?.color ?? 'var(--v-brand)' }
    const lane = lanes.get(g.key) ?? { label: g.label, color: g.color, items: [] }
    lane.items.push(i)
    lanes.set(g.key, lane)
  }
  return (
    <div className="kanban">
      {[...lanes.entries()].map(([k, l]) => (
        <section key={k} className="k-col is-tinted" style={{ '--lane': l.color } as React.CSSProperties} aria-label={l.label}>
          <header className="flex items-center justify-between gap-2">
            <b className="text-sm">{l.label}</b>
            <span className="text-xs font-bold tabular-nums text-muted">{l.items.length}</span>
          </header>
          {l.items.map((i) => (
            <article key={i.key} className={cn('k-card', i.done && 'is-done')} style={style(i)}>
              <div className="flex items-start gap-2">
                <Check i={i} />
                <button type="button" className="pend-title flex-1" onClick={i.onOpen}>
                  {i.title}
                </button>
                <Pen i={i} />
              </div>
              {i.facts.length > 0 && <span className="text-xs text-muted">{i.facts.map((f) => f.value).join(' · ')}</span>}
              {i.edit && <span className="edit-chips">{i.edit}</span>}
              {i.props && <PropFacts scope={i.props.scope} id={i.props.id} />}
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}

/** Cards encorpados a partir de qualquer coisa. */
export function RichCards({ items, empty }: { items: GItem[]; empty: string }) {
  const d = useOrderDrag(keysOf(items))
  if (!items.length) return <Empty text={empty} />
  return (
    <BlockGrid label="Cartões" {...d?.gridProps}>
      {items.map((i) => (
        <BlockCard
          key={i.key}
          color={i.color}
          kicker={[groupOf(i).label, !i.edit && i.status ? i.status.label : null].filter(Boolean).join(' · ')}
          title={i.title}
          image={i.image}
          onOpen={i.onOpen}
          done={i.done}
          itemProps={rowOf(d, i)}
          lead={<Grip d={d} i={i} inline />}
          actions={
            (i.onEdit || i.onToggle) && (
              <>
                {i.onEdit && <EditPencil title={i.title} onClick={i.onEdit} />}
                <Check i={i} />
              </>
            )
          }
          capsules={i.facts.slice(0, 2).map((f) => ({ text: f.value }))}
          meta={[i.when, ...i.facts.slice(2, 4).map((f) => `${f.label}: ${f.value}`)].filter(Boolean).join(' · ') || null}
        >
          {i.edit && <span className="edit-chips">{i.edit}</span>}
        </BlockCard>
      ))}
    </BlockGrid>
  )
}

/** Blocos a partir de qualquer coisa. */
export function GBlocks({ items, empty }: { items: GItem[]; empty: string }) {
  return (
    <ItemBlocks
      label="Em blocos"
      empty={empty}
      items={items.map((i) => ({ key: i.key, title: i.title, pillar: i.pillar ?? null, color: i.color, sub: i.when ?? i.facts[0]?.value ?? null, done: !!i.done, checkable: !!i.onToggle, onToggle: i.onToggle, onOpen: i.onOpen, onEdit: i.onEdit }))}
    />
  )
}
