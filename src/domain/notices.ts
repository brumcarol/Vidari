import type { FinBill, HealthMed, HealthMedLog, LifeDocument, Person } from './entities'
import type { CalendarItem } from './calendar'
import { dosesOn } from './meds'
import { birthdayIn, dm } from './central'
import { addDaysISO } from '@/lib/format'

/** Avisos no celular (28/12): a lista do que vai tocar nos próximos dias. O aparelho calcula; o servidor só entrega na hora. */
export interface NoticePrefs extends Record<string, unknown> {
  events: { on: boolean; before: number }
  /** rotina e treinos com horário (31/12): desligado de fábrica */
  routine: { on: boolean; before: number }
  bills: { on: boolean; time: string }
  docs: { on: boolean; time: string }
  birthdays: { on: boolean; time: string }
  close: { on: boolean; time: string }
  habits: { on: boolean; time: string; ids: string[] }
  /** remédios (31/12): só os que ela escolheu; `name` = pode mostrar o nome e a dose na tela bloqueada */
  meds: { on: boolean; name: boolean }
  quiet: { from: string; to: string }
}
export const NOTICE_PREFS: NoticePrefs = {
  events: { on: true, before: 30 },
  routine: { on: false, before: 0 },
  bills: { on: true, time: '09:00' },
  docs: { on: true, time: '09:00' },
  birthdays: { on: true, time: '09:00' },
  close: { on: true, time: '21:00' },
  habits: { on: false, time: '19:00', ids: [] },
  meds: { on: true, name: true },
  quiet: { from: '22:30', to: '07:30' },
}
export interface Notice { key: string; at: string; title: string; body: string; url: string }
/** Brasília não tem mais horário de verão: sempre três horas a menos. */
const stamp = (day: string, hm: string) => new Date(`${day}T${hm}:00-03:00`)
const hmOf = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(11, 16)
const dayOf = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10)
export const inQuiet = (hm: string, q: NoticePrefs['quiet']) => (q.from === q.to ? false : q.from < q.to ? hm >= q.from && hm < q.to : hm >= q.from || hm < q.to)

/** No silêncio, o aviso de compromisso vai para logo antes de ele começar; os outros esperam o silêncio acabar. */
function shift(d: Date, q: NoticePrefs['quiet'], early: boolean): Date {
  const hm = hmOf(d)
  if (!inQuiet(hm, q)) return d
  const day = dayOf(d)
  if (early) return new Date(stamp(hm < q.from ? addDaysISO(day, q.from > q.to ? -1 : 0) : day, q.from).getTime() - 5 * 60_000)
  return stamp(q.from > q.to && hm >= q.from ? addDaysISO(day, 1) : day, q.to)
}
/** Saúde, Espiritualidade e Diário nunca mostram o assunto na tela bloqueada. */
const PRIVATE = new Set(['care', 'spirit'])
export const isPrivate = (i: Pick<CalendarItem, 'kind' | 'pillar' | 'eventKind'>) => PRIVATE.has(i.kind) || i.pillar === 'saude' || i.pillar === 'espiritualidade' || i.eventKind === 'consulta'

export interface NoticeSource {
  now: Date
  today: string
  itemsOn: (iso: string) => CalendarItem[]
  bills: Pick<FinBill, 'cardId' | 'id' | 'name' | 'dueDate' | 'status' | 'deletedAt'>[]
  documents: LifeDocument[]
  people: Person[]
  habits: { id: string; name: string }[]
  meds?: HealthMed[]
  medLogs?: HealthMedLog[]
  /** “Daqui a pouco”: a hora de avisar de novo, por dose */
  medLater?: Record<string, string>
  /** o dia de hoje já foi fechado */
  closed: boolean
}
/** A chave do aviso de uma dose: os botões “Tomei” e “Daqui a pouco” voltam com ela. */
export const medKey = (medId: string, day: string, time: string) => `remedio:${medId}:${day}:${time}`
export function parseMedKey(key: string) {
  const m = key.match(/^remedio:([0-9a-f-]{36}):(\d{4}-\d{2}-\d{2}):(\d{2}:\d{2})/)
  return m ? { medId: m[1]!, day: m[2]!, time: m[3]! } : null
}
export function buildNotices(p: NoticePrefs, s: NoticeSource, days = 30): Notice[] {
  const out: Notice[] = []
  const add = (key: string, at: Date, title: string, body: string, url: string, early = false) => {
    const when = shift(at, p.quiet, early)
    if (when.getTime() > s.now.getTime()) out.push({ key, at: when.toISOString(), title: title.slice(0, 120), body: body.slice(0, 240), url })
  }
  const last = addDaysISO(s.today, days)
  const names = p.habits.on ? s.habits.filter((h) => p.habits.ids.includes(h.id)).map((h) => h.name) : []
  for (let day = s.today; day <= last; day = addDaysISO(day, 1)) {
    if (p.events.on || p.routine.on) for (const i of s.itemsOn(day)) {
      const daily = i.kind === 'routine' || i.kind === 'workout'
      if (!i.start || i.done || !(daily ? p.routine.on : p.events.on && ['event', 'task', 'care', 'spirit', 'visit'].includes(i.kind))) continue
      const start = stamp(day, i.start)
      const at = new Date(start.getTime() - (daily ? p.routine : p.events).before * 60_000)
      const moved = dayOf(shift(at, p.quiet, true)) !== day
      const when = `${moved ? 'Amanhã' : 'Hoje'} às ${i.start}`
      add(`c:${i.key}:${day}:${i.start}`, at, isPrivate(i) ? 'Vidari' : i.title, isPrivate(i) ? `${when}: você tem um aviso particular` : when, `/calendario?visao=dia&data=${day}`, true)
    }
    if (p.close.on && !(day === s.today && s.closed)) add(`fechar:${day}`, stamp(day, p.close.time), 'Fechar o dia', 'Uma pergunta por vez, só o que faltou hoje', '/?abrir=fechar')
    if (names.length) add(`habitos:${day}`, stamp(day, p.habits.time), 'Hábitos de hoje', names.join(', '), '/habitos')
  }
  // o remédio toca na hora dele, sem adiantar e mesmo no silêncio
  if (p.meds.on) for (let day = s.today; day <= last; day = addDaysISO(day, 1))
    for (const d of dosesOn((s.meds ?? []).filter((m) => m.notify), s.medLogs ?? [], day)) {
      if (d.taken) continue
      const key = medKey(d.med.id, day, d.time)
      const later = s.medLater?.[key]
      for (const [k, at] of [[key, stamp(day, d.time)], ...(later ? [[`${key}:de-novo`, new Date(later)] as const] : [])] as [string, Date][])
        if (at.getTime() > s.now.getTime()) out.push({ key: k, at: at.toISOString(), title: 'Hora do remédio', body: p.meds.name ? `${d.time} · ${[d.med.name, d.med.dose].filter(Boolean).join(', ')}`.slice(0, 240) : d.time, url: '/pilares/saude/remedios' })
    }
  if (p.bills.on) for (const b of s.bills) {
    if (b.deletedAt || b.status === 'paga' || b.dueDate > last) continue
    const say = (n: number, title: string) => add(`conta:${b.id}:${b.dueDate}${n < 0 ? '' : `:${n}`}`, stamp(addDaysISO(b.dueDate, n), p.bills.time), title, b.name, b.cardId ? '/pilares/financas/cartoes' : '/pilares/financas/despesas-fixas')
    say(-1, 'Conta vence amanhã')
    say(0, 'Conta vence hoje')
    // some sozinho quando ela marca como paga: a lista de avisos é refeita
    say(1, 'Conta venceu ontem')
    say(4, 'Conta atrasada')
  }
  if (p.docs.on) for (const d of s.documents) {
    if (d.deletedAt || !d.dueOn) continue
    const url = `/casa/documentos?id=${d.id}`
    if (d.remindDays > 0 && addDaysISO(d.dueOn, -d.remindDays) <= last) add(`doc:${d.id}:${d.dueOn}:antes`, stamp(addDaysISO(d.dueOn, -d.remindDays), p.docs.time), d.name, `Vence em ${d.remindDays} dias, em ${dm(d.dueOn)}`, url)
    if (d.dueOn <= last) add(`doc:${d.id}:${d.dueOn}`, stamp(d.dueOn, p.docs.time), d.name, 'Vence hoje', url)
  }
  if (p.birthdays.on) for (const x of s.people) {
    if (x.deletedAt || !x.birthday) continue
    const y = Number(s.today.slice(0, 4))
    for (const date of [birthdayIn(x.birthday, y), birthdayIn(x.birthday, y + 1)]) {
      const url = `/palavras/meu-diario/pessoas?id=${x.id}`
      if (addDaysISO(date, -7) <= last) add(`niver:${x.id}:${date}:antes`, stamp(addDaysISO(date, -7), p.birthdays.time), `Aniversário de ${x.name}`, `Daqui a uma semana, em ${dm(date)}`, url)
      if (date <= last) add(`niver:${x.id}:${date}`, stamp(date, p.birthdays.time), `Hoje é aniversário de ${x.name}`, 'Que tal mandar uma mensagem?', url)
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 480)
}
