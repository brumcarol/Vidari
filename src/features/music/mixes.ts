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
  { id: 'pombagira', name: 'Pombagira', glyph: '✿', sounds: { tambores: [1, 0.8], fogueira: [0, 0.6], guizos: [0, 0.45], noite: [0, 0.4] }, tones: ['venus'], note: 'Tambores de roda, fogo, guizos, noite e Vênus.' },
  { id: 'ritual-noite', name: 'Ritual à noite', glyph: '✧', sounds: { drone: [1, 0.6], fogueira: [0, 0.7], tambores: [0, 0.4], noite: [0, 0.5] }, tones: ['f963'], note: 'Ressonância sagrada, fogo, tambores e 963 Hz.' },
  { id: 'cidade-noite', name: 'Carros passando à noite', glyph: '▦', sounds: { cidade: [1, 1], telhado: [0, 0.3] }, tones: [], note: 'Rua à noite com carros e uma chuva fina.' },
  { id: 'trem', name: 'Viagem de trem', glyph: '⊟', sounds: { trem: [1, 1], chuva: [0, 0.4] }, tones: [] },
  { id: 'gatinho', name: 'Dormir com gatinho', glyph: 'ᓚ', sounds: { gato: [1, 1], chuva: [0, 0.45], marrom: [0, 0.4] }, tones: ['delta'], note: 'Ronronar, chuva fraca, ruído marrom e delta (fone).' },
  { id: 'cachoeira', name: 'Banho de cachoeira', glyph: '⫶', sounds: { cachoeira: [1, 1], floresta: [1, 0.5] }, tones: [] },
  { id: 'meditar', name: 'Meditar', glyph: '◡', sounds: { tigela: [1, 0.7], sinos: [0, 0.35], vento: [0, 0.3] }, tones: ['theta'], note: 'Tigela tibetana, sinos e theta (fone).' },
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
