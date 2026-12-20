import type { VisualAnswer } from '@/domain/entities'
import type { Question, Stage } from './content/journey'

/**
 * Ciclos da Jornada: a jornada não termina, ela se repete em ciclos. Fica tudo numa preferência (`visual-ciclos`),
 * sem tabela nova: os ciclos (início, fim e o registro guardado ao concluir), as etapas criadas por ela e as descobertas.
 */
export type Cycle = { n: number; start: string; end?: string | null; snapshotId?: string | null }
export type CustomStage = { id: string; name: string; color: string; questions: { id: string; prompt: string }[] }
export type Discovery = { id: string; date: string; text: string; cycle: number }
export type CyclesPref = { cycles: Cycle[]; stages: CustomStage[]; discoveries: Discovery[] }
export const CYCLES_KEY = 'visual-ciclos'
export const EMPTY_CYCLES: CyclesPref = { cycles: [], stages: [], discoveries: [] }
export const CUSTOM_PREFIX = 'minha:'

/** Os ciclos guardados; sem nenhum, o ciclo 1 começa no dia da primeira resposta (ou hoje). */
export function cyclesOf(pref: Partial<CyclesPref>, answers: VisualAnswer[], today: string): Cycle[] {
  const list = (pref.cycles ?? []).filter((c) => c && typeof c.n === 'number').sort((a, b) => a.n - b.n)
  if (list.length) return list
  const first = answers.reduce<string | null>((m, a) => (!m || a.createdAt < m ? a.createdAt : m), null)
  return [{ n: 1, start: (first ?? today).slice(0, 10) }]
}

export const currentCycle = (cycles: Cycle[]) => {
  const last = cycles[cycles.length - 1]
  return last && !last.end ? last : null
}

/** A etapa criada por ela vira uma etapa como as outras, só com perguntas abertas. */
export function customStage(s: CustomStage): Stage {
  return {
    key: CUSTOM_PREFIX + s.id,
    name: s.name,
    color: s.color,
    intro: 'Uma etapa criada por você. Responda com as suas palavras; dá para voltar e mudar quando quiser.',
    learn: ['As perguntas são suas: mude, tire ou acrescente em “Editar esta etapa”.'],
    questions: s.questions.map((q): Question => ({ id: `${CUSTOM_PREFIX}${s.id}:${q.id}`, kind: 'text', prompt: q.prompt })),
  }
}

/** Etapas mexidas desde o começo do ciclo (alguma resposta criada ou mudada a partir dessa data). */
export function revisitedStages(stages: Stage[], answers: VisualAnswer[], since: string): Set<string> {
  const keys = new Set(stages.map((s) => s.key))
  const out = new Set<string>()
  for (const a of answers) if (!a.deletedAt && a.updatedAt.slice(0, 10) >= since && keys.has(a.stage)) out.add(a.stage)
  return out
}

export type AnswerChange = { question: string; before: string | null; now: string | null }

/** O que mudou entre as respostas guardadas num ciclo e as de agora (só o que é diferente). */
export function answerChanges(before: Record<string, string>, now: Record<string, string>): AnswerChange[] {
  const ids = [...new Set([...Object.keys(before), ...Object.keys(now)])]
  return ids.filter((id) => (before[id] ?? null) !== (now[id] ?? null)).map((id) => ({ question: id, before: before[id] ?? null, now: now[id] ?? null }))
}

/** Linhas de um texto viram perguntas; as que já existiam mantêm o id (e as respostas). */
export function questionsFromLines(text: string, old: CustomStage['questions'], newId: () => string): CustomStage['questions'] {
  const pool = [...old]
  return text
    .split('\n')
    .map((l) => l.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 30)
    .map((prompt) => {
      const i = pool.findIndex((q) => q.prompt === prompt)
      return i >= 0 ? pool.splice(i, 1)[0]! : { id: newId(), prompt }
    })
}

/** Guarda a resposta anterior com a data quando ela muda em outro dia (as mudanças do mesmo dia só se corrigem). */
export type AnswerHist = { at: string; choice: string | null; choices: string[]; text: string | null; value: number | null }
export function withHistory(existing: VisualAnswer, next: { choice: string | null; choices: string[]; text: string | null; data: Record<string, unknown> }, today: string): Record<string, unknown> {
  const hist = Array.isArray(existing.data.hist) ? (existing.data.hist as AnswerHist[]) : []
  const value = (d: Record<string, unknown>) => (typeof d.value === 'number' ? d.value : null)
  const changed = existing.choice !== next.choice || (existing.text ?? null) !== next.text || existing.choices.join('|') !== next.choices.join('|') || value(existing.data) !== value(next.data)
  const day = existing.updatedAt.slice(0, 10)
  if (!changed || day >= today || existing.choice === 'pulei') return hist.length ? { ...next.data, hist } : next.data
  const prev: AnswerHist = { at: day, choice: existing.choice ?? null, choices: existing.choices, text: existing.text ?? null, value: value(existing.data) }
  return { ...next.data, hist: [...hist, prev].slice(-12) }
}
