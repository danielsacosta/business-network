// Los lugares de la red y el camino de cada cable. Se acomodan distinto en pantallas anchas y altas,
// pero siempre con el mismo mapa: oficina, INTERNET y casas de un lado, la nube del otro.
import * as THREE from 'three'
import { links, type DeviceId, type LinkId } from '../net'
import { Path, Piece, V, inks, type Inks, type Screen } from './kit'
import { books, chair, desk, gate, keyboard, label, laptop, monitor, mug, plant, rack, room, router, switch2960, tower, type Prop } from './props'

export type PlaceId = 'oficina' | 'inet' | 'swr' | 'ana' | 'carlos' | 'nube'
export interface Place { group: THREE.Group; mat: Inks; size: [number, number]; height: number }
export interface Net {
  places: Record<PlaceId, Place>
  props: Record<DeviceId, Prop & { place: PlaceId }>
  screens: Record<'pc1' | 'pc2' | 'ana' | 'carlos', Screen>
  gate: (k: number) => void
}
const PAPER = '#ffffff', SOFT = '#dfe8ff'

export function buildNet(): Net {
  const places = {} as Net['places'], props = {} as Net['props'], screens = {} as Net['screens']
  let place: PlaceId = 'oficina', mat: Inks = inks(), g = new THREE.Group(), p = new Piece()
  const start = (id: PlaceId, w: number, d: number, height: number) => { place = id; mat = inks(); g = new THREE.Group(); p = new Piece(); places[id] = { group: g, mat, size: [w, d], height } }
  const put = (id: DeviceId, prop: Prop, x: number, y: number, z: number) => { prop.group.position.set(x, y, z); g.add(prop.group); props[id] = { ...prop, place } }
  const see = (id: 'pc1' | 'pc2' | 'ana' | 'carlos', s: Screen) => (screens[id] = s)
  const text = (t: string, s: number, c: string, x: number, y: number, z: number, f: 'floor' | 'floorz' | 'left' | 'right') => g.add(label(t, s, c, mat, x, y, z, f))
  /** Mesa cerrada al frente, con los nombres de los equipos que sostiene. */
  const bench = (x0: number, x1: number, h: number) => {
    const c = (x0 + x1) / 2, w = x1 - x0
    p.box(w, 0.12, 3, c, h - 0.12, 1.55, 'pale').box(w - 0.2, h - 0.2, 2.8, c, 0.08, 1.52, 'blue').box(w - 0.5, 0.08, 2.6, c, 0, 1.45, 'dark')
  }

  // ---------- Oficina ----------
  start('oficina', 14, 14, 6)
  room(p, 14, 14, 6, 'floor')
  const DH = 1.8
  for (const [i, z] of [3.1, 9.4].entries()) {
    p.box(3.1, 0.012, 6.3, 2.1, 0, z + 0.95, i ? 'light' : 'light', { ink: 0.03 })
    desk(p, 1.5, z, 2.6, 4.2, DH)
    p.box(1, 1.45, 1.2, 1, 0, z - 1.35, 'light')
    for (let k = 0; k < 3; k++) p.box(0.03, 0.38, 1.05, 1.5, 0.08 + k * 0.45, z - 1.35, 'pale', { ink: 0.025 }).box(0.05, 0.05, 0.3, 1.53, 0.3 + k * 0.45, z - 1.35, 'navy', { ink: false })
    keyboard(p, 1.95, DH, z)
    mug(p, 1.05, DH, z - 1.8, i ? 'pale' : 'hot')
    p.box(0.75, 0.05, 0.55, 2.2, DH, z - 1.6, 'white', { turn: 0.25, ink: 0.028 })
    chair(p, 3.9, z, i ? 'navy' : 'blue')
    const m = monitor(mat)
    m.group.position.set(0.75, DH, z)
    g.add(m.group)
    const id = i ? 'pc2' : 'pc1'
    see(id, m.screen)
    put(id, tower(mat), 1.35, 0.12, z + 3.05)
    text(i ? 'PC-OFICINA-2' : 'PC-OFICINA-1', 0.42, PAPER, 4.95, 0.02, z + 3.5, 'floorz')
  }
  bench(4.6, 13.4, 1.15)
  put('swo', switch2960(mat), 6.8, 1.15, 1.35)
  put('re', router(mat, '2811'), 11, 1.15, 1.35)
  text('SW-OFICINA', 0.31, PAPER, 6.05, 0.55, 2.93, 'left')
  text('R-EMPRESA', 0.31, PAPER, 9.2, 0.55, 2.93, 'left')
  p.box(2.3, 0.25, 3.1, 9.2, 0, 8.4, 'navy')
  put('srv', tower(mat, true), 9.2, 0.35, 8.4)
  text('SRV-LOCAL', 0.5, PAPER, 8.05, 0.02, 10.9, 'floor')
  // Pared de atrás: canaleta, tablero con el mapa de la red y aire acondicionado
  p.box(9, 0.26, 0.24, 9.1, 2.75, 0.12, 'pale')
  p.box(0.26, 0.5, 0.2, 6.8, 2.3, 0.12, 'pale').box(0.26, 0.5, 0.2, 11, 2.3, 0.12, 'pale')
  p.box(4.4, 2, 0.1, 7.2, 3.55, 0.06, 'pale').box(4.1, 1.72, 0.03, 7.2, 3.69, 0.12, 'white', { ink: 0.025 })
  const dot = (x: number, y: number, hot = false) => p.box(0.3, 0.22, 0.03, x, y, 0.15, hot ? 'hot' : 'blue', { ink: 0.02 })
  const wire = (a: number, b: number, c: number, d: number) => p.line(V(a, b, 0.15), V(c, d, 0.15), 0.03)
  wire(5.7, 5, 6.5, 4.6); wire(5.7, 4.2, 6.5, 4.6); wire(6.5, 4.6, 7.2, 4.6); wire(7.2, 4.6, 7.9, 5); wire(7.2, 4.6, 7.9, 4.2); wire(7.9, 5, 8.7, 5); wire(7.9, 4.2, 8.7, 4.2)
  for (const [x, y] of [[5.7, 4.9], [5.7, 4.1], [6.5, 4.5], [7.9, 4.9], [7.9, 4.1], [8.7, 4.9], [8.7, 4.1]]) dot(x, y)
  dot(7.2, 4.5, true)
  p.box(3, 0.95, 0.7, 11.6, 4.3, 0.36, 'pale', { r: 0.1 }).box(2.6, 0.06, 0.05, 11.6, 4.45, 0.72, 'dark', { ink: 0.02 })
  // Pared izquierda: ventana y repisa
  p.box(0.1, 2.5, 3.6, 0.05, 2.9, 10.4, 'pale').box(0.04, 2.2, 1.55, 0.11, 3.05, 9.55, 'light').box(0.04, 2.2, 1.55, 0.11, 3.05, 11.25, 'light').box(0.35, 0.1, 3.9, 0.18, 2.8, 10.4, 'pale')
  for (const z of [9.1, 10.8]) p.line(V(0.14, 3.4, z + 0.7), V(0.14, 4.5, z), 0.025).line(V(0.14, 3.15, z + 0.45), V(0.14, 3.9, z), 0.025)
  p.box(0.6, 0.1, 3.4, 0.3, 4.3, 4.7, 'pale')
  books(p, 0.3, 4.4, 3.2, 9, 'z', 2)
  p.box(0.42, 0.45, 0.5, 0.3, 4.4, 5.9, 'hot', { ink: 0.03 })
  plant(p, 13.1, 10.2, 1.05)
  p.box(1.5, 1.45, 1.3, 13.1, 0, 7.3, 'light')
  for (let k = 0; k < 2; k++) p.box(1.3, 0.56, 0.04, 13.1, 0.12 + k * 0.65, 7.97, 'pale', { ink: 0.025 }).box(0.4, 0.06, 0.05, 13.1, 0.42 + k * 0.65, 8, 'navy', { ink: false })
  p.box(0.8, 0.09, 0.6, 13, 1.45, 7.3, 'white', { turn: 0.2, ink: 0.028 }).box(0.7, 0.09, 0.55, 13, 1.54, 7.3, 'blue', { turn: -0.1, ink: 0.028 })
  g.add(p.build(mat))

  // ---------- INTERNET ----------
  start('inet', 8, 7, 8)
  p.box(8, 0.5, 7, 4, -0.5, 3.5, 'pale')
  p.box(4.6, 0.5, 3, 4, 0, 2.8, 'navy')
  put('inet', router(mat, '2911'), 4, 0.5, 2.8)
  text('INTERNET', 0.38, PAPER, 3.9, 0.25, 4.31, 'left')
  // Mástil con antenas
  p.box(1, 0.3, 1, 1, 0, 1, 'light')
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.line(V(1 + a * 0.36, 0.3, 1 + b * 0.36), V(1 + a * 0.09, 7, 1 + b * 0.09), 0.09)
  for (let i = 0; i < 8; i++) {
    const y = 0.3 + i * 0.84, r = 0.36 - (0.27 * (y - 0.3)) / 6.7, y2 = y + 0.84, r2 = 0.36 - (0.27 * (y2 - 0.3)) / 6.7
    p.line(V(1 - r, y, 1 + r), V(1 + r2, y2, 1 + r2), 0.045).line(V(1 + r, y, 1 + r), V(1 + r2, y2, 1 - r2), 0.045).line(V(1 + r, y, 1 + r), V(1 - r2, y2, 1 + r2), 0.045)
    p.line(V(1 - r2, y2, 1 + r2), V(1 + r2, y2, 1 + r2), 0.045).line(V(1 + r2, y2, 1 + r2), V(1 + r2, y2, 1 - r2), 0.045)
  }
  p.cyl(0.5, 0.16, 1.1, 5.2, 1.5, 'white', { axis: 'z', top: 0.5 }).cyl(0.42, 0.16, 1.6, 6.1, 1, 'light', { axis: 'x' })
  p.box(0.2, 1.1, 0.12, 0.72, 6.2, 1.3, 'white', { ink: 0.035 }).box(0.12, 1.1, 0.2, 1.36, 6.9, 0.75, 'white', { ink: 0.035 }).ball(0.13, 1, 7, 1, 'hot')
  p.box(1.1, 1.7, 0.9, 7.1, 0, 1.2, 'light').box(0.9, 1.4, 0.03, 7.1, 0.16, 1.66, 'pale', { ink: 0.025 })
  for (let i = 0; i < 5; i++) p.box(0.6, 0.05, 0.03, 7.1, 1.05 + i * 0.09, 1.68, 'dark', { ink: false })
  g.add(p.build(mat))

  // ---------- SW-REMOTOS ----------
  start('swr', 6, 4.6, 2)
  p.box(6, 0.5, 4.6, 3, -0.5, 2.3, 'pale').box(4.2, 0.5, 2.5, 3, 0, 2, 'navy')
  put('swr', switch2960(mat), 3, 0.5, 2)
  text('SW-REMOTOS', 0.34, PAPER, 2.35, 0.25, 3.26, 'left')
  g.add(p.build(mat))

  // ---------- Casas ----------
  for (const id of ['ana', 'carlos'] as const) {
    const ana = id === 'ana'
    start(id, 8, 8, 5)
    room(p, 8, 8, 5, 'peach', ana ? 'navy' : 'navy')
    p.cyl(1.7, 0.03, 4.9, 0, 4.4, ana ? 'white' : 'hot', { n: 40, ink: 0.035 }).cyl(1.35, 0.01, 4.9, 0.03, 4.4, ana ? 'peach' : 'peach', { n: 40, ink: 0.025 })
    desk(p, 1.5, 3.9, 2.5, 3.9, 1.75, ana ? 'white' : 'pale')
    chair(p, 3.9, 3.9, ana ? 'hot' : 'blue')
    const l = laptop(mat)
    see(id, l.screen)
    put(id, l, 1.45, 1.75, 3.9)
    mug(p, 2.3, 1.75, 2.5, ana ? 'hot' : 'blue')
    if (ana) {
      p.box(0.1, 2.1, 2.6, 0.05, 2.5, 4, 'pale').box(0.04, 1.8, 1.1, 0.11, 2.65, 3.4, 'light').box(0.04, 1.8, 1.1, 0.11, 2.65, 4.6, 'light')
      // Sofá con cojines
      p.box(4, 0.55, 1.7, 5.4, 0.18, 1.1, 'hot', { r: 0.1 }).box(4, 1.1, 0.5, 5.4, 0.55, 0.42, 'hot', { r: 0.12 }).box(0.5, 0.95, 1.7, 3.5, 0.18, 1.1, 'hot', { r: 0.12 }).box(0.5, 0.95, 1.7, 7.3, 0.18, 1.1, 'hot', { r: 0.12 })
      p.box(0.8, 0.7, 0.22, 4.4, 0.75, 0.9, 'white', { tilt: -0.25, r: 0.07 }).box(0.8, 0.7, 0.22, 6.5, 0.75, 0.9, 'blue', { tilt: -0.25, r: 0.07 })
      p.box(1.5, 1.1, 0.08, 4.7, 2.7, 0.05, 'light').box(1, 1.4, 0.08, 6.4, 2.6, 0.05, 'peach')
      p.ball(0.34, 4.7, 3.2, 0.12, 'hot', 1).line(V(6.1, 2.9, 0.1), V(6.7, 3.7, 0.1), 0.03).line(V(6.7, 2.9, 0.1), V(6.1, 3.7, 0.1), 0.03)
      plant(p, 0.95, 0.95, 1.1)
    } else {
      // Biblioteca y repisas llenas, lámpara y cajas
      p.box(3.6, 3.7, 0.7, 5.6, 0, 0.36, 'pale')
      for (let r = 0; r < 4; r++) { p.box(3.3, 0.72, 0.05, 5.6, 0.16 + r * 0.88, 0.72, 'dark', { ink: 0.025 }); books(p, 4.05 + (r % 2) * 0.9, 0.16 + r * 0.88, 0.8, 9 + (r % 3) * 2, 'x', r + 3) }
      p.cyl(0.42, 0.07, 0.95, 0, 1, 'dark').cyl(0.05, 3, 0.95, 0.07, 1, 'dark', { n: 8 }).cyl(0.62, 0.7, 0.95, 2.9, 1, 'hot', { top: 0.36, n: 24 })
      p.box(0.08, 1.5, 2.2, 0.05, 2.7, 4.2, 'light').box(0.03, 0.9, 1.5, 0.1, 3, 4.2, 'blue', { ink: 0.025 })
      p.box(1.1, 0.7, 1.1, 7.2, 0, 2.2, 'light').box(1.1, 0.04, 0.26, 7.2, 0.7, 2.2, 'pale', { ink: 0.02 }).box(0.7, 0.5, 0.7, 7.15, 0.74, 2.2, 'pale', { turn: 0.2 })
    }
    text(ana ? 'REMOTO-ANA' : 'REMOTO-CARLOS', 0.42, '#0a1230', ana ? 3.1 : 2, 0.04, 7.45, 'floor')
    g.add(p.build(mat))
  }

  // ---------- Nube ----------
  start('nube', 16, 16.5, 6)
  p.box(16.35, 0.5, 16.85, 7.825, -0.5, 8.075, 'floor').box(16.35, 6, 0.35, 7.825, 0, -0.175, 'navy').box(16.35, 0.14, 0.35, 7.825, 6, -0.175, 'pale').box(16, 0.22, 0.05, 8, 0, 0.025, 'pale', { ink: 0.03 })
  for (let i = 1; i < 16; i++) p.line(V(i, 0.004, 0), V(i, 0.004, 16.5), 0.012)
  for (let i = 1; i < 17; i++) p.line(V(0, 0.004, i), V(16, 0.004, i), 0.012)
  bench(1.9, 11.3, 1.15)
  put('rn', router(mat, '2911'), 4, 1.15, 1.35)
  put('swn', switch2960(mat), 9.2, 1.15, 1.35)
  text('R-NUBE', 0.4, PAPER, 4, 0.55, 2.93, 'left')
  text('SW-NUBE', 0.4, PAPER, 8.55, 0.55, 2.93, 'left')
  for (const [id, x, t] of [['dev', 4.3, 'DEV'], ['stg', 11.9, 'STAGING']] as const) {
    p.box(5.4, 0.02, 7.6, x, 0, 12.3, id === 'dev' ? 'light' : 'pale', { ink: 0.05 })
    put(id, rack(mat, id === 'dev' ? 'light' : 'pale'), x, 0.02, 11.4)
    p.box(1.9, 4.2, 1.9, x + (id === 'dev' ? -1.55 : 1.55) * 1.4, 0.02, 11.2, 'navy')
    text(t, 1, id === 'dev' ? PAPER : '#365ce6', x - (id === 'dev' ? 2.3 : 2.4), 0.04, 15.3, 'floor')
  }
  // Escalerilla con cables y luces de techo
  for (const z of [0.5, 1.05]) p.box(15.6, 0.09, 0.07, 8, 4.7, z, 'pale', { ink: 0.03 })
  for (let i = 0; i < 20; i++) p.box(0.06, 0.05, 0.55, 0.6 + i * 0.78, 4.7, 0.78, 'pale', { ink: 0.02 })
  for (let i = 0; i < 4; i++) p.box(15.4, 0.08, 0.08, 8, 4.78, 0.6 + i * 0.11, i === 1 ? 'hot' : i % 2 ? 'light' : 'blue', { ink: 0.022 })
  p.box(2.2, 3.6, 0.9, 13.9, 0, 0.55, 'light').box(1.9, 1.5, 0.03, 13.9, 0.2, 1.01, 'pale', { ink: 0.025 }).box(1.9, 1.5, 0.03, 13.9, 1.9, 1.01, 'pale', { ink: 0.025 })
  for (let i = 0; i < 8; i++) p.box(1.6, 0.05, 0.03, 13.9, 0.35 + i * 0.16, 1.03, 'dark', { ink: false }).box(1.6, 0.05, 0.03, 13.9, 2.05 + i * 0.16, 1.03, 'dark', { ink: false })
  const barrier = gate(mat)
  barrier.group.position.set(1.1, 0, 2.95)
  g.add(barrier.group)
  g.add(p.build(mat))
  barrier.set(0)
  return { places, props, screens, gate: barrier.set }
}

const spots: Record<'wide' | 'tall', Record<PlaceId, [number, number]>> = {
  wide: { oficina: [0, 0], inet: [18, -17], swr: [20, -28], ana: [7, -38], carlos: [29.5, -37], nube: [27, 0] },
  tall: { oficina: [0, 0], inet: [-5, -20], swr: [-15, -27], ana: [-27, -37], carlos: [-13, -42], nube: [21.5, 18] },
}

/** Ubica los lugares y calcula por dónde va cada cable. */
export function arrange(net: Net, tall: boolean) {
  const at = spots[tall ? 'tall' : 'wide']
  for (const [id, [x, z]] of Object.entries(at)) net.places[id as PlaceId].group.position.set(x, 0, z)
  const port = (d: DeviceId, n: string) => { const q = net.props[d], [x, z] = at[q.place]; return q.ports[n].clone().add(q.group.position).add(V(x, 0, z)) }
  const F = 0.09, G = -0.42
  const nx = at.nube[0], nz = at.nube[1], ix = at.inet[0], iz = at.inet[1], sx = at.swr[0], sz = at.swr[1]
  const pts = {} as Record<LinkId, THREE.Vector3[]>
  /** Del puerto hacia afuera y hacia abajo. */
  const out = (p: THREE.Vector3, o: number, y = F) => [p, V(p.x, p.y, p.z + o), V(p.x, y, p.z + o)]

  const s1 = port('swo', 'Fa0/1'), s2 = port('swo', 'Fa0/2'), s3 = port('swo', 'Fa0/3'), s4 = port('swo', 'Fa0/4')
  const a = port('pc1', 'Fa0'), b = port('pc2', 'Fa0'), c = port('srv', 'Fa0')
  pts.pc1 = [...out(a, 0.42), V(s2.x, F, a.z + 0.42), ...out(s2, 0.95).reverse()]
  pts.pc2 = [...out(b, 0.35), V(s3.x, F, b.z + 0.35), ...out(s3, 1.2).reverse()]
  pts.srv = [...out(c, 0.55), V(7.2, F, c.z + 0.55), V(7.2, F, 4.1), V(s4.x + 0.2, F, 4.1), V(s4.x + 0.2, F, s4.z + 0.95), V(s4.x, F, s4.z + 0.95), V(s4.x, s4.y, s4.z + 0.95), s4]
  const r1 = port('re', 'Fa1/0'), r0 = port('re', 'Fa0/0'), r2 = port('re', 'Fa0/1')
  pts.core = [...out(s1, 0.5, 1.22), ...out(r1, s1.z + 0.5 - r1.z, 1.22).reverse()]
  const n0 = port('rn', 'G0/0'), n1 = port('rn', 'G0/1'), w1 = port('swn', 'Fa0/1'), w2 = port('swn', 'Fa0/2'), w3 = port('swn', 'Fa0/3')
  pts.priv = [...out(r2, 0.78), V(r2.x, F, 4.2), V(13.95, F, 4.2), V(15.4, G, 4.2), ...(tall ? [V(15.4, G, nz + 4.2)] : []), V(nx - 1.8, G, nz + 4.2), V(nx - 0.3, F, nz + 4.2), V(n0.x, F, nz + 4.2), ...out(n0, 0.78).reverse()]
  const i0 = port('inet', 'G0/0'), i1 = port('inet', 'G0/1')
  const leave = [...out(r0, 0.78), V(r0.x, F, 3.6), V(13.95, F, 3.6), V(15.4, G, 3.6)]
  pts.wan = [...leave, ...(tall ? [V(15.4, G, -8), V(i0.x, G, -8)] : [V(i0.x, G, 3.6)]), V(i0.x, G, iz + 8.5), V(i0.x, F, iz + 6.95), ...out(i0, 0.75).reverse()]
  const side = tall ? ix - 1.4 : ix + 9.4, edge = tall ? ix + 0.05 : ix + 7.95, h1 = port('swr', 'Fa0/1'), h2 = port('swr', 'Fa0/2'), h3 = port('swr', 'Fa0/3')
  pts.rem = [...out(i1, 0.75), V(i1.x, F, iz + 5.4), V(edge, F, iz + 5.4), V(side, G, iz + 5.4), V(side, G, sz + 6.3), V(h1.x, G, sz + 6.3), V(h1.x, F, sz + 4.55), ...out(h1, 0.75).reverse()]
  for (const [id, h, o] of [['ana', h2, -0.24], ['carlos', h3, 0.2]] as const) {
    const q = port(id, 'Fa0'), [x, z] = at[id], lane = sz + 5.6
    pts[id] = [...out(q, 0.95), V(x + 7.3, F, q.z + 0.95), V(x + 7.3, F, z + 7.95), V(x + 7.3, G, z + 9.4), V(x + 7.3, G, lane), V(h.x + o, G, lane), V(h.x + o, F, sz + 4.55), V(h.x + o, F, h.z + 0.5), V(h.x, F, h.z + 0.5), V(h.x, h.y, h.z + 0.5), h]
  }
  pts.trunk = [...out(n1, w1.z + 0.5 - n1.z, 1.22), ...out(w1, 0.5, 1.22).reverse()]
  for (const [id, w, o] of [['dev', w2, 0.95], ['stg', w3, 1.2]] as const) {
    const q = port(id, 'Fa0')
    pts[id] = [...out(q, 1.75), V(w.x, F, q.z + 1.75), ...out(w, o).reverse()]
  }
  return pts
}

/** Recorrido completo por varios equipos: por los cables y por dentro de cada caja. */
export class Route {
  path: Path
  /** distancia al entrar, cruzar y salir de cada equipo */
  marks: { id: DeviceId; in: number; mid: number; out: number }[] = []
  constructor(net: Net, pts: Record<LinkId, THREE.Vector3[]>, public ids: DeviceId[]) {
    const all: THREE.Vector3[] = [], keys: THREE.Vector3[][] = []
    ids.forEach((id, i) => {
      const q = net.props[id], base = net.places[q.place].group.position.clone().add(q.group.position), core = q.core.clone().add(base)
      const seg = (x: DeviceId, y: DeviceId) => { const k = (Object.keys(links) as LinkId[]).find((l) => (links[l].a === x && links[l].b === y) || (links[l].a === y && links[l].b === x))!; return links[k].a === x ? pts[k] : [...pts[k]].reverse() }
      const into = i ? seg(ids[i - 1], id) : null, off = i < ids.length - 1 ? seg(id, ids[i + 1]) : null
      if (into) all.push(...into.map((v) => v.clone()))
      const p = into?.[into.length - 1], o = off?.[0], mid = p && o ? V((p.x + o.x) / 2, core.y, core.z) : core
      if (p) all.push(V(p.x, core.y, p.z - 0.25), V(p.x, core.y, core.z))
      all.push(mid)
      if (o) all.push(V(o.x, core.y, core.z), V(o.x, core.y, o.z - 0.25))
      keys.push([p ?? core, mid, o ?? core])
    })
    this.path = new Path(all, 0.3)
    let from = 0
    const find = (v: THREE.Vector3) => {
      let best = from, d = 1e9
      for (let i = from; i < this.path.pts.length; i++) { const e = this.path.pts[i].distanceToSquared(v); if (e < d - 1e-6) { d = e; best = i } if (d < 1 && e > d + 60) break }
      from = best
      return this.path.at[best]
    }
    ids.forEach((id, i) => this.marks.push({ id, in: find(keys[i][0]), mid: find(keys[i][1]), out: find(keys[i][2]) }))
  }
  /** Distancia en un punto del recorrido: 'swo' al centro, 'swo<' al entrar, 'swo>' al salir. */
  d(key: string) {
    const m = this.marks.find((k) => k.id === key.replace(/[<>]/, ''))!
    return key.endsWith('<') ? m.in : key.endsWith('>') ? m.out : m.mid
  }
}
