import { useState } from 'react'
import { ArrowDown, ArrowUp, ListChecks, Plus, X } from 'lucide-react'
import type { MiniRoutine, RoutineStep } from '@/domain/entities'
import { durationLabel, miniStepCount, newStepId, stepTree } from '@/domain/mini-routines'

/**
 * Lista de passos de uma atividade ou mini rotina: o que fazer, produto (opcional) e minutos.
 * Também dá para pôr uma mini rotina inteira como passo.
 */
export function StepsEditor({ value, onChange, minis, allMinis, label = 'Passos' }: { value: RoutineStep[]; onChange: (v: RoutineStep[]) => void; minis: MiniRoutine[]; allMinis: MiniRoutine[]; label?: string }) {
  const [pick, setPick] = useState('')
  const set = (i: number, patch: Partial<RoutineStep>) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= value.length) return
    const next = [...value]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    onChange(next)
  }
  const removeAt = (i: number) => onChange(value.filter((_, j) => j !== i))
  const byId = new Map(allMinis.map((m) => [m.id, m]))
  const total = stepTree(value, allMinis).reduce((a, n) => a + n.minutes, 0)

  return (
    <fieldset className="steps-editor m-0 border-0 p-0">
      <legend className="field-label mb-1.5">
        {label}
        {total > 0 && <span className="font-normal text-muted"> · {durationLabel(total)} no total</span>}
      </legend>
      {value.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label={label}>
          {value.map((s, i) => {
            const mini = s.miniId ? byId.get(s.miniId) : null
            const n = i + 1
            return (
              <li key={s.id} className={mini ? 'step-row is-mini' : 'step-row'}>
                {mini ? (
                  <span className="step-mini">
                    <ListChecks className="h-4 w-4 shrink-0" aria-hidden />
                    <b className="truncate">{mini.title}</b>
                    <span className="text-xs text-muted">mini rotina · {miniStepCount(mini, allMinis)} passos</span>
                  </span>
                ) : s.miniId ? (
                  <span className="step-mini text-muted">Mini rotina apagada</span>
                ) : (
                  <>
                    <input className="input" aria-label={`Passo ${n}: o que fazer`} placeholder="O que fazer" value={s.title} maxLength={200} onChange={(e) => set(i, { title: e.target.value })} />
                    <input className="input" aria-label={`Passo ${n}: produto`} placeholder="Produto (opcional)" value={s.product ?? ''} maxLength={200} onChange={(e) => set(i, { product: e.target.value || null })} />
                    <input
                      className="input step-min"
                      aria-label={`Passo ${n}: minutos`}
                      placeholder="min"
                      inputMode="numeric"
                      value={s.minutes ?? ''}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '').slice(0, 3)
                        set(i, { minutes: v ? Math.min(600, Number(v)) : null })
                      }}
                    />
                  </>
                )}
                <span className="step-actions">
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir passo ${n}`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer passo ${n}`} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar passo ${n}`} onClick={() => removeAt(i)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              </li>
            )
          })}
        </ol>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-secondary btn-sm" disabled={value.length >= 60} onClick={() => onChange([...value, { id: newStepId(), title: '', product: null, minutes: null }])}>
          <Plus /> Passo
        </button>
        {minis.length > 0 && (
          <span className="flex items-center gap-1.5">
            <select className="input input-sm" aria-label="Mini rotina para pôr dentro" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Escolher mini rotina…</option>
              {minis.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!pick || value.length >= 60}
              onClick={() => {
                onChange([...value, { id: newStepId(), title: '', miniId: pick }])
                setPick('')
              }}
            >
              <Plus /> Mini rotina
            </button>
          </span>
        )}
      </div>
    </fieldset>
  )
}

/** Limpa os passos antes de salvar: tira os vazios e os espaços. */
export const cleanSteps = (steps: RoutineStep[]): RoutineStep[] =>
  steps
    .map((s) => (s.miniId ? { id: s.id, title: '', miniId: s.miniId } : { id: s.id, title: s.title.trim(), product: s.product?.trim() || null, minutes: s.minutes ?? null }))
    .filter((s) => s.miniId || s.title)
