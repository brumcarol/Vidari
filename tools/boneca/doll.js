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
  const uni = { heat: { value: 1 }, shoe: { value: 1 }, breath: { value: 0 } }, meshes = {}
  const mat = {
    body: new THREE.MeshPhysicalMaterial({ map: load(tex.body), roughness: 0.62, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffd9d2'), specularIntensity: 0.45 }),
    shoes: new THREE.MeshStandardMaterial({ map: load(tex.shoes), roughness: 0.6 }),
  }
  mat.body.onBeforeCompile = (s) => {
    s.uniforms.uHeat = uni.heat; s.uniforms.uShoe = uni.shoe
    s.uniforms.uBreath = uni.breath
    s.vertexShader = 'attribute float aHeat;attribute float aFoot;uniform float uShoe;uniform float uBreath;varying float vHeat;varying float vFoot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat bz=exp(-pow((position.y-3.4)/1.5,2.))*step(-1.9,position.x)*step(position.x,1.9);transformed+=objectNormal*bz*uBreath;vHeat=aHeat;vFoot=aFoot*uShoe;')
    s.fragmentShader = 'uniform float uHeat;varying float vHeat;varying float vFoot;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'if(vFoot>.5)discard;\n#include <map_fragment>\nfloat hh=pow(clamp(vHeat,0.,1.),1.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.09,.27),hh*(.5+.28*uHeat));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.95,.1,.26)*hh*(.08+.24*uHeat);')
  }
  for (const [k, m] of Object.entries(data.meshes)) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dec(m.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(m.n, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(dec(m.uv, Float32Array), 2))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(dec(m.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(m.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(dec(m.i, Uint16Array), 1))
    if (k === 'body') { g.userData.m = dec(m.m, Uint8Array); g.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const n = MUS.length + 1; g.setAttribute('aFoot', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).map((_, i) => g.userData.m[i * n + n - 1] / 255), 1)) }
    const o = new THREE.SkinnedMesh(g, mat[k]); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = k !== 'lash' && k !== 'brow'; o.receiveShadow = k === 'body' || k === 'shoes' || k === 'hair'
    root.add(o); meshes[k] = o
    if (m.c) g.setAttribute('color', new THREE.BufferAttribute(dec(m.c, Uint8Array), 3, true))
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
    spine.forEach((n, i) => WR[id[n]].copy(rx(p.t + bend * (cum[i] * 2 - 1))).multiply(new Q4().setFromAxisAngle(Y, ((o.twist || 0) * (1 - cum[i] * 1.9)) * rad)).multiply(new Q4().setFromAxisAngle(Z, (o.tilt || 0) * (1 - cum[i] * 1.6) * rad)))
    const hz = 0, hipMid = R('upperleg01.L').clone().setX(0), ri = id.root
    pos[ri].copy(at(p.h[0], p.h[1], o.sway || 0)).add(rest[ri].clone().sub(hipMid).applyQuaternion(WR[ri]))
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
      const sweep = o.sweep?.[sd]; if (sweep) { const L = (La + Lf) * 0.985, th = sweep * Math.PI * 0.985; hand.set(sh.x + g * Math.sin(th) * L * 0.97 + g * 0.12, sh.y - Math.cos(th) * L, sh.z + Math.sin(th) * 0.9) }
      if (sweep) { /* braço abre pelo lado */ } else if (o.join) hand.x = g * 0.42; else if (atHip) hand.x = g * 1.42; else if (hang && hand.y > 0.9 && p.t > -40 && p.t < 40) hand.x = g * Math.max(1.95, Math.abs(sh.x) * 1.12)
      const d2 = hand.clone().sub(sh), e2 = new V3(0, -d2.z, d2.y).normalize().multiplyScalar(-(q.e ?? -1) >= 0 ? 1 : -1) // lado do cotovelo no desenho de lado
      e2.x = g * (atHip ? 2.6 : o.join ? 1.5 : 0.42); if (sweep) e2.set(0, -0.3, -1)
      const [eb, ha, ep] = ik3(sh, hand, La, Lf, e2)
      const r0 = rr('upperarm01'), r1 = rr('lowerarm01'), r2 = rr('wrist'), a1 = r1.clone().sub(r0).normalize(), a2 = r2.clone().sub(r1).normalize(), ref = mir(new V3(0, 0.12, -1)).normalize()
      const u1 = eb.clone().sub(sh).normalize(), u2 = ha.clone().sub(eb).normalize(), k1 = turn(a1, ref, u1, ep), k2 = turn(a2, ref, u2, ep)
      WR[id['upperarm01.' + sd]].copy(k1); fk('upperarm02.' + sd); WR[id['upperarm02.' + sd]].copy(k1); fk('lowerarm01.' + sd); WR[id['lowerarm01.' + sd]].copy(k2); fk('lowerarm02.' + sd)
      // mão: para onde vão os dedos e a palma
      const rfd = R('finger3-1.' + sd).clone().sub(R('wrist.' + sd)).normalize(), rpn = new V3().crossVectors(R('finger5-1.' + sd).clone().sub(R('finger2-1.' + sd)), rfd).normalize().multiplyScalar(g) // palma no descanso
      if (rpn.y > 0) rpn.negate()
      const floor = q.m[1] > 186; let fd = u2.clone(), pn
      if (floor) { fd = new V3(g * -0.08, -0.05, 1); pn = new V3(0, -1, 0) } else if (o.grip) { pn = new V3(0, 0, 0).crossVectors(X, u2).multiplyScalar(o.palm ?? 1); fd.addScaledVector(pn, 0.05) } else if (atHip) { fd = new V3(-g * 0.5, -0.45, 0.75).normalize(); pn = new V3(-g, 0, -0.1) } else pn = new V3(-g, 0, 0)
      if (o.join) { fd = new V3(-g * 0.12, 0.8, 0.6).normalize(); pn = new V3(-g, 0, 0) }
      const hq = turn(rfd, rpn, fd.normalize(), pn); if (!Number.isFinite(hq.x)) hq.copy(k2)
      WR[id['lowerarm02.' + sd]].copy(k2).slerp(twist(hq, k2, u2), 0.5); fk('wrist.' + sd); WR[id['wrist.' + sd]].copy(hq)
      const curl = o.grip ? 78 : floor ? 1 : atHip ? 16 : 15
      for (const a of fing) for (const b of ['1', '2', '3']) { const n = `finger${a}-${b}.${sd}`, i = id[n]; const ax = new V3().crossVectors(rfd, rpn).normalize(), th = a === '1'; const spr = !th && b === '1' && !floor ? [0, 0, -7, -2, 4, 10][+a] * (o.grip ? 0.9 : 0.8) : 0; const c = (th ? curl * 0.45 : curl * (0.8 + 0.08 * +a)) * (b === '1' ? 0.75 : 1); const par = data.bones[i].p; WR[i].copy(WR[par]).multiply(new Q4().setFromAxisAngle(ax, c * rad)).multiply(new Q4().setFromAxisAngle(rpn, spr * g * rad)); fk(n) }
      hands[sd].copy(ha).addScaledVector(fd, 0.62); if (o.grip) hands[sd].addScaledVector(pn.normalize(), 0.2)
    }
    for (const [i, a, b, k] of helpers) { WR[i].copy(WR[a]).slerp(WR[b], 0.5); fk(data.bones[i].n); const ang = 2 * Math.acos(Math.min(1, Math.abs(WR[a].dot(WR[b])))); bones[i].scale.setScalar(1 + k * ang) }
    // mundo → local
    bones.forEach((b, i) => { const pr = data.bones[i].p; if (pr >= 0) { b.quaternion.copy(WR[pr]).invert().multiply(WR[i]) } else { b.quaternion.copy(WR[i]); b.position.copy(pos[i]) } })
  }
  const helpers = data.bones.map((b, i) => [b, i]).filter(([b]) => b.of).map(([b, i]) => [i, id[b.of[0]], id[b.of[1]], b.k])
  const twist = (hq, k2, ax) => { const d = hq.clone().multiply(k2.clone().invert()), v = new V3(d.x, d.y, d.z), pr = ax.clone().multiplyScalar(v.dot(ax)); const t = new Q4(pr.x, pr.y, pr.z, d.w).normalize(); return t.multiply(k2) }
  /* ---- cabeça: retrato em duas camadas (cabelo de trás, rosto e mechas da frente) que gira com o pescoço; o cabelo cai pelo peso e balança ---- */
  let locks = {}
  const IW = 1200, IH = 1300, PX = 635, PY = 535, K = 0.0072, GX = 22, GY = 26, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
  const layer = (t, order) => { const g = new THREE.PlaneGeometry(1, 1, GX, GY), map = load(t), o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, alphaTest: 0.02 })); o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide }); o.castShadow = true; o.frustumCulled = false; o.renderOrder = order; root.add(o); return o }
  const back = layer(tex.h_back, 1), front = layer(tex.h_front, 5)
  const portrait = (cam, dt = 0, t = 0) => {
    const r = new V3(), u = new V3(), b = new V3(); cam.matrixWorld.extractBasis(r, u, b)
    const U = new V3(0, 1, 0).applyQuaternion(WR[id.head]), px = U.dot(r), py = U.dot(u), L = locks
    const want = Math.hypot(px, py) > 0.3 ? Math.atan2(px, py) : (L.f ?? 0); if (L.f === undefined || !dt) L.f = want; else { let d = want - L.f; d = Math.atan2(Math.sin(d), Math.cos(d)); L.f += d * (1 - Math.exp(-dt * 18)) }
    const g = Math.max(-1.75, Math.min(1.75, Math.atan2(Math.sin(L.f), Math.cos(L.f)))) * 0.92 * (0.28 + 0.72 * sm(1.2, 4.6, pos[id.head].y))
    if (L.a === undefined || !dt) { L.a = g; L.v = 0 } else for (let i = 0; i < 3; i++) { L.v += (42 * (g - L.a) - 5.5 * L.v) * dt / 3; L.a += L.v * dt / 3 }
    const c = Math.cos(L.f), s = Math.sin(L.f), ctr = pos[id.head].clone().addScaledVector(U, 0.3); ctr.y = Math.max(ctr.y, 1.25 + 0.55 * Math.abs(Math.sin(L.f)))
    ;[[back, -1.1, 0], [front, 1.25, 1]].forEach(([o, z, f]) => { const a = o.geometry.attributes.position; let n = 0
      for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { const X0 = (i / GX) * IW, Y0 = (j / GY) * IH; let x = X0 - PX, y = PY - Y0
        const side = Math.abs(x), w = sm(250, 1050, Y0) * (f ? Math.max(sm(150, 260, side), sm(640, 760, Y0)) : 1)
        if (y < -70) y = -70 + (y + 70) * 0.8
        const th = -L.a * w, y0 = y - 180, cs = Math.cos(th), sn = Math.sin(th); let X1 = x * cs + y0 * sn, Y1 = 180 - x * sn + y0 * cs; X1 += Math.sin(Y0 * 0.008 - t * 1.6) * 5 * w
        const xx = (X1 * c + Y1 * s) * K, yy = (-X1 * s + Y1 * c) * K; let vx = ctr.x + r.x * xx + u.x * yy + b.x * z, vy = ctr.y + r.y * xx + u.y * yy + b.y * z, vz = ctr.z + r.z * xx + u.z * yy + b.z * z
        // no chão, o cabelo se espalha em vez de atravessar
        const fl = 0.14 + 0.3 * (1 - w); if (vy < fl && w > 0.05) { const e = (fl - vy) * 0.1, q = xx < 0 ? -1 : 1; vx += r.x * e * q; vz += r.z * e * q; vy = fl + Math.min(0.25, (fl - vy) * 0.06) }
        a.setXYZ(n++, vx, vy, vz) }
      a.needsUpdate = true })
  }
  const hands = { L: new V3(), R: new V3() }
  const hair = (...v) => { if (!v.length) return locks; locks = v[0] ?? {} }
  return { root, portrait, hair, bones, id, meshes, mat, uni, pose, setMuscles, shoes, hands, S, at, ground, sway: null }
}
