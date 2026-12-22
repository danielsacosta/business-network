// Lo que comparten todos los escenarios: cómo se describe un lugar y cómo se tiende un cable.
import * as THREE from 'three'
import { setOf, type CurveId } from '../story'
import type { Builder, MatName } from './kit'

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
export type Light = [color: string, power: number, at: THREE.Vector3, reach: number]
export type Spot = [color: string, power: number, at: THREE.Vector3, to: THREE.Vector3, angle: number]
export interface Place {
  group: THREE.Group
  back: string
  fog: number
  hemi: [string, string, number]
  spots: [Spot, Spot]
  screen: Light
  fill: Light
  /** tamaño del paquete y cuánto flota sobre el cable */
  packet: number
  float: number
}
export const curves = {} as Record<CurveId, THREE.CatmullRomCurve3>
export const curve = (id: CurveId, pts: THREE.Vector3[]) => {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  c.arcLengthDivisions = 400
  curves[id] = c
}
export const OFF: Spot = ['#000', 0, V(0, 10, 0), V(0, 0, 0), 0.5]
export const put = (g: THREE.Group, m: THREE.Mesh, x: number, y: number, z: number, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m) }

export function cable(b: Builder, id: CurveId, mat: MatName, r: number, a = 0, z = 1, trimA = 0.25, trimZ = 0.25) {
  const c = curves[id], len = c.getLength(), pts: THREE.Vector3[] = []
  const lo = Math.max(a, a + trimA / len), hi = Math.min(z, z - trimZ / len), n = Math.min(320, Math.ceil(len * (hi - lo) * 9))
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(lo + ((hi - lo) * i) / n)
    if (setOf[id] === 'oficina') p.y = Math.max(p.y, r + 0.004) // reposa en el piso, no lo atraviesa
    pts.push(p)
  }
  b.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, r, 12))
}
/** En qué parte de la curva queda un punto, de 0 a 1. */
export function near(id: CurveId, p: THREE.Vector3) {
  let best = 0, d = Infinity
  for (let i = 0; i <= 600; i++) { const e = curves[id].getPointAt(i / 600).distanceTo(p); if (e < d) { d = e; best = i / 600 } }
  return best
}
