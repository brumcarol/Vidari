/**
 * Sons de ambiente feitos pelo próprio app (Web Audio), sem arquivos e sem internet.
 * Cada som é montado com ruído filtrado e pequenos eventos aleatórios (gotas, estalos,
 * pássaros, grilos…). Dá para tocar vários juntos; o volume geral vale para todos.
 */

export const AMBIENT_SOUNDS = [
  { id: 'chuva', label: 'Chuva', glyph: '☂' },
  { id: 'tempestade', label: 'Tempestade', glyph: 'ϟ' },
  { id: 'mar', label: 'Mar', glyph: '≈' },
  { id: 'rio', label: 'Rio', glyph: '∿' },
  { id: 'vento', label: 'Vento', glyph: '~' },
  { id: 'lareira', label: 'Lareira', glyph: '♨' },
  { id: 'floresta', label: 'Floresta', glyph: '❦' },
  { id: 'noite', label: 'Noite com grilos', glyph: '☾' },
  { id: 'cafe', label: 'Cafeteria', glyph: '☕' },
  { id: 'branco', label: 'Ruído branco', glyph: '○' },
  { id: 'rosa', label: 'Ruído rosa', glyph: '◐' },
  { id: 'marrom', label: 'Ruído marrom', glyph: '●' },
] as const
export type AmbientId = (typeof AMBIENT_SOUNDS)[number]['id']

type Stop = () => void
let ctx: AudioContext | null = null
let master: GainNode | null = null
const playing = new Map<AmbientId, Stop>()
const buffers: Partial<Record<'white' | 'pink' | 'brown', AudioBuffer>> = {}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.6
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, master: master! }
}

/** Ruído de 6 segundos em loop (branco, rosa ou marrom). */
function noise(kind: 'white' | 'pink' | 'brown') {
  const { ctx } = audio()
  if (!buffers[kind]) {
    const len = ctx.sampleRate * 6
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      if (kind === 'white') d[i] = w * 0.5
      else if (kind === 'pink') {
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
    buffers[kind] = buf
  }
  const src = ctx.createBufferSource()
  src.buffer = buffers[kind]!
  src.loop = true
  // começa num ponto diferente, para dois sons iguais não ficarem em fase
  src.start(0, Math.random() * 5)
  return src
}

function filter(type: BiquadFilterType, freq: number, q = 0.7) {
  const f = audio().ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  return f
}
function gain(v: number) {
  const g = audio().ctx.createGain()
  g.gain.value = v
  return g
}
/** Oscilador lento que mexe num parâmetro (ondas, rajadas de vento). */
function lfo(param: AudioParam, freq: number, depth: number) {
  const { ctx } = audio()
  const o = ctx.createOscillator()
  o.frequency.value = freq
  const g = ctx.createGain()
  g.gain.value = depth
  o.connect(g).connect(param)
  o.start()
  return o
}
/** Repete `fn` em intervalos aleatórios entre `min` e `max` ms, até parar. */
function every(min: number, max: number, fn: () => void): Stop {
  let t = 0
  let on = true
  const tick = () => {
    if (!on) return
    fn()
    t = window.setTimeout(tick, min + Math.random() * (max - min))
  }
  t = window.setTimeout(tick, Math.random() * max)
  return () => {
    on = false
    window.clearTimeout(t)
  }
}
/** Um "toque" curto: ruído filtrado com envelope (gotas, estalos, trovão). */
function burst(out: AudioNode, kind: 'white' | 'pink' | 'brown', type: BiquadFilterType, freq: number, peak: number, attack: number, decay: number) {
  const { ctx } = audio()
  const src = noise(kind)
  const f = filter(type, freq, 1)
  const g = gain(0)
  const now = ctx.currentTime
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(peak, now + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay)
  src.connect(f).connect(g).connect(out)
  src.stop(now + attack + decay + 0.05)
}
/** Um "piado": seno com a frequência subindo ou descendo. */
function tone(out: AudioNode, from: number, to: number, dur: number, peak: number, at = 0) {
  const { ctx } = audio()
  const o = ctx.createOscillator()
  const g = gain(0)
  const t0 = ctx.currentTime + at
  o.frequency.setValueAtTime(from, t0)
  o.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + dur * 0.2)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(out)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

/** Monta o som e devolve como parar. Tudo passa por um ganho próprio, com entrada suave. */
function build(id: AmbientId): Stop {
  const { ctx, master } = audio()
  const out = gain(0)
  out.connect(master)
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2)
  const nodes: AudioScheduledSourceNode[] = []
  const timers: Stop[] = []
  const bed = (kind: 'white' | 'pink' | 'brown', chain: AudioNode[], level: number) => {
    const src = noise(kind)
    nodes.push(src)
    let n: AudioNode = src
    for (const c of chain) n = n.connect(c)
    n.connect(gain(level)).connect(out)
  }

  switch (id) {
    case 'chuva':
      bed('pink', [filter('highpass', 500), filter('lowpass', 7000)], 0.9)
      timers.push(every(30, 140, () => burst(out, 'white', 'bandpass', 2500 + Math.random() * 3500, 0.12 + Math.random() * 0.15, 0.002, 0.03)))
      break
    case 'tempestade': {
      bed('pink', [filter('highpass', 300), filter('lowpass', 5000)], 1.1)
      bed('brown', [filter('lowpass', 300)], 0.5)
      timers.push(every(12000, 28000, () => burst(out, 'brown', 'lowpass', 120 + Math.random() * 120, 1.4, 0.25, 3 + Math.random() * 2.5)))
      break
    }
    case 'mar': {
      const f = filter('lowpass', 700)
      const g = gain(0.55)
      const src = noise('brown')
      src.connect(f).connect(g).connect(out)
      nodes.push(src, lfo(g.gain, 0.09, 0.45), lfo(f.frequency, 0.09, 450))
      bed('pink', [filter('highpass', 1500), filter('lowpass', 4000)], 0.08)
      break
    }
    case 'rio': {
      const f = filter('bandpass', 1100, 0.5)
      const g = gain(0.8)
      const src = noise('white')
      src.connect(f).connect(g).connect(out)
      nodes.push(src, lfo(f.frequency, 0.7, 250))
      bed('brown', [filter('lowpass', 400)], 0.35)
      timers.push(every(80, 260, () => tone(out, 500 + Math.random() * 500, 900 + Math.random() * 700, 0.05, 0.03)))
      break
    }
    case 'vento': {
      const f = filter('bandpass', 550, 0.9)
      const g = gain(0.9)
      const src = noise('pink')
      src.connect(f).connect(g).connect(out)
      nodes.push(src, lfo(f.frequency, 0.06, 300), lfo(g.gain, 0.11, 0.5))
      break
    }
    case 'lareira':
      bed('brown', [filter('lowpass', 450)], 0.7)
      timers.push(every(40, 380, () => burst(out, 'white', 'highpass', 1800 + Math.random() * 2500, 0.15 + Math.random() * 0.35, 0.001, 0.015 + Math.random() * 0.03)))
      timers.push(every(1500, 5000, () => burst(out, 'pink', 'bandpass', 900, 0.4, 0.003, 0.12)))
      break
    case 'floresta': {
      const f = filter('bandpass', 500, 0.6)
      const g = gain(0.25)
      const src = noise('pink')
      src.connect(f).connect(g).connect(out)
      nodes.push(src, lfo(g.gain, 0.07, 0.15))
      timers.push(
        every(1800, 6000, () => {
          const base = 2200 + Math.random() * 2200
          const n = 2 + Math.floor(Math.random() * 4)
          for (let i = 0; i < n; i++) tone(out, base, base * (1.2 + Math.random() * 0.5), 0.07 + Math.random() * 0.05, 0.05, i * 0.13)
        }),
      )
      break
    }
    case 'noite': {
      bed('brown', [filter('lowpass', 300)], 0.2)
      const cricket = (freq: number) =>
        every(600, 1300, () => {
          for (let i = 0; i < 3; i++) tone(out, freq, freq * 1.01, 0.03, 0.035, i * 0.055)
        })
      timers.push(cricket(4500), cricket(4180))
      break
    }
    case 'cafe': {
      const f = filter('bandpass', 450, 0.7)
      const g = gain(0.75)
      const src = noise('brown')
      src.connect(f).connect(g).connect(out)
      nodes.push(src, lfo(g.gain, 0.23, 0.25), lfo(f.frequency, 0.17, 150))
      bed('pink', [filter('bandpass', 1400, 1.2)], 0.06)
      timers.push(every(3500, 9000, () => (tone(out, 3100, 3050, 0.35, 0.03), tone(out, 4300, 4250, 0.25, 0.015))))
      break
    }
    case 'branco':
      bed('white', [], 0.35)
      break
    case 'rosa':
      bed('pink', [], 0.6)
      break
    case 'marrom':
      bed('brown', [], 0.6)
      break
  }

  return () => {
    for (const t of timers) t()
    const now = ctx.currentTime
    out.gain.cancelScheduledValues(now)
    out.gain.setValueAtTime(out.gain.value, now)
    out.gain.linearRampToValueAtTime(0, now + 0.6)
    window.setTimeout(() => {
      for (const n of nodes) {
        try {
          n.stop()
        } catch {
          /* já parado */
        }
      }
      out.disconnect()
    }, 700)
  }
}

/** Deixa tocando exatamente os sons da lista. */
export function syncAmbient(ids: readonly AmbientId[]) {
  for (const [id, stop] of playing) {
    if (!ids.includes(id)) {
      stop()
      playing.delete(id)
    }
  }
  for (const id of ids) {
    if (playing.has(id)) continue
    try {
      playing.set(id, build(id))
    } catch {
      /* navegador sem Web Audio: segue sem o som */
    }
  }
}

export function setAmbientVolume(v: number) {
  if (!ctx || !master) return
  master.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, 0.05)
}
