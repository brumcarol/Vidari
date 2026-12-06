import { useState } from 'react'
import { ListChecks, Pencil, Plus } from 'lucide-react'
import { Button, Dialog, SelectField, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { MiniRoutine, RoutineStep } from '@/domain/entities'
import { durationLabel, miniStepCount, nestableMinis, stepTree } from '@/domain/mini-routines'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { cleanSteps, StepsEditor } from './StepsEditor'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]

/** Suas mini rotinas: criar, editar e excluir. Uma mini rotina pode entrar em várias atividades; ao editar, muda em todas. */
export function MiniRoutinesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const minis = useCollection('mini_routines').data ?? []
  const [editing, setEditing] = useState<MiniRoutine | 'nova' | null>(null)
  const sorted = [...minis].sort((a, b) => a.position - b.position)
  const close = (o: boolean) => {
    if (!o) setEditing(null)
    onOpenChange(o)
  }
  return (
    <Dialog open={open} onOpenChange={close} title={editing === 'nova' ? 'Nova mini rotina' : editing ? 'Editar mini rotina' : 'Mini rotinas'}>
      {editing ? (
        <MiniForm key={editing === 'nova' ? 'nova' : editing.id} mini={editing === 'nova' ? null : editing} minis={minis} onDone={() => setEditing(null)} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-muted">Conjuntos de passos que se repetem, como “Skincare da manhã”. Crie uma vez e ponha em quantas atividades quiser; ao editar, muda em todas.</p>
          {sorted.length ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {sorted.map((m) => {
                const min = stepTree([{ id: 'x', title: '', miniId: m.id }], minis)[0]?.minutes ?? 0
                return (
                  <li key={m.id} className="mini-item">
                    <ListChecks className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <b className="truncate text-sm">{m.title}</b>
                      <span className="text-xs text-muted">
                        {[m.pillar ? PILLARS[m.pillar].name : null, `${miniStepCount(m, minis)} passos`, durationLabel(min)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <button type="button" className="icon-btn pencil-btn ml-auto" aria-label={`Editar ${m.title}`} onClick={() => setEditing(m)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhuma mini rotina ainda.</p>
          )}
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setEditing('nova')}>
              <Plus /> Nova mini rotina
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

function MiniForm({ mini, minis, onDone }: { mini: MiniRoutine | null; minis: MiniRoutine[]; onDone: () => void }) {
  const insert = useInsert('mini_routines')
  const update = useUpdate('mini_routines')
  const remove = useRemove('mini_routines')
  const [title, setTitle] = useState(mini?.title ?? '')
  const [pillar, setPillar] = useState<string>(mini?.pillar ?? '')
  const [steps, setSteps] = useState<RoutineStep[]>(mini?.steps ?? [])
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
    if (mini) update.mutate({ id: mini.id, patch: data })
    else insert.mutate({ ...data, position: Date.now() })
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid gap-3 tablet:grid-cols-[1fr_12rem]">
        <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!mini} required maxLength={200} placeholder="Ex.: Skincare da manhã" />
        <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
      </div>
      <StepsEditor value={steps} onChange={setSteps} minis={options} allMinis={minis} />
      {isInside && <p className="m-0 text-xs text-muted">Esta mini rotina já está dentro de outra, então ela só pode ter passos (limite de 2 níveis).</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {mini && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(mini, 'Mini rotina excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Voltar
        </Button>
        <Button type="submit">{mini ? 'Salvar' : 'Criar mini rotina'}</Button>
      </div>
    </form>
  )
}
