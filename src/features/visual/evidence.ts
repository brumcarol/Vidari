import type { VisualAnswer, VisualLibraryEntry } from '@/domain/entities'
import { hexToHsl, reactionEvidence, temperature, type Evidence, type Reaction } from '@/domain/visual'
import { questionById, type Question } from './content/journey'

/** Traços que uma cor sugere (temperatura, claridade, intensidade e família). */
export function colorTraits(hex: string): string[] {
  const { h, s, l } = hexToHsl(hex)
  const out: string[] = []
  const t = temperature(hex)
  out.push(t === 'quente' ? 'quentes' : t === 'fria' ? 'frias' : 'neutras')
  if (l >= 78 && s >= 25) out.push('pastel')
  else if (l >= 80) out.push('claras')
  if (l <= 30) out.push('escuras')
  if (s >= 65 && l > 30 && l < 75) out.push('vibrantes')
  if (s >= 15 && s < 65 && t === 'quente' && l < 70 && h < 50) out.push('terrosas')
  if (s >= 20) {
    if (h >= 320 || h < 10) out.push('rosados')
    else if (h >= 80 && h < 170) out.push('verdes')
    else if (h >= 190 && h < 250) out.push('azuis')
    else if (h >= 250 && h < 320) out.push('roxos')
  }
  return out
}

/** O que uma resposta deixou de pista para as hipóteses. */
export function answerEvidence(q: Question, a: Pick<VisualAnswer, 'question' | 'choice' | 'choices' | 'data'>): Evidence[] {
  const from = q.id
  switch (q.kind) {
    case 'react':
      return reactionEvidence((a.choice ?? 'pulei') as Reaction, q.traits, from)
    case 'pick': {
      const w = q.neg ? -2 : 2
      return q.options.filter((o) => a.choices.includes(o.id) || a.choice === o.id).flatMap((o) => (o.traits ?? []).map((key) => ({ key, weight: w, from: `${from}:${o.id}` })))
    }
    case 'colors': {
      const w = q.neg ? -1 : 1
      return a.choices.flatMap((hex) => colorTraits(hex).map((key) => ({ key, weight: w, from: `${from}:${hex}` })))
    }
    case 'scale': {
      const v = typeof a.data?.value === 'number' ? (a.data.value as number) : null
      if (v == null) return []
      const side = v <= 2 ? q.lt : v >= 4 ? q.rt : []
      const w = v === 1 || v === 5 ? 2 : 1
      return side.map((key) => ({ key, weight: w, from }))
    }
    default:
      return []
  }
}

/** Todas as pistas: respostas da Jornada e dos testes + estilos marcados “Gostei” / “Não gostei” na Biblioteca. */
export function allEvidence(answers: VisualAnswer[], library: VisualLibraryEntry[]): Evidence[] {
  const out: Evidence[] = []
  for (const a of answers) {
    const found = questionById(a.question)
    if (found) out.push(...answerEvidence(found.q, a))
  }
  for (const l of library)
    if (l.kind === 'estilo' && l.builtinKey && l.mark && l.mark !== 'explorar') out.push({ key: `st:${l.builtinKey}`, weight: l.mark === 'gostei' ? 2 : -2, from: `lib:${l.builtinKey}` })
  return out
}
