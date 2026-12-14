import { useState } from 'react'
import { Button, Checkbox } from '@/design-system/components'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useOpenItem } from '@/features/item/useOpenItem'
import { useBeauty } from '@/features/beauty/useBeauty'
import { beautyDay, NearEndRow, nearEnd, productNames } from '@/features/beauty/parts'
import { PackDialog } from '@/features/beauty/dialogs'
import { XCard, XEmpty } from './shared'

/**
 * Blocos da Beleza na página inicial (B1 e B2, escolhidos em 14/12).
 * B1: os cuidados de hoje, com check direto (cada check conta um uso dos produtos do cuidado).
 * B2: os produtos perto de acabar; "Comprei" abre a embalagem nova.
 */

/** B1 · Cuidados de hoje. */
export function CuidadosHoje() {
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const today = todayISO()
  const day = beautyDay(beauty, today)
  return (
    <XCard page="beleza" title="Cuidados de hoje" to="/pilares/beleza/rotina">
      {!day.tasks.length && !day.late.length ? (
        <XEmpty>Nada de beleza para hoje.</XEmpty>
      ) : (
        <div className="flex flex-col gap-1.5">
          {day.tasks.map((i) => {
            const names = productNames(beauty, i.task)
            return (
              <div key={i.block.id} className={cn('xb-beauty', i.done && 'is-done')}>
                <div className="flex items-center gap-2">
                  <Checkbox checked={i.done} onChange={(v) => beauty.toggle(i.block.id, today, i.logId, v)} label={`Concluir: ${i.task.title}`} />
                  <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('beleza', i.task.id)}>
                    {i.task.title}
                  </button>
                  {i.task.timeOfDay && <small className="text-muted">{i.task.timeOfDay}</small>}
                </div>
                {names.length > 0 && <small className="block truncate pl-7 text-muted">{names.join(' · ')}</small>}
              </div>
            )
          })}
          {day.late.map((l) => (
            <div key={l.block.id} className="xb-beauty is-late flex items-center gap-2">
              <Checkbox checked={false} onChange={(v) => beauty.toggle(l.block.id, today, null, v)} label={`Concluir: ${l.task.title}`} />
              <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('beleza', l.task.id)}>
                {l.task.title}
              </button>
              <small>atrasado</small>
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
  const near = nearEnd(beauty)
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
