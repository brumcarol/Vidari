import { useMemo, useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { TherapyAnswer, TherapyEntry, TherapyEntryKind, TherapyJourney, TherapySession } from '@/domain/entities'
import { newId, nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { JOURNEYS, journeyByKey, type JourneyMeta } from './content/journeys'

const EMPTY: never[] = []
const live = <T extends { deletedAt?: string | null }>(xs: T[] | undefined) => (xs ?? EMPTY).filter((x) => !x.deletedAt)

/** Tudo do Diário, já sem o que está na Lixeira. Só as páginas do Diário (e os 3 blocos dele) leem isto. */
export function useDiaryData() {
  const jq = useCollection('therapy_journeys')
  const sq = useCollection('therapy_sessions')
  const eq = useCollection('therapy_entries')
  const journeys = useMemo(() => live(jq.data), [jq.data])
  const sessions = useMemo(() => live(sq.data), [sq.data])
  const entries = useMemo(() => live(eq.data), [eq.data])
  return { journeys, sessions, entries, loading: jq.isLoading || sq.isLoading || eq.isLoading, error: jq.error ?? sq.error ?? eq.error }
}
export type DiaryData = ReturnType<typeof useDiaryData>

export type JourneyStatus = 'nao' | 'andamento' | 'pausada' | 'concluida'
export const JOURNEY_STATUS_LABEL: Record<JourneyStatus, string> = { nao: 'Não iniciada', andamento: 'Em andamento', pausada: 'Pausada', concluida: 'Concluída' }

/** Os capítulos (1, 2, 3…) que têm pelo menos uma rodada concluída. */
export function doneChapters(sessions: TherapySession[], journey: string): Set<number> {
  return new Set(sessions.filter((s) => s.journey === journey && s.chapter > 0 && s.status === 'concluida').map((s) => s.chapter))
}

export interface JourneyProgress {
  meta: JourneyMeta
  rec: TherapyJourney | undefined
  status: JourneyStatus
  done: number
  total: number
  pct: number
  /** o capítulo para continuar (o último mexido, ou o primeiro ainda não concluído) */
  next: number
  integrated: boolean
}

export function progressOf(meta: JourneyMeta, data: Pick<DiaryData, 'journeys' | 'sessions'>): JourneyProgress {
  const rec = data.journeys.find((j) => j.journey === meta.key)
  const done = doneChapters(data.sessions, meta.key)
  const total = meta.chapters.length
  const firstOpen = meta.chapters.findIndex((_, i) => !done.has(i + 1)) + 1
  const last = rec?.lastChapter ?? 0
  const lastOpen = last > 0 && data.sessions.some((s) => s.journey === meta.key && s.chapter === last && s.status === 'andamento')
  const next = lastOpen ? last : firstOpen || last || 1
  const status: JourneyStatus = !rec ? 'nao' : rec.status === 'concluida' ? 'concluida' : rec.status === 'pausada' ? 'pausada' : 'andamento'
  const integrated = data.sessions.some((s) => s.journey === meta.key && s.chapter === 0 && s.status === 'concluida')
  return { meta, rec, status, done: done.size, total, pct: Math.round((done.size / total) * 100), next, integrated }
}

export const allProgress = (data: Pick<DiaryData, 'journeys' | 'sessions'>) => JOURNEYS.map((m) => progressOf(m, data))

/** A jornada mexida por último (para "Retomar de onde parei"). */
export function lastJourney(data: Pick<DiaryData, 'journeys' | 'sessions'>): JourneyProgress | null {
  const recs = data.journeys.filter((j) => j.status !== 'concluida').sort((a, b) => (b.lastAt ?? b.startedAt).localeCompare(a.lastAt ?? a.startedAt))
  const meta = recs[0] && journeyByKey(recs[0].journey)
  return meta ? progressOf(meta, data) : null
}

/** As rodadas de um capítulo, da primeira à última. */
export const roundsOf = (sessions: TherapySession[], journey: string, chapter: number) => sessions.filter((s) => s.journey === journey && s.chapter === chapter).sort((a, b) => a.round - b.round)

/** Endereço de um capítulo (0 = Integração). */
export const chapterHref = (journey: string, chapter: number) => `/palavras/diario/jornadas/${journey}/${chapter === 0 ? 'integracao' : chapter}`

/** Quantas respostas não vazias uma sessão tem. */
export const answeredCount = (s: TherapySession) => Object.values(s.answers ?? {}).filter((a) => a.a.trim()).length

/** Ações das jornadas: começar, pausar, retomar e marcar onde parou. */
export function useJourneyActions() {
  const insertJ = useInsert('therapy_journeys')
  const updateJ = useUpdate('therapy_journeys')
  const insertS = useInsert('therapy_sessions')
  const updateS = useUpdate('therapy_sessions')
  return {
    /** Garante o registro da jornada (a primeira vez que ela abre um capítulo). */
    ensure(journeys: TherapyJourney[], key: string, chapter: number, step = 0) {
      const rec = journeys.find((j) => j.journey === key)
      const now = nowISO()
      if (!rec) {
        insertJ.mutate({ journey: key, status: 'andamento', startedAt: now, completedAt: null, lastChapter: chapter, lastStep: step, lastAt: now })
        return
      }
      updateJ.mutate({ id: rec.id, patch: { lastChapter: chapter, lastStep: step, lastAt: now, ...(rec.status === 'pausada' ? { status: 'andamento' as const } : {}) } })
    },
    setStatus(rec: TherapyJourney, status: TherapyJourney['status']) {
      updateJ.mutate({ id: rec.id, patch: { status, completedAt: status === 'concluida' ? (rec.completedAt ?? nowISO()) : rec.completedAt, lastAt: nowISO() } })
    },
    /** Começa uma rodada de um capítulo (a primeira ou "fazer de novo"). O id é criado aqui para não abrir duas. */
    startRound(journey: string, chapter: number, round: number) {
      const id = newId()
      insertS.mutate({ id, journey, chapter, round, status: 'andamento', step: 0, answers: {}, lastAt: nowISO(), completedAt: null })
      return id
    },
    updateSession(id: string, patch: Partial<Pick<TherapySession, 'step' | 'status' | 'answers' | 'completedAt' | 'lastAt'>>) {
      updateS.mutate({ id, patch: { ...patch, lastAt: nowISO() } })
    },
  }
}

/**
 * Gravar respostas de uma sessão sem uma apagar a outra: as respostas editadas aqui ficam num rascunho
 * e cada gravação manda o conjunto inteiro (o do banco + tudo o que foi escrito nesta tela).
 */
export function useAnswerSaver(session: TherapySession | undefined) {
  const actions = useJourneyActions()
  const draft = useRef<{ id: string | null; answers: Record<string, TherapyAnswer> }>({ id: null, answers: {} })
  if (session && draft.current.id !== session.id) draft.current = { id: session.id, answers: {} }
  const sessionRef = useRef(session)
  sessionRef.current = session
  return (key: string, q: string, a: string) => {
    const s = sessionRef.current
    if (!s) return
    draft.current.answers[key] = { q, a, at: nowISO() }
    actions.updateSession(s.id, { answers: { ...(s.answers ?? {}), ...draft.current.answers } })
  }
}

/** Gravar um registro solto do Diário (emoção, reflexão, descoberta…): cria na primeira gravação, depois só atualiza. */
export function useEntrySaver() {
  const insert = useInsert('therapy_entries')
  const update = useUpdate('therapy_entries')
  return {
    create(kind: TherapyEntryKind, fields: Partial<Omit<TherapyEntry, 'id' | 'kind'>>) {
      const now = nowISO()
      return insert.mutate({ kind, at: fields.at ?? now, day: fields.day ?? todayISO(), title: fields.title ?? null, body: fields.body ?? '', data: fields.data ?? {}, tags: fields.tags ?? [], favorite: fields.favorite ?? false, position: fields.position ?? 0 })
    },
    update(id: string, patch: Partial<Omit<TherapyEntry, 'id' | 'kind' | 'createdAt'>>) {
      update.mutate({ id, patch })
    },
  }
}

/** Preferências do Diário: emoções e situações próprias (nada de texto pessoal além dos nomes). */
export type DiaryPrefs = { emotions: string[]; situations: string[] }
export function useDiaryPrefs() {
  return usePreference<DiaryPrefs>('diario', { emotions: [], situations: [] })
}

/** Texto curto de quando (hoje 21:40, ontem, 12/12). */
export function whenShort(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  const day = todayISO(d)
  const today = todayISO()
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
  if (day === today) return `hoje, ${time}`
  const y = new Date(Date.now() - 86_400_000)
  if (day === todayISO(y)) return `ontem, ${time}`
  return `${day.slice(8, 10)}/${day.slice(5, 7)}${day.slice(0, 4) === today.slice(0, 4) ? '' : `/${day.slice(0, 4)}`}`
}

/** Texto de um campo guardado em `data` (registros das ferramentas). */
export const dataText = (e: TherapyEntry, key: string): string => {
  const v = e.data?.[key]
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : ''
}
export const dataList = (e: TherapyEntry, key: string): string[] => {
  const v = e.data?.[key]
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}
