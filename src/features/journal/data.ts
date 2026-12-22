import { useMemo } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { JournalAnswer, JournalDay, JournalPage, NoteBlock, TherapyEntry } from '@/domain/entities'
import { DEFAULT_JOURNAL_CATS, dayProgress, type JournalCat } from '@/domain/journal'
import { localDayOf } from '@/lib/format'
import { newBlockId } from '@/domain/studies'
import { usePreference } from '../prefs/usePreference'

/** As perguntas do Diário (preferência `diario-pessoal`): começam com as de fábrica e ela muda tudo. */
export type JournalPrefs = { cats: JournalCat[] }
export function useJournalPrefs() {
  const pref = usePreference<JournalPrefs>('diario-pessoal', { cats: DEFAULT_JOURNAL_CATS })
  const cats = Array.isArray(pref.value.cats) ? pref.value.cats : DEFAULT_JOURNAL_CATS
  return { cats, saveCats: (c: JournalCat[]) => pref.save({ cats: c }), loading: pref.loading }
}

/** Tudo o que o Diário lê: os dias escritos, as páginas extras e os registros emocionais (os do Diário terapêutico). */
export function useJournal() {
  const daysQ = useCollection('journal_days')
  const pagesQ = useCollection('journal_pages')
  const entriesQ = useCollection('therapy_entries')
  const prefs = useJournalPrefs()
  return useMemo(() => {
    const days = (daysQ.data ?? []).filter((d) => !d.deletedAt)
    const pages = (pagesQ.data ?? []).filter((p) => !p.deletedAt)
    const emotions = (entriesQ.data ?? []).filter((e) => e.kind === 'emocao' && !e.deletedAt)
    // um registro por dia: se dois aparelhos criarem o mesmo dia, vale o mais antigo
    const byDay = new Map<string, JournalDay>()
    for (const d of [...days].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) if (!byDay.has(d.day)) byDay.set(d.day, d)
    const pagesByDay = new Map<string, JournalPage[]>()
    for (const p of [...pages].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))) pagesByDay.set(p.day, [...(pagesByDay.get(p.day) ?? []), p])
    const emoByDay = new Map<string, TherapyEntry[]>()
    for (const e of [...emotions].sort((a, b) => a.at.localeCompare(b.at))) {
      const k = e.day ?? localDayOf(e.at)
      emoByDay.set(k, [...(emoByDay.get(k) ?? []), e])
    }
    /** Todas as datas com alguma coisa (dia escrito, página extra ou registro emocional), em ordem. */
    const written = [...new Set([...byDay.keys(), ...pagesByDay.keys(), ...emoByDay.keys()])].sort()
    const statusOf = (day: string) => dayProgress(byDay.get(day), prefs.cats, pagesByDay.get(day)?.length ?? 0)
    return { days: byDay, pages: pagesByDay, emotions: emoByDay, written, cats: prefs.cats, statusOf, loading: daysQ.isLoading || pagesQ.isLoading, error: daysQ.error ?? pagesQ.error }
  }, [daysQ.data, pagesQ.data, entriesQ.data, prefs.cats, daysQ.isLoading, pagesQ.isLoading, daysQ.error, pagesQ.error])
}

/** Escrever num dia: o registro nasce na primeira coisa escrita (dia sem nada não tem registro). */
export function useDayWriter() {
  const insert = useInsert('journal_days')
  const update = useUpdate('journal_days')
  const remove = useRemove('journal_days')
  return {
    patch: (day: string, cur: JournalDay | undefined, patch: Partial<Pick<JournalDay, 'title' | 'answers' | 'freeText'>>) => {
      if (cur) update.mutate({ id: cur.id, patch })
      else insert.mutate({ day, title: null, answers: {}, freeText: null, ...patch } as never)
    },
    answer: (day: string, cur: JournalDay | undefined, qid: string, value: JournalAnswer) => {
      const answers = { ...(cur?.answers ?? {}) }
      if (value.a.trim()) answers[qid] = value
      else delete answers[qid]
      if (cur) update.mutate({ id: cur.id, patch: { answers } })
      else if (value.a.trim()) insert.mutate({ day, title: null, answers, freeText: null } as never)
    },
    remove: (d: JournalDay) => remove.mutate(d, 'Dia do Diário excluído'),
  }
}

/** Texto simples de uma página (para a busca e as prévias). */
export function plainOf(blocks: NoteBlock[]): string {
  const out: string[] = []
  const walk = (bs: NoteBlock[]) => {
    for (const b of bs) {
      if (b.text) out.push(b.text)
      if (b.kids) for (const col of b.kids) walk(col)
    }
  }
  walk(blocks)
  return out.join('\n').slice(0, 400000)
}

/** A primeira foto de uma página (a capa do cartão). */
export function firstImage(blocks: NoteBlock[]): string | null {
  for (const b of blocks) {
    if (b.type === 'image' && (b.ref || b.url)) return b.ref || b.url || null
    if (b.type === 'gallery' && b.refs?.length) return b.refs[0]!
    if (b.kids) for (const col of b.kids) {
      const f = firstImage(col)
      if (f) return f
    }
  }
  return null
}

export function usePageWriter() {
  const insert = useInsert('journal_pages')
  const update = useUpdate('journal_pages')
  const remove = useRemove('journal_pages')
  return {
    create: (day: string, title: string, template: string | null, blocks: NoteBlock[], position: number) => insert.mutate({ day, title, template, blocks, plain: plainOf(blocks), position } as never),
    save: (p: JournalPage, patch: Partial<Pick<JournalPage, 'title' | 'blocks' | 'day' | 'position'>>) => update.mutate({ id: p.id, patch: patch.blocks ? { ...patch, plain: plainOf(patch.blocks) } : patch }),
    duplicate: (p: JournalPage) => insert.mutate({ day: p.day, title: `${p.title || 'Página'} (cópia)`, template: p.template ?? null, blocks: renew(p.blocks), plain: p.plain ?? '', position: p.position + 0.5 } as never),
    remove: (p: JournalPage) => remove.mutate(p, 'Página extra excluída'),
  }
}

/** Ids novos para os blocos copiados (duplicar uma página). */
function renew(bs: NoteBlock[]): NoteBlock[] {
  return bs.map((b) => ({ ...b, id: newBlockId(), ...(b.kids ? { kids: b.kids.map(renew) } : {}) }))
}
