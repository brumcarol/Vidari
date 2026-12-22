import { useState } from 'react'
import { Button, SelectField, TextField } from '@/design-system/components'
import { Dialog } from '@/design-system/components/Dialog'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { MiniRoutine, RoutineStep } from '@/domain/entities'
import { nestableMinis, newStepId } from '@/domain/mini-routines'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { useMiniDialog } from './miniBox'
import { cleanSteps, StepsEditor } from './StepsEditor'

const EMPTY: never[] = []
const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]

/** A janela de criar ou editar mini rotina (22/12), no mesmo modelo das outras. Fica no AppShell; abre por `useMiniDialog`. */
export function MiniDialog() {
  const { target, close } = useMiniDialog()
  const minis = useCollection('mini_routines').data ?? EMPTY
  const mini = target?.id ? (minis.find((m) => m.id === target.id) ?? null) : null
  const open = !!target && (!target.id || !!mini)
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()} title={mini ? 'Editar mini rotina' : 'Nova mini rotina'} eyebrow="Rotina">
      {open && <Form key={mini?.id ?? 'nova'} mini={mini} minis={minis} startPillar={target?.pillar} onDone={close} />}
    </Dialog>
  )
}

/** Criar ou editar a mini rotina completa: nome, pilar e passos (com produto, minutos e outras mini rotinas dentro). */
function Form({ mini, minis, startPillar, onDone }: { mini: MiniRoutine | null; minis: MiniRoutine[]; startPillar?: PillarKey; onDone: () => void }) {
  const flow = useCreateFlow('mini')
  const insert = useInsert('mini_routines')
  const update = useUpdate('mini_routines')
  const remove = useRemove('mini_routines')
  const [title, setTitle] = useState(mini?.title ?? '')
  const [pillar, setPillar] = useState<string>(mini ? (mini.pillar ?? '') : (startPillar ?? ''))
  const [steps, setSteps] = useState<RoutineStep[]>(() => mini?.steps ?? [{ id: newStepId(), title: '', product: null, minutes: null }])
  const [error, setError] = useState<string | null>(null)
  // uma mini rotina que já está dentro de outra não pode receber outra (limite de 2 níveis)
  const isInside = !!mini && minis.some((m) => m.steps.some((s) => s.miniId === mini.id))
  const options = isInside ? [] : mini ? nestableMinis(minis, mini) : minis.filter((m) => !m.steps.some((s) => s.miniId))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à mini rotina.')
    const clean = cleanSteps(steps)
    if (!clean.length) return setError('Ponha pelo menos um passo.')
    const data = { title: t, pillar: (pillar || null) as PillarKey | null, steps: clean }
    if (mini) {
      update.mutate({ id: mini.id, patch: data })
      onDone()
    } else {
      const last = minis.reduce((a, m) => Math.max(a, m.position), 0)
      flow.after(insert.mutate({ ...data, position: last + 1 }), onDone, 'Mini rotina criada')
    }
  }
  return (
    <form onSubmit={submit} className="mini-form flex flex-col gap-3">
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!mini} required maxLength={200} />
      <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
      <StepsEditor value={steps} onChange={setSteps} minis={options} allMinis={minis} />
      {isInside && <p className="m-0 text-xs text-muted">Esta mini rotina já está dentro de outra, então ela só pode ter passos (limite de 2 níveis).</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {mini ? (
          <Button
            variant="ghost"
            onClick={() => {
              remove.mutate(mini, 'Mini rotina excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        ) : (
          <FlowAnother flow={flow} />
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!mini && <AndOpenButton flow={flow} />}
        <Button type="submit">{mini ? 'Salvar' : 'Criar mini rotina'}</Button>
      </div>
    </form>
  )
}
