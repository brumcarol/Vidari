import { addDaysISO } from '@/lib/format'
import type { BeautyArea, BeautyPack, BeautyProduct, BeautyTask, BeautyUse, RoutineBlock, RoutineStep } from './entities'
import { flexTarget, perDayOf } from './house'

/**
 * Regras do pilar Beleza (14/12, no formato da Casa).
 * O cuidado (beauty_tasks) segue as mesmas regras da tarefa da Casa (domain/house.ts com a chave `beautyTaskId`).
 * Produtos: as contas usam só o que foi registrado (usos, que vêm dos checks, e embalagens). Sem registro suficiente, não há previsão.
 */

/** Dias entre duas datas AAAA-MM-DD (b − a). */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000)

const addMinutes = (hhmm: string, min: number) => {
  const total = Math.min(23 * 60 + 59, Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + min)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Os produtos de um cuidado (os dos passos e os "produtos que uso"), sem repetir. */
export function taskProductIds(t: Pick<BeautyTask, 'steps' | 'productIds'> | null | undefined): string[] {
  if (!t) return []
  const out: string[] = []
  for (const id of [...t.steps.map((s) => s.productId), ...t.productIds]) if (id && !out.includes(id)) out.push(id)
  return out
}

/** Os passos do cuidado como passos da atividade da rotina (com o nome do produto e a quantidade). */
export function taskRoutineSteps(t: Pick<BeautyTask, 'steps'>, products: BeautyProduct[]): RoutineStep[] {
  return t.steps
    .filter((s) => s.title.trim() || s.productId)
    .map((s) => {
      const p = s.productId ? products.find((x) => x.id === s.productId) : null
      const product = [p?.name, s.amount?.trim()].filter(Boolean).join(' · ') || null
      return { id: s.id, title: s.title.trim() || p?.name || 'Passo', product }
    })
}

/** Campos da atividade da rotina que vêm do cuidado (ao pôr na rotina e ao editar o cuidado). */
export function beautyRoutineFields(t: BeautyTask, products: BeautyProduct[]): Pick<RoutineBlock, 'title' | 'frequency' | 'weekdays' | 'monthDays' | 'target' | 'startTime' | 'endTime' | 'steps' | 'beautyTaskId' | 'timesPerDay' | 'pillar'> {
  return {
    title: t.title,
    frequency: t.frequency,
    weekdays: t.frequency === 'semanal' ? t.weekdays : [],
    monthDays: t.frequency === 'mensal' ? t.monthDays : [],
    target: flexTarget(t),
    startTime: t.timeOfDay ?? null,
    endTime: t.timeOfDay && t.minutes ? addMinutes(t.timeOfDay, t.minutes) : null,
    steps: taskRoutineSteps(t, products),
    beautyTaskId: t.id,
    timesPerDay: perDayOf(t),
    pillar: 'beleza',
  }
}

/** A embalagem em uso: a aberta e não terminada mais recente; senão a comprada e ainda não aberta. */
export function currentPack(packs: BeautyPack[]): BeautyPack | null {
  const open = packs.filter((p) => !p.finishedOn)
  if (!open.length) return null
  const key = (p: BeautyPack) => p.openedOn ?? p.boughtOn ?? p.createdAt.slice(0, 10)
  const opened = open.filter((p) => p.openedOn).sort((a, b) => key(b).localeCompare(key(a)))
  if (opened.length) return opened[0]!
  return [...open].sort((a, b) => key(a).localeCompare(key(b)))[0]!
}

/** Embalagens da mais nova para a mais antiga. */
export const packsNewestFirst = (packs: BeautyPack[]) => [...packs].sort((a, b) => (b.openedOn ?? b.boughtOn ?? b.createdAt).localeCompare(a.openedOn ?? a.boughtOn ?? a.createdAt))

export interface ProductStats {
  uses: number
  firstUse: string | null
  lastUse: string | null
  /** dias desde a primeira embalagem aberta (ou o primeiro uso) */
  daysInUse: number | null
  /** usos por semana (precisa de 2 usos ou mais) */
  perWeek: number | null
  /** quantos usos rende uma embalagem e de onde veio o número */
  perPack: number | null
  perPackFrom: 'embalagens' | 'rende' | null
  /** quantos dias dura uma embalagem (média das terminadas; senão pela frequência) */
  packDays: number | null
  current: BeautyPack | null
  usesInCurrent: number
  /** usos que faltam na embalagem atual */
  remaining: number | null
  /** previsão de término da embalagem atual */
  endsOn: string | null
  daysLeft: number | null
  finishedPacks: number
}

/**
 * Os números do produto, só pelo que ela registrou:
 * usos = registros de uso; frequência = usos ÷ semanas desde o primeiro uso;
 * rende = média de usos das embalagens terminadas (ou o "rende X usos" que ela escreveu);
 * previsão = usos que faltam ÷ ritmo de uso.
 */
export function productStats(product: Pick<BeautyProduct, 'yieldUses'>, packs: BeautyPack[], uses: BeautyUse[], today: string): ProductStats {
  const dates = uses.map((u) => u.date).sort()
  const firstUse = dates[0] ?? null
  const lastUse = dates[dates.length - 1] ?? null
  const opened = packs.map((p) => p.openedOn).filter((d): d is string => !!d).sort()
  const start = [opened[0], firstUse].filter((d): d is string => !!d).sort()[0] ?? null
  const daysInUse = start ? Math.max(0, daysBetween(start, today)) : null

  const span = firstUse ? Math.max(1, daysBetween(firstUse, today) + 1) : 0
  const perDay = dates.length >= 2 ? dates.length / span : null
  const perWeek = perDay !== null ? Math.round(perDay * 7 * 10) / 10 : null

  const finished = packs.filter((p) => p.finishedOn)
  const counts = finished.map((p) => uses.filter((u) => u.packId === p.id).length).filter((n) => n > 0)
  let perPack: number | null = null
  let perPackFrom: ProductStats['perPackFrom'] = null
  if (counts.length) {
    perPack = Math.round(counts.reduce((a, b) => a + b, 0) / counts.length)
    perPackFrom = 'embalagens'
  } else if (product.yieldUses) {
    perPack = product.yieldUses
    perPackFrom = 'rende'
  }

  const lengths = finished.filter((p) => p.openedOn && p.finishedOn).map((p) => Math.max(1, daysBetween(p.openedOn!, p.finishedOn!)))
  const packDays = lengths.length ? Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length) : perPack && perDay ? Math.round(perPack / perDay) : null

  const current = currentPack(packs)
  const usesInCurrent = current ? uses.filter((u) => u.packId === current.id).length : 0
  const remaining = current && perPack !== null ? Math.max(0, perPack - usesInCurrent) : null
  let endsOn: string | null = null
  let daysLeft: number | null = null
  if (current && remaining !== null && perDay) {
    daysLeft = Math.ceil(remaining / perDay)
    endsOn = addDaysISO(today, daysLeft)
  }
  return { uses: uses.length, firstUse, lastUse, daysInUse, perWeek, perPack, perPackFrom, packDays, current, usesInCurrent, remaining, endsOn, daysLeft, finishedPacks: finished.length }
}

/** Perto de acabar: em uso, com previsão em até 14 dias ou com 15% ou menos da embalagem. */
export function isNearEnd(product: Pick<BeautyProduct, 'status'>, s: ProductStats) {
  if (product.status !== 'em_uso' || !s.current || s.remaining === null || s.perPack === null) return false
  return (s.daysLeft !== null && s.daysLeft <= 14) || s.remaining <= Math.max(1, Math.floor(s.perPack * 0.15))
}

/** Quanto já foi da embalagem atual (0 a 1), quando dá para saber. */
export const packProgress = (s: ProductStats) => (s.perPack ? Math.min(1, s.usesInCurrent / s.perPack) : null)

/** "3 meses", "2 semanas", "5 dias". */
export function durationLabel(days: number): string {
  if (days >= 60) return `${Math.round(days / 30)} meses`
  if (days >= 30) return '1 mês'
  if (days >= 14) return `${Math.round(days / 7)} semanas`
  if (days >= 7) return '1 semana'
  return days === 1 ? '1 dia' : `${days} dias`
}

/** "2 vezes por semana", "todo dia", "1 vez a cada 2 semanas". */
export function perWeekLabel(perWeek: number): string {
  if (perWeek >= 6.5) return perWeek >= 13 ? `${Math.round(perWeek / 7)} vezes por dia` : 'todo dia'
  if (perWeek >= 0.95) return `${Math.round(perWeek)} ${Math.round(perWeek) === 1 ? 'vez' : 'vezes'} por semana`
  const weeks = Math.round(1 / perWeek)
  return weeks <= 1 ? '1 vez por semana' : `1 vez a cada ${weeks} semanas`
}

export const areaLabel = (a: BeautyArea | undefined | null) => (a ? `${a.icon ? `${a.icon} ` : ''}${a.name}` : 'Sem área')

/** Áreas sugeridas para começar (ela escolhe quais criar). */
export const SUGGESTED_AREAS: { name: string; icon: string }[] = [
  { name: 'Cabelo', icon: '💇‍♀️' },
  { name: 'Rosto', icon: '🧖‍♀️' },
  { name: 'Corpo', icon: '🧴' },
  { name: 'Unhas', icon: '💅' },
  { name: 'Maquiagem', icon: '💄' },
  { name: 'Sobrancelhas', icon: '✨' },
]

export const AREA_ICONS = ['💇‍♀️', '🧖‍♀️', '🧴', '💅', '💄', '✨', '🪞', '🫧', '🌸', '👁️', '👄', '🦶', '🌿', '☀️', '🛁', '💆‍♀️', '🪮', '💎', '🌙', '🧼']

/** Categorias de produto sugeridas (ela pode escrever outras). */
export const PRODUCT_CATEGORIES = ['Shampoo', 'Condicionador', 'Máscara', 'Leave-in', 'Óleo', 'Sabonete', 'Sérum', 'Hidratante', 'Protetor solar', 'Esfoliante', 'Maquiagem', 'Esmalte', 'Perfume', 'Ferramenta']
