/**
 * Frequências: tons gerados pelo próprio app (Web Audio), sem internet.
 * As binaurais (com `beat`) tocam um tom em cada ouvido e só funcionam com fone.
 * O "para quê" vem da tradição de uso (solfeggio, Cousto, ondas cerebrais): não é comprovado.
 * Ela pode trocar o texto de qualquer uma e criar as suas (guardadas nas preferências).
 */

export const FREQ_CATEGORIES = [
  { key: 'dormir', label: 'Dormir' },
  { key: 'foco', label: 'Foco e estudo' },
  { key: 'calma', label: 'Calma e ansiedade' },
  { key: 'emocoes', label: 'Amor e emoções' },
  { key: 'corpo', label: 'Corpo e energia' },
  { key: 'espiritual', label: 'Espiritual' },
  { key: 'planetas', label: 'Planetas' },
] as const
export type FreqCategory = (typeof FREQ_CATEGORIES)[number]['key']

export interface Frequency {
  id: string
  name: string
  hz: number
  /** diferença entre os ouvidos (onda binaural, precisa de fone) */
  beat?: number | null
  category: FreqCategory
  purpose: string
  /** criada por ela */
  own?: boolean
}

export const FREQUENCIES: Frequency[] = [
  // ondas binaurais (fone)
  { id: 'delta', name: 'Delta 2 Hz', hz: 180, beat: 2, category: 'dormir', purpose: 'Sono profundo: para dormir e descansar de verdade.' },
  { id: 'delta-1', name: 'Delta 1 Hz', hz: 150, beat: 1, category: 'dormir', purpose: 'Para a noite inteira, bem lenta; ajuda a não acordar no meio do sono.' },
  { id: 'theta-4', name: 'Theta 4 Hz', hz: 200, beat: 4, category: 'dormir', purpose: 'Sonolência e sonhos; para pegar no sono e lembrar dos sonhos.' },
  { id: 'theta', name: 'Theta 6 Hz', hz: 200, beat: 6, category: 'espiritual', purpose: 'Meditação profunda, intuição e criatividade.' },
  { id: 'schumann', name: 'Schumann 7,83 Hz', hz: 200, beat: 7.83, category: 'calma', purpose: 'A “frequência da Terra”: aterrar, centrar e acalmar.' },
  { id: 'alfa', name: 'Alfa 10 Hz', hz: 220, beat: 10, category: 'calma', purpose: 'Relaxar acordada: tirar a tensão do dia, ler, descansar a cabeça.' },
  { id: 'alfa-8', name: 'Alfa 8 Hz', hz: 210, beat: 8, category: 'calma', purpose: 'Para a ansiedade: desacelerar os pensamentos.' },
  { id: 'smr', name: 'SMR 14 Hz', hz: 220, beat: 14, category: 'foco', purpose: 'Foco calmo: estudar ou trabalhar sem agitação.' },
  { id: 'beta', name: 'Beta 18 Hz', hz: 240, beat: 18, category: 'foco', purpose: 'Foco ativo e energia mental para tarefas que pedem atenção.' },
  { id: 'gama', name: 'Gama 40 Hz', hz: 250, beat: 40, category: 'foco', purpose: 'Memória e concentração; para revisar matéria e decorar.' },
  // solfeggio e outras
  { id: 'f174', name: '174 Hz', hz: 174, category: 'corpo', purpose: 'Alívio de dores e tensão no corpo; sensação de segurança.' },
  { id: 'f285', name: '285 Hz', hz: 285, category: 'corpo', purpose: 'Regeneração; para quando o corpo está cansado ou se recuperando.' },
  { id: 'f396', name: '396 Hz', hz: 396, category: 'emocoes', purpose: 'Soltar medo e culpa. Chakra raiz.' },
  { id: 'f417', name: '417 Hz', hz: 417, category: 'emocoes', purpose: 'Mudança: desfazer o que travou e recomeçar. Chakra sacral.' },
  { id: 'f528', name: '528 Hz', hz: 528, category: 'emocoes', purpose: 'Amor, transformação e autoestima. Chakra do plexo solar.' },
  { id: 'f639', name: '639 Hz', hz: 639, category: 'emocoes', purpose: 'Relações e harmonia: família, amor, amizades. Chakra do coração.' },
  { id: 'f741', name: '741 Hz', hz: 741, category: 'espiritual', purpose: 'Limpeza e expressão: falar a verdade, limpar energias. Chakra da garganta.' },
  { id: 'f852', name: '852 Hz', hz: 852, category: 'espiritual', purpose: 'Intuição e clareza. Chakra do terceiro olho.' },
  { id: 'f963', name: '963 Hz', hz: 963, category: 'espiritual', purpose: 'Conexão espiritual e com o sagrado. Chakra da coroa.' },
  { id: 'f432', name: '432 Hz', hz: 432, category: 'calma', purpose: 'Calma e afinação “natural”; bom de fundo para qualquer coisa.' },
  { id: 'f111', name: '111 Hz', hz: 111, category: 'espiritual', purpose: 'A “frequência dos templos”: meditação e oração.' },
  { id: 'f136', name: 'OM 136,1 Hz', hz: 136.1, category: 'espiritual', purpose: 'O tom do OM (ano da Terra): presença e meditação.' },
  { id: 'f40', name: '40 Hz (tom)', hz: 40, category: 'foco', purpose: 'Grave e contínuo; para quem gosta de foco com um zumbido de fundo.' },
  { id: 'sono-90', name: 'Sono tranquilo 90 Hz', hz: 90, category: 'dormir', purpose: 'Um grave bem suave, como um ronronar, para embalar o sono.' },
  { id: 'ansiedade', name: 'Ansiedade 396 + Alfa', hz: 396, beat: 10, category: 'calma', purpose: 'Juntas: soltar o medo (396) e relaxar (alfa 10 Hz). Use fone.' },
  { id: 'prosperidade', name: 'Prosperidade 888 Hz', hz: 888, category: 'espiritual', purpose: 'Abundância e prosperidade, na tradição de uso.' },
  { id: 'protecao', name: 'Proteção 396 + Theta', hz: 396, beat: 6, category: 'espiritual', purpose: 'Para rituais de proteção e banimento: medo fora, intuição ligada. Use fone.' },
  // planetas (Hans Cousto)
  { id: 'lua', name: 'Lua 210,42 Hz', hz: 210.42, category: 'planetas', purpose: 'Lua (mês sinódico): emoções, intuição, ciclos, sexualidade.' },
  { id: 'sol', name: 'Sol 126,22 Hz', hz: 126.22, category: 'planetas', purpose: 'Sol: vitalidade, centro, confiança em si.' },
  { id: 'venus', name: 'Vênus 221,23 Hz', hz: 221.23, category: 'planetas', purpose: 'Vênus: amor, beleza, prazer e sensualidade.' },
  { id: 'marte', name: 'Marte 144,72 Hz', hz: 144.72, category: 'planetas', purpose: 'Marte: coragem, ação e força de vontade.' },
  { id: 'mercurio', name: 'Mercúrio 141,27 Hz', hz: 141.27, category: 'planetas', purpose: 'Mercúrio: comunicação, estudo, escrita.' },
  { id: 'jupiter', name: 'Júpiter 183,58 Hz', hz: 183.58, category: 'planetas', purpose: 'Júpiter: expansão, sorte e crescimento.' },
  { id: 'saturno', name: 'Saturno 147,85 Hz', hz: 147.85, category: 'planetas', purpose: 'Saturno: disciplina, estrutura, limites.' },
  { id: 'terra', name: 'Terra 194,18 Hz', hz: 194.18, category: 'planetas', purpose: 'Terra (dia): estar no corpo, aterramento, energia do dia.' },
]

/** Onda binaural (precisa de fone). */
export const needsHeadphones = (f: Pick<Frequency, 'beat'>) => !!f.beat

/** O que fica guardado nas preferências ("music-freqs"): as dela e os textos trocados. */
export interface FreqPrefs extends Record<string, unknown> {
  own: Frequency[]
  purposes: Record<string, string>
  /** a nota (1 a 5) de cada frequência */
  ratings?: Record<string, number>
}
export const FREQ_PREFS: FreqPrefs = { own: [], purposes: {} }

/** Todas as frequências (as prontas com o texto dela, quando trocado, e depois as dela). */
export function allFrequencies(p: FreqPrefs): Frequency[] {
  return [...FREQUENCIES.map((f) => (p.purposes[f.id] ? { ...f, purpose: p.purposes[f.id]! } : f)), ...p.own.map((f) => ({ ...f, own: true }))]
}

/** Confere uma frequência criada por ela (faixa que dá para ouvir; binaural até 40 Hz de diferença). */
export function validFrequency(hz: number, beat: number | null): string | null {
  if (!Number.isFinite(hz) || hz < 20 || hz > 2000) return 'Use uma frequência entre 20 e 2000 Hz.'
  if (beat != null && (!Number.isFinite(beat) || beat <= 0 || beat > 40)) return 'A diferença binaural vai de 0,5 a 40 Hz.'
  return null
}

export const fmtHz = (hz: number) => `${hz.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} Hz`

/** A cor de cada tipo de frequência. */
export const FREQ_COLORS: Record<FreqCategory, string> = { dormir: '#4b3f7a', foco: '#3f6fa8', calma: '#3a8a96', emocoes: '#c2577f', corpo: '#b26a4a', espiritual: '#6b4c9a', planetas: '#5a6478' }
