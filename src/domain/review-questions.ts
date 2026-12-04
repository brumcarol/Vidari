import type { ReviewTarget } from './entities'

/**
 * A escrita guiada: 5 passos de perguntinhas. Todas podem ser puladas.
 * As perguntas mudam um pouco para cada tipo (livro, série, temporada, episódio, filme e franquia).
 * Ela também pode criar as próprias perguntas (guardadas em answers com a chave "q:<pergunta>").
 */
export type QuestionType = 'short' | 'long' | 'choice' | 'feelings' | 'rating' | 'aspects'
export interface Question {
  id: string
  label: string
  type: QuestionType
  options?: string[]
  placeholder?: string
}
export interface Step {
  key: string
  label: string
  questions: Question[]
}

export const FEELINGS = ['emocionada', 'surpresa', 'pensativa', 'feliz', 'apaixonada', 'ansiosa', 'assustada', 'chocada', 'nostálgica', 'triste', 'confortável', 'entediada']
export const CUSTOM_PREFIX = 'q:'

const isBook = (t: ReviewTarget) => t === 'livro'

export function aspectsFor(t: ReviewTarget): { id: string; label: string }[] {
  if (isBook(t))
    return [
      { id: 'historia', label: 'História' },
      { id: 'personagens', label: 'Personagens' },
      { id: 'escrita', label: 'Escrita' },
      { id: 'ritmo', label: 'Ritmo' },
      { id: 'final', label: 'Final' },
    ]
  return [
    { id: 'historia', label: 'História' },
    { id: 'personagens', label: 'Personagens' },
    { id: 'visual', label: 'Visual' },
    { id: 'trilha', label: 'Trilha sonora' },
    { id: 'final', label: 'Final' },
  ]
}

export function stepsFor(t: ReviewTarget): Step[] {
  const book = isBook(t)
  const again = book ? 'Leria de novo?' : 'Assistiria de novo?'
  if (t === 'episodio')
    return [
      { key: 'impressao', label: 'Primeira impressão', questions: [{ id: 'frase', label: 'Em uma frase: o que achou do episódio?', type: 'short' }, { id: 'sentimentos', label: 'Como se sentiu?', type: 'feelings' }] },
      { key: 'detalhes', label: 'Detalhes', questions: [{ id: 'cena', label: 'Cena favorita', type: 'long' }, { id: 'frase_marcante', label: 'Frase marcante', type: 'short' }] },
      { key: 'nota', label: 'Nota', questions: [{ id: 'nota', label: 'Nota do episódio', type: 'rating' }] },
    ]
  const historia: Question[] =
    t === 'franquia'
      ? [
          { id: 'sobre', label: 'Do que se trata a franquia (sem spoiler)?', type: 'long' },
          { id: 'melhor', label: 'Qual filme é o melhor? E o pior?', type: 'long' },
          { id: 'gostou', label: 'O que mais gostou na franquia?', type: 'long' },
          { id: 'nao_gostou', label: 'O que não gostou?', type: 'long' },
        ]
      : [
          { id: 'sobre', label: t === 'temporada' ? 'O que aconteceu nesta temporada (sem spoiler)?' : 'Do que se trata (sem spoiler)?', type: 'long' },
          { id: 'gostou', label: 'O que mais gostou?', type: 'long' },
          { id: 'nao_gostou', label: 'O que não gostou?', type: 'long' },
          ...(book
            ? [
                { id: 'escrita', label: 'Como é a escrita?', type: 'long' as const },
                { id: 'ritmo', label: 'E o ritmo?', type: 'choice' as const, options: ['Rápido', 'No ponto', 'Lento'] },
              ]
            : []),
        ]
  return [
    {
      key: 'impressao',
      label: 'Primeira impressão',
      questions: [
        { id: 'frase', label: 'Em uma frase: o que achou?', type: 'short' },
        { id: 'sentimentos', label: 'Como se sentiu ao terminar?', type: 'feelings' },
        { id: 'expectativa', label: 'Correspondeu ao que você esperava?', type: 'choice', options: ['Superou', 'Foi o esperado', 'Decepcionou'] },
      ],
    },
    { key: 'historia', label: 'História', questions: historia },
    {
      key: 'personagens',
      label: 'Personagens',
      questions: [
        { id: 'personagens', label: 'Personagens favoritos, e por quê?', type: 'long' },
        { id: 'odiei', label: 'Quem você odiou (ou odiou amar)?', type: 'long' },
      ],
    },
    {
      key: 'detalhes',
      label: 'Detalhes',
      questions: [
        { id: 'cena', label: book ? 'Trecho ou página favorita' : 'Cena favorita', type: 'long' },
        { id: 'frase_marcante', label: 'Frase marcante', type: 'short' },
        ...(book ? [] : [{ id: 'trilha', label: 'Alguma música da trilha marcou?', type: 'short' as const }]),
      ],
    },
    {
      key: 'nota',
      label: 'Nota',
      questions: [
        { id: 'nota', label: 'Sua nota', type: 'rating' },
        { id: 'aspectos', label: 'Notas por aspecto', type: 'aspects' },
        { id: 'recomendaria', label: 'Recomendaria?', type: 'choice', options: ['Sim', 'Talvez', 'Não'] },
        { id: 'para_quem', label: 'Para quem?', type: 'short', placeholder: 'ex.: para quem gosta de mistério lento' },
        { id: 'de_novo', label: again, type: 'choice', options: ['Sim', 'Talvez', 'Não'] },
      ],
    },
  ]
}

/** Quantas perguntas já têm resposta (para mostrar o andamento). */
export function answeredCount(t: ReviewTarget, r: { answers: Record<string, string>; feelings: string[]; rating?: number | null; aspects: Record<string, number> }) {
  let n = 0
  for (const s of stepsFor(t))
    for (const q of s.questions) {
      if (q.type === 'feelings') n += r.feelings.length ? 1 : 0
      else if (q.type === 'rating') n += r.rating ? 1 : 0
      else if (q.type === 'aspects') n += Object.keys(r.aspects).length ? 1 : 0
      else n += r.answers[q.id]?.trim() ? 1 : 0
    }
  return n + Object.keys(r.answers).filter((k) => k.startsWith(CUSTOM_PREFIX) && r.answers[k]?.trim()).length
}

/** As perguntas e respostas para mostrar a review pronta (na ordem dos passos; as dela no fim). */
export function answeredList(t: ReviewTarget, answers: Record<string, string>): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = []
  for (const s of stepsFor(t)) for (const q of s.questions) if (['short', 'long', 'choice'].includes(q.type) && answers[q.id]?.trim()) out.push({ q: q.label, a: answers[q.id]! })
  for (const [k, v] of Object.entries(answers)) if (k.startsWith(CUSTOM_PREFIX) && v.trim()) out.push({ q: k.slice(CUSTOM_PREFIX.length), a: v })
  return out
}
