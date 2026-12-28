import type { Book, JournalDay, Person, PoemFragment, Task } from './entities'
import { addDaysISO, localDayOf } from '@/lib/format'
import { dayIndex } from '@/lib/dayIndex'

/** Memórias que voltam (28/12): o que ela guardou há mais de duas semanas, uma coisa por dia. */
export interface MemoryPrefs extends Record<string, unknown> {
  /** guardadas: voltam só depois desta data */
  back: Record<string, string>
  dropped: string[]
  /** frases do Diário só com a permissão dela (o terapêutico nunca) */
  diary: boolean
  /** o dia em que ela já respondeu */
  done: string | null
}
export const MEMORY_PREFS: MemoryPrefs = { back: {}, dropped: [], diary: false, done: null }
export type MemoryKind = 'caixa' | 'frase' | 'fragmento' | 'pessoa' | 'diario'
export interface Memory { key: string; kind: MemoryKind; id: string; text: string; from: string; day: string | null }
const OLD = 14
const cut = (t: string) => {
  const s = t.trim()
  return s.length > 280 ? `${s.slice(0, 279).replace(/\s+\S*$/, '')}…` : s
}
export function memoriesOf(d: { tasks?: Task[]; books?: Book[]; fragments?: PoemFragment[]; people?: Person[]; days?: JournalDay[] }, p: MemoryPrefs, today: string): Memory[] {
  const limit = addDaysISO(today, -OLD)
  const old = (day: string | null) => !day || day <= limit
  const all: Memory[] = [
    ...(d.tasks ?? []).filter((t) => !t.deletedAt && t.area === 'inbox' && t.status !== 'concluido' && t.status !== 'cancelado').map((t) => ({ key: `caixa:${t.id}`, kind: 'caixa' as const, id: t.id, text: cut([t.title, t.notes].filter(Boolean).join('\n')), from: 'Caixa de entrada', day: localDayOf(t.createdAt) })),
    ...(d.books ?? []).filter((b) => !b.deletedAt).flatMap((b) => (b.quotes ?? []).filter((q) => q.text.trim()).map((q) => ({ key: `frase:${b.id}:${q.id}`, kind: 'frase' as const, id: b.id, text: cut(q.text), from: [b.title, b.author].filter(Boolean).join(', '), day: q.date ?? null }))),
    ...(d.fragments ?? []).filter((f) => !f.deletedAt && f.status === 'guardado').map((f) => ({ key: `fragmento:${f.id}`, kind: 'fragmento' as const, id: f.id, text: cut(f.text), from: 'Fragmento de poema', day: localDayOf(f.createdAt) })),
    ...(d.people ?? []).filter((x) => !x.deletedAt).flatMap((x) => x.told.map((n) => ({ key: `pessoa:${x.id}:${n.id}`, kind: 'pessoa' as const, id: x.id, text: cut(n.t), from: `O que ${x.name} contou`, day: n.at ?? null }))),
    ...(p.diary ? (d.days ?? []) : []).filter((x) => !x.deletedAt && x.freeText?.trim()).map((x) => ({ key: `diario:${x.id}`, kind: 'diario' as const, id: x.day, text: cut(x.freeText!), from: 'Diário', day: x.day })),
  ]
  const dropped = new Set(p.dropped)
  return all.filter((m) => old(m.day) && !dropped.has(m.key) && !((p.back[m.key] ?? '') > today)).sort((a, b) => a.key.localeCompare(b.key))
}
export const memoryOfDay = (list: Memory[], today: string): Memory | null => (list.length ? list[dayIndex(today, list.length)]! : null)
