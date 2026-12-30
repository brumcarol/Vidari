import { useState } from 'react'
import { Camera, Check, Pencil, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog } from '@/design-system/components'
import type { BodyCheckin } from '@/domain/entities'
import { angleLabel, exerciseEvolution, measureList, measureSeries, num, saturdayOf, seriesChange, usedAngles, weekStart } from '@/domain/health'
import { dateShort, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { PillSelect, ToolbarTop } from '../common/Toolbar'
import { usePreference } from '../prefs/usePreference'
import { MediaView, useHealthData } from './parts'
import { CheckinDialog } from './ProgressPage'
import { HistoryTab, TrainingEvolution } from './TrainingPage'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
const signed = (n: number, unit: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))} ${unit}`

/** A linha miúda de cada medida. */
function Spark({ values }: { values: number[] }) {
  const lo = Math.min(...values)
  const span = Math.max(...values) - lo || 1
  const pts = values.length > 1 ? values.map((v, i) => `${(i * 120) / (values.length - 1)},${27 - ((v - lo) / span) * 24}`) : ['0,15', '120,15']
  return (
    <svg viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden>
      <polyline points={pts.join(' ')} />
    </svg>
  )
}

/** Uma linha: nome, a linha miúda, o valor de agora e quanto mudou. */
function Row({ label, values, unit, change }: { label: string; values: number[]; unit: string; change: number | null }) {
  return (
    <li>
      <b>{label}</b>
      <Spark values={values} />
      <span>
        {num(values[values.length - 1]!)} {unit}
      </span>
      {change ? <em className={cn(change > 0 && 'is-up')}>{signed(change, unit)}</em> : <em className="is-same">igual</em>}
    </li>
  )
}

/** Escolher o que aparece na lista (medidas ou exercícios). */
function PickRows({ title, open, onClose, options, value, onChange }: { title: string; open: boolean; onClose: () => void; options: { id: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={title} eyebrow="Evolução">
      <div className="ex-mus" role="group" aria-label={title}>
        {options.map((o) => {
          const on = value.includes(o.id)
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => onChange(options.map((x) => x.id).filter((id) => (id === o.id ? !on : value.includes(id))))}>
              {on && <Check aria-hidden />} {o.label}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose}>Pronto</Button>
      </div>
    </Dialog>
  )
}

/** Treinos › Evolução (28/12, item 134): uma foto e as medidas por semana, e as cargas de cada exercício. Usa os mesmos registros do Progresso. */
export function TrainingEvolutionPage() {
  const data = useHealthData()
  const extra = usePreference<{ medidas: string[] }>('saude:medidas', { medidas: [] })
  // null = todas as que têm registro
  const shown = usePreference<{ medidas: string[] | null; exercicios: string[] | null }>('treinos-evolucao', { medidas: null, exercicios: null })
  const measures = measureList(extra.value.medidas)
  const today = todayISO()
  const [dlg, setDlg] = useState<{ checkin: BodyCheckin | null; date: string } | null>(null)
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [ang, setAng] = useState('')
  const [pick, setPick] = useState<'medidas' | 'exercicios' | null>(null)

  const list = [...data.checkins].filter((c) => !c.deletedAt).sort((x, y) => x.date.localeCompare(y.date))
  const first = list[0]
  const weekNo = (c: BodyCheckin) => Math.round((Date.parse(weekStart(c.date)) - Date.parse(weekStart(first!.date))) / 604800000) + 1
  const angles = usedAngles(list)
  const angle = angles.includes(ang) ? ang : (angles[0] ?? 'frente')
  const photoOf = (c: BodyCheckin) => c.photos.find((p) => p.angle === angle)
  const left = list.find((c) => c.id === a) ?? first
  const right = list.find((c) => c.id === b) ?? list[list.length - 1]
  const thisWeek = list.find((c) => weekStart(c.date) === weekStart(today))
  const openWeek = () => setDlg({ checkin: thisWeek ?? null, date: thisWeek?.date ?? saturdayOf(today) })
  const weeks = list.map((c) => ({ value: c.id, label: `Semana ${weekNo(c)}` }))

  // as medidas entre as duas semanas escolhidas
  const [lo, hi] = left && right && left.date > right.date ? [right, left] : [left, right]
  const between = list.filter((c) => lo && hi && c.date >= lo.date && c.date <= hi.date)
  const allM = [{ key: 'peso', label: 'Peso', unit: 'kg' }, ...measures.map((m) => ({ ...m, unit: 'cm' }))].map((m) => ({ ...m, pts: measureSeries(between, m.key, 'semana') })).filter((m) => m.pts.length)
  const mShown = shown.value.medidas ?? allM.map((m) => m.key)
  const count = new Map<string, number>()
  for (const l of data.logs) for (const e of l.entries) if (e.sets.some((s) => s.load)) count.set(e.exerciseId, (count.get(e.exerciseId) ?? 0) + 1)
  const allE = [...count]
    .sort((x, y) => y[1] - x[1])
    .map(([id]) => ({ id, label: data.exercises.find((e) => e.id === id)?.name ?? data.logs.flatMap((l) => l.entries).find((e) => e.exerciseId === id)?.name ?? 'Exercício', values: exerciseEvolution(data.logs, id).flatMap((p) => (p.load === null ? [] : [p.load])) }))
    .filter((e) => e.values.length)
  const eShown = shown.value.exercicios ?? allE.slice(0, 6).map((e) => e.id)

  const figure = (c: BodyCheckin) => {
    const p = photoOf(c)
    return (
      <figure>
        <button type="button" className="ev-pic" aria-label={`Abrir a semana ${weekNo(c)}`} onClick={() => setDlg({ checkin: c, date: c.date })}>
          {p ? (
            <MediaView media={{ ref: p.ref, type: 'imagem' }} />
          ) : (
            <span>
              <Camera aria-hidden /> Pôr uma foto
            </span>
          )}
        </button>
        <figcaption>
          <b>Semana {weekNo(c)}</b>
          <small>{dateShort(c.date)}</small>
        </figcaption>
      </figure>
    )
  }
  return (
    <>
      <PageHeader page={pageByKey('treinos-evolucao')!} />
      <div className={WRAP}>
        <ToolbarTop
          tabs={
            left && right && list.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <PillSelect label="Comparar" value={left.id} options={weeks} onChange={setA} />
                <PillSelect label="com" value={right.id} options={weeks} onChange={setB} />
                {angles.length > 1 && <PillSelect label="Foto" value={angle} options={angles.map((x) => ({ value: x, label: angleLabel(x) }))} onChange={setAng} />}
              </div>
            ) : undefined
          }
        >
          <Button size="sm" onClick={openWeek}>
            <Plus /> Semana
          </Button>
        </ToolbarTop>
        {left && right ? (
          <>
            <div className="ev-two">
              <section className="ev-box" aria-label="Comparar as fotos">
                <div className="ev-pics">
                  {figure(left)}
                  {left.id !== right.id ? figure(right) : <p className="m-0 self-center text-center text-sm text-muted">Na semana que vem, a nova foto aparece aqui para comparar.</p>}
                </div>
              </section>
              <section className="ev-box" aria-label="Medidas">
                <header>
                  <h2>Medidas</h2>
                  <button type="button" className="icon-btn" aria-label="Escolher as medidas" title="Escolher as medidas" onClick={() => setPick('medidas')}>
                    <Pencil />
                  </button>
                </header>
                {allM.some((m) => mShown.includes(m.key)) ? (
                  <ul className="ev-md">
                    {allM
                      .filter((m) => mShown.includes(m.key))
                      .map((m) => (
                        <Row key={m.key} label={m.label} values={m.pts.map((p) => p.value)} unit={m.unit} change={seriesChange(m.pts)} />
                      ))}
                  </ul>
                ) : (
                  <p className="m-0 text-sm text-muted">Nenhuma medida nestas semanas. Elas são opcionais: anote só as que quiser.</p>
                )}
              </section>
            </div>
            <section aria-label="Semana a semana">
              <h2 className="ev-h">Semana a semana</h2>
              <ul className="ev-weeks">
                <li className="is-new">
                  <button type="button" onClick={openWeek}>
                    <i>
                      <Camera aria-hidden />
                    </i>
                    Esta semana
                  </button>
                </li>
                {[...list].reverse().map((c) => {
                  const p = photoOf(c) ?? c.photos[0]
                  return (
                    <li key={c.id}>
                      <button type="button" aria-pressed={c.id === right.id} aria-label={`Comparar com a semana ${weekNo(c)}`} onClick={() => setB(c.id)}>
                        <i>{p ? <MediaView media={{ ref: p.ref, type: 'imagem' }} /> : <span>{c.weight != null ? `${num(c.weight)} kg` : dateShort(c.date)}</span>}</i>
                        Sem. {weekNo(c)}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        ) : (
          <section className="ev-box ev-start">
            <Camera aria-hidden />
            <div>
              <h2>Comece a sua primeira semana</h2>
              <p className="m-0">Uma foto e as medidas que você quiser. Nada é obrigatório, e na semana que vem você já compara.</p>
            </div>
            <Button onClick={openWeek}>
              <Plus /> Registrar esta semana
            </Button>
          </section>
        )}
        {allE.length > 0 && (
          <section className="ev-box" aria-label="Cargas dos exercícios">
            <header>
              <h2>Cargas dos exercícios</h2>
              <button type="button" className="icon-btn" aria-label="Escolher os exercícios" title="Escolher os exercícios" onClick={() => setPick('exercicios')}>
                <Pencil />
              </button>
            </header>
            <ul className="ev-md is-load">
              {allE
                .filter((e) => eShown.includes(e.id))
                .map((e) => (
                  <Row key={e.id} label={e.label} values={e.values} unit="kg" change={seriesChange(e.values.map((value) => ({ value })))} />
                ))}
            </ul>
          </section>
        )}
        <TrainingEvolution data={data} />
        <HistoryTab data={data} />
      </div>
      <PickRows title="Escolher as medidas" open={pick === 'medidas'} onClose={() => setPick(null)} options={[{ id: 'peso', label: 'Peso' }, ...measures.map((m) => ({ id: m.key, label: m.label }))]} value={shown.value.medidas ?? ['peso', ...measures.map((m) => m.key)]} onChange={(medidas) => shown.save({ ...shown.value, medidas })} />
      <PickRows title="Escolher os exercícios" open={pick === 'exercicios'} onClose={() => setPick(null)} options={allE} value={eShown} onChange={(exercicios) => shown.save({ ...shown.value, exercicios })} />
      <CheckinDialog data={data} state={dlg} measures={measures} customMeasures={extra.value.medidas} onAddMeasure={(m) => extra.save({ medidas: [...extra.value.medidas, m] })} onClose={() => setDlg(null)} />
    </>
  )
}
