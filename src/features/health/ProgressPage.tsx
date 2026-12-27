import { useRef, useState } from 'react'
import { Apple, Camera, ClipboardList, Dumbbell, GalleryHorizontal, LineChart, Pencil, Plus, Sparkles, Stethoscope, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog, EmptyState, TextArea, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { MediaError, uploadFile } from '@/data/media'
import type { BodyCheckin, BodyPhoto } from '@/domain/entities'
import { angleLabel, measureList, measureSeries, num, parseNum, photosOfAngle, PHOTO_ANGLES, saturdayOf, seriesChange, usedAngles } from '@/domain/health'
import { dateShort, dateWithWeekday, todayISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ToolbarTop } from '../common/Toolbar'
import { ViewTabs } from '../common/PageViews'
import { ChartBox, LinesChart } from '../finance/charts'
import { usePreference } from '../prefs/usePreference'
import { CropButton } from '../common/CropButton'
import { TrainingEvolution } from './TrainingPage'
import { PeriodPill, PeriodText, ProgressDoctors, ProgressFood, ProgressGeneral } from './ProgressOverview'
import type { ProgressPeriod } from '@/domain/health-progress'
import { Actions, Err, MediaView, useHealthData, type HealthData } from './parts'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
type Tab = 'geral' | 'medicos' | 'alimentacao' | 'treinos' | 'registros' | 'fotos' | 'medidas'
/** régua da esquerda: as áreas da Saúde */
const TABS_AREAS = [
  { id: 'geral', label: 'Geral', icon: Sparkles },
  { id: 'medicos', label: 'Médicos', icon: Stethoscope },
  { id: 'alimentacao', label: 'Alimentação', icon: Apple },
  { id: 'treinos', label: 'Treinos', icon: Dumbbell },
] as const
/** régua da direita: o registro de sábado */
const TABS_BODY = [
  { id: 'registros', label: 'Registros', icon: ClipboardList },
  { id: 'fotos', label: 'Fotos', icon: GalleryHorizontal },
  { id: 'medidas', label: 'Corpo', icon: LineChart },
] as const
const ALL_TABS = [TABS_AREAS[0], TABS_BODY[2], TABS_BODY[1], TABS_BODY[0], ...TABS_AREAS.slice(1)]
const ALL_IDS = ALL_TABS.map((t) => t.id) as Tab[]
const BODY_IDS = TABS_BODY.map((t) => t.id) as Tab[]

/** Progresso: o geral da Saúde (Médicos, Alimentação, Treinos e Corpo) e o registro de sábado (peso, medidas e fotos). */
export function ProgressPage() {
  const page = pageByKey('saude-progresso')!
  const data = useHealthData()
  const extra = usePreference<{ medidas: string[] }>('saude:medidas', { medidas: [] })
  const measures = measureList(extra.value.medidas)
  const [tab, setTab] = useState<Tab>('geral')
  const [period, setPeriod] = useState<ProgressPeriod>('mes')
  const isBody = BODY_IDS.includes(tab)
  const [dlg, setDlg] = useState<{ checkin: BodyCheckin | null; date: string } | null>(null)
  const today = todayISO()
  const sat = saturdayOf(today)
  const thisWeek = data.checkins.find((c) => c.date === sat) ?? data.checkins.find((c) => c.date > addDays(sat, -7) && c.date <= sat)
  const weights = measureSeries(data.checkins, 'peso', 'semana')
  const last = data.checkins[0]
  const open = (c: BodyCheckin | null, date?: string) => setDlg({ checkin: c, date: c?.date ?? date ?? sat })

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className={cn('prog-banner', thisWeek && 'is-done')}>
          <div className="min-w-0 flex-1">
            <b>{thisWeek ? `Registro deste sábado feito (${dateShort(thisWeek.date)})` : weekdayOfISO(today) === 6 ? 'Hoje é sábado: dia do registro' : `Próximo registro: sábado, ${dateShort(sat)}`}</b>
            <p className="m-0 text-sm text-muted">Peso, medidas, fotos e como você está. Nada é obrigatório: preencha só o que quiser.</p>
          </div>
          <Button onClick={() => open(thisWeek ?? null, sat)}>{thisWeek ? <Pencil /> : <Plus />} {thisWeek ? 'Editar' : 'Registrar'}</Button>
        </div>
        <ToolbarTop
          tabs={<ViewTabs label="Partes do Progresso" options={ALL_TABS as never} enabled={ALL_IDS} value={tab} onChange={setTab} />}
        >
          {(tab === 'geral' || tab === 'medicos' || tab === 'alimentacao') && <PeriodPill value={period} onChange={setPeriod} />}
          {isBody && (
            <Button size="sm" variant="secondary" onClick={() => open(null, today)}>
              <Plus /> Registro em outra data
            </Button>
          )}
        </ToolbarTop>
        {isBody && (
          <StatStrip
            label="Resumo do registro de sábado"
            items={[
              { label: 'Registros', value: data.checkins.length },
              { label: 'Último peso', value: weights.length ? `${num(weights[weights.length - 1]!.value)} kg` : '—' },
              { label: 'Último registro', value: last ? dateShort(last.date) : '—' },
              { label: 'Fotos', value: data.checkins.reduce((s, c) => s + c.photos.length, 0) },
            ]}
          />
        )}
        {(tab === 'geral' || tab === 'medicos' || tab === 'alimentacao') && <PeriodText period={period} />}
        {tab === 'geral' && <ProgressGeneral data={data} period={period} onTab={setTab} onOpenCheckin={(c) => open(c)} />}
        {tab === 'medicos' && <ProgressDoctors data={data} period={period} />}
        {tab === 'alimentacao' && <ProgressFood period={period} />}
        {tab === 'treinos' && <TrainingEvolution data={data} />}
        {tab === 'registros' && <CheckinList data={data} measures={measures} onOpen={(c) => open(c)} />}
        {tab === 'fotos' && <PhotoCompare data={data} />}
        {tab === 'medidas' && <MeasureCharts data={data} measures={measures} />}
      </div>
      <CheckinDialog data={data} state={dlg} measures={measures} customMeasures={extra.value.medidas} onAddMeasure={(m) => extra.save({ medidas: [...extra.value.medidas, m] })} onClose={() => setDlg(null)} />
    </>
  )
}

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function CheckinList({ data, measures, onOpen }: { data: HealthData; measures: { key: string; label: string }[]; onOpen: (c: BodyCheckin) => void }) {
  if (!data.checkins.length) return <EmptyState title="Nenhum registro ainda">Todo sábado, registre o que quiser: peso, medidas, fotos de frente, de lado e de costas. Os gráficos e a comparação de fotos usam esses registros.</EmptyState>
  return (
    <ul className="prog-list" aria-label="Registros">
      {data.checkins.map((c) => {
        const ms = measures.filter((m) => c.measures[m.key] != null)
        return (
          <li key={c.id}>
            <button type="button" className="prog-row" onClick={() => onOpen(c)}>
              <span className="prog-row-photos" aria-hidden>
                {c.photos.slice(0, 3).map((p, i) => (
                  <MediaView key={i} media={{ ref: p.ref, type: 'imagem' }} className="prog-thumb" />
                ))}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <b className="block">{dateWithWeekday(c.date)}</b>
                <small className="block text-muted">{[c.weight != null ? `${num(c.weight)} kg` : null, ...ms.slice(0, 4).map((m) => `${m.label.toLowerCase()} ${num(c.measures[m.key]!)} cm`), ms.length > 4 ? `+${ms.length - 4}` : null, c.photos.length ? `${c.photos.length} ${c.photos.length === 1 ? 'foto' : 'fotos'}` : null].filter(Boolean).join(' · ') || 'só anotações'}</small>
                {c.notes && <small className="block truncate text-muted">{c.notes}</small>}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/* ---------- Registro (sábado) ---------- */

export function CheckinDialog({ data, state, measures, customMeasures, onAddMeasure, onClose }: { data: HealthData; state: { checkin: BodyCheckin | null; date: string } | null; measures: { key: string; label: string }[]; customMeasures: string[]; onAddMeasure: (m: string) => void; onClose: () => void }) {
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()} title={state?.checkin ? `Registro de ${dateShort(state.checkin.date)}` : 'Registro da semana'} eyebrow="Progresso" accent="var(--v-pillar-saude)" side>
      {state && <CheckinForm key={state.checkin?.id ?? state.date} data={data} checkin={state.checkin} date={state.date} measures={measures} customMeasures={customMeasures} onAddMeasure={onAddMeasure} onDone={onClose} />}
    </Dialog>
  )
}

function CheckinForm({ data, checkin, date: initialDate, measures, customMeasures, onAddMeasure, onDone }: { data: HealthData; checkin: BodyCheckin | null; date: string; measures: { key: string; label: string }[]; customMeasures: string[]; onAddMeasure: (m: string) => void; onDone: () => void }) {
  const insert = useInsert('body_checkins')
  const update = useUpdate('body_checkins')
  const remove = useRemove('body_checkins')
  const [date, setDate] = useState(initialDate)
  const [weight, setWeight] = useState(checkin?.weight != null ? num(checkin.weight) : '')
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(checkin?.measures ?? {}).map(([k, v]) => [k, num(v)])))
  const [photos, setPhotos] = useState<BodyPhoto[]>(checkin?.photos ?? [])
  const [notes, setNotes] = useState(checkin?.notes ?? '')
  const [extra, setExtra] = useState(checkin?.extra ?? '')
  const [newMeasure, setNewMeasure] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [angle, setAngle] = useState('frente')
  const [customAngle, setCustomAngle] = useState('')
  const prev = data.checkins.find((c) => c.date < date && c.id !== checkin?.id)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const w = parseNum(weight)
    if (weight.trim() && (w === null || w <= 0)) return setError('O peso precisa ser um número (ex.: 62,5).')
    const ms: Record<string, number> = {}
    for (const [k, v] of Object.entries(vals)) {
      if (!v.trim()) continue
      const n = parseNum(v)
      if (n === null || n <= 0) return setError(`A medida “${measures.find((m) => m.key === k)?.label ?? k}” precisa ser um número.`)
      ms[k] = n
    }
    const other = data.checkins.find((c) => c.date === date && c.id !== checkin?.id)
    if (other) return setError(`Já existe um registro em ${dateShort(date)}. Abra ele para editar.`)
    const rec = { date, weight: w, measures: ms, photos, notes: notes.trim() || null, extra: extra.trim() || null }
    if (checkin) update.mutate({ id: checkin.id, patch: rec })
    else insert.mutate(rec)
    onDone()
  }
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    const a = angle === 'outro' ? customAngle.trim() || 'outro' : angle
    setBusy(a)
    setError(null)
    const out = [...photos]
    for (const f of [...files].slice(0, 12)) {
      try {
        const r = await uploadFile(f, 'progresso')
        if (r.kind !== 'imagem') throw new MediaError('Use uma foto (JPG, PNG, WebP ou HEIC).')
        out.push({ angle: a, ref: r.ref })
      } catch (err) {
        setError(err instanceof MediaError ? err.message : 'Não deu para enviar a foto.')
      }
    }
    setPhotos(out)
    setBusy(null)
    if (fileRef.current) fileRef.current.value = ''
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required hint={weekdayOfISO(date) !== 6 ? 'O registro costuma ser no sábado, mas pode ser em qualquer dia.' : undefined} />
      <TextField label="Peso (kg)" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} hint={prev?.weight != null ? `Último: ${num(prev.weight)} kg em ${dateShort(prev.date)}` : undefined} />
      <fieldset className="m-0 grid grid-cols-2 gap-3 rounded-xl border border-line p-3 tablet:grid-cols-3">
        <legend className="field-label px-1">Medidas (cm)</legend>
        {measures.map((m) => (
          <TextField key={m.key} label={m.label} inputMode="decimal" value={vals[m.key] ?? ''} onChange={(e) => setVals({ ...vals, [m.key]: e.target.value })} placeholder={prev?.measures[m.key] != null ? `antes ${num(prev.measures[m.key]!)}` : undefined} />
        ))}
        <div className="col-span-full flex items-end gap-2">
          <TextField label="Nova medida" value={newMeasure} onChange={(e) => setNewMeasure(e.target.value)} maxLength={40} placeholder="ex.: Antebraço" />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const n = newMeasure.trim()
              if (!n || customMeasures.some((c) => c.toLowerCase() === n.toLowerCase())) return
              onAddMeasure(n)
              setNewMeasure('')
            }}
          >
            <Plus /> Adicionar
          </Button>
        </div>
      </fieldset>
      <div className="field">
        <span className="field-label">Fotos</span>
        <div className="prog-photos-edit">
          {photos.map((p, i) => (
            <figure key={p.ref.slice(-40) + i} className="photo-thumb">
              <MediaView media={{ ref: p.ref, type: 'imagem' }} />
              <figcaption>{angleLabel(p.angle)}</figcaption>
              <CropButton icon src={p.ref} folder="progresso" label={`Enquadrar a foto ${i + 1}`} className="photo-act photo-act-left" onDone={(ref) => setPhotos(photos.map((x, j) => (j === i ? { ...x, ref } : x)))} />
              <button type="button" className="photo-act" aria-label={`Tirar a foto ${i + 1} (${angleLabel(p.angle)})`} onClick={() => setPhotos(photos.filter((_, j) => j !== i))}>
                <X className="h-3.5 w-3.5" />
              </button>
            </figure>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="filter-pill is-on">
            <span className="filter-pill-label">Ângulo:</span>
            <select value={angle} onChange={(e) => setAngle(e.target.value)} aria-label="Ângulo da foto">
              {PHOTO_ANGLES.map((a) => (
                <option key={a} value={a}>
                  {angleLabel(a)}
                </option>
              ))}
              <option value="outro">Outro…</option>
            </select>
          </label>
          {angle === 'outro' && <input className="fit-caption" value={customAngle} onChange={(e) => setCustomAngle(e.target.value)} maxLength={40} placeholder="ex.: lado esquerdo" aria-label="Nome do ângulo" />}
          <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()} disabled={!!busy}>
            <Camera /> {busy ? 'Enviando…' : 'Adicionar foto'}
          </Button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden aria-label="Enviar fotos do progresso" onChange={(e) => void pick(e.target.files)} />
        <p className="m-0 text-xs text-muted">As fotos ficam no tamanho original, na sua pasta privada.</p>
      </div>
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} placeholder="Como você está se sentindo, o que mudou…" />
      <TextArea label="Informações extras" value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={4000} placeholder="ex.: ciclo, sono, alimentação da semana" />
      <Err msg={error} />
      <Actions
        onCancel={onDone}
        submit={checkin ? 'Salvar' : 'Registrar'}
        onDelete={
          checkin
            ? () => {
                remove.mutate(checkin, 'Registro excluído')
                onDone()
              }
            : undefined
        }
      />
    </form>
  )
}

/* ---------- Comparar fotos ---------- */

function PhotoCompare({ data }: { data: HealthData }) {
  const angles = usedAngles(data.checkins)
  const [angle, setAngle] = useState<string | null>(null)
  const a = angle && angles.includes(angle) ? angle : (angles[0] ?? 'frente')
  const list = photosOfAngle(data.checkins, a)
  const [left, setLeft] = useState<number | null>(null)
  const [right, setRight] = useState<number | null>(null)
  const [mode, setMode] = useState<'lado' | 'deslizar'>('lado')
  const [slide, setSlide] = useState(50)
  if (!angles.length) return <EmptyState title="Nenhuma foto ainda">Adicione fotos no registro de sábado (frente, lado, costas…). Aqui você compara duas datas do mesmo ângulo.</EmptyState>
  const li = Math.min(left ?? 0, list.length - 1)
  const ri = Math.min(right ?? list.length - 1, list.length - 1)
  const L = list[li]
  const R = list[ri]
  return (
    <section className="flex flex-col gap-3" aria-label="Comparar fotos">
      <div className="flex flex-wrap items-center gap-2">
        <div className="count-chips" role="group" aria-label="Ângulo">
          {angles.map((x) => (
            <button key={x} type="button" className="chip count-chip" aria-pressed={x === a} onClick={() => { setAngle(x); setLeft(null); setRight(null) }}>
              {angleLabel(x)} <span className="count-chip-n">{photosOfAngle(data.checkins, x).length}</span>
            </button>
          ))}
        </div>
        <div className="seg-mini ml-auto" role="group" aria-label="Jeito de comparar">
          <button type="button" aria-pressed={mode === 'lado'} onClick={() => setMode('lado')}>
            Lado a lado
          </button>
          <button type="button" aria-pressed={mode === 'deslizar'} onClick={() => setMode('deslizar')}>
            Deslizar
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DatePick label="Antes" list={list} value={li} onChange={setLeft} />
        <DatePick label="Depois" list={list} value={ri} onChange={setRight} />
      </div>
      {L && R && mode === 'lado' && (
        <div className="prog-compare">
          <figure>
            <MediaView media={{ ref: L.ref, type: 'imagem' }} className="prog-big" />
            <figcaption>{dateShort(L.date)}</figcaption>
          </figure>
          <figure>
            <MediaView media={{ ref: R.ref, type: 'imagem' }} className="prog-big" />
            <figcaption>{dateShort(R.date)}</figcaption>
          </figure>
        </div>
      )}
      {L && R && mode === 'deslizar' && (
        <div className="prog-slide">
          <MediaView media={{ ref: L.ref, type: 'imagem' }} className="prog-big" />
          <div className="prog-slide-top" style={{ clipPath: `inset(0 0 0 ${slide}%)` }}>
            <MediaView media={{ ref: R.ref, type: 'imagem' }} className="prog-big" />
          </div>
          <i className="prog-slide-line" style={{ left: `${slide}%` }} aria-hidden />
          <input type="range" min={0} max={100} value={slide} onChange={(e) => setSlide(Number(e.target.value))} aria-label={`Deslizar entre ${dateShort(L.date)} e ${dateShort(R.date)}`} />
          <span className="prog-slide-l">{dateShort(L.date)}</span>
          <span className="prog-slide-r">{dateShort(R.date)}</span>
        </div>
      )}
      <div className="prog-strip" aria-label={`Todas as fotos: ${angleLabel(a)}`}>
        {list.map((p, i) => (
          <button key={p.ref.slice(-40) + i} type="button" className={cn('prog-strip-item', (i === li || i === ri) && 'is-on')} onClick={() => (i < ri ? setLeft(i) : setRight(i))}>
            <MediaView media={{ ref: p.ref, type: 'imagem' }} className="prog-thumb" />
            <small>{dateShort(p.date)}</small>
          </button>
        ))}
      </div>
    </section>
  )
}

function DatePick({ label, list, value, onChange }: { label: string; list: { date: string }[]; value: number; onChange: (i: number) => void }) {
  return (
    <label className="filter-pill is-on">
      <span className="filter-pill-label">{label}:</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label}>
        {list.map((p, i) => (
          <option key={i} value={i}>
            {dateShort(p.date)}
          </option>
        ))}
      </select>
    </label>
  )
}

/* ---------- Medidas ---------- */

function MeasureCharts({ data, measures }: { data: HealthData; measures: { key: string; label: string }[] }) {
  const [key, setKey] = useState('peso')
  const [by, setBy] = useState<'semana' | 'mes'>('semana')
  const options = [{ key: 'peso', label: 'Peso' }, ...measures].filter((m) => measureSeries(data.checkins, m.key, 'semana').length)
  if (!options.length) return <EmptyState title="Sem medidas ainda">Quando você registrar peso ou medidas, os gráficos aparecem aqui, por semana ou por mês.</EmptyState>
  const cur = options.find((o) => o.key === key) ?? options[0]!
  const pts = measureSeries(data.checkins, cur.key, by)
  const unit = cur.key === 'peso' ? 'kg' : 'cm'
  const change = seriesChange(pts)
  const fmtU = (v: number) => `${num(v)} ${unit}`
  return (
    <section className="flex flex-col gap-3" aria-label="Medidas ao longo do tempo">
      <div className="flex flex-wrap items-center gap-2">
        <div className="count-chips" role="group" aria-label="Medida">
          {options.map((o) => (
            <button key={o.key} type="button" className="chip count-chip" aria-pressed={o.key === cur.key} onClick={() => setKey(o.key)}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="seg-mini ml-auto" role="group" aria-label="Agrupar">
          <button type="button" aria-pressed={by === 'semana'} onClick={() => setBy('semana')}>
            Por semana
          </button>
          <button type="button" aria-pressed={by === 'mes'} onClick={() => setBy('mes')}>
            Por mês
          </button>
        </div>
      </div>
      <ChartBox
        title={`${cur.label} (${unit})`}
        sub={pts.length > 1 ? `De ${dateShort(pts[0]!.date)} a ${dateShort(pts[pts.length - 1]!.date)}: ${change! > 0 ? '+' : ''}${num(change!)} ${unit}${by === 'mes' ? ' (média de cada mês)' : ''}` : 'Com dois registros já dá para ver a linha.'}
        fmt={fmtU}
        table={{ head: [by === 'mes' ? 'Mês' : 'Dia', cur.label], rows: pts.map((p) => [by === 'mes' ? p.date.slice(0, 7).split('-').reverse().join('/') : dateShort(p.date), p.value]) }}
      >
        <LinesChart labels={pts.map((p) => (by === 'mes' ? p.date.slice(0, 7).split('-').reverse().join('/') : dateShort(p.date)))} series={[{ key: cur.key, label: cur.label, color: 'var(--v-pillar-saude, #d9a21b)', values: pts.map((p) => p.value) }]} fmt={fmtU} tick={(v) => num(v)} zero={false} />
      </ChartBox>
      <MeasureTable data={data} measures={measures} />
    </section>
  )
}

/** Todas as medidas lado a lado: as últimas 8 semanas com registro. */
function MeasureTable({ data, measures }: { data: HealthData; measures: { key: string; label: string }[] }) {
  const rows = data.checkins.filter((c) => c.weight != null || Object.keys(c.measures).length).slice(0, 8).reverse()
  const cols = [{ key: 'peso', label: 'Peso' }, ...measures].filter((m) => rows.some((r) => (m.key === 'peso' ? r.weight != null : r.measures[m.key] != null)))
  if (rows.length < 1) return null
  return (
    <div className="fin-table-wrap">
      <table className="fin-table">
        <caption className="sr-only">Medidas por registro</caption>
        <thead>
          <tr>
            <th scope="col">Medida</th>
            {rows.map((r) => (
              <th key={r.id} scope="col">
                {dateShort(r.date)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cols.map((m) => (
            <tr key={m.key}>
              <th scope="row">{m.label}</th>
              {rows.map((r) => {
                const v = m.key === 'peso' ? r.weight : r.measures[m.key]
                return (
                  <td key={r.id} className="is-num">
                    {v != null ? num(v) : '—'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
