import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { Button, Checkbox, ColorField, Dialog, PillGroup, Segmented, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { BEAUTY_PRODUCT_STATUS_LABELS, BEAUTY_PRODUCT_STATUSES, CALENDAR_VIEWS, DAY_PERIOD_LABELS, PRIORITY_LABELS, TASK_PRIORITIES, type BeautyArea, type BeautyCare, type BeautyCareStep, type BeautyProduct, type BeautyProductStatus, type BeautyTask, type DayPeriod, type RoutineBlock, type RoutineFrequency, type RoutineStep, type Task, type TaskPriority } from '@/domain/entities'
import { AREA_ICONS, areaLabel, CARE_CATEGORIES, careProductIds, currentPack, PRODUCT_CATEGORIES } from '@/domain/beauty'
import { ROOM_COLORS } from '@/domain/house'
import { dateShort, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { MonthDayPicker } from '../routine/RoutineDialog'
import { PhotoField } from '../explore/PhotoField'
import type { Beauty } from './useBeauty'

const FREQ: { value: RoutineFrequency; label: string }[] = [
  { value: 'diario', label: 'Todo dia' },
  { value: 'semanal', label: 'Toda semana' },
  { value: 'mensal', label: 'Todo mês' },
]
const HHMM = /^\d{2}:\d{2}$/
const ISO = /^\d{4}-\d{2}-\d{2}$/
const ACCENT = 'var(--v-pillar-beleza, #c23e74)'

function Err({ msg }: { msg: string | null }) {
  return msg ? (
    <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
      {msg}
    </p>
  ) : null
}

function Actions({ onCancel, submit, onDelete, deleteLabel = 'Excluir' }: { onCancel: () => void; submit: string; onDelete?: () => void; deleteLabel?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {onDelete && (
        <Button variant="ghost" className="mr-auto" onClick={onDelete}>
          {deleteLabel}
        </Button>
      )}
      <Button variant="secondary" onClick={onCancel}>
        Cancelar
      </Button>
      <Button type="submit">{submit}</Button>
    </div>
  )
}

const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : null)
const areaOptions = (b: Beauty) => [{ value: '', label: 'Sem área' }, ...b.areas.map((a) => ({ value: a.id, label: areaLabel(a) }))]

/* ---------- Área ---------- */

/** Criar ou editar uma área (nome, ícone, cor). Ao excluir, pergunta para onde vão as coisas dela. */
export function AreaDialog({ beauty, area, creating, onOpenChange }: { beauty: Beauty; area: BeautyArea | null; creating: boolean; onOpenChange: (o: boolean) => void }) {
  const open = !!area || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={area ? 'Editar área' : 'Nova área'} eyebrow="Beleza" accent={ACCENT}>
      {open && <AreaForm key={area?.id ?? 'nova'} beauty={beauty} area={area} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function AreaForm({ beauty, area, onDone }: { beauty: Beauty; area: BeautyArea | null; onDone: () => void }) {
  const insert = useInsert('beauty_areas')
  const update = useUpdate('beauty_areas')
  const [name, setName] = useState(area?.name ?? '')
  const [icon, setIcon] = useState(area?.icon ?? '✨')
  const [color, setColor] = useState<string | null>(area?.color ?? null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [moveTo, setMoveTo] = useState('')
  const inside = area ? beauty.cares.filter((c) => c.areaId === area.id).length + beauty.tasks.filter((t) => t.areaId === area.id).length + beauty.products.filter((p) => p.areaId === area.id).length + beauty.loose.filter((t) => t.beautyAreaId === area.id).length : 0

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (deleting && area) {
      beauty.deleteArea(area, moveTo || null)
      return onDone()
    }
    const n = name.trim()
    if (!n) return setError('Dê um nome à área.')
    if (area) update.mutate({ id: area.id, patch: { name: n, icon, color } })
    else insert.mutate({ name: n, icon, color, position: Date.now() })
    onDone()
  }

  if (deleting && area) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-3">
        <p className="m-0 text-sm">
          {inside ? `“${area.name}” tem ${inside} ${inside === 1 ? 'coisa' : 'coisas'} (cuidados, tarefas e produtos). Para onde elas vão? Nada é apagado junto.` : `Excluir “${area.name}”? Ela não tem nada dentro.`}
        </p>
        {inside > 0 && <SelectField label="Levar para" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} options={[{ value: '', label: 'Sem área' }, ...beauty.areas.filter((a) => a.id !== area.id).map((a) => ({ value: a.id, label: areaLabel(a) }))]} />}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(false)}>
            Voltar
          </Button>
          <Button type="submit">Excluir área</Button>
        </div>
      </form>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome da área" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus required />
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1.5">Ícone</legend>
        <PillGroup active={icon} className="flex flex-wrap gap-1.5">
          {AREA_ICONS.map((i) => (
            <button key={i} type="button" className="chip room-icon-chip" aria-pressed={icon === i} aria-label={`Ícone ${i}`} onClick={() => setIcon(i)}>
              {i}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1.5">Cor</legend>
        <ColorField label="Cor da área" value={color} onChange={setColor} colors={ROOM_COLORS} allowNone />
      </fieldset>
      <Err msg={error} />
      <Actions onCancel={onDone} submit={area ? 'Salvar' : 'Criar área'} onDelete={area ? () => setDeleting(true) : undefined} deleteLabel="Excluir área" />
    </form>
  )
}

/* ---------- Tarefa ---------- */

export type TaskDraft = { areaId?: string | null; careId?: string | null; once?: boolean }

/**
 * Tarefa de beleza. "Repete": como as tarefas da Casa, vira uma atividade da Rotina (Calendário e check).
 * "Uma vez só": vira uma pendência de Beleza (aparece em Pendências). A tarefa aponta para o cuidado; não copia nada dele.
 */
export function BeautyTaskDialog({ beauty, task, loose, draft, onOpenChange }: { beauty: Beauty; task: BeautyTask | null; loose: Task | null; draft: TaskDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!task || !!loose || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={task?.title ?? loose?.title ?? 'Nova tarefa de beleza'} eyebrow="Tarefas de beleza" accent={ACCENT}>
      {open && <TaskForm key={task?.id ?? loose?.id ?? 'nova'} beauty={beauty} task={task} loose={loose} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function TaskForm({ beauty, task, loose, draft, onDone }: { beauty: Beauty; task: BeautyTask | null; loose: Task | null; draft: TaskDraft; onDone: () => void }) {
  const insertLoose = useInsert('tasks')
  const updateLoose = useUpdate('tasks')
  const removeLoose = useRemove('tasks')
  const editing = !!task || !!loose
  const [kind, setKind] = useState<'repete' | 'uma'>(loose || draft.once ? 'uma' : 'repete')
  const firstCare = beauty.careOf(task?.careId ?? loose?.beautyCareId ?? draft.careId)
  const [careId, setCareId] = useState(firstCare?.id ?? '')
  const [title, setTitle] = useState(task?.title ?? loose?.title ?? firstCare?.title ?? '')
  const [areaId, setAreaId] = useState(task?.areaId ?? loose?.beautyAreaId ?? draft.areaId ?? firstCare?.areaId ?? '')
  const [priority, setPriority] = useState<string>(task?.priority ?? loose?.priority ?? '')
  const [frequency, setFrequency] = useState<RoutineFrequency>(task?.frequency ?? 'semanal')
  const [weekdays, setWeekdays] = useState<number[]>(task?.weekdays ?? [])
  const [monthDays, setMonthDays] = useState<number[]>(task?.monthDays ?? [])
  const [when, setWhen] = useState<'horario' | DayPeriod | 'livre'>(task?.timeOfDay ? 'horario' : (task?.period ?? 'livre'))
  const [time, setTime] = useState(task?.timeOfDay ?? loose?.dueTime ?? '')
  const [date, setDate] = useState(loose?.dueDate ?? '')
  const [perDay, setPerDay] = useState(String(task?.timesPerDay ?? 1))
  const [minutes, setMinutes] = useState(String(task?.minutes ?? loose?.minutes ?? firstCare?.minutes ?? ''))
  const [description, setDescription] = useState(task?.description ?? '')
  const [notes, setNotes] = useState(task?.notes ?? loose?.notes ?? '')
  const [onRoutine, setOnRoutine] = useState(task ? beauty.inRoutine(task) : true)
  const [error, setError] = useState<string | null>(null)
  const care = beauty.careOf(careId)

  const pickCare = (id: string) => {
    setCareId(id)
    const c = beauty.careOf(id)
    if (!c) return
    if (!title.trim()) setTitle(c.title)
    if (!areaId && c.areaId) setAreaId(c.areaId)
    if (!minutes && c.minutes) setMinutes(String(c.minutes))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à tarefa (ou escolha um cuidado).')
    const n = num(minutes)
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 1440)) return setError('A duração precisa ser um número de minutos (0 a 1440).')
    if (kind === 'uma') {
      if (date && !ISO.test(date)) return setError('Escolha a data.')
      const data = { title: t, notes: notes.trim() || null, priority: (priority || null) as TaskPriority | null, dueDate: date || null, dueTime: date && HHMM.test(time) ? time : null, beautyAreaId: areaId || null, beautyCareId: careId || null, minutes: n }
      if (loose) updateLoose.mutate({ id: loose.id, patch: data })
      else insertLoose.mutate({ ...data, area: 'beleza', pillar: 'beleza', status: 'pendente', recurrence: null, views: [...CALENDAR_VIEWS], completedAt: null, position: Date.now() })
      return onDone()
    }
    const useTime = (frequency === 'diario' ? when === 'horario' : !!time) && HHMM.test(time)
    if (frequency === 'diario' && when === 'horario' && !HHMM.test(time)) return setError('Escolha o horário.')
    const times = Number(perDay || '1')
    if (!Number.isInteger(times) || times < 1 || times > 12) return setError('Vezes no dia: um número de 1 a 12.')
    beauty.saveTask(
      task?.id ?? null,
      {
        title: t,
        areaId: areaId || null,
        careId: careId || null,
        frequency,
        weekdays: frequency === 'semanal' ? weekdays : [],
        monthDays: frequency === 'mensal' ? monthDays : [],
        timeOfDay: useTime ? time : null,
        period: frequency === 'diario' && when !== 'horario' && when !== 'livre' ? when : null,
        minutes: n,
        timesPerDay: times,
        priority: (priority || null) as TaskPriority | null,
        description: description.trim() || null,
        notes: notes.trim() || null,
        position: task?.position ?? Date.now(),
      },
      onRoutine,
    )
    onDone()
  }

  const careOptions = [{ value: '', label: 'Nenhum (só um nome)' }, ...beauty.cares.map((c) => ({ value: c.id, label: c.title }))]
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {!editing && <Segmented label="Tipo de tarefa" value={kind} onChange={setKind} options={[{ value: 'repete', label: 'Repete' }, { value: 'uma', label: 'Uma vez só' }]} />}
      <SelectField label="Cuidado do catálogo" value={careId} onChange={(e) => pickCare(e.target.value)} options={careOptions} />
      {care && <p className="m-0 -mt-1 text-xs text-muted">As etapas e os produtos vêm de “{care.title}” ({care.steps.length} {care.steps.length === 1 ? 'etapa' : 'etapas'}, {careProductIds(care).length} {careProductIds(care).length === 1 ? 'produto' : 'produtos'}). Mudar o cuidado muda aqui também.</p>}
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus={!editing} />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Área" value={areaId} onChange={(e) => setAreaId(e.target.value)} options={areaOptions(beauty)} />
        <SelectField label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value)} options={[{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((k) => ({ value: k, label: PRIORITY_LABELS[k] }))]} />
      </div>

      {kind === 'uma' ? (
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} hint="Opcional. Aparece em Pendências (Beleza)." />
          <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} hint="Opcional" />
        </div>
      ) : (
        <fieldset className="house-when m-0 flex flex-col gap-2.5 rounded-xl border border-line p-3">
          <legend className="field-label px-1">Quando</legend>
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
          {frequency === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias" hint="Sem nenhum marcado, vale 1 vez na semana, em qualquer dia." />}
          {frequency === 'mensal' && <MonthDayPicker value={monthDays} onChange={setMonthDays} />}
          {frequency !== 'diario' && <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} hint="Opcional" />}
          <TextField label="Vezes no dia" type="number" inputMode="numeric" min={1} max={12} value={perDay} onChange={(e) => setPerDay(e.target.value.replace(/\D/g, '').slice(0, 2))} hint="Ex.: protetor solar 3 vezes. Cada check conta uma vez." />
        </fieldset>
      )}
      {kind === 'repete' && <Toggle checked={onRoutine} onChange={setOnRoutine} label="Na Rotina (aparece no Calendário e recebe o check)" />}
      <TextField label="Duração estimada (minutos)" type="number" min={0} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} hint="Opcional" />
      {kind === 'repete' && <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} hint={care ? 'O passo a passo fica no cuidado; aqui só o que for desta tarefa.' : undefined} />}
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={editing ? 'Salvar' : 'Criar tarefa'}
        onDelete={
          task
            ? () => {
                beauty.deleteTask(task)
                onDone()
              }
            : loose
              ? () => {
                  removeLoose.mutate(loose, 'Tarefa excluída')
                  onDone()
                }
              : undefined
        }
      />
    </form>
  )
}

/* ---------- Cuidado ---------- */

export function CareDialog({ beauty, care, draft, onOpenChange, onSaved }: { beauty: Beauty; care: BeautyCare | null; draft: { areaId?: string | null } | null; onOpenChange: (o: boolean) => void; onSaved?: (id: string) => void }) {
  const open = !!care || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={care ? care.title : 'Novo cuidado'} eyebrow="Catálogo de cuidados" accent={ACCENT}>
      {open && <CareForm key={care?.id ?? 'novo'} beauty={beauty} care={care} draft={draft ?? {}} onDone={() => onOpenChange(false)} onSaved={onSaved} />}
    </Dialog>
  )
}

function CareForm({ beauty, care, draft, onDone, onSaved }: { beauty: Beauty; care: BeautyCare | null; draft: { areaId?: string | null }; onDone: () => void; onSaved?: (id: string) => void }) {
  const [title, setTitle] = useState(care?.title ?? '')
  const [areaId, setAreaId] = useState(care?.areaId ?? draft.areaId ?? '')
  const [category, setCategory] = useState(care?.category ?? '')
  const [description, setDescription] = useState(care?.description ?? '')
  const [steps, setSteps] = useState<BeautyCareStep[]>(care?.steps ?? [])
  const [extra, setExtra] = useState<string[]>(care?.productIds ?? [])
  const [frequency, setFrequency] = useState(care?.frequency ?? '')
  const [minutes, setMinutes] = useState(care?.minutes != null ? String(care.minutes) : '')
  const [application, setApplication] = useState(care?.application ?? '')
  const [photos, setPhotos] = useState<string[]>(care?.photos ?? [])
  const [notes, setNotes] = useState(care?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const productOptions = [{ value: '', label: 'Sem produto' }, ...beauty.products.filter((p) => p.status !== 'descartado').map((p) => ({ value: p.id, label: [p.name, p.brand].filter(Boolean).join(' · ') }))]
  const setStep = (id: string, p: Partial<BeautyCareStep>) => setSteps(steps.map((s) => (s.id === id ? { ...s, ...p } : s)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= steps.length) return
    const next = [...steps]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setSteps(next)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome ao cuidado.')
    const n = num(minutes)
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 1440)) return setError('O tempo precisa ser um número de minutos.')
    const id = beauty.saveCare(care?.id ?? null, {
      title: t,
      areaId: areaId || null,
      category: category.trim() || null,
      description: description.trim() || null,
      steps: steps.filter((s) => s.title.trim() || s.productId).map((s) => ({ id: s.id, title: s.title.trim(), productId: s.productId || null, amount: s.amount?.trim() || null })),
      productIds: extra,
      frequency: frequency.trim() || null,
      minutes: n,
      application: application.trim() || null,
      photos,
      notes: notes.trim() || null,
      favorite: care?.favorite ?? false,
      position: care?.position ?? Date.now(),
    })
    onSaved?.(id)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus={!care} required />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Área" value={areaId} onChange={(e) => setAreaId(e.target.value)} options={areaOptions(beauty)} />
        <TextField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={80} list="beauty-care-cats" />
        <datalist id="beauty-care-cats">
          {CARE_CATEGORIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      <TextArea label="Descrição e finalidade" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="field-label mb-1">Passo a passo</legend>
        {steps.map((s, i) => (
          <div key={s.id} className="beauty-step-edit">
            <span className="beauty-step-n">{i + 1}</span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <input className="input" aria-label={`Etapa ${i + 1}`} placeholder="O que fazer" value={s.title} maxLength={300} onChange={(e) => setStep(s.id, { title: e.target.value })} />
              <div className="flex flex-wrap gap-1.5">
                <select className="input min-w-0 flex-1" aria-label={`Produto da etapa ${i + 1}`} value={s.productId ?? ''} onChange={(e) => setStep(s.id, { productId: e.target.value || null })}>
                  {productOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <input className="input w-36" aria-label={`Quantidade da etapa ${i + 1}`} placeholder="Quantidade" value={s.amount ?? ''} maxLength={120} onChange={(e) => setStep(s.id, { amount: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-col">
              <button type="button" className="icon-btn" aria-label={`Subir a etapa ${i + 1}`} onClick={() => move(i, -1)} disabled={i === 0}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" className="icon-btn" aria-label={`Descer a etapa ${i + 1}`} onClick={() => move(i, 1)} disabled={i === steps.length - 1}>
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
            <button type="button" className="icon-btn" aria-label={`Tirar a etapa ${i + 1}`} onClick={() => setSteps(steps.filter((x) => x.id !== s.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setSteps([...steps, { id: newId().slice(0, 8), title: '' }])}>
          <Plus /> Etapa
        </Button>
        {!beauty.products.length && <p className="m-0 text-xs text-muted">Os produtos das etapas vêm de Produtos: cadastre lá e escolha aqui, sem digitar de novo.</p>}
      </fieldset>

      {beauty.products.length > 0 && (
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="field-label mb-1">Outros produtos usados</legend>
          <div className="flex flex-wrap gap-1.5">
            {beauty.products
              .filter((p) => p.status !== 'descartado' || extra.includes(p.id))
              .map((p) => (
                <button key={p.id} type="button" className="chip" aria-pressed={extra.includes(p.id)} onClick={() => setExtra(extra.includes(p.id) ? extra.filter((x) => x !== p.id) : [...extra, p.id])}>
                  {p.name}
                </button>
              ))}
          </div>
        </fieldset>
      )}

      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Frequência recomendada" value={frequency} onChange={(e) => setFrequency(e.target.value)} maxLength={120} placeholder="ex.: 1 vez na semana" />
        <TextField label="Tempo (minutos)" type="number" min={0} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </div>
      <TextArea label="Observações de aplicação" value={application} onChange={(e) => setApplication(e.target.value)} maxLength={2000} hint="Quantidade, jeito de aplicar, o que evitar." />
      <PhotoField label="Fotos" value={photos} onChange={setPhotos} folder="beleza" max={12} />
      <TextArea label="Anotações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={care ? 'Salvar' : 'Criar cuidado'}
        onDelete={
          care
            ? () => {
                beauty.deleteCare(care)
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/* ---------- Produto ---------- */

export function ProductDialog({ beauty, product, draft, onOpenChange }: { beauty: Beauty; product: BeautyProduct | null; draft: { areaId?: string | null; status?: BeautyProductStatus } | null; onOpenChange: (o: boolean) => void }) {
  const open = !!product || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={product ? product.name : 'Novo produto'} eyebrow="Produtos de beleza" accent={ACCENT}>
      {open && <ProductForm key={product?.id ?? 'novo'} beauty={beauty} product={product} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function ProductForm({ beauty, product, draft, onDone }: { beauty: Beauty; product: BeautyProduct | null; draft: { areaId?: string | null; status?: BeautyProductStatus }; onDone: () => void }) {
  const insert = useInsert('beauty_products')
  const update = useUpdate('beauty_products')
  const remove = useRemove('beauty_products')
  const insertPack = useInsert('beauty_packs')
  const [name, setName] = useState(product?.name ?? '')
  const [brand, setBrand] = useState(product?.brand ?? '')
  const [category, setCategory] = useState(product?.category ?? '')
  const [areaId, setAreaId] = useState(product?.areaId ?? draft.areaId ?? '')
  const [photo, setPhoto] = useState<string[]>(product?.photo ? [product.photo] : [])
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : '')
  const [store, setStore] = useState(product?.store ?? '')
  const [url, setUrl] = useState(product?.url ?? '')
  const [size, setSize] = useState(product?.size ?? '')
  const [status, setStatus] = useState<BeautyProductStatus>(product?.status ?? draft.status ?? 'em_uso')
  const [yieldUses, setYieldUses] = useState(product?.yieldUses != null ? String(product.yieldUses) : '')
  const [rating, setRating] = useState(product?.rating ?? 0)
  const [notes, setNotes] = useState(product?.notes ?? '')
  // só ao criar: a embalagem que ela já tem
  const [boughtOn, setBoughtOn] = useState('')
  const [openedOn, setOpenedOn] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao produto.')
    const p = num(price)
    if (p !== null && (Number.isNaN(p) || p < 0)) return setError('O preço precisa ser um número.')
    const y = num(yieldUses)
    if (y !== null && (!Number.isInteger(y) || y < 1)) return setError('“Rende” precisa ser um número inteiro de usos.')
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) return setError('O link precisa começar com http:// ou https://')
    const data = { name: n, brand: brand.trim() || null, category: category.trim() || null, areaId: areaId || null, photo: photo[0] ?? null, price: p, store: store.trim() || null, url: url.trim() || null, size: size.trim() || null, status, yieldUses: y, rating: rating || null, notes: notes.trim() || null }
    if (product) update.mutate({ id: product.id, patch: data })
    else {
      const id = insert.mutate({ ...data, favorite: false, position: Date.now() })
      // a embalagem que ela já tem (só com as datas que ela disse)
      if (status !== 'quero' && (boughtOn || openedOn)) insertPack.mutate({ productId: id, price: p, boughtOn: boughtOn || null, store: store.trim() || null, size: size.trim() || null, openedOn: openedOn || null, finishedOn: null, notes: null })
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus={!product} required />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Marca" value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={120} />
        <TextField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={80} list="beauty-prod-cats" />
        <datalist id="beauty-prod-cats">
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <SelectField label="Área" value={areaId} onChange={(e) => setAreaId(e.target.value)} options={areaOptions(beauty)} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as BeautyProductStatus)} options={BEAUTY_PRODUCT_STATUSES.map((k) => ({ value: k, label: BEAUTY_PRODUCT_STATUS_LABELS[k] }))} />
      </div>
      {status === 'quero' && <p className="m-0 -mt-1 text-xs text-muted">“Quero comprar” aparece também na Wishlist (Beleza), sem criar outro registro.</p>}
      <PhotoField label="Foto" value={photo} onChange={setPhoto} folder="beleza" max={1} />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        <TextField label="Preço (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        <TextField label="Tamanho" value={size} onChange={(e) => setSize(e.target.value)} maxLength={60} placeholder="ex.: 300 ml" />
        <TextField label="Loja" value={store} onChange={(e) => setStore(e.target.value)} maxLength={120} />
      </div>
      <TextField label="Link" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://" />
      {!product && status !== 'quero' && (
        <fieldset className="m-0 grid grid-cols-1 gap-3 rounded-xl border border-line p-3 tablet:grid-cols-2">
          <legend className="field-label px-1">A embalagem que você tem (opcional)</legend>
          <TextField label="Data da compra" type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} />
          <TextField label="Comecei a usar em" type="date" value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} />
        </fieldset>
      )}
      <TextField label="Rende quantos usos?" type="number" min={1} value={yieldUses} onChange={(e) => setYieldUses(e.target.value)} hint="Opcional. Usado na previsão até uma embalagem terminar; depois vale a média das embalagens." />
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1">Avaliação</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Avaliação">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} de 5`} className={`beauty-star${n <= rating ? ' is-on' : ''}`} onClick={() => setRating(rating === n ? 0 : n)}>
              ★
            </button>
          ))}
        </div>
      </fieldset>
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={product ? 'Salvar' : 'Criar produto'}
        onDelete={
          product
            ? () => {
                remove.mutate(product, 'Produto excluído')
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/* ---------- Embalagem nova (reposição) ---------- */

export function PackDialog({ beauty, product, onOpenChange }: { beauty: Beauty; product: BeautyProduct | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!product} onOpenChange={onOpenChange} title="Nova embalagem" eyebrow={product?.name} accent={ACCENT}>
      {product && <PackForm key={product.id} beauty={beauty} product={product} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function PackForm({ beauty, product, onDone }: { beauty: Beauty; product: BeautyProduct; onDone: () => void }) {
  const today = todayISO()
  const prev = currentPack(beauty.packs.filter((k) => k.productId === product.id))
  const [price, setPrice] = useState(product.price != null ? String(product.price) : '')
  const [boughtOn, setBoughtOn] = useState(today)
  const [store, setStore] = useState(product.store ?? '')
  const [size, setSize] = useState(product.size ?? '')
  const [openNow, setOpenNow] = useState(!prev)
  const [openedOn, setOpenedOn] = useState(today)
  const [finishPrev, setFinishPrev] = useState(!!prev)
  const [finishedOn, setFinishedOn] = useState(today)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const p = num(price)
    if (p !== null && (Number.isNaN(p) || p < 0)) return setError('O preço precisa ser um número.')
    if (boughtOn && !ISO.test(boughtOn)) return setError('Escolha a data da compra.')
    beauty.addPack(product, { productId: product.id, price: p, boughtOn: boughtOn || null, store: store.trim() || null, size: size.trim() || null, openedOn: openNow && ISO.test(openedOn) ? openedOn : null, finishedOn: null, notes: notes.trim() || null }, prev && finishPrev && ISO.test(finishedOn) ? finishedOn : null)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Data da compra" type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} />
        <TextField label="Preço (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        <TextField label="Loja" value={store} onChange={(e) => setStore(e.target.value)} maxLength={120} />
        <TextField label="Tamanho" value={size} onChange={(e) => setSize(e.target.value)} maxLength={60} />
      </div>
      {prev && (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <Toggle checked={finishPrev} onChange={setFinishPrev} label={`A embalagem anterior${prev.openedOn ? ` (aberta em ${dateShort(prev.openedOn)})` : ''} acabou`} />
          {finishPrev && <TextField label="Acabou em" type="date" value={finishedOn} onChange={(e) => setFinishedOn(e.target.value)} />}
        </div>
      )}
      <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
        <Toggle checked={openNow} onChange={setOpenNow} label="Já comecei a usar a nova" />
        {openNow ? <TextField label="Comecei em" type="date" value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} /> : <p className="m-0 text-xs text-muted">Sem problema: o primeiro uso registrado marca a abertura.</p>}
      </div>
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      <Err msg={error} />
      <Actions onCancel={onDone} submit="Guardar embalagem" />
    </form>
  )
}

/* ---------- Registrar uso (à mão) ---------- */

export function UseDialog({ beauty, product, onOpenChange }: { beauty: Beauty; product: BeautyProduct | null; onOpenChange: (o: boolean) => void }) {
  const [date, setDate] = useState(todayISO())
  return (
    <Dialog open={!!product} onOpenChange={onOpenChange} title="Registrar uso" eyebrow={product?.name} accent={ACCENT}>
      {product && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!ISO.test(date)) return
            beauty.registerUses([product.id], date)
            onOpenChange(false)
          }}
        >
          <TextField label="Data do uso" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
          <Actions onCancel={() => onOpenChange(false)} submit="Registrar" />
        </form>
      )}
    </Dialog>
  )
}

/* ---------- Resultado de um cuidado ---------- */

export function CareLogDialog({ care, onOpenChange }: { care: BeautyCare | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!care} onOpenChange={onOpenChange} title="Anotar resultado" eyebrow={care?.title} accent={ACCENT}>
      {care && <CareLogForm key={care.id} care={care} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function CareLogForm({ care, onDone }: { care: BeautyCare; onDone: () => void }) {
  const insert = useInsert('beauty_care_logs')
  const [date, setDate] = useState(todayISO())
  const [rating, setRating] = useState(0)
  const [note, setNote] = useState('')
  const [photos, setPhotos] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ISO.test(date)) return setError('Escolha a data.')
        if (!note.trim() && !rating && !photos.length) return setError('Escreva como ficou, dê uma nota ou ponha uma foto.')
        insert.mutate({ careId: care.id, date, note: note.trim() || null, rating: rating || null, photos })
        onDone()
      }}
    >
      <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1">Como ficou</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Como ficou">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} de 5`} className={`beauty-star${n <= rating ? ' is-on' : ''}`} onClick={() => setRating(rating === n ? 0 : n)}>
              ★
            </button>
          ))}
        </div>
      </fieldset>
      <TextArea label="Observações do resultado" value={note} onChange={(e) => setNote(e.target.value)} maxLength={4000} />
      <PhotoField label="Fotos" value={photos} onChange={setPhotos} folder="beleza" max={8} />
      <Err msg={error} />
      <Actions onCancel={onDone} submit="Guardar resultado" />
    </form>
  )
}

/* ---------- Rotina de beleza ---------- */

/**
 * Rotina de beleza: uma atividade da Rotina com o pilar Beleza, com as etapas em ordem.
 * Cada etapa é um cuidado do catálogo (os produtos vêm dele) ou um passo solto.
 */
export function BeautyRoutineDialog({ beauty, routine, draft, onOpenChange }: { beauty: Beauty; routine: RoutineBlock | null; draft: { careId?: string | null } | null; onOpenChange: (o: boolean) => void }) {
  const open = !!routine || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={routine ? routine.title : 'Nova rotina de beleza'} eyebrow="Rotinas de beleza" accent={ACCENT}>
      {open && <RoutineForm key={routine?.id ?? 'nova'} beauty={beauty} routine={routine} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function RoutineForm({ beauty, routine, draft, onDone }: { beauty: Beauty; routine: RoutineBlock | null; draft: { careId?: string | null }; onDone: () => void }) {
  const insert = useInsert('routine_blocks')
  const update = useUpdate('routine_blocks')
  const remove = useRemove('routine_blocks')
  const firstCare = beauty.careOf(draft.careId)
  const careStep = (c: BeautyCare): RoutineStep => ({ id: newId().slice(0, 8), title: c.title, careId: c.id, product: careProductIds(c).map((pid) => beauty.products.find((p) => p.id === pid)?.name).filter(Boolean).join(', ') || null, minutes: c.minutes ?? null })
  const [title, setTitle] = useState(routine?.title ?? '')
  const [frequency, setFrequency] = useState<RoutineFrequency>(routine?.frequency ?? 'diario')
  const [weekdays, setWeekdays] = useState<number[]>(routine?.weekdays ?? [])
  const [monthDays, setMonthDays] = useState<number[]>(routine?.monthDays ?? [])
  const [start, setStart] = useState(routine?.startTime ?? '')
  const [end, setEnd] = useState(routine?.endTime ?? '')
  const [steps, setSteps] = useState<RoutineStep[]>(routine?.steps ?? (firstCare ? [careStep(firstCare)] : []))
  const [pick, setPick] = useState('')
  const [error, setError] = useState<string | null>(null)
  const hasMini = !!routine?.steps?.some((s) => s.miniId)

  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= steps.length) return
    const next = [...steps]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setSteps(next)
  }
  const addCare = () => {
    const c = beauty.careOf(pick)
    if (c) setSteps([...steps, careStep(c)])
    setPick('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à rotina.')
    if (start && !HHMM.test(start)) return setError('Horário inválido.')
    if (end && start && end <= start) return setError('O fim precisa ser depois do início.')
    const clean = steps.filter((s) => s.title.trim() || s.miniId).map((s) => ({ ...s, title: s.title.trim() }))
    const data = {
      title: t,
      frequency,
      weekdays: frequency === 'semanal' ? weekdays : [],
      monthDays: frequency === 'mensal' ? monthDays : [],
      target: (frequency === 'semanal' && !weekdays.length) || (frequency === 'mensal' && !monthDays.length) ? 1 : null,
      startTime: start || null,
      endTime: start && end ? end : null,
      steps: clean,
      pillar: 'beleza' as const,
    }
    if (routine) update.mutate({ id: routine.id, patch: data })
    else insert.mutate({ ...data, spiritual: false, exdates: [], position: Date.now() })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus={!routine} placeholder="ex.: Skincare da noite" />
      <fieldset className="house-when m-0 flex flex-col gap-2.5 rounded-xl border border-line p-3">
        <legend className="field-label px-1">Quando</legend>
        <Segmented label="Frequência" value={frequency} onChange={setFrequency} options={FREQ} />
        {frequency === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias" hint="Sem nenhum marcado, vale 1 vez na semana." />}
        {frequency === 'mensal' && <MonthDayPicker value={monthDays} onChange={setMonthDays} />}
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Começa" type="time" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
          <TextField label="Termina" type="time" value={end} onChange={(e) => setEnd(e.target.value)} hint="Opcional" />
        </div>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="field-label mb-1">Etapas, em ordem</legend>
        {steps.map((s, i) => (
          <div key={s.id} className="beauty-step-edit">
            <span className="beauty-step-n">{i + 1}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              {s.careId || s.miniId ? (
                <>
                  <b className="truncate text-sm">{s.title}</b>
                  <span className="truncate text-xs text-muted">{s.miniId ? 'mini rotina' : `cuidado do catálogo${s.product ? ` · ${s.product}` : ''}`}</span>
                </>
              ) : (
                <input className="input" aria-label={`Etapa ${i + 1}`} placeholder="Passo solto" value={s.title} maxLength={200} onChange={(e) => setSteps(steps.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} />
              )}
            </div>
            <div className="flex flex-col">
              <button type="button" className="icon-btn" aria-label={`Subir a etapa ${i + 1}`} onClick={() => move(i, -1)} disabled={i === 0}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" className="icon-btn" aria-label={`Descer a etapa ${i + 1}`} onClick={() => move(i, 1)} disabled={i === steps.length - 1}>
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
            <button type="button" className="icon-btn" aria-label={`Tirar a etapa ${i + 1}`} onClick={() => setSteps(steps.filter((x) => x.id !== s.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {beauty.cares.length > 0 && (
            <>
              <select className="input min-w-0 flex-1" aria-label="Cuidado para pôr na rotina" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Escolher um cuidado…</option>
                {beauty.cares.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <Button variant="secondary" size="sm" onClick={addCare} disabled={!pick}>
                <Plus /> Cuidado
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => setSteps([...steps, { id: newId().slice(0, 8), title: '' }])}>
            <Plus /> Passo solto
          </Button>
        </div>
        {hasMini && <p className="m-0 text-xs text-muted">Esta rotina tem mini rotina: ela continua aparecendo também na Rotina.</p>}
      </fieldset>
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={routine ? 'Salvar' : 'Criar rotina'}
        onDelete={
          routine
            ? () => {
                remove.mutate(routine, 'Rotina excluída')
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/* ---------- A pergunta depois do check ---------- */

/** "Registrar o uso destes produtos?" com os produtos do cuidado já marcados (Registrar / Agora não). */
export function UsePromptForm({ beauty, productIds, onConfirm, onSkip }: { beauty: Beauty; productIds: string[]; onConfirm: (ids: string[]) => void; onSkip: () => void }) {
  const [on, setOn] = useState<string[]>(productIds)
  const list = productIds.map((id) => beauty.products.find((p) => p.id === id)).filter((p): p is BeautyProduct => !!p)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onConfirm(on)
      }}
    >
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Produtos usados">
        {list.map((p) => (
          <li key={p.id} className="beauty-use-row">
            <Checkbox checked={on.includes(p.id)} onChange={(v) => setOn(v ? [...on, p.id] : on.filter((x) => x !== p.id))} label={p.name} />
            <span>{p.name}</span>
            {p.brand && <small className="text-muted">{p.brand}</small>}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" onClick={onSkip}>
          Agora não
        </Button>
        <Button type="submit" disabled={!on.length}>
          Registrar
        </Button>
      </div>
    </form>
  )
}
