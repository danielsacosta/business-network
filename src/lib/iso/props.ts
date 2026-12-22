// Equipos y muebles. Cada equipo se abre de verdad: la tapa es una pieza aparte y adentro están sus partes.
import * as THREE from 'three'
import { Piece, Screen, V, orient, sign, type Inks, type Tone } from './kit'

export interface Prop {
  group: THREE.Group
  /** puertos en coordenadas del equipo, sobre la cara por donde entra el cable */
  ports: Record<string, THREE.Vector3>
  /** punto por donde cruza el paquete adentro */
  core: THREE.Vector3
  /** 0 cerrado, 1 abierto */
  open: (k: number) => void
  size: THREE.Vector3
}
const make = (mat: Inks, ...pieces: Piece[]) => { const g = new THREE.Group(); const parts = pieces.map((p) => { const q = p.build(mat); g.add(q); return q }); return { g, parts } }

/** Puerto de red: marco, hueco, pestaña y contactos. Mira hacia +z. */
function jack(p: Piece, x: number, y: number, z: number, s = 0.17) {
  p.box(s, s * 0.92, 0.03, x, y, z + 0.01, 'pale', { ink: 0.018 })
  p.box(s * 0.7, s * 0.5, 0.012, x, y + s * 0.3, z + 0.028, 'dark', { ink: false })
  p.box(s * 0.34, s * 0.2, 0.012, x, y + s * 0.12, z + 0.028, 'dark', { ink: false })
}
function chip(p: Piece, w: number, d: number, x: number, y: number, z: number, tone: Tone = 'dark') {
  p.box(w, 0.05, d, x, y, z, tone, { ink: 0.018 })
  p.box(w * 0.5, 0.012, d * 0.5, x, y + 0.05, z, 'navy', { ink: false })
}
/** Pistas de cobre de una placa. */
function traces(p: Piece, y: number, list: [number, number][][]) {
  for (const l of list) for (let i = 1; i < l.length; i++) p.line(V(l[i - 1][0], y, l[i - 1][1]), V(l[i][0], y, l[i][1]), 0.02)
}
function fan(p: Piece, x: number, y: number, z: number, r: number, axis: 'y' | 'z' | 'x' = 'z') {
  const flat = axis === 'y'
  p.cyl(r, 0.05, x, y, z, 'dark', { axis: flat ? undefined : axis, ink: 0.025, n: 24 })
  const o = 0.032
  p.cyl(r * 0.32, 0.05, x + (axis === 'x' ? o : 0), y + (flat ? o : 0), z + (axis === 'z' ? o : 0), 'light', { axis: flat ? undefined : axis, ink: 0.02, n: 12 })
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = Math.cos(a + 0.5), f = Math.sin(a + 0.5), k = r * 0.9, j = r * 0.34, q = 0.03
    const at = (u: number, v: number) => (axis === 'z' ? V(x + u, y + v, z + q) : axis === 'x' ? V(x + q, y + v, z - u) : V(x + u, y + 0.055, z + v))
    p.line(at(c * j, s * j), at(e * k, f * k), 0.022)
  }
}
const memory = (p: Piece, x: number, y: number, z: number, n: number, len = 0.7) => { for (let i = 0; i < n; i++) { p.box(0.05, 0.2, len, x + i * 0.13, y, z, i % 2 ? 'light' : 'blue', { ink: 0.018 }) } }
function sink(p: Piece, w: number, d: number, x: number, y: number, z: number, h = 0.26) {
  p.box(w, 0.05, d, x, y, z, 'pale', { ink: 0.02 })
  const n = Math.round(w / 0.09)
  for (let i = 0; i < n; i++) p.box(0.035, h, d, x - w / 2 + (i + 0.5) * (w / n), y + 0.05, z, 'pale', { ink: 0.014 })
}

/** Bandeja de un equipo de rack: fondo, costados y frente. */
function tray(p: Piece, w: number, h: number, d: number, tone: Tone, front: Tone) {
  p.box(w, 0.05, d, 0, 0, 0, tone)
  p.box(0.05, h, d, -w / 2 + 0.025, 0, 0, tone).box(0.05, h, d, w / 2 - 0.025, 0, 0, tone)
  p.box(w, h, 0.05, 0, 0, -d / 2 + 0.025, tone).box(w, h, 0.07, 0, 0, d / 2 - 0.035, front)
  for (let i = 0; i < 9; i++) p.box(0.012, h * 0.45, 0.07, w / 2 + 0.002, h * 0.28, -d / 2 + 0.35 + i * 0.13, 'dark', { ink: false })
}
function lid(w: number, h: number, d: number, tone: Tone) {
  const p = new Piece()
  p.box(w, 0.05, d, 0, h, 0, tone)
  p.box(w * 0.3, 0.012, d * 0.34, -w * 0.24, h + 0.05, 0, tone === 'blue' ? 'light' : 'pale', { ink: 0.018 })
  for (let i = 0; i < 6; i++) p.box(w * 0.2, 0.012, 0.035, w * 0.28, h + 0.05, -d * 0.22 + i * 0.11, 'dark', { ink: false })
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.cyl(0.035, 0.02, x * (w / 2 - 0.12), h + 0.05, z * (d / 2 - 0.12), 'pale', { ink: 0.012, n: 8 })
  return p
}
const lift = (o: THREE.Object3D, up: number, back = 0) => (k: number) => { o.position.y = k * up; o.position.z = -back * k }

/** Cisco 2960-24TT: 24 puertos y dos de subida. */
export function switch2960(mat: Inks): Prop {
  const w = 3.5, h = 0.6, d = 1.9, p = new Piece(), ports: Prop['ports'] = {}
  tray(p, w, h, d, 'light', 'blue')
  for (let i = 1; i <= 24; i++) {
    const c = Math.floor((i - 1) / 2), x = -1.32 + c * 0.195 + (c > 5 ? 0.12 : 0), y = i % 2 ? 0.32 : 0.1
    jack(p, x, y, d / 2)
    if (i <= 4) p.led(x + 0.07, y + 0.165, d / 2 + 0.02, 0.035)
    ports[`Fa0/${i}`] = V(x, y + 0.08, d / 2 + 0.03)
  }
  for (const i of [0, 1]) jack(p, 1.3 + i * 0.22, 0.12, d / 2, 0.19)
  p.led(-1.62, 0.36, d / 2 + 0.02, 0.05).led(-1.62, 0.24, d / 2 + 0.02, 0.05)
  // Adentro
  p.box(w - 0.3, 0.04, d - 0.35, 0, 0.09, 0.05, 'navy', { ink: 0.025 })
  chip(p, 0.5, 0.5, -0.1, 0.13, 0, 'dark')
  for (let i = 0; i < 6; i++) chip(p, 0.24, 0.18, -1.25 + i * 0.42, 0.13, 0.55)
  sink(p, 0.46, 0.46, -0.95, 0.13, -0.1, 0.18)
  p.box(0.75, 0.34, 0.8, 1.15, 0.13, -0.4, 'pale', { ink: 0.025 })
  fan(p, 1.15, 0.48, -0.4, 0.26, 'y')
  for (let i = 0; i < 4; i++) p.cyl(0.06, 0.2, 0.35 + i * 0.16, 0.13, -0.62, 'blue', { ink: 0.018, n: 10 })
  traces(p, 0.135, Array.from({ length: 6 }, (_, i) => [[-1.25 + i * 0.42, 0.45], [-1.25 + i * 0.42, 0.36 - Math.abs(i - 2.5) * 0.02], [-0.25 + i * 0.06, 0.3], [-0.25 + i * 0.06, 0.24]]))
  const { g, parts } = make(mat, p, lid(w, h, d, 'blue'))
  return { group: g, ports, core: V(-0.1, 0.45, 0.1), open: lift(parts[1], 1.5, 0.5), size: V(w, h, d) }
}

/** Cisco 2811 con su módulo NM-2FE2W, o 2911. */
export function router(mat: Inks, model: '2811' | '2911'): Prop {
  const w = 3.5, h = 1, d = 2.2, f = d / 2, p = new Piece(), ports: Prop['ports'] = {}
  tray(p, w, h, d, 'pale', 'navy')
  if (model === '2811') {
    // Módulo de red con sus dos puertos y dos ranuras WIC
    p.box(1.62, 0.44, 0.04, -0.82, 0.06, f + 0.01, 'pale', { ink: 0.025 })
    jack(p, -1.38, 0.18, f + 0.03, 0.2); jack(p, -1.12, 0.18, f + 0.03, 0.2)
    p.box(0.36, 0.2, 0.02, -0.66, 0.17, f + 0.035, 'light', { ink: 0.018 }).box(0.36, 0.2, 0.02, -0.24, 0.17, f + 0.035, 'light', { ink: 0.018 })
    ports['Fa1/0'] = V(-1.38, 0.27, f + 0.06)
    ports['Fa1/1'] = V(-1.12, 0.27, f + 0.06)
    for (let i = 0; i < 4; i++) p.box(0.72, 0.26, 0.02, -1.24 + i * 0.8, 0.62, f + 0.01, 'blue', { ink: 0.02 }).cyl(0.03, 0.03, -1.52 + i * 0.8, 0.74, f + 0.03, 'pale', { axis: 'z', n: 8, ink: 0.012 })
    jack(p, 0.42, 0.18, f, 0.2); jack(p, 0.7, 0.18, f, 0.2)
    ports['Fa0/0'] = V(0.42, 0.27, f + 0.03)
    ports['Fa0/1'] = V(0.7, 0.27, f + 0.03)
  } else {
    for (let i = 0; i < 4; i++) p.box(0.72, 0.26, 0.02, -1.24 + i * 0.8, 0.62, f + 0.01, 'blue', { ink: 0.02 }).cyl(0.03, 0.03, -1.52 + i * 0.8, 0.74, f + 0.03, 'pale', { axis: 'z', n: 8, ink: 0.012 })
    for (const i of [0, 1, 2]) { jack(p, -0.9 + i * 0.42, 0.18, f, 0.2); p.led(-0.76 + i * 0.42, 0.3, f + 0.02, 0.04); ports[`G0/${i}`] = V(-0.9 + i * 0.42, 0.27, f + 0.03) }
    p.box(0.5, 0.3, 0.02, 0.62, 0.14, f + 0.01, 'dark', { ink: 0.02 })
  }
  p.box(0.42, 0.42, 0.02, 1.38, 0.12, f + 0.01, 'dark', { ink: 0.02 }).box(0.12, 0.2, 0.05, 1.38, 0.22, f + 0.03, 'light', { ink: 0.018 })
  p.led(1.12, 0.46, f + 0.02, 0.05).led(1.12, 0.34, f + 0.02, 0.05)
  // Adentro
  p.box(w - 0.3, 0.04, d - 0.35, 0, 0.09, 0, 'navy', { ink: 0.025 })
  sink(p, 0.62, 0.62, 0.05, 0.13, 0.05, 0.34)
  memory(p, 0.6, 0.13, 0.1, 3)
  chip(p, 0.3, 0.3, 0.5, 0.13, 0.75); chip(p, 0.22, 0.34, -0.6, 0.13, -0.5); chip(p, 0.22, 0.34, -0.3, 0.13, -0.5)
  p.box(0.62, 0.6, 1.5, 1.32, 0.13, -0.15, 'pale', { ink: 0.03 })
  fan(p, 1.32, 0.74, -0.45, 0.24, 'y')
  if (model === '2811') { p.box(1.45, 0.05, 1, -0.88, 0.36, 0.5, 'blue', { ink: 0.025 }); chip(p, 0.36, 0.36, -1.05, 0.41, 0.4); chip(p, 0.2, 0.2, -0.5, 0.41, 0.55) }
  else { chip(p, 0.44, 0.44, -0.95, 0.13, 0.35); chip(p, 0.2, 0.3, -1.4, 0.13, 0.7) }
  for (let i = 0; i < 3; i++) { p.box(0.5, 0.5, 0.18, -1.2 + i * 0.6, 0.13, -0.86, 'light', { ink: 0.022 }); fan(p, -1.2 + i * 0.6, 0.38, -0.75, 0.2) }
  traces(p, 0.135, Array.from({ length: 5 }, (_, i) => [[-0.35 + i * 0.09, 0.85], [-0.35 + i * 0.09, 0.62 - i * 0.03], [-0.15 + i * 0.09, 0.5 - i * 0.02], [-0.15 + i * 0.09, 0.38]]))
  const { g, parts } = make(mat, p, lid(w, h, d, 'light'))
  return { group: g, ports, core: V(0.05, 0.72, 0.15), open: lift(parts[1], 1.7, 0.6), size: V(w, h, d) }
}

/** Torre vista por detrás, donde están los puertos. El costado derecho se quita. */
export function tower(mat: Inks, server = false): Prop {
  const w = server ? 1.5 : 1.05, h = server ? 2.7 : 2, d = server ? 2.3 : 1.7, f = d / 2, p = new Piece(), e = 0.05
  const skin: Tone = server ? 'navy' : 'pale', t: Tone = server ? 'light' : 'pale'
  p.box(w, e, d, 0, 0, 0, skin).box(w, e, d, 0, h - e, 0, skin).box(e, h, d, -w / 2 + e / 2, 0, 0, skin).box(w, h, e, 0, 0, -f + e / 2, skin).box(w, h, e, 0, 0, f - e / 2, skin)
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(0.14, 0.1, 0.2, x * (w / 2 - 0.12), -0.1, z * (f - 0.2), 'dark', { ink: 0.02 })
  // Panel trasero: fuente, conectores, ventilador y ranuras
  p.box(w * 0.82, h * 0.2, 0.02, 0, h * 0.76, f, t, { ink: 0.022 })
  fan(p, -w * 0.14, h * 0.86, f + 0.02, h * 0.075)
  p.box(0.16, 0.12, 0.02, w * 0.26, h * 0.83, f + 0.01, 'dark', { ink: 0.014 })
  p.box(w * 0.26, h * 0.3, 0.02, -w * 0.28, h * 0.42, f, t, { ink: 0.022 })
  for (let i = 0; i < 3; i++) p.box(0.09, 0.06, 0.02, -w * 0.28, h * 0.5 + i * 0.12, f + 0.015, 'blue', { ink: 0.012 })
  jack(p, -w * 0.28, h * 0.435, f + 0.01, 0.17)
  p.led(-w * 0.28 + 0.12, h * 0.44, f + 0.02, 0.04)
  fan(p, w * 0.2, h * 0.57, f, h * 0.085)
  for (let i = 0; i < 4; i++) p.box(w * 0.72, 0.07, 0.02, -w * 0.04, h * 0.1 + i * 0.13, f, i === 2 ? 'blue' : t, { ink: 0.016 })
  // Adentro: la placa va contra el costado izquierdo y mira hacia la derecha
  const bx = -w / 2 + 0.09
  p.box(0.04, h * 0.66, d * 0.72, bx, h * 0.08, 0.1, 'navy', { ink: 0.025 })
  const face = (sy: number, sz: number, y: number, z: number, tone: Tone, thick = 0.06) => p.box(thick, sy, sz, bx + 0.02 + thick / 2, y, z, tone, { ink: 0.018 })
  face(0.34, 0.34, h * 0.5, 0.1, 'light', 0.08)
  fan(p, bx + 0.16, h * 0.5 + 0.17, 0.1, 0.22, 'x')
  for (let i = 0; i < (server ? 4 : 2); i++) face(0.5, 0.05, h * 0.46, -0.2 - i * 0.11, i % 2 ? 'light' : 'blue', 0.14)
  p.box(w * 0.55, 0.08, d * 0.55, bx + 0.02 + w * 0.275, h * 0.3, 0.2, 'blue', { ink: 0.022 })
  face(0.16, 0.16, h * 0.16, 0, 'dark'); face(0.1, 0.3, h * 0.2, 0.35, 'dark')
  p.box(w * 0.8, h * 0.18, d * 0.5, 0, h * 0.78, 0.25, 'light', { ink: 0.025 })
  for (let i = 0; i < (server ? 5 : 2); i++) p.box(w * 0.7, 0.14, 0.5, 0, h * 0.1 + i * 0.24, -f + 0.42, i % 2 ? 'pale' : 'light', { ink: 0.02 })
  const side = new Piece()
  side.box(e, h, d, w / 2 - e / 2, 0, 0, skin)
  if (server) { for (let i = 0; i < 6; i++) side.box(0.012, 0.05, d * 0.5, w / 2 + 0.002, h * 0.3 + i * 0.16, 0, 'dark', { ink: false }) }
  else side.box(0.012, h * 0.34, d * 0.44, w / 2 + 0.002, h * 0.46, 0, 'light', { ink: 0.022 })
  const { g, parts } = make(mat, p, side)
  return {
    group: g, ports: { Fa0: V(-w * 0.28, h * 0.435 + 0.08, f + 0.03) }, core: V(0, h * 0.46, 0.15), size: V(w, h, d),
    open: (k) => { const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); parts[1].position.set(a * (server ? 1.3 : 0.9), -b * 0.05, b * (server ? 1.6 : 1.1)) },
  }
}

/** Gabinete de la nube. Uno de sus servidores sale sobre rieles para mostrar lo que tiene. */
export function rack(mat: Inks, tone: Tone): Prop {
  const w = 2.3, h = 4.7, d = 2.3, f = d / 2, p = new Piece(), y0 = 1.72
  p.box(w, 0.12, d, 0, 0, 0, 'navy').box(w, 0.1, d, 0, h - 0.1, 0, 'navy').box(0.1, h, d, -w / 2 + 0.05, 0, 0, 'navy').box(0.1, h, d, w / 2 - 0.05, 0, 0, 'navy').box(w, h, 0.06, 0, 0, -f + 0.03, 'dark')
  for (let i = 0; i < 12; i++) p.box(0.014, 0.09, d * 0.62, w / 2 + 0.003, 0.6 + i * 0.3, 0, 'dark', { ink: false })
  for (let i = 0; i < 3; i++) fan(p, -0.68 + i * 0.68, h + 0.02, 0, 0.26, 'y')
  const unit = (q: Piece, y: number, k: number, hh: number) => {
    q.box(w - 0.3, hh, d - 0.3, 0, y, 0.05, 'light', { ink: 0.03 })
    if (k % 3 === 2) for (let i = 0; i < 14; i++) q.box(0.09, hh * 0.5, 0.02, -0.82 + i * 0.125, y + hh * 0.25, f - 0.09, 'dark', { ink: false })
    else for (let i = 0; i < 6; i++) { q.box(0.24, hh * 0.68, 0.03, -0.76 + i * 0.265, y + hh * 0.16, f - 0.085, 'pale', { ink: 0.016 }).box(0.13, 0.03, 0.02, -0.76 + i * 0.265, y + hh * 0.3, f - 0.06, 'navy', { ink: false }) }
    q.led(0.87, y + hh * 0.62, f - 0.08, 0.05).led(0.87, y + hh * 0.3, f - 0.08, 0.05)
  }
  for (let i = 0; i < 9; i++) if (i !== 3) unit(p, 0.24 + i * 0.47, i, 0.38)
  const s = new Piece(), hh = 0.42
  s.box(w - 0.3, 0.05, d - 0.3, 0, 0, 0.05, tone).box(0.04, hh, d - 0.3, -(w - 0.3) / 2 + 0.02, 0, 0.05, tone).box(0.04, hh, d - 0.3, (w - 0.3) / 2 - 0.02, 0, 0.05, tone).box(w - 0.3, hh, 0.05, 0, 0, f - 0.13, tone)
  for (let i = 0; i < 5; i++) s.box(0.24, 0.26, 0.03, -0.5 + i * 0.27, 0.08, f - 0.095, 'pale', { ink: 0.016 })
  jack(s, -0.84, 0.1, f - 0.1, 0.19)
  s.led(0.88, 0.26, f - 0.08, 0.05).led(0.88, 0.12, f - 0.08, 0.05)
  s.box(w - 0.5, 0.03, d - 0.6, 0, 0.06, 0, 'navy', { ink: 0.02 })
  sink(s, 0.44, 0.44, -0.35, 0.09, 0.15, 0.22); sink(s, 0.44, 0.44, 0.3, 0.09, 0.15, 0.22)
  memory(s, -0.8, 0.09, 0.15, 2, 0.6); memory(s, 0.68, 0.09, 0.15, 2, 0.6)
  for (let i = 0; i < 4; i++) { s.box(0.36, 0.3, 0.12, -0.62 + i * 0.42, 0.09, 0.62, 'light', { ink: 0.018 }); fan(s, -0.62 + i * 0.42, 0.25, 0.7, 0.13) }
  const { g, parts } = make(mat, p, s)
  parts[1].position.y = y0
  return { group: g, ports: { Fa0: V(-0.84, y0 + 0.2, f - 0.07) }, core: V(-0.05, y0 + 0.5, f + 0.6), size: V(w, h, d), open: (k) => { parts[1].position.z = k * 1.35 } }
}

// ---------- Pantallas ----------

const F = "'Archivo Variable', sans-serif"
/** Lo que ve la persona: la página, el ingreso con correo o la respuesta. */
function paint(g: CanvasRenderingContext2D, w: number, h: number, mode: string | number, mail: string | number = '', dots: string | number = 0, name: string | number = 'dev.empresa.com') {
  const c = { ink: '#0a1230', paper: '#f4f7ff', soft: '#b4c7ff', blue: '#365ce6', hot: '#ff6c3c' }
  g.fillStyle = c.paper; g.fillRect(0, 0, w, h)
  g.fillStyle = c.soft; g.fillRect(0, 0, w, 44)
  g.fillStyle = c.ink; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(26 + i * 24, 22, 6, 0, 7); g.fill() }
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(104, 9, w - 130, 26, 13); g.fill()
  g.fillStyle = c.ink; g.font = `600 19px ${F}`; g.textBaseline = 'middle'; g.fillText(String(name), 120, 23)
  const my = 44 + (h - 44) / 2
  if (mode === 'wait') { g.lineWidth = 12; g.strokeStyle = c.soft; g.beginPath(); g.arc(w / 2, my, 42, 0, 7); g.stroke(); g.strokeStyle = c.blue; g.beginPath(); g.arc(w / 2, my, 42, -1.6, 0.4); g.stroke() }
  else if (mode === 'no') {
    g.fillStyle = c.hot; g.beginPath(); g.roundRect(w / 2 - 74, my - 74, 148, 148, 22); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 20; g.lineCap = 'round'
    g.beginPath(); g.moveTo(w / 2 - 32, my - 32); g.lineTo(w / 2 + 32, my + 32); g.moveTo(w / 2 + 32, my - 32); g.lineTo(w / 2 - 32, my + 32); g.stroke()
  } else if (mode === 'login') {
    g.fillStyle = c.blue; g.fillRect(0, 44, w, h - 44)
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(w * 0.13, my - 96, w * 0.74, 192, 20); g.fill()
    for (const [i, s] of [String(mail), '•'.repeat(Number(dots))].entries()) {
      const y = my - 74 + i * 56
      g.strokeStyle = c.soft; g.lineWidth = 4; g.beginPath(); g.roundRect(w * 0.18, y, w * 0.64, 44, 10); g.stroke()
      g.fillStyle = c.ink; g.font = `600 24px ${F}`; g.fillText(s, w * 0.18 + 14, y + 24)
    }
    g.fillStyle = Number(dots) >= 8 ? c.hot : c.soft; g.beginPath(); g.roundRect(w * 0.18, my + 40, w * 0.64, 40, 10); g.fill()
  } else if (mode === 'ok') {
    g.fillStyle = c.blue; g.fillRect(24, 64, w - 48, 92)
    g.fillStyle = '#fff'; g.font = `800 48px ${F}`; g.fillText(String(name).split('.')[0].toUpperCase(), 46, 112)
    for (let i = 0; i < 3; i++) { g.fillStyle = i === 1 ? c.hot : c.soft; g.fillRect(24 + i * ((w - 32) / 3), 172, (w - 32) / 3 - 16, h - 196) }
  } else {
    g.fillStyle = c.soft; for (let i = 0; i < 4; i++) g.fillRect(24, 70 + i * 42, (w - 48) * [0.9, 0.7, 0.8, 0.5][i], 22)
  }
}

/** Monitor que mira hacia +x. */
export function monitor(mat: Inks) {
  const p = new Piece(), g = new THREE.Group()
  p.box(0.8, 0.05, 1.1, 0, 0, 0, 'dark', { r: 0.02 }).box(0.12, 0.6, 0.24, -0.1, 0.05, 0, 'dark').box(0.14, 1.75, 2.9, 0, 0.45, 0, 'dark')
  g.add(p.build(mat))
  const s = new Screen(2.74, 1.59, mat, paint)
  orient(s.mesh, 'right')
  s.mesh.position.set(0.075, 1.33, 0)
  g.add(s.mesh)
  return { group: g, screen: s }
}

/** Portátil abierto hacia +x, con el puerto de red al costado (+z). */
export function laptop(mat: Inks): Prop & { screen: Screen } {
  const p = new Piece(), g = new THREE.Group()
  p.box(1.7, 0.1, 2.3, 0, 0, 0, 'pale')
  for (let r = 0; r < 5; r++) for (let i = 0; i < 12; i++) p.box(0.13, 0.03, 0.14, -0.55 + r * 0.17, 0.1, -0.94 + i * 0.171, 'navy', { ink: false })
  p.box(0.46, 0.012, 0.75, 0.55, 0.1, 0, 'light', { ink: 0.016 })
  jack(p, 0.2, 0.0, 1.15, 0.1)
  p.box(0.09, 1.55, 2.3, -0.86, 0.1, 0, 'pale')
  g.add(p.build(mat))
  const s = new Screen(2.14, 1.4, mat, paint)
  orient(s.mesh, 'right')
  s.mesh.position.set(-0.81, 0.89, 0)
  g.add(s.mesh)
  return { group: g, screen: s, ports: { Fa0: V(0.2, 0.05, 1.18) }, core: V(0.2, 0.35, 0.3), size: V(1.8, 1.65, 2.3), open: () => {} }
}

// ---------- Muebles ----------

export function desk(p: Piece, x: number, z: number, w: number, d: number, h: number, top: Tone = 'pale') {
  p.box(w, 0.14, d, x, h - 0.14, z, top)
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(0.14, h - 0.14, 0.14, x + a * (w / 2 - 0.12), 0, z + b * (d / 2 - 0.12), 'navy')
}
export function chair(p: Piece, x: number, z: number, tone: Tone = 'blue') {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; p.box(0.62, 0.08, 0.1, x + Math.cos(a) * 0.32, 0.1, z - Math.sin(a) * 0.32, 'dark', { turn: a, ink: 0.03 }); p.cyl(0.07, 0.1, x + Math.cos(a) * 0.6, 0, z - Math.sin(a) * 0.6, 'dark', { n: 8, ink: 0.02 }) }
  p.cyl(0.07, 0.75, x, 0.15, z, 'dark', { n: 10 })
  p.box(1.15, 0.2, 1.15, x, 0.9, z, tone, { r: 0.09 })
  p.box(0.16, 0.5, 0.2, x + 0.6, 1, z, 'dark').box(0.18, 1.15, 1.1, x + 0.68, 1.35, z, tone, { r: 0.08 })
}
export function plant(p: Piece, x: number, z: number, s = 1, tone: Tone = 'blue') {
  p.cyl(0.4 * s, 0.75 * s, x, 0, z, 'pale', { top: 0.52 * s })
  p.cyl(0.46 * s, 0.03, x, 0.75 * s, z, 'dark', { ink: 0.02 })
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, l = (1.1 + (i % 3) * 0.35) * s, t = 0.28 + (i % 4) * 0.13
    const g = new THREE.SphereGeometry(1, 10, 6).scale(0.17 * s, l / 2, 0.05 * s).translate(0, l / 2, 0).rotateX(t).rotateY(a).translate(x, 0.8 * s, z)
    p.add(g, i % 3 ? tone : 'light', 0.035)
  }
}
export function books(p: Piece, x: number, y: number, z: number, n: number, along: 'x' | 'z', seed = 1) {
  const t: Tone[] = ['blue', 'pale', 'light', 'hot', 'navy', 'pale', 'blue', 'light']
  let at = 0
  for (let i = 0; i < n; i++) {
    const w = 0.12 + ((i * 7 + seed * 3) % 4) * 0.035, h = 0.55 + ((i * 5 + seed) % 4) * 0.08, k = t[(i * 3 + seed) % 8]
    if (along === 'x') p.box(w, h, 0.42, x + at + w / 2, y, z, k, { ink: 0.028 })
    else p.box(0.42, h, w, x, y, z + at + w / 2, k, { ink: 0.028 })
    at += w
  }
}
export function mug(p: Piece, x: number, y: number, z: number, tone: Tone = 'hot') { p.cyl(0.12, 0.26, x, y, z, tone, { n: 14, ink: 0.028 }).cyl(0.09, 0.01, x, y + 0.255, z, 'dark', { n: 12, ink: false }) }
export function keyboard(p: Piece, x: number, y: number, z: number) {
  p.box(0.62, 0.06, 1.7, x, y, z, 'dark', { ink: 0.03 })
  for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) p.box(0.1, 0.03, 0.1, x - 0.21 + r * 0.14, y + 0.06, z - 0.74 + i * 0.134, 'light', { ink: false })
  p.box(0.3, 0.09, 0.2, x, y, z + 1.25, 'pale', { r: 0.04, ink: 0.028 })
}
/** Piso y dos paredes. El borde claro es el corte del cuarto. */
export function room(p: Piece, w: number, d: number, h: number, floor: Tone, wall: Tone = 'navy') {
  p.box(w + 0.35, 0.5, d + 0.35, w / 2 - 0.175, -0.5, d / 2 - 0.175, floor)
  p.box(w + 0.35, h, 0.35, w / 2 - 0.175, 0, -0.175, wall).box(0.35, h, d, -0.175, 0, d / 2, wall)
  p.box(w + 0.35, 0.14, 0.35, w / 2 - 0.175, h, -0.175, 'pale').box(0.35, 0.14, d, -0.175, h, d / 2, 'pale')
  p.box(w, 0.22, 0.05, w / 2, 0, 0.025, 'pale', { ink: 0.03 }).box(0.05, 0.22, d, 0.025, 0, d / 2, 'pale', { ink: 0.03 })
  for (let i = 2; i < w; i += 2) p.line(V(i, 0.004, 0), V(i, 0.004, d), 0.014)
  for (let i = 2; i < d; i += 2) p.line(V(0, 0.004, i), V(w, 0.004, i), 0.014)
}

/** Talanquera: solo sube para lo que trae permiso. El brazo gira aparte. */
export function gate(mat: Inks) {
  const g = new THREE.Group(), p = new Piece(), len = 2.5
  p.box(0.6, 0.12, 0.6, 0, 0, 0, 'dark').box(0.42, 1.25, 0.42, 0, 0.12, 0, 'pale').box(0.46, 0.16, 0.46, 0, 1.3, 0, 'hot')
  p.box(0.34, 0.95, 0.2, 0, 0, len - 0.1, 'pale').box(0.4, 0.08, 0.26, 0, 0.95, len - 0.1, 'navy')
  g.add(p.build(mat))
  const a = new Piece(true)
  for (let i = 0; i < 6; i++) a.box(0.13, 0.17, 0.42, 0, -0.085, 0.1 + i * 0.42, i % 2 ? 'white' : 'hot')
  a.box(0.24, 0.3, 0.4, 0, -0.15, -0.3, 'navy')
  const arm = a.build(mat, 0.28, 1.08, 0)
  g.add(arm)
  return { group: g, set: (k: number) => { arm.rotation.x = -k * 1.35 } }
}

export function label(text: string, size: number, color: string, mat: Inks, x: number, y: number, z: number, face: 'floor' | 'floorz' | 'left' | 'right') {
  const s = sign(text, size, color, mat)
  orient(s, face)
  s.position.set(x, y, z)
  return s
}
