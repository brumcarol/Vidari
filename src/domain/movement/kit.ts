import type { Frame, MoveAim, MoveGroup, Movement } from './library'
import { jointOf, LEN, type Limb, type Look, type Muscle, type Pose, type Pt } from './figure'
import { ajoelhada, alto, bench, cao, cobra, costasChao, dobra, mesa, mont, P, prancha, s } from './pose'

/**
 * As posturas com que Yoga, Pilates, Postura e Alongamento são escritos (31/12). Cada uma tem um nome curto;
 * o exercício diz de qual sai e a qual chega. `fit` traz mão e pé para dentro do alcance do corpo.
 */
type Kit = { p: Pose; look?: Look; eq?: string; mat?: boolean }

const pull = (at: Pt, to: Pt, max: number): Pt => {
  const x = to[0] - at[0], y = to[1] - at[1], d = Math.hypot(x, y)
  return d <= max ? to : [Math.round((at[0] + (x * max) / d) * 10) / 10, Math.round((at[1] + (y * max) / d) * 10) / 10]
}
function fit(p: Pose, look?: Look): Pose {
  const one = (l: Limb, side: number): Limb => {
    const j = jointOf(p, side, look), w = look?.view ? 8.6 * side : 0
    return { ...l, m: pull(j.s, l.m, (LEN.u + LEN.a) * (l.w ?? 1) - 0.5), p: pull([p.h[0] - j.u[1] * w, p.h[1] + j.u[0] * w], l.p, (LEN.q * (l.q ?? 1) + LEN.s) * (l.z ?? 1) - 0.5) }
  }
  return { ...p, R: one(p.R, -1), ...(p.L || look?.view ? { L: one(p.L ?? p.R, 1) } : {}) }
}
const TAPETE = '<rect class="eqb-mat" x="96" y="-14" width="108" height="222" rx="12"/>'
const wall = (x: number) => `<rect class="eq" x="${x}" y="-14" width="9" height="216" rx="3"/>`
const FR: Look = { view: 'frente' }, TOP: Look = { view: 'frente', top: true }, TOPB: Look = { view: 'costas', top: true }

/** De perfil, no tapete / de frente / de cima / na cadeira / na parede. */
const k = (p: Pose): Kit => ({ p: fit(p), mat: true })
const fr = (p: Pose): Kit => ({ p: fit(p, FR), look: FR, mat: true })
const top = (p: Pose, look = TOP): Kit => ({ p: fit(p, look), look, eq: TAPETE })
const cad = (p: Pose): Kit => ({ p: fit(p), eq: bench(98, 149, 62) })
const cadf = (p: Pose): Kit => ({ p: fit(p, FR), look: FR, eq: bench(112, 149, 76) })
const par = (x: number, p: Pose): Kit => ({ p: fit(p), eq: wall(x) })
const f = (m: Pt, p: Pt, o: Partial<Limb> = {}) => s(m, p, { e: 1, ...o })
const J = { f: 170 }
const UP = { f: -68 }

/* pernas que se repetem, de frente */
const pe = (r: Pt, l: Pt, t = 0, c = 0, n = 0) => P([150, 109], t, c, n, f(r, [140, 194]), f(l, [160, 194]))
const larga = (r: Pt, l: Pt, t = 0, y = 124, c = 0) => P([150, y], t, c, 0, f(r, [98, 192], { f: 25 }), f(l, [202, 192], { f: 25 }))
const senta = (r: Pt, l: Pt, t = 0, c = 0, n = 0) => P([150, 178], t, c, n, f(r, [138, 194]), f(l, [162, 194]))
const borb = (r: Pt, l: Pt, t = 0) => P([150, 178], t, 0, 0, f(r, [144, 194]), f(l, [156, 194]))
const aberta = (r: Pt, l: Pt, t = 0) => P([150, 184], t, t / 8, 0, f(r, [56, 193]), f(l, [244, 193]))
const cadFr = (r: Pt, l: Pt, n = 0, t = 0) => P([150, 144], t, 0, n, f(r, [136, 194], { z: 0.62 }), f(l, [164, 194], { z: 0.62 }))
/* na cadeira, de perfil */
const cadS = (t: number, c: number, n: number, m: Pt, q: Pt = [172, 194], L?: Limb) => P([128, 142], t, c, n, s(m, q), L)
/* sentada com as pernas esticadas, deitada de costas, de barriga para baixo, de quatro */
const reta = (t: number, c: number, n: number, m: Pt, L?: Limb) => P([112, 186], t, c, n, s(m, [197, 191], UP), L)
const costas = (m: Pt, p: Pt, o: Partial<Limb> = {}, L?: Limb, t = -90, n = 0) => P([156, 187], t, 0, n, s(m, p, o), L)
const bruco = (t: number, c: number, n: number, m: Pt, p: Pt = [62, 193], L?: Limb) => P([146, 187], t, c, n, s(m, p, J), L)
const quatro = (t: number, c: number, n: number, R: Limb, L?: Limb) => P([118, 152], t, c, n, R, L)
/* deitada de lado, de frente para quem olha */
const lado = (m: Pt, r: Pt, l: Pt, t = -88, o: Partial<Limb> = {}) => P([152, 184], t, 0, 0, f([64, 194], r, o), f(m, l, { ...o }))
const bola = (x: number, y: number, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e5a3bd" stroke="#c97b9b" stroke-width="1.5"/>`
const almofada = (x: number, y: number, w: number, h = 19) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#e5a3bd" stroke="#c97b9b" stroke-width="1.5"/>`
const PANO = '<path d="M172 199Q186 194 198 199T224 199" fill="none" stroke="#e5a3bd" stroke-width="5" stroke-linecap="round"/>'
const mesmo = (a: Kit, eq: string): Kit => ({ ...a, eq })

export const POSES = {
  /* em pé, de perfil */
  pe: k(mont),
  alto: k(alto),
  dobra: k(dobra),
  meiaDobra: k(P([138, 112], 92, -3, -14, s([176, 160], [150, 194]))),
  enrola: k(P([148, 110], 40, 12, 26, s([194, 118], [150, 194]))),
  costasMaos: k(P([150, 109], -5, -6, -8, s([112, 96], [150, 194]))),
  dobraMaos: k(P([143, 111], 128, 5, 6, s([190, 100], [150, 194]))),
  arqueio: k(P([152, 110], -17, -9, -14, s([112, 8], [150, 194]))),
  ponta: k(P([150, 100], 0, -2, 0, s([152, 100], [150, 185], { f: 42 }))),
  pontaAlto: k(P([150, 100], 0, -3, -4, s([157, -8], [150, 185], { f: 42 }))),
  calcanhar: k(P([148, 110], 3, -1, 0, s([190, 90], [150, 193], { f: -24 }))),
  cadeira: k(P([120, 146], 32, -3, -12, s([186, 58], [148, 194]))),
  pliePonta: k(P([138, 134], 2, -2, 0, s([190, 92], [150, 185], { f: 42 }))),
  joelhoAlto: k(P([150, 109], -2, -2, 0, s([186, 92], [150, 194]), s([186, 92], [184, 148], { f: 15 }))),
  pernaFrente: k(P([150, 109], -4, -2, 0, s([200, 74], [150, 194]), s([112, 108], [230, 88], { f: -50 }))),
  pernaBaixa: k(P([150, 109], 0, -2, 0, s([176, 106], [150, 194]), s([176, 106], [206, 168], { f: 10 }))),
  pernaTras: k(P([150, 109], 8, -3, -4, s([196, 86], [150, 194]), s([196, 86], [92, 168], { f: 60 }))),
  guerreiro3: k(P([146, 112], 84, -3, -16, s([260, 96], [150, 194]), s([260, 96], [60, 106], { f: 80 }))),
  dancarina: k(P([148, 111], 40, -10, -24, s([240, 52], [152, 194]), s([128, 74], [94, 94], { f: 150 }))),
  splitPe: k(P([146, 114], 135, 2, 6, s([184, 196], [150, 194]), s([184, 196], [104, 40], { f: 120 }))),
  panturrilhaPe: k(P([138, 118], 14, -2, 0, s([200, 92], [176, 194]), s([200, 92], [92, 188], { f: 6 }))),
  /* afundos e guerreiros, de perfil */
  passo: k(P([134, 122], 0, -2, 0, s([136, 118], [182, 194]), s([136, 118], [82, 188], { f: 12 }))),
  guerreiro1: k(P([140, 147], -1, -4, -4, s([146, 37], [182, 194]), s([146, 37], [72, 188], { f: 12 }))),
  guerreiro2: k(P([138, 147], 0, -2, 0, s([192, 87], [182, 194]), s([84, 89], [72, 188], { f: 12 }))),
  invertido: k(P([138, 147], -20, -5, -12, s([108, 42], [182, 194]), s([92, 142], [72, 188], { f: 12 }))),
  humilde: k(P([138, 148], 92, 4, 14, s([176, 108], [182, 194]), s([176, 108], [72, 188], { f: 12 }))),
  crescente: k(P([140, 146], -5, -5, -6, s([146, 36], [186, 194]), s([146, 36], [74, 180], { f: 62 }))),
  piramide: k(P([146, 118], 128, 3, 6, s([188, 196], [184, 194]), s([188, 196], [106, 190], { f: 8 }))),
  trianguloTorcido: k(P([146, 118], 100, 0, 0, s([200, 176], [184, 194]), s([202, 74], [106, 190], { f: 8 }))),
  corredora: k(P([134, 158], 58, -3, -26, s([186, 181], [190, 194]), s([186, 181], [66, 186], { f: 70 }))),
  baixo: k(P([150, 160], 2, -3, 0, s([188, 142], [190, 194]), s([188, 142], [74, 192], J))),
  baixoAlto: k(P([152, 162], -6, -8, -8, s([144, 52], [190, 194]), s([144, 52], [74, 192], J))),
  baixoTorcido: k(P([146, 160], 40, 0, -6, s([188, 150], [190, 194]), s([160, 78], [74, 192], J))),
  pegaPe: k(P([150, 158], 14, -5, -6, s([192, 142], [190, 194]), s([116, 116], [100, 128], { f: 170 }))),
  lagarto: k(P([132, 160], 74, -3, -20, s([204, 195], [196, 194]), s([196, 195], [56, 188], { f: 70 }))),
  lagartoBaixo: k(P([132, 166], 88, 0, -10, s([222, 196], [190, 194]), s([222, 196], [56, 190], { f: 70 }))),
  meioSplit: k(P([110, 152], 60, 4, 6, s([176, 176], [188, 192], { f: -40 }), s([176, 176], [70, 193], J))),
  split: k(P([140, 180], 4, -4, -4, s([170, 176], [224, 190], { f: -40 }), s([112, 176], [56, 192], J))),
  pombo: k(P([134, 184], 8, -5, -6, s([170, 186], [176, 195], { q: 0.5, f: 60 }), s([170, 186], [48, 194], J))),
  pomboDobrado: k(P([134, 184], 88, 5, 10, s([238, 196], [176, 195], { q: 0.5, f: 60 }), s([238, 196], [48, 194], J))),
  /* de frente, em pé */
  fpe: fr(pe([124, 110], [176, 110])),
  fcruz: fr(pe([78, 62], [222, 62])),
  falto: fr(pe([138, 4], [162, 4])),
  fcintura: fr(pe([126, 96], [174, 96])),
  fprece: fr(pe([147, 78], [153, 78])),
  flateral: fr(pe([86, 20], [96, 10], -24, -6, -6)),
  flateralMao: fr(P([150, 109], -22, -5, -6, f([112, 126], [140, 194]), f([92, 14], [160, 194]))),
  fcruzaPe: fr(P([150, 109], -20, -5, -6, f([112, 126], [164, 194]), f([92, 14], [138, 191]))),
  fcacto: fr(pe([107, 28], [193, 28])),
  fcactoBaixo: fr(pe([107, 84], [193, 84])),
  fw: fr(pe([100, 44], [200, 44])),
  fabraco: fr(pe([176, 62], [124, 62])),
  fcruzado: fr(pe([186, 66], [150, 60])),
  fombros: fr(P([150, 107], 0, 0, 0, f([122, 100], [140, 194]), f([178, 100], [160, 194]))),
  fcotovelos: fr(pe([100, 88], [200, 88])),
  fcotovelosDentro: fr(pe([142, 86], [158, 86])),
  fpescLado: fr(pe([124, 110], [176, 110], 0, 0, -24)),
  farvore: fr(P([150, 109], 0, 0, 0, f([147, 78], [146, 194]), f([153, 78], [156, 152], { f: 30 }))),
  farvoreAlto: fr(P([150, 109], 0, 0, 0, f([140, 4], [146, 194]), f([160, 4], [156, 146], { f: 30 }))),
  faguia: fr(P([148, 122], 0, 2, 0, f([154, 52], [146, 194]), f([146, 48], [136, 164], { f: 20 }))),
  fmaoPe: fr(P([150, 109], 0, 0, 0, f([126, 96], [146, 194]), f([206, 74], [226, 78], { f: 40 }))),
  fabduz: fr(P([150, 109], -3, 0, 0, f([126, 96], [146, 194]), f([174, 96], [200, 176], { f: 6 }))),
  fcruzaPerna: fr(P([150, 109], 2, 0, 0, f([126, 96], [146, 194]), f([174, 96], [124, 178], { f: 6 }))),
  fmeialua: fr(P([150, 112], -84, 0, 4, f([96, 168], [146, 194]), f([98, 54], [230, 104], { f: 10 }))),
  ftandem: fr(P([150, 109], 0, 0, 0, f([92, 84], [149, 194]), f([208, 84], [152, 188]))),
  fumPe: fr(P([150, 109], 0, 0, 0, f([92, 74], [147, 194]), f([208, 74], [164, 164], { z: 0.76 }))),
  festrela: fr(larga([78, 72], [222, 72])),
  ftriangulo: fr(larga([90, 164], [94, 54], -74)),
  ftrianguloMeio: fr(larga([70, 96], [204, 100], -34)),
  fdeusa: fr(P([150, 150], 0, 0, 0, f([107, 69], [92, 192], { f: 35 }), f([193, 69], [208, 192], { f: 35 }))),
  fdeusaPrece: fr(P([150, 150], 0, 0, 0, f([147, 118], [92, 192], { f: 35 }), f([153, 118], [208, 192], { f: 35 }))),
  fangulo: fr(P([136, 152], -58, -2, 0, f([84, 158], [88, 192], { f: 35 }), f([52, 78], [214, 190], { f: 10 }))),
  fafundoLado: fr(P([116, 160], 0, 2, 0, f([112, 128], [100, 193], { f: 30 }), f([120, 128], [208, 192], { f: -10 }))),
  fadutor: fr(P([128, 146], 0, 0, 0, f([106, 132], [104, 193], { f: 20 }), f([152, 132], [210, 192], { f: 5 }))),
  fcocoras: fr(P([150, 164], 0, 2, 0, f([146, 128], [120, 193], { f: 35 }), f([154, 128], [180, 193], { f: 35 }))),
  fcocorasAlto: fr(P([150, 162], 0, 0, 0, f([140, 58], [120, 193], { f: 35 }), f([160, 58], [180, 193], { f: 35 }))),
  fjoelhosLado: fr(P([150, 150], 28, 4, 4, f([198, 60], [138, 192], { z: 0.5 }), f([206, 158], [224, 190], { f: 10 }))),
  fjoelhos: fr(P([150, 150], 0, 0, 0, f([126, 140], [138, 192], { z: 0.5 }), f([176, 140], [224, 190], { f: 10 }))),
  /* de frente, sentada no chão */
  fsenta: fr(senta([118, 176], [182, 176])),
  fsentaAlto: fr(senta([138, 78], [162, 78])),
  fsentaPrece: fr(senta([147, 152], [153, 152])),
  fsentaLado: fr(senta([98, 192], [96, 92], -26, -5, -6)),
  fsentaAguia: fr(senta([154, 124], [146, 120])),
  fsentaCirculo: fr(senta([118, 176], [182, 176], 14, 4, 4)),
  fvaca: fr(senta([140, 98], [158, 142])),
  fborboleta: fr(borb([143, 180], [157, 180])),
  fborboletaAlto: fr(borb([138, 78], [162, 78])),
  fborboletaLado: fr(borb([100, 190], [98, 92], -24)),
  faberta: fr(aberta([128, 180], [172, 180])),
  fabertaLado: fr(aberta([84, 176], [82, 118], -46)),
  fabertaCruz: fr(aberta([78, 134], [222, 134])),
  fnoventa: k(P([132, 186], 2, -3, 0, s([160, 182], [172, 195], { q: 0.5, f: 60 }), s([104, 184], [94, 194], { q: 0.6, f: 170 }))),
  fnoventaDobra: k(P([132, 186], 58, 2, 0, s([214, 194], [172, 195], { q: 0.5, f: 60 }), s([214, 194], [94, 194], { q: 0.6, f: 170 }))),
  /* de lado no chão, de frente para quem olha */
  flado: fr(lado([150, 160], [236, 191], [238, 184])),
  fladoSobe: fr(lado([150, 160], [236, 191], [222, 134])),
  fladoMeio: fr(lado([150, 160], [236, 191], [234, 168])),
  fladoDuas: fr(lado([150, 160], [230, 166], [234, 158])),
  fladoConcha: fr(lado([150, 160], [200, 192], [202, 184], -88, { z: 0.6 })),
  fladoConchaAbre: fr(P([152, 184], -88, 0, 0, f([64, 194], [200, 192], { z: 0.6 }), f([150, 156], [202, 186], { z: 0.8 }))),
  fladoFrente: fr(P([152, 184], -88, 0, 0, f([64, 194], [236, 191]), f([150, 160], [220, 182], { z: 0.9 }))),
  fpranchaLado: fr(P([150, 160], -66, 0, 0, f([94, 194], [230, 188]), f([98, 82], [232, 180]))),
  fpranchaLadoMao: fr(P([150, 160], -66, 0, 0, f([94, 194], [230, 188]), f([140, 146], [232, 180]))),
  fpranchaLadoBaixa: fr(P([150, 176], -76, 0, 0, f([92, 192], [234, 190]), f([146, 158], [236, 182]))),
  fpranchaLadoJoelho: fr(P([148, 166], -66, 0, 0, f([92, 194], [196, 194], { k: 1 }), f([96, 88], [230, 184]))),
  fsereia: fr(senta([112, 186], [186, 178])),
  fsereiaLado: fr(senta([92, 192], [92, 88], -30, -6, -6)),
  /* de cima */
  tdeita: top(P([150, 112], 0, 0, 0, f([88, 60], [142, 196]), f([212, 60], [158, 196]))),
  tborboleta: top(P([150, 112], 0, 0, 0, f([92, 84], [145, 170]), f([208, 84], [155, 170]))),
  tcacto: top(P([150, 112], 0, 0, 0, f([107, 31], [142, 196]), f([193, 31], [158, 196]))),
  tcactoBaixo: top(P([150, 112], 0, 0, 0, f([107, 87], [142, 196]), f([193, 87], [158, 196]))),
  tbracosAlto: top(P([150, 112], 0, 0, 0, f([140, 4], [142, 196]), f([160, 4], [158, 196]))),
  tbanana: top(P([146, 114], 14, 6, 6, f([176, 8], [170, 192]), f([190, 10], [182, 188]))),
  tcruza: top(P([150, 112], 0, 0, 0, f([88, 60], [146, 196]), f([212, 60], [98, 158], { k: -1 }))),
  tsapo: top(P([150, 116], 0, 0, 0, f([122, 26], [96, 168]), f([178, 26], [204, 168])), TOPB),
  tbruco: top(P([150, 112], 0, 0, 0, f([128, 106], [142, 196]), f([172, 106], [158, 196])), TOPB),
  tY: top(P([150, 112], 0, 0, 0, f([110, 16], [142, 196]), f([190, 16], [158, 196])), TOPB),
  tT: top(P([150, 112], 0, 0, 0, f([80, 58], [142, 196]), f([220, 58], [158, 196])), TOPB),
  tW: top(P([150, 112], 0, 0, 0, f([101, 46], [142, 196]), f([199, 46], [158, 196])), TOPB),
  /* de quatro e ajoelhada */
  mesa: k(mesa),
  vaca: k(quatro(80, -11, -34, s([176, 196], [78, 193], J))),
  gato: k(quatro(88, 14, 30, s([176, 196], [78, 193], J))),
  mesaTras: k(P([98, 158], 92, 2, 0, s([176, 196], [78, 193], J))),
  mesaFrente: k(P([128, 150], 82, 0, -8, s([176, 196], [78, 193], J))),
  mesaBraco: k(quatro(82, 0, -8, s([176, 196], [78, 193], J), s([228, 138], [78, 193], J))),
  mesaPerna: k(quatro(84, 0, -10, s([176, 196], [78, 193], J), s([176, 196], [34, 150], { f: 80 }))),
  mesaPernaAlta: k(quatro(84, -3, -14, s([176, 196], [78, 193], J), s([176, 196], [46, 112], { f: 80 }))),
  mesaJoelho: k(quatro(90, 14, 30, s([176, 196], [78, 193], J), s([176, 196], [128, 186], { f: 60 }))),
  mesaAbre: k(quatro(78, -2, -6, s([176, 196], [78, 193], J), s([178, 90], [78, 193], J))),
  agulha: k(quatro(114, 4, 4, s([206, 196], [78, 193], J), s([138, 196], [78, 193], J))),
  filhote: k(P([106, 154], 116, -6, -12, s([212, 196], [78, 193], J))),
  urso: k(P([112, 150], 84, 0, -8, s([172, 196], [92, 186], { f: 70 }))),
  joelhosPe: k(P([112, 151], 0, -2, 0, s([116, 150], [80, 193], J))),
  joelhosTras: k(P([116, 151], -24, -2, 4, s([146, 104], [80, 193], J))),
  camelo: k(P([128, 148], -28, -16, -24, s([92, 154], [92, 193], J))),
  cameloMeio: k(P([124, 149], -16, -11, -14, s([112, 138], [92, 193], J))),
  heroi: k(ajoelhada),
  heroiAlto: k(P([86, 169], -3, -4, -4, s([94, 58], [82, 193], J))),
  heroiTras: k(P([92, 170], -34, -4, 0, s([52, 192], [88, 193], J))),
  heroiPonta: k(P([88, 160], 0, -2, 0, s([116, 152], [80, 186], { f: 70 }))),
  crianca: k(P([86, 170], 102, 11, 6, s([194, 195], [82, 193], J))),
  criancaSolta: k(P([86, 170], 103, 11, 6, s([92, 192], [82, 193], J))),
  /* pranchas e cachorros */
  cao: k(cao),
  caoPerna: k(P([152, 116], 126, -3, -2, s([231, 193], [92, 178], { f: 62 }), s([231, 193], [88, 58], { f: 110 }))),
  caoJoelho: k(P([150, 146], 78, 14, 22, s([206, 196], [70, 184], { f: 75 }), s([206, 196], [150, 180], { f: 60 }))),
  caoPedala: k(P([152, 116], 126, -3, -2, s([231, 193], [94, 176], { f: 40 }), s([231, 193], [104, 184], { f: 78 }))),
  golfinho: k(P([146, 116], 128, -2, 0, s([232, 196], [100, 184], { f: 50 }))),
  prancha: k(prancha),
  pranchaBaixa: k(P([150, 173], 80, -1, 2, s([230, 196], [66, 186], { f: 75 }))),
  pranchaJoelho: k(P([138, 168], 72, -1, 2, s([192, 196], [72, 192], J))),
  pranchaPerna: k(P([152, 160], 72, -1, 2, s([203, 196], [70, 184], { f: 75 }), s([203, 196], [70, 148], { f: 85 }))),
  chaturanga: k(P([150, 178], 84, -1, -4, s([194, 194], [66, 186], { f: 75 }))),
  oito: k(P([128, 160], 100, -10, -20, s([176, 195], [62, 190], { f: 75 }))),
  reversa: k(P([144, 158], -66, -3, -6, s([92, 194], [226, 190], { f: -50 }))),
  reversaPerna: k(P([144, 158], -66, -3, -6, s([92, 194], [226, 190], { f: -50 }), s([92, 194], [208, 100], { f: -70 }))),
  mesaReversa: k(P([148, 148], -86, -2, -14, s([92, 196], [190, 194]))),
  corvo: k(P([134, 140], 108, 10, -20, s([184, 196], [134, 164], { f: 80 }))),
  /* de barriga para baixo */
  bruco: k(bruco(86, 0, -6, [192, 195])),
  brucoFrente: k(bruco(86, 0, -4, [242, 188])),
  brucoLado: k(bruco(86, 0, -4, [148, 190])),
  jacare: k(bruco(80, -3, 6, [226, 195])),
  cobra: k(cobra),
  cobraBaixa: k(bruco(72, -5, -16, [190, 195])),
  cobraMaos: k(bruco(70, -7, -14, [148, 176])),
  caoCima: k(P([132, 176], 42, -10, -24, s([172, 194], [58, 190], J))),
  esfinge: k(bruco(66, -7, -22, [224, 195])),
  gafanhoto: k(bruco(70, -9, -14, [142, 168], [64, 172])),
  voo: k(bruco(70, -9, -14, [250, 158], [64, 172])),
  nadoA: k(bruco(72, -8, -12, [252, 160], [64, 184], s([250, 178], [66, 168], J))),
  nadoB: k(bruco(72, -8, -12, [250, 178], [64, 168], s([252, 160], [66, 184], J))),
  arco: k(bruco(48, -13, -18, [134, 142], [114, 140])),
  brucoCalc: k(bruco(66, -6, -14, [222, 195], [106, 150])),
  brucoCalcUm: k(P([146, 187], 66, -6, -14, s([222, 195], [62, 193], J), s([222, 195], [112, 146], J))),
  brucoPernas: k(bruco(86, 0, 0, [204, 195], [66, 166])),
  brucoPe: k(P([146, 187], 84, 0, 0, s([200, 195], [62, 193], J), s([150, 160], [130, 152], J))),
  /* sentada, de perfil */
  senta: k(P([140, 188], 0, -2, 0, s([167, 182], [178, 194], { z: 0.47, f: 4 }), s([165, 183], [170, 196], { z: 0.42, f: 4 }))),
  sentaCresce: k(P([140, 188], -2, -5, -3, s([167, 182], [178, 194], { z: 0.47, f: 4 }), s([165, 183], [170, 196], { z: 0.42, f: 4 }))),
  sentaRedonda: k(P([140, 188], 12, 13, 26, s([167, 182], [178, 194], { z: 0.47, f: 4 }), s([165, 183], [170, 196], { z: 0.42, f: 4 }))),
  sentaTorce: k(P([140, 188], 0, -4, 0, s([174, 176], [178, 194], { z: 0.47, f: 4 }), s([112, 186], [170, 196], { z: 0.42, f: 4 }))),
  sentaDobra: k(P([140, 188], 66, 9, 8, s([230, 196], [178, 194], { z: 0.47, f: 4 }), s([230, 196], [170, 196], { z: 0.42, f: 4 }))),
  reta: k(reta(0, -3, 0, [112, 180])),
  retaBracos: k(reta(0, -3, 0, [168, 128])),
  retaDobra: k(reta(62, 8, 10, [196, 178])),
  retaRedonda: k(reta(34, 14, 26, [190, 160])),
  retaTorce: k(reta(0, -3, 0, [168, 128], s([58, 128], [197, 191], UP))),
  retaSerra: k(reta(44, 6, 12, [190, 178], s([106, 122], [197, 191], UP))),
  retaCruza: k(P([112, 186], 0, -4, 0, s([150, 162], [197, 191], UP), s([88, 184], [152, 186], { f: 10 }))),
  retaUma: k(P([112, 186], 50, 6, 8, s([190, 176], [197, 191], UP), s([190, 176], [150, 188], { q: 0.5, f: 40 }))),
  retaPonta: k(P([112, 186], 0, -3, 0, s([108, 180], [197, 190], { f: -20 }))),
  encolhe: k(P([132, 186], 4, 6, 12, s([172, 164], [170, 193]))),
  bolaTras: k(P([146, 176], -62, 14, 34, s([150, 140], [172, 158], { f: -40 }))),
  bolaFrente: k(P([136, 184], -14, 14, 30, s([164, 160], [166, 176], { f: -20 }))),
  barco: k(P([134, 186], -38, 0, 8, s([170, 146], [214, 112], { f: -50 }))),
  barcoDobrado: k(P([134, 186], -36, 0, 8, s([160, 152], [190, 150], { f: -20 }))),
  barcoBaixo: k(P([140, 186], -66, 4, 18, s([146, 160], [222, 162], { f: -60 }))),
  barcoUma: k(P([134, 186], -40, 0, 8, s([166, 148], [170, 194]), s([166, 148], [208, 122], { f: -50 }))),
  maoTras: k(P([124, 186], -34, -4, 0, s([74, 190], [204, 168], { f: -40 }))),
  maoTrasAlto: k(P([124, 186], -34, -4, 0, s([74, 190], [190, 122], { f: -60 }))),
  /* deitada de costas */
  deita: k(costasChao),
  deitaReta: k(costas([152, 195], [240, 191], UP)),
  deitaAlto: k(costas([46, 190], [240, 191], UP)),
  abraca: k(costas([150, 152], [170, 150], { f: -90 }, undefined, -90, 2)),
  abracaUm: k(P([156, 187], -90, 0, 2, s([150, 152], [240, 191], UP), s([150, 152], [172, 150], { f: -90 }))),
  sobeCabeca: k(costas([182, 170], [216, 194], {}, undefined, -62, 14)),
  acena: k(P([160, 187], -90, 0, 14, s([159, 194], [218, 194]))),
  mesinha: k(costas([152, 194], [198, 146], { f: -90 })),
  mesinhaSobe: k(costas([176, 168], [198, 146], { f: -90 }, undefined, -64, 14)),
  mesinhaToca: k(P([156, 187], -90, 0, 0, s([152, 194], [198, 146], { f: -90 }), s([152, 194], [198, 190]))),
  inseto: k(P([156, 187], -90, 0, 0, s([104, 132], [198, 146], { f: -90 }))),
  insetoAbre: k(P([156, 187], -90, 0, 0, s([104, 132], [198, 146], { f: -90 }), s([54, 172], [236, 180], { f: -80 }))),
  pernasAlto: k(costas([152, 194], [162, 102], { f: -165 })),
  pernasBaixo: k(costas([152, 194], [228, 146], { f: -110 })),
  pernaCima: k(P([156, 187], -90, 0, 2, s([142, 146], [240, 191], UP), s([142, 146], [166, 102], { f: -165 }))),
  pernaCimaMeio: k(P([156, 187], -90, 0, 0, s([152, 194], [240, 191], UP), s([152, 194], [214, 126], { f: -130 }))),
  pernaCimaDobrada: k(P([160, 187], -90, 0, 0, s([159, 194], [218, 194]), s([159, 194], [172, 102], { f: -165 }))),
  tesouraAr: k(P([128, 144], -146, 6, 30, s([124, 172], [166, 72], { f: -150 }), s([124, 172], [74, 78], { f: 170 }))),
  bicicletaAr: k(P([128, 144], -146, 6, 30, s([124, 172], [152, 62], { f: -150 }), s([124, 172], [152, 122], { f: -120 }))),
  figura4: k(P([156, 187], -90, 2, 4, s([156, 164], [184, 146], { f: -90 }), s([156, 164], [180, 148], { q: 0.55, f: -60 }))),
  figura4Chao: k(P([156, 187], -90, 0, 0, s([152, 194], [214, 194]), s([152, 194], [186, 154], { q: 0.6, f: -40 }))),
  bebe: k(P([148, 183], -90, 4, 0, s([112, 133], [116, 118], { f: -176 }))),
  ponte: k(P([142, 158], -122, -4, 28, s([134, 194], [196, 194]))),
  ponteMeio: k(P([150, 174], -106, 0, 14, s([140, 194], [208, 194]))),
  ponteMarcha: k(P([142, 158], -122, -4, 28, s([134, 194], [196, 194]), s([134, 194], [178, 116], { f: -60 }))),
  ponteUma: k(P([142, 158], -122, -4, 28, s([134, 194], [196, 194]), s([134, 194], [216, 114], { f: -60 }))),
  ponteUmaAlta: k(P([142, 158], -122, -4, 28, s([134, 194], [196, 194]), s([134, 194], [164, 76], { f: -150 }))),
  vela: k(P([124, 138], -166, 4, 66, s([128, 170], [132, 54], { f: 178 }))),
  meiaVela: k(P([132, 148], -144, 5, 48, s([132, 172], [168, 72], { f: -160 }))),
  arado: k(P([126, 138], -160, 10, 60, s([152, 194], [48, 178], { f: 120 }))),
  peixe: k(P([150, 188], -74, -14, -30, s([128, 195], [234, 191], { f: -62 }))),
  heroiDeita: k(P([128, 186], -90, -4, 0, s([126, 194], [129, 193], { f: 170 }))),
  /* na cadeira, de perfil */
  cad: cad(cadS(0, -2, 0, [168, 138])),
  cadCresce: cad(cadS(-2, -5, -3, [168, 138])),
  cadLargada: cad(cadS(14, 13, 18, [168, 138])),
  cadAbre: cad(cadS(-6, -9, -12, [92, 100])),
  cadNuca: cad(cadS(-14, -11, -14, [122, 64])),
  cadTorce: cad(cadS(0, -4, 0, [168, 138], [172, 194], s([98, 134], [172, 194]))),
  cadDobra: cad(cadS(104, 8, 10, [180, 194])),
  cadInclina: cad(cadS(34, -3, -6, [178, 128])),
  cadQueixo: cad(cadS(0, -3, 12, [168, 138])),
  cadCabecaFrente: cad(cadS(6, 5, 16, [168, 138])),
  cadOlhaCima: cad(cadS(0, -5, -24, [168, 138])),
  cadTesta: cad(cadS(0, -3, 0, [152, 66])),
  cadAtrasCabeca: cad(cadS(0, -3, 0, [112, 70])),
  cadPerna: cad(cadS(0, -3, 0, [128, 136], [172, 194], s([128, 136], [214, 144], { f: -60 }))),
  cadPernaPonta: cad(cadS(0, -3, 0, [128, 136], [172, 194], s([128, 136], [214, 146], { f: -10 }))),
  cadJoelho: cad(cadS(0, -3, 0, [128, 136], [172, 194], s([128, 136], [170, 172], { f: 6 }))),
  cadQuatro: cad(cadS(0, -3, 0, [166, 130], [172, 194], s([160, 130], [176, 134], { q: 0.6, f: 30 }))),
  cadQuatroDobra: cad(cadS(42, 2, 2, [178, 140], [172, 194], s([176, 134], [176, 134], { q: 0.6, f: 30 }))),
  cadPernaDobra: cad(P([128, 142], 46, 0, 0, s([184, 138], [172, 194]), s([194, 150], [206, 184], { f: -50 }))),
  cadCalc: cad(P([128, 142], 0, -3, 0, s([168, 138], [172, 186], { f: 40 }))),
  cadPonta: cad(P([128, 142], 0, -3, 0, s([168, 138], [174, 193], { f: -26 }))),
  cadLevanta: cad(P([146, 112], 6, -2, -2, s([190, 88], [160, 194]))),
  cadPrepara: cad(cadS(38, -2, -8, [206, 104], [158, 194])),
  /* na cadeira, de frente */
  cadf: cadf(cadFr([128, 138], [172, 138])),
  cadfLado: cadf(cadFr([128, 138], [172, 138], -26)),
  cadfMao: cadf(cadFr([128, 138], [160, 62], 20)),
  cadfW: cadf(cadFr([107, 63], [193, 63])),
  cadfAlto: cadf(cadFr([138, 36], [162, 36])),
  cadfInclina: cadf(cadFr([112, 142], [88, 56], -8, -22)),
  cadfCruz: cadf(cadFr([78, 94], [222, 94])),
  /* na parede: costas encostadas (parede à esquerda), de frente para ela (à direita) e pernas nela */
  parCostas: par(118, P([140, 110], 0, -1, 0, s([144, 108], [150, 194]))),
  parAlto: par(118, P([140, 110], 0, -2, 0, s([134, 2], [150, 194]))),
  parMeio: par(118, P([140, 110], 0, -2, 0, s([144, 54], [150, 194]))),
  parEnrola: par(118, P([142, 110], 58, 12, 22, s([196, 132], [150, 194]))),
  parMaos: par(210, P([146, 110], 8, -1, 0, s([204, 66], [140, 194]))),
  parFlexao: par(210, P([152, 112], 18, -1, 0, s([205, 74], [130, 193], { f: 10 }))),
  parFlexaoLonge: par(210, P([140, 112], 14, -1, 0, s([205, 66], [130, 193], { f: 10 }))),
  parEscapula: par(210, P([144, 111], 10, 6, 4, s([205, 66], [134, 194]))),
  parPant: par(210, P([148, 120], 16, -1, 0, s([205, 80], [186, 194]), s([205, 80], [100, 191], { f: 2 }))),
  parSoleo: par(210, P([146, 128], 8, -1, 0, s([205, 86], [186, 194]), s([205, 86], [122, 192], { f: 4 }))),
  parDedos: par(210, P([152, 112], 10, -1, 0, s([205, 68], [168, 194]), s([205, 68], [194, 184], { f: -48 }))),
  parLat: par(230, P([130, 112], 84, -4, -10, s([226, 96], [134, 194]))),
  parBraco: par(210, P([158, 109], 0, -4, -4, s([205, 40], [158, 194]))),
  parPernasDobra: par(214, P([164, 187], -90, 0, 0, s([162, 194], [206, 150], { f: -88 }))),
  parPonte: par(214, P([150, 164], -116, -4, 22, s([142, 194], [206, 140], { f: -88 }))),
  parCem: par(214, P([164, 187], -66, 4, 14, s([184, 168], [206, 150], { f: -88 }))),
  parUma: par(214, P([170, 187], -90, 0, 0, s([168, 194], [206, 150], { f: -88 }), s([168, 194], [186, 104], { f: -165 }))),
  parQuatro: par(214, P([170, 187], -90, 0, 0, s([168, 194], [206, 150], { f: -88 }), s([168, 194], [196, 152], { q: 0.55, f: -50 }))),
  parQuad: par(62, P([110, 158], 0, -4, -2, s([146, 140], [150, 194]), s([146, 140], [74, 126], { f: 176 }))),
  /* com o pé na cadeira (à direita) */
  peCad: { p: fit(P([124, 110], 0, -2, 0, s([126, 100], [124, 194]), s([126, 100], [192, 144], { f: -40 }))), eq: bench(178, 152, 60) } as Kit,
  peCadDobra: { p: fit(P([122, 111], 62, 2, 4, s([176, 128], [124, 194]), s([176, 128], [192, 144], { f: -40 }))), eq: bench(178, 152, 60) } as Kit,
  maosCad: { p: fit(P([118, 114], 88, -4, -4, s([222, 128], [122, 194]))), eq: bench(196, 134, 60) } as Kit,
  /* com bola */
  bolaPonteChao: mesmo(k(costasChao), bola(196, 158)),
  bolaPonte: mesmo(k(P([142, 158], -122, -4, 28, s([134, 194], [196, 194]))), bola(186, 152)),
  bolaCostas: mesmo(k(P([132, 186], -30, 2, 4, s([170, 158], [186, 194]))), bola(108, 180, 15)),
  bolaCostasTras: mesmo(k(P([132, 186], -58, -6, 0, s([136, 142], [186, 194]))), bola(108, 180, 15)),
  /* as que faltavam para cada modalidade */
  agacha: k(P([126, 168], 50, 6, -10, s([184, 168], [144, 194]))),
  agachaPega: k(P([118, 152], 46, -2, -14, s([178, 158], [148, 194]))),
  peLargada: k(P([150, 109], 6, 9, 16, s([162, 100], [150, 194]))),
  peLombar: k(P([154, 110], -14, -9, -10, s([138, 100], [150, 194]))),
  gatoPe: k(P([130, 120], 42, 13, 26, s([172, 134], [150, 194]))),
  vacaPe: k(P([128, 120], 50, -9, -24, s([174, 134], [150, 194]))),
  meiaDobraBracos: k(P([138, 112], 80, -3, -14, s([246, 98], [150, 194]))),
  peTri: k(P([150, 109], 0, -3, 0, s([134, 40], [150, 194]))),
  pePunho: k(P([150, 109], 0, -2, 0, s([206, 62], [150, 194]))),
  peRedonda: k(P([148, 109], 14, 14, 24, s([212, 70], [150, 194]))),
  peAbraca: k(P([150, 109], -2, -2, 0, s([184, 98], [150, 194]), s([184, 98], [172, 140], { f: 15 }))),
  peQuatro: k(P([130, 140], 34, -2, -6, s([184, 122], [150, 194]), s([184, 122], [176, 142], { q: 0.6, f: 30 }))),
  peCalcDobra: k(P([128, 114], 56, 0, 2, s([172, 134], [134, 194]), s([172, 134], [190, 192], { f: -34 }))),
  peCanela: k(P([152, 110], 0, -2, 0, s([156, 110], [154, 194]), s([156, 110], [118, 188], { f: 150 }))),
  passoFundo: k(P([146, 128], -5, -4, 0, s([148, 124], [184, 194]), s([148, 124], [82, 186], { f: 30 }))),
  pendurada: k(P([143, 111], 132, 5, 6, s([196, 150], [150, 194]))),
  dobraCruza: k(P([143, 111], 132, 5, 6, s([180, 190], [150, 194]), s([180, 190], [164, 194]))),
  meiaRolada: k(P([132, 186], -32, 13, 20, s([164, 148], [170, 193]))),
  encolheRedonda: k(P([132, 186], 20, 15, 28, s([174, 168], [170, 193]))),
  retaPuxa: k(reta(-3, -5, 0, [120, 146])),
  retaPeito: k(reta(-14, -11, -16, [64, 190])),
  saltador: k(P([112, 186], 0, -3, 0, s([150, 172], [197, 191], UP), s([150, 172], [84, 192], { q: 0.7, f: 170 }))),
  saltadorDobra: k(P([112, 186], 50, 6, 8, s([190, 176], [197, 191], UP), s([190, 176], [84, 192], { q: 0.7, f: 170 }))),
  deitaRetaTeto: k(costas([100, 134], [240, 191], UP)),
  deitaBracos: k(P([160, 187], -90, 0, 2, s([50, 188], [218, 194]))),
  deitaTeto: k(P([160, 187], -90, 0, 0, s([106, 134], [218, 194]))),
  deitaTetoAlto: k(P([160, 185], -87, 3, 2, s([108, 127], [218, 194]))),
  deitaBarriga: k(P([160, 187], -90, 0, 0, s([128, 172], [218, 194]))),
  deitaBarrigaCheia: k(P([160, 187], -90, -4, 0, s([128, 167], [218, 194]))),
  pernasAltoFlex: k(costas([152, 194], [162, 104], { f: -100 })),
  brucoNucaChao: k(bruco(86, 0, -4, [214, 170])),
  brucoNuca: k(bruco(70, -8, -10, [210, 156])),
  pranchaCurta: k(P([138, 174], 80, -1, 2, s([220, 196], [72, 192], J))),
  pranchaEsc: k(P([152, 158], 74, 6, 8, s([203, 196], [70, 184], { f: 75 }))),
  mesaCabeca: k(quatro(84, 0, 30, s([176, 196], [78, 193], J))),
  mesaBarriga: k(quatro(85, 5, -4, s([176, 196], [78, 193], J))),
  sentaNariz: k(P([140, 188], 0, -3, 0, s([154, 108], [178, 194], { z: 0.47, f: 4 }), s([165, 183], [170, 196], { z: 0.42, f: 4 }))),
  sentaPeito: k(P([140, 188], -2, -6, -3, s([156, 142], [178, 194], { z: 0.47, f: 4 }), s([156, 156], [170, 196], { z: 0.42, f: 4 }))),
  sentaOuvido: k(P([140, 188], 0, -3, 0, s([142, 108], [178, 194], { z: 0.47, f: 4 }))),
  fquadril: fr(P([160, 110], -9, 0, 7, f([132, 98], [140, 194]), f([178, 94], [160, 194]))),
  fquadrilOutro: fr(P([140, 110], 9, 0, -7, f([122, 94], [140, 194]), f([168, 98], [160, 194]))),
  frot: fr(pe([104, 80], [196, 80])),
  frotDentro: fr(pe([138, 86], [162, 86])),
  fdiag: fr(P([150, 109], -4, 0, 2, f([122, 112], [140, 194]), f([160, 2], [160, 194]))),
  fmaosBaixo: fr(pe([148, 92], [152, 92])),
  fcinturaLarga: fr(larga([124, 112], [176, 112])),
  fladoLivro: fr(lado([104, 128], [200, 192], [202, 184], -88, { z: 0.6 })),
  tjoelhos: top(P([150, 112], 0, 0, 0, f([88, 60], [188, 168], { z: 0.8, k: -1 }), f([212, 60], [206, 166], { z: 0.8 }))),
  tdiagonal: top(P([150, 112], 0, 0, 0, f([88, 60], [148, 196]), f([212, 60], [92, 170]))),
  tabre: top(P([150, 112], 0, 0, 0, f([88, 60], [104, 184]), f([212, 60], [196, 184]))),
  tabreUma: top(P([150, 112], 0, 0, 0, f([88, 60], [142, 196]), f([212, 60], [222, 156]))),
  cadfMaoIso: cadf(cadFr([128, 138], [168, 62])),
  cadfAbraco: cadf(cadFr([182, 94], [118, 94])),
  cadNucaFrente: cad(cadS(4, 6, 34, [140, 66])),
  cadDiag: cad(cadS(3, 3, 24, [156, 78])),
  cadTras: cad(cadS(-20, -2, 2, [164, 96])),
  cadAbraca: cad(P([128, 142], -2, -3, 0, s([162, 120], [172, 194]), s([162, 120], [164, 150], { f: 10 }))),
  parLat0: par(230, P([176, 110], 6, -1, 0, s([226, 72], [172, 194]))),
  parPeito0: par(88, P([148, 109], 0, -1, 0, s([134, 108], [148, 194]))),
  parPeito: par(88, P([152, 110], 4, -5, 0, s([100, 62], [148, 194]))),
  parPeitoAlto: par(88, P([152, 110], 5, -5, -4, s([106, 24], [148, 194]))),
  parBiceps: par(88, P([152, 110], 3, -5, 0, s([101, 84], [148, 194]))),
  parQuad0: par(62, P([116, 160], 44, 0, -4, s([172, 172], [150, 194]), s([172, 172], [74, 126], { f: 176 }))),
  peCadLado: { p: fit(P([130, 110], 0, 0, 0, f([106, 96], [126, 194]), f([154, 96], [204, 146], { f: 20 })), FR), look: FR, eq: bench(188, 154, 56) } as Kit,
  peCadLadoDobra: { p: fit(P([130, 110], 26, 4, 4, f([172, 20], [126, 194]), f([182, 116], [204, 146], { f: 20 })), FR), look: FR, eq: bench(188, 154, 56) } as Kit,
  peCadFlexor0: { p: fit(P([124, 112], 0, -2, 0, s([170, 108], [108, 193]), s([170, 108], [192, 144]))), eq: bench(178, 152, 60) } as Kit,
  peCadFlexor: { p: fit(P([148, 122], -2, -4, 0, s([186, 114], [108, 192], { f: 14 }), s([186, 114], [192, 144]))), eq: bench(178, 152, 60) } as Kit,
  peCadAtras0: { p: fit(P([146, 110], 0, -2, 0, s([152, 110], [146, 194]), s([152, 110], [88, 146], { f: 170 }))), eq: bench(56, 154, 56) } as Kit,
  peCadAtras: { p: fit(P([146, 126], -3, -4, 0, s([154, 126], [152, 194]), s([154, 126], [88, 146], { f: 170 }))), eq: bench(56, 154, 56) } as Kit,
  maosCadPe: { p: fit(P([152, 110], 10, 0, 0, s([206, 128], [150, 194]))), eq: bench(196, 134, 60) } as Kit,
  degrau: { p: fit(P([150, 91], 0, -2, 0, s([156, 92], [150, 176]))), eq: '<rect class="eq" x="153" y="184" width="70" height="17" rx="4"/>' } as Kit,
  degrauBaixo: { p: fit(P([150, 97], 0, -2, 0, s([156, 98], [149, 182], { f: -24 }))), eq: '<rect class="eq" x="153" y="184" width="70" height="17" rx="4"/>' } as Kit,
  cadBola: { p: fit(P([128, 142], 0, -3, 0, s([168, 138], [168, 184]))), eq: bench(98, 149, 62) + bola(176, 195, 6) } as Kit,
  cadBolaFrente: { p: fit(P([128, 142], 0, -3, 0, s([168, 138], [180, 184]))), eq: bench(98, 149, 62) + bola(176, 195, 6) } as Kit,
  cadToalha: { p: fit(P([128, 142], 0, -3, 0, s([168, 138], [172, 192]))), eq: bench(98, 149, 62) + PANO } as Kit,
  cadToalhaPuxa: { p: fit(P([128, 142], 0, -3, 0, s([168, 138], [172, 189], { f: 18 }))), eq: bench(98, 149, 62) + PANO } as Kit,
  /* com almofada, para descansar */
  almCrianca0: { p: fit(P([86, 169], 10, 2, 0, s([124, 176], [82, 193], J))), mat: true, eq: almofada(106, 178, 84) } as Kit,
  almCrianca: { p: fit(P([86, 168], 86, 5, 8, s([190, 194], [82, 193], J))), mat: true, eq: almofada(106, 178, 84) } as Kit,
  almPeito: { p: fit(P([156, 187], -69, -6, -4, s([116, 194], [240, 191], UP))), mat: true, eq: almofada(72, 180, 66) } as Kit,
  almPeito0: { p: fit(P([156, 187], -20, -2, 0, s([116, 194], [240, 191], UP))), mat: true, eq: almofada(72, 180, 66) } as Kit,
  almPonte0: { p: fit(P([142, 158], -122, -4, 28, s([134, 194], [204, 194]))), mat: true, eq: almofada(122, 183, 44, 16) } as Kit,
  almPonte: { p: fit(P([148, 171], -106, -1, 16, s([140, 194], [210, 194]))), mat: true, eq: almofada(122, 183, 44, 16) } as Kit,
  almPernas0: { p: fit(P([146, 187], -90, 0, 0, s([144, 194], [204, 194]))), eq: bench(172, 154, 62) } as Kit,
  almPernas: { p: fit(P([146, 187], -90, 0, 0, s([144, 194], [196, 144], { f: -90 }))), eq: bench(172, 154, 62) } as Kit,
} satisfies Record<string, Kit>
export type PoseKey = keyof typeof POSES

/** O que fazer na postura de partida, quando o exercício não diz outra coisa. */
const START: Partial<Record<PoseKey, string>> = {
  dobra: 'Em pé, tronco solto para baixo.', meioSplit: 'Joelho de trás no chão e a perna da frente esticada.', agacha: 'De cócoras, mãos no chão à frente.', mesaTras: 'De quatro, com os antebraços no chão.', meiaVela: 'Quadril no alto, as mãos segurando as costas.', heroiTras: 'Sentada nos calcanhares, mãos atrás.', costasMaos: 'Em pé, mãos entrelaçadas atrás do corpo.', tbracosAlto: 'Deitada de costas, braços esticados para trás.', ftriangulo: 'Triângulo: uma mão na canela e a outra para o teto.', caoPerna: 'Cachorro, com uma perna no alto.',
  mesaPerna: 'De quatro, uma perna esticada atrás.', mesaJoelho: 'De quatro, um joelho embaixo do peito.', fladoMeio: 'Deitada de lado, a perna de cima um pouco levantada.', fabertaCruz: 'Sente com as pernas abertas e os braços em cruz.', pernaBaixa: 'Em pé, uma perna esticada à frente, baixa.', ponteUma: 'Ponte, com uma perna esticada.', bolaFrente: 'Sente em bolinha, segurando as pernas, pés fora do chão.', brucoPe: 'De barriga para baixo, segurando um pé.', golfinho: 'Quadril no alto, com os antebraços no chão.', fpranchaLado: 'Prancha lateral, braço de cima para o teto.', fcactoBaixo: 'Em pé, cotovelos abertos e mãos para baixo.', tT: 'De barriga para baixo, braços abertos em T.', tcactoBaixo: 'Deitada, cotovelos abertos e mãos para baixo.', fcotovelosDentro: 'Mãos juntas à frente do peito.', frotDentro: 'Cotovelos colados na cintura, mãos à frente.', meiaDobra: 'Tronco inclinado, com a coluna reta.', cadCabecaFrente: 'Perceba a cabeça indo para a frente, como no celular.', cadCresce: 'Sente alta, com o peito aberto.', sentaRedonda: 'Sente com as pernas cruzadas e arredonde as costas.', gatoPe: 'Mãos nas coxas, arredonde as costas.', peLargada: 'Perceba o jeito largado: ombros caídos e barriga solta.', brucoNucaChao: 'De barriga para baixo, mãos ao lado da cabeça.', deitaTeto: 'Deitada, braços esticados para o teto.', cadPerna: 'Sente e estique uma perna à frente.', pernaTras: 'Em pé, uma perna esticada atrás.', fquadrilOutro: 'Mãos na cintura, quadril para um lado.', cadBola: 'Sente e pise numa bolinha, sem calçado.', cadToalha: 'Sente e ponha o pé descalço na ponta de uma toalha.', maosCadPe: 'De frente para uma cadeira firme, mãos nela.', deitaBarriga: 'Deitada, joelhos dobrados e mãos na barriga.',
  parLat0: 'De frente para a parede, mãos nela na altura do peito.', parPeito0: 'De lado para a parede, um pouco à frente dela.', parQuad0: 'De costas para a parede, um joelho no chão e o pé apoiado nela.', peCadLado: 'Em pé, um pé apoiado na cadeira ao lado.', peCadFlexor0: 'Em pé, um pé inteiro em cima da cadeira.', peCadAtras0: 'Em pé, o peito do pé apoiado na cadeira de trás.', degrau: 'Metade da frente dos pés no degrau, segurando no corrimão.', saltador: 'Sente com uma perna esticada e a outra dobrada para trás.', retaPonta: 'Sente com as pernas esticadas e a ponta dos pés longe.', fcinturaLarga: 'Pernas bem afastadas, mãos na cintura.', almCrianca0: 'Sente nos calcanhares, com uma almofada comprida à frente.', almPeito0: 'Sente de costas para uma almofada.', almPonte0: 'Suba o quadril em ponte, com uma almofada firme embaixo.', almPernas0: 'Deitada, perto de uma cadeira.',
  pe: 'Em pé, pés embaixo do quadril e braços soltos.', passo: 'Um pé bem à frente e o outro atrás.', baixo: 'Um pé à frente e o joelho de trás no chão.', corredora: 'Um pé entre as mãos e a outra perna atrás.',
  fprece: 'Em pé, mãos juntas no peito.', fpe: 'Em pé, de frente, braços soltos.', fcintura: 'Em pé, mãos na cintura.', festrela: 'Pernas bem afastadas e braços abertos.', fsenta: 'Sente com as pernas cruzadas, mãos nos joelhos.', fborboleta: 'Sente e junte as solas dos pés.', faberta: 'Sente com as pernas abertas.',
  flado: 'Deitada de lado, corpo em linha reta, cabeça no braço.', fladoConcha: 'Deitada de lado, joelhos dobrados e pés juntos.', fsereia: 'Sente com as duas pernas dobradas para o mesmo lado.', fjoelhos: 'Um joelho no chão e a outra perna esticada para o lado.',
  tdeita: 'Deitada de costas, braços abertos.', tbruco: 'De barriga para baixo, braços ao lado do corpo.', mesa: 'De quatro: mãos embaixo dos ombros, joelhos embaixo do quadril.', joelhosPe: 'De joelhos, tronco reto.', heroi: 'Sente nos calcanhares.', crianca: 'Sente nos calcanhares e deite o peito nas coxas.',
  cao: 'Cachorro olhando para baixo: mãos e pés no chão, quadril no alto.', prancha: 'Prancha com os braços esticados, corpo em linha reta.', pranchaBaixa: 'Prancha nos antebraços, corpo em linha reta.', pranchaJoelho: 'Prancha com os joelhos no chão.', bruco: 'De barriga para baixo, mãos embaixo dos ombros.', brucoFrente: 'De barriga para baixo, braços à frente.', brucoLado: 'De barriga para baixo, braços ao lado do corpo.', jacare: 'De barriga para baixo, apoiada nos antebraços.', esfinge: 'De barriga para baixo, apoiada nos antebraços.',
  senta: 'Sente com as pernas cruzadas e a coluna comprida.', reta: 'Sente com as pernas esticadas à frente.', retaBracos: 'Sente com as pernas e os braços esticados à frente.', retaTorce: 'Sente com as pernas esticadas e os braços abertos.', encolhe: 'Sente com os joelhos dobrados e os pés no chão.', maoTras: 'Sente com as mãos apoiadas atrás.', barco: 'Equilibre-se sentada, pernas e tronco em V.', barcoDobrado: 'Equilibre-se sentada, com os joelhos dobrados no ar.',
  deita: 'Deitada de costas, joelhos dobrados e pés no chão.', deitaReta: 'Deitada de costas, pernas esticadas.', deitaAlto: 'Deitada de costas, braços esticados para trás.', mesinha: 'Deitada de costas, joelhos dobrados no ar.', inseto: 'Deitada de costas, joelhos no ar e braços para o teto.', pernasAlto: 'Deitada de costas, pernas esticadas para o teto.', ponte: 'Ponte: pés no chão e quadril no alto.', mesaReversa: 'Mãos e pés no chão, barriga para cima.', abraca: 'Deitada de costas, joelhos no peito.', figura4Chao: 'Deitada de costas, um tornozelo em cima do outro joelho.',
  cad: 'Sente na ponta da cadeira, pés no chão.', cadLargada: 'Sente na cadeira e deixe as costas arredondarem.', cadQuatro: 'Sente e ponha um tornozelo em cima do outro joelho.', cadf: 'Sente na cadeira, pés no chão, ombros soltos.', parCostas: 'Encoste a cabeça, as costas e o quadril na parede.', parMaos: 'De frente para a parede, mãos apoiadas nela.', parFlexaoLonge: 'Mãos na parede, um passo para trás.', parPernasDobra: 'Deitada, os pés apoiados na parede.', peCad: 'Em pé, um calcanhar apoiado na cadeira.', bolaPonteChao: 'Deitada, pés no chão e a bola entre os joelhos.', bolaCostas: 'Sentada, a bola atrás da lombar.',
  fcocoras: 'De cócoras, pés afastados.', guerreiro2: 'Guerreiro 2: joelho da frente dobrado e braços abertos.', guerreiro1: 'Guerreiro 1: joelho da frente dobrado e braços ao alto.', urso: 'De quatro, com os joelhos um pouco fora do chão.', nadoA: 'De barriga para baixo, braços à frente, peito e pernas fora do chão.', fvaca: 'Sente com um joelho em cima do outro.', fnoventa: 'Sente com uma perna dobrada à frente e a outra ao lado.', lagarto: 'Afundo com as duas mãos do lado de dentro do pé.', pombo: 'Uma perna dobrada à frente e a outra esticada atrás.', arqueio: 'Em pé, braços ao alto.', ponta: 'Na ponta dos pés.', maosCad: 'Mãos no encosto da cadeira, tronco paralelo ao chão.', fabduz: 'Em pé, uma perna um pouco aberta.', reversa: 'Prancha de barriga para cima.', vela: 'Vela.', alto: 'Em pé, braços ao alto.', fdeusa: 'Pés bem afastados, joelhos dobrados.', falto: 'Em pé, braços ao alto.', fcruz: 'Em pé, braços abertos na altura dos ombros.', fw: 'Em pé, braços abertos e cotovelos dobrados.', fcacto: 'Em pé, braços em cacto.', heroiPonta: 'Sente nos calcanhares, com os dedos dos pés dobrados.', bolaTras: 'Role para trás.',
}

const MUS: Record<string, Muscle> = { q: 'quad', p: 'post', t: 'pant', g: 'gluteo', e: 'peito', c: 'costas', o: 'ombro', b: 'biceps', r: 'triceps', a: 'abdomen', l: 'lombar' }
export const plainText = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
export interface ExtraMove {
  /** um lado de cada vez */
  side?: boolean
  /** segura a posição (respira) ou repete */
  hold?: boolean
  rx?: Movement['rx']
  words?: string[]
  aims?: MoveAim[]
  styles?: string[]
  first?: string
  last?: string
}
/** Monta os exercícios de uma modalidade: nome | região | o que trabalha | músculos | de onde sai | aonde chega (uma ou mais) | os textos de cada etapa. */
export const maker = (group: MoveGroup, modality: string, prefix: string, base: ExtraMove, rxOf: (o: ExtraMove) => Movement['rx']) => (name: string, region: string, works: string, mus: string, from: PoseKey, to: string, texts: string[], care: string, own: ExtraMove = {}): Movement => {
  const o = { ...base, ...own }
  const keys = to.split(' ') as PoseKey[]
  const kit = POSES[keys[0]!] as Kit, start = POSES[from] as Kit
  const frames: Frame[] = [[start.p, 1200, o.first ?? START[from] ?? name]]
  texts.forEach((t, i) => frames.push([(POSES[keys[Math.min(i, keys.length - 1)]!] as Kit).p, i >= keys.length ? 2300 : o.hold ? 1700 : 1200, t]))
  frames.push([start.p, 1500, o.last ?? (o.side ? 'Volte devagar e troque o lado.' : o.hold ? 'Volte devagar.' : 'Volte com controle e repita.')])
  return { id: `${prefix}-${plainText(name).replace(/ /g, '-')}`.slice(0, 60), name, group, modality, region, works, muscles: mus.split('').map((x) => MUS[x]!).filter(Boolean), words: [plainText(name), ...(o.words ?? [])], rx: o.rx ?? rxOf(o), care, frames, ...(o.aims ? { aims: o.aims } : {}), ...(o.styles ? { styles: o.styles } : {}), ...(kit.look ? { look: kit.look } : {}), ...(kit.eq ? { eq: kit.eq } : {}), ...(kit.mat ? { mat: true } : {}) }
}
