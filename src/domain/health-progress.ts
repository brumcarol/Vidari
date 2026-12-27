import type { BodyCheckin, FitLog, HealthItem } from './entities'
import { healthGroup, saturdayOf, type Specialty, weekStart } from './health'
import { addDaysISO } from '@/lib/format'

/**
 * Progresso geral da Saúde: Médicos, Treinos e Corpo juntos (a Alimentação entra quando existir).
 * Só conta o que ela registrou: nada de metas automáticas nem julgamentos.
 */

export type ProgressPeriod = 'mes' | '3meses' | 'ano'
export const PERIOD_LABELS: Record<ProgressPeriod, string> = { mes: 'Este mês', '3meses': 'Últimos 3 meses', ano: 'Este ano' }

/**
 * De quando a quando: o mês atual, os 3 últimos meses (com o atual) ou o ano atual, até o fim do mês (ou do ano).
 * Vai até o fim para incluir o registro deste sábado quando ele cai mais adiante no mês.
 */
export function periodRange(p: ProgressPeriod, today: string): { from: string; to: string } {
  const ym = today.slice(0, 7)
  // o registro da semana fica no sábado dela: na virada do mês (ou do ano) esse sábado também conta
  const sat = saturdayOf(today)
  const upTo = (end: string) => (sat > end ? sat : end)
  if (p === 'ano') return { from: `${today.slice(0, 4)}-01-01`, to: upTo(`${today.slice(0, 4)}-12-31`) }
  const to = upTo(addDaysISO(`${addMonths(ym, 1)}-01`, -1))
  return { from: p === 'mes' ? `${ym}-01` : `${addMonths(ym, -2)}-01`, to }
}

/** 'AAAA-MM' + n meses. */
export function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

const isDone = (i: HealthItem) => i.status === 'realizado' && !i.deletedAt && !!i.date
const inRange = (d: string | null | undefined, from: string, to: string) => !!d && d >= from && d <= to

/** Os números de Médicos no período. */
export function doctorSummary(items: HealthItem[], from: string, to: string, today: string) {
  const alive = items.filter((i) => !i.deletedAt)
  const done = alive.filter((i) => isDone(i) && inRange(i.date, from, to))
  const soon = addDaysISO(today, 30)
  return {
    done: done.length,
    paid: done.reduce((s, i) => s + (i.paid ?? 0), 0),
    toDo: alive.filter((i) => healthGroup(i.status) === 'afazer').length,
    scheduled: alive.filter((i) => i.status === 'agendado' && (!i.date || i.date >= today)).length,
    /** retornos marcados para os próximos 30 dias (ou já passados e ainda esperando) */
    returnsSoon: alive.filter((i) => i.status !== 'cancelado' && !!i.returnOn && i.returnOn <= soon && (i.status === 'aguardando_retorno' || i.returnOn >= today)).length,
  }
}

export type CheckupStatus = 'em_dia' | 'vence_logo' | 'atrasado' | 'agendado' | 'sem_prazo' | 'sem_registro'
export const CHECKUP_LABELS: Record<CheckupStatus, string> = {
  em_dia: 'Em dia',
  vence_logo: 'Vence logo',
  atrasado: 'Atrasado',
  agendado: 'Agendado',
  sem_prazo: 'Sem “repetir”',
  sem_registro: 'Sem registro',
}
export type Checkup = { specialty: Specialty; status: CheckupStatus; last: string | null; next: string | null; scheduled: string | null; count: number }

/**
 * Check-ups por especialidade (as visíveis): o último realizado e, se ela pôs “repetir a cada X meses”, quando é o próximo.
 * Se o próximo já passou ou vence em até 60 dias, mas há um agendado, mostra “Agendado”.
 */
export function checkups(items: HealthItem[], specialties: Specialty[], today: string): Checkup[] {
  return specialties
    .filter((s) => !s.hidden)
    .map((sp) => {
      const mine = items.filter((i) => !i.deletedAt && i.specialty === sp.key)
      const done = mine.filter(isDone).sort((a, b) => b.date!.localeCompare(a.date!))
      const scheduledItem = mine.filter((i) => i.status === 'agendado' && i.date && i.date >= today).sort((a, b) => a.date!.localeCompare(b.date!))[0]
      const scheduled = scheduledItem?.date ?? null
      const last = done[0]?.date ?? null
      const repeat = done.find((i) => i.repeatMonths && i.repeatMonths > 0)?.repeatMonths ?? null
      const next = last && repeat ? `${addMonths(last.slice(0, 7), repeat)}-${last.slice(8, 10)}`.replace(/-(29|30|31)$/, '-28') : null
      let status: CheckupStatus
      if (!last) status = scheduled ? 'agendado' : 'sem_registro'
      else if (!next) status = scheduled ? 'agendado' : 'sem_prazo'
      else if (next < today) status = scheduled ? 'agendado' : 'atrasado'
      else if (next <= addDaysISO(today, 60)) status = scheduled ? 'agendado' : 'vence_logo'
      else status = 'em_dia'
      return { specialty: sp, status, last, next, scheduled, count: done.length }
    })
}

/** Consultas e exames feitos e o valor pago, mês a mês (os `n` últimos, do mais antigo ao atual). */
export function doctorMonths(items: HealthItem[], today: string, n: number): { month: string; done: number; paid: number }[] {
  const cur = today.slice(0, 7)
  return Array.from({ length: n }, (_, k) => {
    const month = addMonths(cur, k - (n - 1))
    const list = items.filter((i) => isDone(i) && i.date!.slice(0, 7) === month)
    return { month, done: list.length, paid: list.reduce((s, i) => s + (i.paid ?? 0), 0) }
  })
}

/** Quantos feitos de cada especialidade no período (só as que têm algum). */
export function doctorBySpecialty(items: HealthItem[], specialties: Specialty[], from: string, to: string): { specialty: Specialty | null; name: string; color: string; n: number; paid: number }[] {
  const map = new Map<string, HealthItem[]>()
  for (const i of items) if (isDone(i) && inRange(i.date, from, to)) map.set(i.specialty ?? '', [...(map.get(i.specialty ?? '') ?? []), i])
  return [...map]
    .map(([key, list]) => {
      const sp = specialties.find((s) => s.key === key) ?? null
      return { specialty: sp, name: sp?.name ?? 'Sem especialidade', color: sp?.color ?? '#8a8698', n: list.length, paid: list.reduce((s, i) => s + (i.paid ?? 0), 0) }
    })
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'pt-BR'))
}

/** Semanas seguidas (domingo a sábado) com pelo menos um treino. A semana atual só conta se já tiver treino; sem treino nela, conta a partir da passada. */
export function trainingStreak(logs: FitLog[], today: string): number {
  const dates = new Set(logs.filter((l) => !l.deletedAt).map((l) => weekStart(l.date)))
  let w = weekStart(today)
  if (!dates.has(w)) w = addDaysISO(w, -7)
  let n = 0
  while (dates.has(w)) {
    n++
    w = addDaysISO(w, -7)
  }
  return n
}

/** O peso no período: o primeiro e o último registro com peso, e a diferença (sem dizer se é bom ou ruim). */
export function weightInPeriod(checkins: BodyCheckin[], from: string, to: string): { first: number; last: number; change: number; lastDate: string } | null {
  const pts = checkins.filter((c) => !c.deletedAt && c.weight != null && inRange(c.date, from, to)).sort((a, b) => a.date.localeCompare(b.date))
  if (!pts.length) return null
  const first = pts[0]!.weight!
  const last = pts[pts.length - 1]!.weight!
  return { first, last, change: Math.round((last - first) * 10) / 10, lastDate: pts[pts.length - 1]!.date }
}

export type TimelineEvent = { key: string; date: string; area: 'medicos' | 'treinos' | 'corpo'; title: string; sub: string | null; ref: { kind: 'consulta' | 'log' | 'checkin'; id: string } }

/** Linha do tempo do período: consultas e exames realizados, treinos feitos e registros de sábado, do mais recente ao mais antigo. */
export function healthTimeline(d: { items: HealthItem[]; logs: FitLog[]; checkins: BodyCheckin[]; specialties: Specialty[] }, from: string, to: string, limit = 40): TimelineEvent[] {
  const out: TimelineEvent[] = []
  for (const i of d.items)
    if (isDone(i) && inRange(i.date, from, to)) {
      const sp = d.specialties.find((s) => s.key === i.specialty)
      out.push({ key: `m:${i.id}`, date: i.date!, area: 'medicos', title: i.name, sub: sp?.name ?? null, ref: { kind: 'consulta', id: i.id } })
    }
  for (const l of d.logs)
    if (!l.deletedAt && inRange(l.date, from, to)) out.push({ key: `t:${l.id}`, date: l.date, area: 'treinos', title: l.sessionName || 'Treino', sub: [l.modality, l.seconds ? `${Math.round(l.seconds / 60)} min` : null].filter(Boolean).join(' · ') || null, ref: { kind: 'log', id: l.id } })
  for (const c of d.checkins)
    if (!c.deletedAt && inRange(c.date, from, to)) out.push({ key: `c:${c.id}`, date: c.date, area: 'corpo', title: 'Registro de sábado', sub: [c.weight != null ? `${String(c.weight).replace('.', ',')} kg` : null, c.photos.length ? `${c.photos.length} ${c.photos.length === 1 ? 'foto' : 'fotos'}` : null].filter(Boolean).join(' · ') || null, ref: { kind: 'checkin', id: c.id } })
  const order = { medicos: 0, corpo: 1, treinos: 2 }
  return out.sort((a, b) => b.date.localeCompare(a.date) || order[a.area] - order[b.area]).slice(0, limit)
}
