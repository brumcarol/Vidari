import type { FitExercise } from '../entities'
import type { RunEntry } from '../health'
import type { Pose } from './figure'
import { movementOf, type Movement } from './library'

/** Uma parada do yoga em fluxo (01/01): a postura, o lado e quanto tempo ficar (em respirações ou em segundos). */
export interface FlowStep { /** posição do exercício no treino */ entry: number; exerciseId: string; m?: Movement; name: string; side: '' | 'direito' | 'esquerdo'; breaths: number; secs: number; flip: boolean; tip: string }

const held = (m: Movement) => m.frames[1] ?? m.frames[0]!
/** A pose em que ela fica. */
export const heldPose = (m: Movement): Pose => held(m)[0]

/** Quanto ficar: “5 respirações”, “1 min”, “40 s”, “1 min 30 s”. Um número sozinho conta respirações. */
export function holdOf(text: string | null | undefined): { breaths: number; secs: number } {
  const t = (text ?? '').replace(',', '.')
  const n = (re: RegExp) => Number(re.exec(t)?.[1] ?? 0)
  const secs = Math.round(n(/(\d+(?:\.\d+)?)\s*min/i) * 60 + n(/(\d+)\s*s(?:eg\w*)?\b/i))
  if (secs) return { breaths: 0, secs: Math.min(secs, 3600) }
  return { breaths: Math.min(Math.max(1, Math.round(n(/(\d+)/)) || 5), 99), secs: 0 }
}

/** O treino vira uma sequência só: cada série é uma passada, e postura “de cada lado” vira direita e esquerda. */
export function flowSteps(run: RunEntry[], exercises: Map<string, FitExercise>): FlowStep[] {
  return run.flatMap((e, entry) => {
    const ex = exercises.get(e.exerciseId)
    const m = ex && !ex.media.length ? movementOf(ex) : undefined
    const rx = e.rx.reps ?? e.rx.duration ?? m?.rx.reps ?? m?.rx.duration ?? ''
    const note = e.rx.notes ?? ''
    const base = { entry, exerciseId: e.exerciseId, m, name: e.name, ...holdOf(rx), tip: m ? held(m)[2] : '' }
    const both = /(cada|dois) lados?/i.test(`${rx} ${note}`)
    const one = both ? null : /\b(esquerd|direit)[oa]\b/i.exec(note)?.[1]?.toLowerCase()
    const sides: Pick<FlowStep, 'side' | 'flip'>[] = both ? [{ side: 'direito', flip: false }, { side: 'esquerdo', flip: true }] : one ? [{ side: one === 'esquerd' ? 'esquerdo' : 'direito', flip: one === 'esquerd' }] : [{ side: '', flip: false }]
    return Array.from({ length: Math.max(1, e.sets.length) }, () => sides.map((s) => ({ ...base, ...s }))).flat()
  })
}
