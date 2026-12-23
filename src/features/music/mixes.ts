import type { Level, SoundKey } from './ambient'

/**
 * "Ambientes": misturas de sons (e frequências) que tocam juntas com um toque.
 * Os prontos são misturas de gravações reais; não são gravações daquele lugar.
 * Os dela ficam nas preferências ("music-mixes").
 */
export interface Mix {
  id: string
  name: string
  glyph?: string
  /** som → [intensidade, volume 0–1] */
  sounds: Record<SoundKey, [Level, number]>
  /** ids das frequências */
  tones: string[]
  note?: string
  own?: boolean
}

export const READY_MIXES: Mix[] = [
  { id: 'acampamento', name: 'Acampamento', glyph: '⋀', sounds: { fogueira: [1, 1], noite: [1, 0.7], rio: [0, 0.6] }, tones: [], note: 'Fogueira, grilos e um riacho ao lado.' },
  { id: 'estudo', name: 'Estudo', glyph: '✎', sounds: { biblioteca: [1, 0.9], teclado: [0, 0.5], paginas: [0, 0.5], escrita: [0, 0.5] }, tones: [], note: 'Biblioteca com teclado, lápis e páginas.' },
  { id: 'ler-noite', name: 'Ler à noite', glyph: '☾', sounds: { lareira: [1, 0.9], telhado: [0, 0.6], paginas: [0, 0.4], relogio: [0, 0.3] }, tones: [], note: 'Lareira, chuva no telhado e o relógio.' },
  { id: 'cabana', name: 'Chuva na cabana', glyph: '⌂', sounds: { telhado: [1, 1], lareira: [1, 0.7] }, tones: [] },
  { id: 'floresta-encantada', name: 'Floresta encantada', glyph: '❦', sounds: { floresta: [0, 0.9], rio: [0, 0.6], sinos: [0, 0.45], tigela: [0, 0.3] }, tones: ['f528'], note: 'Pássaros, riacho, sininhos e 528 Hz bem baixinho.' },
  { id: 'floresta-mistica', name: 'Floresta mística à noite', glyph: '✶', sounds: { mata_noite: [1, 1], coruja: [0, 0.6], sombria: [0, 0.55], vento: [0, 0.35] }, tones: [], note: 'Mata à noite, coruja e um vento escuro.' },
  { id: 'bruxas', name: 'Bruxas em ritual na floresta', glyph: '⛤', sounds: { fogueira: [1, 0.9], tambores: [0, 0.5], mata_noite: [0, 0.7], drone: [0, 0.4], coruja: [0, 0.35] }, tones: [], note: 'Fogueira, tambores ao longe, mata, ressonância e coruja.' },
  { id: 'lua-cheia', name: 'Lua cheia', glyph: '○', sounds: { noite: [0, 0.8], lobo: [0, 0.45], sapos: [0, 0.45], vento: [0, 0.35], tigela: [0, 0.25] }, tones: ['lua'], note: 'Noite aberta, lobo ao longe, sapos e a frequência da Lua.' },
  { id: 'pombagira', name: 'Pombagira', glyph: '✿', sounds: { tambores: [1, 0.8], fogueira: [0, 0.6], guizos: [0, 0.45], pulseiras: [0, 0.4], tacas: [0, 0.3], noite: [0, 0.4] }, tones: ['venus'], note: 'Tambores de roda, fogo, guizos, pulseiras, taças, noite e Vênus.' },
  { id: 'ritual-noite', name: 'Ritual à noite', glyph: '✧', sounds: { drone: [1, 0.6], fogueira: [0, 0.7], tambores: [0, 0.4], noite: [0, 0.5] }, tones: ['f963'], note: 'Ressonância sagrada, fogo, tambores e 963 Hz.' },
  { id: 'cidade-noite', name: 'Carros passando à noite', glyph: '▦', sounds: { cidade: [1, 1], telhado: [0, 0.3] }, tones: [], note: 'Rua à noite com carros e uma chuva fina.' },
  { id: 'trem', name: 'Viagem de trem', glyph: '⊟', sounds: { trem: [1, 1], chuva: [0, 0.4] }, tones: [] },
  { id: 'gatinho', name: 'Dormir com gatinho', glyph: 'ᓚ', sounds: { gato: [1, 1], chuva: [0, 0.45], marrom: [0, 0.4] }, tones: ['delta'], note: 'Ronronar, chuva fraca, ruído marrom e delta (fone).' },
  { id: 'cachoeira', name: 'Banho de cachoeira', glyph: '⫶', sounds: { cachoeira: [1, 1], floresta: [1, 0.5] }, tones: [] },
  { id: 'meditar', name: 'Meditar', glyph: '◡', sounds: { tigela: [1, 0.7], sinos: [0, 0.35], vento: [0, 0.3] }, tones: ['theta'], note: 'Tigela tibetana, sinos e theta (fone).' },
  { id: 'praia-manha', name: 'Praia de manhã', glyph: '◠', sounds: { mar_calmo: [1, 1], gaivotas: [0, 0.45], vento: [0, 0.25] }, tones: [], note: 'Mar calmo, gaivotas e uma brisa.' },
  { id: 'praia-tropical', name: 'Praia tropical', glyph: '☼', sounds: { praia_tropical: [1, 1], ondas_pedras: [0, 0.45] }, tones: ['sol'], note: 'Ilha com pássaros, ondas e o Sol.' },
  { id: 'fundo-mar', name: 'Fundo do mar', glyph: '◒', sounds: { baleias: [1, 0.9], marrom: [0, 0.35] }, tones: ['delta'], note: 'Baleias, ruído marrom e delta (fone).' },
  { id: 'gira-umbanda', name: 'Gira de Umbanda', glyph: '◍', sounds: { atabaque: [1, 0.9], tambores: [1, 0.7], palmas: [0, 0.5], maracas: [0, 0.4], fogueira: [0, 0.3] }, tones: ['protecao'], note: 'Atabaque, tambores, palmas, maracas e proteção.' },
  { id: 'roda-capoeira', name: 'Roda com berimbau', glyph: '⌒', sounds: { berimbau: [1, 0.9], palmas: [0, 0.5], atabaque: [0, 0.4] }, tones: [], note: 'Berimbau, palmas e atabaque.' },
  { id: 'maracatu', name: 'Maracatu', glyph: '⊛', sounds: { maracatu: [1, 1] }, tones: [] },
  { id: 'pombagira-noite', name: 'Pombagira na encruzilhada', glyph: '♦', sounds: { noite: [1, 0.6], isqueiro: [0, 0.4], tacas: [0, 0.4], pulseiras: [0, 0.45], guizos: [0, 0.35], tambores: [0, 0.35] }, tones: ['venus'], note: 'Noite, isqueiro, taças, pulseiras, guizos e Vênus.' },
  { id: 'caldeirao', name: 'Bruxa no caldeirão', glyph: '♁', sounds: { caldeirao: [1, 0.9], lareira: [0, 0.6], vento_uivante: [0, 0.35], corvos: [0, 0.3], fosforo: [0, 0.35] }, tones: [], note: 'Caldeirão, fogo, vento, corvos e fósforo.' },
  { id: 'samhain', name: 'Noite de Samhain', glyph: '⸙', sounds: { vento_uivante: [1, 0.7], folhas: [0, 0.5], passos_folhas: [0, 0.35], corvos: [0, 0.35], sombria: [0, 0.45], lobo: [0, 0.3] }, tones: ['saturno'], note: 'Vento, folhas secas, passos, corvos, lobo e Saturno.' },
  { id: 'cabana-bruxa', name: 'Cabana da bruxa', glyph: '⌂', sounds: { lareira: [1, 0.8], chaleira: [0, 0.4], telhado: [0, 0.5], relogio: [0, 0.3], gato: [0, 0.35] }, tones: [], note: 'Lareira, chaleira, chuva no telhado, relógio e gato.' },
  { id: 'templo', name: 'Templo budista', glyph: '⍾', sounds: { monges: [1, 0.7], sinos_templo: [0, 0.5], gongo: [0, 0.35], floresta: [0, 0.3] }, tones: ['f136'], note: 'Monges, sinos, gongo e OM 136 Hz.' },
  { id: 'banho-som', name: 'Banho de som', glyph: '◇', sounds: { tigela_cristal: [1, 0.8], tigela: [0, 0.6], gongo: [0, 0.35], om: [0, 0.3] }, tones: ['f528'], note: 'Tigelas de cristal e tibetana, gongo, om e 528 Hz.' },
  { id: 'escola-aula', name: 'Dia de aula', glyph: '▣', sounds: { sala_aula: [1, 0.8], giz: [0, 0.45], escrita: [0, 0.4], paginas: [0, 0.3] }, tones: [], note: 'Sala de aula, giz, lápis e páginas.' },
  { id: 'recreio', name: 'Hora do recreio', glyph: '◕', sounds: { recreio: [1, 0.8], corredor: [0, 0.4] }, tones: [] },
  { id: 'restaurante', name: 'Jantar no restaurante', glyph: '♧', sounds: { restaurante: [1, 0.9], cozinha: [0, 0.35], tacas: [0, 0.3] }, tones: [], note: 'Conversas, cozinha ao fundo e taças.' },
  { id: 'cantina', name: 'Cantina italiana com chuva', glyph: '♣', sounds: { cantina: [1, 0.9], chuva_janela: [0, 0.5] }, tones: [] },
  { id: 'cozinha-casa', name: 'Cozinhando em casa', glyph: '◡', sounds: { panela: [1, 0.7], fritura: [0, 0.5], chaleira: [0, 0.35], chuva: [0, 0.3] }, tones: [], note: 'Panela, fritura, chaleira e chuva lá fora.' },
  { id: 'feira', name: 'Feira de domingo', glyph: '⚘', sounds: { feira: [1, 1], sinos_igreja: [0, 0.3] }, tones: [], note: 'Feira cheia e sinos da igreja ao longe.' },
  { id: 'cidade-chuva', name: 'Cidade com chuva', glyph: '⸽', sounds: { chuva_cidade: [1, 1], passos: [0, 0.35], transito: [0, 0.3] }, tones: [] },
  { id: 'aeroporto', name: 'Esperando o voo', glyph: '✈', sounds: { aeroporto: [1, 0.9], cafe: [0, 0.3] }, tones: [] },
  { id: 'carro-chuva', name: 'Chuva no carro', glyph: '⊡', sounds: { chuva_carro: [1, 1], trovoes: [0, 0.4] }, tones: ['delta'], note: 'Chuva no carro, trovões longe e delta (fone).' },
  { id: 'fazenda', name: 'Manhã na fazenda', glyph: '☀', sounds: { amanhecer: [1, 0.9], fazenda: [0, 0.4], abelhas: [0, 0.3], rio: [0, 0.3] }, tones: [], note: 'Pássaros de Goiás, galos, abelhas e riacho.' },
  { id: 'verao', name: 'Tarde de verão', glyph: '⌇', sounds: { cigarras: [1, 0.7], ventilador: [0, 0.5], patos: [0, 0.25] }, tones: [] },
  { id: 'caverna', name: 'Caverna secreta', glyph: '◚', sounds: { caverna: [1, 0.9], drone: [0, 0.35] }, tones: ['theta'], note: 'Gotas na caverna, ressonância e theta (fone).' },
]

/** Uma mistura vira o mapa que o tocador usa. */
export const mixSounds = (m: Mix) => Object.fromEntries(Object.entries(m.sounds).map(([k, [level, vol]]) => [k, { level, vol }]))

/**
 * Os ambientes dela e o que ela mudou nos prontos.
 * `edited`: a versão dela de um pronto; `hidden`: prontos que ela tirou; `trash`: os dela que ela excluiu (dá para trazer de volta).
 */
export interface MixPrefs extends Record<string, unknown> {
  mixes: Mix[]
  edited?: Record<string, Mix>
  hidden?: string[]
  trash?: Mix[]
  favorites?: string[]
  /** a nota (1 a 5) de cada ambiente */
  ratings?: Record<string, number>
}
export const MIX_PREFS: MixPrefs = { mixes: [] }

/** Os prontos com as mudanças dela, os dela, e os tirados. */
export function resolveMixes(p: MixPrefs) {
  const hidden = new Set(p.hidden ?? [])
  const fav = new Set(p.favorites ?? [])
  const ready = READY_MIXES.filter((m) => !hidden.has(m.id)).map((m) => ({ ...(p.edited?.[m.id] ?? m), id: m.id, own: false, favorite: fav.has(m.id), changed: !!p.edited?.[m.id] }))
  const own = p.mixes.map((m) => ({ ...m, own: true, favorite: fav.has(m.id), changed: false }))
  const hiddenReady = READY_MIXES.filter((m) => hidden.has(m.id))
  return { ready, own, hiddenReady, trash: p.trash ?? [] }
}
export type ShownMix = ReturnType<typeof resolveMixes>['ready'][number]

/** “Por clima” (item 13, 08/12): para que serve cada ambiente. */
export const MIX_MOODS = [
  { key: 'dormir', label: 'Dormir' },
  { key: 'estudar', label: 'Estudar e ler' },
  { key: 'relaxar', label: 'Relaxar e meditar' },
  { key: 'ritual', label: 'Ritual' },
  { key: 'casa', label: 'Cozinhar e casa' },
  { key: 'cidade', label: 'Cidade e viagem' },
  { key: 'animado', label: 'Animado' },
] as const
export type MixMood = (typeof MIX_MOODS)[number]['key']

const READY_MOOD: Record<string, MixMood> = {
  gatinho: 'dormir', 'fundo-mar': 'dormir', cabana: 'dormir', 'carro-chuva': 'dormir',
  estudo: 'estudar', 'ler-noite': 'estudar', 'escola-aula': 'estudar',
  meditar: 'relaxar', templo: 'relaxar', 'banho-som': 'relaxar', 'floresta-encantada': 'relaxar', cachoeira: 'relaxar', 'praia-manha': 'relaxar', 'praia-tropical': 'relaxar', verao: 'relaxar', fazenda: 'relaxar', acampamento: 'relaxar', caverna: 'relaxar',
  bruxas: 'ritual', pombagira: 'ritual', 'ritual-noite': 'ritual', 'gira-umbanda': 'ritual', 'pombagira-noite': 'ritual', caldeirao: 'ritual', samhain: 'ritual', 'cabana-bruxa': 'ritual', 'lua-cheia': 'ritual', 'floresta-mistica': 'ritual',
  'cozinha-casa': 'casa', restaurante: 'casa', cantina: 'casa', feira: 'casa',
  'cidade-noite': 'cidade', 'cidade-chuva': 'cidade', aeroporto: 'cidade', trem: 'cidade',
  maracatu: 'animado', 'roda-capoeira': 'animado', recreio: 'animado',
}

/** O clima de um ambiente: o dos prontos é fixo; o dos dela vem do nome e dos sons. */
export function mixMood(m: Pick<Mix, 'id' | 'name' | 'sounds'>): MixMood {
  if (READY_MOOD[m.id]) return READY_MOOD[m.id]!
  const text = `${m.name} ${Object.keys(m.sounds).join(' ')}`.toLowerCase()
  if (/dorm|sono|ninar|noite calma|marrom|rosa/.test(text)) return 'dormir'
  if (/estud|ler|leitura|biblioteca|teclado|aula|escrita|foco/.test(text)) return 'estudar'
  if (/ritual|bruxa|pombagira|gira|caldeir|feiti|atabaque|vela|lua/.test(text)) return 'ritual'
  if (/cozinh|restaurante|cantina|jantar|caf[eé]|feira/.test(text)) return 'casa'
  if (/cidade|trem|carro|aeroporto|viagem|rua/.test(text)) return 'cidade'
  return 'relaxar'
}
