import { useEffect } from 'react'
import { useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { monthToPlan, weekToReview } from '@/domain/planning'
import { startOfWeekISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { Pills } from '../monthfav/ui'
import { usePlanNav, usePlanning, type PlanSearch } from './data'
import { History } from './History'
import { Month } from './Month'
import { Overview } from './Overview'
import { PlanSettings } from './Settings'
import { WeekReview } from './WeekReview'
import './planning.css'

const TABS = [['geral', 'Visão geral'], ['mes', 'Planejamento mensal'], ['semana', 'Revisão semanal'], ['historico', 'Histórico'], ['ajustes', 'Configurações']] as const
type Tab = (typeof TABS)[number][0]

/** Planejamento (28/12): prepara o próximo mês por etapas e revisa a próxima semana, mexendo nos registros de verdade. */
export function PlanningPage() {
  const search = useSearch({ strict: false }) as PlanSearch
  const nav = usePlanNav()
  const plan = usePlanning()
  const tab = (TABS.some(([k]) => k === search.parte) ? search.parte : 'geral') as Tab
  const month = search.m ?? monthToPlan(plan.d.today, plan.cycles)
  const week = search.s ? startOfWeekISO(search.s) : weekToReview(plan.d.today, plan.cycles, plan.prefs)
  // trocar de etapa começa do alto
  useEffect(() => void window.scrollTo({ top: 0, behavior: 'instant' }), [search.e, search.parte])
  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 pl-page">
      <PageHeader page={pageByKey('planejamento')!} />
      <Pills label="Partes do Planejamento" tabs value={tab} options={TABS} onChange={(k) => nav.go({ ...(k === 'geral' ? {} : { parte: k }), ...(search.m && k !== 'semana' ? { m: search.m } : {}) })} />
      {plan.failed ? (
        <p className="pl-none">Não deu para carregar o planejamento agora. Confira a internet e recarregue a página.</p>
      ) : !plan.ready ? (
        <p className="pl-none">Carregando…</p>
      ) : tab === 'mes' ? (
        <Month key={month} plan={plan} month={month} search={search} />
      ) : tab === 'semana' ? (
        <WeekReview key={week} plan={plan} week={week} open={search.e} />
      ) : tab === 'historico' ? (
        <History plan={plan} />
      ) : tab === 'ajustes' ? (
        <PlanSettings plan={plan} />
      ) : (
        <Overview plan={plan} month={month} week={week} />
      )}
    </div>
  )
}
