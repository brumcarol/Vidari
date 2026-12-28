import type { BeautyUse, CalendarEvent, EventLog, HabitLog, Hobby, JournalDay, JournalPage, ReadingEntry, Book, RoutineBlock, RoutineLog, SpiritRecord, SpiritualConnection } from './entities'
import { toISODateInTZ } from '@/lib/format'

/** Hábitos que se marcam sozinhos (28/12): “marcar quando eu…”. Treino e refeições já tinham a ligação deles. */
export const AUTO_KINDS = {
  leitura: 'registrar uma leitura',
  estudo: 'estudar (sessão feita)',
  diario: 'escrever no Diário',
  espiritual: 'fazer uma prática espiritual',
  beleza: 'cumprir um cuidado de beleza',
  hobby: 'mexer num hobby',
} as const
export type AutoKind = keyof typeof AUTO_KINDS

type Live<T> = (T & { deletedAt?: string | null })[]
export interface AutoSources {
  readings: Live<ReadingEntry>; books: Live<Book>; events: Live<CalendarEvent>; eventLogs: Live<EventLog>; journalDays: Live<JournalDay>; journalPages: Live<JournalPage>
  connections: Live<SpiritualConnection>; spirit: Live<SpiritRecord>; blocks: Live<RoutineBlock>; routineLogs: Live<RoutineLog>; uses: Live<BeautyUse>; hobbies: Live<Hobby>
}

/** O que ela já fez neste dia, lido das páginas de cada coisa. */
export function autoDone(s: AutoSources, day: string): Set<AutoKind> {
  const out = new Set<AutoKind>()
  const text = (x: string | null | undefined) => !!x?.trim()
  if (s.readings.some((r) => !r.deletedAt && !r.topic && r.date === day) || s.books.some((b) => !b.deletedAt && (b.finishedOn === day || (b.readingLog ?? []).some((l) => l.date === day)))) out.add('leitura')
  const study = new Set(s.events.filter((e) => e.kind === 'estudo' && !e.deletedAt).map((e) => e.id))
  if (s.eventLogs.some((l) => !l.deletedAt && l.done && l.date === day && study.has(l.eventId))) out.add('estudo')
  if (s.journalPages.some((p) => !p.deletedAt && p.day === day && (text(p.plain) || text(p.title))) || s.journalDays.some((d) => !d.deletedAt && d.day === day && (text(d.title) || text(d.freeText) || Object.values(d.answers ?? {}).some((a) => (typeof a === 'string' ? text(a) : a != null))))) out.add('diario')
  const done = new Set(s.routineLogs.filter((l) => !l.deletedAt && l.done && l.date === day).map((l) => l.routineBlockId))
  const did = s.blocks.filter((b) => done.has(b.id) && !b.deletedAt)
  if (s.connections.some((c) => !c.deletedAt && c.date === day) || s.spirit.some((r) => !r.deletedAt && r.done && r.date === day && (r.kind === 'realizacao' || r.kind === 'ano')) || did.some((b) => b.spiritual)) out.add('espiritual')
  if (did.some((b) => b.pillar === 'beleza' || b.beautyTaskId) || s.uses.some((u) => !u.deletedAt && u.date === day)) out.add('beleza')
  if (s.hobbies.some((h) => !h.deletedAt && (h.journal ?? []).some((l) => l.date === day))) out.add('hobby')
  return out
}

/**
 * O que mudar no hábito: marca quando a coisa acontece e desmarca se ela for desfeita, mas só mexe no que o app marcou.
 * O que ela marcou ou desmarcou à mão fica como ela deixou.
 */
export function autoStep(on: boolean, log: Pick<HabitLog, 'done' | 'source'> | undefined): 'criar' | 'marcar' | 'desmarcar' | null {
  if (on) return !log ? 'criar' : !log.done && log.source === 'auto-off' ? 'marcar' : null
  return log?.done && log.source === 'auto' ? 'desmarcar' : null
}
/** Só vale para o que aconteceu hoje, no fuso dela. */
export const autoDay = (now = new Date()) => toISODateInTZ(now)
