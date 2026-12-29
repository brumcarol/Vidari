import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, Dialog, Segmented, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { DAY_PERIOD_LABELS, HOUSE_EFFORT_LABELS, HOUSE_EFFORTS, type DayPeriod, type HouseEffort, type HouseStep, type HouseTask, type RoutineFrequency } from '@/domain/entities'
import { blockOfTask, describeWhen, lastDoneOf, nextDueOf, roomLabel } from '@/domain/house'
import { dayMonth, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { careEmoji } from '@/domain/careEmoji'
import { Icon } from '@/design-system/icons/Icon'
import { IconPicker } from '../settings/DecorPanels'
import { usePreference } from '../prefs/usePreference'
import { TASK_ICONS } from './taskIcons'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { MonthDayPicker } from '../routine/RoutineDialog'
import { RecordSpecEditor, useSpecDraft } from '../records/Records'
import type { House } from './useHouse'
import { StockUsesField } from './StockUses'

const FREQ: { value: RoutineFrequency; label: string }[] = [
  { value: 'diario', label: 'Todo dia' },
  { value: 'semanal', label: 'Toda semana' },
  { value: 'mensal', label: 'Todo mês' },
]
type When = 'horario' | DayPeriod | 'livre'
const HHMM = /^\d{2}:\d{2}$/

export type HouseTaskDraft = { roomId?: string | null; frequency?: RoutineFrequency }

/** Mini página da tarefa da casa: tudo o que ela é e quando é feita. */
export function HouseTaskDialog({ house, task, draft, onOpenChange }: { house: House; task: HouseTask | null; draft: HouseTaskDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!task || !!draft
  const room = task ? house.rooms.find((r) => r.id === task.roomId) : null
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={task ? task.title : 'Nova tarefa da casa'} eyebrow={task ? `${roomLabel(room)} · ${describeWhen(task)}` : 'Catálogo de cômodos'}>
      {open && <Form key={task?.id ?? 'nova'} house={house} task={task} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ house, task, draft, onDone }: { house: House; task: HouseTask | null; draft: HouseTaskDraft; onDone: () => void }) {
  const flow = useCreateFlow('casa')
  const today = todayISO()
  const block = task ? blockOfTask(house.blocks, task.id) : null
  const [title, setTitle] = useState(task?.title ?? '')
  const [roomId, setRoomId] = useState(task?.roomId ?? draft.roomId ?? '')
  const [frequency, setFrequency] = useState<RoutineFrequency>(task?.frequency ?? draft.frequency ?? 'semanal')
  const [weekdays, setWeekdays] = useState<number[]>(task?.weekdays ?? [])
  const [monthDays, setMonthDays] = useState<number[]>(task?.monthDays ?? [])
  const [when, setWhen] = useState<When>(task?.timeOfDay ? 'horario' : (task?.period ?? 'livre'))
  const [time, setTime] = useState(task?.timeOfDay ?? '')
  const [perDay, setPerDay] = useState(String(task?.timesPerDay ?? 1))
  const [perPeriod, setPerPeriod] = useState(String(task?.perPeriod ?? 1))
  const [minutes, setMinutes] = useState(task?.minutes != null ? String(task.minutes) : '')
  const [effort, setEffort] = useState<string>(task?.effort ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [steps, setSteps] = useState<HouseStep[]>(task?.steps ?? [])
  const [products, setProducts] = useState<string[]>(task?.products ?? [])
  const [stockUses, setStockUses] = useState(task?.stockUses ?? [])
  const [product, setProduct] = useState('')
  const [cautions, setCautions] = useState(task?.cautions ?? '')
  const [tips, setTips] = useState(task?.tips ?? '')
  const [onRoutine, setOnRoutine] = useState(task ? !!block : true)
  const [error, setError] = useState<string | null>(null)
  const rec = useSpecDraft('casa', task?.id)
  const icons = usePreference<Record<string, string>>(TASK_ICONS, {})
  const [icon, setIcon] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const shown = icon ?? (task ? icons.value[task.id] : '') ?? ''

  const addProduct = () => {
    const p = product.trim()
    if (p && !products.includes(p)) setProducts([...products, p])
    setProduct('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à tarefa.')
    // diário: horário ou período; semanal e mensal: horário opcional
    const useTime = (frequency === 'diario' ? when === 'horario' : !!time) && HHMM.test(time)
    if (frequency === 'diario' && when === 'horario' && !HHMM.test(time)) return setError('Escolha o horário.')
    const n = minutes.trim() ? Number(minutes) : null
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 1440)) return setError('Os minutos precisam ser um número de 0 a 1440.')
    const times = Number(perDay || '1')
    if (!Number.isInteger(times) || times < 1 || times > 12) return setError('Vezes no dia: um número de 1 a 12.')
    const per = Number(perPeriod || '1')
    if (frequency !== 'diario' && (!Number.isInteger(per) || per < 1 || per > (frequency === 'semanal' ? 7 : 31))) return setError(`Quantas vezes: um número de 1 a ${frequency === 'semanal' ? 7 : 31}.`)
    const days = frequency === 'semanal' ? weekdays : frequency === 'mensal' ? monthDays : []
    const pending = product.trim() && !products.includes(product.trim()) ? [...products, product.trim()] : products
    const savedId = house.saveTask(
      task?.id ?? null,
      {
        title: t,
        roomId: roomId || null,
        frequency,
        weekdays: frequency === 'semanal' ? weekdays : [],
        monthDays: frequency === 'mensal' ? monthDays : [],
        timeOfDay: useTime ? time : null,
        period: frequency === 'diario' && when !== 'horario' && when !== 'livre' ? when : null,
        minutes: n,
        timesPerDay: times,
        perPeriod: frequency === 'diario' ? null : days.length ? Math.max(days.length, per) : per,
        effort: (effort || null) as HouseEffort | null,
        description: description.trim() || null,
        steps: steps.filter((s) => s.title.trim()).map((s) => ({ ...s, title: s.title.trim() })),
        products: pending,
        stockUses,
        cautions: cautions.trim() || null,
        tips: tips.trim() || null,
        position: task?.position ?? Date.now(),
      },
      onRoutine,
    )
    rec.commit(savedId)
    if (icon !== null && savedId) icons.save({ [savedId]: icon })
    if (!task) return flow.after(savedId, onDone, 'Tarefa criada')
    onDone()
  }

  const last = lastDoneOf(block, house.logs)
  const next = nextDueOf(block, today)
  const roomOptions = [{ value: '', label: 'Sem cômodo' }, ...house.rooms.map((r) => ({ value: r.id, label: roomLabel(r) }))]

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Tarefa" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!task} required />
      <div className="flex flex-col gap-2">
        <div className="ti-field">
          <span className="ti-pic" aria-hidden>
            {shown ? <Icon name={shown} /> : careEmoji(title, 'casa')}
          </span>
          <Button variant="secondary" size="sm" aria-expanded={picking} onClick={() => setPicking(!picking)}>
            {picking ? 'Fechar ícones' : 'Escolher ícone'}
          </Button>
          {shown && (
            <Button variant="ghost" size="sm" onClick={() => setIcon('')}>
              Tirar
            </Button>
          )}
        </div>
        {picking && <IconPicker value={shown} color="var(--v-brand)" onPick={setIcon} />}
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Cômodo" value={roomId} onChange={(e) => setRoomId(e.target.value)} options={roomOptions} />
        <SelectField label="Esforço" value={effort} onChange={(e) => setEffort(e.target.value)} options={[{ value: '', label: 'Sem esforço marcado' }, ...HOUSE_EFFORTS.map((k) => ({ value: k, label: HOUSE_EFFORT_LABELS[k] }))]} />
      </div>

      <fieldset className="house-when m-0 flex flex-col gap-2.5 rounded-xl border border-line p-3">
        <legend className="field-label px-1">Quando é feita</legend>
        <Segmented label="Frequência" value={frequency} onChange={setFrequency} options={FREQ} />
        {frequency === 'diario' && (
          <>
            <Segmented
              label="Horário ou período"
              value={when}
              onChange={setWhen}
              options={[
                { value: 'horario', label: 'Horário' },
                { value: 'manha', label: DAY_PERIOD_LABELS.manha },
                { value: 'tarde', label: DAY_PERIOD_LABELS.tarde },
                { value: 'noite', label: DAY_PERIOD_LABELS.noite },
                { value: 'livre', label: 'Qualquer hora' },
              ]}
            />
            {when === 'horario' && <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
          </>
        )}
        {frequency !== 'diario' && (
          <TextField
            label={frequency === 'semanal' ? 'Quantas vezes na semana' : 'Quantas vezes no mês'}
            type="number"
            inputMode="numeric"
            min={1}
            max={frequency === 'semanal' ? 7 : 31}
            value={perPeriod}
            onChange={(e) => setPerPeriod(e.target.value.replace(/\D/g, '').slice(0, 2))}
            hint="Os dias você escolhe em Casa › Montar a rotina (ou marque abaixo)."
          />
        )}
        {frequency === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dia da semana" hint="Sem nenhum marcado, vale o número de vezes acima, em qualquer dia." />}
        {frequency === 'mensal' && <MonthDayPicker value={monthDays} onChange={setMonthDays} />}
        {frequency !== 'diario' && <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} hint="Opcional" />}
        <TextField label="Vezes no dia" type="number" inputMode="numeric" min={1} max={12} value={perDay} onChange={(e) => setPerDay(e.target.value.replace(/\D/g, '').slice(0, 2))} hint="Ex.: lavar a louça 3 vezes. Cada check conta uma vez; fica feita na última." />
      </fieldset>

      <Toggle checked={onRoutine} onChange={setOnRoutine} label="Na Rotina da casa (aparece no Calendário)" />
      {task && block && (
        <p className="m-0 text-xs text-muted">
          Última vez: {last ? dayMonth(last) : 'ainda não'} · próxima: {next ? (next === today ? 'hoje' : dayMonth(next)) : 'sem dia marcado'}
        </p>
      )}

      <TextField label="Tempo (minutos)" type="number" min={0} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} hint="Opcional" />
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />

      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="field-label mb-1">Passo a passo</legend>
        {steps.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2">
            <span className="w-5 text-right text-xs font-semibold text-muted">{i + 1}.</span>
            <input className="input flex-1" aria-label={`Passo ${i + 1}`} value={s.title} maxLength={200} onChange={(e) => setSteps(steps.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} />
            <button type="button" className="icon-btn" aria-label={`Tirar o passo ${i + 1}`} onClick={() => setSteps(steps.filter((x) => x.id !== s.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setSteps([...steps, { id: newId().slice(0, 8), title: '' }])}>
          <Plus /> Passo
        </Button>
      </fieldset>

      <StockUsesField value={stockUses} onChange={setStockUses} />
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="field-label mb-1">Outros produtos (só o nome)</legend>
        {products.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Produtos">
            {products.map((p) => (
              <li key={p}>
                <button type="button" className="chip" aria-label={`Tirar ${p}`} onClick={() => setProducts(products.filter((x) => x !== p))}>
                  {p} ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input
            className="input flex-1"
            aria-label="Novo produto"
            placeholder="ex.: detergente"
            value={product}
            maxLength={120}
            onChange={(e) => setProduct(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addProduct()
              }
            }}
          />
          <Button variant="secondary" size="sm" onClick={addProduct}>
            Pôr
          </Button>
        </div>
      </fieldset>

      <TextArea label="Cuidados" value={cautions} onChange={(e) => setCautions(e.target.value)} maxLength={2000} />
      <TextArea label="Dicas" value={tips} onChange={(e) => setTips(e.target.value)} maxLength={2000} />
      <RecordSpecEditor value={rec.spec} onChange={rec.setSpec} title={title} />

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {task && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              house.deleteTask(task)
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!task && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!task && <AndOpenButton flow={flow} />}
        <Button type="submit">{task ? 'Salvar' : 'Criar tarefa'}</Button>
      </div>
    </form>
  )
}
