/** Listas fixas do Diário: emoções, campos das ferramentas, categorias e revisões (14/12). */

/** As 18 emoções-base do Diário emocional (ela pode somar outras, guardadas na preferência "diario"). */
export const BASE_EMOTIONS = ['Alegria', 'Tristeza', 'Ansiedade', 'Medo', 'Raiva', 'Frustração', 'Calma', 'Tranquilidade', 'Solidão', 'Entusiasmo', 'Insegurança', 'Gratidão', 'Culpa', 'Vergonha', 'Confusão', 'Cansaço', 'Esperança', 'Alívio'] as const

/** As emoções do check-in rápido (bloco "Como estou agora"). */
export const QUICK_EMOTIONS = ['Alegria', 'Calma', 'Ansiedade', 'Cansaço', 'Tristeza', 'Raiva', 'Gratidão', 'Medo'] as const

export interface FieldDef {
  id: string
  label: string
  kind?: 'area' | 'intensity' | 'text'
}

/** Campos do registro emocional (além das emoções e da intensidade). */
export const EMOTION_FIELDS: FieldDef[] = [
  { id: 'feeling', label: 'Como estou me sentindo?' },
  { id: 'cause', label: 'O que provocou esses sentimentos?' },
  { id: 'situation', label: 'Situação ou acontecimento' },
  { id: 'thoughts', label: 'Pensamentos presentes' },
  { id: 'reactions', label: 'Como reagi (reações e comportamentos)' },
  { id: 'needs', label: 'O que precisava naquele momento?' },
  { id: 'expressed', label: 'Consegui expressar o que sentia?' },
  { id: 'welcome', label: 'Como poderia ter me acolhido?' },
  { id: 'needNow', label: 'O que preciso emocionalmente agora?' },
  { id: 'tomorrow', label: 'O que posso fazer por mim amanhã?' },
]
/** Nome curto de cada campo (nos botões “+ …”). As perguntas novas (22/12) vieram com o Diário. */
export const EMOTION_FIELD_SHORT: Record<string, string> = { feeling: 'Como estou', cause: 'O que provocou', situation: 'Situação', thoughts: 'Pensamentos', reactions: 'Reações', needs: 'O que precisava', expressed: 'Consegui expressar?', welcome: 'Como me acolher', needNow: 'O que preciso agora', tomorrow: 'Amanhã' }

/** Mapa dos meus gatilhos. */
export const TRIGGER_FIELDS: FieldDef[] = [
  { id: 'situation', label: 'Situação' },
  { id: 'thought', label: 'Pensamento' },
  { id: 'emotion', label: 'Emoção', kind: 'text' },
  { id: 'intensity', label: 'Intensidade (1 a 10)', kind: 'intensity' },
  { id: 'reaction', label: 'Reação' },
  { id: 'need', label: 'O que eu precisava naquele momento' },
  { id: 'future', label: 'Reação que gostaria de experimentar no futuro' },
]

/** Identificando meus padrões. */
export const PATTERN_FIELDS: FieldDef[] = [
  { id: 'situation', label: 'Situação recorrente' },
  { id: 'thought', label: 'Pensamento habitual' },
  { id: 'behavior', label: 'Comportamento' },
  { id: 'result', label: 'Resultado percebido' },
  { id: 'repeat', label: 'Onde mais isso parece se repetir' },
  { id: 'other', label: 'Outra resposta que gostaria de experimentar' },
]

/** Caixa de ferramentas emocionais: as situações de base (ela pode somar outras). */
export const TOOLBOX_SITUATIONS = ['Ansiedade', 'Tristeza', 'Irritação', 'Sobrecarga', 'Insegurança', 'Necessidade de desacelerar', 'Concentração'] as const

/** Meu inventário pessoal. */
export const INVENTORY_CATEGORIES = [
  { key: 'valores', label: 'Valores', hint: 'O que é importante para você, o que você protege.' },
  { key: 'necessidades', label: 'Necessidades', hint: 'O que você precisa para estar bem.' },
  { key: 'limites', label: 'Limites', hint: 'O que você não aceita mais, o que precisa de cuidado.' },
  { key: 'capacidades', label: 'Capacidades', hint: 'O que você sabe fazer, o que já mostrou que consegue.' },
  { key: 'interesses', label: 'Interesses', hint: 'O que desperta a sua curiosidade.' },
  { key: 'conquistas', label: 'Conquistas', hint: 'O que você já atravessou e construiu.' },
  { key: 'prioridades', label: 'Prioridades', hint: 'O que vem primeiro nesta fase.' },
  { key: 'bem', label: 'Coisas que me fazem bem', hint: 'Pessoas, lugares, gestos, atividades.' },
  { key: 'desenvolver', label: 'Aspectos que quero desenvolver', hint: 'O que você quer cultivar em si.' },
] as const

/** As revisões opcionais. */
export const REVIEW_TYPES = [
  {
    key: 'diaria',
    label: 'Diária',
    desc: 'acontecimentos, emoções, percepções e necessidades',
    questions: ['O que aconteceu de mais marcante hoje?', 'Que emoções estiveram presentes?', 'O que você percebeu sobre si mesma hoje?', 'Do que você precisou, e o que fez com essa necessidade?'],
  },
  {
    key: 'semanal',
    label: 'Semanal',
    desc: 'pensamentos recorrentes, situações marcantes, reações e pontos a observar',
    questions: ['Que pensamentos se repetiram nesta semana?', 'Que situações marcaram a semana?', 'Como você reagiu ao que foi mais difícil?', 'O que foi bom e merece ser lembrado?', 'O que você quer observar com mais atenção na próxima semana?'],
  },
  {
    key: 'mensal',
    label: 'Mensal',
    desc: 'descobertas, mudanças de perspectiva e temas a explorar',
    questions: ['O que você descobriu sobre si mesma neste mês?', 'Que perspectiva sua mudou, mesmo que um pouco?', 'Que temas apareceram mais vezes nas suas reflexões?', 'O que ficou pendente e merece cuidado?', 'Que tema você quer explorar no próximo mês?'],
  },
  {
    key: 'jornada',
    label: 'Por jornada',
    desc: 'aprendizados, dificuldades, respostas a revisitar e síntese',
    questions: ['O que você aprendeu nesta jornada até aqui?', 'Que capítulo ou pergunta foi mais difícil? Por quê?', 'Que respostas você quer reler ou refazer daqui a um tempo?', 'Como você resumiria esta jornada em poucas frases?'],
  },
] as const
export type ReviewType = (typeof REVIEW_TYPES)[number]['key']
