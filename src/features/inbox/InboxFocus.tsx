import type { CSSProperties } from 'react'
import { Check, ChevronRight, Hourglass, Pencil, Trash2 } from 'lucide-react'
import { Icon } from '@/design-system/icons/Icon'
import { toast } from '@/design-system/components/Toaster'
import type { Task } from '@/domain/entities'
import { originColor } from '@/domain/pillars'
import { useUpdate } from '@/data/hooks'
import { dateShort, todayISO } from '@/lib/format'
import { PillarChip } from '../common/EditChips'
import { usePreference } from '../prefs/usePreference'
import { capturedLabel, daysBetween } from './captured'
import { capturedOn, DESTINATIONS, destinationLabel, isStale, ORIGIN_KEY, taskPatch, type TaskDestination } from './inbox'

/** O que precisa de mais uma escolha (qual projeto, que dia) abre a janela já no ponto certo. */
export type OrganizePreset = 'projetos' | 'compromisso'

/** ícone e cor de cada lugar: a cor é a que ela escolheu para a página; sem escolha, a da prévia */
const LOOK: Record<TaskDestination | 'compromisso', { icon: string; color: string }> = {
  pendencias: { icon: 'list-checks', color: 'var(--v-page-pendencias, var(--v-brand))' },
  casa: { icon: 'house', color: 'var(--v-page-casa, #a45a3c)' },
  beleza: { icon: 'sparkles', color: originColor(null, 'beleza') },
  saude: { icon: 'heart-pulse', color: originColor(null, 'saude') },
  estudos: { icon: 'book-open', color: originColor(null, 'estudos') },
  financas: { icon: 'wallet', color: originColor(null, 'financas') },
  espiritualidade: { icon: 'moon', color: originColor(null, 'espiritualidade') },
  projetos: { icon: 'target', color: 'var(--v-page-metas, #2f6f78)' },
  compromisso: { icon: 'calendar', color: 'var(--v-page-calendario, #4a5a86)' },
}
const PLACES = [...DESTINATIONS.map((d) => ({ value: d.value as TaskDestination | 'compromisso', label: d.value === 'projetos' ? 'Projeto' : d.label })), { value: 'compromisso' as const, label: 'Calendário' }]

/** Uma anotação de cada vez (24/12, opção A): a da vez grande, com os lugares do lado, e as outras na fila. */
export function InboxFocus({ items, focusId, today, onFocus, onOpen, onOrganize, onEdit, onResolve, onRemove }: { items: Task[]; focusId: string | null; today: string; onFocus: (id: string) => void; onOpen: (t: Task) => void; onOrganize: (t: Task, preset?: OrganizePreset) => void; onEdit: (t: Task) => void; onResolve: (t: Task) => void; onRemove: (t: Task) => void }) {
  const update = useUpdate('tasks')
  const origins = usePreference<Record<string, string>>(ORIGIN_KEY, {})
  const at = Math.max(0, items.findIndex((t) => t.id === focusId))
  const now = items[at]!
  const queue = items.filter((t) => t.id !== now.id)

  const send = (to: TaskDestination | 'compromisso') => {
    if (to === 'projetos' || to === 'compromisso') return onOrganize(now, to)
    const before = { area: now.area, pillar: now.pillar ?? null, projectId: now.projectId ?? null }
    const { area, pillar, projectId } = taskPatch({ destination: to, title: now.title, notes: now.notes ?? null, pillar: now.pillar ?? null, dueDate: now.dueDate ?? null, dueTime: now.dueTime ?? null, projectId: null })
    update.mutate({ id: now.id, patch: { area, pillar, projectId } })
    origins.save({ [now.id]: todayISO() })
    toast({ message: `Movido para ${destinationLabel(to)}.`, action: { label: 'Desfazer', onClick: () => update.mutate({ id: now.id, patch: before }) } })
  }

  return (
    <ul className="ibx" aria-label="Itens da Caixa de entrada">
      <li className="ibx-now">
        <div className="ibx-note">
          <small>
            {at + 1} de {items.length} para organizar
          </small>
          <button type="button" className="ibx-title" onClick={() => onOpen(now)}>
            {now.title}
          </button>
          {now.notes && <p>{now.notes}</p>}
          <small>
            {capturedLabel(now, today)}
            {isStale(now, today) && ` · parado há ${daysBetween(capturedOn(now), today)} dias`}
          </small>
          <div className="ibx-acts">
            <button type="button" onClick={() => onResolve(now)} aria-label={`Marcar como resolvido: ${now.title}`} title="Resolvido">
              <Check aria-hidden />
            </button>
            <button type="button" onClick={() => onEdit(now)} aria-label={`Editar: ${now.title}`} title="Editar">
              <Pencil aria-hidden />
            </button>
            <button type="button" onClick={() => onRemove(now)} aria-label={`Excluir: ${now.title}`} title="Excluir">
              <Trash2 aria-hidden />
            </button>
          </div>
        </div>
        <div className="ibx-to">
          <b>Para onde vai?</b>
          <div className="ibx-places">
            {PLACES.map((p) => (
              <button key={p.value} type="button" style={{ '--c': LOOK[p.value].color } as CSSProperties} onClick={() => send(p.value)}>
                <Icon name={LOOK[p.value].icon} aria-hidden /> {p.label}
              </button>
            ))}
          </div>
          <div className="ibx-more">
            <PillarChip value={now.pillar} onPick={(p) => update.mutate({ id: now.id, patch: { pillar: p } })} />
            <button type="button" onClick={() => onOrganize(now)} aria-label={`Organizar: ${now.title}`}>
              Com prazo e detalhes <ChevronRight aria-hidden />
            </button>
          </div>
        </div>
      </li>
      {queue.length > 0 && (
        <li className="ibx-h" role="presentation">
          <h2>Na fila</h2>
          <span>toque em um para organizar antes</span>
        </li>
      )}
      {queue.map((t) => {
        const day = capturedOn(t)
        const n = daysBetween(day, today)
        const stale = isStale(t, today)
        return (
          <li key={t.id}>
            <button type="button" className={stale ? 'ibx-q is-stale' : 'ibx-q'} onClick={() => onFocus(t.id)}>
              <b>{t.title}</b>
              <small>
                {stale && <Hourglass aria-hidden />}
                {stale ? `parado há ${n} dias` : n <= 0 ? 'hoje' : n === 1 ? 'ontem' : dateShort(day)}
              </small>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
