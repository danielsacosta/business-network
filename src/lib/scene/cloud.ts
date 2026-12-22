// AWS por dentro: el borde de Bogotá, la red de PROD y el lado de la VPN.
// Son servicios lógicos; aquí cada uno tiene cuerpo, pero lo que revisa y en qué orden es lo que pasa de verdad.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { CurveId } from '../story'
import { V, cable, curve, near, put, type Place } from './base'
import { Builder, Screen, sign, type MatName, type Mats } from './kit'
import { drawFlow, drawMetrics, drawRules, drawTrail } from './panels'
import * as P from './props'

/** Hasta dónde ha llegado el paquete en cada tramo, de 0 a 1. */
export interface Reach {
  go: (c: CurveId) => number
  back: (c: CurveId) => number
  /** avance de la escena de registros */
  log: number
  clock: number
}
export type Live = (r: Reach) => void

const FACE = -Math.PI / 2
const PLATE = 0.1
const smooth = THREE.MathUtils.smoothstep

// ---------- Piezas ----------

interface Box { x: number; z: number; w: number; h: number; d: number; y?: number; in?: number[]; out?: number[]; accent?: string }
const PORT_Y = 0.42
const inAt = (o: Box, i = 0) => V(o.x - o.w / 2, (o.y ?? PLATE) + PORT_Y, o.z + (o.in ?? [0])[i])
const outAt = (o: Box, i = 0) => V(o.x + o.w / 2, (o.y ?? PLATE) + PORT_Y, o.z + (o.out ?? [0])[i])

/** Puertos de fibra al frente y atrás, iguales en todos los equipos. */
function ports(b: Builder, o: Box) {
  for (const [list, s] of [[o.in ?? [0], -1], [o.out ?? [0], 1]] as const) for (const dz of list) {
    b.box('face', 0.03, 0.34, 0.36, s * (o.w / 2 + 0.002), PORT_Y, dz)
    for (const k of [-1, 1]) b.cyl('steel', 0.02, 0.02, 0.012, s * (o.w / 2 + 0.02), PORT_Y + 0.12, dz + k * 0.14, 0, Math.PI / 2, 10)
    b.pose(V(s * (o.w / 2 + 0.018), PORT_Y, dz), (s * Math.PI) / 2, 0, 1, () => P.scPort(b))
  }
}
/** Equipo de red: cuerpo negro, rejillas a los lados y puertos de fibra. */
function machine(b: Builder, o: Box) {
  b.at(o.x, o.y ?? PLATE, o.z, 0, () => {
    const { w, h, d } = o
    b.box('chassis', w + 0.16, 0.12, d + 0.16, 0, 0.06, 0)
    b.round('black', w, h - 0.1, d, 0, h / 2 + 0.05, 0, 0.05)
    b.box('steel', w + 0.02, 0.045, d + 0.02, 0, h + 0.01, 0)
    for (const s of [-1, 1]) {
      b.box('mesh', w - 0.4, h * 0.34, 0.02, 0, h * 0.34, s * (d / 2 + 0.004))
      b.box('face', w - 0.3, h * 0.3, 0.02, 0, h * 0.75, s * (d / 2 + 0.004))
      b.box('mesh', 0.02, h * 0.26, d - 0.4, s * (w / 2 + 0.004), h * 0.62, 0)
      for (let i = 0; i < 5; i++) b.led(i === 3 ? (o.accent ?? '#5ab6ff') : '#4dff88', -w / 2 + 0.24 + i * 0.13, h * 0.94, s * (d / 2 + 0.02), i % 2 ? 9 : 4, 0.035)
      for (const x of [-1, 1]) for (const y of [0.18, h - 0.08]) b.cyl('steel', 0.024, 0.024, 0.014, x * (w / 2 - 0.08), y, s * (d / 2 + 0.004), Math.PI / 2, 0, 10)
    }
    ports(b, o)
  })
}
const INSTANCE = { w: 1.5, h: 2.5, d: 2.2 }
const instance = (x: number, z: number, more: Partial<Box> = {}): Box => ({ x, z, ...INSTANCE, ...more })
/** Un servidor. `face` dice hacia qué lado mira. */
function server(b: Builder, o: Box, face: 1 | -1) {
  b.at(o.x, o.y ?? PLATE, o.z, 0, () => {
    b.at(0, 0, (face * o.d) / 2, face > 0 ? 0 : Math.PI, () => P.towerServer(b))
    ports(b, o)
  })
}
/** Base de datos: un gabinete bajo lleno de discos. */
function database(b: Builder, o: Box, face: 1 | -1, awake: boolean) {
  b.at(o.x, PLATE, o.z, 0, () => {
    const { w, h, d } = o
    b.box('chassis', w + 0.16, 0.12, d + 0.16, 0, 0.06, 0)
    b.round('black', w, h, d, 0, h / 2 + 0.06, 0, 0.05)
    b.at(0, 0, (face * d) / 2, face > 0 ? 0 : Math.PI, () => {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
        const x = -w / 2 + 0.32 + c * ((w - 0.64) / 5), y = 0.5 + r * 0.42
        b.round('face', 0.32, 0.37, 0.05, x, y, 0.01, 0.015)
        b.box('void', 0.2, 0.05, 0.02, x, y + 0.08, 0.03)
        b.box('steel', 0.22, 0.035, 0.05, x, y - 0.09, 0.045)
        b.led('#4dff88', x + 0.1, y + 0.15, 0.04, awake ? 3 + ((r * 5 + c * 3) % 9) : r === c ? 2 : 0, 0.026)
      }
      b.box(awake ? 'greenLine' : 'dimLine', w - 0.3, 0.035, 0.02, 0, h - 0.06, 0.012)
    })
    ports(b, o)
  })
}
/** Caja fuerte de las claves. */
function vault(b: Builder) {
  b.round('chassis', 2, 2.1, 1.7, 0, 1.12, 0, 0.08)
  b.round('steel', 1.66, 1.76, 0.1, 0, 1.12, 0.86, 0.05)
  b.cyl('alu', 0.62, 0.62, 0.1, 0, 1.16, 0.93, Math.PI / 2, 0, 48)
  b.add('steel', new THREE.TorusGeometry(0.3, 0.035, 10, 36), 0, 1.16, 1.06)
  for (let i = 0; i < 3; i++) b.box('steel', 0.6, 0.04, 0.04, 0, 1.16, 1.05, 0, 0, (i * Math.PI) / 3)
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.cyl('steel', 0.03, 0.03, 0.03, Math.cos(a) * 0.53, 1.16 + Math.sin(a) * 0.53, 0.985, Math.PI / 2, 0, 10) }
  for (const y of [0.55, 1.12, 1.7]) b.cyl('steel', 0.05, 0.05, 0.3, -0.86, y, 0.9, 0, 0, 14)
  b.led('#4dff88', 0.7, 1.86, 0.92, 0, 0.05)
}

/** Del puerto de un equipo al de otro: baja, corre por el piso y vuelve a subir. */
const run = (a: THREE.Vector3, z: THREE.Vector3, mid: THREE.Vector3[] = [], floor = PLATE + 0.05) => [
  a, a.clone().add(V(0.42, 0, 0)), V(a.x + 0.95, floor, a.z), V(a.x + 1.25, floor, a.z), ...mid, V(z.x - 1.25, floor, z.z), V(z.x - 0.95, floor, z.z), z.clone().add(V(-0.42, 0, 0)), z,
]
function link(b: Builder, id: CurveId, mat: MatName, start = false) {
  cable(b, id, mat, 0.045, 0, 1, start ? 0 : 0.42, 0.42)
}
function wire(b: Builder, mat: MatName, pts: THREE.Vector3[], r = 0.03) {
  b.wire(mat, r, pts.slice(1, -1).length > 2 ? [pts[0].clone().lerp(pts[1], 0.9), ...pts.slice(1, -1), pts.at(-1)!.clone().lerp(pts.at(-2)!, 0.9)] : pts)
  P.scPlug(b, pts[0], Math.PI / 2); P.scPlug(b, pts.at(-1)!, -Math.PI / 2)
}

const IDLE = new THREE.Color('#8fa6c0').multiplyScalar(0.55), PASS = new THREE.Color('#2fe57f').multiplyScalar(1.05)
type Lines = [w: number, h: number, d: number, x: number, y: number, z: number][]
/** Marco de luz que se pone verde cuando la regla deja pasar. */
function mark(group: THREE.Group, lines: Lines) {
  const mat = new THREE.MeshBasicMaterial({ color: IDLE.clone() })
  group.add(new THREE.Mesh(mergeGeometries(lines.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z))), mat))
  return (on: number) => { mat.color.copy(IDLE).lerp(PASS, on) }
}
/** Marco en la frontera de una subred: la lista de control (NACL). */
function border(group: THREE.Group, b: Builder, x: number, z: number, name = 'NACL') {
  const W = 1.5, H = 2.3
  for (const s of [-1, 1]) { b.round('chassis', 0.24, H, 0.2, x, H / 2, z + s * W, 0.03); b.box('steel', 0.32, 0.1, 0.3, x, 0.13, z + s * W) }
  b.round('chassis', 0.26, 0.42, W * 2 + 0.2, x, H + 0.12, z, 0.03)
  put(group, sign(name, 0.34, '#e8edf2', 1.1), x - 0.14, H + 0.12, z, FACE)
  const T = 0.045
  return mark(group, [[T, H - 0.2, T, x - 0.13, H / 2, z - W + 0.13], [T, H - 0.2, T, x - 0.13, H / 2, z + W - 0.13], [T, T, W * 2 - 0.26, x - 0.13, H - 0.13, z], [T, T, W * 2 - 0.26, x - 0.13, PLATE + 0.03, z]])
}
/** Jaula de luz pegada a un equipo: su grupo de seguridad. */
function guard(group: THREE.Group, o: Box, text: string, grow = 0.42) {
  const w = o.w / 2 + grow, d = o.d / 2 + grow, y = o.y ?? PLATE, T = 0.045, up = o.h + 0.3, out: Lines = []
  for (const Y of [y + 0.03, y + up]) { for (const s of [-1, 1]) out.push([w * 2, T, T, o.x, Y, o.z + s * d], [T, T, d * 2, o.x + s * w, Y, o.z]) }
  for (const a of [-1, 1]) for (const c of [-1, 1]) out.push([T, up, T, o.x + a * w, y + up / 2, o.z + c * d])
  put(group, sign(text, 0.24, '#dfe7ef', 1.05), o.x - w - 0.02, y + up + 0.2, o.z, FACE)
  return mark(group, out)
}
type Row = [label: string, value: string, state: number]
/** Tablero sobre un poste, girado hacia quien viene. */
function board(group: THREE.Group, b: Builder, x: number, z: number, ry: number, draw: ConstructorParameters<typeof Screen>[2], o: { y?: number; w?: number; h?: number; post?: boolean } = {}) {
  const { y = 2.1, w = 2.7, h = 2, post = true } = o
  b.at(x, 0, z, ry, () => {
    b.round('black', w + 0.14, h + 0.14, 0.09, 0, y, -0.06, 0.04)
    if (!post) return
    for (const s of [-1, 1]) b.box('steel', 0.07, y - h / 2 + 0.2, 0.07, s * w * 0.32, (y - h / 2 + 0.2) / 2, -0.12)
    b.box('chassis', w * 0.9, 0.06, 0.6, 0, 0.13, -0.1)
  })
  const s = new Screen(w, h, draw)
  put(group, s.mesh, x, y, z, ry)
  return s
}
const rules = (s: Screen, title: string, rows: Row[]) => s.set(title, ...rows.flat())

/** Letras pintadas en el piso, para leerlas al avanzar. */
function paint(group: THREE.Group, text: string, height: number, color: string, x: number, z: number, y = PLATE + 0.012) {
  const m = sign(text, height, color, 0.9)
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)))
  m.position.set(x, y, z)
  group.add(m)
}
function outline(b: Builder, mat: MatName, x0: number, x1: number, z0: number, z1: number, y: number, t = 0.05) {
  for (const z of [z0, z1]) b.box(mat, x1 - x0, t, t, (x0 + x1) / 2, y, z)
  for (const x of [x0, x1]) b.box(mat, t, t, z1 - z0, x, y, (z0 + z1) / 2)
}
/** Una subred: una placa con borde de luz y su rango de direcciones. */
function subnet(group: THREE.Group, b: Builder, mat: MatName, color: string, name: string, range: string, x0: number, x1: number, z0: number, z1: number, side: 1 | -1) {
  b.box('concrete', x1 - x0, PLATE, z1 - z0, (x0 + x1) / 2, PLATE / 2, (z0 + z1) / 2)
  outline(b, mat, x0, x1, z0, z1, PLATE)
  const z = side > 0 ? z1 - 1.05 : z0 + 1.05
  paint(group, name, 0.36, color, x0 + 1.12, z)
  paint(group, range, 0.27, '#c8d4e4', x0 + 0.66, z)
}

/** Datos que se mueven solos: copias, salidas. Cubos pequeños y lentos. */
function flow(group: THREE.Group, pts: THREE.Vector3[], color: string, n: number, speed: number) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = c.getLength()
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.3) }), n)
  m.frustumCulled = false
  group.add(m)
  const mat = new THREE.Matrix4(), p = V(0, 0, 0)
  return (clock: number) => {
    for (let i = 0; i < n; i++) {
      const u = ((clock * speed) / len + i / n) % 1
      c.getPointAt(u, p)
      const k = Math.min(1, u * 12, (1 - u) * 12)
      m.setMatrixAt(i, mat.makeScale(k, k, k).setPosition(p.x, p.y + 0.12, p.z))
    }
    m.instanceMatrix.needsUpdate = true
  }
}
const passed = (id: CurveId, p: THREE.Vector3) => { const u = near(id, p); return (r: number) => smooth(r, u - 0.03, u + 0.03) }
const yes = (k: number) => (k > 0.5 ? 1 : 0)

// ---------- Borde de Bogotá ----------

export function edge(mats: Mats, leds: { value: number }[]): { place: Place; live: Live } {
  const group = new THREE.Group(), b = new Builder(mats)
  const dns: Box = { x: 5.4, z: -0.6, w: 1.9, h: 1.9, d: 1.9, y: 0, accent: '#ffb13d' }
  const cf: Box = { x: 14.6, z: 2, w: 2.2, h: 1.7, d: 2.2, y: 0 }
  const store: Box = { x: 26.4, z: 2, w: 1.6, h: 3.5, d: 3.6, y: 0 }
  const F = 0.05
  curve('dns', [V(-8, F, 2.6), V(-3, F, 1.6), V(1.4, F, -0.3), V(3.5, F, -0.6), inAt(dns).add(V(-0.42, 0, 0)), inAt(dns)])
  curve('edge', [V(-8, F, 3.6), V(-2, F, 3.7), V(5, F, 3.1), V(10.4, F, 2.1), V(12.5, F, 2), inAt(cf).add(V(-0.42, 0, 0)), inAt(cf)])
  curve('waf', run(outAt(cf), inAt(store), [V(19, F, 2), V(22.4, F, 2)], F))
  curve('orig', [outAt(store), outAt(store).add(V(0.42, 0, 0)), V(28.6, F, 2), V(31, F, 2.6), V(34.5, F, 4.4), V(41, F, 6)])
  b.box('floor', 90, 0.2, 60, 16, -0.1, 4)
  b.box('concrete', 60, 8, 0.4, 14, 4, -6.6)
  for (let x = -14; x < 44; x += 2.4) b.box('black', 0.05, 8, 0.05, x, 4, -6.38)
  for (let i = 0; i < 11; i++) if (i !== 2 && i !== 6) b.at(-1.2 + i * 2.9, 0, -3.5, 0, () => P.cabinet(b, '#ffb13d', i))
  b.at(13, 6.55, -4.3, 0, () => P.tray(b, 34))
  for (let i = 0; i < 6; i++) { b.box('tubeLight', 2.2, 0.05, 0.12, 1 + i * 5.4, 7.5, 0); b.box('chassis', 2.6, 0.1, 0.4, 1 + i * 5.4, 7.58, 0) }

  machine(b, dns); machine(b, cf)
  link(b, 'dns', 'yellow', true); link(b, 'edge', 'yellow', true); link(b, 'waf', 'blue')
  cable(b, 'orig', 'yellow', 0.045, 0, 1, 0.42, 0)
  P.scPlug(b, inAt(dns), FACE); P.scPlug(b, inAt(cf), FACE); P.scPlug(b, outAt(cf), -FACE); P.scPlug(b, inAt(store), FACE); P.scPlug(b, outAt(store), -FACE)

  // Copias guardadas: cada casilla es un archivo. La de esta página está vacía.
  b.at(store.x, 0, store.z, 0, () => {
    const { w, h, d } = store
    b.box('chassis', w + 0.16, 0.12, d + 0.16, 0, 0.06, 0)
    b.round('black', w, h - 0.06, d, 0, h / 2 + 0.06, 0, 0.05)
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
      const z = -d / 2 + 0.28 + c * ((d - 0.56) / 7), y = 0.98 + r * 0.42
      if (r === 2 && c === 4) { b.box('void', 0.03, 0.37, 0.4, -w / 2, y, z); continue }
      b.round('face', 0.05, 0.37, 0.4, -w / 2 - 0.01, y, z, 0.015)
      b.box((['blue', 'grey', 'grey', 'teal', 'grey'] as const)[(r * 3 + c * 5) % 5], 0.02, 0.14, 0.28, -w / 2 - 0.04, y + 0.05, z)
      b.led('#4dff88', -w / 2 - 0.045, y - 0.11, z + 0.1, (r + c) % 3 ? 0 : 5, 0.024)
    }
    ports(b, store)
  })
  const empty = mark(group, (() => { const y = 0.98 + 0.84, z = store.z - store.d / 2 + 0.28 + 4 * ((store.d - 0.56) / 7), x = store.x - store.w / 2 - 0.05; return [[0.03, 0.03, 0.44, x, y + 0.2, z], [0.03, 0.03, 0.44, x, y - 0.2, z], [0.03, 0.42, 0.03, x, y, z + 0.21], [0.03, 0.42, 0.03, x, y, z - 0.21]] as Lines })())

  // El WAF: un aro por cada regla
  const hoops = [18.4, 19.5, 20.6, 21.7].map((x) => {
    for (const s of [-1, 1]) b.round('chassis', 0.2, 2.1, 0.16, x, 1.05, cf.z + s * 1.05, 0.03)
    b.round('chassis', 0.2, 0.2, 2.26, x, 2.1, cf.z, 0.03)
    const T = 0.04
    return { set: mark(group, [[T, 1.9, T, x - 0.1, 1, cf.z - 0.94], [T, 1.9, T, x - 0.1, 1, cf.z + 0.94], [T, T, 1.9, x - 0.1, 1.95, cf.z], [T, T, 1.9, x - 0.1, 0.05, cf.z]]), on: passed('waf', V(x, 0.05, cf.z)) }
  })
  b.box('steel', 3.5, 0.06, 0.06, 20.05, 2.26, cf.z - 1.05); b.box('steel', 3.5, 0.06, 0.06, 20.05, 2.26, cf.z + 1.05)
  put(group, sign('WAF', 0.42, '#ffffff', 1), 18.28, 2.42, cf.z, FACE)
  put(group, sign('ROUTE 53', 0.24, '#ffd9a0', 1.2), dns.x, 1.43, dns.z + 0.98)
  put(group, sign('CLOUDFRONT', 0.24, '#dfeaff', 1.2), cf.x, 1.28, cf.z + 1.13)
  put(group, sign('COPIAS GUARDADAS', 0.26, '#dfeaff', 1.1), store.x - 0.82, 3.42, store.z, FACE)
  put(group, sign('AWS, borde de Bogotá', 0.9, '#f2f6ff', 1.3, 740), 1.6, 7.05, -6.36)
  paint(group, 'HACIA VIRGINIA', 0.6, '#ffd9a0', 33.4, 1.6, 0.012)

  const TILT = -0.72
  const bDns = board(group, b, 8.7, -1.7, TILT, drawRules, { w: 3.1, h: 2.2, y: 2.75 })
  const bCf = board(group, b, 16.8, -1.1, TILT, drawRules, { w: 2.7, h: 1.7, y: 2.6 })
  const bWaf = board(group, b, 23.1, -1.3, TILT, drawRules, { w: 3.1, h: 2.6, y: 3.05 })
  leds.push(b.build(group))

  const live: Live = ({ go, back }) => {
    const q = go('dns'), a = back('dns'), e = go('edge'), w = go('waf'), o = go('orig')
    rules(bDns, 'Route 53', [
      ['Preguntan por', 'www.empresa.com', yes(q)], ['El registro es', 'A, alias de CloudFront', q > 0.97 ? 1 : 0],
      ['Responde', a > 0 || q >= 1 ? '192.0.2.44, borde de Bogotá' : '', q >= 1 ? 1 : 0],
    ])
    rules(bCf, 'CloudFront', [['Candado TLS', e > 0.97 ? 'abierto aquí' : 'cerrado', e > 0.97 ? 1 : 0], ['Petición', e > 0.97 ? 'GET /' : '', e > 0.97 ? 1 : 0]])
    const on = hoops.map((h) => { const k = h.on(w); h.set(k); return yes(k) })
    rules(bWaf, 'WAF', [['Dirección con mala fama', 'no está en la lista', on[0]], ['Pedidos por minuto', 'dentro del límite', on[1]], ['Inyección SQL', 'no hay', on[2]], ['Código malicioso', 'no hay', on[3]]].map(([k, v, s]) => [k, s ? v : 'revisando', s] as Row))
    empty(w > 0.97 || o > 0 ? 1 : 0)
  }
  const place: Place = {
    group, back: '#07090d', fog: 0.02, packet: 0.42, float: 0.27, hemi: ['#8aa6d0', '#14161c', 0.62],
    spots: [['#ffe2bd', 300, V(0, 15, 12), V(6, 1, -1), 0.72], ['#c8dcff', 380, V(18, 16, 13), V(21, 1, 0), 0.74]],
    screen: ['#dce9ff', 12, V(6, 4.4, 3), 13], fill: ['#9cc8ff', 8, V(6, 4, 3), 13],
  }
  return { place, live }
}

// ---------- La región, por fuera ----------

const DOOR = 27.5
export const GATE = V(DOOR, 0, 10), OPEN = V(DOOR, 0, -8)
/** Una sola fachada con dos puertas. Detrás de cada una hay redes distintas. */
function facade(group: THREE.Group, b: Builder, shut: number) {
  const H = 8.6
  b.box('floor', 150, 0.2, 100, 36, -0.1, 0)
  b.box('concrete', 1, H, 16, 28, H / 2, 20.4)
  b.box('concrete', 1, H, 13.2, 28, H / 2, 1)
  b.box('concrete', 1, H, 18, 28, H / 2, -19.4)
  b.box('concrete', 1, H - 5.6, 60, 28, 5.6 + (H - 5.6) / 2, 0)
  for (let z = -27; z < 28; z += 2.4) if (Math.abs(z - GATE.z) > 2.7 && Math.abs(z - OPEN.z) > 2.7) b.box('black', 0.04, H, 0.05, 27.48, H / 2, z)
  b.box('whiteLine', 0.06, 0.05, 56, 27.47, H - 0.25, 0)
  for (const z of [GATE.z, OPEN.z]) b.at(DOOR, 0, z, 0, () => {
    for (const s of [-1, 1]) {
      b.round('chassis', 1.3, 5.6, 0.6, 0, 2.8, s * 2.35, 0.06)
      b.box('steel', 1.34, 0.12, 0.64, 0, 0.3, s * 2.35)
    }
    b.round('chassis', 1.5, 0.95, 5.3, 0, 5.2, 0, 0.06)
  })
  // La otra puerta se ve cerrada desde este lado
  b.box('black', 0.1, 4.8, 4.2, DOOR + 0.3, 2.4, shut)
  for (let y = 0.4; y < 4.7; y += 0.42) b.box('chassis', 0.06, 0.34, 4.1, DOOR + 0.24, y, shut)
  // La pública queda iluminada y sin barrera
  for (const s of [-1, 1]) b.box('whiteLine', 0.05, 4.6, 0.06, 26.84, 2.35, OPEN.z + s * 2.05)
  b.box('whiteLine', 0.05, 0.06, 4.1, 26.84, 4.68, OPEN.z)
  put(group, sign('AWS', 1.7, '#f2f6ff', 1.5, 780), 27.42, 7.1, 1, FACE)
  put(group, sign('Virginia, us-east-1', 0.62, '#c8d4e4', 1.1), 27.42, 5.95, 1, FACE)
  put(group, sign('ENTRADA PÚBLICA', 0.52, '#ffffff', 1.3), OPEN.x - 0.77, 5.2, OPEN.z, FACE)
  put(group, sign('SOLO TÚNEL VPN', 0.52, '#ffffff', 1.1), GATE.x - 0.77, 5.2, GATE.z, FACE)
}
const racks = (b: Builder, x: number, z: number, ry: number, n: number, accent: string, seed: number) => {
  for (let i = 0; i < n; i++) b.at(x + i * 2.36, 0, z, ry, () => P.cabinet(b, accent, i + seed))
  b.at(x + (n - 1) * 1.18, 6.52, z + (ry ? 0.8 : -0.8), 0, () => P.tray(b, n * 2.36))
}

// ---------- PROD ----------

export function prod(mats: Mats, leds: { value: number }[]): { place: Place; live: Live } {
  const group = new THREE.Group(), b = new Builder(mats), A = -12, B = -4
  facade(group, b, GATE.z)
  const igw: Box = { x: 29.6, z: -8, w: 1.5, h: 1.5, d: 1.9, y: 0, out: [0], accent: '#ffffff' }
  const albA: Box = { x: 38, z: A, w: 1.9, h: 1.4, d: 2.4, out: [0, 0.75, -0.75] }, albB: Box = { ...albA, z: B, out: [0, -0.75] }
  const app: Box = instance(50, A, { in: [0, 0.6] }), appB: Box = instance(50, B, { in: [0, -0.6] }), fresh = instance(55, -14.3)
  const db: Box = { x: 64, z: A, w: 2.5, h: 2.6, d: 2.2, out: [] }, dbB: Box = { ...db, z: B }
  const nat: Box = { x: 41, z: -14.8, w: 1.2, h: 1, d: 1.1 }, natB: Box = { ...nat, z: -1.2 }
  const eni: Box = { x: 51.8, z: -15.5, w: 0.9, h: 0.7, d: 0.7 }
  const f = PLATE + 0.05

  curve('igw', [V(6, 0.07, -3.4), V(13, 0.07, -5), V(20, 0.07, -7.4), V(24.4, 0.07, -8), V(27.6, 0.07, -8), inAt(igw).add(V(-0.42, 0, 0)), inAt(igw)])
  curve('alb', run(outAt(igw), inAt(albA), [V(32.6, 0.08, -9.2), V(33.8, f, -11.2), V(34.9, f, -11.95)], f))
  curve('app', run(outAt(albA), inAt(app), [V(43, f, A + 0.35), V(46.2, f, A)]))
  curve('db', run(outAt(app), inAt(db), [V(55, f, A + 0.4), V(59, f, A)]))
  cable(b, 'igw', 'yellow', 0.045, 0, 1, 0, 0.42)
  link(b, 'alb', 'blue'); link(b, 'app', 'blue'); link(b, 'db', 'blue')
  for (const [o, side] of [[igw, 'in'], [igw, 'out'], [albA, 'in'], [albA, 'out'], [app, 'in'], [app, 'out'], [db, 'in']] as const) P.scPlug(b, side === 'in' ? inAt(o) : outAt(o), side === 'in' ? FACE : -FACE)

  // La VPC y sus seis subredes, repartidas en dos zonas
  outline(b, 'whiteLine', 31.6, 70, -17.2, 1.2, 0.03, 0.07)
  paint(group, 'VPC PROD', 0.95, '#ffffff', 33.1, -6.2, 0.012)
  paint(group, '10.30.0.0/16', 0.42, '#c8d4e4', 32.2, -6.2, 0.012)
  for (const [z0, z1, side, n] of [[-16.6, -9.6, -1, 1], [-6.4, 0.6, 1, 2]] as const) {
    const L = n === 1 ? 'A' : 'B'
    subnet(group, b, 'whiteLine', '#ffffff', `PÚBLICA ${L}`, `10.30.${n}.0/24`, 34.4, 43, z0, z1, side)
    subnet(group, b, 'blueLine', '#8ccbff', `APLICACIÓN ${L}`, `10.30.1${n}.0/24`, 46.2, 57.4, z0, z1, side)
    subnet(group, b, 'greenLine', '#8ff0bd', `DATOS ${L}`, `10.30.2${n}.0/24`, 60.4, 69, z0, z1, side)
    const z = n === 1 ? z0 + 0.3 : z1 - 0.3
    b.box('steel', 0.1, 5.2, 0.1, 34.5, 2.6, z); b.round('chassis', 0.1, 0.9, 3, 34.5, 5.1, z - side * 1.4, 0.03)
    put(group, sign(`ZONA ${L}`, 0.72, '#ffffff', 1.3), 34.43, 5.1, z - side * 1.4, FACE)
  }

  machine(b, igw); machine(b, albA); machine(b, albB); machine(b, nat); machine(b, natB); machine(b, eni)
  server(b, app, 1); server(b, appB, -1)
  database(b, db, 1, true); database(b, dbB, -1, false)
  // Cada balanceador puede entregar en cualquiera de las dos zonas
  wire(b, 'grey', run(outAt(albA, 1), inAt(appB, 1), [V(42.4, f, -10.4), V(44.4, 0.06, -7.4), V(46.2, f, -4.9)]))
  wire(b, 'grey', run(outAt(albB, 1), inAt(app, 1), [V(42.4, f, -5.6), V(44.4, 0.06, -8.6), V(46.2, f, -11.1)]))
  wire(b, 'grey', run(outAt(albB), inAt(appB)))
  wire(b, 'grey', run(outAt(igw).add(V(0, 0, 0.6)), inAt(albB), [V(32.6, 0.08, -6.6), V(33.8, f, -4.8)]))
  b.pose(outAt(igw).add(V(0.018, 0, 0.6)), Math.PI / 2, 0, 1, () => P.scPort(b))
  wire(b, 'grey', run(outAt(appB), inAt(db), [V(56, f, -5), V(58.6, 0.06, -8.6), V(60.4, f, -11.1)]).slice(0, -4).concat(V(61.4, f, A + 0.7), inAt(db).add(V(-0.42, 0, 0.6)), inAt(db).add(V(0, 0, 0.6))))
  b.pose(inAt(db).add(V(-0.018, 0, 0.6)), FACE, 0, 1, () => P.scPort(b))
  // Copia sincrónica entre las dos bases
  const copy = [V(64.6, 0.5, A + 1.12), V(64.6, 0.5, A + 1.5), V(64.6, f, A + 2), V(64.6, 0.06, -8), V(64.6, f, B - 2), V(64.6, 0.5, B - 1.5), V(64.6, 0.5, B - 1.12)]
  b.wire('leaf', 0.06, copy)
  for (const [z, s] of [[A + 1.12, 0], [B - 1.12, Math.PI]] as const) { b.pose(V(64.6, 0.5, z), s, 0, 1, () => P.scPort(b)); P.scPlug(b, V(64.6, 0.5, z), s) }
  // Salida a internet: la aplicación puede salir por el NAT, pero nadie puede entrar por ahí
  const away = [V(49.25, 0.52, A - 0.7), V(48.7, 0.4, A - 0.75), V(48.2, f, -13.4), V(46.8, f, -15.4), V(43.6, f, -14.9), V(42.2, 0.4, -14.8), V(41.6, 0.52, -14.8)]
  const leave = [V(40.4, 0.52, -14.8), V(39.9, 0.4, -14.8), V(38.8, f, -14.9), V(35.4, f, -14.6), V(33.2, 0.08, -11.4), V(31.8, 0.08, -9), V(31, 0.3, -8.6), V(30.35, 0.42, -8.6)]
  b.wire('orange', 0.03, away); b.wire('orange', 0.03, leave)
  // Las claves viven en otro servicio; se llega por una interfaz dentro de la red
  b.at(51.8, 0, -20.2, 0, () => vault(b))
  b.wire('grey', 0.03, [V(51.8, 0.5, -19.35), V(51.8, 0.2, -18.6), V(51.8, 0.07, -17.6), V(51.8, 0.2, -16.3), V(51.8, 0.4, -15.86)])
  const key = [V(51.8, 0.4, -15.14), V(51.7, 0.2, -14.6), V(51, f, -14), V(50.3, 0.2, -13.6), V(50.2, 0.4, A - 1.1)]
  b.wire('grey', 0.03, key)

  // El balanceador es uno solo, con un pie en cada zona
  for (const z of [A, B]) b.box('steel', 0.14, 2.7, 0.14, 38, 2.85, z)
  b.round('chassis', 0.5, 0.62, 8.8, 38, 4.4, -8, 0.05)
  b.box('whiteLine', 0.03, 0.03, 8.5, 37.74, 4.14, -8)
  put(group, sign('APPLICATION LOAD BALANCER', 0.36, '#ffffff', 0.95), 37.73, 4.45, -8, FACE)

  racks(b, 35.4, -17.9, 0, 3, '#e6f2ff', 1); racks(b, 59.6, -17.9, 0, 4, '#5fe39a', 3)
  racks(b, 35.4, 1.9, Math.PI, 3, '#e6f2ff', 4); racks(b, 47, 1.9, Math.PI, 4, '#5ab6ff', 2)

  // Pared de registros, al fondo
  b.box('concrete', 0.5, 8, 26, 74, 4, -8)
  const wall = (z: number, draw: ConstructorParameters<typeof Screen>[2]) => board(group, b, 73.6, z, FACE, draw, { y: 3.9, w: 5.2, h: 3.5, post: false })
  const cpu = wall(-13.7, drawMetrics), logs = wall(-8, drawFlow), trail = wall(-2.3, drawTrail)

  // Lo que revisa cada frontera
  const nacl1 = border(group, b, 34.4, -11.75), nacl2 = border(group, b, 46.2, A), nacl3 = border(group, b, 60.4, A)
  for (const x of [34.4, 46.2, 60.4]) border(group, b, x, x === 34.4 ? -4.3 : B)
  const sg1 = guard(group, albA, 'sg-balanceador: 443'), sg2 = guard(group, app, 'sg-aplicacion: 8080'), sg3 = guard(group, db, 'sg-datos: 5432')
  for (const o of [albB, appB, dbB]) guard(group, o, o === albB ? 'sg-balanceador: 443' : o === appB ? 'sg-aplicacion: 8080' : 'sg-datos: 5432')
  const at = {
    n1: passed('alb', V(34.4, f, -11.75)), s1: passed('alb', inAt(albA).add(V(-0.42, 0, 0))),
    n2: passed('app', V(46.2, f, A)), s2: passed('app', inAt(app).add(V(-0.42, 0, 0))),
    n3: passed('db', V(60.4, f, A)), s3: passed('db', inAt(db).add(V(-0.42, 0, 0))),
  }
  const bIgw = board(group, b, 28.9, -8, FACE, drawRules, { y: 2.75, w: 2.9, h: 1.9, post: false })
  b.box('steel', 0.1, 0.4, 0.1, 29.1, 1.7, -8.6); b.box('steel', 0.1, 0.4, 0.1, 29.1, 1.7, -7.4)
  const TILT = -0.98
  const p1 = board(group, b, 36.6, -15.4, TILT, drawRules, { w: 3, h: 2.2, y: 2.9 })
  const p2 = board(group, b, 48.2, -15.5, TILT, drawRules, { w: 3.1, h: 2.5, y: 3 })
  const p3 = board(group, b, 62.4, -15.5, TILT, drawRules, { w: 3.1, h: 2.5, y: 3 })
  leds.push(b.build(group))

  // Servidor nuevo: aparece cuando la alarma lo pide
  const extra = new THREE.Group(), eb = new Builder(mats)
  server(eb, { ...fresh, x: 0, z: 0, y: 0 }, 1)
  eb.build(extra).value = 0
  extra.position.set(fresh.x, PLATE, fresh.z)
  group.add(extra)
  // Cuando el balanceador lo registra, queda conectado y con el mismo grupo de seguridad
  const joined = new THREE.Group(), jb = new Builder(mats)
  wire(jb, 'grey', run(outAt(albA, 2), inAt(fresh), [V(43, f, -12.9), V(46.2, f, -12.9), V(50, f, -13.7)]))
  jb.build(joined).value = 0
  guard(joined, fresh, 'sg-aplicacion: 8080')(1)
  group.add(joined)
  const slot = mark(group, (() => { const w = 0.95, d = 1.3, x = fresh.x, z = fresh.z, y = PLATE + 0.03, out: Lines = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push([0.28, 0.04, 0.04, x - w + 0.24 + i * 0.47, y, z + s * d], [0.04, 0.04, 0.38, x + s * w, y, z - d + 0.32 + i * 0.65]); return out })())

  put(group, sign('INTERNET GATEWAY', 0.17, '#ffffff', 1.1), 28.83, 1.2, -8, FACE)
  for (const [o, s] of [[albA, 1], [albB, -1]] as const) put(group, sign('BALANCEADOR', 0.22, '#e8edf2', 1.1), o.x, PLATE + 1.06, o.z + s * 1.22, s > 0 ? 0 : Math.PI)
  for (const [o, s] of [[nat, 1], [natB, -1]] as const) put(group, sign('NAT GATEWAY', 0.15, '#ffc9a3', 1.1), o.x, PLATE + 0.76, o.z + s * 0.57, s > 0 ? 0 : Math.PI)
  for (const [o, s] of [[app, 1], [appB, -1]] as const) put(group, sign('APLICACIÓN', 0.17, '#e8edf2', 1), o.x - 0.12 * s, PLATE + 2.3, o.z + s * 1.13, s > 0 ? 0 : Math.PI)
  put(group, sign('BASE PRINCIPAL', 0.2, '#8ff0bd', 1.2), db.x, PLATE + 2.88, db.z + 1.1)
  put(group, sign('COPIA EN ESPERA', 0.2, '#c8d4e4', 1), dbB.x, PLATE + 2.88, dbB.z - 1.1, Math.PI)
  put(group, sign('SECRETS MANAGER', 0.2, '#e8edf2', 1.1), 51.8, 2.42, -19.33)
  paint(group, 'COPIA SINCRÓNICA', 0.34, '#8ff0bd', 63.9, -8, 0.012)
  paint(group, 'AUTO SCALING', 0.36, '#8ccbff', 56.6, -12.3)
  const mirror = flow(group, copy, '#5fe39a', 5, 0.9), escape = flow(group, away, '#ff9a5c', 2, 0.8), escape2 = flow(group, leave, '#ff9a5c', 3, 0.8)

  const live: Live = ({ go, back, log, clock }) => {
    const i = go('igw'), l = go('alb'), a = go('app'), d = go('db'), db_ = back('db'), ab = back('app')
    rules(bIgw, 'Internet Gateway', [['Llega a la dirección pública', '192.0.2.80', i > 0.8 ? 1 : 0], ['La cambia por la privada', i > 0.97 || l > 0 ? '10.30.1.10' : '', i > 0.97 || l > 0 ? 1 : 0]])
    const k = { n1: at.n1(l), s1: at.s1(l), n2: at.n2(a), s2: at.s2(a), n3: at.n3(d), s3: at.s3(d) }
    nacl1(k.n1); nacl2(k.n2); nacl3(k.n3); sg1(k.s1); sg2(k.s2); sg3(k.s3)
    rules(p1, 'Entrada al balanceador', [['NACL, regla 100', 'TCP 443: permitir', yes(k.n1)], ['sg-balanceador', '443, solo desde CloudFront', yes(k.s1)], ['Servidor elegido', l > 0.97 ? '10.30.11.10, zona A, sano' : '', l > 0.97 ? 1 : 0]])
    rules(p2, 'Entrada a la aplicación', [
      ['Tabla de rutas', '10.30.0.0/16: local', a > 0.1 ? 1 : 0], ['NACL, regla 100', '8080 desde 10.30.1.0/24', yes(k.n2)], ['sg-aplicacion', '8080, solo desde sg-balanceador', yes(k.s2)],
      ['Al volver', 'el grupo recuerda la conexión', ab > 0.1 ? 1 : 0],
    ])
    rules(p3, 'Entrada a los datos', [
      ['Tabla de rutas', '10.30.0.0/16: local', d > 0.1 ? 1 : 0], ['NACL, regla 100', '5432 desde 10.30.11.0/24', yes(k.n3)], ['sg-datos', '5432, solo desde sg-aplicacion', yes(k.s3)],
      ['Al volver', 'el grupo recuerda la conexión', db_ > 0.1 ? 1 : 0],
    ])
    cpu.set(Math.round(log * 20))
    logs.set(l < 1 ? 0 : Math.max(1, Math.min(4, Math.round(log * 8))))
    trail.set(log > 0.72 ? 3 : log > 0.6 ? 2 : 1)
    const up = smooth(log, 0.62, 0.86)
    extra.visible = up > 0.01
    extra.scale.set(1, Math.max(0.01, up), 1)
    slot(up)
    joined.visible = log > 0.88
    mirror(clock); escape(clock); escape2(clock)
  }
  const place: Place = {
    group, back: '#07090d', fog: 0.013, packet: 0.42, float: 0.27, hemi: ['#8aa6d0', '#14161c', 0.62],
    spots: [['#c8dcff', 420, V(12, 17, -14), V(28, 3, -4), 0.62], ['#d6e4ff', 900, V(44, 27, 6), V(52, 0, -9), 0.72]],
    screen: ['#e6f0ff', 20, V(35.5, 5.4, -8), 16], fill: ['#9cc8ff', 10, V(33.5, 5.4, -8), 16],
  }
  return { place, live }
}

// ---------- Lado de la VPN ----------

export function vpn(mats: Mats, leds: { value: number }[]): { place: Place; live: Live } {
  const group = new THREE.Group(), b = new Builder(mats), D = 4.6, S = 15.4
  facade(group, b, OPEN.z)
  const e1: Box = { x: 32.6, z: 8, w: 1.5, h: 1.5, d: 1.7, y: 0, accent: '#8b7bff' }, e2: Box = { ...e1, z: 12 }
  const tgw: Box = { x: 40.6, z: 10, w: 2.4, h: 2.1, d: 3.4, y: 0, in: [-0.8, 0.8], out: [-1.1, 0, 1.1], accent: '#ffb13d' }
  const dev = instance(56, D), stg = instance(56, S)
  const f = PLATE + 0.05
  curve('vpnIn', [V(4, 0.07, 6), V(12, 0.07, 7.4), V(19.5, 0.07, 9.2), V(24.4, 0.07, 9.7), V(27.6, 0.07, 9.5), V(30, 0.07, 8.5), inAt(e1).add(V(-0.42, 0, 0)), inAt(e1)])
  curve('vpn2', [V(4, 0.07, 8.6), V(12, 0.07, 9.6), V(19.5, 0.07, 10.7), V(24.4, 0.07, 10.7), V(27.6, 0.07, 10.7), V(30, 0.07, 11.6), inAt(e2).add(V(-0.42, 0, 0)), inAt(e2)])
  curve('tgw', run(outAt(e1), inAt(tgw, 0), [V(36.4, 0.06, 8.7)], 0.06))
  const into = (o: Box, i: number) => run(outAt(tgw, i), inAt(o), [V(44.2, 0.06, i ? 12.6 : 7.4), V(46.6, f, o.z + (i ? -0.5 : 0.5)), V(48.6, f, o.z), V(52, f, o.z)])
  curve('dev', into(dev, 0)); curve('stg', into(stg, 2))
  for (const id of ['vpnIn', 'vpn2'] as const) link(b, id, 'yellow', true)
  link(b, 'tgw', 'blue'); link(b, 'dev', 'blue'); link(b, 'stg', 'blue')
  for (const p of [inAt(e1), inAt(e2), inAt(tgw), inAt(dev), inAt(stg)]) P.scPlug(b, p, FACE)
  for (const p of [outAt(e1), outAt(tgw), outAt(tgw, 2)]) P.scPlug(b, p, -FACE)
  wire(b, 'grey', run(outAt(e2), inAt(tgw, 1), [V(36.4, 0.06, 11.3)], 0.06))
  // El puerto de PROD está tapado: no hay conexión
  b.pose(outAt(tgw, 1).add(V(0.02, 0, 0)), Math.PI / 2, 0, 1, () => P.scPort(b, true))
  machine(b, e1); machine(b, e2); machine(b, tgw)
  b.round('chassis', 1.7, 0.5, 2.6, tgw.x, 2.4, tgw.z, 0.06)
  for (let i = 0; i < 8; i++) b.led(i % 3 ? '#4dff88' : '#ffb13d', tgw.x - 0.86, 2.42, tgw.z - 0.9 + i * 0.25, 3 + i, 0.05)

  // Dos cuentas, dos redes
  const net = (z: number, side: 1 | -1, name: string, line: MatName, color: string, cidr: string, att: string, app: string, o: Box) => {
    const z0 = z - 3.4, z1 = z + 3.4
    outline(b, line, 46, 60.6, z0 - 0.4, z1 + 0.4, 0.03, 0.07)
    subnet(group, b, 'dimLine', '#c8d4e4', 'CONEXIÓN', att, 46.6, 50, z0, z1, side)
    subnet(group, b, line, color, 'APLICACIÓN', app, 51.6, 60, z0, z1, side)
    paint(group, `VPC ${name}`, 0.62, color, 45.2, z + side * 1.9, 0.012)
    paint(group, cidr, 0.3, '#c8d4e4', 44.55, z + side * 1.9, 0.012)
    server(b, o, side > 0 ? -1 : 1)
    // Interfaz por la que el Transit Gateway asoma en la red
    for (const s of [-1, 1]) b.round('chassis', 0.5, 0.62, 0.14, 48.4, PLATE + 0.31, z + s * 0.42, 0.03)
    b.round('chassis', 0.5, 0.14, 0.98, 48.4, PLATE + 0.95, z, 0.03)
    for (const s of [-1, 1]) b.box('chassis', 0.5, 0.4, 0.14, 48.4, PLATE + 0.7, z + s * 0.42)
    b.led(color, 48.14, PLATE + 0.95, z, 6, 0.05)
    put(group, sign('CUENTA ' + name, 0.62, color, 1.5), 45.98, 4.5, z + side * 1.2, FACE)
    b.box('steel', 0.1, 4.7, 0.1, 46.1, 2.35, z + side * 3.5); b.round('chassis', 0.1, 0.9, 5.2, 46.06, 4.5, z + side * 1.2, 0.03)
    put(group, sign(name, 0.26, color, 1.3), o.x - 0.1, PLATE + 2.3, z - side * 1.13, side > 0 ? Math.PI : 0)
    return { nacl: border(group, b, 51.6, z), sg: guard(group, o, `sg-${name.toLowerCase()}: 80`) }
  }
  const nd = net(D, -1, 'DEV', 'amberLine', '#ffb13d', '10.20.0.0/20', '10.20.0.0/28', '10.20.10.0/24', dev)
  const ns = net(S, 1, 'STAGING', 'blueLine', '#5ab6ff', '10.20.16.0/20', '10.20.16.0/28', '10.20.20.0/24', stg)
  racks(b, 49, -0.9, 0, 5, '#ffb13d', 0); racks(b, 49, 20.9, Math.PI, 5, '#5ab6ff', 3)
  b.box('concrete', 0.5, 8, 30, 64, 4, 10)

  const T1 = -0.95
  const bE = board(group, b, 34.2, 4.6, T1, drawRules, { w: 3, h: 2.4, y: 2.3 }), bT = board(group, b, 41.2, 6.2, T1, drawRules, { w: 3.3, h: 2.7, y: 2.55 })
  const bD = board(group, b, 53.8, 1.6, T1, drawRules, { w: 3, h: 2.2, y: 3.1 }), bS = board(group, b, 53.8, 18.4, -Math.PI - T1, drawRules, { w: 3, h: 2.2, y: 3.1 })
  leds.push(b.build(group))
  for (const [o, n] of [[e1, '1'], [e2, '2']] as const) for (const s of [-1, 1]) put(group, sign(`TÚNEL ${n}`, 0.24, '#cfc8ff', 1.2), o.x, 1.13, o.z + s * 0.87, s > 0 ? 0 : Math.PI)
  put(group, sign('TRANSIT GATEWAY', 0.27, '#ffffff', 1.2), tgw.x - 0.862, 2.62 + 0.36, tgw.z, FACE)
  put(group, sign('PROD, sin conexión', 0.15, '#ff9a90', 1.1), outAt(tgw).x + 0.03, 0.8, tgw.z, -FACE)
  paint(group, 'ZONA A', 0.4, '#c8d4e4', 31, 6.7, 0.012); paint(group, 'ZONA B', 0.4, '#c8d4e4', 31, 13.3, 0.012)

  const at = {
    dn: passed('dev', V(51.6, f, D)), ds: passed('dev', inAt(dev).add(V(-0.42, 0, 0))),
    sn: passed('stg', V(51.6, f, S)), ss: passed('stg', inAt(stg).add(V(-0.42, 0, 0))),
  }
  const live: Live = ({ go }) => {
    const v = go('vpnIn'), t = go('tgw'), d = go('dev'), s = go('stg'), q = yes(at.dn(d)), w = yes(at.sn(s))
    rules(bE, 'Túnel 1', [['Con el router de la oficina', 'IPsec activo', 1], ['Rutas por BGP', 'AS 65010 con AS 64512', 1], ['El paquete', v > 0.97 || t > 0 ? 'descifrado y completo' : 'viene cifrado', v > 0.97 || t > 0 ? 1 : 0]])
    rules(bT, 'Tabla de rutas de la VPN', [['10.20.0.0/20', 'VPC DEV', d > 0 ? 1 : 0], ['10.20.16.0/20', 'VPC STAGING', s > 0 ? 1 : 0], ['10.30.0.0/16', 'PROD: no hay ruta', 2]])
    nd.nacl(at.dn(d)); nd.sg(at.ds(d)); ns.nacl(at.sn(s)); ns.sg(at.ss(s))
    for (const [p, name, x, y] of [[bD, 'dev', q, yes(at.ds(d))], [bS, 'staging', w, yes(at.ss(s))]] as const) rules(p, `Entrada a ${name.toUpperCase()}`, [['NACL, regla 100', '80 desde 10.10.99.0/24', x], [`sg-${name}`, '80, solo desde la VPN', y]])
  }
  const place: Place = {
    group, back: '#07090d', fog: 0.014, packet: 0.42, float: 0.27, hemi: ['#8aa6d0', '#14161c', 0.6],
    spots: [['#c8dcff', 260, V(12, 17, 17), V(28, 3, 9), 0.5], ['#d6e4ff', 700, V(38, 25, 10), V(48, 0, 10), 0.7]],
    screen: ['#dce6ff', 18, V(33, 5, 10), 15], fill: ['#9cc8ff', 9, V(33, 5, 10), 15],
  }
  return { place, live }
}
