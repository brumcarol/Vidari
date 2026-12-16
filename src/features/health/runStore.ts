import { create } from 'zustand'
import type { RunEntry } from '@/domain/health'

/**
 * O treino em andamento (“Iniciar treino”). Fica guardado no aparelho enquanto acontece:
 * fechar a página sem querer não perde as séries já marcadas.
 */
export type RunState = {
  sessionId: string
  date: string
  startedAt: string
  /** tempo parado somado (pausas), em ms */
  pausedMs: number
  pausedAt: string | null
  index: number
  entries: RunEntry[]
  /** fim do descanso (ms desde 1970) e de quanto era */
  restUntil: number | null
  restTotal: number
}

const KEY = 'vidari:treino-em-andamento'

export function loadRun(): RunState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const r = JSON.parse(raw) as RunState
    return r && typeof r.sessionId === 'string' && Array.isArray(r.entries) ? r : null
  } catch {
    return null
  }
}
export function saveRun(r: RunState | null) {
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r))
    else localStorage.removeItem(KEY)
  } catch {
    /* sem espaço: o treino continua na tela */
  }
}

/** Abrir o “Iniciar treino” de qualquer lugar (Treinos, página do treino, Hoje, página inicial). */
// Fechar no X guarda o treino sem reabrir sozinho; se o app recarregar no meio do treino (celular bloqueado), ele volta aberto.
const HIDDEN = 'vidari:treino-fechado'
const flag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(HIDDEN, '1')
    else localStorage.removeItem(HIDDEN)
  } catch {
    /* sem armazenamento: só não lembra */
  }
}
const wasHidden = () => {
  try {
    return localStorage.getItem(HIDDEN) === '1'
  } catch {
    return false
  }
}
const initial = wasHidden() ? null : loadRun()
export const useWorkoutRun = create<{ sessionId: string | null; date: string | null; start: (sessionId: string, date?: string) => void; close: () => void }>((set) => ({
  sessionId: initial?.sessionId ?? null,
  date: initial?.date ?? null,
  start: (sessionId, date) => {
    flag(false)
    set({ sessionId, date: date ?? null })
  },
  close: () => {
    flag(true)
    set({ sessionId: null, date: null })
  },
}))
/** prefixo do treino de um exercício só (pela página do exercício) */
export const SOLO = 'ex:'
export const startExercise = (exerciseId: string) => useWorkoutRun.getState().start(SOLO + exerciseId)
export const startWorkout = (sessionId: string, date?: string) => useWorkoutRun.getState().start(sessionId, date)
