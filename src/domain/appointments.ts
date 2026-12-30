import type { CalendarEvent, EventLog, HealthItem } from './entities'
import { nextEventDate } from './catalog'
import { occurrenceId } from './finance'
import { fold } from '@/lib/search'

/**
 * Consulta única (31/12): o compromisso do tipo Consulta e a ficha de Médicos são a mesma coisa, ligados por `eventId`.
 * Nome, dia, hora, local e “feito” andam juntos; motivo, preparo, resultado e valores moram só na ficha.
 */
interface Side { name: string; date: string | null; time: string | null; place: string | null; done: boolean }
const FIELDS = ['name', 'date', 'time', 'place', 'done'] as const
/** O que já foi visto igual nos dois lados nesta sessão: diz qual dos dois mudou depois. */
export type ApptSeen = Map<string, { eventId: string; ev: Side; it: Side; /** o compromisso que saiu junto com a ficha: volta com ela no Desfazer */ gone?: CalendarEvent }>
type Op =
  | { c: 'health_items'; kind: 'insert'; id: string; data: Omit<HealthItem, 'createdAt' | 'updatedAt'> }
  | { c: 'health_items' | 'events' | 'event_logs'; kind: 'update'; id: string; data: Record<string, unknown> }
  | { c: 'event_logs'; kind: 'insert'; id: string; data: { id: string; eventId: string; date: string; done: boolean } }
  | { c: 'events' | 'health_items'; kind: 'remove' | 'restore'; id: string; data: Record<string, unknown> }
export type ApptOp = Op

export const apptId = (eventId: string) => occurrenceId(eventId, 'consulta')
const isOpen = (i: HealthItem) => i.status === 'agendado' || i.status === 'preciso_agendar'
/** Nasceu sozinha do Calendário e ela ainda não escreveu nada. */
const untouched = (i: HealthItem) => i.id === (i.eventId && apptId(i.eventId)) && ![i.specialty, i.proId, i.description, i.reason, i.prep, i.result, i.returnOn, i.paid, i.estimated, i.notes].some((x) => x != null && x !== '') && !i.files.length
const addMin = (hm: string, n: number) => {
  const t = Math.min(23 * 60 + 59, Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) + n)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
const mins = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3))

export function planAppts(s: { events: CalendarEvent[]; logs: EventLog[]; items: HealthItem[]; today: string; seen: ApptSeen }): { ops: Op[]; seen: ApptSeen } {
  const ops: Op[] = []
  const seen: ApptSeen = new Map()
  const events = new Map(s.events.filter((e) => !e.deletedAt).map((e) => [e.id, e]))
  const items = s.items.filter((i) => !i.deletedAt)
  const doneLog = (id: string, date: string) => s.logs.find((l) => !l.deletedAt && l.eventId === id && l.date === date)
  const mark = (id: string, date: string, done: boolean) => {
    const l = doneLog(id, date)
    if (l ? l.done !== done : done) ops.push(l ? { c: 'event_logs', kind: 'update', id: l.id, data: { done } } : { c: 'event_logs', kind: 'insert', id: occurrenceId(id, `feito ${date}`), data: { id: occurrenceId(id, `feito ${date}`), eventId: id, date, done } })
  }
  const sideOf = (e: CalendarEvent, itemDate: string | null | undefined): Side => ({ name: e.title.slice(0, 200), date: e.recurrence ? (nextEventDate(e, s.today) ?? itemDate ?? e.date) : e.date, time: e.allDay ? null : (e.startTime ?? null), place: e.location || null, done: !e.recurrence && !!doneLog(e.id, e.date)?.done })
  const linked = new Map<string, HealthItem>()
  for (const i of items) if (i.eventId && events.has(i.eventId) && (!events.get(i.eventId)!.recurrence || i.status !== 'realizado' || i.id === apptId(i.eventId))) linked.set(i.eventId, i.id === apptId(i.eventId) ? i : (linked.get(i.eventId) ?? i))

  // um dos dois foi excluído (ou voltou da Lixeira) nesta sessão: o outro acompanha
  const gone = new Set<string>()
  for (const [itemId, old] of s.seen) {
    const e = events.get(old.eventId)
    const i = items.find((x) => x.id === itemId)
    if (e && !i) {
      gone.add(e.id)
      if (!old.gone) ops.push({ c: 'events', kind: 'remove', id: e.id, data: { ...e } })
      seen.set(itemId, { ...old, gone: e })
    } else if (!e && !i && old.gone) seen.set(itemId, old)
    else if (!e && i && old.gone) ops.push({ c: 'events', kind: 'restore', id: old.eventId, data: { ...old.gone } })
    else if (!e && i && i.eventId === old.eventId) {
      if (untouched(i)) ops.push({ c: 'health_items', kind: 'remove', id: i.id, data: { ...i } })
      else ops.push({ c: 'health_items', kind: 'update', id: i.id, data: { eventId: null, ...(isOpen(i) ? { status: 'cancelado' } : {}) } })
      gone.add(old.eventId)
    }
  }

  for (const e of events.values()) {
    if (gone.has(e.id)) continue
    const it = linked.get(e.id)
    if (!it) {
      if (e.kind !== 'consulta') continue
      const next = nextEventDate(e, s.today)
      const done = !e.recurrence && !!doneLog(e.id, e.date)?.done
      if (!next && !done) continue
      const side = sideOf(e, null)
      // a mesma consulta já anotada em Médicos: liga nela, em vez de criar outra
      const twin = items.find((i) => !i.eventId && !e.recurrence && isOpen(i) && i.date === side.date && (fold(i.name) === fold(side.name) ? !i.time || !side.time || i.time === side.time : i.kind === 'consulta' && !!i.time && i.time === side.time))
      if (twin) {
        ops.push({ c: 'health_items', kind: 'update', id: twin.id, data: { eventId: e.id } })
        twin.eventId = e.id
        continue
      }
      const mine = items.find((i) => i.id === apptId(e.id))
      if (mine) {
        // ficha que tinha sido cancelada com o compromisso, e ele voltou
        ops.push({ c: 'health_items', kind: 'update', id: mine.id, data: { eventId: e.id, name: side.name, date: side.date, time: side.time, place: side.place, status: done ? 'realizado' : 'agendado' } })
        continue
      }
      ops.push({ c: 'health_items', kind: 'insert', id: apptId(e.id), data: { id: apptId(e.id), deletedAt: null, kind: 'consulta', name: side.name, date: side.date, time: side.time, place: side.place, status: done ? 'realizado' : 'agendado', eventId: e.id, files: [], position: Date.parse(e.createdAt) || 0 } as never })
      continue
    }
    if (e.kind !== 'consulta' && untouched(it)) {
      ops.push({ c: 'health_items', kind: 'remove', id: it.id, data: { ...it } })
      continue
    }
    const ev = sideOf(e, it.date)
    const me: Side = { name: it.name, date: it.date ?? null, time: it.time ?? null, place: it.place || null, done: it.status === 'realizado' }
    if (e.recurrence) {
      // a série tem uma ficha só. Feita em Médicos: esta vez vai para os Realizados e a ficha segue para a próxima; cancelada: só este dia sai
      const day = me.date ?? ev.date!
      if (it.status === 'realizado' || it.status === 'cancelado') {
        if (it.status === 'realizado') {
          const id = occurrenceId(e.id, `consulta ${day}`)
          ops.push({ c: 'health_items', kind: 'insert', id, data: { ...it, id, eventId: e.id, date: day, status: 'realizado' } })
          mark(e.id, day, true)
        } else ops.push({ c: 'events', kind: 'update', id: e.id, data: { exdates: [...new Set([...(e.exdates ?? []), day])] } })
        const after = nextEventDate({ ...e, exdates: [...(e.exdates ?? []), day] }, s.today)
        ops.push({ c: 'health_items', kind: 'update', id: it.id, data: { status: 'agendado', date: after, result: null, paid: null } })
        continue
      }
      // já feita hoje: a próxima é a seguinte
      if (ev.date === s.today && doneLog(e.id, s.today)?.done) ev.date = nextEventDate({ ...e, exdates: [...(e.exdates ?? []), s.today] }, s.today)
    } else if (it.status === 'cancelado') {
      ops.push({ c: 'events', kind: 'remove', id: e.id, data: { ...e } }, { c: 'health_items', kind: 'update', id: it.id, data: { eventId: null } })
      continue
    } else if (!it.date) {
      // tirou a data em Médicos: ainda vai marcar, então sai do Calendário
      ops.push({ c: 'events', kind: 'remove', id: e.id, data: { ...e } }, { c: 'health_items', kind: 'update', id: it.id, data: { eventId: null } })
      continue
    }
    const old = s.seen.get(it.id)
    const newer = Date.parse(it.updatedAt) > Date.parse(e.updatedAt)
    const toEvent: Partial<Side> = {}
    const toItem: Partial<Side> = {}
    for (const k of FIELDS) {
      if (ev[k] === me[k]) continue
      const fromItem = e.recurrence && (k === 'date' || k === 'done') ? false : old ? (old.ev[k] !== ev[k] ? false : old.it[k] !== me[k]) : newer
      Object.assign(fromItem ? toEvent : toItem, { [k]: fromItem ? me[k] : ev[k] })
    }
    // o feito acompanha a data nova
    if (me.done && toEvent.date) mark(e.id, toEvent.date, true)
    else if ('done' in toEvent) mark(e.id, e.date, !!toEvent.done)
    if (Object.keys(toEvent).some((k) => k !== 'done')) {
      const data: Record<string, unknown> = {}
      if (toEvent.name != null) data.title = toEvent.name
      if (toEvent.date) data.date = toEvent.date
      if ('place' in toEvent) data.location = toEvent.place
      if ('time' in toEvent) Object.assign(data, { startTime: toEvent.time, allDay: !toEvent.time, endTime: toEvent.time && e.startTime && e.endTime ? addMin(toEvent.time, mins(e.endTime) - mins(e.startTime)) : null })
      ops.push({ c: 'events', kind: 'update', id: e.id, data })
    }
    if (Object.keys(toItem).length) {
      const { done, ...rest } = toItem
      ops.push({ c: 'health_items', kind: 'update', id: it.id, data: { ...rest, ...(done === true ? { status: 'realizado' } : done === false ? { status: 'agendado' } : {}) } })
    }
    const same = { ...me, ...toItem }
    seen.set(it.id, { eventId: e.id, ev: same, it: same })
  }
  return { ops, seen }
}
