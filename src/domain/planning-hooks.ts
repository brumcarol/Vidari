import { useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { nowISO } from '@/lib/id'
import type { PlanCycle } from './entities'
import { ownerId } from './favorites-hooks'
import { cycleId, PLAN_PREFS, type PlanKind, type PlanPrefs } from './planning'
import { stepsOf } from './planning-stages'

const EMPTY: never[] = []
type Change = Partial<PlanCycle> | ((c: PlanCycle) => Partial<PlanCycle>)
const blank = (kind: PlanKind, key: string): PlanCycle => ({ id: '', createdAt: '', updatedAt: '', kind, key, startedAt: nowISO(), done: false, doneAt: null, taskDate: null, current: null, steps: {}, notes: {}, priorities: [], picks: [], roster: [], snaps: {} })

/** Mexe no planejamento de um mês ou semana; ele nasce na primeira mudança, sempre com o mesmo id (nunca dois do mesmo período). */
export function useCyclePatch() {
  const list = (useCollection('plan_cycles').data ?? EMPTY) as PlanCycle[]
  const latest = useRef(list)
  latest.current = list
  const waiting = useRef(new Map<string, PlanCycle>())
  const insert = useInsert('plan_cycles')
  const update = useUpdate('plan_cycles')
  const run = (c: PlanCycle, ch: Change) => (typeof ch === 'function' ? ch(c) : ch)
  return (kind: PlanKind, key: string, change: Change) => {
    const find = () => latest.current.find((x) => x.kind === kind && x.key === key)
    const e = find()
    if (e) {
      const patch = run(e, change)
      // duas mudanças seguidas (marcar e avançar) não se apagam
      latest.current = latest.current.map((x) => (x === e ? { ...e, ...patch } : x))
      return void update.mutate({ id: e.id, patch: { ...patch, ...(e.deletedAt ? { deletedAt: null } : {}) } })
    }
    const w = waiting.current
    const k = `${kind}:${key}`
    const cur = w.get(k)
    const base = cur ?? blank(kind, key)
    w.set(k, { ...base, ...run(base, change) })
    if (cur) return
    void ownerId().then((owner) => {
      const all: Partial<PlanCycle> = { ...(w.get(k) ?? base) }
      for (const x of ['id', 'createdAt', 'updatedAt', 'deletedAt'] as const) delete all[x]
      w.delete(k)
      if (!owner) return
      const now = find()
      if (now) update.mutate({ id: now.id, patch: all })
      else insert.mutate({ ...all, id: cycleId(owner, kind, key), kind, key } as never)
    })
  }
}
/** Concluir ou reabrir, pela página ou pelo Calendário. Ao concluir, guarda as etapas daquele dia. */
export function useFinishCycle() {
  const patch = useCyclePatch()
  const pref = (useCollection('preferences').data ?? EMPTY as { key: string; data: unknown; deletedAt?: string | null }[]).find((p) => p.key === 'planejamento' && !p.deletedAt)?.data as Partial<PlanPrefs> | undefined
  return (id: string, done: boolean) => {
    const kind: PlanKind = id.startsWith('mes:') ? 'mes' : 'semana'
    const key = id.slice(id.indexOf(':') + 1)
    const roster = stepsOf(kind, key, { ...PLAN_PREFS, ...pref }).map((s) => ({ id: s.id, name: s.name, group: s.group }))
    patch(kind, key, done ? { done, doneAt: nowISO(), roster } : { done, doneAt: null })
  }
}
