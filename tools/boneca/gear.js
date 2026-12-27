import * as THREE from 'three'
const V3 = THREE.Vector3, UP = new V3(0, 1, 0)
const M = { metal: new THREE.MeshStandardMaterial({ color: '#a9a3b8', roughness: 0.32, metalness: 0.75 }), dark: new THREE.MeshStandardMaterial({ color: '#3a3150', roughness: 0.55 }), pad: new THREE.MeshStandardMaterial({ color: '#8f7cc4', roughness: 0.7 }), pink: new THREE.MeshStandardMaterial({ color: '#d9789f', roughness: 0.5 }), mat: new THREE.MeshStandardMaterial({ color: '#b48fd6', roughness: 0.95 }) }
const put = (g, m, geo) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o }
const rod = (g, m, a, b, r) => { const d = b.clone().sub(a), o = put(g, m, new THREE.CapsuleGeometry(r, Math.max(0.01, d.length()), 6, 14)); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o }
const soft = (w, h, d, r = 0.16) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g }
const lines = (d) => { const out = []; let c = [0, 0], cur; for (const [, k, a] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) { const n = (a.match(/-?[\d.]+/g) || []).map(Number); if (k === 'M') { cur = [(c = [n[0], n[1]])]; out.push(cur); for (let i = 2; i < n.length; i += 2) cur.push((c = [n[i], n[i + 1]])) } else if (k === 'H') cur.push((c = [n[0], c[1]])); else if (k === 'V') cur.push((c = [c[0], n[0]])); else for (let i = 0; i < n.length; i += 2) cur.push((c = [n[i], n[i + 1]])) } return out }
/** Os aparelhos do exercício, montados a partir do desenho de lado. */
export function gear(m, doll) {
  const root = new THREE.Group(), at = doll.at, eq = typeof m.eq === 'string' ? m.eq : '', upd = []
  if (m.group !== 'Academia' || m.mat) { const o = put(root, M.mat, soft(5.6, 0.1, 19)); o.position.set(0, 0.0, 14.4); o.castShadow = false }
  const bike = m.id === 'bicicleta'
  if (m.id === 'barra-fixa') { const y = at(0, 12, 0).y, z = at(m.frames[0][0].R.m[0], 0, 0).z; rod(root, M.metal, new V3(-4, y, z), new V3(4, y, z), 0.13); for (const s of [-4, 4]) { rod(root, M.dark, new V3(s, y, z), new V3(s, 0.1, z), 0.17); rod(root, M.dark, new V3(s, 0.15, z - 1.8), new V3(s, 0.15, z + 1.8), 0.17) } } else {
    for (const [, x, y, w, h] of eq.matchAll(/<rect[^>]*?x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) { if (+y > 195) continue; const o = put(root, M.pad, soft(2.9, +h * doll.S * 0.9, w * doll.S)); o.position.copy(at(+x + w / 2, +y + h / 2 + 1.5, 0)) }
    for (const [, cl, d] of eq.matchAll(/<path class="(eq[a-z]?)" d="([^"]+)"/g)) for (const l of lines(d)) for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i]
      if (bike) { rod(root, cl === 'eqb' ? M.pad : M.dark, at(a[0], a[1], 0), at(b[0], b[1], 0), cl === 'eqb' ? 0.2 : 0.14); continue }
      if (cl === 'eqb') { const p = at(...a, 0), q = at(...b, 0), v = q.clone().sub(p), o = put(root, M.pad, soft(3, 0.42, v.length() + 0.3)); o.position.copy(p).add(q).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new V3(0, 0, 1), v.normalize()); const n = new V3(0, 1, 0).applyQuaternion(o.quaternion); if (m.id === 'leg-press') o.position.addScaledVector(n, -0.42) } else for (const s of [-1.05, 1.05]) rod(root, M.metal, at(a[0], a[1], s), at(b[0], b[1], s), 0.12)
    }
    for (const [, x, y, r] of eq.matchAll(/<circle[^>]*cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)) { const o = put(root, M.dark, new THREE.TorusGeometry(r * doll.S, 0.2, 12, 40)); o.position.copy(at(+x, +y, 0)); o.rotation.y = Math.PI / 2 }
    if (bike) { const c = at(206, 0, 0); void c }
  }
  const H = doll.hands
  if (m.prop === 'halter') for (const s of ['L', 'R']) { const g = new THREE.Group(); root.add(g); rod(g, M.metal, new V3(-0.55, 0, 0), new V3(0.55, 0, 0), 0.12); for (const k of [-1, 1]) { const o = put(g, M.pink, new THREE.CylinderGeometry(0.42, 0.42, 0.42, 6)); o.rotation.z = Math.PI / 2; o.position.x = k * 0.72 } upd.push(() => g.position.copy(H[s])) }
  if (m.prop === 'barra') { const g = new THREE.Group(); root.add(g); rod(g, M.metal, new V3(-5.6, 0, 0), new V3(5.6, 0, 0), 0.11); for (const k of [-1, 1]) for (const [x, r, w, mt] of [[4.5, 1.45, 0.34, M.dark], [4.9, 1.05, 0.28, M.pink]]) { const o = put(g, mt, new THREE.CylinderGeometry(r, r, w, 40)); o.rotation.z = Math.PI / 2; o.position.x = k * x } upd.push(() => g.position.copy(H.L).add(H.R).multiplyScalar(0.5)) }
  if (m.cable) { const top = at(m.cable[0], m.cable[1], 0), bar = new THREE.Group(); root.add(bar); rod(bar, M.metal, new V3(-2.6, 0, 0), new V3(2.6, 0, 0), 0.13); const c = put(root, M.dark, new THREE.CylinderGeometry(0.05, 0.05, 1, 8)); upd.push(() => { bar.position.copy(H.L).add(H.R).multiplyScalar(0.5); const d = top.clone().sub(bar.position); c.scale.y = d.length(); c.position.copy(top).add(bar.position).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(UP, d.normalize()) }) }
  return { root, update: () => upd.forEach((f) => f()), dispose: () => root.traverse((o) => o.geometry?.dispose()) }
}
