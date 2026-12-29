import { useFitDays } from '../health/fitDays'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { PAGES } from '@/config/navigation'
import { DECOR, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { timesPerPeriod } from '@/domain/house'
import { currentDraft, draftDays, planChanges, type PlanDraft, type PlanTask } from '@/domain/plan'
import { pillarVar } from '@/domain/pillars'
import { AREA_LABELS, STUDY_COLOR } from '@/domain/studies'
import { groupPlanId, planBase, planSessionOf, studyPlanOps } from '@/domain/study-plan'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { roomColor } from '../house/HouseItem'
import type { RoutineBlock } from '@/domain/entities'
import { durationLabel as minutesText, miniStepCount, stepTree } from '@/domain/mini-routines'
import { newId } from '@/lib/id'
import type { Space, SpaceTask } from '../house/space'
import { isPractice, moonsOf, whenOf, type SpiritArea } from '@/domain/practices'
import { StudyAdder } from './StudyAdder'
import type { WeekItem, WeekSource } from './WeekPlanner'

const EMPTY: never[] = []
const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)
const same = (a: number[], b: number[]) => a.length === b.length && sorted(a).every((x, i) => x === sorted(b)[i])

/** Cor da página (a escolhida por ela; sem cor própria, uma fixa para cada página ficar diferente das outras). */
export function usePageColor(key: string, fallback: string) {
  const tokens = useGlobalTokens()
  const page = PAGES.find((p) => p.key === key)
  const c = page ? pageIconColor(page, tokens) : null
  return !c || c === 'var(--v-brand)' ? fallback : c
}

/** No Montar a rotina geral valem as cores da prévia aprovada (22/12), a não ser que ela tenha escolhido uma cor para a página. */
export function usePlanColor(key: string, fallback: string) {
  const tokens = useGlobalTokens()
  return tokens[DECOR.color(key)] || fallback
}

/** Casa ou Beleza: as de toda semana e as de todo dia, com o mesmo rascunho do “Montar a rotina” da página. */
export function useSpaceWeek(space: Space, label: string, color: string): WeekSource {
  const pref = usePreference<{ draft: PlanDraft | null }>(`montar-${space.key}`, { draft: null })
  const tasks = space.tasks as (SpaceTask & PlanTask)[]
  const isIn = (t: PlanTask) => space.inRoutine(t as SpaceTask)
  const base = currentDraft(tasks, isIn)
  const draft = pref.value.draft ?? { week: {}, month: {}, daily: {} }
  const items: WeekItem[] = tasks
    .map((t) => {
      const days = draftDays(draft, base, t)
      const room = space.rooms.find((r) => r.id === t.roomId)
      const common = { slot: `tarefa:${t.id}`, at: t.timeOfDay ?? null, period: t.period ?? null, id: t.id, title: t.title, sub: room?.name ?? space.w.noRoom, color: roomColor(space.rooms, t) ?? color, minutes: t.minutes ?? null }
      return t.frequency === 'diario' ? { ...common, days: [], times: 0, daily: true, dailyOn: draft.daily[t.id] ?? base.daily[t.id] ?? false } : { ...common, month: t.frequency === 'mensal', days, times: Math.max(timesPerPeriod(t), days.length) }
    })
  const changes = planChanges(tasks, isIn, draft)
  return {
    key: space.key,
    label,
    color,
    items,
    setDays: (id, days) => pref.save({ draft: tasks.find((t) => t.id === id)?.frequency === 'mensal' ? { ...draft, month: { ...draft.month, [id]: days } } : { ...draft, week: { ...draft.week, [id]: days } } }),
    setMany: (d) => pref.save({ draft: { ...draft, week: { ...draft.week, ...d } } }),
    toggleDaily: (id) => pref.save({ draft: { ...draft, daily: { ...draft.daily, [id]: !(draft.daily[id] ?? base.daily[id] ?? false) } } }),
    dirty: changes.length,
    hasDraft: !!pref.value.draft,
    confirm: () => {
      space.applyPlan(changes)
      pref.save({ draft: null })
    },
    reset: () => pref.save({ draft: null }),
    empty: `Nada de toda semana no ${space.w.catalog}.`,
  }
}

/** Rotina e Espiritual: as atividades de toda semana e de todo mês (as de todo dia, na faixa de cima). As da Casa e da Beleza ficam nas fontes delas. */
function useBlocksWeek({ key, label, color, keep, empty }: { key: string; label: string; color: string; keep: (b: RoutineBlock) => boolean; empty: string }): WeekSource {
  const blocks = (useCollection('routine_blocks').data ?? EMPTY).filter((b) => !b.deletedAt && !b.houseTaskId && !b.beautyTaskId && !b.onlyDate && !miniOf(b) && keep(b))
  const pref = usePreference<{ draft: Record<string, number[]> | null }>(`montar-${key}`, { draft: null })
  const update = useUpdate('routine_blocks')
  const draft = pref.value.draft ?? {}
  const baseOf = (b: RoutineBlock) => (b.frequency === 'mensal' ? (b.monthDays ?? EMPTY) : b.weekdays)
  const items: WeekItem[] = blocks.map((b) => {
    // com a Lua, ela entra sozinha: aparece nos dias dela e não se arrasta
    const auto = !!b.moonPhases?.length
    const month = b.frequency === 'mensal' && !auto
    const daily = !auto && (b.frequency ?? 'diario') === 'diario' && !b.weekdays.length
    const days = auto ? b.weekdays : (draft[b.id] ?? baseOf(b))
    const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
    const minutes = b.startTime && b.endTime ? Math.max(0, min(b.endTime) - min(b.startTime)) : null
    const moons = moonsOf(b).map((m) => m.toLowerCase()).join(', ')
    return { id: b.id, slot: `r:${b.id}`, at: b.startTime ?? null, title: b.title, brief: auto ? moons : undefined, sub: auto ? whenOf(b) : (b.startTime ?? undefined), month, auto, days: daily ? [] : days, times: daily ? 0 : Math.max(b.target ?? baseOf(b).length, days.length, 1), minutes, daily, dailyOn: daily }
  })
  const changed = blocks.filter((b) => draft[b.id] && !same(draft[b.id]!, baseOf(b)))
  // cada página limpa só o que é dela (Bruxaria e Pombagira usam o mesmo rascunho)
  const clear = () => {
    const rest = Object.fromEntries(Object.entries(draft).filter(([id]) => !blocks.some((b) => b.id === id)))
    pref.save({ draft: Object.keys(rest).length ? rest : null })
  }
  return {
    key,
    label,
    color,
    items,
    setDays: (id, days) => pref.save({ draft: { ...draft, [id]: days } }),
    setMany: (d) => pref.save({ draft: { ...draft, ...d } }),
    dirty: changed.length,
    hasDraft: blocks.some((b) => !!draft[b.id]),
    confirm: () => {
      for (const b of changed) update.mutate({ id: b.id, patch: b.frequency === 'mensal' ? { monthDays: sorted(draft[b.id]!) } : { weekdays: sorted(draft[b.id]!) } })
      clear()
    },
    reset: clear,
    empty,
  }
}
export const useRoutineWeek = (color: string) => useBlocksWeek({ key: 'rotina', label: 'Rotina', color, keep: (b) => !isPractice(b), empty: 'Nenhuma atividade de toda semana na Rotina.' })
/** As práticas da Espiritualidade, ou só as de uma tradição. */
export const useSpiritWeek = (color: string, area?: SpiritArea) => useBlocksWeek({ key: 'espiritual', label: 'Espiritual', color, keep: (b) => isPractice(b, area), empty: 'Nenhuma prática ainda. Crie no Catálogo de práticas.' })

/** Uma atividade que é só uma mini rotina posta na semana (sem horário nem outros passos): aparece na fonte das mini rotinas. */
const miniOf = (b: Pick<RoutineBlock, 'steps' | 'frequency' | 'startTime' | 'houseTaskId' | 'beautyTaskId' | 'onlyDate'>) => (b.frequency === 'semanal' && !b.startTime && !b.houseTaskId && !b.beautyTaskId && !b.onlyDate && b.steps?.length === 1 && b.steps[0]!.miniId ? b.steps[0]!.miniId : null)

/** Mini rotinas (22/12): arrastar para um dia cria (ou muda) a atividade da semana que só tem aquela mini rotina. */
export function useMiniWeek(color: string): WeekSource {
  const minis = useCollection('mini_routines').data ?? EMPTY
  const blocks = (useCollection('routine_blocks').data ?? EMPTY).filter((b) => !b.deletedAt)
  const pref = usePreference<{ draft: Record<string, number[]> | null }>('montar-minis', { draft: null })
  const insert = useInsert('routine_blocks')
  const update = useUpdate('routine_blocks')
  const remove = useRemove('routine_blocks')
  const draft = pref.value.draft ?? {}
  const blockOf = (id: string) => blocks.find((b) => miniOf(b) === id)
  const base = (id: string) => blockOf(id)?.weekdays ?? EMPTY
  const items: WeekItem[] = [...minis]
    .filter((m) => !m.deletedAt)
    .sort((a, b) => a.position - b.position)
    .map((m) => {
      const days = draft[m.id] ?? base(m.id)
      return { id: m.id, slot: `mini:${m.id}`, title: m.title, color: m.pillar ? (m.pillar === 'saude' ? '#4f8f6f' : pillarVar(m.pillar)) : undefined, sub: [`${miniStepCount(m, minis)} passos`, minutesText(stepTree([{ id: 'x', title: '', miniId: m.id }], minis)[0]?.minutes ?? 0)].filter(Boolean).join(' · '), days, times: days.length, optional: true, minutes: stepTree([{ id: 'x', title: '', miniId: m.id }], minis)[0]?.minutes ?? null }
    })
  const changed = minis.filter((m) => draft[m.id] && !same(draft[m.id]!, base(m.id)))
  return {
    key: 'minis',
    label: 'Mini rotinas',
    color,
    items,
    setDays: (id, days) => pref.save({ draft: { ...draft, [id]: days } }),
    dirty: changed.length,
    hasDraft: !!pref.value.draft,
    confirm: () => {
      for (const m of changed) {
        const weekdays = sorted(draft[m.id]!)
        const b = blockOf(m.id)
        if (b && !weekdays.length) remove.mutate(b, 'Mini rotina tirada da semana')
        else if (b) update.mutate({ id: b.id, patch: { weekdays } })
        else if (weekdays.length) insert.mutate({ title: m.title, frequency: 'semanal', weekdays, pillar: m.pillar ?? null, spiritual: false, steps: [{ id: newId().slice(0, 8), title: '', miniId: m.id }], position: blocks.length })
      }
      pref.save({ draft: null })
    },
    reset: () => pref.save({ draft: null }),
    empty: 'Nenhuma mini rotina ainda. Toque em “Nova” para criar a primeira.',
  }
}

/** Treinos: cada treino nos dias da semana (o mesmo plano da página Treinos). */
export function useFitWeek(color: string): WeekSource {
  const sessions = (useCollection('fit_sessions').data ?? EMPTY).filter((s) => !s.deletedAt && !s.archived)
  // vale na hora: é o mesmo dia da semana da página Treinos, da Rotina e do Calendário (23/12)
  const setDays = useFitDays()
  const items: WeekItem[] = sessions.map((s) => {
    const days = s.weekdays
    return { id: s.id, slot: `w:${s.id}`, at: s.time ?? null, period: s.period ? ({ manhã: 'manha', tarde: 'tarde', noite: 'noite' } as const)[s.period.toLowerCase() as 'tarde'] ?? null : null, title: s.name, sub: s.focus ?? s.modality ?? undefined, color: s.color ?? undefined, days, times: Math.max(s.weekdays.length, days.length, 1), minutes: s.durationMin ?? null }
  })
  return {
    key: 'treinos',
    label: 'Treinos',
    color,
    items,
    setDays: (id, days) => {
      const s = sessions.find((x) => x.id === id)
      if (s) setDays(s, days)
    },
    dirty: 0,
    hasDraft: false,
    confirm: () => {},
    reset: () => {},
    empty: 'Nenhum treino criado ainda.',
  }
}

type StudyDraft = { /** escolhidos dos Estudos por ela, mesmo sem “Já iniciei” */ extra?: string[]; days?: Record<string, number[]>; times?: Record<string, number>; min?: Record<string, number>; at?: Record<string, string> }

/** Estudos: os “estudando agora” (Já iniciei ou Em andamento), os que já têm sessão na rotina e os que ela escolher (tópico, idioma, país ou categoria). */
export function useStudyWeek(color: string = STUDY_COLOR): WeekSource {
  const topics = useCollection('study_topics').data ?? EMPTY
  const groups = useCollection('study_groups').data ?? EMPTY
  const events = useCollection('events').data ?? EMPTY
  const pref = usePreference<{ draft: StudyDraft | null }>('montar-estudos', { draft: null })
  const insert = useInsert('events')
  const update = useUpdate('events')
  const remove = useRemove('events')
  const today = todayISO()
  const draft = pref.value.draft ?? {}
  const save = (d: StudyDraft) => pref.save({ draft: d })
  const extra = draft.extra ?? EMPTY
  const list = [
    ...topics
      .filter((t) => !t.deletedAt && (t.status === 'em_andamento' || t.status === 'ja_iniciei' || extra.includes(t.id) || !!planSessionOf(events, t.id, today)))
      .map((t) => ({ id: t.id, title: t.title, area: t.area, groupId: t.groupId, tint: t.kind === 'pais' ? t.info.c1 : null })),
    ...groups
      .filter((g) => !g.deletedAt && (extra.includes(groupPlanId(g.id)) || !!planSessionOf(events, groupPlanId(g.id), today)))
      .map((g) => ({ id: groupPlanId(g.id), title: g.name, area: g.area, groupId: g.parentId, tint: g.color })),
  ]
  const groupName = (id?: string | null) => {
    const g = id ? groups.find((x) => x.id === id) : undefined
    const p = g?.parentId ? groups.find((x) => x.id === g.parentId) : undefined
    return { label: p?.name ?? g?.name, color: p?.color ?? g?.color ?? null }
  }
  const plan = list.map((t) => {
    const base = planBase(events, t.id, today)
    const days = draft.days?.[t.id] ?? base.days
    return { t, base, days, times: draft.times?.[t.id] ?? Math.max(base.days.length, 2), minutes: draft.min?.[t.id] ?? base.minutes ?? 30, at: draft.at?.[t.id] ?? base.at ?? '19:00' }
  })
  const ops = studyPlanOps(
    events,
    plan.map((p) => ({ topicId: p.t.id, title: p.t.title, days: p.days, at: p.at, minutes: p.minutes })),
    today,
  )
  const set = <K extends Exclude<keyof StudyDraft, 'extra'>>(k: K, id: string, v: NonNullable<StudyDraft[K]>[string]) => save({ ...draft, [k]: { ...(draft[k] ?? {}), [id]: v } })
  const items: WeekItem[] = plan.map(({ t, days, times, minutes, at }) => {
    const g = groupName(t.groupId)
    return {
      id: t.id,
      slot: `estudo:${t.id}`,
      at,
      title: t.title,
      brief: `${minutes} min`,
      sub: [g.label ?? AREA_LABELS[t.area], `${times}× na semana · ${minutes} min · ${at}`].join(' · '),
      color: t.tint ?? g.color ?? color,
      days,
      times: Math.max(times, days.length),
      minutes,
      extra: (
        <div className="wk-study-opts" role="group" aria-label={`Como estudar ${t.title}`}>
          <label>
            <span>Vezes</span>
            <select value={times} onChange={(e) => set('times', t.id, Number(e.target.value))} aria-label={`Vezes na semana: ${t.title}`}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n}× na semana
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Duração</span>
            <select value={minutes} onChange={(e) => set('min', t.id, Number(e.target.value))} aria-label={`Duração: ${t.title}`}>
              {[15, 20, 30, 45, 60, 90, 120].map((n) => (
                <option key={n} value={n}>
                  {n < 60 ? `${n} min` : `${n / 60} h`}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Horário</span>
            <input type="time" value={at} onChange={(e) => e.target.value && set('at', t.id, e.target.value)} aria-label={`Horário: ${t.title}`} />
          </label>
        </div>
      ),
    }
  })
  return {
    key: 'estudos',
    label: 'Estudos',
    color,
    items,
    setDays: (id, days) => set('days', id, days),
    setMany: (d) => save({ ...draft, days: { ...(draft.days ?? {}), ...d } }),
    dirty: ops.length,
    hasDraft: !!pref.value.draft,
    confirm: () => {
      for (const o of ops) {
        if (o.op === 'create') insert.mutate(o.data)
        else if (o.op === 'update') update.mutate({ id: o.id, patch: o.patch })
        else {
          const e = events.find((x) => x.id === o.id)
          if (e) remove.mutate(e)
        }
      }
      // o que foi escolhido e ainda não tem dia continua esperando em “Para encaixar”
      const waiting = extra.filter((id) => !plan.find((p) => p.t.id === id)?.days.length)
      pref.save({ draft: waiting.length ? { extra: waiting } : null })
    },
    reset: () => pref.save({ draft: null }),
    adder: <StudyAdder topics={topics} groups={groups} has={list.map((t) => t.id)} onAdd={(id) => save({ ...draft, extra: [...extra, id] })} />,
    empty: 'Nenhum estudo na rotina ainda. Escolha abaixo (ou marque um tópico como “Já iniciei” e ele aparece aqui).',
  }
}
