import { useMemo } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { VisualAnswer, VisualLibraryEntry, VisualTrait } from '@/domain/entities'
import { hypotheses, type Hypothesis } from '@/domain/visual'
import { allEvidence } from './evidence'
import { STYLES } from './content/styles'
import { TERMS } from './content/terms'
import { traitText } from './content/traits'
import { todayISO } from '@/lib/format'
import { withHistory } from './journeyCycles'

/** Tudo da Identidade Visual de uma vez (as coleções são pequenas). */
export function useVisual() {
  const cats = useCollection('visual_categories')
  const refs = useCollection('visual_refs')
  const palettes = useCollection('visual_palettes')
  const looks = useCollection('visual_looks')
  const panels = useCollection('visual_panels')
  const answers = useCollection('visual_answers')
  const traits = useCollection('visual_traits')
  const library = useCollection('visual_library')
  const snapshots = useCollection('visual_snapshots')
  const all = [cats, refs, palettes, looks, panels, answers, traits, library, snapshots]
  const loading = all.some((q) => q.isLoading)
  const error = all.find((q) => q.error)?.error ?? null
  const data = {
    categories: sortPos(cats.data ?? []),
    refs: [...(refs.data ?? [])].sort((a, b) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt)),
    palettes: sortPos(palettes.data ?? []),
    looks: [...(looks.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    panels: [...(panels.data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    answers: answers.data ?? [],
    traits: sortPos(traits.data ?? []),
    library: library.data ?? [],
    snapshots: [...(snapshots.data ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
  }
  return { ...data, loading, error, refetch: () => all.forEach((q) => void q.refetch()) }
}
export type Visual = ReturnType<typeof useVisual>

const sortPos = <T extends { position?: number; createdAt: string }>(l: T[]) => [...l].sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.createdAt.localeCompare(b.createdAt))

/** As respostas por pergunta (a mais recente vale, se houver duas por algum motivo). */
export function useAnswerMap(answers: VisualAnswer[]) {
  return useMemo(() => {
    const m = new Map<string, VisualAnswer>()
    for (const a of [...answers].sort((x, y) => x.updatedAt.localeCompare(y.updatedAt))) m.set(a.question, a)
    return m
  }, [answers])
}

/** Estilos: os do app (com a marcação dela) + os criados por ela. */
export type StyleItem = { key: string; name: string; builtin: boolean; entry: VisualLibraryEntry | null }
export function styleItems(library: VisualLibraryEntry[]): StyleItem[] {
  const by = new Map(library.filter((l) => l.kind === 'estilo' && l.builtinKey).map((l) => [l.builtinKey!, l]))
  return [
    ...STYLES.map((s) => ({ key: s.key, name: s.name, builtin: true, entry: by.get(s.key) ?? null })),
    ...library.filter((l) => l.kind === 'estilo' && !l.builtinKey).map((l) => ({ key: `c:${l.id}`, name: l.name, builtin: false, entry: l })),
  ]
}
export function termItems(library: VisualLibraryEntry[]) {
  const by = new Map(library.filter((l) => l.kind === 'termo' && l.builtinKey).map((l) => [l.builtinKey!, l]))
  return [
    ...TERMS.map((t) => ({ key: t.key, name: t.name, group: t.group, builtin: true, entry: by.get(t.key) ?? null })),
    ...library.filter((l) => l.kind === 'termo' && !l.builtinKey).map((l) => ({ key: `c:${l.id}`, name: l.name, group: (l.data.group as string) || 'Meus termos', builtin: false, entry: l })),
  ]
}
export const styleNameOf = (library: VisualLibraryEntry[]) => (k: string) => STYLES.find((s) => s.key === k)?.name ?? library.find((l) => l.id === k.replace(/^c:/, ''))?.name

/** As hipóteses abertas (sem resposta dela). A resposta fica em visual_traits com source = hip:<traço>. */
export function useHypotheses(v: Visual): (Hypothesis & { topic: string; text: string })[] {
  return useMemo(() => {
    const answered = new Set(v.traits.filter((t) => t.source?.startsWith('hip:')).map((t) => t.source!.slice(4)))
    const name = styleNameOf(v.library)
    return hypotheses(allEvidence(v.answers, v.library), answered).map((h) => ({ ...h, ...traitText(h.key, name) }))
  }, [v.answers, v.library, v.traits])
}

/** Ações comuns. */
export function useVisualActions() {
  const insTrait = useInsert('visual_traits')
  const updTrait = useUpdate('visual_traits')
  const remTrait = useRemove('visual_traits')
  const insLib = useInsert('visual_library')
  const updLib = useUpdate('visual_library')
  const insAns = useInsert('visual_answers')
  const updAns = useUpdate('visual_answers')
  const remAns = useRemove('visual_answers')
  return {
    /** Faz sentido / editei / não é. */
    answerHypothesis: (h: { key: string; topic: string; text: string }, status: 'aceita' | 'recusada', text?: string) =>
      insTrait.mutate({ side: 'perfil', topic: h.topic, text: (text ?? h.text).slice(0, 2000), status, source: `hip:${h.key}`, image: null, position: Date.now() }),
    addTrait: (t: Pick<VisualTrait, 'side' | 'topic' | 'text'> & Partial<VisualTrait>) => insTrait.mutate({ status: 'aceita', source: null, image: null, position: Date.now(), ...t }),
    updateTrait: (id: string, patch: Partial<VisualTrait>) => updTrait.mutate({ id, patch }),
    removeTrait: (t: VisualTrait) => remTrait.mutate(t, 'Item excluído'),
    /** Marca (ou cria a linha) de um estilo ou termo do app. */
    markBuiltin: (kind: 'estilo' | 'termo', key: string, name: string, existing: VisualLibraryEntry | null, patch: Partial<VisualLibraryEntry>) => {
      if (existing) updLib.mutate({ id: existing.id, patch })
      else insLib.mutate({ kind, builtinKey: key, name, description: null, data: {}, mark: null, notes: null, tags: [], favorite: false, archived: false, position: 0, ...patch })
    },
    updateLib: (id: string, patch: Partial<VisualLibraryEntry>) => updLib.mutate({ id, patch }),
    insertLib: insLib.mutate,
    /** Responder (ou editar a resposta de) uma pergunta. */
    saveAnswer: (existing: VisualAnswer | undefined, a: Pick<VisualAnswer, 'stage' | 'question'> & Partial<VisualAnswer>) => {
      const patch = { choice: a.choice ?? null, choices: a.choices ?? [], text: a.text ?? null, data: a.data ?? {} }
      if (existing) updAns.mutate({ id: existing.id, patch: { ...patch, data: withHistory(existing, patch, todayISO()) } })
      else insAns.mutate({ stage: a.stage, question: a.question, ...patch })
    },
    removeAnswer: (a: VisualAnswer) => remAns.mutate(a, 'Item excluído'),
  }
}
