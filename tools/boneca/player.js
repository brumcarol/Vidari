import { THREE, stage, makeDoll, frame } from './scene.js'
import { gear } from './gear.js'
/** Um motor só para todas as animações da tela: desenha cada exercício no seu quadro. */
export function player(data, tex, FIG) {
  const cv = document.createElement('canvas'), st = stage(cv, 64, 64, 1), doll = makeDoll(data, tex), cache = new Map(); st.sc.add(doll.root)
  const prep = (m) => {
    if (cache.has(m.id)) return cache.get(m.id)
    const g = doll.meshes.body.geometry, heat = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1); g.setAttribute('aHeat', heat); doll.setMuscles(m.muscles)
    const G = gear(m, doll), box = new THREE.Box3(), o = { grip: !!m.prop || !!m.cable, palm: m.id.includes('rosca') ? -1 : 1 }
    // enquadra pelo movimento inteiro
    for (const f of m.frames) { doll.pose(f[0], o); G.update(); doll.root.updateMatrixWorld(true); doll.bones.forEach((b) => box.expandByPoint(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld))) }
    box.min.y = Math.min(box.min.y, 0); const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3())
    const r = { m, heat, G, o, c, hgt: s.y + 3.4, wid: s.z * 0.8 + s.x * 0.65 + 3.2, mv: (m.frames.map((x, i) => { const y = m.frames[i ? i - 1 : m.frames.length - 1]; return JSON.stringify(x[0]) === JSON.stringify(y[0]) ? x[1] * 0.35 : x[1] * 1.3 })) }; r.ps = r.mv.map((x) => x + 220); r.total = r.ps.reduce((a, b) => a + b, 0); cache.set(m.id, r); return r
  }
  const draw = (e, dt, still) => {
    const r = prep(e.m), f = r.m.frames; let t = e.t % r.total, i = 0; while (t > r.ps[i]) t -= r.ps[i++]
    const k = Math.min(1, t / r.mv[i]), p = FIG.mix(f[i ? i - 1 : f.length - 1][0], f[i][0], k), br = Math.sin(e.t / 760), sw = Math.sin(e.t / 1730)
    p.c += br * 0.55; p.n += br * 0.7 + sw * 1.3; p.t += sw * 0.3
    const w = e.cv.clientWidth, h = e.cv.clientHeight; if (!w || !h) return i
    const dpr = Math.min(2, devicePixelRatio || 1); st.r.setPixelRatio(dpr); st.r.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix()
    doll.shoes(r.m.group === 'Academia'); doll.meshes.body.geometry.setAttribute('aHeat', r.heat); doll.uni.heat.value = 0.6 + 0.4 * Math.sin((e.t / r.total) * 6.283) ** 2
    // o cabelo de cada uma tem o seu balanço
    doll.hair(e.hair); doll.pose(p, { ...r.o, dt: still ? 0 : Math.min(0.05, dt / 1000), yaw: -9 + sw * 3 }); e.hair = doll.hair()
    r.G.update(); st.sc.add(r.G.root); frame(st.cam, r.c, Math.max(r.hgt, r.wid / st.cam.aspect), e.yaw ?? -48, 7); st.cam.updateMatrixWorld(); st.r.render(st.sc, st.cam); st.sc.remove(r.G.root)
    const W = cv.width, H = cv.height; if (e.cv.width !== W || e.cv.height !== H) { e.cv.width = W; e.cv.height = H }
    const x = e.cv.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(cv, 0, 0); return { i, k: t / r.ps[i], text: f[i][2] }
  }
  return { draw, ready: () => Promise.all(Object.values(tex).map((u) => { const im = new Image(); im.src = u; return im.decode() })), doll }
}
