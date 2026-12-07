import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import { WISH_STATUS_LABELS, WISH_STATUSES, type WishStatus } from '@/domain/entities'
import { wishGroups } from '@/domain/wishlist'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { priceLabel, WishDialog } from '../house/WishDialog'
import { WishItemDialog } from './WishItemDialog'
import { matchesItem } from '@/lib/search'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES, wishItem } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { todayISO } from '@/lib/format'

const EMPTY: never[] = []
type Area = 'tudo' | 'casa' | 'hobby' | 'outro'
const IDS = ['board'] as const
type WView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { board: 'um bloco para a Casa, cada hobby e Outros' }, { board: 'Por área' })
const DEFAULTS: WView[] = ['board', 'sheet', 'covercards']
const AREAS: { key: Area; label: string }[] = [
  { key: 'tudo', label: 'Tudo' },
  { key: 'casa', label: 'Casa' },
  { key: 'hobby', label: 'Hobbies' },
  { key: 'outro', label: 'Outros' },
]

/** Wishlist: tudo o que você quer comprar, da Casa, dos Hobbies e o resto. Tocar num item abre a mini página dele. */
export function WishlistPage() {
  const page = pageByKey('wishlist')!
  const q = useCollection('wishlist_items')
  const items = q.data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const update = useUpdate('wishlist_items')
  const [status, setStatus] = useState<WishStatus | 'tudo'>('quero')
  const [area, setArea] = useState<Area>('tudo')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const insert = useInsert('wishlist_items')
  const views = usePageViews('wishlist', 'wishlist_items', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<WView | null>(null)
  const view: WView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'board')

  const shown = items.filter((w) => (status === 'tudo' || w.status === status) && matchesItem(w, search))
  const groups = wishGroups(shown, hobbies).filter((g) => area === 'tudo' || g.kind === area)
  const n = (s: WishStatus) => items.filter((w) => w.status === s).length
  const toBuy = items.filter((w) => w.status !== 'comprado').reduce((s, w) => s + (w.price ?? 0), 0)

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <StatStrip
          label="Contadores"
          buttons
          items={[
            ...WISH_STATUSES.map((s) => ({ key: s, label: WISH_STATUS_LABELS[s], value: n(s), pct: items.length ? (n(s) / items.length) * 100 : 0, pressed: status === s, onClick: () => setStatus(s) })),
            { key: 'tudo', label: 'Todos', value: items.length, pct: 100, pressed: status === 'tudo', onClick: () => setStatus('tudo') },
          ]}
        />

        <div className="page-toolbar">
          <ViewTabs label="Visualização da Wishlist" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Wishlist" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo desejo
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Área">
            {AREAS.map((a) => (
              <button key={a.key} type="button" className="chip" aria-pressed={area === a.key} onClick={() => setArea(a.key)}>
                {a.label}
              </button>
            ))}
          </div>
          {toBuy > 0 && <span className="text-xs font-semibold text-muted">{priceLabel(toBuy)} a comprar</span>}
          <label className="inspo-search ml-auto">
            <Search className="h-4 w-4 text-muted" aria-hidden />
            <input type="search" aria-label="Buscar na Wishlist" placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        {view !== 'board' ? (
          <ForeignView
            key={view}
            id={view}
            data={NO_DATES}
            today={todayISO()}
            options={views.optionsOf(view)}
            setOptions={(p) => views.setOptions(view, p)}
            items={groups.flatMap((g) => g.items).map((w) => wishItem(w, hobbies, () => setOpenId(w.id), (done) => update.mutate({ id: w.id, patch: { status: done ? 'comprado' : 'quero' } })))}
            newItem={{ title: 'Novo desejo', withDate: false, create: (v) => insert.mutate({ title: v.title, status: 'quero', area: area === 'casa' ? 'casa' : null, position: 0 }) }}
          />
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : groups.length === 0 ? (
          <div className="card">
            <EmptyState title={items.length ? 'Nada aqui com este filtro' : 'Nenhum desejo ainda'}>
              <p className="m-0">Anote o que você quer comprar: para a casa, para um hobby ou qualquer outra coisa. Os da Casa e dos Hobbies aparecem também nas páginas deles.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Adicionar desejo
              </Button>
            </EmptyState>
          </div>
        ) : (
          <div className="wish-grid">
            {groups.map((g) => (
              <section key={g.key} className="card flex flex-col gap-2" aria-label={g.kind === 'hobby' ? `Hobby: ${g.label}` : g.label}>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="lab">{g.kind === 'hobby' ? `Hobby · ${g.label}` : g.label}</span>
                  <span className="text-xs text-muted">
                    {g.items.length} {g.items.length === 1 ? 'item' : 'itens'}
                    {g.toBuy > 0 ? ` · ${priceLabel(g.toBuy)}` : ''}
                  </span>
                </div>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {g.items.map((w) => (
                    <li key={w.id} className="ep">
                      <input type="checkbox" className="ep-check" checked={w.status === 'comprado'} aria-label={`Comprei ${w.title}`} onChange={(e) => update.mutate({ id: w.id, patch: { status: e.target.checked ? 'comprado' : 'quero' } })} />
                      <button type="button" className={w.status === 'comprado' ? 'wish-row-title is-done' : 'wish-row-title'} onClick={() => setOpenId(w.id)}>
                        {w.title}
                      </button>
                      {w.status === 'pesquisando' && <span className="tag">pesquisando</span>}
                      {w.price != null && <span className="text-xs font-semibold text-muted">{priceLabel(w.price)}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
      <WishItemDialog itemId={openId} onClose={() => setOpenId(null)} />
      <WishDialog item={null} creating={creating} area={area === 'casa' ? 'casa' : null} onOpenChange={(o) => !o && setCreating(false)} />
    </>
  )
}
