import { AndOpenButton, FlowAnother, useCreateFlow, type CreateFlow } from '../common/createFlow'
import { DraftLinksField, useDraftLinks } from '../links/DraftLinks'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { Button, Dialog, Segmented, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { BEAUTY_PRODUCT_STATUS_LABELS, BEAUTY_PRODUCT_STATUSES, DAY_PERIOD_LABELS, PRIORITY_LABELS, TASK_PRIORITIES, type BeautyCareStep, type BeautyProduct, type BeautyProductStatus, type BeautyTask, type DayPeriod, type RoutineFrequency, type TaskPriority } from '@/domain/entities'
import { areaLabel, currentPack, PRODUCT_CATEGORIES } from '@/domain/beauty'
import { describeWhen } from '@/domain/house'
import { dateShort, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { MonthDayPicker } from '../routine/RoutineDialog'
import { PhotoField } from '../explore/PhotoField'
import { RecordSpecEditor, useSpecDraft } from '../records/Records'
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

function Actions({ onCancel, submit, onDelete, deleteLabel = 'Excluir', flow }: { onCancel: () => void; submit: string; onDelete?: () => void; deleteLabel?: string; /** só ao criar: “criar outro depois” e “Criar e abrir” */ flow?: CreateFlow | false }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {onDelete && (
        <Button variant="ghost" className="mr-auto" onClick={onDelete}>
          {deleteLabel}
        </Button>
      )}
      {flow && <FlowAnother flow={flow} />}
      <Button variant="secondary" onClick={onCancel}>
        Cancelar
      </Button>
      {flow && <AndOpenButton flow={flow} />}
      <Button type="submit">{submit}</Button>
    </div>
  )
}

const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : null)
const areaOptions = (b: Beauty) => [{ value: '', label: 'Sem área' }, ...b.areas.map((a) => ({ value: a.id, label: areaLabel(a) }))]

/* ---------- Cuidado (como a tarefa da Casa) ---------- */

export type CareDraft = { roomId?: string | null; frequency?: RoutineFrequency }
type When = 'horario' | DayPeriod | 'livre'

/** Criar ou editar um cuidado do Catálogo de beleza: o mesmo "quando" da tarefa da Casa, com os produtos de Produtos. */
export function BeautyTaskDialog({ beauty, task, draft, onOpenChange }: { beauty: Beauty; task: BeautyTask | null; draft: CareDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!task || !!draft
  const area = task ? beauty.areas.find((a) => a.id === task.roomId) : null
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={task ? task.title : 'Novo cuidado'} eyebrow={task ? `${areaLabel(area)} · ${describeWhen(task)}` : 'Catálogo de beleza'} accent={ACCENT}>
      {open && <CareForm key={task?.id ?? 'novo'} beauty={beauty} task={task} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function CareForm({ beauty, task, draft, onDone }: { beauty: Beauty; task: BeautyTask | null; draft: CareDraft; onDone: () => void }) {
  const flow = useCreateFlow('beleza')
  const block = task ? beauty.blockOf(task) : null
  const [title, setTitle] = useState(task?.title ?? '')
  const [roomId, setRoomId] = useState(task?.roomId ?? draft.roomId ?? '')
  const [frequency, setFrequency] = useState<RoutineFrequency>(task?.frequency ?? draft.frequency ?? 'semanal')
  const [perPeriod, setPerPeriod] = useState(String(task?.perPeriod ?? 1))
  const [weekdays, setWeekdays] = useState<number[]>(task?.weekdays ?? [])
  const [monthDays, setMonthDays] = useState<number[]>(task?.monthDays ?? [])
  const [when, setWhen] = useState<When>(task?.timeOfDay ? 'horario' : (task?.period ?? 'livre'))
  const [time, setTime] = useState(task?.timeOfDay ?? '')
  const [perDay, setPerDay] = useState(String(task?.timesPerDay ?? 1))
  const [minutes, setMinutes] = useState(task?.minutes != null ? String(task.minutes) : '')
  const [priority, setPriority] = useState<string>(task?.priority ?? '')
  const [productIds, setProductIds] = useState<string[]>(task?.productIds ?? [])
  const [steps, setSteps] = useState<BeautyCareStep[]>(task?.steps ?? [])
  const [description, setDescription] = useState(task?.description ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [onRoutine, setOnRoutine] = useState(task ? !!block : true)
  const [error, setError] = useState<string | null>(null)
  const rec = useSpecDraft('beleza', task?.id)
  const links = useDraftLinks('beleza', task?.id)
  const products = beauty.products.filter((p) => p.status !== 'descartado' || productIds.includes(p.id) || steps.some((s) => s.productId === p.id))
  const productOptions = [{ value: '', label: 'Sem produto' }, ...products.map((p) => ({ value: p.id, label: [p.name, p.brand].filter(Boolean).join(' · ') }))]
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
    const useTime = (frequency === 'diario' ? when === 'horario' : !!time) && HHMM.test(time)
    if (frequency === 'diario' && when === 'horario' && !HHMM.test(time)) return setError('Escolha o horário.')
    const n = num(minutes)
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 1440)) return setError('O tempo precisa ser um número de minutos (0 a 1440).')
    const times = Number(perDay || '1')
    if (!Number.isInteger(times) || times < 1 || times > 12) return setError('Vezes no dia: um número de 1 a 12.')
    const per = Number(perPeriod || '1')
    if (frequency !== 'diario' && (!Number.isInteger(per) || per < 1 || per > (frequency === 'semanal' ? 7 : 31))) return setError(`Quantas vezes: um número de 1 a ${frequency === 'semanal' ? 7 : 31}.`)
    const days = frequency === 'semanal' ? weekdays : frequency === 'mensal' ? monthDays : []
    const savedId = beauty.saveTask(
      task?.id ?? null,
      {
        title: t,
        roomId: roomId || null,
        frequency,
        weekdays: frequency === 'semanal' ? weekdays : [],
        monthDays: frequency === 'mensal' ? monthDays : [],
        // com dias marcados, as vezes são os dias; sem dia, o número que ela disse
        perPeriod: frequency === 'diario' ? null : days.length ? Math.max(days.length, per) : per,
        timeOfDay: useTime ? time : null,
        period: frequency === 'diario' && when !== 'horario' && when !== 'livre' ? when : null,
        minutes: n,
        timesPerDay: times,
        priority: (priority || null) as TaskPriority | null,
        productIds,
        steps: steps.filter((s) => s.title.trim() || s.productId).map((s) => ({ id: s.id, title: s.title.trim(), productId: s.productId || null, amount: s.amount?.trim() || null })),
        description: description.trim() || null,
        notes: notes.trim() || null,
        position: task?.position ?? Date.now(),
      },
      onRoutine,
    )
    rec.commit(savedId)
    links.commit(savedId)
    if (!task) return flow.after(savedId, onDone, 'Cuidado criado')
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Cuidado" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus={!task} required placeholder="ex.: Lavar o cabelo" />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Área" value={roomId} onChange={(e) => setRoomId(e.target.value)} options={areaOptions(beauty)} />
        <SelectField label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value)} options={[{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((k) => ({ value: k, label: PRIORITY_LABELS[k] }))]} />
      </div>

      <fieldset className="house-when m-0 flex flex-col gap-2.5 rounded-xl border border-line p-3">
        <legend className="field-label px-1">Quando é feito</legend>
        <Segmented label="Frequência" value={frequency} onChange={setFrequency} options={FREQ} />
        {frequency !== 'diario' && (
          <TextField
            label={frequency === 'semanal' ? 'Quantas vezes na semana' : 'Quantas vezes no mês'}
            type="number"
            inputMode="numeric"
            min={1}
            max={frequency === 'semanal' ? 7 : 31}
            value={perPeriod}
            onChange={(e) => setPerPeriod(e.target.value.replace(/\D/g, '').slice(0, 2))}
            hint="Os dias você escolhe em Rotina de beleza › Montar a rotina (ou marque abaixo)."
          />
        )}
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
        {frequency === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Dias da semana (opcional)" hint="Sem nenhum marcado, vale em qualquer dia da semana." />}
        {frequency === 'mensal' && <MonthDayPicker value={monthDays} onChange={setMonthDays} />}
        {frequency !== 'diario' && <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} hint="Opcional" />}
        <TextField label="Vezes no dia" type="number" inputMode="numeric" min={1} max={12} value={perDay} onChange={(e) => setPerDay(e.target.value.replace(/\D/g, '').slice(0, 2))} hint="Ex.: protetor solar 2 vezes. Cada check conta uma vez." />
      </fieldset>

      <Toggle checked={onRoutine} onChange={setOnRoutine} label="Na Rotina de beleza (aparece no Calendário)" />
      <TextField label="Tempo (minutos)" type="number" min={0} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} hint="Opcional" />

      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="field-label mb-1">Produtos que uso</legend>
        {products.length ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Produtos que uso">
            {products.map((p) => (
              <button key={p.id} type="button" className="chip" aria-pressed={productIds.includes(p.id)} onClick={() => setProductIds(productIds.includes(p.id) ? productIds.filter((x) => x !== p.id) : [...productIds, p.id])}>
                {p.name}
              </button>
            ))}
          </div>
        ) : (
          <p className="m-0 text-xs text-muted">Os produtos vêm de Produtos: cadastre lá e escolha aqui, sem digitar de novo.</p>
        )}
        <p className="m-0 text-xs text-muted">Cada check deste cuidado conta 1 uso de cada produto (e dos produtos dos passos).</p>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="field-label mb-1">Passo a passo (opcional)</legend>
        {steps.map((s, i) => (
          <div key={s.id} className="beauty-step-edit">
            <span className="beauty-step-n">{i + 1}</span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <input className="input" aria-label={`Passo ${i + 1}`} placeholder="O que fazer" value={s.title} maxLength={300} onChange={(e) => setStep(s.id, { title: e.target.value })} />
              <div className="flex flex-wrap gap-1.5">
                <select className="input min-w-0 flex-1" aria-label={`Produto do passo ${i + 1}`} value={s.productId ?? ''} onChange={(e) => setStep(s.id, { productId: e.target.value || null })}>
                  {productOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <input className="input w-36" aria-label={`Quantidade do passo ${i + 1}`} placeholder="Quantidade" value={s.amount ?? ''} maxLength={120} onChange={(e) => setStep(s.id, { amount: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-col">
              <button type="button" className="icon-btn" aria-label={`Subir o passo ${i + 1}`} onClick={() => move(i, -1)} disabled={i === 0}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" className="icon-btn" aria-label={`Descer o passo ${i + 1}`} onClick={() => move(i, 1)} disabled={i === steps.length - 1}>
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
            <button type="button" className="icon-btn" aria-label={`Tirar o passo ${i + 1}`} onClick={() => setSteps(steps.filter((x) => x.id !== s.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setSteps([...steps, { id: newId().slice(0, 8), title: '' }])}>
          <Plus /> Passo
        </Button>
      </fieldset>

      <DraftLinksField draft={links} legend="Para fazer junto" hint="Um livro, um álbum, um filme… quantos quiser. Aparecem nas Ligações do cuidado e do outro lado também." not={task ? `beleza:${task.id}` : undefined} />
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
      <RecordSpecEditor value={rec.spec} onChange={rec.setSpec} title={title} />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        flow={!task && flow}
        submit={task ? 'Salvar' : 'Criar cuidado'}
        onDelete={
          task
            ? () => {
                beauty.deleteTask(task)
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
  const flow = useCreateFlow('produto')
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
      return flow.after(id, onDone, 'Produto criado')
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
        flow={!product && flow}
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

