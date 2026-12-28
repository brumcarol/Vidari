import { MOON_PHASE_NAMES } from '@/lib/moon'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { useState } from 'react'
import { Button, Dialog, Segmented, SelectField, TextField, Toggle } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { RoutineBlock, RoutineFrequency, RoutineStep } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { routineFrequencyOf } from '@/domain/routine'
import { dayMonth } from '@/lib/format'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { CountsFor } from '../goals/CountsFor'
import { RecordSpecEditor, useSpecDraft } from '../records/Records'
import { cleanSteps, StepsEditor } from './StepsEditor'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const FREQ_OPTIONS: { value: RoutineFrequency; label: string }[] = [
  { value: 'diario', label: 'Diária' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensal', label: 'Mensal' },
]
const HHMM = /^\d{2}:\d{2}$/
type Mode = 'dias' | 'vezes'

export type RoutineDraft = {
  frequency?: RoutineFrequency
  spiritual?: boolean
  /** rotina de Bruxaria ou de Pombagira (28/12) */
  spiritArea?: 'bruxaria' | 'pombagira'
  /** o que já vem escolhido (rotina automática de uma propriedade) */
  title?: string
  weekdays?: number[]
  moonPhases?: string[]
}

/**
 * Criar ou editar uma atividade da rotina.
 * Com `occurrence`, edita "só este dia": cria uma cópia que vale só naquela data e pula a data na original.
 */
export function RoutineDialog({ block, draft, occurrence, onOpenChange }: { block: RoutineBlock | null; draft: RoutineDraft | null; occurrence?: string | null; onOpenChange: (o: boolean) => void }) {
  const open = !!block || !!draft
  const title = block ? (occurrence ? `Editar só ${dm(occurrence)}` : 'Editar atividade') : 'Nova atividade'
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      {open && <Form key={`${block?.id ?? 'nova'}-${occurrence ?? ''}`} block={block} draft={draft ?? {}} occurrence={occurrence ?? null} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

const dm = dayMonth

function Form({ block, draft, occurrence, onDone }: { block: RoutineBlock | null; draft: RoutineDraft; occurrence: string | null; onDone: () => void }) {
  const flow = useCreateFlow('atividade')
  const insert = useInsert('routine_blocks')
  const update = useUpdate('routine_blocks')
  const remove = useRemove('routine_blocks')
  const updateHouse = useUpdate('house_tasks')
  const updateBeauty = useUpdate('beauty_tasks')
  const single = !!occurrence || !!block?.onlyDate
  const [title, setTitle] = useState(block?.title ?? draft.title ?? '')
  const [start, setStart] = useState(block?.startTime ?? '')
  const [end, setEnd] = useState(block?.endTime ?? '')
  const [pillar, setPillar] = useState<string>(block?.pillar ?? (draft.spiritArea ? 'espiritualidade' : ''))
  const [spiritual, setSpiritual] = useState(block?.spiritual ?? draft.spiritual ?? false)
  const [frequency, setFrequency] = useState<RoutineFrequency>(block ? routineFrequencyOf(block) : (draft.frequency ?? 'diario'))
  const [weekdays, setWeekdays] = useState<number[]>(block?.weekdays ?? draft.weekdays ?? [])
  const [monthDays, setMonthDays] = useState<number[]>(block?.monthDays ?? [])
  // dia + fase da Lua (28/12): só nas atividades espirituais
  const [moons, setMoons] = useState<string[]>(block?.moonPhases ?? draft.moonPhases ?? [])
  const initialMode: Mode = block?.moonPhases?.length ? 'dias' : !block ? 'dias' : frequency === 'semanal' ? (block.weekdays.length ? 'dias' : 'vezes') : frequency === 'mensal' ? (block.monthDays?.length ? 'dias' : 'vezes') : 'dias'
  const [mode, setMode] = useState<Mode>(initialMode)
  const [target, setTarget] = useState(String(block?.target ?? 1))
  const [steps, setSteps] = useState<RoutineStep[]>(block?.steps ?? [])
  const minis = useCollection('mini_routines').data ?? []
  const [error, setError] = useState<string | null>(null)
  const rec = useSpecDraft('routine', block?.id)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à atividade.')
    if (start && !HHMM.test(start)) return setError('Informe um horário válido.')
    if (end && HHMM.test(start) && end <= start) return setError('O fim precisa ser depois do início.')
    const base = {
      title: t,
      startTime: HHMM.test(start) ? start : null,
      endTime: HHMM.test(start) && HHMM.test(end) ? end : null,
      pillar: (pillar || null) as PillarKey | null,
      spiritual,
      steps: cleanSteps(steps),
    }
    if (single) {
      if (occurrence && block) {
        // "só este dia": cópia para a data e a original pula esse dia
        insert.mutate({
          ...base,
          frequency: 'diario',
          weekdays: [],
          monthDays: [],
          target: null,
          onlyDate: occurrence,
          exdates: [],
          position: block.position,
        })
        update.mutate({
          id: block.id,
          patch: {
            exdates: [...new Set([...(block.exdates ?? []), occurrence])],
          },
        })
      } else if (block) update.mutate({ id: block.id, patch: base })
      if (block) rec.commit(block.id)
      return onDone()
    }
    const n = Number(target)
    const flexible = frequency !== 'diario' && mode === 'vezes'
    const phases = spiritual && !flexible ? moons : []
    const max = frequency === 'mensal' ? 31 : 7
    if (flexible && (!Number.isInteger(n) || n < 1 || n > max)) return setError(`A meta precisa ser de 1 a ${max} vezes.`)
    if (frequency === 'semanal' && mode === 'dias' && !weekdays.length && !phases.length) return setError('Escolha os dias da semana.')
    if (frequency === 'mensal' && mode === 'dias' && !monthDays.length && !phases.length) return setError('Escolha os dias do mês.')
    const data = {
      ...base,
      frequency,
      weekdays: frequency === 'mensal' || flexible ? [] : weekdays,
      monthDays: frequency === 'mensal' && !flexible ? monthDays : [],
      target: flexible ? n : null,
      ...(phases.length || block?.moonPhases?.length ? { moonPhases: phases } : {}),
      ...(draft.spiritArea && !block ? { spiritArea: draft.spiritArea } : {}),
    }
    if (block) update.mutate({ id: block.id, patch: data })
    const id = block?.id ?? insert.mutate({ ...data, exdates: [], position: Date.now() })
    rec.commit(id)
    if (!block) return flow.after(id, onDone, 'Atividade criada')
    // atividade da Rotina da casa: o Catálogo de cômodos acompanha a mudança
    if (block?.houseTaskId)
      updateHouse.mutate({
        id: block.houseTaskId,
        patch: { title: t, frequency, weekdays: data.weekdays, monthDays: data.monthDays ?? [], timeOfDay: base.startTime, ...(base.startTime ? { period: null } : {}) },
      })
    // atividade de um cuidado de beleza: o cuidado acompanha a mudança
    if (block?.beautyTaskId)
      updateBeauty.mutate({
        id: block.beautyTaskId,
        patch: { title: t, frequency, weekdays: data.weekdays, monthDays: data.monthDays ?? [], timeOfDay: base.startTime, ...(base.startTime ? { period: null } : {}) },
      })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Atividade" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!block} required />
      {block?.houseTaskId && <p className="m-0 text-xs text-muted">Vem do Catálogo de cômodos. O nome e o “quando” mudam lá também.</p>}
      {block?.beautyTaskId && <p className="m-0 text-xs text-muted">Vem das Tarefas de beleza. O nome e o “quando” mudam lá também.</p>}
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início" type="time" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
        <TextField label="Fim" type="time" value={end} onChange={(e) => setEnd(e.target.value)} disabled={!start} />
      </div>
      <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
      <Toggle checked={spiritual} onChange={setSpiritual} label="Rotina espiritual" />
      <StepsEditor value={steps} onChange={setSteps} minis={minis} allMinis={minis} label="Passos (opcional)" />
      {single ? (
        <p className="m-0 text-xs text-muted">{occurrence ? `Muda só o dia ${dm(occurrence)}. Os outros dias continuam como estão.` : `Vale só para o dia ${dm(block!.onlyDate!)}.`}</p>
      ) : (
        <>
          <div className="field">
            <span className="field-label">Frequência</span>
            <Segmented label="Frequência" value={frequency} onChange={setFrequency} options={FREQ_OPTIONS} />
          </div>
          {frequency === 'diario' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias" hint="Sem nenhum marcado, vale todos os dias." />}
          {frequency !== 'diario' && (
            <div className="field">
              <span className="field-label">Como conta</span>
              <Segmented
                label="Como conta"
                value={mode}
                onChange={setMode}
                options={[
                  {
                    value: 'dias',
                    label: frequency === 'semanal' ? 'Em dias fixos' : 'Em dias fixos do mês',
                  },
                  {
                    value: 'vezes',
                    label: frequency === 'semanal' ? 'X vezes por semana' : 'X vezes no mês',
                  },
                ]}
              />
            </div>
          )}
          {frequency === 'semanal' && mode === 'dias' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias fixos" />}
          {spiritual && mode === 'dias' && <MoonPicker value={moons} onChange={setMoons} />}
          {frequency === 'mensal' && mode === 'dias' && <MonthDayPicker value={monthDays} onChange={setMonthDays} />}
          {frequency !== 'diario' && mode === 'vezes' && (
            <TextField
              label={frequency === 'semanal' ? 'Vezes por semana' : 'Vezes no mês'}
              type="number"
              min={1}
              max={frequency === 'semanal' ? 7 : 31}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              hint={frequency === 'semanal' ? 'Em qualquer dia da semana.' : 'Em qualquer dia do mês.'}
            />
          )}
        </>
      )}
      <RecordSpecEditor value={rec.spec} onChange={rec.setSpec} title={title} />
      <CountsFor kind="rotina" refId={block?.id} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && !occurrence && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(block, 'Atividade excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!block && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!block && <AndOpenButton flow={flow} />}
        <Button type="submit">{block ? 'Salvar' : 'Criar atividade'}</Button>
      </div>
    </form>
  )
}

/** Dias do mês (1 a 31). Dias 29–31 caem no último dia dos meses mais curtos. */
export function MonthDayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort((a, b) => a - b))
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="field-label mb-1.5">Dias do mês</legend>
      <div className="month-day-picker">
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <button key={d} type="button" className="chip weekday-chip" aria-pressed={value.includes(d)} aria-label={`dia ${d}`} onClick={() => toggle(d)}>
            {d}
          </button>
        ))}
      </div>
      <p className="m-0 mt-1 text-xs text-muted">Dias 29, 30 e 31 caem no último dia nos meses mais curtos.</p>
    </fieldset>
  )
}

/** Só quando a Lua estiver numa destas fases (nenhuma = qualquer fase). */
function MoonPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="field">
      <span className="field-label">Fases da Lua</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fases da Lua">
        {MOON_PHASE_NAMES.map((p) => (
          <button key={p} type="button" className="chip" aria-pressed={value.includes(p)} onClick={() => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])}>
            {p}
          </button>
        ))}
      </div>
      <span className="text-xs text-muted">Nenhuma marcada vale para qualquer fase. Com o dia da semana, as duas condições precisam acontecer juntas.</span>
    </div>
  )
}
