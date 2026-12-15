import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Shirt } from 'lucide-react'
import { useInsert } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { LookElement, VisualLook } from '@/domain/entities'
import { itemTitle, matchCombination } from '@/domain/wardrobe'
import { elementFor } from '../wardrobe/lookView'
import { ItemPhoto } from '../wardrobe/parts'
import { useWardrobe } from '../wardrobe/useWardrobe'
import { LOOK_SLOTS } from './look'

/**
 * Laboratório → Guarda-roupa: para cada parte da combinação com cor, as peças disponíveis de cor mais parecida.
 * Ela escolhe uma por parte (ou nenhuma) e cria o look no Guarda-roupa, ligado a esta combinação.
 */
export function LabWardrobe({ look }: { look: VisualLook }) {
  const w = useWardrobe()
  const navigate = useNavigate()
  const insLook = useInsert('wardrobe_looks')
  const link = useInsert('entity_links')
  const matches = useMemo(() => matchCombination(look.parts, w.items, w.o), [look.parts, w.items, w.o])
  const [picked, setPicked] = useState<Record<string, string | null>>({})
  const chosen = (slot: string, first?: string) => (slot in picked ? picked[slot] : (first ?? null))
  if (w.loading) return null
  const ids = matches.map((m) => chosen(m.slot, m.items[0]?.item.id)).filter((x): x is string => !!x)
  const create = () => {
    const els: LookElement[] = []
    for (const id of ids) {
      const item = w.itemById.get(id)
      if (item) els.push(elementFor(item, w.o, els, itemTitle(item, w.o)))
    }
    const id = insLook.mutate({ name: look.name, elements: els, itemIds: ids, occasions: [], styles: [], seasons: [], climates: [], notes: null, baseId: null, favorite: false, archived: false, position: Date.now() })
    link.mutate({ fromType: 'look', fromId: id, toType: 'combinacao', toId: look.id, relation: 'veio de', note: null })
    toast({ message: 'Look criado no Guarda-roupa.' })
    void navigate({ to: '/pilares/beleza/guarda-roupa', search: { parte: 'looks', aba: 'meus', id } } as never)
  }
  const label = (slot: string) => LOOK_SLOTS.find((s) => s.key === slot)?.label ?? slot
  return (
    <section className="flex flex-col gap-2" aria-label="Com as minhas peças">
      <span className="field-label">Com as minhas peças (Guarda-roupa)</span>
      {!w.items.length ? (
        <small className="text-muted">Cadastre peças no Guarda-roupa para montar esta combinação com o que você tem.</small>
      ) : !matches.length ? (
        <small className="text-muted">Dê cor às partes de roupa, sapato ou bolsa para o app procurar peças parecidas.</small>
      ) : (
        <>
          <ul className="vi-list lab-wr">
            {matches.map((m) => (
              <li key={m.slot} className="flex flex-col gap-1">
                <span className="flex items-center gap-2 text-sm">
                  <i className="room-dot" style={{ background: m.color }} aria-hidden /> {label(m.slot)}
                </span>
                {m.items.length ? (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Peças para ${label(m.slot)}`}>
                    {m.items.map(({ item }) => {
                      const on = chosen(m.slot, m.items[0]?.item.id) === item.id
                      return (
                        <button key={item.id} type="button" className="chip lab-wr-chip" aria-pressed={on} onClick={() => setPicked({ ...picked, [m.slot]: on ? null : item.id })}>
                          <ItemPhoto item={item} o={w.o} className="lab-wr-photo" />
                          {itemTitle(item, w.o)}
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <small className="text-muted">Nenhuma peça disponível com cor parecida.</small>
                )}
              </li>
            ))}
          </ul>
          <Button size="sm" variant="secondary" className="self-start" disabled={!ids.length} onClick={create}>
            <Shirt aria-hidden /> Criar este look no Guarda-roupa
          </Button>
        </>
      )}
    </section>
  )
}
