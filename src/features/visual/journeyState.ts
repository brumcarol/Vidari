import type { VisualAnswer } from '@/domain/entities'
import { STAGES, visibleQuestions, type AnswerLookup, type Stage } from './content/journey'

export const lookupOf = (map: Map<string, VisualAnswer>): AnswerLookup => (q) => {
  const a = map.get(q)
  return a ? { choice: a.choice ?? null, choices: a.choices } : undefined
}

/** Andamento de cada etapa: quantas perguntas (as que aparecem para ela) já têm resposta ou foram puladas. */
export function stageProgress(stage: Stage, map: Map<string, VisualAnswer>) {
  const qs = visibleQuestions(stage, lookupOf(map))
  const done = qs.filter((q) => map.has(q.id)).length
  return { total: qs.length, done, complete: qs.length > 0 && done >= qs.length, started: done > 0 }
}

/** Onde continuar: a primeira pergunta sem resposta da primeira etapa começada e não terminada (ou da próxima). */
export function nextStep(map: Map<string, VisualAnswer>): { stage: Stage; questionId: string | null } | null {
  const look = lookupOf(map)
  const started = STAGES.find((s) => {
    const p = stageProgress(s, map)
    return p.started && !p.complete
  })
  const stage = started ?? STAGES.find((s) => !stageProgress(s, map).complete)
  if (!stage) return null
  const q = visibleQuestions(stage, look).find((x) => !map.has(x.id))
  return { stage, questionId: q?.id ?? null }
}

export function journeyTotals(map: Map<string, VisualAnswer>) {
  let total = 0
  let done = 0
  let stagesDone = 0
  for (const s of STAGES) {
    const p = stageProgress(s, map)
    total += p.total
    done += p.done
    if (p.complete) stagesDone++
  }
  return { total, done, stagesDone, stages: STAGES.length }
}
