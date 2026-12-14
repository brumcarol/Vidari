import type { CSSProperties, ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import type { BeautyArea, BeautyProduct, BeautyTask, RoutineBlock } from '@/domain/entities'
import { BEAUTY_PRODUCT_STATUS_LABELS } from '@/domain/entities'
import { areaLabel, durationLabel, isNearEnd, routineItemsOn, type ProductStats, type RoutineDayItem } from '@/domain/beauty'
import { houseItemsOn, houseLate, lateLabel, type LinkedDayItem } from '@/domain/house'
import { dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { FreqTag } from '../house/HouseItem'
import { PeekPencil } from '../calendar/ItemPencil'
import type { Beauty } from './useBeauty'

export const BEAUTY_COLOR = 'var(--v-pillar-beleza)'
export const BEAUTY_STYLE = { '--p': BEAUTY_COLOR } as CSSProperties

export const areaOf = (beauty: Pick<Beauty, 'areas'>, id: string | null | undefined): BeautyArea | null => (id ? (beauty.areas.find((a) => a.id === id) ?? null) : null)
export const areaColorOf = (beauty: Pick<Beauty, 'areas'>, id: string | null | undefined) => areaOf(beauty, id)?.color ?? BEAUTY_COLOR

/** O que a Beleza pede num dia: tarefas (que repetem) e rotinas, com o check; e as atrasadas. */
export function beautyDay(beauty: Beauty, iso: string, flexible = true) {
  const tasks: LinkedDayItem<BeautyTask>[] = houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, iso, flexible, 'beautyTaskId')
  const routines: RoutineDayItem[] = routineItemsOn(beauty.routines, beauty.logs, iso, flexible)
  const late = houseLate(beauty.tasks, beauty.blocks, beauty.logs, iso, 'beautyTaskId').filter((l) => !tasks.some((i) => i.block.id === l.block.id))
  return { tasks, routines, late, total: tasks.length + routines.length, done: tasks.filter((i) => i.done).length + routines.filter((i) => i.done).length }
}

/** Uma tarefa ou rotina de beleza com check. O nome abre a paginazinha. */
export function BeautyCheck({ title, done, late, meta, color, onToggle, onOpen, freq, times, pencil }: { title: string; done: boolean; late?: boolean; meta?: ReactNode; color?: string | null; onToggle: (v: boolean) => void; onOpen: () => void; freq?: BeautyTask['frequency']; times?: { done: number; per: number }; pencil?: { tipo: 'beleza' | 'atividade'; id: string } }) {
  return (
    <div className={cn('week-item house-item beauty-item', done && 'is-done', late && 'is-late')} style={{ '--p': color ?? BEAUTY_COLOR } as CSSProperties}>
      <Checkbox checked={done} onChange={onToggle} label={`Concluir: ${title}`} />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <button type="button" className="week-item-title text-left" onClick={onOpen}>
          {title}
        </button>
        {freq && <FreqTag frequency={freq} />}
        {times && times.per > 1 && (
          <span className={cn('house-times', times.done >= times.per && 'is-full')} aria-label={`${times.done} de ${times.per} vezes hoje`}>
            {Array.from({ length: times.per }, (_, i) => (
              <i key={i} className={i < times.done ? 'is-on' : undefined} aria-hidden />
            ))}
            <b>
              {times.done}/{times.per}
            </b>
          </span>
        )}
        {meta && <span className="house-item-meta">{meta}</span>}
      </div>
      {pencil && <PeekPencil tipo={pencil.tipo} id={pencil.id} title={title} />}
    </div>
  )
}

/** A lista de hoje (ou de um dia): tarefas, rotinas e atrasadas, com check direto. */
export function BeautyDayList({ beauty, iso, areaId, openTask, openRoutine, empty }: { beauty: Beauty; iso: string; areaId?: string | null; openTask: (t: BeautyTask) => void; openRoutine: (b: RoutineBlock) => void; empty?: ReactNode }) {
  const day = beautyDay(beauty, iso)
  const inArea = (t: BeautyTask) => areaId === undefined || (t.areaId ?? null) === areaId
  const tasks = day.tasks.filter((i) => inArea(i.task))
  const late = day.late.filter((l) => inArea(l.task))
  const routines = areaId === undefined ? day.routines : []
  if (!tasks.length && !late.length && !routines.length) return <>{empty ?? <p className="m-0 text-sm text-muted">Nada de beleza para este dia.</p>}</>
  return (
    <div className="flex flex-col gap-1.5">
      {routines.map((r) => {
        const n = r.block.steps?.length ?? 0
        return (
          <BeautyCheck
            key={r.block.id}
            title={r.block.title}
            done={r.done}
            times={{ done: r.times, per: r.perDay }}
            onToggle={(v) => beauty.toggle(r.block.id, iso, r.logId, v)}
            onOpen={() => openRoutine(r.block)}
            meta={[r.block.startTime, n ? `${n} ${n === 1 ? 'etapa' : 'etapas'}${r.stepsDone.length && !r.done ? ` · ${r.stepsDone.length} feitas` : ''}` : null, 'rotina'].filter(Boolean).join(' · ')}
            pencil={{ tipo: 'atividade', id: r.block.id }}
          />
        )
      })}
      {tasks.map((i) => (
        <BeautyCheck
          key={i.block.id}
          title={i.task.title}
          done={i.done}
          freq={i.task.frequency}
          color={areaOf(beauty, i.task.areaId)?.color}
          times={{ done: i.times, per: i.perDay }}
          onToggle={(v) => beauty.toggle(i.block.id, iso, i.logId, v)}
          onOpen={() => openTask(i.task)}
          meta={[i.task.timeOfDay, i.task.minutes ? `${i.task.minutes} min` : null, areaId === undefined && i.task.areaId ? areaLabel(areaOf(beauty, i.task.areaId)) : null].filter(Boolean).join(' · ')}
          pencil={{ tipo: 'beleza', id: i.task.id }}
        />
      ))}
      {late.map((l) => (
        <BeautyCheck key={l.block.id} title={l.task.title} done={false} late freq={l.task.frequency} onToggle={(v) => beauty.toggle(l.block.id, iso, null, v)} onOpen={() => openTask(l.task)} meta={`atrasada · ${lateLabel(l)}`} pencil={{ tipo: 'beleza', id: l.task.id }} />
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
