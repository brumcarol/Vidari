import { useState } from 'react'
import { Button, Checkbox } from '@/design-system/components'
import { useToggleRoutine } from '@/domain/day'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useOpenItem } from '@/features/item/useOpenItem'
import { useBeauty } from '@/features/beauty/useBeauty'
import { beautyDay, NearEndRow } from '@/features/beauty/parts'
import { PackDialog } from '@/features/beauty/dialogs'
import { isNearEnd } from '@/domain/beauty'
import { XCard, XEmpty } from './shared'

/**
 * Blocos da Beleza na página inicial (B1 e B2, escolhidos em 14/12).
 * B1: o que a Beleza pede hoje, com check direto (e as etapas das rotinas para marcar uma a uma).
 * B2: os produtos perto de acabar; "Comprei" abre a embalagem nova.
 */

/** B1 · Cuidados de hoje. */
export function CuidadosHoje() {
  const beauty = useBeauty()
  const toggle = useToggleRoutine()
  const openItem = useOpenItem()
  const today = todayISO()
  const day = beautyDay(beauty, today)
  const empty = !day.tasks.length && !day.routines.length && !day.late.length
  return (
    <XCard page="beleza" title="Cuidados de hoje" to="/pilares/beleza/tarefas">
      {empty ? (
        <XEmpty>Nada de beleza para hoje.</XEmpty>
      ) : (
        <div className="flex flex-col gap-1.5">
          {day.routines.map((r) => {
            const steps = r.block.steps ?? []
            const plain = steps.length > 0 && !steps.some((s) => s.miniId)
            const done = new Set(r.done ? steps.map((s) => s.id) : r.stepsDone)
            return (
              <div key={r.block.id} className={cn('xb-beauty', r.done && 'is-done')}>
                <div className="flex items-center gap-2">
                  <Checkbox checked={r.done} onChange={(v) => beauty.toggle(r.block.id, today, r.logId, v)} label={`Concluir: ${r.block.title}`} />
                  <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('atividade', r.block.id, today)}>
                    {r.block.title}
                  </button>
                  {r.block.startTime && <small className="text-muted">{r.block.startTime}</small>}
                </div>
                {plain && !r.done && (
                  <div className="xb-steps" role="group" aria-label={`Etapas de ${r.block.title}`}>
                    {steps.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className="chip chip-sm"
                        aria-pressed={done.has(s.id)}
                        onClick={() => {
                          const next = done.has(s.id) ? [...done].filter((k) => k !== s.id) : [...done, s.id]
                          toggle(r.block.id, today, r.logId, next.length === steps.length, next)
                        }}
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          {day.tasks.map((i) => (
            <div key={i.block.id} className={cn('xb-beauty flex items-center gap-2', i.done && 'is-done')}>
              <Checkbox checked={i.done} onChange={(v) => beauty.toggle(i.block.id, today, i.logId, v)} label={`Concluir: ${i.task.title}`} />
              <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('beleza', i.task.id)}>
                {i.task.title}
              </button>
              {i.task.timeOfDay && <small className="text-muted">{i.task.timeOfDay}</small>}
            </div>
          ))}
          {day.late.map((l) => (
            <div key={l.block.id} className="xb-beauty is-late flex items-center gap-2">
              <Checkbox checked={false} onChange={(v) => beauty.toggle(l.block.id, today, null, v)} label={`Concluir: ${l.task.title}`} />
              <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('beleza', l.task.id)}>
                {l.task.title}
              </button>
              <small>atrasada</small>
            </div>
          ))}
        </div>
      )}
    </XCard>
  )
}

/** B2 · Perto de acabar. */
export function PertoDeAcabar() {
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const [buying, setBuying] = useState<string | null>(null)
  const near = beauty.products.filter((p) => isNearEnd(p, beauty.stats.get(p.id)!)).sort((a, b) => (beauty.stats.get(a.id)!.daysLeft ?? 999) - (beauty.stats.get(b.id)!.daysLeft ?? 999))
  return (
    <XCard page="beleza" title="Perto de acabar" to="/pilares/beleza/produtos">
      {near.length ? (
        <div className="flex flex-col gap-1.5">
          {near.slice(0, 5).map((p) => (
            <NearEndRow
              key={p.id}
              product={p}
              stats={beauty.stats.get(p.id)!}
              onOpen={() => openItem('produto', p.id)}
              action={
                <Button size="sm" variant="secondary" onClick={() => setBuying(p.id)}>
                  Comprei
                </Button>
              }
            />
          ))}
        </div>
      ) : (
        <XEmpty>Nenhum produto perto de acabar (pelo que você registrou).</XEmpty>
      )}
      <PackDialog beauty={beauty} product={beauty.products.find((p) => p.id === buying) ?? null} onOpenChange={(o) => !o && setBuying(null)} />
    </XCard>
  )
}
