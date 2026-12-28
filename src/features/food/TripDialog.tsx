import { useState } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { TRIP_RELATION } from '@/domain/calendar'
import { PillGroup, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { ScheduleDialog } from '../common/ScheduleDialog'

const EMPTY: never[] = []

/**
 * Agendar a ida ao mercado (28/12): vira um compromisso do tipo Mercado (aparece no Mensal, no Semanal e na Diária),
 * ligado à lista escolhida. A lista fica no compromisso: não aparece duas vezes no mesmo dia.
 */
export function TripDialog({ open, onOpenChange, listId, day }: { open: boolean; onOpenChange: (o: boolean) => void; listId?: string | null; day?: string }) {
  if (!open) return null
  return <TripBody key={`${listId ?? ''}${day ?? ''}`} onOpenChange={onOpenChange} listId={listId} day={day} />
}

function TripBody({ onOpenChange, listId, day }: { onOpenChange: (o: boolean) => void; listId?: string | null; day?: string }) {
  const lists = (useCollection('shop_lists').data ?? EMPTY).filter((l) => !l.deletedAt && l.status === 'aberta')
  const link = useInsert('entity_links')
  const update = useUpdate('shop_lists')
  const [picked, setPicked] = useState<string | null>(listId ?? null)
  const list = lists.find((l) => l.id === picked)
  const [place, setPlace] = useState<string | null>(null)
  const where = place ?? list?.store ?? ''
  return (
    <ScheduleDialog
      open
      onOpenChange={onOpenChange}
      heading="Agendar ida ao mercado"
      eyebrow="Compras"
      title={where.trim() ? `Mercado: ${where.trim()}` : 'Ida ao mercado'}
      notes=""
      repeat
      day={day ?? list?.plannedFor ?? undefined}
      extra={{ kind: 'mercado', location: where.trim() || null }}
      onCreated={(id, date, rule) => {
        if (list) {
          link.mutate({ fromType: 'compromisso', fromId: id, toType: 'lista', toId: list.id, relation: TRIP_RELATION })
          if (!rule && list.plannedFor !== date) update.mutate({ id: list.id, patch: { plannedFor: date } })
        }
        toast({ message: 'Ida ao mercado no Calendário' })
      }}
      more={
        <>
          {lists.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Qual lista</span>
              <PillGroup active={picked ?? ''} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Qual lista">
                {lists.map((l) => (
                  <button key={l.id} type="button" role="radio" aria-checked={picked === l.id} className="chip" onClick={() => setPicked(l.id)}>
                    {l.name}
                  </button>
                ))}
                <button type="button" role="radio" aria-checked={!picked} className="chip" onClick={() => setPicked(null)}>
                  Sem lista
                </button>
              </PillGroup>
            </div>
          )}
          <TextField label="Onde" value={where} onChange={(e) => setPlace(e.target.value)} placeholder="ex.: o mercado do bairro" />
        </>
      }
    />
  )
}
