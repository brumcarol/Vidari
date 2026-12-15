import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Search, X } from 'lucide-react'
import { Button, Dialog, MoreDetails, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { HEALTH_ITEM_KINDS, HEALTH_STATUSES, type FitExercise, type FitMedia, type FitSession, type FitSessionItem, type HealthItem, type HealthItemKind, type HealthPro, type HealthStatus } from '@/domain/entities'
import { FOCUS_SUGGESTIONS, HEALTH_KIND_LABELS, HEALTH_STATUS_LABELS, MODALITY_SUGGESTIONS, parseNum, PERIODS, prescription, prescriptionLabel, type Specialty } from '@/domain/health'
import { addMonthsISO } from './dates'
import { fold } from '@/lib/search'
import { newId } from '@/lib/id'
import { formatCurrency, todayISO } from '@/lib/format'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { offerExpense } from '../links/ExpenseButton'
import { Actions, Err, FilesField, HEALTH_COLOR, MediaField, MediaView, NoDemo, type HealthData } from './parts'

const ACCENT = HEALTH_COLOR
const HHMM = /^\d{2}:\d{2}$/
const SPEC_COLORS = ['#c2577f', '#4f82c6', '#3f8f6a', '#b0703a', '#8a5fb0', '#c0642c', '#3f8f8f', '#b08415', '#6f8aa8', '#a8506e']
const SPEC_ICONS = ['🩺', '🌸', '🦷', '👁️', '🦴', '🧠', '❤️', '🫁', '🩻', '💊', '🧴', '👂', '🦶', '🧘', '🍎', '🩸']

const money = (s: string) => {
  const n = parseNum(s.replace(/r\$\s?/i, ''))
  return n === null ? null : n
}

/* ================= Especialidade ================= */

export function SpecialtyDialog({ spec, open, onOpenChange, onCreated }: { spec: Specialty | null; open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (key: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={spec ? spec.name : 'Nova especialidade'} eyebrow="Médicos" accent={ACCENT}>
      {open && <SpecialtyForm key={spec?.key ?? 'nova'} spec={spec} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function SpecialtyForm({ spec, onDone, onCreated }: { spec: Specialty | null; onDone: () => void; onCreated?: (key: string) => void }) {
  const insert = useInsert('health_specialties')
  const update = useUpdate('health_specialties')
  const remove = useRemove('health_specialties')
  const rows = useCollection('health_specialties').data
  const [name, setName] = useState(spec?.name ?? '')
  const [color, setColor] = useState(spec?.color ?? SPEC_COLORS[4]!)
  const [icon, setIcon] = useState(spec?.icon ?? '🩺')
  const [error, setError] = useState<string | null>(null)
  const save = (patch: { name?: string; color?: string; icon?: string; hidden?: boolean }) => {
    if (spec?.rowId) update.mutate({ id: spec.rowId, patch })
    else if (spec?.builtin) insert.mutate({ builtinKey: spec.key, name: patch.name ?? spec.name, color: patch.color ?? spec.color, icon: patch.icon ?? spec.icon, hidden: patch.hidden ?? false, position: spec.position })
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome à especialidade.')
    if (spec) save({ name: n, color, icon })
    else {
      const id = insert.mutate({ builtinKey: null, name: n, color, icon, hidden: false, position: Date.now() })
      onCreated?.(id)
    }
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoFocus={!spec} placeholder="ex.: Dermatologista, Endocrinologista, Psiquiatra" />
      <div className="field">
        <span className="field-label">Ícone</span>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Ícone">
          {SPEC_ICONS.map((i) => (
            <button key={i} type="button" role="radio" aria-checked={icon === i} className={`spec-pick${icon === i ? ' is-on' : ''}`} onClick={() => setIcon(i)}>
              {i}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field-label">Cor</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Cor">
          {SPEC_COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} className={`spec-color${color === c ? ' is-on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
      </div>
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={spec ? 'Salvar' : 'Criar especialidade'}
        deleteLabel={spec?.builtin ? 'Esconder' : 'Excluir'}
        onDelete={
          spec
            ? () => {
                if (spec.builtin) {
                  save({ hidden: true })
                  toast({ message: `${spec.name} ficou escondida. Para mostrar de novo, use “Especialidades escondidas”.` })
                } else {
                  const row = rows?.find((r) => r.id === spec.rowId)
                  if (row) remove.mutate(row, 'Especialidade excluída')
                }
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/* ================= Profissional ou clínica ================= */

export function ProDialog({ data, pro, draft, onOpenChange }: { data: HealthData; pro: HealthPro | null; draft: { specialty?: string | null } | null; onOpenChange: (o: boolean) => void }) {
  const open = !!pro || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={pro ? pro.name : 'Novo profissional ou clínica'} eyebrow="Médicos" accent={ACCENT} side>
      {open && <ProForm key={pro?.id ?? 'novo'} data={data} pro={pro} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function ProForm({ data, pro, draft, onDone }: { data: HealthData; pro: HealthPro | null; draft: { specialty?: string | null }; onDone: () => void }) {
  const insert = useInsert('health_pros')
  const update = useUpdate('health_pros')
  const remove = useRemove('health_pros')
  const [f, setF] = useState({
    name: pro?.name ?? '',
    kind: pro?.kind ?? 'profissional',
    specialty: pro?.specialty ?? draft.specialty ?? '',
    register: pro?.register ?? '',
    address: pro?.address ?? '',
    phone: pro?.phone ?? '',
    whatsapp: pro?.whatsapp ?? '',
    email: pro?.email ?? '',
    link: pro?.link ?? '',
    hours: pro?.hours ?? '',
    coverage: pro?.coverage ?? '',
    planName: pro?.planName ?? '',
    price: pro?.price != null ? String(pro.price).replace('.', ',') : '',
    rating: pro?.rating ?? 0,
    notes: pro?.notes ?? '',
  })
  const [files, setFiles] = useState<string[]>(pro?.files ?? [])
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = f.name.trim()
    if (!name) return setError('Escreva o nome.')
    const price = money(f.price)
    if (f.price.trim() && price === null) return setError('O valor da consulta precisa ser um número.')
    const link = f.link.trim()
    if (link && !/^https?:\/\//i.test(link)) return setError('O link precisa começar com http:// ou https://')
    const t = (s: string) => s.trim() || null
    const rec = { name, kind: f.kind as HealthPro['kind'], specialty: f.specialty || null, register: t(f.register), address: t(f.address), phone: t(f.phone), whatsapp: t(f.whatsapp), email: t(f.email), link: link || null, hours: t(f.hours), coverage: (f.coverage || null) as HealthPro['coverage'], planName: t(f.planName), price, rating: f.rating || null, notes: t(f.notes), files }
    if (pro) update.mutate({ id: pro.id, patch: rec })
    else insert.mutate({ ...rec, favorite: false, position: Date.now() })
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={f.name} onChange={set('name')} maxLength={160} required autoFocus={!pro} />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="É" value={f.kind} onChange={set('kind')} options={[{ value: 'profissional', label: 'Profissional' }, { value: 'clinica', label: 'Clínica ou laboratório' }]} />
        <SelectField label="Especialidade" value={f.specialty} onChange={set('specialty')} options={[{ value: '', label: 'Sem especialidade' }, ...data.specialties.map((s) => ({ value: s.key, label: `${s.icon} ${s.name}` }))]} />
        <TextField label="Registro (CRM, CRO…)" value={f.register} onChange={set('register')} maxLength={80} />
        <TextField label="Telefone" value={f.phone} onChange={set('phone')} maxLength={120} inputMode="tel" />
        <TextField label="WhatsApp" value={f.whatsapp} onChange={set('whatsapp')} maxLength={60} inputMode="tel" />
        <TextField label="E-mail" value={f.email} onChange={set('email')} maxLength={200} type="email" />
      </div>
      <TextField label="Endereço ou local" value={f.address} onChange={set('address')} maxLength={400} />
      <TextField label="Site ou link para agendar" value={f.link} onChange={set('link')} maxLength={1000} placeholder="https://" />
      <TextField label="Dias e horários de atendimento" value={f.hours} onChange={set('hours')} maxLength={400} placeholder="ex.: seg a sex, 8h às 18h" />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        <SelectField label="Atendimento" value={f.coverage} onChange={set('coverage')} options={[{ value: '', label: '—' }, { value: 'convenio', label: 'Convênio' }, { value: 'particular', label: 'Particular' }, { value: 'ambos', label: 'Convênio e particular' }]} />
        <TextField label="Qual convênio" value={f.planName} onChange={set('planName')} maxLength={120} />
        <TextField label="Valor da consulta (R$)" value={f.price} onChange={set('price')} inputMode="decimal" />
      </div>
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1">Sua nota para o atendimento</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Nota">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={f.rating === n} aria-label={`${n} de 5`} className={`beauty-star${n <= f.rating ? ' is-on' : ''}`} onClick={() => setF({ ...f, rating: f.rating === n ? 0 : n })}>
              ★
            </button>
          ))}
        </div>
      </fieldset>
      <TextArea label="Observações" value={f.notes} onChange={set('notes')} maxLength={4000} />
      <FilesField label="Fotos e documentos" value={files} onChange={setFiles} folder="saude" />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={pro ? 'Salvar' : 'Cadastrar'}
        onDelete={
          pro
            ? () => {
                remove.mutate(pro, 'Profissional excluído')
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/* ================= Consulta, exame ou procedimento ================= */

export type HealthItemDraft = { specialty?: string | null; proId?: string | null; kind?: HealthItemKind; status?: HealthStatus; name?: string; returnOf?: HealthItem }

export function HealthItemDialog({ data, item, draft, onOpenChange }: { data: HealthData; item: HealthItem | null; draft: HealthItemDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!item || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? item.name : 'Nova consulta, exame ou procedimento'} eyebrow="Médicos" accent={ACCENT} side>
      {open && <HealthItemForm key={item?.id ?? 'novo'} data={data} item={item} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function HealthItemForm({ data, item, draft, onDone }: { data: HealthData; item: HealthItem | null; draft: HealthItemDraft; onDone: () => void }) {
  const insert = useInsert('health_items')
  const update = useUpdate('health_items')
  const remove = useRemove('health_items')
  const base = draft.returnOf
  const [f, setF] = useState({
    kind: (item?.kind ?? draft.kind ?? (base ? 'retorno' : 'consulta')) as HealthItemKind,
    name: item?.name ?? draft.name ?? (base ? `Retorno: ${base.name}` : ''),
    specialty: item?.specialty ?? draft.specialty ?? base?.specialty ?? '',
    proId: item?.proId ?? draft.proId ?? base?.proId ?? '',
    status: (item?.status ?? draft.status ?? 'preciso_agendar') as HealthStatus,
    description: item?.description ?? '',
    reason: item?.reason ?? '',
    prep: item?.prep ?? '',
    result: item?.result ?? '',
    date: item?.date ?? (base?.returnOn ?? ''),
    time: item?.time ?? '',
    deadline: item?.deadline ?? '',
    place: item?.place ?? base?.place ?? '',
    coverage: item?.coverage ?? '',
    estimated: item?.estimated != null ? String(item.estimated).replace('.', ',') : '',
    paid: item?.paid != null ? String(item.paid).replace('.', ',') : '',
    returnOn: item?.returnOn ?? '',
    repeatMonths: item?.repeatMonths ? String(item.repeatMonths) : '',
    notes: item?.notes ?? '',
  })
  const [files, setFiles] = useState<string[]>(item?.files ?? [])
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const pros = data.pros.filter((p) => !f.specialty || !p.specialty || p.specialty === f.specialty)
  const pickPro = (id: string) => {
    const p = data.pros.find((x) => x.id === id)
    setF({ ...f, proId: id, specialty: f.specialty || p?.specialty || '', place: f.place || p?.address || '', estimated: f.estimated || (p?.price != null ? String(p.price).replace('.', ',') : '') })
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = f.name.trim()
    if (!name) return setError('Dê um nome (ex.: Limpeza, Ultrassom, Consulta de rotina).')
    if (f.time && !HHMM.test(f.time)) return setError('O horário precisa ser no formato 14:30.')
    const estimated = money(f.estimated)
    const paid = money(f.paid)
    if ((f.estimated.trim() && estimated === null) || (f.paid.trim() && paid === null)) return setError('Os valores precisam ser números.')
    const rep = f.repeatMonths.trim() ? Number(f.repeatMonths) : null
    if (rep !== null && (!Number.isInteger(rep) || rep < 1 || rep > 120)) return setError('“Repetir a cada” precisa ser um número de meses (1 a 120).')
    const t = (s: string) => s.trim() || null
    // ao marcar como realizado sem data: vale hoje
    const date = f.date || (f.status === 'realizado' ? todayISO() : null)
    const rec = { kind: f.kind, name, specialty: f.specialty || null, proId: f.proId || null, status: f.status, description: t(f.description), reason: t(f.reason), prep: t(f.prep), result: t(f.result), date, time: f.time || null, deadline: f.deadline || null, place: t(f.place), coverage: (f.coverage || null) as HealthItem['coverage'], estimated, paid, returnOn: f.returnOn || null, repeatMonths: rep, notes: t(f.notes), files }
    const becameDone = f.status === 'realizado' && item?.status !== 'realizado'
    let id = item?.id
    if (item) update.mutate({ id: item.id, patch: rec })
    else id = insert.mutate({ ...rec, position: Date.now() })
    if (becameDone && id) afterDone({ ...rec, id }, data, insert.mutate)
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Tipo" value={f.kind} onChange={set('kind')} options={HEALTH_ITEM_KINDS.map((k) => ({ value: k, label: HEALTH_KIND_LABELS[k] }))} />
        <SelectField label="Situação" value={f.status} onChange={set('status')} options={HEALTH_STATUSES.map((k) => ({ value: k, label: HEALTH_STATUS_LABELS[k] }))} />
      </div>
      <TextField label="Nome" value={f.name} onChange={set('name')} maxLength={200} required autoFocus={!item} placeholder="ex.: Consulta de rotina, Ultrassom, Limpeza, Clareamento" />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Especialidade" value={f.specialty} onChange={set('specialty')} options={[{ value: '', label: 'Sem especialidade' }, ...data.specialties.map((s) => ({ value: s.key, label: `${s.icon} ${s.name}` }))]} />
        <SelectField label="Profissional ou clínica" value={f.proId} onChange={(e) => pickPro(e.target.value)} options={[{ value: '', label: 'Nenhum' }, ...pros.map((p) => ({ value: p.id, label: p.name }))]} />
        <TextField label={f.status === 'realizado' ? 'Data em que foi feito' : 'Data marcada'} type="date" value={f.date} onChange={set('date')} />
        <TextField label="Horário" type="time" value={f.time} onChange={set('time')} />
        <TextField label="Prazo (fazer até)" type="date" value={f.deadline} onChange={set('deadline')} />
        <SelectField label="Pelo" value={f.coverage} onChange={set('coverage')} options={[{ value: '', label: '—' }, { value: 'convenio', label: 'Convênio' }, { value: 'particular', label: 'Particular' }]} />
        <TextField label="Valor estimado (R$)" value={f.estimated} onChange={set('estimated')} inputMode="decimal" />
        <TextField label="Valor pago (R$)" value={f.paid} onChange={set('paid')} inputMode="decimal" />
      </div>
      <TextField label="Local" value={f.place} onChange={set('place')} maxLength={400} />
      <TextArea label="Descrição" value={f.description} onChange={set('description')} maxLength={4000} />
      <MoreDetails summary="Motivo, preparo, resultado e retorno" filled={!!(f.reason || f.prep || f.result || f.returnOn || f.repeatMonths)}>
        <TextArea label="Motivo ou sintomas" value={f.reason} onChange={set('reason')} maxLength={4000} />
        <TextArea label="Preparo (jejum, pedido médico, levar exames…)" value={f.prep} onChange={set('prep')} maxLength={4000} />
        <TextArea label="Resultado, diagnóstico ou orientações" value={f.result} onChange={set('result')} maxLength={8000} />
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          <TextField label="Retorno em" type="date" value={f.returnOn} onChange={set('returnOn')} />
          <TextField label="Repetir a cada (meses)" type="number" min={1} max={120} value={f.repeatMonths} onChange={set('repeatMonths')} hint="Ao marcar como realizado, o app oferece criar o próximo." />
        </div>
      </MoreDetails>
      <TextArea label="Observações" value={f.notes} onChange={set('notes')} maxLength={4000} />
      <FilesField label="Fotos e documentos (pedidos, laudos, receitas)" value={files} onChange={setFiles} folder="saude" />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={item ? 'Salvar' : 'Criar'}
        onDelete={
          item
            ? () => {
                remove.mutate(item, 'Excluído')
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/**
 * Depois de marcar como realizado: oferece lançar o valor pago em Finanças (ela confirma)
 * e, com “repetir a cada”, cria o próximo como “preciso agendar” com prazo (com um aviso para desfazer).
 */
export function afterDone(rec: Omit<HealthItem, 'createdAt' | 'updatedAt' | 'position'>, data: HealthData, insertItem: ReturnType<typeof useInsert<'health_items'>>['mutate']) {
  const pro = data.pros.find((p) => p.id === rec.proId)
  const spec = data.specialties.find((s) => s.key === rec.specialty)
  offerExpense(`${rec.name}: realizado${rec.paid ? ` (${formatCurrency(rec.paid)})` : ''}.`, { description: [rec.name, pro?.name ?? spec?.name].filter(Boolean).join(' · '), amount: rec.paid, kind: 'saude', from: { type: 'consulta', id: rec.id } })
  if (rec.repeatMonths) {
    const due = addMonthsISO(rec.date ?? todayISO(), rec.repeatMonths)
    window.setTimeout(
      () =>
        toast({
          message: `Repetir a cada ${rec.repeatMonths} ${rec.repeatMonths === 1 ? 'mês' : 'meses'}: criar o próximo (prazo ${due.split('-').reverse().join('/')})?`,
          action: { label: 'Criar o próximo', onClick: () => insertItem({ kind: rec.kind === 'retorno' ? 'consulta' : rec.kind, name: rec.name, specialty: rec.specialty, proId: rec.proId, status: 'preciso_agendar', description: rec.description ?? null, reason: null, prep: rec.prep ?? null, result: null, date: null, time: null, deadline: due, place: rec.place ?? null, coverage: rec.coverage ?? null, estimated: rec.paid ?? rec.estimated ?? null, paid: null, returnOn: null, repeatMonths: rec.repeatMonths, notes: null, files: [], position: Date.now() }) },
        }),
      600,
    )
  }
}

/* ================= Exercício ================= */

export function ExerciseDialog({ exercise, draft, onOpenChange, onCreated }: { exercise: FitExercise | null; draft: { modality?: string | null; name?: string } | null; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const open = !!exercise || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={exercise ? exercise.name : 'Novo exercício'} eyebrow="Treinos · exercício" accent={ACCENT} side>
      {open && <ExerciseForm key={exercise?.id ?? 'novo'} exercise={exercise} draft={draft ?? {}} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function ExerciseForm({ exercise, draft, onDone, onCreated }: { exercise: FitExercise | null; draft: { modality?: string | null; name?: string }; onDone: () => void; onCreated?: (id: string) => void }) {
  const insert = useInsert('fit_exercises')
  const update = useUpdate('fit_exercises')
  const remove = useRemove('fit_exercises')
  const x = exercise
  const [f, setF] = useState({
    name: x?.name ?? draft.name ?? '',
    modality: x?.modality ?? draft.modality ?? '',
    region: x?.region ?? '',
    description: x?.description ?? '',
    objective: x?.objective ?? '',
    startPosition: x?.startPosition ?? '',
    guidance: x?.guidance ?? '',
    sets: x?.sets != null ? String(x.sets) : '',
    reps: x?.reps ?? '',
    load: x?.load ?? '',
    duration: x?.duration ?? '',
    distance: x?.distance ?? '',
    rest: x?.restSec != null ? String(x.restSec) : '',
    notes: x?.notes ?? '',
    adaptations: x?.adaptations ?? '',
  })
  const [steps, setSteps] = useState<string[]>(x?.steps.length ? x.steps : [''])
  const [media, setMedia] = useState<FitMedia[]>(x?.media ?? [])
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = f.name.trim()
    if (!name) return setError('Dê um nome ao exercício.')
    const sets = f.sets.trim() ? Number(f.sets) : null
    const rest = f.rest.trim() ? Number(f.rest) : null
    if ((sets !== null && (!Number.isInteger(sets) || sets < 0 || sets > 100)) || (rest !== null && (!Number.isInteger(rest) || rest < 0 || rest > 3600))) return setError('Séries e descanso precisam ser números inteiros (descanso em segundos).')
    const t = (s: string) => s.trim() || null
    const rec = { name, modality: t(f.modality), region: t(f.region), description: t(f.description), objective: t(f.objective), startPosition: t(f.startPosition), guidance: t(f.guidance), steps: steps.map((s) => s.trim()).filter(Boolean), sets, reps: t(f.reps), load: t(f.load), duration: t(f.duration), distance: t(f.distance), restSec: rest, notes: t(f.notes), adaptations: t(f.adaptations), media }
    if (x) update.mutate({ id: x.id, patch: rec })
    else {
      const id = insert.mutate({ ...rec, favorite: false, position: Date.now() })
      onCreated?.(id)
    }
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={f.name} onChange={set('name')} maxLength={160} required autoFocus={!x} placeholder="ex.: Agachamento livre, Postura do cachorro olhando para baixo" />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Modalidade" value={f.modality} onChange={set('modality')} maxLength={60} list="fit-modalities" />
        <TextField label="Grupo muscular ou região" value={f.region} onChange={set('region')} maxLength={80} list="fit-focus" />
      </div>
      <MediaField value={media} onChange={setMedia} folder="treinos" />
      <TextArea label="Descrição" value={f.description} onChange={set('description')} maxLength={4000} />
      <TextField label="Objetivo" value={f.objective} onChange={set('objective')} maxLength={1000} placeholder="ex.: fortalecer glúteos, alongar a cadeia posterior" />
      <fieldset className="m-0 flex flex-col gap-2 rounded-xl border border-line p-3">
        <legend className="field-label px-1">Como executar</legend>
        <TextArea label="Posição inicial" value={f.startPosition} onChange={set('startPosition')} maxLength={2000} />
        <div className="field">
          <span className="field-label">Passo a passo</span>
          <ol className="fit-steps-edit">
            {steps.map((s, i) => (
              <li key={i}>
                <span className="fit-step-n">{i + 1}</span>
                <input value={s} maxLength={1000} aria-label={`Passo ${i + 1}`} onChange={(e) => setSteps(steps.map((v, j) => (j === i ? e.target.value : v)))} />
                <button type="button" className="icon-btn" aria-label={`Tirar o passo ${i + 1}`} onClick={() => setSteps(steps.length > 1 ? steps.filter((_, j) => j !== i) : [''])}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ol>
          {steps.length < 30 && (
            <Button size="sm" variant="ghost" className="self-start" onClick={() => setSteps([...steps, ''])}>
              <Plus /> Passo
            </Button>
          )}
        </div>
        <TextArea label="Orientações e cuidados" value={f.guidance} onChange={set('guidance')} maxLength={4000} placeholder="ex.: joelhos na direção dos pés, coluna neutra, respirar ao subir" />
      </fieldset>
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
        <TextField label="Séries" type="number" min={0} max={100} value={f.sets} onChange={set('sets')} />
        <TextField label="Repetições" value={f.reps} onChange={set('reps')} maxLength={40} placeholder="ex.: 10 ou 8-12" />
        <TextField label="Carga" value={f.load} onChange={set('load')} maxLength={40} placeholder="ex.: 20 kg" />
        <TextField label="Tempo" value={f.duration} onChange={set('duration')} maxLength={40} placeholder="ex.: 40 s, 5 respirações" />
        <TextField label="Distância" value={f.distance} onChange={set('distance')} maxLength={40} />
        <TextField label="Descanso (segundos)" type="number" min={0} max={3600} value={f.rest} onChange={set('rest')} />
      </div>
      <TextArea label="Minhas adaptações" value={f.adaptations} onChange={set('adaptations')} maxLength={4000} placeholder="ex.: com bloco de yoga, apoio na parede" />
      <TextArea label="Observações" value={f.notes} onChange={set('notes')} maxLength={4000} />
      <Datalists />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={x ? 'Salvar' : 'Criar exercício'}
        onDelete={
          x
            ? () => {
                remove.mutate(x, 'Exercício excluído')
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

export function Datalists() {
  return (
    <>
      <datalist id="fit-modalities">
        {MODALITY_SUGGESTIONS.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <datalist id="fit-focus">
        {FOCUS_SUGGESTIONS.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
    </>
  )
}

/* ================= Treino (série) ================= */

export type SessionDraft = { modality?: string | null; weekday?: number; focus?: string | null }

export function SessionDialog({ data, session, draft, onOpenChange, onCreated }: { data: HealthData; session: FitSession | null; draft: SessionDraft | null; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const open = !!session || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={session ? session.name : 'Nova série de treino'} eyebrow="Treinos" accent={ACCENT} side>
      {open && <SessionForm key={session?.id ?? 'nova'} data={data} session={session} draft={draft ?? {}} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function SessionForm({ data, session, draft, onDone, onCreated }: { data: HealthData; session: FitSession | null; draft: SessionDraft; onDone: () => void; onCreated?: (id: string) => void }) {
  const insert = useInsert('fit_sessions')
  const update = useUpdate('fit_sessions')
  const remove = useRemove('fit_sessions')
  const insertHabit = useInsert('habits')
  const s = session
  const [f, setF] = useState({
    name: s?.name ?? '',
    modality: s?.modality ?? draft.modality ?? '',
    focus: s?.focus ?? draft.focus ?? '',
    objective: s?.objective ?? '',
    description: s?.description ?? '',
    period: s?.period ?? '',
    time: s?.time ?? '',
    duration: s?.durationMin != null ? String(s.durationMin) : '',
    notes: s?.notes ?? '',
    habitId: s?.habitId ?? '',
  })
  const [weekdays, setWeekdays] = useState<number[]>(s?.weekdays ?? (draft.weekday !== undefined ? [draft.weekday] : []))
  const [items, setItems] = useState<FitSessionItem[]>(s?.items ?? [])
  const [newExercise, setNewExercise] = useState<{ name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const name = f.name.trim() || [f.modality.trim(), f.focus.trim()].filter(Boolean).join(' · ')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name) return setError('Dê um nome, ou escolha a modalidade e o foco (ex.: Musculação · Quadríceps).')
    if (f.time && !HHMM.test(f.time)) return setError('O horário precisa ser no formato 07:30.')
    const dur = f.duration.trim() ? Number(f.duration) : null
    if (dur !== null && (!Number.isInteger(dur) || dur < 0 || dur > 1440)) return setError('A duração precisa ser em minutos.')
    const t = (v: string) => v.trim() || null
    let habitId: string | null = f.habitId || null
    if (f.habitId === 'novo') {
      habitId = insertHabit.mutate({ name, pillar: 'saude', weekdays: [...weekdays].sort(), frequency: weekdays.length ? 'semanal' : 'diario', target: null, archived: false, position: Date.now() })
      toast({ message: `Hábito “${name}” criado em Hábitos e ligado a este treino.` })
    }
    const rec = { name, modality: t(f.modality), focus: t(f.focus), objective: t(f.objective), description: t(f.description), weekdays: [...weekdays].sort(), period: t(f.period), time: f.time || null, durationMin: dur, notes: t(f.notes), items, habitId }
    if (s) update.mutate({ id: s.id, patch: rec })
    else {
      const id = insert.mutate({ ...rec, planOrder: {}, color: null, archived: false, position: Date.now() })
      onCreated?.(id)
    }
    onDone()
  }
  const move = (i: number, d: -1 | 1) => {
    const next = [...items]
    const [m] = next.splice(i, 1)
    next.splice(i + d, 0, m!)
    setItems(next)
  }
  const setItem = (i: number, patch: Partial<FitSessionItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <>
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Modalidade" value={f.modality} onChange={set('modality')} maxLength={60} list="fit-modalities" autoFocus={!s} />
        <TextField label="Foco do dia" value={f.focus} onChange={set('focus')} maxLength={80} list="fit-focus" placeholder="ex.: Abdômen, Quadríceps, Série para a coluna" />
      </div>
      <TextField label="Nome" value={f.name} onChange={set('name')} maxLength={160} placeholder={[f.modality.trim(), f.focus.trim()].filter(Boolean).join(' · ') || 'ex.: Musculação A'} hint={!f.name.trim() && name ? `Sem nome, fica “${name}”.` : undefined} />
      <TextField label="Objetivo" value={f.objective} onChange={set('objective')} maxLength={1000} />
      <TextArea label="Descrição" value={f.description} onChange={set('description')} maxLength={4000} />
      <WeekdayPicker label="Dias da semana" value={weekdays} onChange={setWeekdays} hint="Em quais dias esta série entra no plano da semana." />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        <SelectField label="Período" value={f.period} onChange={set('period')} options={[{ value: '', label: '—' }, ...PERIODS.map((p) => ({ value: p, label: p }))]} />
        <TextField label="Horário" type="time" value={f.time} onChange={set('time')} />
        <TextField label="Duração (min)" type="number" min={0} value={f.duration} onChange={set('duration')} />
      </div>

      <div className="field">
        <span className="field-label">Exercícios, em ordem</span>
        {items.length ? (
          <ol className="fit-items-edit">
            {items.map((it, i) => {
              const ex = data.exercises.find((e) => e.id === it.exerciseId)
              const rx = prescription(it, ex)
              return (
                <li key={it.id}>
                  <div className="flex items-center gap-2">
                    <span className="fit-step-n">{i + 1}</span>
                    {ex?.media[0] ? <MediaView media={ex.media[0]} className="fit-mini" /> : <span className="fit-mini fit-mini-empty" aria-hidden />}
                    <span className="min-w-0 flex-1">
                      <b className="block truncate">{ex?.name ?? 'Exercício excluído'}</b>
                      <small className="text-muted">{prescriptionLabel(rx) || 'sem séries definidas'}</small>
                    </span>
                    <button type="button" className="icon-btn" aria-label={`Subir ${ex?.name ?? 'exercício'}`} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="icon-btn" aria-label={`Descer ${ex?.name ?? 'exercício'}`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="icon-btn" aria-label={`Tirar ${ex?.name ?? 'exercício'} deste treino`} onClick={() => setItems(items.filter((_, j) => j !== i))}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="fit-item-rx">
                    <input aria-label="Séries neste treino" inputMode="numeric" placeholder={ex?.sets != null ? `séries: ${ex.sets}` : 'séries'} value={it.sets ?? ''} onChange={(e) => setItem(i, { sets: e.target.value.trim() && Number.isInteger(Number(e.target.value)) ? Number(e.target.value) : null })} />
                    <input aria-label="Repetições neste treino" placeholder={ex?.reps ? `reps: ${ex.reps}` : 'repetições'} maxLength={40} value={it.reps ?? ''} onChange={(e) => setItem(i, { reps: e.target.value || null })} />
                    <input aria-label="Carga neste treino" placeholder={ex?.load ? `carga: ${ex.load}` : 'carga'} maxLength={40} value={it.load ?? ''} onChange={(e) => setItem(i, { load: e.target.value || null })} />
                    <input aria-label="Tempo neste treino" placeholder={ex?.duration ? `tempo: ${ex.duration}` : 'tempo'} maxLength={40} value={it.duration ?? ''} onChange={(e) => setItem(i, { duration: e.target.value || null })} />
                    <input aria-label="Descanso neste treino (segundos)" inputMode="numeric" placeholder={ex?.restSec != null ? `descanso: ${ex.restSec}s` : 'descanso (s)'} value={it.restSec ?? ''} onChange={(e) => setItem(i, { restSec: e.target.value.trim() && Number.isInteger(Number(e.target.value)) ? Number(e.target.value) : null })} />
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhum exercício ainda.</p>
        )}
        <p className="m-0 text-xs text-muted">Em branco, vale o que está no cadastro do exercício. O que você preencher aqui vale só neste treino.</p>
        <ExercisePicker data={data} modality={f.modality} onPick={(id) => setItems([...items, { id: newId().slice(0, 8), exerciseId: id }])} onNew={(n) => setNewExercise({ name: n })} />
      </div>

      <SelectField
        label="Hábito ligado"
        value={f.habitId}
        onChange={set('habitId')}
        options={[{ value: '', label: 'Nenhum' }, ...data.habits.map((h) => ({ value: h.id, label: h.name })), ...(s?.habitId && !data.habits.some((h) => h.id === s.habitId) ? [{ value: s.habitId, label: '(hábito arquivado)' }] : []), { value: 'novo', label: '+ Criar um hábito a partir deste treino' }]}
      />
      <p className="m-0 -mt-2 text-xs text-muted">Terminar o treino marca o hábito no dia (uma vez só). Um hábito pode estar ligado a vários treinos.</p>
      <TextArea label="Observações" value={f.notes} onChange={set('notes')} maxLength={4000} />
      <Datalists />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={s ? 'Salvar' : 'Criar série'}
        onDelete={
          s
            ? () => {
                remove.mutate(s, 'Treino excluído')
                onDone()
              }
            : undefined
        }
      />
    </form>
      <ExerciseDialog exercise={null} draft={newExercise ? { name: newExercise.name, modality: f.modality || null } : null} onOpenChange={(o) => !o && setNewExercise(null)} onCreated={(id) => setItems((cur) => [...cur, { id: newId().slice(0, 8), exerciseId: id }])} />
    </>
  )
}

/** Buscar na biblioteca de exercícios (os da mesma modalidade primeiro) ou criar um novo. */
function ExercisePicker({ data, modality, onPick, onNew }: { data: HealthData; modality: string; onPick: (id: string) => void; onNew: (name: string) => void }) {
  const [q, setQ] = useState('')
  const fq = fold(q.trim())
  const list = data.exercises
    .filter((e) => !fq || fold(`${e.name} ${e.region ?? ''} ${e.modality ?? ''}`).includes(fq))
    .sort((a, b) => Number(fold(b.modality ?? '') === fold(modality)) - Number(fold(a.modality ?? '') === fold(modality)))
    .slice(0, 8)
  return (
    <div className="fit-picker">
      <label className="fit-picker-search">
        <Search className="h-4 w-4" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Adicionar exercício: buscar na sua biblioteca" aria-label="Buscar exercício para adicionar" />
      </label>
      {(q.trim() || data.exercises.length > 0) && (
        <ul className="fit-picker-list">
          {list.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => onPick(e.id)}>
                {e.media[0] ? <MediaView media={e.media[0]} className="fit-mini" /> : <NoDemo compact className="fit-mini fit-mini-nodemo" />}
                <span className="min-w-0 flex-1 text-left">
                  <b className="block truncate">{e.name}</b>
                  <small className="text-muted">{[e.modality, e.region].filter(Boolean).join(' · ')}</small>
                </span>
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="secondary" className="self-start" onClick={() => onNew(q.trim())}>
        <Plus /> {q.trim() ? `Criar “${q.trim()}”` : 'Criar exercício novo'}
      </Button>
    </div>
  )
}
