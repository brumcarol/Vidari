/**
 * A boneca dos exercícios (28/12), aprovada na prévia: de perfil, com rosto, rabo de cavalo ondulado que cai pelo peso,
 * roupa de academia e o músculo que trabalha em rosa. Uma pose guarda só o quadril, a inclinação do tronco, a curva da
 * coluna, a cabeça, as mãos e os pés; joelhos e cotovelos saem da conta. Os tipos ficam em figure.d.ts.
 */
import { drawFront } from './front.js'

const HD = 24;
const LEN = { t: 56, u: 29, a: 27, q: 44, s: 42 };
const ik = (a, b, l1, l2, s2) => {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const D = Math.min(d, l1 + l2 - 0.4);
  if (D < d) {
    dx *= D / d;
    dy *= D / d;
    d = D;
  }
  const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), ux = dx / d, uy = dy / d;
  return [[a[0] + ux * m + uy * h * s2, a[1] + uy * m - ux * h * s2], [a[0] + dx, a[1] + dy]];
};
const f1 = (n) => n.toFixed(1);
const sm = (p) => {
  const n = p.length;
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n];
    d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`;
  }
  return d + "Z";
};
const part = (at, ks, fr, bk) => {
  const F = [], B = [];
  ks.forEach((k, i) => {
    const [x, y, fx, fy] = at(k);
    F.push([x + fx * fr[i], y + fy * fr[i]]);
    B.unshift([x - fx * bk[i], y - fy * bk[i]]);
  });
  return sm([...F, ...B]);
};
/** O braço (31/12): quase esticado, estica de vez (sem fingir uma curva), e o cotovelo não passa do chão. `w` encurta o braço que vem para quem olha. */
const armIk = (a, b, side, w = 1) => {
  const R = (LEN.u + LEN.a) * w, x = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / R), t = Math.max(0, (x - 0.8) / 0.2);
  const g = x > 0.8 ? 0.8 + 0.2 * (1 - (1 - t) ** 2.2) : x, z = (w * x) / g, [el, ha] = ik(a, b, LEN.u * z, LEN.a * z, side);
  if (el[1] > 196 && a[1] < 196) el[1] = 196;
  return [el, ha];
};
/** A perna: quase esticada, estica de vez. */
const legIk = (a, b, q, s2, side) => {
  const x = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / (q + s2)), t = Math.max(0, (x - 0.88) / 0.12), z = x > 0.88 ? x / (0.88 + 0.12 * (1 - (1 - t) ** 2)) : 1;
  return ik(a, b, q * z, s2 * z, side);
};
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const nrm = (x, y) => {
  const d = Math.hypot(x, y) || 1;
  return [x / d, y / d];
};
const dot = (cl, p, r) => `<circle class="${cl}" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}"/>`;
function axis(a, b, c, round = 0.2) {
  const p = lerp(b, a, round), q = lerp(b, c, round);
  return (k) => {
    let x, t;
    if (k < 1 - round) {
      x = lerp(a, b, k);
      t = [b[0] - a[0], b[1] - a[1]];
    } else if (k > 1 + round) {
      x = lerp(b, c, k - 1);
      t = [c[0] - b[0], c[1] - b[1]];
    } else {
      const u = (k - 1 + round) / (2 * round);
      x = lerp(lerp(p, b, u), lerp(b, q, u), u);
      t = [(b[0] - p[0]) * (1 - u) + (q[0] - b[0]) * u, (b[1] - p[1]) * (1 - u) + (q[1] - b[1]) * u];
    }
    const n = nrm(t[0], t[1]);
    return [x[0], x[1], n[1], -n[0]];
  };
}
const soften = (cl, at, ks, w, side, from, to, n = 4) => Array.from({ length: n }, (_, i) => {
  const e = from + (to - from) * i / (n - 1), out = w.map((x) => x * 0.99), inn = w.map((x) => -x * e);
  return `<path class="${cl}" d="${side > 0 ? part(at, ks, out, inn) : part(at, ks, inn, out)}"/>`;
}).join("");
const glow = (at, k0, k1, side, w, inn = 1.5) => {
  const c = (k0 + k1) / 2, h = (k1 - k0) / 2;
  return [1, 0.92, 0.84, 0.75, 0.66, 0.56, 0.45, 0.33].map((z) => {
    const ks = [-1, -0.7, -0.25, 0.25, 0.7, 1].map((k) => c + h * k * (0.55 + 0.45 * z)), out = [0.42, 0.8, 0.97, 0.95, 0.72, 0.36].map((x) => x * w * (0.35 + 0.65 * z)), i = [0, 1, 1.5, 1.4, 0.8, 0].map((x) => x * inn * z - (1 - z) * w * 0.42);
    return `<path class="mu" d="${side > 0 ? part(at, ks, out, i) : part(at, ks, i, out)}"/>`;
  }).join("");
};
const LEG_K = [0, 0.14, 0.34, 0.58, 0.82, 1, 1.12, 1.3, 1.52, 1.76, 1.97];
const LEG_F = [6.2, 9.4, 11.2, 10.5, 8.1, 7.3, 6.3, 5.6, 4.9, 3.9, 3.4];
const LEG_B = [10.6, 11.6, 10.3, 8.4, 6.2, 5.5, 6.9, 8.8, 7.2, 4.1, 3.3];
const ARM_K = [-0.1, 0.1, 0.36, 0.7, 1, 1.16, 1.4, 1.72, 1.97];
const ARM_F = [4.4, 6, 5.5, 4.4, 3.8, 4.2, 3.7, 2.7, 2.2];
const ARM_B = [4.4, 5.9, 5.3, 4.2, 3.6, 3.8, 3.4, 2.5, 2.1];
// O rosto de perfil (desenhado 10 vezes maior) e o rabo de cavalo ondulado, que cai pelo peso.
const DEFS = `<linearGradient id="bnS" gradientUnits="userSpaceOnUse" x1="110" y1="-60" x2="-40" y2="90"><stop offset="0" stop-color="#f8cfb3"/><stop offset=".55" stop-color="#efbd9e"/><stop offset="1" stop-color="#d9987c"/></linearGradient><linearGradient id="bnH" gradientUnits="userSpaceOnUse" x1="20" y1="-150" x2="-70" y2="90"><stop offset="0" stop-color="#8a5640"/><stop offset=".4" stop-color="#5f3829"/><stop offset="1" stop-color="#3b2019"/></linearGradient><radialGradient id="bnB"><stop offset="0" stop-color="#f0788a" stop-opacity=".5"/><stop offset="1" stop-color="#f0788a" stop-opacity="0"/></radialGradient><radialGradient id="bnI" cx=".5" cy=".65" r=".6"><stop offset="0" stop-color="#a8683f"/><stop offset=".7" stop-color="#5e3320"/><stop offset="1" stop-color="#3a1d14"/></radialGradient>`;
const HS = 0.118;
function tail(B, dir, lx, ly, fall) {
  // a linha do cabelo: sai da cabeça e vai virando para o chão
  const n = 11, st = 4.6, pts = [B];
  let a = Math.atan2(dir[1], dir[0]);
  for (let i = 1; i < n; i++) {
    let d = (fall ? Math.atan2(fall[1], fall[0]) : Math.PI / 2) - a;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    a += d * Math.min(0.62, 0.2 + i * 0.09);
    const p = pts[i - 1], k = i / n;
    let x = p[0] + Math.cos(a) * st - lx * 0.34 * k, y = p[1] + Math.sin(a) * st - ly * 0.2 * k;
    if (y > 199 && !fall) { x += (Math.cos(a) >= 0 ? 1 : -1) * Math.min(st, y - 199); y = 199; }
    pts.push([x, y]);
  }
  const at = (k) => {
    const f = Math.min(n - 1.001, k * (n - 1)), i = Math.floor(f), p = lerp(pts[i], pts[i + 1], f - i), q = pts[Math.max(0, i - 1)], e = pts[Math.min(n - 1, i + 2)], t = nrm(e[0] - q[0], e[1] - q[1]), w = Math.sin(k * 8.6 + 0.5) * 2.3 * Math.min(1, k * 2.4);
    return [p[0] - t[1] * w, p[1] + t[0] * w, -t[1], t[0]];
  };
  const K = [0, 0.08, 0.2, 0.36, 0.52, 0.68, 0.84, 0.95, 1], lock = (cl, off, w, end) => `<path class="${cl}" d="${part(at, K.map((k) => k * end), K.map((k, i) => off * Math.sin(Math.min(1, k * 3) * 1.57) * (1 - k * 0.5) + w * [0.3, 0.72, 1, 1.08, 1.02, 0.86, 0.6, 0.3, 0.04][i]), K.map((k, i) => -off * Math.sin(Math.min(1, k * 3) * 1.57) * (1 - k * 0.5) + w * [0.3, 0.72, 1, 1.08, 1.02, 0.86, 0.6, 0.3, 0.04][i]))}"/>`;
  return lock("t1", -2.4, 4.6, 0.92) + lock("t1", 2.6, 4.2, 0.86) + lock("t2", 0.4, 5.2, 1) + lock("t3", 2.4, 1.7, 0.84) + lock("t4", -1.6, 1.3, 0.9) + lock("t5", 1, 0.7, 0.8) + lock("t1", -3.6, 0.6, 0.86);
}
function head(K, a, o = {}) {
  const g = a * Math.PI / 180, W = (x, y) => [K[0] + (x * Math.cos(g) - y * Math.sin(g)) * HS, K[1] + (x * Math.sin(g) + y * Math.cos(g)) * HS];
  const B = W(-112, -92), T = W(-190, -128), bl = o.blink ?? 0, up = -20 + 24 * bl;
  const eye = bl > 0.85 ? `<path d="M52 2Q72 12 90 1" fill="none" stroke="#2c1512" stroke-width="5" stroke-linecap="round"/>` : `<path d="M54 1Q66 ${up - 6} 91 ${up + 7}Q95 -2 88 10Q70 15 54 1Z" fill="#fff"/><clipPath id="bnE"><path d="M54 1Q66 ${up - 6} 91 ${up + 7}Q95 -2 88 10Q70 15 54 1Z"/></clipPath><g clip-path="url(#bnE)"><ellipse cx="78" cy="-3" rx="11" ry="15" fill="url(#bnI)"/><ellipse cx="80" cy="-3" rx="5" ry="8" fill="#1d0d0a"/><circle cx="82.500" cy="-9" r="3.400" fill="#fff"/><circle cx="75" cy="4" r="1.700" fill="#fff" opacity=".8"/><path d="M54 1Q66 ${up - 6} 91 ${up + 7}L91 ${up + 11}Q68 ${up} 54 1Z" fill="#5b2f2a" opacity=".3"/></g><path d="M94 ${up + 8}C84 ${up - 6} 64 ${up - 6} 51 0C46 1 42 -3 38 -9C42 -4 46 -5 50 -8C64 ${up - 14} 86 ${up - 13} 94 ${up + 8}Z" fill="#2c1512"/><path d="M58 ${up - 9}Q72 ${up - 20} 90 ${up - 7}" fill="none" stroke="#b06a55" stroke-width="2.200" stroke-linecap="round" opacity=".7"/><path d="M58 5Q72 16 86 11" fill="none" stroke="#7a4337" stroke-width="1.800" stroke-linecap="round" opacity=".6"/>`;
  return `${tail(B, nrm(T[0] - B[0], T[1] - B[1]), o.lag?.[0] ?? 0, o.lag?.[1] ?? 0)}<g transform="translate(${f1(K[0])} ${f1(K[1])}) rotate(${f1(a)}) scale(${HS})">
<path d="M40 -122C76 -112 95 -84 97 -56C98 -44 93 -34 95 -24C98 -10 112 2 119 13C123 20 118 26 106 27C103 31 104 35 106 38C114 40 118 46 113 51C109 54 107 54 106 55C113 58 114 65 107 69C101 72 100 75 102 81C105 92 97 104 82 107C58 111 22 98 -4 78C-20 70 -50 60 -60 40L-70 -60Z" fill="url(#bnS)"/>
<path d="M82 107C58 111 22 98 -4 78C-12 66 -16 50 -14 36C2 70 44 94 82 107Z" fill="#b8674f" opacity=".28"/>
<path d="M117 21C113 27 107 25 104 22" fill="none" stroke="#b56a55" stroke-width="2.600" stroke-linecap="round" opacity=".8"/><path d="M100 -20C103 -8 110 2 116 11" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".35"/>
<ellipse cx="60" cy="36" rx="30" ry="21" fill="url(#bnB)"/>
<path d="M107 39C114 41 117 46 113 50C106 52 96 51 87 47C94 45 100 41 107 39Z" fill="#cf5d73"/><path d="M87 47C96 52 106 52 112 51C114 58 112 65 106 67C98 67 92 58 87 47Z" fill="#e47f91"/><path d="M85 45C95 52 105 52 113 50.500" fill="none" stroke="#97384c" stroke-width="2.200" stroke-linecap="round"/><path d="M103 57Q108 57 109 60" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round" opacity=".55"/>
${eye}
<path d="M95 -47C84 -58 66 -61 47 -47C64 -53 80 -50 94 -42Z" fill="#5a3327"/>
<path d="M66 -108C80 -100 60 -84 44 -66C28 -48 22 -30 14 -14C6 -4 -2 -6 -10 -8C-26 -8 -32 8 -28 24C-26 40 -30 60 -46 78C-60 74 -84 56 -100 26C-122 -14 -126 -70 -98 -108C-66 -150 10 -154 46 -132C58 -126 66 -118 66 -108Z" fill="url(#bnH)"/>
<g fill="none" stroke-linecap="round"><path d="M58 -112C10 -126 -50 -124 -104 -92" stroke="#b57d5f" stroke-width="7" opacity=".5"/><path d="M50 -92C10 -110 -50 -110 -106 -88" stroke="#a36b50" stroke-width="4" opacity=".55"/><path d="M34 -66C0 -88 -54 -98 -108 -86" stroke="#2f1712" stroke-width="3.500" opacity=".45"/><path d="M16 -28C-10 -62 -60 -84 -110 -84" stroke="#a36b50" stroke-width="4" opacity=".4"/><path d="M-30 6C-46 -30 -76 -66 -112 -80" stroke="#2f1712" stroke-width="3.500" opacity=".5"/><path d="M-32 40C-56 4 -86 -40 -114 -76" stroke="#8d5a43" stroke-width="4" opacity=".45"/><path d="M-48 70C-78 34 -104 -20 -116 -72" stroke="#2f1712" stroke-width="3" opacity=".4"/></g>
<path d="M-26 2C-14 -14 8 -8 5 10C3 24 -6 28 -8 38C-12 46 -24 42 -26 30C-27 20 -30 12 -26 2Z" fill="#eeb998"/><path d="M-18 6C-8 -2 0 4 -4 14C-8 18 -12 20 -10 28" fill="none" stroke="#b8705a" stroke-width="3" stroke-linecap="round" opacity=".75"/><circle cx="-13" cy="47" r="4.600" fill="#fff"/><circle cx="-14.500" cy="45.500" r="1.800" fill="#e8dcf6"/>
<path d="M44 -78C24 -58 8 -30 14 0C17 16 28 24 23 42C20 54 12 58 14 68C6 60 8 50 13 40C18 26 4 18 1 2C-3 -28 18 -60 44 -78Z" fill="#6b4030"/><path d="M34 -64C18 -44 6 -20 10 2C13 18 23 26 19 40" fill="none" stroke="#a36b50" stroke-width="2.600" stroke-linecap="round" opacity=".7"/>
<path d="M-98 -118C-120 -122 -136 -98 -128 -74C-122 -62 -104 -62 -98 -74C-90 -90 -88 -110 -98 -118Z" fill="#f08bb0"/><path d="M-104 -112C-116 -106 -122 -92 -118 -78" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".45"/></g>`;
}
function draw(p, M, prop, o = {}) {
  if (o.view) return drawFront(p, M, prop, o);
  const has = (x) => M.includes(x), H = p.h, r = p.t * Math.PI / 180, u = [Math.sin(r), -Math.cos(r)], F = [-u[1], u[0]], gl = `opacity:${o.g ?? 1}`;
  const S = [H[0] + u[0] * LEN.t, H[1] + u[1] * LEN.t], C = [(H[0] + S[0]) / 2 - F[0] * p.c, (H[1] + S[1]) / 2 - F[1] * p.c];
  const nr = (p.t + p.n) * Math.PI / 180, K = [S[0] + Math.sin(nr) * HD + Math.cos(nr) * 2.4, S[1] - Math.cos(nr) * HD + Math.sin(nr) * 2.4];
  const limb = (l, far) => {
    const z = l.z ?? 1, [kn, an] = legIk(H, l.p, LEN.q * z * (l.q ?? 1), LEN.s * z, l.k ?? 1), [el, ha] = armIk(S, l.m, l.e ?? -1, l.w), fr = (l.f ?? 0) * Math.PI / 180, c = Math.cos(fr), s2 = Math.sin(fr);
    const at2 = axis(H, kn, an), ft = (pts) => sm(pts.map(([x, y]) => [an[0] + x * c - y * s2, an[1] + x * s2 + y * c]));
    const pt = (x, y) => `${f1(an[0] + x * c - y * s2)} ${f1(an[1] + x * s2 + y * c)}`;
    const foot = o.bare ? `<path class="sk" d="${ft([[-3.4, -4], [-5.4, 2.8], [-3.6, 7], [5.6, 6.2], [13, 7.2], [16.2, 5.6], [9.8, 1.4], [3.4, -4.4]])}"/>` : `<path class="so" d="M${pt(-7, 3.6)}C${pt(-7.8, 6)} ${pt(-7.4, 8)} ${pt(-5.6, 8.1)}L${pt(12.4, 8.1)}C${pt(16.4, 8.1)} ${pt(19, 7.2)} ${pt(18.6, 4.8)}Z"/><path class="sn" d="M${pt(-4.4, -3.6)}C${pt(-6.4, -3.4)} ${pt(-7.6, 1.4)} ${pt(-7.2, 5.2)}L${pt(3, 6.2)}L${pt(12, 6.3)}C${pt(16, 6.4)} ${pt(18.8, 6.2)} ${pt(18.4, 4.2)}C${pt(17.8, 1.4)} ${pt(12.6, 0.8)} ${pt(9.4, -0.6)}C${pt(7, -1.8)} ${pt(5.2, -4)} ${pt(4, -4.4)}C${pt(1.6, -3)} ${pt(-2, -2.6)} ${pt(-4.4, -3.6)}Z"/><path class="ss2" d="M${pt(-7.2, 5.2)}C${pt(-7.4, 2.4)} ${pt(-6.8, 0)} ${pt(-6, -1.8)}C${pt(-4, 1)} ${pt(-3.4, 3.4)} ${pt(-3.4, 5.6)}Z"/><path class="sw" d="M${pt(-2.6, 4.4)}C${pt(1, 4.6)} ${pt(4.4, 3)} ${pt(6.2, 0.2)}"/><path class="sl" d="M${pt(5.2, -2.6)}L${pt(7.8, -3)}M${pt(7.4, -1)}L${pt(9.8, -1.6)}M${pt(9.8, 0.2)}L${pt(11.8, -0.6)}"/>`;
    const leg = foot + `<path class="sk" d="${part(at2, [1.74, 1.84, 1.93, 2.04], [3.7, 3.2, 3.2, 3.5], [3.8, 3.2, 3.1, 3.7])}"/>${soften("ss", at2, [1.74, 1.84, 1.93, 2.0], [3.8, 3.2, 3.1, 3.4], -1, -0.2, 0.7, 5)}<path class="lg" d="${part(at2, LEG_K.slice(0, 10), LEG_F, LEG_B)}"/>${soften("sh", at2, LEG_K.slice(0, 10), LEG_B.slice(0, 10), -1, 0, 0.85, 7)}${soften("hi", at2, LEG_K.slice(1, 9), LEG_F.slice(1, 9).map((x, i) => x * 0.8 * [0.15, 0.7, 1, 1, 1, 0.95, 0.7, 0.15][i]), 1, -0.3, 0.75, 6)}` + (far ? "" : `<g style="${gl}">${has("quad") ? glow(at2, 0.1, 0.92, 1, 9.8) : ""}${has("post") ? glow(at2, 0.14, 0.92, -1, 9) : ""}${has("pant") ? glow(at2, 1.08, 1.7, -1, 7.6) : ""}</g>`);
    const ax = axis(S, el, ha, 0.2), h = nrm(ha[0] - el[0], ha[1] - el[1]), n = [h[1], -h[0]], hp = (x, y) => [ha[0] + h[0] * x + n[0] * y, ha[1] + h[1] * x + n[1] * y];
    const has1 = l.v ? undefined : prop, grip = has1 || (o.cable && !l.v), down = !grip && ha[1] > 188 && h[1] > 0.35, sd = Math.sign(F[0]) || 1;
    const fl = (x, y) => [ha[0] + x * sd, ha[1] + y], hq = down ? fl : (x, y) => hp(x, y * (l.e ?? -1) * -1), qs = (a) => sm(a.map(([x, y]) => hq(x, y))), q1 = ([x, y]) => { const w = hq(x, y); return `${f1(w[0])} ${f1(w[1])}`; };
    const hand = grip ? `<path class="sk" d="${sm([hp(-2.4, 2.2), hp(1, 4), hp(5, 4.2), hp(7, 1.6), hp(6.4, -2.6), hp(2, -3.6), hp(-2.4, -2.2)])}"/><path class="fg" d="M${hp(6.6, 1.8).map(f1).join(" ")}L${hp(3, 1.9).map(f1).join(" ")}M${hp(6.6, 0).map(f1).join(" ")}L${hp(3, 0).map(f1).join(" ")}"/>` : down ? `<path class="sk" d="${qs([[-3, -1.6], [-3.4, 2], [-2, 4.2], [4, 4.4], [9.6, 4.6], [11, 3.6], [6.8, 1.6], [2.8, -1.6]])}"/><path class="fg" d="M${q1([4.8, 3])}L${q1([9.6, 3.7])}"/>` : `<path class="sk" d="${qs([[-2.4, 2], [1, 2.9], [4.4, 2.8], [8, 2.1], [11.4, 1.5], [12.2, 0.3], [10.6, -0.9], [6.8, -2], [2.6, -2.7], [-2.4, -2]])}"/><path class="sk" d="${qs([[0, 1.6], [2.4, 3.6], [5.2, 5], [6.6, 4.5], [5.6, 3], [3.4, 1.2]])}"/><path class="fg" d="M${q1([6.2, 0.7])}L${q1([11, 0.5])}M${q1([6, -0.7])}L${q1([10, -0.5])}"/>`;
    const wt = hp(3, 0.4);
    const weight = prop === "barra" && !far ? `<circle class="hw" cx="${f1(wt[0])}" cy="${f1(wt[1])}" r="14"/><circle class="hw2" cx="${f1(wt[0])}" cy="${f1(wt[1])}" r="9.4"/><circle class="hc" cx="${f1(wt[0])}" cy="${f1(wt[1])}" r="3.6"/>` : "";
    const hx = has1 === "martelo" ? [-h[1], h[0]] : [1, 0], hy = [-hx[1], hx[0]], D = (x, y) => `${f1(wt[0] + hx[0] * x + hy[0] * y)} ${f1(wt[1] + hx[1] * x + hy[1] * y)}`;
    const db = has1 === "martelo" ? `<path class="hl" d="M${D(-9, 0)}L${D(9, 0)}"/><path class="hp" d="M${D(-10, -6)}L${D(-10, 6)}M${D(10, -6)}L${D(10, 6)}"/><path class="hp hp2" d="M${D(-14.5, -3)}L${D(-14.5, 3)}M${D(14.5, -3)}L${D(14.5, 3)}"/>` : has1 === "halter" ? `<path class="hl" d="M${f1(wt[0] - 9)} ${f1(wt[1] + 1)}h18"/><path class="hp" d="M${f1(wt[0] - 10)} ${f1(wt[1] - 5)}v12M${f1(wt[0] + 10)} ${f1(wt[1] - 5)}v12"/><path class="hp hp2" d="M${f1(wt[0] - 14.5)} ${f1(wt[1] - 2)}v6M${f1(wt[0] + 14.5)} ${f1(wt[1] - 2)}v6"/>` : "";
    const arm = (o.cable && !far ? `<path class="cb" d="M${o.cable.join(" ")}L${f1(wt[0])} ${f1(wt[1])}"/>` : "") + (grip ? "" : hand) + `<path class="sk" d="${part(ax, ARM_K, ARM_F, ARM_B)}"/>${soften("ss", ax, ARM_K, ARM_B, -1, -0.1, 0.8, 7)}${soften("hs2", ax, ARM_K.slice(1, 8), ARM_F.slice(1, 8).map((x, i) => x * 0.75 * [0.15, 0.75, 1, 1, 0.9, 0.7, 0.15][i]), 1, -0.5, 0.7, 8)}` + (far ? "" : `<g style="${gl}">${has("biceps") ? glow(ax, 0.12, 0.94, 1, 5.2, 1) : ""}${has("triceps") ? glow(ax, 0.1, 0.94, -1, 5, 1) : ""}${has("ombro") ? glow(ax, -0.14, 0.42, 1, 5.8, 3.4) : ""}</g>`) + weight + db + (prop !== "barra" && grip ? hand : "");
    return { leg, arm };
  };
  const L = limb(p.L ?? p.R, true), R = limb(p.R, false);
  const at = (k) => {
    const i = 1 - k, x = i * i * H[0] + 2 * i * k * C[0] + k * k * S[0], y = i * i * H[1] + 2 * i * k * C[1] + k * k * S[1], d = nrm(2 * i * (C[0] - H[0]) + 2 * k * (S[0] - C[0]), 2 * i * (C[1] - H[1]) + 2 * k * (S[1] - C[1]));
    return [x, y, -d[1], d[0]];
  };
  const TK = [-0.12, 0, 0.16, 0.36, 0.56, 0.74, 0.9, 1.02], TF = [3.4, 7.6, 8.8, 6.8, 8, 11.6, 9, 4.6], TB = [9, 12.8, 11.2, 6.7, 7.3, 8.6, 6.8, 3.8];
  const neck = part((k) => {
    const a = [S[0] - u[0] * 4, S[1] - u[1] * 4], b = [K[0] - Math.cos(nr) * 3, K[1] - Math.sin(nr) * 3], x = lerp(a, b, k), t = nrm(b[0] - a[0], b[1] - a[1]);
    return [x[0], x[1], -t[1], t[0]];
  }, [0, 0.3, 0.6, 0.9], [7, 4.6, 3.8, 4.2], [7.2, 5.2, 4.3, 4.8]);
  const wa = at(0.31), band = `<path class="wb" d="M${f1(wa[0] + wa[2] * 5.9)} ${f1(wa[1] + wa[3] * 5.9)}L${f1(wa[0] - wa[2] * 5.7)} ${f1(wa[1] - wa[3] * 5.7)}"/>`;
  const torso = `<path class="sk" d="${neck}"/><path class="sk" d="${part(at, TK, TF, TB)}"/><path class="tp" d="${part(at, [0.47, 0.56, 0.68, 0.8, 0.9, 1.03], [7.6, 8.6, 11.6, 11.5, 7.6, 1.6], [7, 7.6, 8.8, 8.6, 6, 2.6])}"/><path class="tb" d="${part(at, [0.465, 0.5, 0.54], [7.4, 7.9, 8.4], [6.9, 7.2, 7.5])}"/>${soften("sh", at, [0.47, 0.56, 0.68, 0.8, 0.9, 1], [6.9, 7.5, 8.7, 8.5, 6, 2.4], -1, 0, 0.8, 7)}${soften("hi", at, [0.5, 0.6, 0.7, 0.8, 0.88], [4, 8, 10.4, 10, 6], 1, -0.2, 0.6, 5)}<path class="lg" d="${part(at, [-0.12, 0, 0.16, 0.33], [6, 9.2, 9.3, 7.2], [9.4, 13, 11.4, 7])}"/>${band}` + soften("ss", at, [0.34, 0.44, 0.56, 0.74, 0.9, 1], [6.4, 6.6, 7.2, 8.8, 7.6, 4], -1, -0.1, 0.7) + soften("sh", at, [-0.1, 0, 0.16, 0.32], [9.4, 13, 11.4, 7], -1, 0.05, 0.8, 7) + `<g style="${gl}">${has("peito") ? glow(at, 0.54, 0.95, 1, 11) : ""}${has("costas") ? glow(at, 0.4, 0.97, -1, 9) : ""}${has("abdomen") ? glow(at, 0.18, 0.62, 1, 8.8, 2) : ""}${has("lombar") ? glow(at, 0.1, 0.5, -1, 8.6, 2) : ""}</g>`;
  const g = [H[0] - F[0] * 4.8 - u[0] * 1.5, H[1] - F[1] * 4.8 - u[1] * 1.5];
  const up = (p.R.m[0] - S[0]) * (K[0] - S[0]) + (p.R.m[1] - S[1]) * (K[1] - S[1]) > 26 * 30;
  const glu = has("gluteo") ? `<g style="${gl}">${[1, 0.92, 0.84, 0.75, 0.66, 0.56, 0.45, 0.33].map((z) => `<ellipse class="mu" cx="${f1(g[0])}" cy="${f1(g[1])}" rx="${f1(7 * z)}" ry="${f1(9.4 * z)}" transform="rotate(${f1(p.t)} ${f1(g[0])} ${f1(g[1])})"/>`).join("")}</g>` : "";
  return `<g class="far">${L.arm}${L.leg}</g>${torso}${up ? R.arm : ""}${head(K, p.t + p.n, o)}${dot("lg", [H[0] - F[0] * 1.6, H[1] - F[1] * 1.6], 11.2)}${R.leg}${glu}${up ? "" : R.arm}`;
}
const mixN = (a, b, k) => a + (b - a) * k;
const soft = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const late = (k, d) => soft(Math.max(0, Math.min(1, (k - d) / (1 - d))));
const arc = (a, b, ja, jb, j, k) => {
  const line = lerp(a, b, k);
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 7) return line;
  const va = [a[0] - ja[0], a[1] - ja[1]], vb = [b[0] - jb[0], b[1] - jb[1]], ra = Math.hypot(...va), rb = Math.hypot(...vb), t = Math.atan2(va[1], va[0]);
  let d = Math.atan2(vb[1], vb[0]) - t;
  d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
  // perna esticada nas duas pontas continua esticada no meio do caminho
  const w = Math.min(ra, rb) > 77 ? 1 : Math.max(0, 1 - Math.abs(d) / 2.6) * 0.8, r = mixN(ra, rb, k);
  return lerp(line, [j[0] + Math.cos(t + d * k) * r, j[1] + Math.sin(t + d * k) * r], w);
};
/**
 * O caminho da mão (31/12): gira em volta do ombro, sempre pela frente do corpo (de perfil) ou pelo lado (de frente),
 * como um braço de verdade. Antes ia em linha reta e, do alto para baixo, passava por dentro do ombro e do rosto.
 */
const swing = (a, b, A, B, O, k) => {
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 7) return lerp(a, b, k);
  const polar = (m, J) => { const x = m[0] - J.s[0], y = m[1] - J.s[1]; let g = Math.atan2(x * J.f[0] + y * J.f[1], -(x * J.u[0] + y * J.u[1])); if (g < -1.75) g += 2 * Math.PI; return [g, Math.hypot(x, y)]; };
  const [ga, ra] = polar(a, A), [gb, rb] = polar(b, B), g = mixN(ga, gb, k), r = mixN(ra, rb, k), s = Math.sin(g) * r, c = -Math.cos(g) * r;
  const turn = [O.s[0] + O.f[0] * s + O.u[0] * c, O.s[1] + O.f[1] * s + O.u[1] * c];
  // gestos curtos continuam quase retos: é assim que se empurra e se puxa um peso
  const x = Math.max(0, Math.min(1, (Math.abs(ga - gb) - 0.35) / 0.6)), out = lerp(arc(a, b, A.s, B.s, O.s, k), turn, x * x * (3 - 2 * x));
  return [out[0], Math.min(out[1], Math.max(196, a[1], b[1]))];
};
/** O ombro e os eixos do tronco; de frente, cada braço tem o seu ombro e “para a frente” vira “para fora”. */
const jointOf = (p, side, look) => {
  const r = p.t * Math.PI / 180, u = [Math.sin(r), -Math.cos(r)], F = [-u[1], u[0]], tl = LEN.t * (look?.short ?? 1), S = [p.h[0] + u[0] * tl, p.h[1] + u[1] * tl];
  return look?.view ? { s: [S[0] + F[0] * 15.5 * side - u[0] * 3, S[1] + F[1] * 15.5 * side - u[1] * 3], u, f: [F[0] * side, F[1] * side] } : { s: S, u, f: F };
};
const mix = (a, b, k, look) => {
  const kh = soft(k), kt = late(k, 0.04), kn = late(k, 0.12), km = late(k, 0.07);
  const o = { h: lerp(a.h, b.h, kh), t: mixN(a.t, b.t, kt), c: mixN(a.c, b.c, kn), n: mixN(a.n, b.n, kn) };
  const floor = (p) => p[1] > 186;
  const limb = (x, y, d, side) => {
    const m = late(k, 0.07 + d), g = floor(x.p) && floor(y.p);
    return { m: floor(x.m) && floor(y.m) ? lerp(x.m, y.m, km) : swing(x.m, y.m, jointOf(a, side, look), jointOf(b, side, look), jointOf(o, side, look), m), p: g ? lerp(x.p, y.p, kh) : arc(x.p, y.p, a.h, b.h, o.h, late(k, 0.03 + d)), f: mixN(x.f ?? 0, y.f ?? 0, late(k, 0.1)), k: mixN(x.k ?? 1, y.k ?? 1, kh), e: mixN(x.e ?? -1, y.e ?? -1, km), z: mixN(x.z ?? 1, y.z ?? 1, kh), q: mixN(x.q ?? 1, y.q ?? 1, kh), w: mixN(x.w ?? 1, y.w ?? 1, km), v: x.v };
  };
  return { ...o, R: limb(a.R, b.R, 0, -1), L: limb(a.L ?? a.R, b.L ?? b.R, a.L || b.L ? 0.03 : 0, 1) };
};
const shoulder = (p) => [p.h[0] + Math.sin(p.t * Math.PI / 180) * LEN.t, p.h[1] - Math.cos(p.t * Math.PI / 180) * LEN.t];
const headAt = (p) => [shoulder(p)[0] + Math.sin((p.t + p.n) * Math.PI / 180) * HD, shoulder(p)[1] - Math.cos((p.t + p.n) * Math.PI / 180) * HD];
const joint = (p, k) => k === "m" ? p.R.m : k === "p" ? p.R.p : k === "s" ? shoulder(p) : k === "c" ? [(p.h[0] + shoulder(p)[0]) / 2 - p.c * 0.9 * Math.cos(p.t * Math.PI / 180), (p.h[1] + shoulder(p)[1]) / 2 - p.c * 0.9 * Math.sin(p.t * Math.PI / 180) - 10] : p.h;
function trail(a, b, key, off) {
  const P2 = Array.from({ length: 9 }, (_, i) => {
    const q = joint(mix(a, b, i / 8), key);
    return [q[0] + off[0], q[1] + off[1]];
  });
  const e = P2[8];
  const z = P2[6];
  const n = Math.atan2(e[1] - z[1], e[0] - z[0]);
  const h = (t) => `${f1(e[0] - Math.cos(n + t) * 8)} ${f1(e[1] - Math.sin(n + t) * 8)}`;
  return { path: `M${P2.map((q) => `${f1(q[0])} ${f1(q[1])}`).join("L")}`, head: `M${h(0.55)}L${f1(e[0])} ${f1(e[1])}L${h(-0.55)}` };
}

// ---------- movimento natural ----------
// Andar, correr e pedalar não param entre uma pose e outra: cada pé segue o caminho dele, contínuo.
const GAIT = {
  caminhada: { ms: 1250, hip: (p) => [150 + Math.sin(p * 12.566 + 0.6) * 0.8, 111.6 + Math.cos(p * 12.566) * 1.7], t: 2.5, sw: [26, 20, 49, 53], ks: [0, 0.08, 0.25, 0.42, 0.54, 0.63, 0.76, 0.89], x: [28, 24, 6, -12, -23, -25, -4, 19], y: [189, 194, 194, 193.5, 187, 179, 177, 184], f: [-18, 0, 0, 4, 27, 50, 38, 2] },
  corrida: { ms: 760, hip: (p) => [146, 106.5 + Math.cos((p - 0.12) * 12.566) * 3.8], t: 9, sw: [50, 42, 38, 40], ks: [0, 0.12, 0.25, 0.35, 0.48, 0.6, 0.74, 0.88], x: [18, 4, -15, -30, -41, -27, 7, 25], y: [190, 193, 191, 180, 159, 148, 152, 173], f: [-4, 2, 16, 48, 88, 84, 40, 2] },
};
const loopAt = (ks, vs, p) => {
  const n = ks.length; p = ((p % 1) + 1) % 1; let i = n - 1; while (i > 0 && ks[i] > p) i--;
  const K = (j) => ks[((j % n) + n) % n] + Math.floor(j / n), V = (j) => vs[((j % n) + n) % n], a = K(i), b = K(i + 1), h = b - a, u = (p - a) / h;
  const ma = (V(i + 1) - V(i - 1)) / (K(i + 1) - K(i - 1)), mb = (V(i + 2) - V(i)) / (K(i + 2) - K(i)), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * V(i) + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * V(i + 1) + (u3 - u2) * h * mb;
};
function cyclePose(id, p) {
  const G = GAIT[id];
  if (G) {
    const h = G.hip(p), t = G.t + Math.sin(p * 12.566) * 0.9, S = shoulder({ h, t });
    const one = (q) => { const s = Math.cos((q - 0.02) * 6.2832), a = (s > 0 ? -s * G.sw[1] : -s * G.sw[0]) * Math.PI / 180 + (id === 'corrida' ? 0.12 : 0.07), k = (1 - s) / 2, r = mixN(G.sw[3], G.sw[2], k); const e = id === 'corrida' ? [S[0] + Math.sin(a) * 28, S[1] + Math.cos(a) * 28] : null; const b = a + 1.45 - (1 - k) * 0.12; return { m: e ? [e[0] + Math.sin(b) * 26, e[1] + Math.cos(b) * 26] : [S[0] + Math.sin(a) * r, S[1] + Math.cos(a) * r], p: [h[0] + loopAt(G.ks, G.x, q), loopAt(G.ks, G.y, q)], f: loopAt(G.ks, G.f, q), k: 1, e: -1, z: 1 }; };
    return { h, t, c: -2, n: -t * 0.7 - 1 + Math.cos(p * 12.566 + 0.8) * 0.8, R: one(p), L: one(p + 0.5) };
  }
  if (id === 'bicicleta') {
    const one = (q) => { const a = q * 6.2832; return { m: [190, 90], p: [146 + Math.cos(a) * 16, 160 + Math.sin(a) * 16], f: 7 - Math.sin(a - 0.5) * 11, k: 1, e: -1, z: 1 }; };
    return { h: [114, 110], t: 34 + Math.sin(p * 12.566) * 0.8, c: 2, n: -14, R: one(p), L: one(p + 0.5) };
  }
  return null;
}
const CYC_MS = (id) => GAIT[id]?.ms ?? (id === 'bicicleta' ? 1150 : 0);
const copyPose = (p) => { const l = (x) => ({ m: [...x.m], p: [...x.p], f: x.f ?? 0, k: x.k ?? 1, e: x.e ?? -1, z: x.z ?? 1, q: x.q ?? 1, w: x.w ?? 1, v: x.v }); return { h: [...p.h], t: p.t, c: p.c, n: p.n, R: l(p.R), L: l(p.L ?? p.R) }; };
/** O corpo tem peso: cada parte chega um pouco depois e assenta. Pés e mãos no chão não escorregam. */
function follow(s, q, dt, bar) {
  const go = (o, v, k, x, w, z) => { let a = o[k], b = v[k] ?? 0; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { b += (w * w * (x - a) - 2 * z * w * b) * h; a += b * h; } o[k] = a; v[k] = b; };
  const p = s.p, v = s.v;
  go(p.h, v.h, 0, q.h[0], 15, 0.9); go(p.h, v.h, 1, q.h[1], 15, 0.9); go(p, v, 't', q.t, 12, 0.84); go(p, v, 'c', q.c, 10, 0.85); go(p, v, 'n', q.n, 8, 0.74);
  for (const d of ['R', 'L']) { const a = p[d], b = v[d], c = q[d], near = (x, y, r) => Math.hypot(x[0] - y[0], x[1] - y[1]) < r; for (const i of [0, 1]) { if (c.m[1] > 186 && near(c.m, a.m, 3)) { a.m[i] = c.m[i]; b.m[i] = 0; } else go(a.m, b.m, i, c.m[i], bar ? 15 : d === 'R' ? 12 : 11, bar ? 0.95 : 0.74); if (c.p[1] > 176 && near(c.p, a.p, 3)) { a.p[i] = c.p[i]; b.p[i] = 0; } else go(a.p, b.p, i, c.p[i], 15, 0.88); } go(a, b, 'f', c.f, 14, 0.8); go(a, b, 'k', c.k, 16, 1); go(a, b, 'e', c.e, 16, 1); go(a, b, 'z', c.z, 16, 1); go(a, b, 'q', c.q, 16, 1); go(a, b, 'w', c.w, 16, 1); }
}
const vel = () => ({ h: [0, 0], R: { m: [0, 0], p: [0, 0] }, L: { m: [0, 0], p: [0, 0] } });
/** Um quadro da animação: anda o relógio `st.t` e devolve o desenho e a etapa. */
function animate(m, st, dt, still) {
  const f = m.frames, cyc = CYC_MS(m.id), hold = m.flow ? 0 : m.seq ? 750 : 300;
  // desce controlando e sobe um pouco mais rápido
  const same = f.map((x, j) => JSON.stringify(x[0]) === JSON.stringify(f[j ? j - 1 : f.length - 1][0]));
  const parts = f.map((x, j) => (same[j] && !cyc ? x[1] * 0.45 : x[1] * (cyc ? 1 : 1.18)) + hold), total = parts.reduce((a, b) => a + b, 0);
  st.t += dt; let t = st.t % total, i = 0; while (t > parts[i]) t -= parts[i++];
  const sec = st.t / 1000, from = f[i ? i - 1 : f.length - 1][0], k = Math.min(1, t / (parts[i] - hold));
  let q = cyc ? cyclePose(m.id, still ? 0.02 : st.t / cyc) : copyPose(mix(from, f[i][0], k, m.look));
  if (!cyc) {
    const down = Math.max(0, Math.min(1, (186 - q.h[1]) / 40)), sway = (Math.sin(sec * 0.83) + Math.sin(sec * 1.9 + 1) * 0.4) * 0.5 * down, br = Math.sin(sec * 1.7);
    q.h[0] += sway; q.t += sway * 0.5 + br * 0.35; q.c += br * 0.55; q.n += br * 0.8 - sway * 0.6;
    if (st.p && dt && !still) follow(st, q, dt / 1000, !!m.prop || !!m.cable); else { st.p = copyPose(q); st.v = vel(); }
    q = st.p;
  }
  const h = headAt(q), d = dt / 1000, g = st.hair ??= { x: 0, y: 0, vx: 0, vy: 0, h };
  if (d > 0) { const vx = Math.max(-220, Math.min(220, (h[0] - g.h[0]) / d + (GAIT[m.id] ? (m.id === 'corrida' ? 70 : 26) : 0))), vy = Math.max(-220, Math.min(220, (h[1] - g.h[1]) / d)); for (let s = 0; s < 3; s++) { const e = d / 3; g.vx += (90 * (vx * 0.085 - g.x) - 9 * g.vx) * e; g.vy += (90 * (vy * 0.11 - g.y) - 9 * g.vy) * e; g.x += g.vx * e; g.y += g.vy * e; } g.h = h; }
  const w = sec % 3.7, blink = still ? 0 : w < 0.16 ? Math.sin((w / 0.16) * Math.PI) : 0;
  // o músculo acende mais na hora da força
  const glow = cyc ? 0.86 + 0.14 * Math.sin((st.t / cyc) * 12.566) : 0.72 + 0.28 * Math.sin(Math.min(1, t / parts[i]) * Math.PI);
  return { pose: q, i, k: t / parts[i], text: f[i][2], svg: draw(q, m.muscles, m.prop, { lag: [g.x, g.y], g: glow, cable: m.cable, blink, bare: m.group !== 'Academia', ...m.look }) };
}
export { animate, armIk, axis, jointOf, legIk, DEFS, dot, draw, f1, headAt, ik, LEN, lerp, mix, nrm, part, shoulder, sm, soften, tail, trail }
