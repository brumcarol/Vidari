import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useSearch } from '@tanstack/react-router'
import type { PlanSeed } from './Calendar'
import type { WardrobeSearch } from './search'
import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { PartsRuler } from '../visual/parts'
import { LoadState } from './parts'
import { PARTS } from './meta'
import { useWardrobe, useWardrobeNav } from './useWardrobe'
import { WardrobeUICtx, type WardrobeUI } from './ui'
import { WardrobeHome } from './Home'
import { usePeek } from '../item/peek'

const Collection = lazy(() => import('./Collection').then((m) => ({ default: m.CollectionPart })))
const Looks = lazy(() => import('./Looks').then((m) => ({ default: m.LooksPart })))
const Calendar = lazy(() => import('./Calendar').then((m) => ({ default: m.CalendarPart })))
const Favorites = lazy(() => import('./Favorites').then((m) => ({ default: m.FavoritesPart })))
const Stats = lazy(() => import('./Stats').then((m) => ({ default: m.StatsPart })))
const Organize = lazy(() => import('./Organize').then((m) => ({ default: m.OrganizePart })))
const ItemSheet = lazy(() => import('./ItemSheet').then((m) => ({ default: m.ItemSheet })))
const AddDialog = lazy(() => import('./AddDialog').then((m) => ({ default: m.AddDialog })))
const BatchDialog = lazy(() => import('./BatchDialog').then((m) => ({ default: m.BatchDialog })))
const LookEditor = lazy(() => import('./LookEditor').then((m) => ({ default: m.LookEditor })))
const WearDialog = lazy(() => import('./Calendar').then((m) => ({ default: m.WearDialog })))
const PlanDialog = lazy(() => import('./Calendar').then((m) => ({ default: m.PlanDialog })))

type LookOpen = { id: string | 'novo'; seed?: { itemIds: string[]; occasion?: string | null; climate?: string | null } }
type WearSeed = { itemIds?: string[]; lookId?: string | null; date?: string }

export function WardrobePage() {
  const page = pageByKey('guarda-roupa')!
  const nav = useWardrobeNav()
  const w = useWardrobe()
  const search = useSearch({ strict: false }) as WardrobeSearch
  const [add, setAdd] = useState<'rapido' | 'guiado' | null>(null)
  const [batch, setBatch] = useState(false)
  const [wear, setWear] = useState<WearSeed | null>(() => (search.usei ? { date: search.usei } : null))
  // vindo do Explorar ("Escolher o look"): abre o Planejar look com o dia, para quê e o lugar
  const [plan, setPlan] = useState<PlanSeed | null>(() => (search.planejar != null ? { date: search.dia, purpose: search.planejar, placeId: search.lugar } : null))
  useEffect(() => {
    if (search.planejar != null || search.lugar != null || search.usei != null) nav.setSub({ planejar: undefined, lugar: undefined, usei: undefined })
    // só ao abrir a página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [look, setLook] = useState<LookOpen | null>(() => (search.look ? { id: search.look } : null))
  useEffect(() => {
    if (!search.look) return
    setLook({ id: search.look })
    nav.setSub({ look: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.look])
  const peek = usePeek((s) => s.open)
  const ui = useMemo<WardrobeUI>(
    () => ({
      openAdd: setAdd,
      openBatch: () => setBatch(true),
      openWear: (seed) => setWear(seed ?? {}),
      // 22/12: tocar abre para ver (paginazinha, lateral ou página grande); editar é um botão
      openItem: (id) => peek({ tipo: 'peca', id }),
      editItem: (id) => nav.setSub({ id }),
      openLook: (id, seed) => (id === 'novo' ? setLook({ id, seed }) : peek({ tipo: 'look', id })),
      editLook: (id) => setLook({ id }),
      openPlan: (seed) => setPlan(seed ?? {}),
    }),
    // nav.setSub só usa o navigate (estável)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const openItem = nav.id ? w.itemById.get(nav.id) : undefined
  return (
    <WardrobeUICtx.Provider value={ui}>
      <PageHeader page={page} />
      <div className="vi-wrap gr-wrap">
        <PartsRuler label="Partes do Guarda-roupa" parts={PARTS} value={nav.part === 'acervo' ? 'inicio' : nav.part} onChange={(k) => nav.go(k)} />
        <LoadState loading={w.loading} error={w.error} onRetry={w.refetch}>
          <Suspense fallback={<p className="vi-loading">Carregando…</p>}>
            {(nav.part === 'inicio' || nav.part === 'acervo') && <Collection key={nav.part} w={w} racks={nav.part === 'inicio'} />}
            {nav.part === 'inicio' && w.items.length > 0 && <WardrobeHome w={w} />}
            {nav.part === 'looks' && <Looks w={w} />}
            {nav.part === 'calendario' && <Calendar w={w} />}
            {nav.part === 'favoritos' && <Favorites w={w} />}
            {nav.part === 'estatisticas' && <Stats w={w} />}
            {nav.part === 'organizar' && <Organize w={w} />}
          </Suspense>
          <Suspense fallback={null}>
            {openItem && <ItemSheet key={openItem.id} w={w} item={openItem} onClose={() => nav.setSub({ id: undefined })} />}
            {add && <AddDialog w={w} mode={add} onMode={setAdd} onClose={() => setAdd(null)} />}
            {batch && <BatchDialog w={w} onClose={() => setBatch(false)} />}
            {look && <LookEditor key={look.id} w={w} id={look.id} seed={look.seed} onClose={() => setLook(null)} onOpen={(id) => setLook({ id })} />}
            {wear && <WearDialog w={w} seed={wear} onClose={() => setWear(null)} />}
            {plan && <PlanDialog w={w} seed={plan} onClose={() => setPlan(null)} />}
          </Suspense>
        </LoadState>
      </div>
    </WardrobeUICtx.Provider>
  )
}
