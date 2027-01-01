import type { FitExercise, FitSession, FitSessionItem } from '../entities'
import { flowOf, steadyId } from './flows'
import { MOVEMENTS, movementOf, type Movement } from './library'

/**
 * Os dois treinos de postura que ela pediu para montar (01/01): coluna e lombar, só com exercícios do Catálogo.
 * Soltar primeiro, fortalecer depois e terminar na posição alinhada. É mobilidade e força do dia a dia, não tratamento.
 */
const CARE = 'Faça devagar e sem prender o ar. Pare se sentir dor. É um treino de mobilidade e fortalecimento, não substitui avaliação de um profissional.'
export const READY_SETS = [
  {
    key: 'coluna', name: 'Postura · Alinhar a coluna', focus: 'Coluna', objective: 'Soltar a coluna inteira, abrir o peito e fortalecer o alto das costas para ficar ereta sem esforço.', minutes: 20,
    poses: ['Gato e vaca', 'Livro aberto', 'Cabeça no lugar', 'Anjo na parede', 'T de barriga para baixo', 'Cobra baixinha', 'Perdigueiro', 'Prancha curta', 'Ficar em pé alinhada'],
  },
  {
    key: 'lombar', name: 'Postura · Alinhar a lombar', focus: 'Lombar', objective: 'Soltar a lombar e o quadril e fortalecer abdômen e glúteos, que seguram a lombar no lugar.', minutes: 20,
    poses: ['Joelhos de um lado para o outro', 'Esvaziar a barriga', 'Círculos com o quadril em quatro apoios', 'Perdigueiro', 'Prancha curta', 'Sentar e levantar', 'Dobradiça do quadril', 'Balanço da criança à mesa', 'Espreguiçar deitada'],
  },
]
const byName = new Map(MOVEMENTS.filter((m) => m.group === 'Postura e coluna').map((m) => [m.name, m]))
export const setMoves = (s: (typeof READY_SETS)[number]): Movement[] => s.poses.map((p) => byName.get(p)!)

/** O que criar: só na conta que tem os treinos de yoga dela, uma vez cada, com ids que saem iguais em qualquer aparelho. */
export function missingSets(sessions: FitSession[], exercises: FitExercise[], done: Record<string, boolean>) {
  const seed = sessions.filter((s) => flowOf(s)).map((s) => s.id).sort()[0]
  const mine = new Map<string, string>()
  for (const e of exercises) {
    const m = movementOf(e)
    if (m && !mine.has(m.id)) mine.set(m.id, e.id)
  }
  const keep: { id: string; m: Movement }[] = []
  const sets = !seed ? [] : READY_SETS.filter((s) => !done[s.key]).map((s) => ({
    key: s.key,
    session: { id: steadyId(`${seed}:treino:${s.key}`), name: s.name, modality: 'Postura', focus: s.focus, objective: s.objective, notes: CARE, durationMin: s.minutes, weekdays: [], planOrder: {}, habitId: null, archived: false,
      items: setMoves(s).map((m, i): FitSessionItem => {
        let exerciseId = mine.get(m.id)
        if (!exerciseId) {
          exerciseId = steadyId(`${seed}:${m.id}`)
          mine.set(m.id, exerciseId)
          keep.push({ id: exerciseId, m })
        }
        return { id: `p${i + 1}`, exerciseId }
      }) },
  }))
  return { keep, sets }
}
