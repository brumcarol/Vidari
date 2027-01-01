import type { BeautyUse, Book, CalendarEvent, EventLog, FitLog, FitSession, FoodMeal, HabitLog, HealthMed, HealthMedLog, Hobby, HouseTask, JournalDay, JournalPage, Poem, PoemFragment, ReadingEntry, RoutineBlock, RoutineLog, SpiritRecord, SpiritualConnection, StudyGroup, StudyTopic, TherapyEntry, TherapySession } from './entities'
import { localDayOf, toISODateInTZ } from '@/lib/format'
import { fold } from '@/lib/search'
import { dosesOn } from './meds'

/**
 * Com o que um hábito se marca sozinho (28/12; ampliado em 01/01). Cada ligação é uma chave: a geral (“treino”, “leitura”)
 * ou uma coisa só dela (“treino:Yoga”, “serie:<treino>”, “rotina:<atividade>”, “estudo:<idioma>”, “hobby:<hobby>”).
 */
export const AUTO_KINDS = {
  treino: 'Qualquer treino',
  estudo: 'Qualquer estudo',
  leitura: 'Registrar uma leitura',
  diario: 'Escrever no Diário',
  terapeutico: 'Diário terapêutico',
  poema: 'Escrever um poema',
  espiritual: 'Prática espiritual',
  cartas: 'Tirar cartas',
  sonho: 'Anotar um sonho',
  refeicoes: 'Todas as refeições do dia',
  remedios: 'Tomar todos os remédios',
  beleza: 'Cuidado de beleza',
  casa: 'Tarefa da casa',
  hobby: 'Qualquer hobby',
} as const
export type AutoKind = keyof typeof AUTO_KINDS

type Live<T> = (T & { deletedAt?: string | null })[]
export interface AutoSources {
  readings: Live<ReadingEntry>; books: Live<Book>; events: Live<CalendarEvent>; eventLogs: Live<EventLog>; journalDays: Live<JournalDay>; journalPages: Live<JournalPage>
  connections: Live<SpiritualConnection>; spirit: Live<SpiritRecord>; blocks: Live<RoutineBlock>; routineLogs: Live<RoutineLog>; uses: Live<BeautyUse>; hobbies: Live<Hobby>
  fitLogs: Live<FitLog>; sessions: Live<FitSession>; /** a modalidade (id) de um treino, pelo nome escrito nele */ modality: (name: string | null | undefined) => string | undefined
  topics: Live<StudyTopic>; groups: Live<StudyGroup>; therapyEntries: Live<TherapyEntry>; therapySessions: Live<TherapySession>; poems: Live<Poem>; fragments: Live<PoemFragment>
  meals: Live<FoodMeal>; meds: Live<HealthMed>; medLogs: Live<HealthMedLog>; houseTasks: Live<HouseTask>
}

/** O que ela já fez neste dia, lido das páginas de cada coisa. */
export function autoDone(s: AutoSources, day: string): Set<string> {
  const out = new Set<string>()
  const text = (x: string | null | undefined) => !!x?.trim()
  const on = (stamp: string | null | undefined) => !!stamp && localDayOf(stamp) === day
  // treino: um registro em que tudo foi pulado não conta
  for (const l of s.fitLogs) {
    if (l.deletedAt || l.date !== day || (l.entries.length && !l.entries.some((e) => e.done))) continue
    out.add('treino')
    if (l.sessionId) out.add(`serie:${l.sessionId}`)
    const mod = s.modality(l.modality ?? s.sessions.find((x) => x.id === l.sessionId)?.modality)
    if (mod) out.add(`treino:${mod}`)
  }
  if (s.readings.some((r) => !r.deletedAt && !r.topic && r.date === day) || s.books.some((b) => !b.deletedAt && (b.finishedOn === day || (b.readingLog ?? []).some((l) => l.date === day)))) out.add('leitura')
  const study = new Map(s.events.filter((e) => e.kind === 'estudo' && !e.deletedAt).map((e) => [e.id, e]))
  for (const l of s.eventLogs) {
    const e = !l.deletedAt && l.done && l.date === day ? study.get(l.eventId) : undefined
    if (!e) continue
    out.add('estudo')
    // o assunto vale para o grupo dele e para os de cima (Inglês › Gramática conta para Inglês)
    let g = s.groups.find((x) => x.id === (e.studyGroupId ?? s.topics.find((t) => t.id === e.studyTopicId)?.groupId))
    for (let n = 0; g && n < 6; n++) {
      out.add(`estudo:${g.id}`)
      g = s.groups.find((x) => x.id === g!.parentId)
    }
  }
  if (s.journalPages.some((p) => !p.deletedAt && p.day === day && (text(p.plain) || text(p.title))) || s.journalDays.some((d) => !d.deletedAt && d.day === day && (text(d.title) || text(d.freeText) || Object.values(d.answers ?? {}).some((a) => (typeof a === 'string' ? text(a) : a != null))))) out.add('diario')
  if (s.therapyEntries.some((e) => !e.deletedAt && (e.day ? e.day === day : on(e.at))) || s.therapySessions.some((x) => !x.deletedAt && on(x.lastAt))) out.add('terapeutico')
  if (s.poems.some((p) => !p.deletedAt && text(p.body) && (on(p.editedAt) || on(p.createdAt))) || s.fragments.some((f) => !f.deletedAt && on(f.createdAt))) out.add('poema')
  const done = new Set(s.routineLogs.filter((l) => !l.deletedAt && l.done && l.date === day).map((l) => l.routineBlockId))
  const did = s.blocks.filter((b) => done.has(b.id) && !b.deletedAt)
  for (const b of did) out.add(`rotina:${b.id}`)
  const spirit = s.spirit.filter((r) => !r.deletedAt && r.date === day)
  if (s.connections.some((c) => !c.deletedAt && c.date === day) || spirit.some((r) => r.done && (r.kind === 'realizacao' || r.kind === 'ano')) || did.some((b) => b.spiritual)) out.add('espiritual')
  if (spirit.some((r) => r.kind === 'tiragem')) out.add('cartas')
  if (spirit.some((r) => r.kind === 'sonho')) out.add('sonho')
  if (did.some((b) => b.pillar === 'beleza' || b.beautyTaskId) || s.uses.some((u) => !u.deletedAt && u.date === day)) out.add('beleza')
  if (did.some((b) => b.houseTaskId) || s.houseTasks.some((t) => !t.deletedAt && t.lastDone === day)) out.add('casa')
  const meals = s.meals.filter((m) => !m.deletedAt && m.day === day && (m.items.length || m.title))
  if (meals.length && meals.every((m) => m.done)) out.add('refeicoes')
  const doses = dosesOn(s.meds, s.medLogs, day)
  if (doses.length && doses.every((d) => d.taken)) out.add('remedios')
  for (const h of s.hobbies) if (!h.deletedAt && (h.journal ?? []).some((l) => l.date === day)) out.add('hobby').add(`hobby:${h.id}`)
  return out
}

export interface LinkOption { key: string; label: string; /** como aparece fora do grupo (“Treino de Yoga”) */ full: string }
const HINTS: [RegExp, string][] = [
  [/\b(academia|muscula\w*)\b/, 'treino:Musculação'], [/\b(trein\w*|exercicios?( fisicos?)?|malhar)\b/, 'treino'], [/\b(ler|leitura|livros?)\b/, 'leitura'], [/\b(estud\w*)\b/, 'estudo'],
  [/\b(terapeutic\w*)\b/, 'terapeutico'], [/\bdiario\b/, 'diario'], [/\b(poemas?|poesias?)\b/, 'poema'], [/\b(taro|cartas?|baralho)\b/, 'cartas'], [/\bsonhos?\b/, 'sonho'],
  [/\b(rezar|oracao|oracoes|vela|ritual|espiritual\w*)\b/, 'espiritual'], [/\b(remedios?|vitaminas?)\b/, 'remedios'], [/\b(skin ?care|pele|cabelo|beleza)\b/, 'beleza'], [/\b(limpar|arrumar|faxina)\b/, 'casa'],
]
/** Pelo nome do hábito, a ligação mais provável (só uma sugestão): primeiro uma coisa dela com esse nome, depois as gerais. */
export function suggestLink(name: string, options: LinkOption[]): LinkOption | null {
  const n = fold(name).trim()
  if (n.length < 3) return null
  const words = ` ${n.replace(/[^a-z0-9]+/g, ' ')} `
  const own = options.filter((o) => o.key.includes(':')).find((o) => o.label.trim().length > 2 && words.includes(` ${fold(o.label).replace(/[^a-z0-9]+/g, ' ').trim()} `))
  if (own) return own
  const key = HINTS.find(([re]) => re.test(words))?.[1]
  return options.find((o) => o.key === key) ?? null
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
