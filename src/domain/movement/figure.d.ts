/**
 * O boneco dos exercícios (27/12), desenhado de lado e virado para a direita, aprovado na prévia.
 * Uma pose guarda só o quadril, a inclinação do tronco, a curva da coluna, a cabeça, as mãos e os pés; joelhos e cotovelos saem da conta.
 */
export type Pt = [number, number]
/** m mão, p tornozelo, f giro do pé, k lado do joelho, e lado do cotovelo, z encurtamento da perna (joelhos vindo para quem olha) */
export type Limb = { m: Pt; p: Pt; f?: number; k?: number; e?: number; z?: number; /** encurta só a coxa (joelho vindo para quem olha) */ q?: number; /** encurta o braço (cotovelo vindo para quem olha) */ w?: number; /** mão sem o peso */ v?: 1 }
/** h quadril, t inclinação do tronco (graus, 0 em pé), c curva da coluna, n cabeça, R/L lado de perto e de longe */
export type Pose = { h: Pt; t: number; c: number; n: number; R: Limb; L?: Limb }
export type Muscle = 'quad' | 'post' | 'pant' | 'gluteo' | 'peito' | 'costas' | 'ombro' | 'biceps' | 'triceps' | 'abdomen' | 'lombar'
export type Prop = 'halter' | 'barra' | 'martelo'

export type TrailKey = 'h' | 'm' | 'p' | 's' | 'c'
/** Como a boneca é vista: de frente, de costas, de cima (top); short encurta o tronco inclinado para quem olha. */
export type Look = { view?: 'frente' | 'costas'; top?: boolean; short?: number; armsBack?: boolean; /** de quatro, vista de trás */ hind?: boolean }
type DrawOptions = Look & { lag?: number[]; g?: number; cable?: Pt; /** descalça */ bare?: boolean; /** 0 olho aberto, 1 fechado */ blink?: number }
/** As cores em degradê do rosto e do cabelo: vão uma vez em cada <svg>. */
export const DEFS: string
export function draw(p: Pose, M: readonly Muscle[], prop?: Prop, o?: DrawOptions): string
export function mix(a: Pose, b: Pose, k: number, look?: Look): Pose
/** O ombro de um lado (−1 perto ou esquerda da tela, 1 longe ou direita) e os eixos do tronco. */
export function jointOf(p: Pose, side: number, look?: Look): { s: Pt; u: Pt; f: Pt }
export function armIk(a: Pt, b: Pt, side: number, w?: number): [Pt, Pt]
/** Onde está o ombro (usado pela setinha e pela sombra). */
export function shoulder(p: Pose): Pt
export function headAt(p: Pose): Pt
/** A setinha pontilhada do movimento, da primeira para a segunda pose. */
export function trail(a: Pose, b: Pose, key: TrailKey, off: Pt): { path: string; head: string }
/** O relógio e o peso do corpo de uma animação (um por desenho na tela). */
export type MoveClock = { t: number }
type Moving = { id: string; group: string; muscles: readonly Muscle[]; frames: [Pose, number, string][]; prop?: Prop; cable?: Pt; seq?: boolean; flow?: boolean; look?: Look }
/** Um quadro: anda `dt` ms e devolve a pose, o desenho e a etapa (i, k de 0 a 1). */
export function animate(m: Moving, clock: MoveClock, dt: number, still?: boolean): { pose: Pose; i: number; k: number; text: string; svg: string }
export const LEN: { t: number; u: number; a: number; q: number; s: number }
