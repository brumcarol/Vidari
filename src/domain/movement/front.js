/**
 * A mesma boneca vista de frente ou de costas (30/12), para o que só se entende assim: elevação lateral, sumô, curva lateral…
 * A pose é igual à de perfil. R é o lado esquerdo da tela e L o direito; joelho e cotovelo abrem para fora (k e e invertem).
 */
import { armIk, axis, dot, f1, legIk, LEN, lerp, nrm, part, sm, soften, tail } from './figure.js'

const HW = 8.6, SW = 15.5, HS = 0.118
const blob = (at, k0, k1, w, off = 0) => [1, 0.92, 0.84, 0.75, 0.66, 0.56, 0.45, 0.33].map((z) => {
  const c = (k0 + k1) / 2, h = ((k1 - k0) / 2) * (0.55 + 0.45 * z), s = [0.4, 0.8, 1, 1, 0.8, 0.4].map((x) => x * w * z), ks = [-1, -0.7, -0.25, 0.25, 0.7, 1].map((k) => c + h * k)
  return `<path class="mu" d="${part(at, ks, s.map((x) => x + off), s.map((x) => x - off))}"/>`
}).join('')

/** O rosto de frente, desenhado 10 vezes maior, com os traços do perfil. */
function face(K, a, o) {
  const bl = o.blink ?? 0, eye = (s) => bl > 0.85
    ? `<path d="M${s * 22} 2Q${s * 40} 11 ${s * 58} 1" fill="none" stroke="#2c1512" stroke-width="5" stroke-linecap="round"/>`
    : `<g transform="translate(${s * 40} 0)"><path d="M-19 3Q-10 ${-17 + 16 * bl} 2 ${-16 + 16 * bl}Q14 ${-15 + 16 * bl} 19 1Q8 13 -4 12Q-14 11 -19 3Z" fill="#fff"/><ellipse cx="0" cy="-2" rx="11" ry="${12 * (1 - bl * 0.8)}" fill="url(#bnI)"/><ellipse cx="0" cy="-2" rx="5" ry="${6.5 * (1 - bl * 0.8)}" fill="#1d0d0a"/><circle cx="3.500" cy="-7" r="3.200" fill="#fff"/><path d="M-20 4Q-11 ${-19 + 16 * bl} 2 ${-18 + 16 * bl}Q15 ${-17 + 16 * bl} 21 0" fill="none" stroke="#2c1512" stroke-width="5" stroke-linecap="round"/></g><path d="M${s * 20} -32Q${s * 40} -45 ${s * 62} -31" fill="none" stroke="#5a3327" stroke-width="5.500" stroke-linecap="round"/>`
  return `<g transform="translate(${f1(K[0])} ${f1(K[1])}) rotate(${f1(a)}) scale(${HS})"><path d="M-104 -30C-112 -110 -66 -152 0 -152C66 -152 112 -110 104 -30C102 0 96 26 86 40L-86 40C-96 26 -102 0 -104 -30Z" fill="url(#bnH)"/>
<ellipse cx="-88" cy="6" rx="12" ry="20" fill="#eeb998"/><ellipse cx="88" cy="6" rx="12" ry="20" fill="#eeb998"/><circle cx="-90" cy="32" r="5" fill="#fff"/><circle cx="90" cy="32" r="5" fill="#fff"/>
<path d="M-86 -40C-88 20 -78 62 -44 90C-26 104 -12 110 0 110C12 110 26 104 44 90C78 62 88 20 86 -40C80 -96 -80 -96 -86 -40Z" fill="url(#bnS)"/>
<ellipse cx="-54" cy="36" rx="22" ry="16" fill="url(#bnB)"/><ellipse cx="54" cy="36" rx="22" ry="16" fill="url(#bnB)"/>${eye(-1)}${eye(1)}
<path d="M-7 32Q0 38 8 31" fill="none" stroke="#b56a55" stroke-width="3.500" stroke-linecap="round"/>
<path d="M-24 58Q-10 49 0 54Q10 49 24 58Q10 62 0 61Q-10 62 -24 58Z" fill="#cf5d73"/><path d="M-24 58Q0 64 24 58Q14 76 0 76Q-14 76 -24 58Z" fill="#e47f91"/>
<path d="M4 -130C-40 -128 -84 -92 -92 -26C-82 -58 -46 -84 4 -96C46 -86 80 -62 92 -26C86 -92 46 -132 4 -130Z" fill="url(#bnH)"/><path d="M4 -128C-30 -118 -64 -92 -78 -58M10 -128C44 -118 68 -92 80 -58" fill="none" stroke="#a36b50" stroke-width="4" opacity=".5"/></g>`
}
/** A cabeça de costas: só cabelo e o elástico. */
const nape = (K, a) => `<g transform="translate(${f1(K[0])} ${f1(K[1])}) rotate(${f1(a)}) scale(${HS})"><ellipse cx="-92" cy="14" rx="11" ry="19" fill="#eeb998"/><ellipse cx="92" cy="14" rx="11" ry="19" fill="#eeb998"/><path d="M-96 -20C-106 -104 -66 -152 0 -152C66 -152 106 -104 96 -20C92 40 64 84 0 90C-64 84 -92 40 -96 -20Z" fill="url(#bnH)"/><g fill="none" stroke-linecap="round" stroke-width="4"><path d="M-84 -8C-70 -34 -40 -52 -8 -58M84 -8C70 -34 40 -52 8 -58" stroke="#a36b50" opacity=".5"/><path d="M-58 58C-46 14 -26 -26 -6 -52M58 58C46 14 26 -26 6 -52M0 80V-40" stroke="#2f1712" opacity=".4"/></g><ellipse cx="0" cy="-62" rx="22" ry="17" fill="#f08bb0"/></g>`

const LK = [0, 0.14, 0.34, 0.58, 0.82, 1, 1.12, 1.3, 1.52, 1.76]
const LO = [9.6, 11.2, 10.6, 9, 7.2, 6.4, 6.6, 7.4, 6, 3.8], LI = [7.4, 8.8, 9, 7.8, 6.2, 5.6, 6, 6.9, 5.4, 3.5]
const AK = [-0.12, 0.08, 0.36, 0.7, 1, 1.16, 1.4, 1.72, 1.97]
const AO = [4.2, 5.9, 5.2, 4.2, 3.7, 4.1, 3.6, 2.7, 2.2], AI = [4, 5.6, 5.1, 4.1, 3.5, 3.8, 3.4, 2.5, 2.1]

export function drawFront(p, M, prop, o = {}) {
  const back = o.view === 'costas', has = (x) => M.includes(x), gl = `opacity:${o.g ?? 1}`
  const H = p.h, r = (p.t * Math.PI) / 180, u = [Math.sin(r), -Math.cos(r)], F = [-u[1], u[0]], tl = LEN.t * (o.short ?? 1)
  const S = [H[0] + u[0] * tl, H[1] + u[1] * tl], C = [(H[0] + S[0]) / 2 - F[0] * p.c, (H[1] + S[1]) / 2 - F[1] * p.c]
  const nr = ((p.t + p.n) * Math.PI) / 180, hd = o.short ? 13 : 26, K = [S[0] + Math.sin(nr) * hd, S[1] - Math.cos(nr) * hd]
  const limb = (l, d) => {
    const z = l.z ?? 1, hip = [H[0] + F[0] * HW * d, H[1] + F[1] * HW * d], sh = [S[0] + F[0] * SW * d - u[0] * 3, S[1] + F[1] * SW * d - u[1] * 3]
    const [kn, an] = legIk(hip, l.p, LEN.q * z * (l.q ?? 1), LEN.s * z, (l.k ?? 1) * d), [el, ha] = armIk(sh, l.m, (l.e ?? 1) * d, l.w)
    const at = axis(hip, kn, an, 0.24), W = (f, b) => (d > 0 ? [b, f] : [f, b])
    // o pé acompanha a canela e abre um pouco para fora
    const g = ((l.f ?? 0) * d * Math.PI) / 180, dn = o.top ? nrm(an[0] - kn[0], an[1] - kn[1]) : an[1] > 170 ? [0, 1] : nrm(an[0] - kn[0], an[1] - kn[1]), v = [dn[0] * Math.cos(g) + dn[1] * Math.sin(g), -dn[0] * Math.sin(g) + dn[1] * Math.cos(g)], n = [v[1], -v[0]]
    const q = (x, y) => [an[0] + n[0] * x * d + v[0] * y, an[1] + n[1] * x * d + v[1] * y], ft = (a) => sm(a.map(([x, y]) => q(x, y)))
    const foot = o.bare ? `<path class="sk" d="${ft([[-3.6, -4], [-4.8, 1.6], [-4.6, 6], [-1.6, 7.6], [3.6, 7.4], [6.2, 5], [5, 0.6], [3.8, -4]])}"/>` : `<path class="so" d="${ft([[-5.8, 1], [-6.4, 6], [-3.6, 8.6], [4.6, 8.8], [8, 6.2], [6.4, 1]])}"/><path class="sn" d="${ft([[-4.2, -4], [-5.8, 1.4], [-5.6, 6], [-3, 7.2], [4, 7.4], [7.2, 5.4], [6, 0.8], [4.2, -4]])}"/>${back ? '' : `<path class="sw" d="M${q(-3, 1).map(f1).join(' ')}L${q(4, 1.4).map(f1).join(' ')}M${q(-3, -1.4).map(f1).join(' ')}L${q(3.6, -1).map(f1).join(' ')}"/>`}`
    const [a1, b1] = W(LO, LI)
    const leg = foot + `<path class="sk" d="${part(at, [1.72, 1.84, 1.93], [3.7, 3.2, 3.2], [3.7, 3.2, 3.2])}"/><path class="lg" d="${part(at, LK, a1, b1)}"/>${soften('sh', at, LK, d > 0 ? a1 : b1, d > 0 ? 1 : -1, 0.1, 0.85, 7)}${soften('hi', at, LK.slice(1, 9), LK.slice(1, 9).map((_, i) => 6 * [0.15, 0.7, 1, 1, 1, 0.95, 0.7, 0.15][i]), d > 0 ? -1 : 1, 0, 0.75, 5)}<g style="${gl}">${has('quad') && !back ? blob(at, 0.12, 0.92, 7.6) : ''}${has('post') && back ? blob(at, 0.14, 0.92, 7.4) : ''}${has('pant') && back ? blob(at, 1.08, 1.68, 6) : ''}${has('gluteo') && !back ? blob(at, -0.14, 0.3, 4.6, d > 0 ? 5.4 : -5.4) : ''}</g>`
    const ax = axis(sh, el, ha, 0.2), h = nrm(ha[0] - el[0], ha[1] - el[1]), m = [h[1], -h[0]], hp = (x, y) => [ha[0] + h[0] * x + m[0] * y * d, ha[1] + h[1] * x + m[1] * y * d], pt = (x, y) => hp(x, y).map(f1).join(' ')
    const grip = !!prop && !l.v
    const hand = grip ? `<path class="sk" d="${sm([hp(-2.4, 2.4), hp(1.4, 3.8), hp(5.6, 3.4), hp(6.8, 0), hp(5.6, -3.4), hp(1.4, -3.8), hp(-2.4, -2.4)])}"/><path class="fg" d="M${pt(6, 1.6)}L${pt(2.8, 1.6)}M${pt(6, -1)}L${pt(2.8, -1)}"/>` : `<path class="sk" d="${sm([[-2.4, 2.2], [1.4, 3.2], [6, 3], [10.8, 1.8], [11.8, 0], [10.6, -1.8], [6, -2.8], [1.4, -2.8], [-2.4, -2.2]].map(([x, y]) => hp(x, y)))}"/><path class="sk" d="${sm([[0, -1.4], [2.6, -3.8], [6.2, -4.8], [7, -3.6], [4, -1.6]].map(([x, y]) => hp(x, y)))}"/><path class="fg" d="M${pt(6.4, 1)}L${pt(10.8, 0.8)}M${pt(6.4, -0.8)}L${pt(10.6, -0.7)}"/>`
    const L = (x0, x1) => `M${pt(3, x0)}L${pt(3, x1)}`, e = (x, w) => `M${pt(3 - w, x)}L${pt(3 + w, x)}`
    const db = grip ? `<path class="hl" d="${L(-9, 9)}"/><path class="hp" d="${e(-10, 6)}${e(10, 6)}"/><path class="hp hp2" d="${e(-14.5, 3)}${e(14.5, 3)}"/>` : ''
    const [ao, ai] = W(AO, AI)
    const arm = (grip ? '' : hand) + `<path class="sk" d="${part(ax, AK, ao, ai)}"/>${soften('ss', ax, AK, d > 0 ? ao : ai, d > 0 ? 1 : -1, 0, 0.8, 6)}<g style="${gl}">${has('biceps') && !back ? blob(ax, 0.2, 0.9, 3.8) : ''}${has('triceps') && back ? blob(ax, 0.2, 0.9, 3.8) : ''}${has('ombro') ? blob(ax, -0.16, 0.42, 5) : ''}</g>` + db + (grip ? hand : '')
    return { leg, arm }
  }
  const at = (k) => {
    const i = 1 - k, x = i * i * H[0] + 2 * i * k * C[0] + k * k * S[0], y = i * i * H[1] + 2 * i * k * C[1] + k * k * S[1], d = nrm(2 * i * (C[0] - H[0]) + 2 * k * (S[0] - C[0]), 2 * i * (C[1] - H[1]) + 2 * k * (S[1] - C[1]))
    return [x, y, -d[1], d[0]]
  }
  const TK = [-0.1, 0.02, 0.16, 0.36, 0.54, 0.72, 0.88, 0.98], T = [12, 17.2, 16.8, 12, 13, 16, 17, 12]
  const neck = part((k) => { const a = [S[0] - u[0] * 4, S[1] - u[1] * 4], x = lerp(a, K, k), t = nrm(K[0] - a[0], K[1] - a[1]); return [x[0], x[1], -t[1], t[0]] }, [0, 0.25, 0.5, 0.7], [11, 5.4, 4.4, 4.8], [11, 5.4, 4.4, 4.8])
  const top = back ? [[0.46, 0.56, 0.7, 0.84, 0.92], [12.6, 13.2, 15.2, 14, 8]] : [[0.46, 0.56, 0.7, 0.8, 0.88], [12.6, 13.2, 15.4, 14.2, 10.6]]
  const strap = [-1, 1].map((d) => { const q = (k, w) => { const [x, y, a, b] = at(k); return `${f1(x + a * w * d)} ${f1(y + b * w * d)}` }; return `<path class="mv-strap" d="M${q(0.84, 9)}Q${q(0.94, 8.6)} ${q(1.02, 7.6)}"/>` }).join('')
  const w0 = at(0.32), band = `<path class="wb" d="M${f1(w0[0] + w0[2] * 11.6)} ${f1(w0[1] + w0[3] * 11.6)}L${f1(w0[0] - w0[2] * 11.6)} ${f1(w0[1] - w0[3] * 11.6)}"/>`
  const sideIn = (cl, ks, w, a, b, n) => soften(cl, at, ks, w, 1, a, b, n) + soften(cl, at, ks, w, -1, a, b, n)
  const torso = `<path class="sk" d="${neck}"/><path class="sk" d="${part(at, TK, T, T)}"/>${sideIn('ss', TK.slice(2), T.slice(2).map((x) => x * 0.98), -0.72, -0.96, 4)}<path class="tp" d="${part(at, top[0], top[1], top[1])}"/>${strap}<path class="tb" d="${part(at, [0.455, 0.49, 0.53], [12.5, 12.7, 13], [12.5, 12.7, 13])}"/>${back ? '' : `<path class="fg" d="M${at(0.44).slice(0, 2).map(f1).join(' ')}L${at(0.37).slice(0, 2).map(f1).join(' ')}"/>`}<path class="lg" d="${part(at, [-0.14, 0, 0.16, 0.34], [9, 17.4, 17, 12.2], [9, 17.4, 17, 12.2])}"/>${band}<g style="${gl}">${has('abdomen') && !back ? blob(at, 0.1, 0.62, 9.5) : ''}${has('peito') && !back ? blob(at, 0.62, 0.92, 12) : ''}${has('costas') && back ? blob(at, 0.46, 0.96, 12.5) : ''}${has('lombar') && back ? blob(at, 0.1, 0.46, 8) : ''}</g>`
  const R = limb(p.R, -1), L = limb(p.L ?? p.R, 1), B = [K[0] + u[0] * 7, K[1] + u[1] * 7]
  const hair = tail(back ? B : [B[0] + F[0] * 3, B[1] + F[1] * 3], back ? [F[0] * 0.5 - u[0], F[1] * 0.5 - u[1]] : nrm(F[0] + u[0] * 0.6, F[1] + u[1] * 0.6), o.lag?.[0] ?? 0, o.lag?.[1] ?? 0, o.top ? [-u[0], -u[1]] : undefined)
  const hd2 = back ? nape(K, p.t + p.n) + hair : face(K, p.t + p.n, o)
  // a perna que cruza por trás é desenhada primeiro
  const behind = !o.top && Math.abs(p.t) < 50 && (p.L ?? p.R).p[1] < p.R.p[1] - 3
  const glu = back && has('gluteo') ? `<g style="${gl}">${blob((k) => { const q = at(k); return [q[0] - q[2] * 8, q[1] - q[3] * 8, q[2], q[3]] }, -0.12, 0.24, 6)}${blob((k) => { const q = at(k); return [q[0] + q[2] * 8, q[1] + q[3] * 8, q[2], q[3]] }, -0.12, 0.24, 6)}</g>` : ''
  // de quatro, vista de trás: as pernas ficam na frente de tudo
  if (o.hind) return `${R.arm + L.arm}${hd2}${torso}${glu}${dot('lg', H, 8)}${R.leg + L.leg}`
  return `${back ? '' : hair}${behind ? L.leg + R.leg : R.leg + L.leg}${o.armsBack ? R.arm + L.arm : ''}${torso}${glu}${dot('lg', H, 6)}${o.short ? '' : hd2}${o.armsBack ? '' : R.arm + L.arm}${o.short ? hd2 : ''}`
}
