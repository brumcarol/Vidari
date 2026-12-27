import * as THREE from 'three'
const V3 = THREE.Vector3, Q4 = THREE.Quaternion
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer) }
const rad = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const MUS = ['quad', 'post', 'pant', 'gluteo', 'peito', 'costas', 'ombro', 'biceps', 'triceps', 'abdomen', 'lombar']
const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1)
export function makeDoll(data, tex) {
  const bones = data.bones.map((b) => Object.assign(new THREE.Bone(), { name: b.n })), id = {}, rest = data.bones.map((b) => new V3(...b.h)), tail = data.bones.map((b) => new V3(...b.t))
  data.bones.forEach((b, i) => { id[b.n] = i; if (b.p >= 0) { bones[b.p].add(bones[i]); bones[i].position.copy(rest[i]).sub(rest[b.p]) } else bones[i].position.copy(rest[i]) })
  const root = new THREE.Group(); root.add(bones[0]); root.updateMatrixWorld(true)
  const sk = new THREE.Skeleton(bones), load = (u, srgb = true) => { const t = new THREE.TextureLoader().load(u); t.flipY = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
  const uni = { heat: { value: 1 }, shoe: { value: 1 } }, meshes = {}
  const mat = {
    body: new THREE.MeshPhysicalMaterial({ map: load(tex.body), roughness: 0.62, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffd9d2'), specularIntensity: 0.45 }),
    hair: new THREE.MeshStandardMaterial({ map: load(tex.hair), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.55, color: '#c9a58d' }),
    eyes: new THREE.MeshPhysicalMaterial({ map: load(tex.eyes), roughness: 0.12, clearcoat: 1 }),
    lash: new THREE.MeshBasicMaterial({ map: load(tex.lash), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: '#33201c' }),
    brow: new THREE.MeshStandardMaterial({ map: load(tex.brow), transparent: true, depthWrite: false, color: '#8a6250', polygonOffset: true, polygonOffsetFactor: -2 }),
    shoes: new THREE.MeshStandardMaterial({ map: load(tex.shoes), roughness: 0.6 }),
  }
  mat.body.onBeforeCompile = (s) => {
    s.uniforms.uHeat = uni.heat; s.uniforms.uShoe = uni.shoe
    s.vertexShader = 'attribute float aHeat;attribute float aFoot;uniform float uShoe;varying float vHeat;varying float vFoot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat=aHeat;vFoot=aFoot*uShoe;')
    s.fragmentShader = 'uniform float uHeat;varying float vHeat;varying float vFoot;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'if(vFoot>.5)discard;\n#include <map_fragment>\nfloat hh=pow(clamp(vHeat,0.,1.),1.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.09,.27),hh*(.5+.28*uHeat));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.95,.1,.26)*hh*(.08+.24*uHeat);')
  }
  for (const [k, m] of Object.entries(data.meshes)) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dec(m.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(m.n, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(dec(m.uv, Float32Array), 2))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(dec(m.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(m.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(dec(m.i, Uint16Array), 1))
    if (k === 'body') { g.userData.m = dec(m.m, Uint8Array); g.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const n = MUS.length + 1; g.setAttribute('aFoot', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).map((_, i) => g.userData.m[i * n + n - 1] / 255), 1)) }
    const o = new THREE.SkinnedMesh(g, mat[k]); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = k !== 'lash' && k !== 'brow'; o.receiveShadow = k === 'body' || k === 'shoes' || k === 'hair'; if (k === 'hair') o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.hair.map, alphaTest: 0.42 }); if (k === 'lash') o.renderOrder = 3; if (k === 'brow') o.renderOrder = 2
    root.add(o); meshes[k] = o
  }
  const shoes = (on) => { meshes.shoes.visible = on; uni.shoe.value = on ? 1 : 0 }
  const setMuscles = (list) => { const g = meshes.body.geometry, a = g.attributes.aHeat, n = MUS.length + 1; for (let i = 0; i < a.count; i++) { let h = 0; for (const k of list) h = Math.max(h, g.userData.m[i * n + MUS.indexOf(k)] / 255); a.array[i] = h } a.needsUpdate = true }

  /* ---- medidas ---- */
  const R = (n) => rest[id[n]], hipL = R('upperleg01.L'), kneeL = R('lowerleg01.L'), ankL = R('foot.L'), shL = R('upperarm01.L'), elL = R('lowerarm01.L'), wrL = R('wrist.L')
  const Lq = hipL.distanceTo(kneeL), Ls = kneeL.distanceTo(ankL), La = shL.distanceTo(elL), Lf = elL.distanceTo(wrL), S = (Lq + Ls) / 86.4, ground = 201
  const WR = bones.map(() => new Q4()) // rotação no mundo de cada osso
  const at = (x, y, z) => new V3(z, (ground - y) * S, x * S) // 2D → 3D
  const T_ = { dq: new Q4() }
  const basis = (d, n) => { const z = n.clone().addScaledVector(d, -n.dot(d)).normalize(), x = new V3().crossVectors(d, z); return new THREE.Matrix4().makeBasis(x, d, z) }
  const turn = (d0, n0, d1, n1) => new Q4().setFromRotationMatrix(basis(d1, n1).multiply(basis(d0, n0).transpose()))
  const spine = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01'], cum = [0, 0.12, 0.34, 0.58, 0.8, 1]
  const pos = bones.map(() => new V3())
  const fk = (n) => { const i = id[n], p = data.bones[i].p; pos[i].copy(rest[i]).sub(rest[p]).applyQuaternion(WR[p]).add(pos[p]); return pos[i] }
  const ik3 = (a, b, l1, l2, pole) => { const d = b.clone().sub(a); let L = d.length(); const M = (l1 + l2) * 0.9992; if (L > M) { d.multiplyScalar(M / L); L = M } const mn = Math.abs(l1 - l2) + 0.35; if (L < mn) { d.multiplyScalar(mn / L); L = mn } const u = d.clone().divideScalar(L), m = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), p = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(); return [a.clone().addScaledVector(u, m).addScaledVector(p, h), a.clone().add(d), p] }
  const rx = (deg) => new Q4().setFromAxisAngle(X, deg * rad)
  const fing = ['1', '2', '3', '4', '5']
  /** o: { grip, wide, feet } */
  function pose(p, o = {}) {
    const bend = Math.atan2(4 * (p.c + 2), 56) / rad * 1.15 // -2 é a curva natural
    // tronco
    spine.forEach((n, i) => WR[id[n]].copy(rx(p.t + bend * (cum[i] * 2 - 1) * 1)))
    const hz = 0, hipMid = R('upperleg01.L').clone().setX(0), ri = id.root
    pos[ri].copy(at(p.h[0], p.h[1], hz)).add(rest[ri].clone().sub(hipMid).applyQuaternion(WR[ri]))
    for (const n of spine.slice(1)) fk(n)
    const chest = WR[id.spine01], look = p.t + p.n
    ;['neck01', 'neck02', 'neck03', 'head'].forEach((n, i) => { WR[id[n]].copy(chest).slerp(rx(look + (o.nod || 0)), [0.22, 0.45, 0.7, 1][i]); if (o.yaw) WR[id[n]].multiply(new Q4().setFromAxisAngle(Y, o.yaw * rad * [0.2, 0.4, 0.7, 1][i])); fk(n) })
    for (const sd of ['L', 'R']) {
      const g = sd === 'L' ? 1 : -1, q = sd === 'R' ? p.R : p.L || p.R, mir = (v) => new V3(v.x * g, v.y, v.z), rr = (n) => rest[id[n + '.' + sd]]
      /* perna */
      WR[id['pelvis.' + sd]].copy(WR[ri]); fk('pelvis.' + sd)
      WR[id['upperleg01.' + sd]].copy(WR[ri]); const hip = fk('upperleg01.' + sd).clone(), open = clamp((1 - (q.z ?? 1)) * 1.9, 0, 1)
      const wide = (o.wide ?? 1.02) * (1 - open * 0.55), foot = at(q.p[0], q.p[1], g * wide), pf = new Q4().copy(WR[ri])
      // o joelho aponta para onde o pé aponta, um pouco para fora
      const dir2 = foot.clone().sub(hip).normalize(), fwd = new V3(0, -dir2.z, dir2.y).multiplyScalar(-(q.k ?? 1) >= 0 ? 1 : -1) // perpendicular no plano de lado
      if ((q.k ?? 1) >= 0 ? false : false) fwd.negate()
      const pole = fwd.clone(); pole.x = g * (0.16 + open * 5)
      const [kn, an, kp] = ik3(hip, foot, Lq, Ls, pole)
      const rk = rr('lowerleg01'), rh = rr('upperleg01'), ra = rr('foot'), rd1 = rk.clone().sub(rh).normalize(), rd2 = ra.clone().sub(rk).normalize(), rf = mir(new V3(0.12, 0, 1)).normalize()
      const q1 = turn(rd1, rf, kn.clone().sub(hip).normalize(), kp), bendN = kp, q2 = turn(rd2, rf, an.clone().sub(kn).normalize(), kp.clone().addScaledVector(kn.clone().sub(hip).normalize(), 0.0001))
      WR[id['upperleg01.' + sd]].copy(q1); WR[id['upperleg02.' + sd]].copy(q1); fk('upperleg02.' + sd); WR[id['lowerleg01.' + sd]].copy(q2); fk('lowerleg01.' + sd); WR[id['lowerleg02.' + sd]].copy(q2); fk('lowerleg02.' + sd)
      const f = q.f ?? 0, yaw = new Q4().setFromAxisAngle(Y, g * (6 + open * 30) * rad), fq = rx(f).multiply(yaw)
      WR[id['foot.' + sd]].copy(fq); fk('foot.' + sd); const toe = f > 14 && f < 80 && q.p[1] > 150 ? f * 0.8 : 0; WR[id['toe1-1.' + sd]].copy(rx(f - toe).multiply(yaw)); fk('toe1-1.' + sd)
      /* braço */
      const raise = new V3(), hand = at(q.m[0], q.m[1], 0), up = new V3(0, 1, 0).applyQuaternion(chest)
      WR[id['clavicle.' + sd]].copy(chest); fk('clavicle.' + sd); WR[id['shoulder01.' + sd]].copy(chest); fk('shoulder01.' + sd); let sh = fk('upperarm01.' + sd).clone()
      hand.x = sh.x * (o.hands ?? 1.05); raise.copy(hand).sub(sh).normalize(); const el = Math.acos(clamp(raise.dot(up.clone().negate()), -1, 1)) / rad, lift = ss(60, 175, el), fw = ss(20, 80, el) * (1 - ss(110, 170, el))
      const cq = new Q4().setFromAxisAngle(Z, g * lift * 26 * rad).premultiply(new Q4()).multiply(new Q4().setFromAxisAngle(Y, -g * fw * 9 * rad)); WR[id['clavicle.' + sd]].copy(chest).multiply(cq); fk('shoulder01.' + sd); WR[id['shoulder01.' + sd]].copy(WR[id['clavicle.' + sd]]); sh = fk('upperarm01.' + sd).clone()
      const atHip = Math.hypot(q.m[0] - p.h[0], q.m[1] - p.h[1]) < 15 && q.m[1] < p.h[1] - 5 && p.t < 40 && p.t > -40 && !o.grip
      const hang = hand.y < sh.y && Math.abs(hand.z - sh.z) < 1.6 && !atHip
      if (atHip) hand.x = g * 1.42; else if (hang && hand.y > 0.9 && p.t > -40 && p.t < 40) hand.x = g * Math.max(1.95, Math.abs(sh.x) * 1.12)
      const d2 = hand.clone().sub(sh), e2 = new V3(0, -d2.z, d2.y).normalize().multiplyScalar(-(q.e ?? -1) >= 0 ? 1 : -1) // lado do cotovelo no desenho de lado
      e2.x = g * (atHip ? 2.6 : 0.42)
      const [eb, ha, ep] = ik3(sh, hand, La, Lf, e2)
      const r0 = rr('upperarm01'), r1 = rr('lowerarm01'), r2 = rr('wrist'), a1 = r1.clone().sub(r0).normalize(), a2 = r2.clone().sub(r1).normalize(), ref = mir(new V3(0, 0.12, -1)).normalize()
      const u1 = eb.clone().sub(sh).normalize(), u2 = ha.clone().sub(eb).normalize(), k1 = turn(a1, ref, u1, ep), k2 = turn(a2, ref, u2, ep)
      WR[id['upperarm01.' + sd]].copy(k1); fk('upperarm02.' + sd); WR[id['upperarm02.' + sd]].copy(k1); fk('lowerarm01.' + sd); WR[id['lowerarm01.' + sd]].copy(k2); fk('lowerarm02.' + sd)
      // mão: para onde vão os dedos e a palma
      const rfd = R('finger3-1.' + sd).clone().sub(R('wrist.' + sd)).normalize(), rpn = new V3().crossVectors(R('finger5-1.' + sd).clone().sub(R('finger2-1.' + sd)), rfd).normalize().multiplyScalar(g) // palma no descanso
      if (rpn.y > 0) rpn.negate()
      const floor = q.m[1] > 186; let fd = u2.clone(), pn
      if (floor) { fd = new V3(g * -0.08, -0.05, 1); pn = new V3(0, -1, 0) } else if (o.grip) { pn = new V3(0, 0, 0).crossVectors(X, u2).multiplyScalar(o.palm ?? 1); fd.addScaledVector(pn, 0.05) } else if (atHip) { fd = new V3(-g * 0.5, -0.45, 0.75).normalize(); pn = new V3(-g, 0, -0.1) } else pn = new V3(-g, 0, 0)
      const hq = turn(rfd, rpn, fd.normalize(), pn); if (!Number.isFinite(hq.x)) hq.copy(k2)
      WR[id['lowerarm02.' + sd]].copy(k2).slerp(twist(hq, k2, u2), 0.5); fk('wrist.' + sd); WR[id['wrist.' + sd]].copy(hq)
      const curl = o.grip ? 78 : floor ? 1 : atHip ? 16 : 15
      for (const a of fing) for (const b of ['1', '2', '3']) { const n = `finger${a}-${b}.${sd}`, i = id[n]; const ax = new V3().crossVectors(rfd, rpn).normalize(), th = a === '1'; const spr = !th && b === '1' && !floor ? [0, 0, -7, -2, 4, 10][+a] * (o.grip ? 0.9 : 0.8) : 0; const c = (th ? curl * 0.45 : curl * (0.8 + 0.08 * +a)) * (b === '1' ? 0.75 : 1); const par = data.bones[i].p; WR[i].copy(WR[par]).multiply(new Q4().setFromAxisAngle(ax, c * rad)).multiply(new Q4().setFromAxisAngle(rpn, spr * g * rad)); fk(n) }
      hands[sd].copy(ha).addScaledVector(fd, 0.62); if (o.grip) hands[sd].addScaledVector(pn.normalize(), 0.2)
    }
    // rabo de cavalo: cai com o peso e balança um pouco depois da cabeça
    if (id.pony !== undefined) { const h = WR[id.head], pitch = p.t + p.n, free = ss(-28, -5, pitch), want = h.clone().slerp(new Q4(), free * 0.82), dt = o.dt ?? 0; if (!hairQ || !dt) { hairQ = want.clone(); hairV.set(0, 0, 0) } else { const e = want.clone().multiply(hairQ.clone().invert()); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); hairV.addScaledVector(new V3(e.x, e.y, e.z), 2 * 62 * dt).multiplyScalar(Math.exp(-6.5 * dt)); const st = hairV.clone().multiplyScalar(dt), a = st.length(); if (a > 1e-6) hairQ.premultiply(new Q4().setFromAxisAngle(st.divideScalar(a), a)) } WR[id.pony].copy(hairQ); fk('pony') }
    for (const [i, a, b, k] of helpers) { WR[i].copy(WR[a]).slerp(WR[b], 0.5); fk(data.bones[i].n); const ang = 2 * Math.acos(Math.min(1, Math.abs(WR[a].dot(WR[b])))); bones[i].scale.setScalar(1 + k * ang) }
    // mundo → local
    bones.forEach((b, i) => { const pr = data.bones[i].p; if (pr >= 0) { b.quaternion.copy(WR[pr]).invert().multiply(WR[i]) } else { b.quaternion.copy(WR[i]); b.position.copy(pos[i]) } })
  }
  const helpers = data.bones.map((b, i) => [b, i]).filter(([b]) => b.of).map(([b, i]) => [i, id[b.of[0]], id[b.of[1]], b.k])
  const twist = (hq, k2, ax) => { const d = hq.clone().multiply(k2.clone().invert()), v = new V3(d.x, d.y, d.z), pr = ax.clone().multiplyScalar(v.dot(ax)); const t = new Q4(pr.x, pr.y, pr.z, d.w).normalize(); return t.multiply(k2) }
  let hairQ = null; const hairV = new V3()
  const hands = { L: new V3(), R: new V3() }
  const hair = (...v) => { if (!v.length) return { q: hairQ && hairQ.clone(), v: hairV.clone() }; hairQ = v[0]?.q ? v[0].q.clone() : null; if (v[0]) hairV.copy(v[0].v); else hairV.set(0, 0, 0) }
  return { root, hair, bones, id, meshes, mat, uni, pose, setMuscles, shoes, hands, S, at, ground, sway: null }
}
