import type { MiniRoutine, RoutineBlock, RoutineStep } from './entities'

/**
 * Passos da rotina e mini rotinas.
 *  • Uma atividade da rotina pode ter passos soltos e mini rotinas.
 *  • Uma mini rotina pode ter passos e outras mini rotinas, até 2 níveis
 *    (atividade › mini rotina › mini rotina › passos), para não virar labirinto.
 *  • O check de cada passo é guardado por chave: "a1" (passo da atividade),
 *    "a1/b2" (passo dentro da mini rotina a1), "a1/b2/c3" (2º nível).
 */

export const MAX_MINI_DEPTH = 2

export interface StepNode {
  key: string
  title: string
  product?: string | null
  minutes: number
  /** se o passo é uma mini rotina, o id dela e os passos dentro */
  miniId?: string
  pillar?: RoutineBlock['pillar']
  children: StepNode[]
}

export const newStepId = () => Math.random().toString(36).slice(2, 10)

/** Monta a árvore de passos com as mini rotinas abertas. Mini rotinas apagadas somem; voltas (A dentro de B dentro de A) são cortadas. */
export function stepTree(steps: RoutineStep[] | undefined, minis: MiniRoutine[], depth = 0, prefix = '', seen: string[] = []): StepNode[] {
  const byId = new Map(minis.map((m) => [m.id, m]))
  const out: StepNode[] = []
  for (const s of steps ?? []) {
    const key = prefix ? `${prefix}/${s.id}` : s.id
    if (s.miniId) {
      const m = byId.get(s.miniId)
      if (!m || depth >= MAX_MINI_DEPTH || seen.includes(m.id)) continue
      const children = stepTree(m.steps, minis, depth + 1, key, [...seen, m.id])
      out.push({ key, title: m.title, miniId: m.id, pillar: m.pillar ?? null, minutes: children.reduce((a, c) => a + c.minutes, 0), children })
    } else {
      if (!s.title.trim()) continue
      out.push({ key, title: s.title, product: s.product ?? null, minutes: s.minutes ?? 0, children: [] })
    }
  }
  return out
}

/** Os passos de verdade (sem as mini rotinas que só agrupam). */
export function leafKeys(nodes: StepNode[]): string[] {
  return nodes.flatMap((n) => (n.children.length ? leafKeys(n.children) : n.miniId ? [] : [n.key]))
}

/** Uma mini rotina está toda feita? */
export const nodeDone = (n: StepNode, done: Set<string>): boolean => (n.children.length ? n.children.every((c) => nodeDone(c, done)) : done.has(n.key))

/** Marca ou desmarca um passo (ou uma mini rotina inteira). Devolve os passos feitos e se a atividade ficou toda feita. */
export function toggleStep(nodes: StepNode[], current: string[], node: StepNode, value: boolean) {
  const keys = node.children.length ? leafKeys([node]) : [node.key]
  const set = new Set(current)
  for (const k of keys) {
    if (value) set.add(k)
    else set.delete(k)
  }
  const all = leafKeys(nodes)
  const stepsDone = all.filter((k) => set.has(k))
  return { stepsDone, done: all.length > 0 && stepsDone.length === all.length }
}

/** Duração em minutos: fim − início, ou a soma dos passos. */
export function routineMinutes(b: Pick<RoutineBlock, 'startTime' | 'endTime'>, nodes: StepNode[]): number {
  if (b.startTime && b.endTime) {
    const [h1, m1] = b.startTime.split(':').map(Number)
    const [h2, m2] = b.endTime.split(':').map(Number)
    const d = h2! * 60 + m2! - (h1! * 60 + m1!)
    if (d > 0) return d
  }
  return nodes.reduce((a, n) => a + n.minutes, 0)
}

/** "15 min", "1 h", "1 h 10". */
export function durationLabel(min: number) {
  if (min <= 0) return ''
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m}` : `${h} h`
}

/** A mini rotina tem outras dentro? */
export const hasMiniInside = (m: Pick<MiniRoutine, 'steps'>) => m.steps.some((s) => !!s.miniId)

/**
 * Mini rotinas que podem entrar em `target` (ou numa atividade, sem `target`):
 * nunca ela mesma, nem uma que já a contenha; e, dentro de uma mini rotina,
 * só as que têm apenas passos (limite de 2 níveis).
 */
export function nestableMinis(minis: MiniRoutine[], target?: MiniRoutine | null) {
  if (!target) return minis
  const containsTarget = (m: MiniRoutine, seen: string[] = []): boolean =>
    m.steps.some((s) => s.miniId === target.id || (!!s.miniId && !seen.includes(s.miniId) && minis.some((x) => x.id === s.miniId && containsTarget(x, [...seen, x.id]))))
  return minis.filter((m) => m.id !== target.id && !hasMiniInside(m) && !containsTarget(m))
}

/** Quantos passos (contando os de dentro) a mini rotina tem. */
export const miniStepCount = (m: MiniRoutine, minis: MiniRoutine[]) => leafKeys(stepTree([{ id: 'x', title: '', miniId: m.id }], minis)).length
