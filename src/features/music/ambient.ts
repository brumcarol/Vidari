/**
 * Sons de ambiente. Gravações reais do Freesound (licença CC0), em `public/sons/<id>.mp3`
 * (créditos em `public/sons/CREDITOS.txt`). Cada arquivo tem ~1 minuto com emenda suave,
 * então repete sem corte. Os ruídos branco, rosa e marrom são gerados pelo app.
 * Cada som tem 3 intensidades: quando há 3 gravações, cada intensidade é uma gravação;
 * com menos, a intensidade muda o volume e deixa o som mais distante.
 * Também toca os sons que ela enviou ("+ Som seu", chave `u:<id>`) e as frequências (tons gerados).
 */

export type Level = 0 | 1 | 2

export const SOUND_GROUPS = [
  { key: 'agua', label: 'Chuva e água' },
  { key: 'praia', label: 'Praia e mar' },
  { key: 'natureza', label: 'Natureza e bichos' },
  { key: 'noite', label: 'Noite e mistério' },
  { key: 'bruxaria', label: 'Bruxaria' },
  { key: 'macumba', label: 'Macumba e Umbanda' },
  { key: 'pombagira', label: 'Pombagira' },
  { key: 'templo', label: 'Templo e meditação' },
  { key: 'casa', label: 'Casa e cozinha' },
  { key: 'lugares', label: 'Restaurantes e lugares' },
  { key: 'cidade', label: 'Cidade e viagem' },
  { key: 'escola', label: 'Escola e estudo' },
  { key: 'ruidos', label: 'Ruídos' },
] as const
export type SoundGroup = (typeof SOUND_GROUPS)[number]['key']
/** A cor de cada grupo de sons (cartões coloridos; tocando, o cartão fica cheio na cor). */
export const SOUND_GROUP_COLORS: Record<SoundGroup | 'meus', string> = {
  agua: '#3f6fa8', praia: '#3a8a96', natureza: '#3c8a5c', noite: '#4b3f7a', bruxaria: '#6b4c9a', macumba: '#b0503c', pombagira: '#b23a5c',
  templo: '#8a6aa8', casa: '#b26a4a', lugares: '#9a6b3c', cidade: '#5a6478', escola: '#4f7aa0', ruidos: '#6f6a7a', meus: '#c2577f',
}
/** Cor de um nome qualquer (ambientes): sempre a mesma para o mesmo nome. */
export const colorOfName = (name: string) => {
  const cs = Object.values(SOUND_GROUP_COLORS)
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return cs[h % cs.length]!
}

export const AMBIENT_SOUNDS = [
  { id: 'chuva', label: 'Chuva', glyph: '☂', group: 'agua', levels: ['Fraca', 'Média', 'Forte'], files: [96729, 200273, 200272] },
  { id: 'telhado', label: 'Chuva no telhado', glyph: '⌒', group: 'agua', levels: ['Fraca', 'Média', 'Forte'], files: [669487, 527499, 833924] },
  { id: 'barraca', label: 'Chuva na barraca', glyph: '⋀', group: 'agua', levels: ['Fraca', 'Média', 'Forte'], files: [397916, 174874] },
  { id: 'chuva_janela', label: 'Chuva na janela', glyph: '⁞', group: 'agua', levels: ['Fraca', 'Média', 'Forte'], files: [243781, 360756] },
  { id: 'chuva_carro', label: 'Chuva no carro', glyph: '⊡', group: 'agua', levels: ['Fraca', 'Média', 'Forte'], files: [855678] },
  { id: 'tempestade', label: 'Tempestade', glyph: 'ϟ', group: 'agua', levels: ['Fraca', 'Média', 'Forte'], files: [501242, 278867, 237036] },
  { id: 'trovoes', label: 'Trovões ao longe', glyph: 'ϟ', group: 'agua', levels: ['Longe', 'Médio', 'Perto'], files: [717890] },
  { id: 'rio', label: 'Rio', glyph: '∿', group: 'agua', levels: ['Calmo', 'Médio', 'Forte'], files: [637960, 333987, 178734] },
  { id: 'cachoeira', label: 'Cachoeira', glyph: '⫶', group: 'agua', levels: ['Longe', 'Média', 'Perto'], files: [650699, 632107] },
  { id: 'mar', label: 'Mar', glyph: '≈', group: 'praia', levels: ['Calmo', 'Médio', 'Agitado'], files: [176617, 534916, 867645] },
  { id: 'mar_calmo', label: 'Mar calmo', glyph: '◠', group: 'praia', levels: ['Longe', 'Médio', 'Perto'], files: [578524] },
  { id: 'ondas_pedras', label: 'Ondas nas pedras', glyph: '≋', group: 'praia', levels: ['Leves', 'Médias', 'Fortes'], files: [616596, 620213] },
  { id: 'gaivotas', label: 'Gaivotas na praia', glyph: 'ᨆ', group: 'praia', levels: ['Poucos', 'Médio', 'Muitos'], files: [155747] },
  { id: 'praia_tropical', label: 'Praia tropical', glyph: '☼', group: 'praia', levels: ['Longe', 'Média', 'Perto'], files: [451743] },
  { id: 'baleias', label: 'Baleias no fundo do mar', glyph: '◒', group: 'praia', levels: ['Longe', 'Média', 'Perto'], files: [82325] },
  { id: 'floresta', label: 'Floresta', glyph: '❦', group: 'natureza', levels: ['Calma', 'Média', 'Viva'], files: [757868, 275989, 691572] },
  { id: 'amanhecer', label: 'Amanhecer na fazenda', glyph: '☀', group: 'natureza', levels: ['Calmo', 'Médio', 'Vivo'], files: [426276, 466242] },
  { id: 'mata_chuva', label: 'Mata com chuva', glyph: '❧', group: 'natureza', levels: ['Longe', 'Média', 'Perto'], files: [457447] },
  { id: 'vento', label: 'Vento', glyph: '~', group: 'natureza', levels: ['Brisa', 'Médio', 'Forte'], files: [864385, 627880, 182123] },
  { id: 'vento_inverno', label: 'Vento de inverno', glyph: '❄', group: 'natureza', levels: ['Brisa', 'Médio', 'Forte'], files: [637566] },
  { id: 'cigarras', label: 'Cigarras', glyph: '⌇', group: 'natureza', levels: ['Poucos', 'Médio', 'Muitos'], files: [852877] },
  { id: 'abelhas', label: 'Abelhas no jardim', glyph: '✾', group: 'natureza', levels: ['Poucos', 'Médio', 'Muitos'], files: [484371] },
  { id: 'patos', label: 'Lago com patos', glyph: '◖', group: 'natureza', levels: ['Poucos', 'Médio', 'Muitos'], files: [254683] },
  { id: 'fazenda', label: 'Fazenda com galos', glyph: '⌂', group: 'natureza', levels: ['Longe', 'Média', 'Perto'], files: [482927] },
  { id: 'caverna', label: 'Caverna pingando', glyph: '◚', group: 'natureza', levels: ['Longe', 'Média', 'Perto'], files: [177958] },
  { id: 'sapos', label: 'Sapos', glyph: '◉', group: 'natureza', levels: ['Poucos', 'Médio', 'Muitos'], files: [391437, 687212] },
  { id: 'sinos', label: 'Sinos de vento', glyph: '♪', group: 'natureza', levels: ['Leves', 'Médios', 'Mais vento'], files: [437337, 695627] },
  { id: 'noite', label: 'Noite com grilos', glyph: '☾', group: 'noite', levels: ['Poucos', 'Médio', 'Muitos'], files: [522299, 479041, 177687] },
  { id: 'mata_noite', label: 'Mata à noite', glyph: '✶', group: 'noite', levels: ['Calma', 'Média', 'Viva'], files: [776081, 670329, 410357] },
  { id: 'sombria', label: 'Floresta sombria', glyph: '⸙', group: 'noite', levels: ['Longe', 'Média', 'Perto'], files: [617747] },
  { id: 'coruja', label: 'Coruja', glyph: 'ᴥ', group: 'noite', levels: ['Longe', 'Média', 'Perto'], files: [475376, 559100] },
  { id: 'lobo', label: 'Lobo uivando', glyph: '◭', group: 'noite', levels: ['Longe', 'Médio', 'Perto'], files: [500646] },
  { id: 'fogueira', label: 'Fogueira', glyph: '♆', group: 'bruxaria', levels: ['Baixa', 'Média', 'Alta'], files: [248303, 453784] },
  { id: 'caldeirao', label: 'Caldeirão borbulhando', glyph: '♁', group: 'bruxaria', levels: ['Baixo', 'Médio', 'Fervendo'], files: [52762, 506505] },
  { id: 'fosforo', label: 'Riscar fósforo', glyph: 'ı', group: 'bruxaria', levels: ['Longe', 'Médio', 'Perto'], files: [437548] },
  { id: 'corvos', label: 'Corvos', glyph: 'ᯓ', group: 'bruxaria', levels: ['Poucos', 'Médio', 'Muitos'], files: [555187] },
  { id: 'vento_uivante', label: 'Vento uivando', glyph: '∽', group: 'bruxaria', levels: ['Longe', 'Médio', 'Forte'], files: [117610, 846102] },
  { id: 'folhas', label: 'Folhas secas', glyph: '⸙', group: 'bruxaria', levels: ['Suave', 'Médio', 'Forte'], files: [637547] },
  { id: 'passos_folhas', label: 'Passos nas folhas', glyph: '⁘', group: 'bruxaria', levels: ['Longe', 'Médio', 'Perto'], files: [218305] },
  { id: 'tambores', label: 'Tambores', glyph: '◎', group: 'macumba', levels: ['Longe', 'Roda', 'Forte'], files: [455766, 198491] },
  { id: 'atabaque', label: 'Atabaque', glyph: '◍', group: 'macumba', levels: ['Longe', 'Médio', 'Perto'], files: [651232] },
  { id: 'palmas', label: 'Palmas', glyph: '✋', group: 'macumba', levels: ['Poucos', 'Médio', 'Muitos'], files: [197435] },
  { id: 'maracas', label: 'Maracas', glyph: '⦂', group: 'macumba', levels: ['Longe', 'Médio', 'Perto'], files: [625654] },
  { id: 'berimbau', label: 'Berimbau', glyph: '⌒', group: 'macumba', levels: ['Longe', 'Médio', 'Perto'], files: [26394] },
  { id: 'maracatu', label: 'Maracatu', glyph: '⊛', group: 'macumba', levels: ['Longe', 'Roda', 'Forte'], files: [849910] },
  { id: 'guizos', label: 'Guizos', glyph: '⁂', group: 'pombagira', levels: ['Longe', 'Médios', 'Perto'], files: [700521] },
  { id: 'pulseiras', label: 'Pulseiras balançando', glyph: '◌', group: 'pombagira', levels: ['Longe', 'Médio', 'Perto'], files: [175435] },
  { id: 'isqueiro', label: 'Isqueiro', glyph: '♦', group: 'pombagira', levels: ['Longe', 'Médio', 'Perto'], files: [460574] },
  { id: 'tacas', label: 'Taças brindando', glyph: '♈', group: 'pombagira', levels: ['Poucos', 'Médio', 'Muitos'], files: [325194, 850373] },
  { id: 'tigela', label: 'Tigela tibetana', glyph: '◡', group: 'templo', levels: ['Suave', 'Média', 'Forte'], files: [400819, 573805] },
  { id: 'tigela_cristal', label: 'Tigelas de cristal', glyph: '◇', group: 'templo', levels: ['Suave', 'Média', 'Forte'], files: [460416] },
  { id: 'drone', label: 'Ressonância sagrada', glyph: '✧', group: 'templo', levels: ['Suave', 'Média', 'Forte'], files: [854871] },
  { id: 'gongo', label: 'Gongo', glyph: '◉', group: 'templo', levels: ['Longe', 'Médio', 'Perto'], files: [853654] },
  { id: 'sinos_templo', label: 'Sinos do templo', glyph: '⍾', group: 'templo', levels: ['Longe', 'Médio', 'Perto'], files: [806577] },
  { id: 'sineta', label: 'Sineta', glyph: '⍝', group: 'templo', levels: ['Suave', 'Média', 'Forte'], files: [557143] },
  { id: 'om', label: 'Om', glyph: 'ॐ', group: 'templo', levels: ['Suave', 'Médio', 'Forte'], files: [565834] },
  { id: 'monges', label: 'Monges cantando', glyph: '⌓', group: 'templo', levels: ['Poucos', 'Médio', 'Muitos'], files: [345028] },
  { id: 'didgeridoo', label: 'Didgeridoo', glyph: '⊸', group: 'templo', levels: ['Longe', 'Médio', 'Perto'], files: [173923] },
  { id: 'kalimba', label: 'Kalimba', glyph: '⫯', group: 'templo', levels: ['Suave', 'Média', 'Forte'], files: [169174] },
  { id: 'lareira', label: 'Lareira', glyph: '♨', group: 'casa', levels: ['Baixa', 'Média', 'Alta'], files: [387128] },
  { id: 'relogio', label: 'Relógio', glyph: '◷', group: 'casa', levels: ['Longe', 'Médio', 'Perto'], files: [434841, 171043] },
  { id: 'gato', label: 'Gatinho ronronando', glyph: 'ᓚ', group: 'casa', levels: ['Baixinho', 'Médio', 'Pertinho'], files: [846064] },
  { id: 'chaleira', label: 'Chaleira fervendo', glyph: '⌓', group: 'casa', levels: ['Baixa', 'Média', 'Fervendo'], files: [182427] },
  { id: 'panela', label: 'Panela no fogo', glyph: '◡', group: 'casa', levels: ['Longe', 'Média', 'Perto'], files: [635619] },
  { id: 'lavadora', label: 'Máquina de lavar', glyph: '◎', group: 'casa', levels: ['Longe', 'Média', 'Perto'], files: [182011] },
  { id: 'ventilador', label: 'Ventilador', glyph: '✣', group: 'casa', levels: ['Longe', 'Médio', 'Perto'], files: [170870] },
  { id: 'cafe', label: 'Cafeteria', glyph: '☕', group: 'lugares', levels: ['Vazia', 'Média', 'Cheia'], files: [454169, 746428, 482990] },
  { id: 'restaurante', label: 'Restaurante', glyph: '♧', group: 'lugares', levels: ['Quieto', 'Médio', 'Cheio'], files: [474740, 394678] },
  { id: 'cantina', label: 'Cantina italiana', glyph: '♣', group: 'lugares', levels: ['Quieta', 'Média', 'Cheia'], files: [478137] },
  { id: 'cozinha', label: 'Cozinha de restaurante', glyph: '⌸', group: 'lugares', levels: ['Longe', 'Média', 'Perto'], files: [275954] },
  { id: 'fritura', label: 'Fritura na chapa', glyph: '≀', group: 'lugares', levels: ['Longe', 'Média', 'Perto'], files: [616820] },
  { id: 'bar', label: 'Bar', glyph: '♮', group: 'lugares', levels: ['Quieto', 'Médio', 'Cheio'], files: [729329, 178525] },
  { id: 'feira', label: 'Feira', glyph: '⚘', group: 'lugares', levels: ['Quieta', 'Média', 'Cheia'], files: [212779, 501074] },
  { id: 'hotel', label: 'Saguão de hotel', glyph: '▤', group: 'lugares', levels: ['Quieto', 'Médio', 'Cheio'], files: [117618] },
  { id: 'cidade', label: 'Cidade à noite', glyph: '▦', group: 'cidade', levels: ['Quieta', 'Carros passando', 'Rua com chuva'], files: [427841, 434668, 506933] },
  { id: 'chuva_cidade', label: 'Chuva na rua', glyph: '⸽', group: 'cidade', levels: ['Fraca', 'Média', 'Forte'], files: [380651, 399685] },
  { id: 'transito', label: 'Trânsito de dia', glyph: '⇄', group: 'cidade', levels: ['Longe', 'Médio', 'Perto'], files: [261344] },
  { id: 'passos', label: 'Passos na calçada', glyph: '⁚', group: 'cidade', levels: ['Longe', 'Médio', 'Perto'], files: [616825] },
  { id: 'fonte', label: 'Fonte na praça', glyph: '⛲', group: 'cidade', levels: ['Longe', 'Média', 'Perto'], files: [461066] },
  { id: 'parque', label: 'Parque com crianças', glyph: '◔', group: 'cidade', levels: ['Longe', 'Médio', 'Perto'], files: [469613] },
  { id: 'sinos_igreja', label: 'Sinos da igreja', glyph: '⍓', group: 'cidade', levels: ['Longe', 'Médio', 'Perto'], files: [640934, 426642] },
  { id: 'trem', label: 'Trem', glyph: '⊟', group: 'cidade', levels: ['Suave', 'Médio', 'A vapor'], files: [525058, 576962, 133099] },
  { id: 'metro', label: 'Metrô', glyph: '⊞', group: 'cidade', levels: ['Longe', 'Médio', 'Perto'], files: [219233] },
  { id: 'onibus', label: 'Ônibus', glyph: '▭', group: 'cidade', levels: ['Longe', 'Médio', 'Perto'], files: [379370] },
  { id: 'aeroporto', label: 'Aeroporto', glyph: '✈', group: 'cidade', levels: ['Quieto', 'Médio', 'Cheio'], files: [210786] },
  { id: 'sala_aula', label: 'Sala de aula', glyph: '▣', group: 'escola', levels: ['Quieta', 'Média', 'Cheia'], files: [258094, 707510] },
  { id: 'recreio', label: 'Recreio', glyph: '◕', group: 'escola', levels: ['Longe', 'Médio', 'Perto'], files: [252684] },
  { id: 'corredor', label: 'Corredor da escola', glyph: '▯', group: 'escola', levels: ['Longe', 'Médio', 'Perto'], files: [706989] },
  { id: 'sinal_escola', label: 'Sinal da escola', glyph: '⍑', group: 'escola', levels: ['Longe', 'Médio', 'Perto'], files: [616845] },
  { id: 'giz', label: 'Giz na lousa', glyph: '⟋', group: 'escola', levels: ['Longe', 'Médio', 'Perto'], files: [266841] },
  { id: 'biblioteca', label: 'Biblioteca', glyph: '⌂', group: 'escola', levels: ['Vazia', 'Média', 'Cheia'], files: [620683, 173344, 767305] },
  { id: 'escrita', label: 'Escrevendo', glyph: '✎', group: 'escola', levels: ['Devagar', 'Médio', 'Rápido'], files: [540567, 186914, 565206] },
  { id: 'teclado', label: 'Teclado', glyph: '⌨', group: 'escola', levels: ['Devagar', 'Médio', 'Rápido'], files: [489424, 450282] },
  { id: 'paginas', label: 'Páginas virando', glyph: '¶', group: 'escola', levels: ['Poucas', 'Médio', 'Muitas'], files: [465260, 196577, 220828] },
  { id: 'livros', label: 'Livros', glyph: '▥', group: 'escola', levels: ['Poucos', 'Médio', 'Muitos'], files: [481077, 734547] },
  { id: 'branco', label: 'Ruído branco', glyph: '○', group: 'ruidos', levels: ['Suave', 'Médio', 'Forte'], files: [] },
  { id: 'rosa', label: 'Ruído rosa', glyph: '◐', group: 'ruidos', levels: ['Suave', 'Médio', 'Forte'], files: [] },
  { id: 'marrom', label: 'Ruído marrom', glyph: '●', group: 'ruidos', levels: ['Suave', 'Médio', 'Forte'], files: [] },
] as const
export type AmbientId = (typeof AMBIENT_SOUNDS)[number]['id']
const BY_ID = Object.fromEntries(AMBIENT_SOUNDS.map((s) => [s.id, s])) as Record<AmbientId, (typeof AMBIENT_SOUNDS)[number]>
export const isAmbientId = (k: string): k is AmbientId => k in BY_ID

/** Um som: um dos prontos (id) ou um dela (`u:<id>`). */
export type SoundKey = string
export const CUSTOM_LEVELS = ['Longe', 'Médio', 'Perto'] as const

interface Plan {
  file: number | string | null
  gain: number
  lowpass?: number
}

/** Qual gravação, volume e filtro usar em cada intensidade. */
export function planFor(id: SoundKey, level: Level): Plan {
  if (!isAmbientId(id)) return { file: id, gain: [0.4, 0.7, 1][level]!, lowpass: level === 0 ? 2500 : undefined }
  const files: readonly number[] = BY_ID[id].files
  if (files.length === 0) return { file: null, gain: [0.18, 0.32, 0.5][level]! * (id === 'branco' ? 0.6 : 1) }
  if (files.length === 3) return { file: files[level]!, gain: [0.75, 0.88, 1][level]! }
  if (files.length === 2) return level === 2 ? { file: files[1]!, gain: 1 } : { file: files[0]!, gain: [0.5, 0.9][level]!, lowpass: level === 0 ? 2800 : undefined }
  return { file: files[0]!, gain: [0.4, 0.7, 1][level]!, lowpass: level === 0 ? 2500 : undefined }
}

/** O que tocar de cada som: intensidade e volume próprio (0 a 1). */
export interface SoundState {
  level: Level
  vol: number
}

let ctx: AudioContext | null = null
let master: GainNode | null = null
let volume = 0.6
const buffers = new Map<number | string, Promise<AudioBuffer>>()
const noises: Partial<Record<AmbientId, AudioBuffer>> = {}
interface Playing {
  stop: () => void
  gain: GainNode
  base: number
}
const playing = new Map<string, Playing>()
const loading = new Set<SoundKey>()
let wanted: Record<SoundKey, SoundState> = {}
let onChange: (loading: SoundKey[], failed: SoundKey | null) => void = () => {}
/** Como achar o endereço de um som dela (link temporário da pasta privada ou o arquivo guardado no aparelho). */
const customUrl = new Map<string, () => Promise<string>>()

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = volume
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, master: master! }
}

function recording(file: number | string) {
  let p = buffers.get(file)
  if (!p) {
    const url = typeof file === 'number' ? Promise.resolve(`/sons/${file}.mp3`) : (customUrl.get(file)?.() ?? Promise.reject(new Error('sem som')))
    p = url
      .then((u) => fetch(u))
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.arrayBuffer()
      })
      .then((b) => new Promise<AudioBuffer>((ok, no) => void audio().ctx.decodeAudioData(b, ok, no)))
    p.catch(() => buffers.delete(file))
    buffers.set(file, p)
  }
  return p
}

/** Os sons que ela enviou: chave `u:<id>` e como pegar o arquivo. */
export function setCustomSounds(list: { key: string; url: () => Promise<string> }[]) {
  customUrl.clear()
  for (const s of list) customUrl.set(s.key, s.url)
}

/** Ruído de 6 segundos em loop (branco, rosa ou marrom). */
function noise(id: AmbientId) {
  if (noises[id]) return noises[id]
  const { ctx } = audio()
  const len = ctx.sampleRate * 6
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    if (id === 'branco') d[i] = w * 0.5
    else if (id === 'rosa') {
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
      b6 = w * 0.115926
    } else {
      last = (last + 0.02 * w) / 1.02
      d[i] = last * 3.5
    }
  }
  noises[id] = buf
  return buf
}

const notify = (failed: SoundKey | null = null) => onChange([...loading], failed)

/** Para o som com transição suave. */
function fadeOut(ctx: AudioContext, g: GainNode, stop: () => void) {
  const t = ctx.currentTime
  g.gain.cancelScheduledValues(t)
  g.gain.setValueAtTime(g.gain.value, t)
  g.gain.linearRampToValueAtTime(0, t + 1.2)
  window.setTimeout(() => {
    try {
      stop()
    } catch {
      /* já parado */
    }
    g.disconnect()
  }, 1300)
}

async function start(id: SoundKey, level: Level) {
  const key = `${id}|${level}`
  const plan = planFor(id, level)
  let buf: AudioBuffer
  if (plan.file === null) buf = noise(id as AmbientId)
  else {
    loading.add(id)
    notify()
    try {
      buf = await recording(plan.file)
    } catch {
      loading.delete(id)
      notify(id)
      return
    }
    loading.delete(id)
    notify()
  }
  // ela pode ter desligado ou trocado a intensidade enquanto carregava
  if (wanted[id]?.level !== level || playing.has(key)) return
  const { ctx, master } = audio()
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  const g = ctx.createGain()
  let node: AudioNode = src
  if (plan.lowpass) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = plan.lowpass
    node = node.connect(f)
  }
  node.connect(g).connect(master)
  const now = ctx.currentTime
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(plan.gain * (wanted[id]?.vol ?? 1), now + 1.5)
  // começa num ponto qualquer, para não ouvir sempre o mesmo começo
  src.start(0, Math.random() * buf.duration)
  playing.set(key, { gain: g, base: plan.gain, stop: () => fadeOut(ctx, g, () => src.stop()) })
}

/** Deixa tocando exatamente estes sons, cada um na sua intensidade e volume (troca com transição suave). */
export function syncAmbient(sounds: Record<SoundKey, SoundState>) {
  wanted = { ...sounds }
  for (const [key, p] of playing) {
    const [id, l] = key.split('|') as [string, string]
    if (wanted[id]?.level !== Number(l)) {
      p.stop()
      playing.delete(key)
    } else if (ctx) {
      p.gain.gain.cancelScheduledValues(ctx.currentTime)
      p.gain.gain.setTargetAtTime(p.base * wanted[id]!.vol, ctx.currentTime, 0.08)
    }
  }
  for (const [id, s] of Object.entries(wanted)) {
    if (playing.has(`${id}|${s.level}`)) continue
    try {
      void start(id, s.level)
    } catch {
      /* navegador sem Web Audio: segue sem o som */
    }
  }
}

/* ---------- Frequências (tons gerados aqui mesmo, sem internet) ---------- */

/** Um tom: `hz` no ouvido esquerdo; com `beat`, o direito toca hz + beat (onda binaural, precisa de fone). */
export interface ToneSpec {
  id: string
  hz: number
  beat?: number | null
  vol: number
}
const tones = new Map<string, { gain: GainNode; stop: () => void; spec: string }>()
const TONE_GAIN = 0.16

function startTone(t: ToneSpec) {
  const { ctx, master } = audio()
  const g = ctx.createGain()
  const oscs: OscillatorNode[] = []
  if (t.beat) {
    const merge = ctx.createChannelMerger(2)
    for (const [ch, hz] of [
      [0, t.hz],
      [1, t.hz + t.beat],
    ] as const) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = hz
      o.connect(merge, 0, ch)
      oscs.push(o)
    }
    merge.connect(g)
  } else {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = t.hz
    o.connect(g)
    oscs.push(o)
  }
  g.connect(master)
  const now = ctx.currentTime
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(TONE_GAIN * t.vol, now + 2)
  for (const o of oscs) o.start()
  tones.set(t.id, { gain: g, spec: `${t.hz}|${t.beat ?? ''}`, stop: () => fadeOut(ctx, g, () => oscs.forEach((o) => o.stop())) })
}

/** Deixa tocando exatamente estas frequências. */
export function syncTones(list: ToneSpec[]) {
  const want = new Map(list.map((t) => [t.id, t]))
  for (const [id, p] of tones) {
    const t = want.get(id)
    if (!t || p.spec !== `${t.hz}|${t.beat ?? ''}`) {
      p.stop()
      tones.delete(id)
    } else if (ctx) {
      p.gain.gain.cancelScheduledValues(ctx.currentTime)
      p.gain.gain.setTargetAtTime(TONE_GAIN * t.vol, ctx.currentTime, 0.08)
    }
  }
  for (const t of list) {
    if (tones.has(t.id)) continue
    try {
      startTone(t)
    } catch {
      /* navegador sem Web Audio */
    }
  }
}

export function setAmbientVolume(v: number) {
  volume = Math.max(0, Math.min(1, v))
  if (!ctx || !master) return
  master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05)
}

/** Avisa a tela quando um som está carregando ou não carregou. */
export function onAmbientChange(fn: typeof onChange) {
  onChange = fn
}
