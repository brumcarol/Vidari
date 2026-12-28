import type { FavAnswer, FavCategory, FavEdition, FavItem, FavQuestion } from './entities'
import { FAV_CATEGORIES, FAV_QUESTIONS } from './favorites-catalog'
import { monthEndOf } from './habits'
import { stableId } from './studies'

export const FAV_SEED = 1
export const FAV_COLOR = '#7a2f4c'
export const FAV_COLORS = ['#7a2f4c', '#33566b', '#4b3f74', '#35614f', '#8a4a38', '#2b2540', '#8c4a6e', '#54679c']
export const FAV_PARTS = ['favoritos', 'fotos', 'perguntas', 'anotacoes'] as const
export type FavPart = (typeof FAV_PARTS)[number]
export const FAV_PART_LABEL: Record<FavPart, string> = { favoritos: 'Favoritos', fotos: 'Fotos do mês', perguntas: 'O mês em palavras', anotacoes: 'Anotações' }
/** `since`: o primeiro mês com tarefa; `day`: 0 = último dia do mês; `on`: a tarefa aparece no Calendário. */
export type FavPrefs = { since: string; day: number; on: boolean }
export const FAV_PREFS: FavPrefs = { since: '2026-12', day: 0, on: true }

const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
export const byPosition = (a: { position: number; createdAt: string }, b: { position: number; createdAt: string }) => a.position - b.position || a.createdAt.localeCompare(b.createdAt)
export const foldKey = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/* ---------- Meses ---------- */
export function shiftMonth(m: string, n: number): string {
  const t = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + n
  return `${String(Math.floor(t / 12)).padStart(4, '0')}-${String((t % 12) + 1).padStart(2, '0')}`
}
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const monthName = (m: string) => MONTHS[Number(m.slice(5)) - 1]!
export const monthLong = (m: string) => `${monthName(m)} de ${m.slice(0, 4)}`
export const monthShort = (m: string) => `${monthName(m).slice(0, 3)}/${m.slice(2, 4)}`
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** O id da edição é sempre o mesmo para o mesmo mês: dois aparelhos nunca criam duas. */
export const editionId = (owner: string, month: string) => stableId(`favoritos-edicao|${owner}|${month}`)
export const hasContent = (e: FavEdition | undefined) => !!e && !!(e.done || e.title || e.word || e.phrase || e.notes?.trim() || e.cover || e.photos.length || e.answers.some((a) => a.a.trim()))

/* ---------- A tarefa de encerramento ---------- */
export function taskDateOf(month: string, edition: Pick<FavEdition, 'taskDate'> | undefined, prefs: Pick<FavPrefs, 'day'>): string {
  if (edition?.taskDate) return edition.taskDate
  const end = monthEndOf(`${month}-01`)
  return prefs.day > 0 && prefs.day < Number(end.slice(8)) ? `${month}-${String(prefs.day).padStart(2, '0')}` : end
}
/** As edições cuja tarefa cai neste dia (o dia pode ter sido levado para o mês seguinte). */
export function editionsDueOn(iso: string, editions: FavEdition[], prefs: FavPrefs): { month: string; edition?: FavEdition }[] {
  if (!prefs.on) return []
  const own = iso.slice(0, 7)
  const map = new Map(alive(editions).map((e) => [e.month, e]))
  const months = new Set([...(prefs.since && own >= prefs.since ? [own] : []), ...[...map.values()].filter((e) => e.taskDate === iso || e.month === own).map((e) => e.month)])
  return [...months].filter((m) => taskDateOf(m, map.get(m), prefs) === iso).map((month) => ({ month, edition: map.get(month) }))
}

/* ---------- Estrutura inicial ---------- */
export function favSeed(owner: string): { categories: Omit<FavCategory, 'createdAt' | 'updatedAt'>[]; questions: Omit<FavQuestion, 'createdAt' | 'updatedAt'>[] } {
  const id = (k: string) => stableId(`favoritos|${owner}|${k}`)
  const categories = FAV_CATEGORIES.map((c, position) => ({
    id: id(`c:${c.key}`),
    name: c.name,
    archived: false,
    position,
    subs: c.subs.map((s) => {
      const [name, src] = s.split('>') as [string, string | undefined]
      return { id: foldKey(name), name, src: src ? src.split(',') : [] }
    }),
  }))
  let position = 0
  const questions = FAV_QUESTIONS.flatMap((g) => g.list.map((text) => ({ id: id(`q:${g.cat ?? 'geral'}:${text}`), text, scope: 'favorito' as const, categoryId: g.cat ? id(`c:${g.cat}`) : null, subId: null, active: true, archived: false, position: position++ })))
  return { categories, questions }
}

/* ---------- Perguntas ---------- */
/** As perguntas ligadas para este favorito: as da categoria (e da subcategoria) primeiro, depois as gerais. */
export function questionsFor(questions: FavQuestion[], p: { categoryId?: string | null; subId?: string | null }): FavQuestion[] {
  const on = alive(questions).filter((q) => q.active && !q.archived && q.scope === 'favorito').sort(byPosition)
  const own = on.filter((q) => q.categoryId && q.categoryId === p.categoryId && (!q.subId || q.subId === p.subId))
  const texts = new Set(own.map((q) => q.text))
  return [...own, ...on.filter((q) => !q.categoryId && !texts.has(q.text))]
}
export const editionQuestions = (questions: FavQuestion[]) => alive(questions).filter((q) => q.active && !q.archived && q.scope === 'edicao').sort(byPosition)
/** Guarda (ou tira, se ficou vazia) uma resposta, sem mexer nas outras. */
export function setAnswer(list: FavAnswer[], q: { id: string; text: string }, a: string): FavAnswer[] {
  const i = list.findIndex((x) => x.id === q.id)
  if (!a.trim()) return list.filter((x) => x.id !== q.id)
  // a pergunta já respondida fica com o texto de quando foi respondida
  return i < 0 ? [...list, { id: q.id, q: q.text, a }] : list.map((x, j) => (j === i ? { ...x, a } : x))
}
/** Para responder: as perguntas ligadas mais as que já têm resposta (mesmo desligadas depois). */
export function answerRows(questions: FavQuestion[], answers: FavAnswer[]): { id: string; text: string; a: string }[] {
  const rows = questions.map((q) => ({ id: q.id, text: answers.find((x) => x.id === q.id)?.q ?? q.text, a: answers.find((x) => x.id === q.id)?.a ?? '' }))
  return [...rows, ...answers.filter((x) => !questions.some((q) => q.id === x.id)).map((x) => ({ id: x.id, text: x.q, a: x.a }))]
}

/* ---------- O mesmo favorito em meses diferentes ---------- */
/** Só o registro de origem diz que é o mesmo: dois manuais com o mesmo nome continuam separados. */
/** Dois manuais só viram o mesmo quando ela confirma: aí os dois apontam para o mesmo “manual:<id>”. */
export const refKey = (i: Pick<FavItem, 'refType' | 'refId'>) => (i.refType && i.refId ? `${i.refType}:${i.refId}` : null)
export const isManual = (i: Pick<FavItem, 'refType' | 'refId'>) => !i.refType || !i.refId || i.refType === 'manual'
/** Manuais de outros meses com o mesmo nome, ainda não confirmados como o mesmo. */
export const namesakes = (items: FavItem[], i: FavItem) => (isManual(i) && i.title ? alive(items).filter((x) => x.id !== i.id && x.month !== i.month && isManual(x) && foldKey(x.title ?? '') === foldKey(i.title!) && (!refKey(i) || refKey(x) !== refKey(i))) : [])
export const sameItem = (items: FavItem[], i: FavItem) => {
  const k = refKey(i)
  return k ? alive(items).filter((x) => refKey(x) === k).sort((a, b) => a.month.localeCompare(b.month)) : [i]
}

/* ---------- Números ---------- */
export type FavNumbers = ReturnType<typeof favNumbers>
/** `ratingOf`: a nota do favorito, ou a original; sem nota não entra na média (nunca vira zero). */
export function favNumbers(all: FavItem[], from: string, to: string, ratingOf: (i: FavItem) => number | null | undefined) {
  const every = alive(all)
  const items = every.filter((i) => i.month >= from && i.month <= to)
  const count = (key: (i: FavItem) => string | null | undefined) => {
    const m = new Map<string, number>()
    for (const i of items) m.set(key(i) ?? '', (m.get(key(i) ?? '') ?? 0) + 1)
    return [...m].map(([k, n]) => ({ key: k, n })).sort((a, b) => b.n - a.n)
  }
  const notes = items.map(ratingOf).filter((n): n is number => typeof n === 'number' && n > 0)
  const groups = new Map<string, FavItem[]>()
  for (const i of items) {
    const k = refKey(i)
    if (k) groups.set(k, [...(groups.get(k) ?? []), i])
  }
  const months: { month: string; n: number }[] = []
  for (let m = from; m <= to; m = shiftMonth(m, 1)) months.push({ month: m, n: items.filter((i) => i.month === m).length })
  const repeated = [...groups]
    .map(([key, xs]) => {
      const ms = [...new Set(xs.map((x) => x.month))].sort()
      let run = 1
      let best = 1
      for (let i = 1; i < ms.length; i++) {
        run = shiftMonth(ms[i - 1]!, 1) === ms[i] ? run + 1 : 1
        best = Math.max(best, run)
      }
      return { key, item: xs[0]!, months: ms, streak: best }
    })
    .filter((x) => x.months.length > 1)
    .sort((a, b) => b.months.length - a.months.length || b.months.at(-1)!.localeCompare(a.months.at(-1)!))
  const first = new Map<string, string>()
  for (const i of every) {
    const k = refKey(i)
    if (k && (!first.has(k) || i.month < first.get(k)!)) first.set(k, i.month)
  }
  const discoveries = items.filter((i) => refKey(i) && first.get(refKey(i)!) === i.month)
  const linked = items.filter((i) => !isManual(i)).length
  return { total: items.length, linked, manual: items.length - linked, byCategory: count((i) => i.categoryId), bySub: count((i) => (i.subId ? `${i.categoryId ?? ''}|${i.subId}` : null)), months, average: notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null, rated: notes.length, repeated, consecutive: repeated.filter((r) => r.streak > 1), discoveries }
}

/** A mudança de “principal da categoria” ou “favorito do mês”: só um de cada; os outros saem sozinhos. */
export function exclusive(items: FavItem[], i: FavItem, key: 'main' | 'top'): { id: string; patch: Partial<FavItem> }[] {
  if (i[key]) return [{ id: i.id, patch: { [key]: false } }]
  const others = alive(items).filter((x) => x.id !== i.id && x.month === i.month && x[key] && (key === 'top' || (x.categoryId ?? null) === (i.categoryId ?? null)))
  return [...others.map((x) => ({ id: x.id, patch: { [key]: false } })), { id: i.id, patch: { [key]: true } }]
}
