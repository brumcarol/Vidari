import type { CSSProperties, ReactNode } from 'react'
import type { BeautyArea, BeautyProduct, BeautyTask } from '@/domain/entities'
import { BEAUTY_PRODUCT_STATUS_LABELS } from '@/domain/entities'
import { areaLabel, durationLabel, isNearEnd, taskProductIds, type ProductStats } from '@/domain/beauty'
import { houseItemsOn, houseLate, lateLabel, type LinkedDayItem } from '@/domain/house'
import { dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import { LateToggle, useLateShown } from '../common/LateToggle'
import { Photo } from '../explore/PhotoField'
import { HouseCheckItem } from '../house/HouseItem'
import { PeekPencil } from '../calendar/ItemPencil'
import type { Beauty } from './useBeauty'

export const BEAUTY_COLOR = 'var(--v-pillar-beleza)'
export const BEAUTY_STYLE = { '--p': BEAUTY_COLOR } as CSSProperties

export const areaOf = (beauty: Pick<Beauty, 'areas'>, id: string | null | undefined): BeautyArea | null => (id ? (beauty.areas.find((a) => a.id === id) ?? null) : null)
export const areaColorOf = (beauty: Pick<Beauty, 'areas'>, id: string | null | undefined) => areaOf(beauty, id)?.color ?? BEAUTY_COLOR

/** O que a Beleza pede num dia: os cuidados na rotina, com o check; e os atrasados. */
export function beautyDay(beauty: Beauty, iso: string, flexible = false) {
  const tasks: LinkedDayItem<BeautyTask>[] = houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, iso, flexible, 'beautyTaskId')
  const late = houseLate(beauty.tasks, beauty.blocks, beauty.logs, iso, 'beautyTaskId').filter((l) => !tasks.some((i) => i.block.id === l.block.id))
  return { tasks, late, total: tasks.length, done: tasks.filter((i) => i.done).length }
}

/** Em uso e acabando logo, do que acaba antes para o que acaba depois. */
export const nearEnd = (beauty: Beauty) =>
  beauty.products
    .filter((p) => isNearEnd(p, beauty.stats.get(p.id)!))
    .sort((a, b) => (beauty.stats.get(a.id)!.daysLeft ?? 999) - (beauty.stats.get(b.id)!.daysLeft ?? 999))

/** Para comprar: os que estão perto de acabar e os "Quero comprar" (a lista que o Mercado vai ler quando existir). */
export const toBuy = (beauty: Beauty) => [...nearEnd(beauty), ...beauty.products.filter((p) => p.status === 'quero')]

/** Os nomes dos produtos de um cuidado. */
export const productNames = (beauty: Pick<Beauty, 'products'>, t: BeautyTask) =>
  taskProductIds(t)
    .map((id) => beauty.products.find((p) => p.id === id)?.name)
    .filter((n): n is string => !!n)

/** A lista de hoje (ou de um dia): cuidados e atrasados, com check direto. */
export function BeautyDayList({ beauty, iso, areaId, openTask, empty }: { beauty: Beauty; iso: string; areaId?: string | null; openTask: (t: BeautyTask) => void; empty?: ReactNode }) {
  const day = beautyDay(beauty, iso)
  const [showLate, setShowLate] = useLateShown('beleza')
  const inArea = (t: BeautyTask) => areaId === undefined || (t.roomId ?? null) === areaId
  const tasks = day.tasks.filter((i) => inArea(i.task))
  const late = day.late.filter((l) => inArea(l.task))
  if (!tasks.length && !late.length) return <>{empty ?? <p className="m-0 text-sm text-muted">Nada de beleza para este dia.</p>}</>
  return (
    <div className="flex flex-col gap-1.5">
      {late.length > 0 && (
        <span className="self-end">
          <LateToggle count={late.length} shown={showLate} onChange={setShowLate} word="atrasados" />
        </span>
      )}
      {tasks.map((i) => (
        <HouseCheckItem
          key={i.block.id}
          kind="beleza"
          task={i.task}
          done={i.done}
          color={areaOf(beauty, i.task.roomId)?.color ?? BEAUTY_COLOR}
          times={{ done: i.times, per: i.perDay }}
          onToggle={(v) => beauty.toggle(i.block.id, iso, i.logId, v)}
          onOpen={() => openTask(i.task)}
          meta={[i.task.timeOfDay, i.task.minutes ? `${i.task.minutes} min` : null, areaId === undefined && i.task.roomId ? areaLabel(areaOf(beauty, i.task.roomId)) : null, productNames(beauty, i.task).join(', ') || null].filter(Boolean).join(' · ')}
        />
      ))}
      {(showLate ? late : []).map((l) => (
        <HouseCheckItem key={l.block.id} kind="beleza" task={l.task} done={false} late color={areaOf(beauty, l.task.roomId)?.color ?? BEAUTY_COLOR} onToggle={(v) => beauty.toggle(l.block.id, iso, null, v)} onOpen={() => openTask(l.task)} meta={`atrasado · ${lateLabel(l)}`} />
      ))}
    </div>
  )
}

/** "~ 6 dias", "em uso", "sem previsão ainda"… */
export function productTail(p: BeautyProduct, s: ProductStats | undefined): string {
  if (p.status !== 'em_uso') return BEAUTY_PRODUCT_STATUS_LABELS[p.status].toLowerCase()
  if (!s?.current) return 'em uso'
  if (s.daysLeft !== null) return s.daysLeft <= 0 ? 'deve ter acabado' : `~ ${durationLabel(s.daysLeft)}`
  return s.perPack === null ? 'sem previsão ainda' : 'em uso'
}

/** O cartão pequeno de um produto (foto, nome, marca e situação). */
export function ProductCard({ product, stats, onOpen, area }: { product: BeautyProduct; stats: ProductStats | undefined; onOpen: () => void; area?: BeautyArea | null }) {
  const near = !!stats && isNearEnd(product, stats)
  return (
    <div className={cn('beauty-prod', near && 'is-near', `is-${product.status}`)} style={{ '--c': area?.color ?? BEAUTY_COLOR } as CSSProperties}>
      <button type="button" className="beauty-prod-main" onClick={onOpen}>
        <span className="beauty-prod-photo" aria-hidden>
          <Photo src={product.photo} alt="" fallback={<span>{area?.icon ?? '🧴'}</span>} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="truncate">{product.name}</b>
          <small className="truncate text-muted">{[product.brand, product.category].filter(Boolean).join(' · ') || areaLabel(area)}</small>
        </span>
        <span className={cn('beauty-prod-tail', near && 'is-near')}>{productTail(product, stats)}</span>
      </button>
      <PeekPencil tipo="produto" id={product.id} title={product.name} />
    </div>
  )
}

/** Uma linha de "perto de acabar" (B2 e visão geral). */
export function NearEndRow({ product, stats, onOpen, action }: { product: BeautyProduct; stats: ProductStats; onOpen: () => void; action?: ReactNode }) {
  return (
    <div className="beauty-near">
      <button type="button" className="beauty-near-main" onClick={onOpen}>
        <b className="truncate">{product.name}</b>
        <small>{stats.daysLeft !== null ? (stats.daysLeft <= 0 ? 'deve ter acabado' : `~ ${durationLabel(stats.daysLeft)}${stats.endsOn ? ` · ${dateShort(stats.endsOn)}` : ''}`) : `faltam ~${stats.remaining} usos`}</small>
      </button>
      {action}
    </div>
  )
}
