import { fold } from '@/lib/search'
import type { FitExercise, FitSession, FitSessionItem } from '../entities'
import { MOVEMENTS, movementOf, type Movement } from './library'

/**
 * Os treinos de yoga que ela cadastrou só com o nome (31/12): as posturas de cada um, na ordem de fazer, e em quais tipos ele entra.
 * “(direita)” e “(esquerda)” viram a observação do exercício naquele treino.
 */
export interface Flow { match: RegExp; types: string[]; reps?: string; poses: string[] }
export const FLOWS: Flow[] = [
  { match: /saudacao (ao|do) sol/, types: ['Vinyasa', 'Hatha'], reps: '1 respiração', poses: ['Montanha', 'Braços ao alto', 'Dobra em pé', 'Corredora (perna direita atrás)', 'Prancha alta', 'Oito apoios', 'Cobra', 'Cachorro olhando para baixo', 'Corredora (perna esquerda atrás)', 'Dobra em pé', 'Braços ao alto', 'Montanha'] },
  { match: /saudacao (a|da) lua/, types: ['Vinyasa', 'Hatha'], reps: '1 respiração', poses: ['Montanha', 'Meia-lua em pé (dos dois lados)', 'Deusa', 'Estrela', 'Triângulo (lado direito)', 'Pirâmide (lado direito)', 'Afundo baixo (lado direito)', 'Afundo lateral (lado direito)', 'Guirlanda', 'Afundo lateral (lado esquerdo)', 'Afundo baixo (lado esquerdo)', 'Pirâmide (lado esquerdo)', 'Triângulo (lado esquerdo)', 'Estrela', 'Deusa', 'Meia-lua em pé (dos dois lados)', 'Montanha'] },
  { match: /heart open|open(ing)? heart/, types: ['Vinyasa', 'Hatha'], poses: ['Respiração sentada', 'Gato e vaca', 'Fio na agulha', 'Esfinge', 'Cobra', 'Cachorro olhando para baixo', 'Afundo baixo', 'Guerreiro 1', 'Guerreiro invertido', 'Camelo', 'Postura da criança', 'Postura da ponte', 'Peixe', 'Torção deitada', 'Relaxamento final'] },
  { match: /hips? open|open(ing)? hip/, types: ['Vinyasa', 'Yin'], poses: ['Borboleta sentada', 'Gato e vaca', 'Cachorro olhando para baixo', 'Afundo baixo', 'Lagarto', 'Guerreiro 2', 'Deusa', 'Guirlanda', 'Pombo', 'Sapo', 'Cara de vaca', 'Bebê feliz', 'Borboleta deitada', 'Relaxamento final'] },
  { match: /core strength|strength core|core flow/, types: ['Vinyasa'], poses: ['Gato e vaca', 'Perdigueiro', 'Prancha alta', 'Prancha', 'Prancha lateral', 'Cachorro de três apoios com joelho ao nariz', 'Postura da cadeira', 'Guerreiro 3', 'Barco', 'Barco baixo', 'Postura da ponte', 'Joelhos no peito', 'Relaxamento final'] },
  { match: /balance flow/, types: ['Hatha', 'Vinyasa'], poses: ['Montanha', 'Postura da cadeira', 'Árvore', 'Águia', 'Guerreiro 1', 'Guerreiro 3', 'Meia-lua em equilíbrio', 'Mão no dedão do pé', 'Dançarina', 'Dobra em pé', 'Postura da criança', 'Relaxamento final'] },
  { match: /spin(e|al) mobility/, types: ['Hatha', 'Vinyasa', 'Restaurativa'], poses: ['Respiração sentada', 'Inclinação lateral sentada', 'Torção sentada', 'Gato e vaca', 'Fio na agulha', 'Postura da criança', 'Esfinge', 'Cobra', 'Cachorro olhando para baixo', 'Postura da ponte', 'Joelhos no peito', 'Torção deitada', 'Relaxamento final'] },
]
const plain = (t: string) => fold(t).replace(/[^a-z0-9]+/g, ' ').trim()
export const flowOf = (s: Pick<FitSession, 'name' | 'modality'>) => (plain(s.modality ?? '') === 'yoga' || !s.modality ? FLOWS.find((f) => f.match.test(plain(s.name))) : undefined)

const BY_NAME = new Map(MOVEMENTS.map((m) => [m.name, m]))
export const flowPoses = (f: Flow): { m: Movement; note: string | null }[] =>
  f.poses.map((p) => {
    const [, name, note] = /^(.*?)(?: \((.*)\))?$/.exec(p)!
    return { m: BY_NAME.get(name!)!, note: note ?? null }
  })

/** Um id que sai sempre igual do treino e da postura: se dois aparelhos preencherem juntos, vira um registro só. */
export function steadyId(seed: string): string {
  let hex = ''
  for (let k = 0; k < 4; k++) {
    let h = 2166136261 ^ (k * 16777619)
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
    h ^= h >>> 15
    hex += (Math.imul(h, 2246822507) >>> 0).toString(16).padStart(8, '0')
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/** O que falta para os treinos vazios ganharem as posturas: os exercícios a guardar e os itens de cada treino. */
export function fillFlows(sessions: FitSession[], exercises: FitExercise[], done: Record<string, boolean>) {
  const todo = sessions.filter((s) => !s.items.length && !done[s.id] && flowOf(s)).sort((a, b) => a.id.localeCompare(b.id))
  const mine = new Map<string, string>()
  for (const e of exercises) {
    const m = movementOf(e)
    if (m && !mine.has(m.id)) mine.set(m.id, e.id)
  }
  const keep: { id: string; m: Movement }[] = []
  const items = todo.map((s) => {
    const f = flowOf(s)!
    return {
      session: s,
      items: flowPoses(f).map(({ m, note }, i): FitSessionItem => {
        let exerciseId = mine.get(m.id)
        if (!exerciseId) {
          exerciseId = steadyId(`${todo[0]!.id}:${m.id}`)
          mine.set(m.id, exerciseId)
          keep.push({ id: exerciseId, m })
        }
        return { id: `p${i + 1}`, exerciseId, ...(f.reps ? { sets: 1, reps: f.reps } : {}), ...(note ? { notes: note } : {}) }
      }),
    }
  })
  return { keep, items }
}
