import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { useCalendarData } from '@/domain/calendar-hooks'
import type { PlanCycle } from '@/domain/entities'
import { goalProgress } from '@/domain/goals'
import { PLAN_PREFS, type PlanKind, type PlanPrefs, type SnapItem } from '@/domain/planning'
import { useCyclePatch } from '@/domain/planning-hooks'
import { PLAN_COLLECTIONS, type PlanData } from '@/domain/planning-rows'
import type { StageDef, StageGroup } from '@/domain/planning-stages'
import { chosenPageColor, useGlobalTokens } from '@/design-system/theme/decor'
import { DEFAULT_TOKENS } from '@/design-system/tokens/definitions'
import { todayISO } from '@/lib/format'
import { groupByKey, pageByKey } from '@/config/navigation'
import { useFinSettings, useFinSync } from '../finance/useFinance'
import { useFood } from '../food/useFood'
import { useGoals } from '../goals/useGoals'
import { bandColor } from '../monthfav/ui'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []

/** Tudo do Planejamento num lugar só. As linhas são os registros das páginas; aqui só mora o andamento. */
export function usePlanning() {
  const cycles = useCollection('plan_cycles')
  const pref = usePreference<PlanPrefs>('planejamento', PLAN_PREFS)
  const cal = useCalendarData()
  const goals = useGoals()
  const food = useFood()
  const fin = useFinSettings()
  // os vencimentos do mês que vem nascem aqui também, sem precisar abrir Finanças antes
  useFinSync()
  // a lista é fixa: a ordem dos ganchos nunca muda
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const qs = PLAN_COLLECTIONS.map((c) => useCollection(c))
  const lists = qs.map((q) => q.data)
  const today = todayISO()
  const d = useMemo(() => {
    const all = Object.fromEntries(PLAN_COLLECTIONS.map((c, i) => [c, lists[i] ?? EMPTY]))
    return {
      ...all,
      cal: cal.data,
      today,
      goalInfo: Object.fromEntries(goals.goals.map((g) => [g.id, goalProgress(g, goals.src, today).label])),
      isHome: (id: string) => {
        const it = food.byId.get(id)
        return !!it && (food.stockCatOf(it)?.group ?? (it.kind === 'produto' ? 'casa' : 'alimentacao')) === 'casa'
      },
      budget: fin.settings.monthlyLimit,
    } as unknown as PlanData
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...lists, cal.data, goals.goals, goals.src, today, food.items, food.marketCats, fin.settings.monthlyLimit])
  const list = useMemo(() => ((cycles.data ?? EMPTY) as PlanCycle[]).filter((c) => !c.deletedAt), [cycles.data])
  return {
    d,
    food,
    fin,
    cycles: list,
    prefs: pref.value,
    savePrefs: pref.save,
    patch: useCyclePatch(),
    cycleOf: (kind: PlanKind, key: string) => list.find((c) => c.kind === kind && c.key === key),
    ready: !pref.loading && !cycles.isLoading && !cal.isLoading && qs.every((q) => !q.isLoading),
    failed: cycles.isError,
    /** como a semana estava na última vez em que ela olhou (no plano do mês ou na revisão) */
    lastSnap: (weekFrom: string): { at: string; items: SnapItem[]; from: PlanKind } | null =>
      list
        .flatMap((c) => (c.snaps[weekFrom] ? [{ ...c.snaps[weekFrom]!, from: c.kind }] : []))
        .sort((a, b) => b.at.localeCompare(a.at))[0] ?? null,
  }
}
export type Planning = ReturnType<typeof usePlanning>

const GROUP_COLOR: Record<StageGroup | 'semanas', string> = { organizacao: '#5b4590', interesses: '#2f6a78', palavras: '#7a2f4c', financas: '#2f6b4f', corpo: '#94503a', saude: '#9b3a50', estudos: '#3a5fa8', espiritualidade: '#7c3579', beleza: '#a23a68', semanas: '#5b4590' }
/** A cor da etapa: a que ela escolheu para a página, senão a do pilar, senão a do grupo (escurecida só o bastante para ler). */
export function useStageColor() {
  const tokens = useGlobalTokens()
  return (group: StageGroup | 'semanas', stage?: StageDef) => {
    const page = stage?.page ?? pageByKey('planejamento')!
    const chosen = group === 'semanas' ? chosenPageColor(pageByKey('planejamento')!, tokens) : chosenPageColor(page, tokens)
    const key = `pillar.${stage?.page?.pillar ?? (groupByKey(group as StageGroup)?.page ? group : '')}`
    const pillar = tokens[key] ?? DEFAULT_TOKENS[key]
    return bandColor(chosen ?? (typeof pillar === 'string' ? pillar : GROUP_COLOR[group]))
  }
}

export type PlanSearch = { parte?: string; m?: string; s?: string; e?: string; sub?: string }
export function usePlanNav() {
  const navigate = useNavigate()
  return {
    go: (search: PlanSearch) => void navigate({ to: '/planejamento', search } as never),
    page: (to: string, search?: Record<string, string>) => void navigate({ to, search: search ?? {} } as never),
  }
}
