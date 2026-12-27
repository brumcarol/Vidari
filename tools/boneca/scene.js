import * as THREE from 'three'
import { makeDoll } from './doll.js'
export { THREE, makeDoll }
export function stage(canvas, w, h, dpr) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(dpr); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#fff4f7', '#d6c3e6', 2.5))
  const k = new THREE.DirectionalLight('#fff0e2', 1.75); k.position.set(9, 20, 13); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); Object.assign(k.shadow.camera, { left: -13, right: 13, top: 16, bottom: -13, near: 1, far: 50 }); k.shadow.normalBias = 0.04; k.shadow.radius = 6; k.shadow.intensity = 0.62; sc.add(k)
  const rim = new THREE.DirectionalLight('#d9c4ff', 1.6); rim.position.set(-10, 9, -12); sc.add(rim); const fill = new THREE.DirectionalLight('#ffd9e6', 0.7); fill.position.set(-12, 5, 10); sc.add(fill)
  const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.ShadowMaterial({ color: '#3b2563', opacity: 0.26 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; sc.add(fl)
  const cam = new THREE.PerspectiveCamera(22, w / h, 1, 200)
  return { r, sc, cam, key: k }
}
/** câmera de três quartos: mostra o rosto e o músculo */
export function frame(cam, c, size, yaw = -50, pitch = 8) { const d = size / 2 / Math.tan((cam.fov * Math.PI) / 360), y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180; cam.position.set(c.x + Math.sin(y) * Math.cos(p) * d, c.y + Math.sin(p) * d, c.z + Math.cos(y) * Math.cos(p) * d); cam.lookAt(c) }
