/**
 * Sobre mim (Identidade Visual): as contas da Coloração e do Meu corpo.
 * Tudo aqui é hipótese para ela conferir; o app ensina, ela escolhe.
 */

// ---------- Coloração ----------

/** Eixos: t = temperatura (+ quente, − fria), c = intensidade (+ viva, − suave), d = profundidade (+ escura, − clara). */
export type Axes = { t: number; c: number; d: number }
type Vec = Partial<Axes>
export type ColorItem = { id: string; kind: 'pergunta' | 'tecido'; q: string; hint?: string; a: { label: string; hex?: string; v: Vec }; b: { label: string; hex?: string; v: Vec } }

/** As 5 perguntas rápidas e os 6 testes de tecido (o tecido conta o dobro: é o que ela vê na foto). */
export const COLOR_ITEMS: ColorItem[] = [
  { id: 'sol', kind: 'pergunta', q: 'No sol, a sua pele…', a: { label: 'bronzeia fácil', v: { t: 1 } }, b: { label: 'fica vermelha', v: { t: -1 } } },
  { id: 'veias', kind: 'pergunta', q: 'As veias do pulso parecem…', hint: 'Olhe com luz do dia.', a: { label: 'esverdeadas', v: { t: 1 } }, b: { label: 'azuladas ou roxas', v: { t: -1 } } },
  { id: 'branco', kind: 'pergunta', q: 'Perto do rosto, o que te favorece mais?', a: { label: 'off-white (cru)', v: { t: 1, c: -0.5 } }, b: { label: 'branco puro', v: { t: -1, c: 0.5 } } },
  { id: 'contraste', kind: 'pergunta', q: 'Cabelo, olhos e pele, juntos, têm…', hint: 'Tire uma foto em preto e branco: as partes ficam bem diferentes ou parecidas?', a: { label: 'pouco contraste', v: { c: -1 } }, b: { label: 'muito contraste', v: { c: 1 } } },
  { id: 'olhos', kind: 'pergunta', q: 'Seus olhos e seu cabelo natural são…', a: { label: 'mais claros', v: { d: -1 } }, b: { label: 'mais escuros', v: { d: 1 } } },
  { id: 'metal', kind: 'tecido', q: 'Dourado ou prateado perto do rosto?', a: { label: 'Dourado', hex: '#c9a227', v: { t: 2 } }, b: { label: 'Prateado', hex: '#c0c4cc', v: { t: -2 } } },
  { id: 'temperatura', kind: 'tecido', q: 'Cor quente ou cor fria?', a: { label: 'Quente (pêssego)', hex: '#e8956b', v: { t: 2 } }, b: { label: 'Fria (rosa frio)', hex: '#d1679a', v: { t: -2 } } },
  { id: 'intensidade', kind: 'tecido', q: 'Cor suave ou cor viva?', a: { label: 'Suave (acinzentada)', hex: '#9c8a9e', v: { c: -2 } }, b: { label: 'Viva (pura)', hex: '#c2185b', v: { c: 2 } } },
  { id: 'profundidade', kind: 'tecido', q: 'Cor clara ou cor escura?', a: { label: 'Clara', hex: '#e9d7e6', v: { d: -2 } }, b: { label: 'Escura', hex: '#3e2348', v: { d: 2 } } },
  { id: 'brancos', kind: 'tecido', q: 'Branco puro ou off-white?', a: { label: 'Off-white', hex: '#f1e6d2', v: { t: 1, c: -1 } }, b: { label: 'Branco puro', hex: '#ffffff', v: { t: -1, c: 1 } } },
  { id: 'escuros', kind: 'tecido', q: 'Preto ou marrom?', a: { label: 'Marrom', hex: '#5a3a28', v: { t: 1, c: -1 } }, b: { label: 'Preto', hex: '#111111', v: { t: -1, c: 1 } } },
]

export type ColorPick = 'a' | 'b' | 'igual'

/** Soma as escolhas e divide pelo máximo possível de cada eixo: fica entre −1 e 1. */
export function colorAxes(picks: Record<string, ColorPick | undefined>): Axes {
  const sum: Axes = { t: 0, c: 0, d: 0 }
  const max: Axes = { t: 0, c: 0, d: 0 }
  for (const it of COLOR_ITEMS) {
    for (const k of ['t', 'c', 'd'] as const) max[k] += Math.max(Math.abs(it.a.v[k] ?? 0), Math.abs(it.b.v[k] ?? 0))
    const p = picks[it.id]
    if (p === 'a' || p === 'b') for (const k of ['t', 'c', 'd'] as const) sum[k] += it[p].v[k] ?? 0
  }
  const r = (x: number) => Math.round(x * 100) / 100
  return { t: r(max.t ? sum.t / max.t : 0), c: r(max.c ? sum.c / max.c : 0), d: r(max.d ? sum.d / max.d : 0) }
}

export const SEASON_KEYS = ['primavera-clara', 'primavera-quente', 'primavera-viva', 'verao-claro', 'verao-frio', 'verao-suave', 'outono-suave', 'outono-quente', 'outono-escuro', 'inverno-escuro', 'inverno-frio', 'inverno-vivo'] as const
export type SeasonKey = (typeof SEASON_KEYS)[number]

/**
 * A estação provável (das 12): o eixo mais forte decide a família (quente/fria, clara/escura ou suave/viva)
 * e os outros dois decidem a estação. Sem respostas (ou tudo perto do meio): ainda não dá para dizer.
 */
export function seasonOf(a: Axes): SeasonKey | null {
  const at = Math.abs(a.t)
  const ac = Math.abs(a.c)
  const ad = Math.abs(a.d)
  const top = Math.max(at, ac, ad)
  if (top < 0.15) return null
  const warm = a.t >= 0
  if (at === top) {
    if (a.t > 0) return a.d > 0 || a.c < 0 ? 'outono-quente' : 'primavera-quente'
    return a.d > 0 || a.c > 0 ? 'inverno-frio' : 'verao-frio'
  }
  if (ad === top) {
    if (a.d < 0) return warm ? 'primavera-clara' : 'verao-claro'
    return warm ? 'outono-escuro' : 'inverno-escuro'
  }
  if (a.c > 0) return warm ? 'primavera-viva' : 'inverno-vivo'
  return warm ? 'outono-suave' : 'verao-suave'
}

// ---------- distância entre cores (para comparar com as paletas dela) ----------

function toLab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const lin = (x: number) => {
    const v = x / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const r = lin((n >> 16) & 255)
  const g = lin((n >> 8) & 255)
  const b = lin(n & 255)
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}
/** Diferença de cor (ΔE 76): até ~10 parece “a mesma família”. */
export function colorDistance(a: string, b: string) {
  const [l1, a1, b1] = toLab(a)
  const [l2, a2, b2] = toLab(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}
const nearest = (hex: string, list: string[]) => list.reduce((m, c) => Math.min(m, colorDistance(hex, c)), Infinity)

/**
 * Compara as cores que ela já usa com a paleta da estação:
 * continuar (já tem e conversa), começar (da estação e ainda não tem) e com cuidado (tem, mas está longe da estação).
 */
export function compareWithSeason(mine: string[], season: { best: string[]; neutrals: string[] }, near = 16) {
  const pal = [...season.best, ...season.neutrals]
  const own = [...new Set(mine.map((h) => h.toLowerCase()))]
  const keep = own.filter((h) => nearest(h, pal) <= near)
  const careful = own.filter((h) => nearest(h, pal) > near * 1.6)
  const start = season.best.filter((c) => nearest(c, own) > near)
  return { keep, start, careful }
}

// ---------- Meu corpo ----------

export const BODY_SHAPES = ['ampulheta', 'triangulo', 'triangulo-invertido', 'retangulo', 'oval'] as const
export type BodyShape = (typeof BODY_SHAPES)[number]
export const BODY_SHAPE_LABELS: Record<BodyShape, string> = { ampulheta: 'Ampulheta', triangulo: 'Triângulo', 'triangulo-invertido': 'Triângulo invertido', retangulo: 'Retângulo', oval: 'Oval' }

export type Measures = { ombros?: number; busto?: number; cintura?: number; quadril?: number; altura?: number; entrepernas?: number }
const ok = (n: number | undefined): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

/** O formato que as medidas lembram (precisa de cintura, quadril e ombros ou busto). */
export function shapeFromMeasures(m: Measures): BodyShape | null {
  const top = ok(m.ombros) ? m.ombros : m.busto
  if (!ok(top) || !ok(m.cintura) || !ok(m.quadril)) return null
  const bust = ok(m.busto) ? m.busto : top
  if (m.cintura >= 0.9 * bust && m.cintura >= 0.9 * m.quadril) return 'oval'
  if (Math.abs(top - m.quadril) / Math.max(top, m.quadril) <= 0.05 && m.cintura <= 0.75 * Math.min(top, m.quadril)) return 'ampulheta'
  if (m.quadril > top * 1.05) return 'triangulo'
  if (top > m.quadril * 1.05) return 'triangulo-invertido'
  return 'retangulo'
}

/** Respostas olhando no espelho (para quem não quer medir). */
export type Mirror = { largura?: 'ombros' | 'iguais' | 'quadril'; cintura?: 'marcada' | 'pouco' | 'nada'; meio?: 'sim' | 'nao'; comprimento?: 'pernas' | 'iguais' | 'tronco' }
export function shapeFromMirror(m: Mirror): BodyShape | null {
  if (!m.largura || !m.cintura) return null
  if (m.meio === 'sim' && m.cintura === 'nada') return 'oval'
  if (m.largura === 'quadril') return 'triangulo'
  if (m.largura === 'ombros') return 'triangulo-invertido'
  return m.cintura === 'marcada' ? 'ampulheta' : 'retangulo'
}

/** Barras de proporção, de 0 a 1 (null quando falta medida). */
export function proportions(m: Measures) {
  const clamp = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 100) / 100
  const top = ok(m.ombros) ? m.ombros : m.busto
  return {
    /** 0 = quadril bem mais largo, 0.5 = parecidos, 1 = ombros bem mais largos */
    larguras: ok(top) && ok(m.quadril) ? clamp((top / m.quadril - 0.85) / 0.3) : null,
    /** 0 = pouco marcada, 1 = bem marcada */
    cintura: ok(top) && ok(m.cintura) && ok(m.quadril) ? clamp((1 - m.cintura / Math.min(top, m.quadril)) / 0.35) : null,
    /** 0 = tronco mais longo, 0.5 = equilibrado, 1 = pernas mais longas */
    comprimento: ok(m.altura) && ok(m.entrepernas) ? clamp((m.entrepernas / m.altura - 0.42) / 0.07) : null,
  }
}

export function lengthOf(m: Measures): 'pernas' | 'tronco' | 'iguais' | null {
  if (!ok(m.altura) || !ok(m.entrepernas)) return null
  const r = m.entrepernas / m.altura
  return r > 0.47 ? 'pernas' : r < 0.44 ? 'tronco' : 'iguais'
}

// ---------- Meu rosto ----------

export const FACE_SHAPES = ['oval', 'redondo', 'quadrado', 'coracao', 'longo', 'diamante'] as const
export type FaceShape = (typeof FACE_SHAPES)[number]
export const FACE_SHAPE_LABELS: Record<FaceShape, string> = { oval: 'Oval', redondo: 'Redondo', quadrado: 'Quadrado', coracao: 'Coração', longo: 'Longo', diamante: 'Diamante' }

/** Respostas olhando no espelho (ou na foto com o cabelo preso). */
export type FaceAnswers = { comprimento?: 'longo' | 'um-pouco' | 'parecido'; maxilar?: 'angular' | 'suave' | 'fino'; largo?: 'testa' | 'macas' | 'maxilar' | 'igual' }

/**
 * O formato que as respostas lembram (precisa do comprimento e do maxilar).
 * Queixo fino: coração (testa mais larga) ou diamante (maçãs mais largas). Bem mais comprido que largo: longo.
 * Maxilar marcado: quadrado. Maxilar suave: redondo (largura parecida) ou oval (um pouco mais comprido).
 */
export function faceShapeFrom(a: FaceAnswers): FaceShape | null {
  if (!a.comprimento || !a.maxilar) return null
  if (a.maxilar === 'fino') return a.largo === 'macas' ? 'diamante' : 'coracao'
  if (a.comprimento === 'longo') return 'longo'
  if (a.maxilar === 'angular') return 'quadrado'
  return a.comprimento === 'parecido' ? 'redondo' : 'oval'
}

// ---------- Escala e linhas ----------

export type Scale = 'delicada' | 'media' | 'marcante'
export type Lines = 'retas' | 'curvas' | 'mistas'
export const SCALE_LABELS: Record<Scale, string> = { delicada: 'Delicada', media: 'Média', marcante: 'Marcante' }
export const LINES_LABELS: Record<Lines, string> = { retas: 'Retas', curvas: 'Curvas', mistas: 'Mistas' }
export type ScaleAnswers = { altura?: 'baixa' | 'media' | 'alta'; pulso?: 'fino' | 'medio' | 'largo'; tracos?: 'delicados' | 'medios' | 'marcantes'; rosto?: 'retas' | 'curvas' | 'mistas'; ombros?: 'retos' | 'arredondados' }

/** Altura em cm vira baixa (até 1,58), média ou alta (a partir de 1,70). */
export const heightBand = (cm: number | undefined): ScaleAnswers['altura'] => (typeof cm === 'number' && cm > 0 ? (cm <= 158 ? 'baixa' : cm >= 170 ? 'alta' : 'media') : undefined)

/** A escala soma altura, pulso (a estrutura dos ossos) e traços do rosto: −1, 0 ou +1 cada. Precisa do pulso e dos traços. */
export function scaleFrom(a: ScaleAnswers): Scale | null {
  if (!a.pulso || !a.tracos) return null
  const n = { baixa: -1, media: 0, alta: 1 }[a.altura ?? 'media'] + { fino: -1, medio: 0, largo: 1 }[a.pulso] + { delicados: -1, medios: 0, marcantes: 1 }[a.tracos]
  return n <= -2 ? 'delicada' : n >= 2 ? 'marcante' : 'media'
}

/** As linhas: o rosto decide; os ombros confirmam (iguais = retas ou curvas; diferentes = mistas). */
export function linesFrom(a: ScaleAnswers): Lines | null {
  if (!a.rosto) return null
  if (a.rosto === 'mistas' || !a.ombros) return a.rosto
  const body = a.ombros === 'retos' ? 'retas' : 'curvas'
  return body === a.rosto ? a.rosto : 'mistas'
}

// ---------- Provador ----------

export type FitAnswer = 'sim' | 'mais-ou-menos' | 'nao'
export type FitDecision = 'usar' | 'pensar' | 'deixar'
export const FIT_DECISION_LABELS: Record<FitDecision, string> = { usar: 'Comprar / usar', pensar: 'Pensar mais', deixar: 'Deixar' }

/** Quantas respostas foram “sim” (mais ou menos vale meio), de quantas respondidas. */
export function fitScore(answers: Record<string, FitAnswer | undefined>) {
  const list = Object.values(answers).filter((x): x is FitAnswer => !!x)
  const yes = list.reduce((s, x) => s + (x === 'sim' ? 1 : x === 'mais-ou-menos' ? 0.5 : 0), 0)
  return { yes, of: list.length, no: list.filter((x) => x === 'nao').length }
}
