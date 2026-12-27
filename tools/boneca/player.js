import { THREE, stage, makeDoll, frame } from './scene.js'
import { gear } from './gear.js'
/** Um motor só para todas as animações da tela: desenha cada exercício no seu quadro. */
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** No corpo 3D algumas mãos começam em outro lugar: soltas ao lado, ou juntas no peito. */
const HANDS = { agachamento: { 0: [153, 110], 3: [153, 110] } }
const JOIN = new Set([])
const copy = (p) => { const l = (x) => ({ m: [...x.m], p: [...x.p], f: x.f ?? 0, k: x.k ?? 1, e: x.e ?? -1, z: x.z ?? 1 }); return { h: [...p.h], t: p.t, c: p.c, n: p.n, R: l(p.R), L: l(p.L ?? p.R) } }
/** O corpo não obedece na hora: cada parte tem um peso, chega um pouco depois e assenta. */
function follow(s, q, dt, bar) {
  const go = (o, v, k, x, w, z) => { let a = o[k], b = v[k] ?? 0; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { b += (w * w * (x - a) - 2 * z * w * b) * h; a += b * h } o[k] = a; v[k] = b }
  const p = s.p, v = s.v
  go(p.h, v.h, 0, q.h[0], 17, 0.86); go(p.h, v.h, 1, q.h[1], 17, 0.86); go(p, v, 't', q.t, 14, 0.8); go(p, v, 'c', q.c, 11, 0.85); go(p, v, 'n', q.n, 9, 0.75)
  for (const d of ['R', 'L']) { const a = p[d], b = v[d], c = q[d], fm = c.m[1] > 186, fp = c.p[1] > 180; for (const i of [0, 1]) { if (fm && Math.hypot(c.m[0] - a.m[0], c.m[1] - a.m[1]) < 3) { a.m[i] = c.m[i]; b.m[i] = 0 } else go(a.m, b.m, i, c.m[i], bar ? 16 : d === 'R' ? 13 : 12, bar ? 0.95 : 0.74); if (fp && Math.hypot(c.p[0] - a.p[0], c.p[1] - a.p[1]) < 3) { a.p[i] = c.p[i]; b.p[i] = 0 } else go(a.p, b.p, i, c.p[i], 20, 0.9) } go(a, b, 'f', c.f, 16, 0.85); go(a, b, 'z', c.z, 14, 0.9); a.k = c.k; a.e = c.e }
}
export function player(data, tex, FIG) {
  const cv = document.createElement('canvas'), st = stage(cv, 64, 64, 1), doll = makeDoll(data, tex), cache = new Map(); st.sc.add(doll.root)
  const prep = (m) => {
    if (cache.has(m.id)) return cache.get(m.id)
    const src = m, H = HANDS[m.id]; if (H) m = { ...src, frames: src.frames.map((f, i) => (H[i] ? [{ ...f[0], R: { ...f[0].R, m: H[i] }, ...(f[0].L ? { L: { ...f[0].L, m: H[i] } } : {}) }, f[1], f[2]] : f)) }
    const g = doll.meshes.body.geometry, heat = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1); g.setAttribute('aHeat', heat); doll.setMuscles(m.muscles)
    const G = gear(m, doll), box = new THREE.Box3(), o = { grip: !!m.prop || !!m.cable, palm: m.id.includes('rosca') ? -1 : 1 }
    // enquadra pelo movimento inteiro
    for (const f of m.frames) { doll.pose(f[0], o); G.update(); doll.root.updateMatrixWorld(true); doll.bones.forEach((b) => box.expandByPoint(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld))); const hd = new THREE.Vector3().setFromMatrixPosition(doll.bones[doll.id.head].matrixWorld); const nk = new THREE.Vector3().setFromMatrixPosition(doll.bones[doll.id.neck01].matrixWorld), up = hd.clone().sub(nk).normalize(); box.expandByPoint(hd.clone().addScalar(1.7)); box.expandByPoint(hd.clone().addScaledVector(up, 3.5)); box.expandByPoint(hd.addScalar(-1.7)) }
    box.min.y = Math.min(box.min.y, 0); // a cabeça é maior que a do esqueleto
     const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3())
    const r = { m, heat, G, o, c, hgt: s.y + 3.4, wid: s.z * 0.8 + s.x * 0.65 + 3.2, mv: (m.frames.map((x, i) => { const y = m.frames[i ? i - 1 : m.frames.length - 1]; return JSON.stringify(x[0]) === JSON.stringify(y[0]) ? x[1] * 0.35 : x[1] * 1.3 })) }; r.ps = r.mv.map((x) => x + 220); r.total = r.ps.reduce((a, b) => a + b, 0); cache.set(m.id, r); return r
  }
  const draw = (e, dt, still) => {
    const r = prep(e.m), f = r.m.frames; let t = e.t % r.total, i = 0; while (t > r.ps[i]) t -= r.ps[i++]
    const k = Math.min(1, t / r.mv[i]), A = f[i ? i - 1 : f.length - 1][0], B = f[i][0], q = copy(FIG.mix(A, B, k)), sec = e.t / 1000
    // respira no ritmo: enche ao descer, solta na força; e nunca fica totalmente parada
    const br = Math.sin(sec * 1.55), sw = Math.sin(sec * 0.61) * 0.6 + Math.sin(sec * 1.07 + 1) * 0.4
    q.c += br * 0.45; q.n += br * 0.5 + sw * 1.2; q.t += sw * 0.45; const up = q.h[1] < 150
    if (up) { q.h[0] += sw * 0.5; q.h[1] += 0.35 * br }
    const hang = (p, d) => { const l = p[d] ?? p.R; return !r.o.grip && Math.abs(p.t) < 30 && l.m[1] > p.h[1] - 8 && Math.abs(l.m[0] - p.h[0]) < 14 }, high = (p, d) => { const l = p[d] ?? p.R; return !r.o.grip && Math.abs(p.t) < 45 && l.m[1] < p.h[1] - 95 }
    const sweep = {}; for (const d of ['R', 'L']) { const a = hang(A, d) && high(B, d), b = high(A, d) && hang(B, d); if ((a || b) && k > 0.02 && k < 0.98) sweep[d] = ss(0, 1, a ? k : 1 - k) }
    // peso na perna de apoio, quadril acompanha a perna da frente, ombros vão ao contrário
    const wR = ss(182, 194, q.R.p[1]), wL = ss(182, 194, q.L.p[1]), sup = up ? (wL - wR) * 0.6 : 0, stride = up ? Math.max(-1, Math.min(1, (q.R.p[0] - q.L.p[0]) / 90)) : 0
    const X = { sway: sup + (up ? sw * 0.09 : 0), twist: stride * 9 + sw * 0.8, tilt: sup * 5 }
    if (!e.st || still || !dt) e.st = { id: r.m.id, p: q, v: { h: [0, 0], R: { m: [0, 0], p: [0, 0] }, L: { m: [0, 0], p: [0, 0] } }, X: { ...X } }
    else { follow(e.st, q, Math.min(0.06, dt / 1000), r.o.grip); const g = 1 - Math.exp(-dt / 130); for (const n in X) e.st.X[n] += (X[n] - e.st.X[n]) * g }
    const p = e.st.p; doll.uni.breath.value = 0.035 + 0.045 * br
    const w = e.cv.clientWidth, h = e.cv.clientHeight; if (!w || !h) return i
    const dpr = Math.min(3, (devicePixelRatio || 1) * 1.5); st.r.setPixelRatio(dpr); st.r.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix()
    doll.shoes(r.m.group === 'Academia'); doll.meshes.body.geometry.setAttribute('aHeat', r.heat); doll.uni.heat.value = 0.6 + 0.4 * Math.sin((e.t / r.total) * 6.283) ** 2
    // o cabelo de cada uma tem o seu balanço
    doll.pose(p, { ...r.o, ...e.st.X, sweep: sweep, dt: still ? 0 : Math.min(0.05, dt / 1000), yaw: -12 + sw * 3 })
    r.G.update(); st.sc.add(r.G.root); frame(st.cam, r.c, Math.max(r.hgt, r.wid / st.cam.aspect), e.yaw ?? -48, 7); st.cam.updateMatrixWorld(); doll.hair(e.hair); doll.portrait(st.cam, still ? 0 : Math.min(0.05, dt / 1000), sec); e.hair = doll.hair(); st.r.render(st.sc, st.cam); st.sc.remove(r.G.root)
    const W = cv.width, H = cv.height; if (e.cv.width !== W || e.cv.height !== H) { e.cv.width = W; e.cv.height = H }
    const x = e.cv.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(cv, 0, 0); return { i, k: t / r.ps[i], text: f[i][2] }
  }
  return { draw, ready: () => Promise.all(Object.values(tex).map((u) => { const im = new Image(); im.src = u; return im.decode() })), doll }
}
