import { nextReview, REVIEW_DAYS } from '@/domain/study-review'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getAdapter } from '@/data'
import { supabase } from '@/data/supabase-client'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { useAutosave } from '@/data/useAutosave'
import type { NoteBlock, NotePageLook, StudyArea, StudyGroup, StudyLevel, StudyNote, StudyStatus, StudyTopic } from '@/domain/entities'
import { blocksToPlain, byPosition, countryTemplate, SEED_VERSION, seedRows, stableId, statusPatch } from '@/domain/studies'
import { addDaysISO, todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)

/** Tudo dos Estudos, já sem o que está na Lixeira e na ordem dela. */
export function useStudyData() {
  const gq = useCollection('study_groups')
  const tq = useCollection('study_topics')
  const nq = useCollection('study_notes')
  const mq = useCollection('study_materials')
  useStudySeed(!gq.isLoading && !tq.isLoading)
  const g = gq.data ?? EMPTY
  const t = tq.data ?? EMPTY
  const n = nq.data ?? EMPTY
  const m = mq.data ?? EMPTY
  return useMemo(() => {
    const groups = alive(g).sort(byPosition)
    const topics = alive(t).sort(byPosition)
    const notes = alive(n)
    const materials = alive(m).sort(byPosition)
    const noteOf = new Map(notes.map((x) => [x.topicId, x]))
    const groupById = new Map(groups.map((x) => [x.id, x]))
    const topicById = new Map(topics.map((x) => [x.id, x]))
    return { loading: gq.isLoading || tq.isLoading, groups, topics, notes, materials, noteOf, groupById, topicById }
  }, [g, t, n, m, gq.isLoading, tq.isLoading])
}
export type StudyData = ReturnType<typeof useStudyData>

/* ---------- Estrutura inicial (uma vez por conta) ---------- */

let seeding: Promise<void> | null = null

/** Cria os idiomas, categorias, tópicos e países da primeira vez (ids fixos: nunca duplica, nunca recria o que ela apagou). */
function useStudySeed(ready: boolean) {
  const qc = useQueryClient()
  const pref = usePreference<{ version: number }>('estudos-estrutura', { version: 0 })
  const done = pref.value.version >= SEED_VERSION
  const save = useRef(pref.save)
  save.current = pref.save
  useEffect(() => {
    if (!ready || pref.loading || done || seeding) return
    seeding = (async () => {
      const owner = supabase ? ((await supabase.auth.getSession()).data.session?.user.id ?? null) : 'local'
      if (!owner) return
      const { groups, topics } = seedRows(owner)
      const a = getAdapter()
      await a.insertMissing('study_groups', groups as never)
      await a.insertMissing('study_topics', topics as never)
      save.current({ version: SEED_VERSION })
      await Promise.all([qc.invalidateQueries({ queryKey: ['study_groups'] }), qc.invalidateQueries({ queryKey: ['study_topics'] })])
    })()
      .catch(() => undefined)
      .finally(() => {
        seeding = null
      })
  }, [ready, pref.loading, done, qc])
}

/* ---------- O caderno de um tópico ---------- */

/** O id do caderno sai do tópico: dois aparelhos nunca criam dois cadernos para o mesmo tópico. */
export const noteIdOf = (topicId: string) => stableId(`note|${topicId}`)

/** Os blocos do caderno, com salvamento automático (o país começa com as seções dele). */
export function useStudyNote(topic: StudyTopic | undefined, note: StudyNote | undefined) {
  const insert = useInsert('study_notes')
  const update = useUpdate('study_notes')
  const fallback = useMemo<NoteBlock[]>(() => (topic?.kind === 'pais' ? countryTemplate() : []), [topic?.kind])
  const server = note?.blocks ?? fallback
  const created = useRef(false)
  const save = useCallback(
    (blocks: NoteBlock[]) => {
      if (!topic) return
      const plain = blocksToPlain(blocks).slice(0, 20000)
      if (note || created.current) update.mutate({ id: note?.id ?? noteIdOf(topic.id), patch: { blocks, plain } })
      else {
        created.current = true
        insert.mutate({ id: noteIdOf(topic.id), topicId: topic.id, blocks, plain } as never)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topic?.id, note?.id],
  )
  return useAutosave<NoteBlock[]>(server, save, 700)
}

/** A página do Fichário (capa, largura e propriedades), guardada junto com o caderno do tópico. */
export function useNotePage(topic: StudyTopic, note: StudyNote | undefined): [NotePageLook, (p: Partial<NotePageLook>) => void] {
  const insert = useInsert('study_notes')
  const update = useUpdate('study_notes')
  const server = useMemo(() => note?.page ?? {}, [note?.page])
  const [page, setPage] = useAutosave<NotePageLook>(
    server,
    (v) => {
      if (note) return update.mutate({ id: note.id, patch: { page: v } })
      const blocks = topic.kind === 'pais' ? countryTemplate() : []
      insert.mutate({ id: noteIdOf(topic.id), topicId: topic.id, blocks, plain: blocksToPlain(blocks), page: v } as never)
    },
    500,
  )
  return [page, (p) => setPage({ ...page, ...p })]
}

/* ---------- Ações ---------- */

export function useStudyActions() {
  const updT = useUpdate('study_topics')
  const insT = useInsert('study_topics')
  const updG = useUpdate('study_groups')
  const insG = useInsert('study_groups')
  return {
    setStatus: (t: StudyTopic, status: StudyStatus) => updT.mutate({ id: t.id, patch: statusPatch(t, status, todayISO()) }),
    toggle: (t: StudyTopic, key: 'studied' | 'exercised' | 'reviewed' | 'favorite') => {
      const v = !t[key]
      const patch: Partial<StudyTopic> = { [key]: v }
      // marcar que estudou num tópico que nem tinha começado: ele passa a "Já iniciei"
      if (v && key !== 'favorite' && t.status === 'nao_iniciei') Object.assign(patch, statusPatch(t, 'ja_iniciei', todayISO()))
      if (key === 'studied' && v) patch.info = { ...t.info, revisarEm: addDaysISO(todayISO(), REVIEW_DAYS[0]!), revisoes: '0' }
      updT.mutate({ id: t.id, patch })
    },
    /** Revisou: marca e já deixa a data da próxima. */
    reviewed: (t: StudyTopic) => updT.mutate({ id: t.id, patch: { reviewed: true, info: { ...t.info, ...nextReview(t, todayISO()) } } }),
    patchTopic: (id: string, patch: Partial<StudyTopic>) => updT.mutate({ id, patch }),
    patchGroup: (id: string, patch: Partial<StudyGroup>) => updG.mutate({ id, patch }),
    addTopic: (o: { area: StudyArea; title: string; groupId?: string | null; parentId?: string | null; level?: StudyLevel | null; kind?: 'topico' | 'pais'; position?: number; info?: Record<string, string> }) =>
      insT.mutate({
        area: o.area,
        title: o.title.trim().slice(0, 200) || 'Novo tópico',
        groupId: o.groupId ?? null,
        parentId: o.parentId ?? null,
        level: o.level ?? null,
        kind: o.kind ?? 'topico',
        description: null,
        objective: null,
        status: 'nao_iniciei',
        studied: false,
        exercised: false,
        reviewed: false,
        startedOn: null,
        completedOn: null,
        favorite: false,
        info: o.info ?? {},
        builtinKey: null,
        position: o.position ?? Date.now() / 1e10,
      } as never),
    addGroup: (o: { area: StudyArea; kind: 'idioma' | 'categoria' | 'continente'; name: string; parentId?: string | null; level?: StudyLevel | null; color?: string | null; icon?: string | null; meta?: Record<string, unknown>; position?: number }) =>
      insG.mutate({
        area: o.area,
        kind: o.kind,
        name: o.name.trim().slice(0, 160) || 'Nova categoria',
        parentId: o.parentId ?? null,
        level: o.level ?? null,
        description: null,
        color: o.color ?? null,
        icon: o.icon ?? null,
        meta: o.meta ?? {},
        builtinKey: null,
        hidden: false,
        position: o.position ?? 999,
      } as never),
  }
}
export type StudyActions = ReturnType<typeof useStudyActions>
