import { useState } from 'react'
import { Button, Dialog, Segmented, SelectField, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { HABIT_FREQUENCY_LABELS, HABIT_FREQUENCIES, type Habit, type HabitFrequency } from '@/domain/entities'
import { frequencyOf } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { HabitLinks } from './HabitLinks'
import { useHabitAuto } from './useHabitAuto'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { CountsFor } from '../goals/CountsFor'
import { RecordSpecEditor, useSpecDraft } from '../records/Records'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
type WeeklyMode = 'vezes' | 'dias'

/** Criar ou editar um hábito: frequência (diário, semanal ou mensal), meta e pilar. */
export function HabitDialog({ habit, creating, onOpenChange }: { habit: Habit | null; creating: boolean; onOpenChange: (o: boolean) => void }) {
  const open = !!habit || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={habit ? 'Editar hábito' : 'Novo hábito'}>
      {open && <Form key={habit?.id ?? 'novo'} habit={habit} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ habit, onDone }: { habit: Habit | null; onDone: () => void }) {
  const flow = useCreateFlow('habito')
  const insert = useInsert('habits')
  const update = useUpdate('habits')
  const remove = useRemove('habits')
  const [name, setName] = useState(habit?.name ?? '')
  const [pillar, setPillar] = useState<string>(habit?.pillar ?? '')
  const [frequency, setFrequency] = useState<HabitFrequency>(habit ? frequencyOf(habit) : 'diario')
  const [weekdays, setWeekdays] = useState<number[]>(habit?.weekdays ?? [])
  const [mode, setMode] = useState<WeeklyMode>(habit && frequencyOf(habit) === 'semanal' && habit.weekdays.length ? 'dias' : 'vezes')
  const [target, setTarget] = useState(String(habit?.target ?? (frequency === 'mensal' ? 1 : 3)))
  const [error, setError] = useState<string | null>(null)
  const rec = useSpecDraft('habit', habit?.id)
  const autos = useHabitAuto()
  // só muda quando ela mexe: abrir antes de os dados chegarem não apaga a ligação
  const [picked, setPicked] = useState<string[] | null>(null)
  const links = picked ?? (habit ? (autos.links[habit.id] ?? []) : [])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao hábito.')
    const t = Number(target)
    const needsTarget = frequency === 'mensal' || (frequency === 'semanal' && mode === 'vezes')
    const max = frequency === 'mensal' ? 31 : 7
    if (needsTarget && (!Number.isInteger(t) || t < 1 || t > max)) return setError(`A meta precisa ser de 1 a ${max} vezes.`)
    if (frequency === 'semanal' && mode === 'dias' && !weekdays.length) return setError('Escolha os dias da semana.')
    const data = {
      name: n,
      pillar: (pillar || null) as PillarKey | null,
      frequency,
      weekdays: frequency === 'mensal' || (frequency === 'semanal' && mode === 'vezes') ? [] : weekdays,
      target: needsTarget ? t : null,
    }
    if (habit) update.mutate({ id: habit.id, patch: data })
    const id = habit?.id ?? insert.mutate({ ...data, archived: false, position: Date.now() })
    rec.commit(id)
    if (picked) autos.set(id, picked)
    if (!habit) return flow.after(id, onDone, 'Hábito criado')
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!habit} required />
      <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
      <div className="field">
        <span className="field-label">Frequência</span>
        <Segmented label="Frequência" value={frequency} onChange={setFrequency} options={HABIT_FREQUENCIES.map((f) => ({ value: f, label: HABIT_FREQUENCY_LABELS[f] }))} />
      </div>
      {frequency === 'diario' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias" hint="Sem nenhum marcado, vale todos os dias." />}
      {frequency === 'semanal' && (
        <>
          <div className="field">
            <span className="field-label">Como conta</span>
            <Segmented
              label="Como conta a semana"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'vezes', label: 'X vezes por semana' },
                { value: 'dias', label: 'Em dias fixos' },
              ]}
            />
          </div>
          {mode === 'vezes' ? (
            <TextField label="Vezes por semana" type="number" min={1} max={7} value={target} onChange={(e) => setTarget(e.target.value)} hint="Em qualquer dia da semana (de domingo a sábado)." />
          ) : (
            <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias fixos" hint="Também aparece nesses dias nas visões semanal e diária do Calendário." />
          )}
        </>
      )}
      {frequency === 'mensal' && <TextField label="Vezes no mês" type="number" min={1} max={31} value={target} onChange={(e) => setTarget(e.target.value)} hint="Em qualquer dia do mês." />}
      <HabitLinks name={name} value={links} onChange={setPicked} />
      <RecordSpecEditor value={rec.spec} onChange={rec.setSpec} title={name} />
      <CountsFor kind="habito" refId={habit?.id} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {habit && (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                remove.mutate(habit, 'Hábito excluído')
                onDone()
              }}
            >
              Excluir
            </Button>
            <Button
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                update.mutate({ id: habit.id, patch: { archived: !habit.archived } })
                onDone()
              }}
            >
              {habit.archived ? 'Reativar' : 'Arquivar'}
            </Button>
          </>
        )}
        {!habit && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!habit && <AndOpenButton flow={flow} />}
        <Button type="submit">{habit ? 'Salvar' : 'Criar hábito'}</Button>
      </div>
    </form>
  )
}
