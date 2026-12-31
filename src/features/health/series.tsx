import { catalogRows, readyRecord } from '@/domain/exercises'
import { movementOf } from '@/domain/movement/library'
import { MoveStill } from './MoveStage'
import { useKeepReady } from './keepReady'
import { useModalities } from './useModalities'
import { useFitDays } from './fitDays'
import { useState, type CSSProperties } from 'react'
import { Check, Plus, Search } from 'lucide-react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { useInsert, useUpdate } from '@/data/hooks'
import type { FitExercise, FitSession, FitSessionItem } from '@/domain/entities'
import { modalityColor, prescription, prescriptionLabel, sameModality, WEEKDAY_ABBR, WEEKDAY_LONG } from '@/domain/health'
import { newId } from '@/lib/id'
import { fold } from '@/lib/search'
import { cn } from '@/lib/cn'
import { HEALTH_COLOR, MediaView, NoDemo, type HealthData } from './parts'

const itemId = () => newId().slice(0, 8)

/** Os 7 dias como botões: tocar liga/desliga a série naquele dia (a série se repete toda semana nos dias ligados). */
export function DayChips({ session, color, size = 'md' }: { session: FitSession; color?: string; size?: 'sm' | 'md' }) {
  const setDays = useFitDays()
  const toggle = (wd: number) => {
    const on = session.weekdays.includes(wd)
    setDays(session, on ? session.weekdays.filter((d) => d !== wd) : [...session.weekdays, wd])
  }
  return (
    <div className={cn('fit-days', size === 'sm' && 'is-sm')} role="group" aria-label={`Dias de ${session.name}`} style={{ '--m': color ?? session.color ?? modalityColor(session.modality) } as CSSProperties}>
      {WEEKDAY_ABBR.map((d, wd) => {
        const on = session.weekdays.includes(wd)
        return (
          <button key={wd} type="button" className={cn('fit-dayc', on && 'is-on')} aria-pressed={on} aria-label={`${WEEKDAY_LONG[wd]}: ${session.name}`} title={WEEKDAY_LONG[wd]} onClick={() => toggle(wd)}>
            {size === 'sm' ? d[0] : d}
          </button>
        )
      })}
    </div>
  )
}

/** Mexer nos exercícios de uma série, direto (sem abrir a janela de editar a série). */
export function useSessionItems(session: FitSession | undefined) {
  const update = useUpdate('fit_sessions')
  const save = (items: FitSessionItem[]) => session && update.mutate({ id: session.id, patch: { items } })
  const items = session?.items ?? []
  return {
    add: (ids: string[]) => save([...items, ...ids.map((exerciseId) => ({ id: itemId(), exerciseId }))]),
    remove: (id: string) => save(items.filter((x) => x.id !== id)),
    move: (i: number, d: -1 | 1) => {
      const next = [...items]
      const [m] = next.splice(i, 1)
      next.splice(i + d, 0, m!)
      save(next)
    },
    set: (id: string, patch: Partial<FitSessionItem>) => save(items.map((x) => (x.id === id ? { ...x, ...patch } : x))),
  }
}

/**
 * Escolher vários exercícios da biblioteca de uma vez (com busca, modalidade e grupo),
 * ou criar um novo pelo nome ali mesmo. Uma janela só, sem outra por cima.
 */
export function ExercisesPickerDialog({ data, open, title, modality, already = [], onAdd, onClose }: { data: HealthData; open: boolean; title: string; modality?: string | null; already?: string[]; onAdd: (ids: string[]) => void; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={title} eyebrow="Adicionar exercícios" accent={HEALTH_COLOR}>
      {open && <PickerBody data={data} modality={modality ?? ''} already={already} onAdd={onAdd} onClose={onClose} />}
    </Dialog>
  )
}

function PickerBody({ data, modality, already, onAdd, onClose }: { data: HealthData; modality: string; already: string[]; onAdd: (ids: string[]) => void; onClose: () => void }) {
  const insert = useInsert('fit_exercises')
  const [q, setQ] = useState('')
  const [wanted, setMod] = useState(modality)
  const [region, setRegion] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [created, setCreated] = useState<FitExercise[]>([])
  const keep = useKeepReady()
  const { list: saved } = useModalities()
  const ready = catalogRows(data.exercises, saved).filter((r) => !r.ex)
  const all = [...data.exercises, ...created.filter((c) => !data.exercises.some((e) => e.id === c.id)), ...ready.map((r) => ({ ...readyRecord(r.m!, saved), id: r.id, createdAt: '', updatedAt: '' }) as FitExercise)]
  const mods = [...new Set([...saved.map((m) => m.name).filter((n) => all.some((e) => sameModality(e.modality, n))), ...all.map((e) => e.modality?.trim()).filter((x): x is string => !!x)])]
  const mod = mods.find((m) => sameModality(m, wanted)) ?? ''
  const regions = [...new Set(all.filter((e) => !mod || sameModality(e.modality, mod)).map((e) => e.region?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const fq = fold(q.trim())
  const list = all.filter((e) => (!mod || sameModality(e.modality, mod)) && (!region || fold(e.region ?? '') === fold(region)) && (!fq || fold(`${e.name} ${e.region ?? ''} ${e.modality ?? ''}`).includes(fq)))
  const exact = all.some((e) => fold(e.name.trim()) === fq)
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const create = () => {
    const name = q.trim()
    if (!name) return
    const rec = { name, modality: mod || modality || null, region: region || null, description: null, objective: null, media: [], guidance: null, startPosition: null, steps: [], sets: null, reps: null, load: null, duration: null, distance: null, restSec: null, notes: null, adaptations: null, favorite: false, position: Date.now() }
    const id = insert.mutate(rec)
    const now = new Date().toISOString()
    setCreated((c) => [...c, { ...rec, id, createdAt: now, updatedAt: now } as FitExercise])
    setPicked((p) => [...p, id])
    setQ('')
  }
  return (
    <div className="fit-pick">
      <label className="fit-picker-search">
        <Search className="h-4 w-4" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (q.trim() && !exact) create()
            }
          }}
          placeholder="Buscar ou criar exercício"
          aria-label="Buscar ou criar exercício"
        />
      </label>
      {mods.length > 0 && (
        <div className="fit-pick-chips" role="group" aria-label="Modalidade">
          {['', ...mods].map((m) => (
            <button key={m || 'todas'} type="button" className={cn('fit-chip', sameModality(mod, m) && 'is-on')} aria-pressed={sameModality(mod, m)} style={{ '--m': m ? modalityColor(m) : HEALTH_COLOR } as CSSProperties} onClick={() => { setMod(m); setRegion('') }}>
              {m || 'Todas'}
            </button>
          ))}
        </div>
      )}
      {regions.length > 0 && (
        <div className="fit-pick-chips is-sub" role="group" aria-label="Grupo ou região">
          {['', ...regions].map((r) => (
            <button key={r || 'todos'} type="button" className={cn('fit-chip is-sub', fold(region) === fold(r) && 'is-on')} aria-pressed={fold(region) === fold(r)} onClick={() => setRegion(r)}>
              {r || 'Todos'}
            </button>
          ))}
        </div>
      )}
      <ul className="fit-pick-list" aria-label="Exercícios da biblioteca">
        {list.map((e) => {
          const on = picked.includes(e.id)
          const inside = already.includes(e.id)
          return (
            <li key={e.id}>
              <button type="button" className={cn('fit-pick-ex', on && 'is-on')} aria-pressed={on} onClick={() => toggle(e.id)}>
                <span className="fit-pick-check" aria-hidden>
                  {on && <Check />}
                </span>
                {e.media[0] ? <MediaView media={e.media[0]} className="fit-mini" /> : movementOf(e) ? <MoveStill m={movementOf(e)!} className="fit-mini" /> : <NoDemo compact className="fit-mini fit-mini-nodemo" />}
                <span className="min-w-0 flex-1 text-left">
                  <b className="block truncate">{e.name}</b>
                  <small className="text-muted">{[e.modality, e.region, inside ? 'já está neste treino' : null].filter(Boolean).join(' · ') || 'sem modalidade'}</small>
                </span>
              </button>
            </li>
          )
        })}
        {!list.length && !q.trim() && <li className="text-sm text-muted">{all.length ? 'Nenhum exercício com esse filtro.' : 'Sua biblioteca está vazia. Escreva o nome acima para criar o primeiro.'}</li>}
      </ul>
      {q.trim() && !exact && (
        <button type="button" className="fit-pick-new" onClick={create}>
          <Plus className="h-4 w-4" aria-hidden /> Criar “{q.trim()}”{mod || modality ? ` (${mod || modality}${region ? ` · ${region}` : ''})` : ''}
        </button>
      )}
      <p className="m-0 text-xs text-muted">O exercício novo entra só com o nome. A demonstração e o “como executar” você completa depois, na página dele.</p>
      <div className="fit-pick-foot">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={!picked.length}
          onClick={() => {
            // o pronto escolhido entra no catálogo dela agora
            onAdd(picked.map((id) => ready.find((r) => r.id === id)?.m).map((m, i) => (m ? keep(m).id : picked[i]!)))
            onClose()
          }}
        >
          {picked.length ? `Adicionar ${picked.length} ${picked.length === 1 ? 'exercício' : 'exercícios'}` : 'Escolha os exercícios'}
        </Button>
      </div>
    </div>
  )
}

/** Janela pequena: séries, repetições, carga, tempo e descanso de um exercício só nesta série. */
export function ItemRxDialog({ item, exercise, onSave, onClose }: { item: FitSessionItem | null; exercise: FitExercise | undefined; onSave: (patch: Partial<FitSessionItem>) => void; onClose: () => void }) {
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()} title={exercise?.name ?? 'Exercício'} eyebrow="Neste treino" accent={HEALTH_COLOR}>
      {item && <RxForm key={item.id} item={item} exercise={exercise} onSave={onSave} onClose={onClose} />}
    </Dialog>
  )
}

function RxForm({ item, exercise: ex, onSave, onClose }: { item: FitSessionItem; exercise: FitExercise | undefined; onSave: (patch: Partial<FitSessionItem>) => void; onClose: () => void }) {
  const [f, setF] = useState({ sets: item.sets != null ? String(item.sets) : '', reps: item.reps ?? '', load: item.load ?? '', duration: item.duration ?? '', rest: item.restSec != null ? String(item.restSec) : '', notes: item.notes ?? '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const int = (v: string) => (v.trim() && Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : null)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({ sets: int(f.sets), reps: f.reps.trim() || null, load: f.load.trim() || null, duration: f.duration.trim() || null, restSec: int(f.rest), notes: f.notes.trim() || null })
        onClose()
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Séries" inputMode="numeric" value={f.sets} onChange={set('sets')} placeholder={ex?.sets != null ? String(ex.sets) : 'ex.: 3'} />
        <TextField label="Repetições" value={f.reps} onChange={set('reps')} maxLength={40} placeholder={ex?.reps ?? 'ex.: 12'} />
        <TextField label="Carga" value={f.load} onChange={set('load')} maxLength={40} placeholder={ex?.load ?? 'ex.: 10 kg'} />
        <TextField label="Tempo" value={f.duration} onChange={set('duration')} maxLength={40} placeholder={ex?.duration ?? 'ex.: 40 s'} />
        <TextField label="Descanso (s)" inputMode="numeric" value={f.rest} onChange={set('rest')} placeholder={ex?.restSec != null ? String(ex.restSec) : 'ex.: 60'} />
      </div>
      <TextField label="Observação neste treino" value={f.notes} onChange={set('notes')} maxLength={1000} />
      <p className="m-0 text-xs text-muted">Em branco, vale o que está no cadastro do exercício{ex && prescriptionLabel(prescription({ id: 'x', exerciseId: ex.id }, ex)) ? ` (${prescriptionLabel(prescription({ id: 'x', exerciseId: ex.id }, ex))})` : ''}.</p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/** Pela página do exercício: em quais séries ele está (marcar põe no fim da série, desmarcar tira). */
export function AddToSeriesDialog({ data, exercise, open, onClose }: { data: HealthData; exercise: FitExercise; open: boolean; onClose: () => void }) {
  const update = useUpdate('fit_sessions')
  const list = data.sessions.filter((s) => !s.archived).sort((a, b) => Number(sameModality(b.modality, exercise.modality)) - Number(sameModality(a.modality, exercise.modality)))
  const toggle = (s: FitSession) => {
    const has = s.items.some((it) => it.exerciseId === exercise.id)
    update.mutate({ id: s.id, patch: { items: has ? s.items.filter((it) => it.exerciseId !== exercise.id) : [...s.items, { id: itemId(), exerciseId: exercise.id }] } })
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={`Pôr “${exercise.name}” num treino`} eyebrow="Catálogo de treinos" accent={HEALTH_COLOR}>
      <div className="flex flex-col gap-3">
        {list.length ? (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {list.map((s) => {
              const on = s.items.some((it) => it.exerciseId === exercise.id)
              return (
                <li key={s.id}>
                  <button type="button" className={cn('fit-pick-row', on && 'is-on')} aria-pressed={on} style={{ '--m': s.color ?? modalityColor(s.modality) } as CSSProperties} onClick={() => toggle(s)}>
                    <span className="fit-pick-check" aria-hidden>
                      {on && <Check />}
                    </span>
                    <span className="min-w-0 flex-1 text-left">
                      <b className="block">{s.name}</b>
                      <small className="text-muted">{[s.modality, `${s.items.length} exerc.`, s.weekdays.length ? s.weekdays.map((d) => WEEKDAY_ABBR[d]).join(', ') : 'sem dia'].filter(Boolean).join(' · ')}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">Você ainda não tem treinos. Crie um em Treinos › Catálogo de treinos.</p>
        )}
        <div className="flex justify-end">
          <Button onClick={onClose}>Pronto</Button>
        </div>
      </div>
    </Dialog>
  )
}
