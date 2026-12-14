/**
 * Conteúdo editorial do Diário terapêutico (14/12).
 * Cada capítulo é escrito num formato de texto simples (uma marca no começo de cada linha) e lido aqui:
 *   # Título do capítulo
 *   > Preparação (um ou mais parágrafos)
 *   = Contextualização (um ou mais parágrafos)
 *   ? Investigação: uma pergunta por linha
 *   ! Exercício: a explicação (um ou mais parágrafos)
 *   + Exercício: cada campo de escrita do exercício
 *   ~ Integração: uma pergunta por linha
 *   . Encerramento: o texto de síntese
 *   * Encerramento: cada campo de registro pessoal (sem nenhum, valem os dois de DEFAULT_CLOSING_PROMPTS)
 * As respostas guardam o texto da pergunta junto: mudar o texto aqui nunca apaga nem confunde uma resposta já escrita.
 */
export interface Chapter {
  n: number
  title: string
  prep: string[]
  context: string[]
  questions: string[]
  exercise: string[]
  exercisePrompts: string[]
  integration: string[]
  closing: string[]
  closingPrompts: string[]
}

export interface JourneyContent {
  key: string
  intro: string
  chapters: Chapter[]
}

/** As 6 etapas de um capítulo, na ordem. */
export const STEPS = [
  { id: 'prep', label: 'Preparação' },
  { id: 'ctx', label: 'Contextualização' },
  { id: 'inv', label: 'Investigação' },
  { id: 'exe', label: 'Exercício' },
  { id: 'int', label: 'Integração' },
  { id: 'enc', label: 'Encerramento' },
] as const
export type StepId = (typeof STEPS)[number]['id']

/** A pergunta da Preparação é a mesma em todos os capítulos (opcional). */
export const PREP_PROMPT = 'Como você está chegando a este capítulo? (opcional: uma palavra, uma frase ou nada)'

/** Registro pessoal do Encerramento quando o capítulo não traz um próprio. */
export const DEFAULT_CLOSING_PROMPTS = ['Uma frase que resume este capítulo para você', 'O que você quer levar daqui para os próximos dias?']

/** Os campos de cada etapa: id estável (etapa-número) e o texto. */
export function promptsOf(c: Chapter, step: StepId): { id: string; q: string }[] {
  const list = step === 'prep' ? [PREP_PROMPT] : step === 'inv' ? c.questions : step === 'exe' ? c.exercisePrompts : step === 'int' ? c.integration : step === 'enc' ? (c.closingPrompts.length ? c.closingPrompts : DEFAULT_CLOSING_PROMPTS) : []
  return list.map((q, i) => ({ id: `${step}-${i}`, q }))
}

export function parseChapters(src: string): Chapter[] {
  const out: Chapter[] = []
  let cur: Chapter | null = null
  let last: string[] | null = null
  for (const raw of src.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const mark = line[0]!
    const text = line.slice(1).trim()
    if (mark === '#') {
      cur = { n: out.length + 1, title: text, prep: [], context: [], questions: [], exercise: [], exercisePrompts: [], integration: [], closing: [], closingPrompts: [] }
      out.push(cur)
      last = null
      continue
    }
    if (!cur) continue
    const target = ({ '>': cur.prep, '=': cur.context, '?': cur.questions, '!': cur.exercise, '+': cur.exercisePrompts, '~': cur.integration, '.': cur.closing, '*': cur.closingPrompts } as Record<string, string[]>)[mark]
    if (target) {
      target.push(text)
      last = target
    } else if (last?.length) {
      // linha sem marca: continua o último parágrafo
      last[last.length - 1] += ' ' + line
    }
  }
  return out
}
