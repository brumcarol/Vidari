/**
 * Sons de ambiente. Gravações reais do Freesound (licença CC0), em `public/sons/<id>.mp3`
 * (créditos em `public/sons/CREDITOS.txt`). Cada arquivo tem ~1 minuto com emenda suave,
 * então repete sem corte. Os ruídos branco, rosa e marrom são gerados pelo app.
 * Cada som tem 3 intensidades: quando há 3 gravações, cada intensidade é uma gravação;
 * com menos, a intensidade muda o volume e deixa o som mais distante.
 */

export type Level = 0 | 1 | 2

export const AMBIENT_SOUNDS = [
  { id: 'chuva', label: 'Chuva', glyph: '☂', levels: ['Fraca', 'Média', 'Forte'], files: [96729, 200273, 200272] },
  { id: 'tempestade', label: 'Tempestade', glyph: 'ϟ', levels: ['Fraca', 'Média', 'Forte'], files: [501242, 278867, 237036] },
  { id: 'mar', label: 'Mar', glyph: '≈', levels: ['Calmo', 'Médio', 'Agitado'], files: [176617, 534916, 867645] },
  { id: 'rio', label: 'Rio', glyph: '∿', levels: ['Calmo', 'Médio', 'Forte'], files: [637960, 333987, 178734] },
  { id: 'vento', label: 'Vento', glyph: '~', levels: ['Brisa', 'Médio', 'Forte'], files: [864385, 627880, 182123] },
  { id: 'lareira', label: 'Lareira', glyph: '♨', levels: ['Baixa', 'Média', 'Alta'], files: [387128] },
  { id: 'floresta', label: 'Floresta', glyph: '❦', levels: ['Calma', 'Média', 'Viva'], files: [757868, 275989, 691572] },
  { id: 'noite', label: 'Noite com grilos', glyph: '☾', levels: ['Poucos', 'Médio', 'Muitos'], files: [522299, 479041, 177687] },
  { id: 'cafe', label: 'Cafeteria', glyph: '☕', levels: ['Vazia', 'Média', 'Cheia'], files: [454169, 746428, 482990] },
  { id: 'biblioteca', label: 'Biblioteca', glyph: '⌂', levels: ['Vazia', 'Média', 'Cheia'], files: [620683, 173344, 767305] },
  { id: 'escrita', label: 'Escrevendo', glyph: '✎', levels: ['Devagar', 'Médio', 'Rápido'], files: [540567, 186914, 565206] },
  { id: 'paginas', label: 'Páginas virando', glyph: '¶', levels: ['Poucas', 'Médio', 'Muitas'], files: [465260, 196577, 220828] },
  { id: 'livros', label: 'Livros', glyph: '▥', levels: ['Poucos', 'Médio', 'Muitos'], files: [481077, 734547] },
  { id: 'branco', label: 'Ruído branco', glyph: '○', levels: ['Suave', 'Médio', 'Forte'], files: [] },
  { id: 'rosa', label: 'Ruído rosa', glyph: '◐', levels: ['Suave', 'Médio', 'Forte'], files: [] },
  { id: 'marrom', label: 'Ruído marrom', glyph: '●', levels: ['Suave', 'Médio', 'Forte'], files: [] },
] as const
export type AmbientId = (typeof AMBIENT_SOUNDS)[number]['id']
const BY_ID = Object.fromEntries(AMBIENT_SOUNDS.map((s) => [s.id, s])) as Record<AmbientId, (typeof AMBIENT_SOUNDS)[number]>

interface Plan {
  file: number | null
  gain: number
  lowpass?: number
}

/** Qual gravação, volume e filtro usar em cada intensidade. */
export function planFor(id: AmbientId, level: Level): Plan {
  const files: readonly number[] = BY_ID[id].files
  if (files.length === 0) return { file: null, gain: [0.18, 0.32, 0.5][level]! * (id === 'branco' ? 0.6 : 1) }
  if (files.length === 3) return { file: files[level]!, gain: [0.75, 0.88, 1][level]! }
  if (files.length === 2) return level === 2 ? { file: files[1]!, gain: 1 } : { file: files[0]!, gain: [0.5, 0.9][level]!, lowpass: level === 0 ? 2800 : undefined }
  return { file: files[0]!, gain: [0.4, 0.7, 1][level]!, lowpass: level === 0 ? 2500 : undefined }
}

let ctx: AudioContext | null = null
let master: GainNode | null = null
let volume = 0.6
const buffers = new Map<number, Promise<AudioBuffer>>()
const noises: Partial<Record<AmbientId, AudioBuffer>> = {}
const playing = new Map<string, () => void>()
const loading = new Set<AmbientId>()
let wanted: Partial<Record<AmbientId, Level>> = {}
let onChange: (loading: AmbientId[], failed: AmbientId | null) => void = () => {}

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

function recording(file: number) {
  let p = buffers.get(file)
  if (!p) {
    p = fetch(`/sons/${file}.mp3`)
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

const notify = (failed: AmbientId | null = null) => onChange([...loading], failed)

async function start(id: AmbientId, level: Level) {
  const key = `${id}:${level}`
  const plan = planFor(id, level)
  let buf: AudioBuffer
  if (plan.file === null) buf = noise(id)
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
  if (wanted[id] !== level || playing.has(key)) return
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
  g.gain.linearRampToValueAtTime(plan.gain, now + 1.5)
  // começa num ponto qualquer, para não ouvir sempre o mesmo começo
  src.start(0, Math.random() * buf.duration)
  playing.set(key, () => {
    const t = ctx.currentTime
    g.gain.cancelScheduledValues(t)
    g.gain.setValueAtTime(g.gain.value, t)
    g.gain.linearRampToValueAtTime(0, t + 1.2)
    window.setTimeout(() => {
      try {
        src.stop()
      } catch {
        /* já parado */
      }
      g.disconnect()
    }, 1300)
  })
}

/** Deixa tocando exatamente estes sons, cada um na sua intensidade (troca com transição suave). */
export function syncAmbient(sounds: Partial<Record<AmbientId, Level>>) {
  wanted = { ...sounds }
  for (const [key, stop] of playing) {
    const [id, l] = key.split(':') as [AmbientId, string]
    if (wanted[id] !== Number(l)) {
      stop()
      playing.delete(key)
    }
  }
  for (const [id, level] of Object.entries(wanted) as [AmbientId, Level][]) {
    if (playing.has(`${id}:${level}`)) continue
    try {
      void start(id, level)
    } catch {
      /* navegador sem Web Audio: segue sem o som */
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
