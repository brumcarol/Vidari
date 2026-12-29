import type { CSSProperties } from 'react'
import { Check, ChevronRight, Hourglass, Trash2 } from 'lucide-react'
import { Icon } from '@/design-system/icons/Icon'
import { toast } from '@/design-system/components/Toaster'
import type { Task } from '@/domain/entities'
import { originColor } from '@/domain/pillars'
import { useUpdate } from '@/data/hooks'
import { todayISO } from '@/lib/format'
import type { Suggestion } from '@/domain/inbox-suggest'
import { CheckBox, PencilBtn } from '../central/kit'
import { PillarChip } from '../common/EditChips'
import { usePreference } from '../prefs/usePreference'
import { capturedLabel, daysBetween } from './captured'
import { useSuggest } from './useSuggest'
import { capturedOn, DESTINATIONS, destinationLabel, isStale, ORIGIN_KEY, taskPatch, type TaskDestination } from './inbox'

/** O que precisa de mais uma escolha (qual projeto, que dia) abre a janela já no ponto certo. */
export type OrganizePreset = 'projetos' | 'compromisso'

/** ícone e cor de cada lugar: a cor é a que ela escolheu para a página; sem escolha, a da prévia */
const LOOK: Record<TaskDestination | 'compromisso', { icon: string; color: string }> = {
  pendencias: { icon: 'list-checks', color: 'var(--v-page-pendencias, var(--v-brand))' },
  casa: { icon: 'house', color: 'var(--v-page-casa, #a45a3c)' },
  beleza: { icon: 'sparkles', color: originColor(null, 'beleza') },
  saude: { icon: 'heart-pulse', color: originColor(null, 'saude') },
  alimentacao: { icon: 'utensils', color: '#2f7a55' },
  estudos: { icon: 'book-open', color: originColor(null, 'estudos') },
  financas: { icon: 'wallet', color: originColor(null, 'financas') },
  espiritualidade: { icon: 'moon', color: originColor(null, 'espiritualidade') },
  projetos: { icon: 'target', color: 'var(--v-page-metas, #2f6f78)' },
  compromisso: { icon: 'calendar', color: 'var(--v-page-calendario, #4a5a86)' },
}
const PLACES = [...DESTINATIONS.map((d) => ({ value: d.value as TaskDestination | 'compromisso', label: d.value === 'projetos' ? 'Projeto' : d.label })), { value: 'compromisso' as const, label: 'Calendário' }]

/**
 * As anotações em lista (28/12): cada uma já vem com uma sugestão de para onde ir. “Outro lugar” abre todos os lugares.
 * `focusId`: a que está com os lugares abertos.
 */
export function InboxFocus({ items, focusId, today, onFocus, onOpen, onOrganize, onEdit, onResolve, onRemove }: { items: Task[]; focusId: string | null; today: string; onFocus: (id: string | null) => void; onOpen: (t: Task) => void; onOrganize: (t: Task, preset?: OrganizePreset) => void; onEdit: (t: Task) => void; onResolve: (t: Task) => void; onRemove: (t: Task) => void }) {
  const update = useUpdate('tasks')
  const origins = usePreference<Record<string, string>>(ORIGIN_KEY, {})
  const suggest = useSuggest()
  const rows = items.map((t) => ({ t, s: suggest.of(t) }))
  const ready = rows.filter((r): r is { t: Task; s: Suggestion } => !!r.s)

  const send = (t: Task, to: TaskDestination | 'compromisso') => {
    if (to === 'projetos' || to === 'compromisso') return onOrganize(t, to)
    const before = { area: t.area, pillar: t.pillar ?? null, projectId: t.projectId ?? null }
    const { area, pillar, projectId } = taskPatch({ destination: to, title: t.title, notes: t.notes ?? null, pillar: t.pillar ?? null, dueDate: t.dueDate ?? null, dueTime: t.dueTime ?? null, projectId: null })
    update.mutate({ id: t.id, patch: { area, pillar, projectId } })
    origins.save({ [t.id]: todayISO() })
    toast({ message: `Movido para ${destinationLabel(to)}.`, action: { label: 'Desfazer', onClick: () => update.mutate({ id: t.id, patch: before }) } })
  }
  const take = (list: { t: Task; s: Suggestion }[]) => {
    const undo = list.map(({ t, s }) => suggest.take(t, s))
    toast({ message: list.length === 1 ? `Levado para ${list[0]!.s.place}.` : `${list.length} anotações levadas para o lugar.`, action: { label: 'Desfazer', onClick: () => undo.forEach((f) => f()) } })
  }

  return (
    <div className="ce flex flex-col gap-3" style={{ '--c': 'var(--v-page-inbox, var(--v-brand))' } as CSSProperties}>
      <div className="ce-bar">
        <b>{items.length} para organizar</b>
        {ready.length > 1 && (
          <button type="button" className="ce-b" onClick={() => take(ready)}>
            <Check aria-hidden /> {ready.length === items.length ? 'Aceitar todas' : `Aceitar as ${ready.length} sugestões`}
          </button>
        )}
      </div>
      <div className="ce-pan">
      <ul className="ce-li ce-doc" aria-label="Itens da Caixa de entrada">
        {rows.map(({ t, s }) => {
          const n = daysBetween(capturedOn(t), today)
          const open = focusId === t.id
          return (
            <li key={t.id} className="ibx-row">
              <CheckBox on={false} label={`Marcar como resolvido: ${t.title}`} onChange={() => onResolve(t)} />
              <span className="ce-t">
                <button type="button" className="ibx-title" onClick={() => onOpen(t)}>
                  {t.title}
                </button>
                <small>
                  {isStale(t, today) && <Hourglass aria-hidden />}
                  {n <= 0 ? 'Hoje' : n === 1 ? 'Ontem' : isStale(t, today) ? `Parado há ${n} dias` : `Há ${n} dias`}. {s ? `Sugestão: ${s.detail}` : 'Sem sugestão, escolha o lugar'}
                </small>
              </span>
              {s && (
                <button type="button" className="ce-b is-p" aria-label={`Levar para ${s.place}: ${t.title}`} onClick={() => take([{ t, s }])}>
                  Levar para {s.place}
                </button>
              )}
              <button type="button" className="ce-b" aria-expanded={open} aria-label={`Outro lugar: ${t.title}`} onClick={() => onFocus(open ? null : t.id)}>
                {s ? 'Outro lugar' : 'Escolher lugar'}
              </button>
              {open && (
                <div className="ibx-to">
                  {t.notes && <p>{t.notes}</p>}
                  <p className="ce-sm">{capturedLabel(t, today)}</p>
                  <div className="ibx-places">
                    {PLACES.map((p) => (
                      <button key={p.value} type="button" style={{ '--c': LOOK[p.value].color } as CSSProperties} onClick={() => send(t, p.value)}>
                        <Icon name={LOOK[p.value].icon} aria-hidden /> {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="ibx-more">
                    <PillarChip value={t.pillar} onPick={(p) => update.mutate({ id: t.id, patch: { pillar: p } })} />
                    <PencilBtn label={`Editar: ${t.title}`} onClick={() => onEdit(t)} />
                    <button type="button" className="ce-ic" onClick={() => onRemove(t)} aria-label={`Excluir: ${t.title}`} title="Excluir">
                      <Trash2 aria-hidden />
                    </button>
                    <button type="button" className="ibx-det" onClick={() => onOrganize(t)} aria-label={`Organizar: ${t.title}`}>
                      Com prazo e detalhes <ChevronRight aria-hidden />
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      </div>
    </div>
  )
}
