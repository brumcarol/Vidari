/**
 * Minha identidade visual (15/12): as contas que não dependem da tela.
 * - cores: HEX ↔ HSL, temperatura, harmonias (para o Atlas e o editor de paletas), nome aproximado;
 * - hipóteses: o que as respostas sugerem (nunca diagnóstico: só aparece como hipótese que ela aceita, edita ou recusa);
 * - retratos da Minha evolução: a cópia congelada e a comparação entre dois momentos.
 */

/* ===================== Cores ===================== */
export type HSL = { h: number; s: number; l: number }

export const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v)
export const normHex = (v: string): string | null => {
  const t = v.trim().replace(/^#?/, '#')
  if (/^#[0-9a-fA-F]{3}$/.test(t)) return ('#' + t.slice(1).split('').map((c) => c + c).join('')).toLowerCase()
  return isHex(t) ? t.toLowerCase() : null
}

/** Uma casa decimal: o bastante para HEX → HSL → HEX voltar à mesma cor. */
const r1 = (x: number) => Math.round(x * 10) / 10

export function hexToHsl(hex: string): HSL {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l: r1(l * 100) }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60
  return { h: r1(h) % 360, s: r1(s * 100), l: r1(l * 100) }
}

export function hslToHex({ h, s, l }: HSL): string {
  const hh = (((h % 360) + 360) % 360) / 360
  const ss = Math.max(0, Math.min(100, s)) / 100
  const ll = Math.max(0, Math.min(100, l)) / 100
  const f = (n: number) => {
    const k = (n + hh * 12) % 12
    const a = ss * Math.min(ll, 1 - ll)
    const c = ll - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

/** Luminância relativa (WCAG) e contraste entre duas cores (1 a 21). */
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!
}
export const contrastRatio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return Math.round(((x! + 0.05) / (y! + 0.05)) * 10) / 10
}
/** Texto legível em cima da cor. */
export const inkOn = (hex: string) => (lum(hex) > 0.4 ? '#2a2238' : '#ffffff')

export type Temperature = 'quente' | 'fria' | 'neutra'
export const TEMPERATURE_LABELS: Record<Temperature, string> = { quente: 'Quente', fria: 'Fria', neutra: 'Neutra' }
/** Temperatura da cor: as muito apagadas são neutras; vermelho → amarelo quentes; verde-azulado → violeta frias. */
export function temperature(hex: string): Temperature {
  const { h, s, l } = hexToHsl(hex)
  if (s < 12 || l < 8 || l > 95) return 'neutra'
  if (h < 75 || h >= 330) return 'quente'
  if (h >= 160 && h < 290) return 'fria'
  // verdes-amarelados e magentas ficam no meio
  return h < 160 ? (h < 110 ? 'quente' : 'fria') : 'quente'
}

export type Harmony = 'complementar' | 'analogas' | 'triade' | 'complementar-dividida' | 'monocromatica' | 'tetrade'
export const HARMONY_LABELS: Record<Harmony, string> = { complementar: 'Complementares', analogas: 'Análogas', triade: 'Tríade', 'complementar-dividida': 'Complementar dividida', monocromatica: 'Monocromática', tetrade: 'Retângulo (4 cores)' }
/** As cores de uma harmonia a partir de uma cor base (a base vem primeiro). */
export function harmony(hex: string, kind: Harmony): string[] {
  const c = hexToHsl(hex)
  const at = (dh: number, ds = 0, dl = 0) => hslToHex({ h: c.h + dh, s: c.s + ds, l: c.l + dl })
  switch (kind) {
    case 'complementar':
      return [hex, at(180)]
    case 'analogas':
      return [at(-30), hex, at(30)]
    case 'triade':
      return [hex, at(120), at(240)]
    case 'complementar-dividida':
      return [hex, at(150), at(210)]
    case 'tetrade':
      return [hex, at(60), at(180), at(240)]
    case 'monocromatica':
      return [at(0, 0, -30), at(0, 0, -15), hex, at(0, -10, 15), at(0, -20, 30)].map((h) => h)
  }
}

/** Escala de uma cor: mais clara ↔ mais escura (luminosidade), ou mais viva ↔ mais apagada (saturação). */
export const lightnessScale = (hex: string, n = 7) => {
  const c = hexToHsl(hex)
  return Array.from({ length: n }, (_, i) => hslToHex({ ...c, l: Math.round(10 + (80 * i) / (n - 1)) }))
}
export const saturationScale = (hex: string, n = 7) => {
  const c = hexToHsl(hex)
  return Array.from({ length: n }, (_, i) => hslToHex({ ...c, s: Math.round((100 * i) / (n - 1)) }))
}

/** Nome aproximado (em português) de uma cor, para quando ela não deu nome. */
const NAMES: [string, string][] = [
  ['#ffffff', 'branco'], ['#f5f0e6', 'off-white'], ['#efe3d0', 'creme'], ['#d9c2a5', 'bege'], ['#b8977a', 'caramelo claro'], ['#8b5a3c', 'caramelo'], ['#5b3a29', 'marrom'], ['#3a2a22', 'café'],
  ['#000000', 'preto'], ['#3b3b3b', 'grafite'], ['#808080', 'cinza'], ['#c8c8c8', 'cinza claro'],
  ['#c0392b', 'vermelho'], ['#7b1e2b', 'vinho'], ['#e8a0a8', 'rosa'], ['#f4c6cc', 'rosa claro'], ['#d6336c', 'pink'], ['#b5838d', 'rosa antigo'], ['#e07a5f', 'terracota'], ['#f28c5b', 'coral'],
  ['#e67e22', 'laranja'], ['#f1c40f', 'amarelo'], ['#f5e6a3', 'amarelo manteiga'], ['#c9a227', 'mostarda'], ['#d4af37', 'dourado'],
  ['#2e8b57', 'verde'], ['#7a8b5c', 'verde oliva'], ['#a8c3a0', 'verde sálvia'], ['#1f4d3a', 'verde-escuro'], ['#64c2a6', 'verde-água'],
  ['#2a9d8f', 'turquesa'], ['#3a7bd5', 'azul'], ['#a8c8ec', 'azul claro'], ['#1f3a5f', 'azul-marinho'], ['#5b7a99', 'azul acinzentado'],
  ['#6a4c93', 'roxo'], ['#b9a2d8', 'lilás'], ['#4b2c5e', 'berinjela'], ['#c8b6e2', 'lavanda'],
]
export function colorName(hex: string): string {
  const a = hexToHsl(hex)
  let best = NAMES[0]![1]
  let bd = Infinity
  for (const [h, name] of NAMES) {
    const b = hexToHsl(h)
    const dh = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h)) / 180
    const sat = (a.s + b.s) / 200
    const d = dh * dh * sat * 4 + ((a.s - b.s) / 100) ** 2 + ((a.l - b.l) / 100) ** 2 * 2
    if (d < bd) {
      bd = d
      best = name
    }
  }
  return best
}

/** Descrição curta e neutra de uma paleta (o que dá para observar, nunca o que "fica bem"). */
export function describePalette(hexes: string[]): string[] {
  if (!hexes.length) return []
  const out: string[] = []
  const temps = hexes.map(temperature)
  const q = temps.filter((t) => t === 'quente').length
  const f = temps.filter((t) => t === 'fria').length
  const n = temps.filter((t) => t === 'neutra').length
  if (q > f && q >= n) out.push('Puxa para as cores quentes.')
  else if (f > q && f >= n) out.push('Puxa para as cores frias.')
  else if (n > q && n > f) out.push('Os neutros têm bastante espaço.')
  else out.push('Mistura cores quentes e frias.')
  const hsl = hexes.map(hexToHsl)
  const sat = hsl.reduce((s, c) => s + c.s, 0) / hsl.length
  out.push(sat > 60 ? 'As cores são vivas (saturadas).' : sat < 30 ? 'As cores são suaves e apagadas.' : 'A intensidade é média.')
  if (hexes.length > 1) {
    let max = 1
    for (const a of hexes) for (const b of hexes) max = Math.max(max, contrastRatio(a, b))
    out.push(max >= 7 ? 'Tem contraste alto entre a mais clara e a mais escura.' : max >= 3 ? 'O contraste é médio.' : 'O contraste é baixo: tudo fica próximo.')
  }
  return out
}

/* ===================== Hipóteses ===================== */
/** Reação a uma imagem ou opção. */
export type Reaction = 'gosto' | 'nao_gosto' | 'talvez' | 'nao_sei' | 'nenhuma' | 'pulei'
export const REACTION_LABELS: Record<Reaction, string> = { gosto: 'Gosto', nao_gosto: 'Não gosto', talvez: 'Talvez', nao_sei: 'Não sei', nenhuma: 'Nenhuma dessas', pulei: 'Pulei' }
const WEIGHT: Partial<Record<Reaction, number>> = { gosto: 2, talvez: 1, nao_gosto: -2 }

/** O que cada resposta deixou: uma lista de [traço, peso]. Quem monta é a pergunta (opções escolhidas, reação, escala). */
export type Evidence = { key: string; weight: number; from: string }

/** Evidências de uma reação (gosto/talvez/não gosto) a algo com estes traços. */
export const reactionEvidence = (reaction: Reaction, traits: string[], from: string): Evidence[] => {
  const w = WEIGHT[reaction]
  return w ? traits.map((key) => ({ key, weight: w, from })) : []
}

export type Hypothesis = { key: string; score: number; sources: number }

/**
 * As hipóteses: traços com peso somado ≥ 3 que apareceram em pelo menos 2 respostas diferentes,
 * menos os que ela já respondeu (aceitou, editou ou recusou). Os mais fortes primeiro.
 */
export function hypotheses(evidence: Evidence[], answered: Set<string>, min = 3): Hypothesis[] {
  const by = new Map<string, { score: number; from: Set<string> }>()
  for (const e of evidence) {
    const cur = by.get(e.key) ?? { score: 0, from: new Set<string>() }
    cur.score += e.weight
    if (e.weight > 0) cur.from.add(e.from)
    by.set(e.key, cur)
  }
  return [...by.entries()]
    .filter(([k, v]) => v.score >= min && v.from.size >= 2 && !answered.has(k))
    .map(([key, v]) => ({ key, score: v.score, sources: v.from.size }))
    .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key))
}

/** O que mais apareceu (positivo) e o que ela costuma recusar, para o resumo do perfil. */
export function leanings(evidence: Evidence[]) {
  const by = new Map<string, number>()
  for (const e of evidence) by.set(e.key, (by.get(e.key) ?? 0) + e.weight)
  const all = [...by.entries()].sort((a, b) => b[1] - a[1])
  return { likes: all.filter(([, v]) => v >= 2).map(([k]) => k), dislikes: all.filter(([, v]) => v <= -2).map(([k]) => k).reverse() }
}

/* ===================== Minha evolução ===================== */
export type SnapshotData = {
  profile: { topic: string; text: string }[]
  atual: { topic: string; text: string }[]
  desejado: { topic: string; text: string }[]
  palettes: { name: string; colors: string[] }[]
  styles: { name: string; mark: string }[]
  terms: { name: string; mark: string }[]
  refs: { id: string; title: string; image?: string | null }[]
  panels: { id: string; name: string }[]
  likes: string[]
}

const keyOf = (x: { topic?: string; text?: string; name?: string; mark?: string }) => `${x.topic ?? ''}|${x.text ?? x.name ?? ''}`.toLowerCase()

/** O que entrou e o que saiu de um momento para outro (perfil, estilo, estilos marcados e cores das paletas). */
export function compareSnapshots(before: Partial<SnapshotData>, after: Partial<SnapshotData>) {
  const diff = <T extends { topic?: string; text?: string; name?: string; mark?: string }>(a: T[] = [], b: T[] = []) => {
    const ka = new Set(a.map(keyOf))
    const kb = new Set(b.map(keyOf))
    return { added: b.filter((x) => !ka.has(keyOf(x))), removed: a.filter((x) => !kb.has(keyOf(x))), kept: b.filter((x) => ka.has(keyOf(x))) }
  }
  const colors = (s: Partial<SnapshotData>) => [...new Set((s.palettes ?? []).flatMap((p) => p.colors.map((c) => c.toLowerCase())))]
  const ca = colors(before)
  const cb = colors(after)
  return {
    profile: diff(before.profile, after.profile),
    atual: diff(before.atual, after.atual),
    desejado: diff(before.desejado, after.desejado),
    styles: diff((before.styles ?? []).filter((s) => s.mark === 'gostei'), (after.styles ?? []).filter((s) => s.mark === 'gostei')),
    colors: { added: cb.filter((c) => !ca.includes(c)), removed: ca.filter((c) => !cb.includes(c)), kept: cb.filter((c) => ca.includes(c)) },
  }
}

/** Busca sem acento e sem maiúsculas em qualquer texto. */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const matches = (q: string, ...texts: (string | null | undefined)[]) => {
  const t = fold(q.trim())
  if (!t) return true
  return texts.some((x) => x && fold(x).includes(t))
}
