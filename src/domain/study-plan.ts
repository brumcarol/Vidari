import type { CalendarEvent } from './entities'
import { parseRule } from '@/lib/recurrence'

/**
 * Montar a rotina de estudos (22/12, prévia aprovada): os tópicos “estudando agora” ficam à esquerda, cada um com
 * “X vezes na semana”, a duração e o horário; ela arrasta para os dias. Ao confirmar, cada tópico vira (ou muda)
 * uma sessão de estudo que se repete nesses dias (o mesmo compromisso “Estudo” do Calendário, ligado ao tópico).
 * A sessão antiga não é apagada: termina ontem (o histórico de “feita” fica), e a nova começa hoje.
 */

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)
const same = (a: number[], b: number[]) => a.length === b.length && sorted(a).every((x, i) => x === sorted(b)[i])

export type StudyPlanItem = { topicId: string; title: string; days: number[]; at: string; minutes: number }

/** Um idioma, país ou categoria inteiros também vão para a rotina: o id leva `g:` na frente. */
export const groupPlanId = (groupId: string) => `g:${groupId}`
const isFor = (e: CalendarEvent, id: string) => (id.startsWith('g:') ? !e.studyTopicId && e.studyGroupId === id.slice(2) : e.studyTopicId === id)

/** A sessão da rotina de um tópico: a que se repete toda semana em dias marcados e ainda vale (sem fim, ou fim de hoje em diante). */
export function planSessionOf(events: CalendarEvent[], topicId: string, today: string): CalendarEvent | null {
  return (
    events.find((e) => {
      if (e.deletedAt || !isFor(e, topicId)) return false
      const r = parseRule(e.recurrence)
      return !!r && r.freq === 'WEEKLY' && !!r.byDay?.length && (!r.until || r.until >= today)
    }) ?? null
  )
}

/** Os dias e o horário de hoje de um tópico (o que já está no Calendário). */
export function planBase(events: CalendarEvent[], topicId: string, today: string): { days: number[]; at: string | null; minutes: number | null } {
  const e = planSessionOf(events, topicId, today)
  if (!e) return { days: [], at: null, minutes: null }
  return { days: sorted(parseRule(e.recurrence)?.byDay ?? []), at: e.startTime ?? null, minutes: e.startTime && e.endTime ? minutesBetween(e.startTime, e.endTime) : null }
}

export const minutesBetween = (a: string, b: string) => {
  const [ah, am] = a.split(':').map(Number) as [number, number]
  const [bh, bm] = b.split(':').map(Number) as [number, number]
  return Math.max(0, bh * 60 + bm - (ah * 60 + am))
}
export const addMinutes = (a: string, min: number) => {
  const [h, m] = a.split(':').map(Number) as [number, number]
  const total = Math.min(23 * 60 + 59, h * 60 + m + min)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
const weekly = (days: number[], until?: string) => `FREQ=WEEKLY;BYDAY=${sorted(days).map((d) => DAY_CODES[d]).join(',')}${until ? `;UNTIL=${until.replace(/-/g, '')}` : ''}`
const yesterday = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export type StudyPlanOp =
  | { op: 'create'; data: Pick<CalendarEvent, 'title' | 'kind' | 'pillar' | 'date' | 'startTime' | 'endTime' | 'allDay' | 'recurrence' | 'studyTopicId' | 'studyGroupId' | 'exdates'> }
  | { op: 'update'; id: string; patch: Partial<CalendarEvent> }
  | { op: 'remove'; id: string }

/** O que gravar ao confirmar. Só o que mudou. */
export function studyPlanOps(events: CalendarEvent[], items: StudyPlanItem[], today: string): StudyPlanOp[] {
  const out: StudyPlanOp[] = []
  for (const it of items) {
    const cur = planSessionOf(events, it.topicId, today)
    const base = planBase(events, it.topicId, today)
    const days = sorted(it.days)
    const changed = !same(base.days, days) || (days.length > 0 && (base.at !== it.at || base.minutes !== it.minutes))
    if (!changed) continue
    const times = { startTime: it.at, endTime: addMinutes(it.at, it.minutes) }
    if (cur && cur.date >= today) {
      // começou hoje ou depois: ainda não tem história, muda nela mesma (ou sai)
      out.push(days.length ? { op: 'update', id: cur.id, patch: { recurrence: weekly(days), ...times } } : { op: 'remove', id: cur.id })
      continue
    }
    if (cur) out.push({ op: 'update', id: cur.id, patch: { recurrence: weekly(parseRule(cur.recurrence)?.byDay ?? [], yesterday(today)) } })
    if (days.length) out.push({ op: 'create', data: { title: it.title, kind: 'estudo', pillar: 'estudos', date: today, ...times, allDay: false, recurrence: weekly(days), ...(it.topicId.startsWith('g:') ? { studyTopicId: null, studyGroupId: it.topicId.slice(2) } : { studyTopicId: it.topicId }), exdates: [] } })
  }
  return out
}
