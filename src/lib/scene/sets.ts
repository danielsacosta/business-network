import * as THREE from 'three'
import { routes, type LatLon } from '../geo'
import { setOf, type CurveId, type SetId } from '../story'
import { Builder, Screen, sign, type MatName, type Mats } from './kit'
import mapa from './mapa.json'
import { portal } from './passage'
import * as P from './props'
import { drawBuyer, drawDev, drawPayroll, drawRemote } from './screens'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
type Light = [color: string, power: number, at: THREE.Vector3, reach: number]
type Spot = [color: string, power: number, at: THREE.Vector3, to: THREE.Vector3, angle: number]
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
const curve = (id: CurveId, pts: THREE.Vector3[]) => {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  c.arcLengthDivisions = 400
  curves[id] = c
}
const OFF: Spot = ['#000', 0, V(0, 10, 0), V(0, 0, 0), 0.5]
const put = (g: THREE.Group, m: THREE.Mesh, x: number, y: number, z: number, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m) }

function cable(b: Builder, id: CurveId, mat: MatName, r: number, a = 0, z = 1, trimA = 0.25, trimZ = 0.25) {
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
function near(id: CurveId, p: THREE.Vector3) {
  let best = 0, d = Infinity
  for (let i = 0; i <= 600; i++) { const e = curves[id].getPointAt(i / 600).distanceTo(p); if (e < d) { d = e; best = i / 600 } }
  return best
}

export const GATE = V(27.5, 0, 10), OPEN = V(27.5, 0, -8)
export const PORT = V(14.68, 3.68, -2.43)
export const RACK = V(10, 0, 1.2)
export const SWITCH_Y = 5, ROUTER_Y = 3.9
export const FIREWALL = V(9.17, 4.5, 2.5)

// ---------- Oficina ----------
function office(mats: Mats, leds: { value: number }[]) {
  const group = new THREE.Group(), b = new Builder(mats)
  const sw = (i: number) => P.switchPort(i).add(RACK).add(V(0, SWITCH_Y, 0))
  const rt = (i: number) => P.routerPort(i).add(RACK).add(V(0, ROUTER_Y, 0))
  const f = (p: THREE.Vector3, z: number, y = 0, x = 0) => p.clone().add(V(x, y, z))
  const SY = 0.36, idX = -1.12, geX = 1.12
  const srv = (x: number) => V(x - 0.52, SY + 2.3, 0.22).add(RACK)
  curve('desk', [V(2.2, 3.25, -0.95), V(2.2, 3.25, -1.36), V(2.24, 2.85, -1.74), V(2.6, 1.3, -1.95), V(3.7, 0.12, -1.5), V(5.4, 0.07, 0.6), V(6.6, 0.1, 2.5), V(6.95, 1.8, 3.1), V(7.15, 4.3, 2.95), f(sw(2), 0.95, -0.03, -0.12), f(sw(2), 0.4), sw(2)])
  curve('mgmt', [V(-7.8, 3.25, -0.95), V(-7.8, 3.25, -1.36), V(-7.76, 2.85, -1.74), V(-7.4, 1.3, -1.95), V(-6.3, 0.1, -2.1), V(-1, 0.07, -2.2), V(3.6, 0.07, -2), V(5.4, 0.08, 1), V(6.3, 0.14, 3), V(6.62, 1.9, 3.5), V(6.9, 4.5, 3.2), f(sw(0), 1, 0.04, -0.14), f(sw(0), 0.4), sw(0)])
  curve('patch', [sw(5), f(sw(5), 0.4), f(sw(5), 0.95, -0.12), f(rt(0), 1.15, 0.45, -0.1), f(rt(0), 0.85, 0.05), f(rt(0), 0.4), rt(0)])
  curve('idn', [sw(8), f(sw(8), 0.4), f(sw(8), 1.05, -0.2, 0.02), V(9.45, 3.8, 3), f(srv(idX), 1.2, 0.5, 0.12), f(srv(idX), 0.4), srv(idX)])
  curve('ges', [sw(13), f(sw(13), 0.4), f(sw(13), 1.05, -0.2, 0.08), V(10.3, 3.8, 2.9), f(srv(geX), 1.1, 0.45, 0.02), f(srv(geX), 0.4), srv(geX)])
  curve('wan', [rt(3), f(rt(3), 0.4), f(rt(3), 0.95, -0.08, 0.25), V(12.7, 3.3, 2), V(13.7, 3.2, 0), V(14.5, 3.42, -1.2), V(14.68, 3.68, -2), V(14.68, 3.68, -2.4)])

  b.box('floor', 60, 0.2, 44, 1, -0.1, 6)
  b.box('wall', 44, 10, 0.3, 1, 5, -2.85)
  b.box('black', 44, 0.35, 0.06, 1, 0.18, -2.68)
  const place = (x: number, wood: MatName) => b.at(x, 0, 0, 0, () => {
    P.desk(b, wood)
    b.at(0, 2.6, -0.5, 0, () => P.monitor(b))
    b.at(-0.15, 2.6, 0.75, 0, () => P.keyboard(b))
    b.at(1.15, 2.6, 0.8, -0.1, () => P.mouse(b))
    b.at(2.2, 2.6, -0.2, 0, () => P.desktopPc(b))
    P.plug(b, V(2.2, 3.25, -0.96), x ? 'leaf' : 'blue', Math.PI)
    // Video entre el monitor y el computador, y la corriente de los dos
    b.box('black', 0.16, 0.06, 0.12, 0.3, 3.72, -0.78)
    b.wire('rubber', 0.026, [V(0.3, 3.72, -0.8), V(0.36, 3.6, -1), V(0.62, 2.85, -1.32), V(1.3, 2.66, -1.38), V(1.95, 2.95, -1.36), V(2.17, 3.55, -1.26), V(2.2, 3.65, -1.1), V(2.2, 3.65, -0.96)])
    b.box('black', 0.12, 0.05, 0.14, 2.2, 3.65, -1.02)
    b.box('black', 0.14, 0.07, 0.12, -0.3, 3.72, -0.78)
    b.wire('rubber', 0.024, [V(-0.3, 3.72, -0.8), V(-0.32, 3.5, -1), V(-0.2, 2.72, -1.45), V(0.1, 2.3, -1.75), V(0.7, 1.05, -2.05), V(1.1, 0.95, -2.4), V(1.2, 1.12, -2.5)])
    b.wire('rubber', 0.024, [V(2.36, 2.9, -1), V(2.36, 2.88, -1.3), V(2.3, 2.4, -1.72), V(1.9, 0.9, -2.05), V(1.4, 0.7, -2.4), V(1.2, 0.88, -2.5)])
    b.at(1.2, 1, -2.7, 0, () => P.outlet(b))
  })
  place(0, 'oak')
  place(-10, 'walnut')
  b.at(-2.1, 2.6, 0.7, 0.5, () => P.mug(b))
  b.at(-2.55, 2.6, -0.75, 0, () => P.plant(b))
  b.at(-1.9, 0, 2.9, 0.9, () => P.chair(b))
  b.at(-12, 2.6, 0.55, 0.25, () => P.books(b))
  b.at(-11.9, 0, 3, 0.9, () => P.chair(b))

  b.at(RACK.x, RACK.y, RACK.z, 0, () => {
    P.rackFrame(b, 6)
    b.at(0, SWITCH_Y, 0, 0, () => P.ethernetSwitch(b, [0, 2, 5, 8, 13]))
    b.at(0, ROUTER_Y, 0, 0, () => P.router(b, [0, 3]))
    b.box('chassis', 4.4, 0.07, 2.4, 0, SY - 0.05, -0.9)
    for (const x of [idX, geX]) b.at(x, SY, 0.2, 0, () => { P.towerServer(b); P.port(b, -0.52, 2.3, 0.02, true) })
  })
  b.at(15, 4, -2.7, 0, () => P.fiberBox(b))
  // Regleta del rack y su toma
  b.box('black', 0.12, 4.6, 0.12, 8, 3, 1.02)
  b.wire('rubber', 0.035, [V(8, 0.75, 1), V(7.9, 0.3, 0.7), V(7.75, 0.06, -0.6), V(7.75, 0.1, -2), V(7.8, 0.6, -2.42), V(7.8, 1.12, -2.5)])
  b.at(7.8, 1, -2.7, 0, () => P.outlet(b, 1))
  cable(b, 'desk', 'blue', 0.045)
  cable(b, 'mgmt', 'leaf', 0.045)
  cable(b, 'patch', 'orange', 0.04)
  cable(b, 'idn', 'grey', 0.04)
  cable(b, 'ges', 'grey', 0.04)
  cable(b, 'wan', 'yellow', 0.028, 0, 1, 0.46, 0.3)
  for (const [i, m] of [[0, 'leaf'], [2, 'blue'], [5, 'orange'], [8, 'grey'], [13, 'grey']] as const) P.plug(b, sw(i), m)
  P.plug(b, rt(0), 'orange'); P.lcPlug(b, rt(3))
  P.scPlug(b, PORT)
  P.plug(b, srv(idX), 'grey'); P.plug(b, srv(geX), 'grey')
  leds.push(b.build(group))

  put(group, sign('SWITCH', 0.13, '#cfe6ea', 0.8), RACK.x + 1.72, SWITCH_Y + 0.165, RACK.z + 0.19)
  put(group, sign('ROUTER Y FIREWALL', 0.15, '#e8edf2', 0.9), RACK.x - 1.42, ROUTER_Y + 0.33, RACK.z + 0.19)
  put(group, sign('LAN', 0.085, '#aeb9c4', 0.9), RACK.x - 0.8, ROUTER_Y - 0.02, RACK.z + 0.197)
  put(group, sign('WAN', 0.085, '#aeb9c4', 0.9), RACK.x + 1.3, ROUTER_Y - 0.02, RACK.z + 0.197)
  put(group, sign('IDENTIDAD', 0.14, '#e8edf2', 0.85), RACK.x + idX + 0.12, SY + 2.3, RACK.z + 0.222)
  put(group, sign('GESTIÓN', 0.14, '#8ff0bd', 0.95), RACK.x + geX + 0.1, SY + 2.3, RACK.z + 0.222)
  put(group, sign('FIBRA DEL OPERADOR', 0.11, '#39424c', 1), 14.93, 3.98, -2.436)

  const mk = (x: number, draw: ConstructorParameters<typeof Screen>[2]) => {
    const s = new Screen(P.MONITOR.w, P.MONITOR.h, draw)
    s.mesh.position.set(x, 2.6 + P.MONITOR.y, -0.5)
    group.add(s.mesh)
    return s
  }
  const place_: Place = {
    group, back: '#07090d', fog: 0.02, packet: 0.36, float: 0.27, hemi: ['#7f9cc9', '#1a1410', 0.6],
    spots: [['#ffd2a1', 130, V(-3.4, 10, 5), V(0.3, 2.2, -0.4), 0.66], ['#bcd6ff', 140, V(8, 10, 9), V(10.8, 2.6, 0.6), 0.56]],
    screen: ['#9cc6ff', 5, V(0, 4.1, 0.7), 8], fill: ['#4dff9a', 0, V(RACK.x, 2.4, RACK.z + 2.2), 8],
  }
  // La fibra sale por este puerto, y la cámara con ella
  const port = portal(new THREE.CircleGeometry(0.1, 40), true)
  put(group, port, PORT.x, PORT.y, PORT.z)
  return { place: place_, port, dev: mk(0, drawDev), payroll: mk(-10, drawPayroll) }
}

// ---------- Casas ----------
function cityWindow() {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 768
  const g = c.getContext('2d')!
  const sky = g.createLinearGradient(0, 0, 0, 768)
  sky.addColorStop(0, '#0a1626'); sky.addColorStop(0.62, '#23405c'); sky.addColorStop(1, '#3d4a58')
  g.fillStyle = sky
  g.fillRect(0, 0, 1024, 768)
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -20; x < 1024; ) {
      const w = 46 + Math.random() * 80, h = 130 + Math.random() * (330 - layer * 60)
      g.fillStyle = ['#1a2f44', '#122335', '#0a1623'][layer]
      g.fillRect(x, 768 - h, w, h)
      for (let wy = 768 - h + 12; wy < 760; wy += 17) for (let wx = x + 8; wx < x + w - 9; wx += 15) if (Math.random() < 0.3) {
        g.fillStyle = Math.random() < 0.75 ? `rgba(255,${190 + Math.random() * 40},120,${0.3 + Math.random() * 0.6})` : 'rgba(170,210,255,.6)'
        g.fillRect(wx, wy, 7, 9)
      }
      x += w + 4
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function home(mats: Mats, leds: { value: number }[], id: 'cli' | 'ana') {
  const group = new THREE.Group(), b = new Builder(mats), warm = id === 'ana'
  // Portátil → cable de red → router → fibra → caja de la pared
  const BOX = V(2.65, 2.6, -0.75), jack = P.LAPTOP_PORT.clone().add(V(0, 2.6, 0.1)), lan = P.HOME_LAN.clone().add(BOX), wan = P.HOME_WAN.clone().add(BOX), wall_ = V(3.7, 3.76, -2.38)
  curve(id, [jack, V(1.44, 2.65, -0.45), V(1.62, 2.635, -0.52), V(1.76, 2.635, -0.74), V(1.88, 2.7, -0.83), lan, V(2.65, 2.715, -0.83), wan, V(3.44, 2.715, -0.83), V(3.76, 2.66, -1.1), V(3.95, 2.72, -1.75), V(3.8, 3.05, -2.22), V(3.7, 3.48, -2.38), wall_, V(3.7, 5.6, -2.38), V(3.7, 8, -2.4)])
  b.box('floor', 50, 0.2, 40, 0, -0.1, 6)
  const wall: MatName = warm ? 'wallWarm' : 'wallCool'
  const view = new THREE.Mesh(new THREE.PlaneGeometry(14, 9.5), new THREE.MeshBasicMaterial({ map: cityWindow(), fog: false }))
  const out = portal(view.geometry)
  {
    // Pared con ventana a la ciudad
    b.box(wall, 14, 10, 0.3, -13.2, 5, -2.6)
    b.box(wall, 24, 10, 0.3, 13.6, 5, -2.6)
    b.box(wall, 7.8, 3.2, 0.3, -2.3, 1.6, -2.6)
    b.box(wall, 7.8, 1.4, 0.3, -2.3, 9.3, -2.6)
    for (const x of [-6.2, -2.3, 1.6]) b.box('black', 0.13, 5.5, 0.34, x, 5.9, -2.6)
    b.box('black', 7.9, 0.13, 0.5, -2.3, 3.22, -2.55)
    b.box('black', 7.9, 0.1, 0.34, -2.3, 8.6, -2.6)
    put(group, view, -2.3, 6.2, -5.4)
    put(group, out, -2.3, 6.2, -5.38)
  }
  P.desk(b, warm ? 'walnut' : 'oak', 6.6, 2.8)
  b.at(0, 2.6, 0.1, 0, () => P.laptop(b))
  b.at(BOX.x, BOX.y, BOX.z, 0, () => P.homeBox(b))
  b.at(wall_.x, 4, -2.45, 0, () => P.rosette(b))
  b.wire('rubber', 0.022, [V(-1.27, 2.65, -0.45), V(-1.42, 2.63, -0.6), V(-1.45, 2.63, -1.2), V(-1.4, 2.45, -1.55), V(-1.2, 1, -2), V(-1.1, 0.95, -2.2), V(-1, 1.12, -2.28)])
  b.at(-1, 1, -2.45, 0, () => P.outlet(b, 1))
  b.wire('rubber', 0.02, [V(3.28, 2.715, -0.59), V(3.42, 2.68, -0.6), V(3.48, 2.4, -0.9), V(3.3, 1.2, -1.8), V(3, 0.95, -2.1), V(2.8, 1.12, -2.28)])
  b.at(2.8, 1, -2.45, 0, () => P.outlet(b, 1))
  if (warm) {
    b.at(-1.95, 2.6, -0.6, 0, () => P.lamp(b))
    b.at(-1.75, 2.6, 0.65, 0.2, () => P.books(b))
    b.at(1.85, 2.6, 0.7, -0.6, () => P.mug(b))
  } else {
    b.at(-2.1, 2.6, -0.7, 0, () => P.plant(b))
    b.at(1.75, 2.6, 0.6, -0.3, () => P.phone(b))
    b.at(-1.85, 2.6, 0.55, 0.4, () => P.mug(b))
  }
  cable(b, id, 'grey', 0.026, 0, near(id, lan), 0.16, 0.16)
  P.plug(b, jack, 'grey', Math.PI / 2, 0, 0.6); P.plug(b, lan, 'grey', -Math.PI / 2, 0, 0.6)
  cable(b, id, 'yellow', 0.018, near(id, wan), near(id, wall_), 0.18, 0.18)
  P.scPlug(b, wan, Math.PI / 2, 0, 0.6); P.scPlug(b, wall_, 0, Math.PI / 2, 0.6)
  leds.push(b.build(group))
  const screen = new Screen(2.14, 1.32, warm ? drawRemote : drawBuyer)
  screen.mesh.geometry.translate(0, 0.76, 0.033)
  screen.mesh.rotation.x = -0.22
  screen.mesh.position.set(0, 2.69, 0.1 - 0.77)
  group.add(screen.mesh)
  const glass = portal(screen.mesh.geometry)
  glass.position.z = 0.006
  screen.mesh.add(glass)
  const place: Place = {
    group, back: '#07090d', fog: 0.02, packet: 0.3, float: 0.2, hemi: ['#7f9cc9', '#1a1410', warm ? 0.45 : 0.7],
    spots: [warm ? ['#ffb270', 75, V(-2.6, 8.5, 4.6), V(0.2, 2.4, -0.4), 0.62] : ['#ffdcb4', 90, V(3.4, 9.5, 5), V(0, 2.4, -0.2), 0.6], OFF],
    screen: warm ? ['#ffb56b', 3, V(-1.3, 4.3, 0.3), 8] : ['#a9cdf5', 6, V(-3, 5.6, -1.4), 10],
    fill: ['#9cc6ff', 2, V(0, 4, 0.6), 5],
  }
  return { place, screen, out, glass }
}

// ---------- Mapa ----------
const R = 100, LAT0 = 18, LON0 = -76.5, rad = Math.PI / 180
export function globe(lat: number, lon: number, alt = 0) {
  const p = lat * rad, l = (lon - LON0) * rad, p0 = LAT0 * rad
  const e = Math.cos(p) * Math.sin(l), u = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l), n = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)
  return V(e, u, -n).multiplyScalar(R + alt).add(V(0, -R, 0))
}
export const upAt = (p: THREE.Vector3) => p.clone().add(V(0, R, 0)).normalize()

// latitud, longitud, tamaño
const cities = [4.7, -74.1, 9, 6.2, -75.6, 5, 3.4, -76.5, 4, 10.9, -74.8, 3, 10.4, -75.5, 2, 7.1, -73.1, 2, 4.8, -75.7, 1.5, 7.9, -72.5, 1, 1.2, -77.3, 0.7, 8.7, -75.9, 0.6, 10.5, -66.9, 5, 10.6, -71.6, 3, 10.1, -68, 2, 10.1, -69.3, 1.5, 8.3, -62.7, 1, -0.2, -78.5, 3, -2.2, -79.9, 3.5, 9, -79.5, 2, 9.9, -84.1, 2, 12.1, -86.3, 1.3, 14.1, -87.2, 1.3, 13.7, -89.2, 2, 14.6, -90.5, 3, 19.4, -99.1, 14, 19, -98.2, 2, 20.7, -87, 0.6, 21, -89.6, 1.2, 25.7, -100.3, 4, 23.1, -82.4, 3, 20, -75.8, 0.8, 18, -76.8, 1.3, 18.5, -69.9, 3, 18.6, -72.3, 1.6, 18.4, -66.1, 2.6, 25, -77.3, 0.5, -3.1, -60, 1.6, 25.8, -80.2, 6, 26.4, -80.1, 3, 28.5, -81.4, 3.5, 27.9, -82.5, 3.5, 30.3, -81.7, 2, 33.7, -84.4, 6, 35.2, -80.8, 3, 35.8, -78.6, 2.5, 36.9, -76.3, 2, 37.5, -77.4, 1.6, 38.9, -77.1, 7, 39.3, -76.6, 3.5, 40, -75.2, 6, 40.7, -74, 15, 41.8, -72.7, 2, 42.3, -71.1, 5, 43, -78.8, 1.5, 43.7, -79.4, 5, 45.5, -73.6, 4, 45.4, -75.7, 1.5, 41.5, -81.7, 2.5, 42.3, -83, 4, 41.9, -87.6, 9, 43, -87.9, 1.5, 44.9, -93.2, 3.5, 39.8, -86.1, 2, 39.1, -84.5, 2, 40, -83, 2, 38.6, -90.2, 2.8, 36.2, -86.8, 2, 35.1, -90, 1.6, 33.5, -86.8, 1.2, 32.8, -79.9, 1, 30, -90.1, 1.8, 29.8, -95.4, 7, 32.8, -96.8, 7.5, 29.4, -98.5, 2.6, 30.3, -97.7, 2, 39.1, -94.6, 2.2, 35.5, -97.5, 1.5, 40.4, -80, 2]

function map(leds: { value: number }[], small: boolean) {
  const group = new THREE.Group()
  const W = small ? 2048 : 4096, H = Math.round((W * 60) / 49), lon0 = -102, lat1 = 50, k = W / 49
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  const X = (lon: number) => (lon - lon0) * k, Y = (lat: number) => (lat1 - lat) * k
  g.fillStyle = '#050d17'
  g.fillRect(0, 0, W, H)
  const path = new Path2D()
  for (const r of mapa.rings) r.forEach(([x, y], i) => (i ? path.lineTo(X(x), Y(y)) : path.moveTo(X(x), Y(y))))
  // Aguas poco profundas junto a la costa
  for (const [w, a] of [[2.6, 0.1], [1.5, 0.14], [0.7, 0.2]] as const) {
    g.strokeStyle = `rgba(38,110,140,${a})`
    g.lineWidth = w * k
    g.lineJoin = 'round'
    g.stroke(path)
  }
  g.fillStyle = '#141b22'
  g.fill(path, 'evenodd')
  g.save()
  g.clip(path, 'evenodd')
  for (let i = 0; i < (small ? 5000 : 14000); i++) {
    const r = (0.05 + Math.random() ** 3 * 0.9) * k
    g.fillStyle = Math.random() < 0.5 ? 'rgba(60,78,84,.07)' : 'rgba(4,8,12,.1)'
    g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, r, r * 0.6, Math.random() * 3, 0, 7); g.fill()
  }
  g.restore()
  g.strokeStyle = 'rgba(140,170,185,.22)'
  g.lineWidth = 0.028 * k
  g.setLineDash([0.12 * k, 0.09 * k])
  for (const l of mapa.lines) { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke() }
  g.setLineDash([])
  g.strokeStyle = 'rgba(110,190,215,.75)'
  g.lineWidth = 0.04 * k
  g.stroke(path)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 16
  const NX = 90, NY = 110, pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    globe(lat1 - (j / NY) * 60, lon0 + (i / NX) * 49).toArray(pos, pos.length)
    uv.push(i / NX, 1 - j / NY)
    if (i < NX && j < NY) { const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) })))

  // Luces de las ciudades
  const pts: number[] = [], col: number[] = [], data: number[] = []
  const inland = document.createElement('canvas').getContext('2d')!
  for (let i = 0; i < cities.length; i += 3) {
    const [la, lo, s] = [cities[i], cities[i + 1], cities[i + 2]]
    for (let j = 0; j < 14 + s * 20; j++) {
      const a = Math.random() * 7, r = (Math.random() ** 2.2) * (0.16 + Math.sqrt(s) * 0.24)
      const lat = la + Math.sin(a) * r, lon = lo + (Math.cos(a) * r) / Math.cos(la * rad)
      if (!inland.isPointInPath(path, X(lon), Y(lat), 'evenodd')) continue
      globe(lat, lon, 0.02).toArray(pts, pts.length)
      const w = Math.random()
      col.push(1, 0.66 + w * 0.22, 0.32 + w * 0.4)
      data.push(0.05 + Math.random() * 0.1, Math.random() * 100)
    }
  }
  // Pueblos dispersos
  for (let i = 0; i < 3600; i++) {
    const lat = -8 + Math.random() * 56, lon = -100 + Math.random() * 45
    const busy = lat > 28 ? 1 : lat > 2 && lon < -71 ? 0.7 : 0.18
    if (Math.random() > busy || !inland.isPointInPath(path, X(lon), Y(lat), 'evenodd')) continue
    globe(lat, lon, 0.02).toArray(pts, pts.length)
    col.push(0.8, 0.52, 0.28)
    data.push(0.04, Math.random() * 100)
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  pg.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3))
  pg.setAttribute('aData', new THREE.Float32BufferAttribute(data, 2))
  const time = { value: 0 }, px = { value: 1000 }
  leds.push(time)
  group.add(new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uPx: px },
    vertexShader: `attribute vec3 aCol; attribute vec2 aData; varying vec3 vC; uniform float uTime, uPx;
      void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m;
        float s = aData.x * uPx / -m.z; gl_PointSize = clamp(s, 1.6, 26.);
        vC = aCol * (.8 + .2 * sin(uTime * 1.6 + aData.y)) * min(1., s / 1.6) * 1.15; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 3.5) - .03; if (a < 0.) discard; gl_FragColor = vec4(vC * a, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  })))

  // Rutas: fibra en tierra y cable en el mar
  const line = (id: keyof typeof routes, color: string, glow: number, r = 0.05) => {
    const pts = (routes[id] as LatLon[]).map(([a, o]) => globe(a, o, 0.12))
    curve(id, pts)
    const dense = Array.from({ length: 80 }, (_, i) => { const p = curves[id].getPointAt(i / 79); return p.addScaledVector(upAt(p), Math.max(0, 0.12 - (p.clone().add(V(0, R, 0)).length() - R))) })
    curve(id, dense)
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curves[id], 240, r, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow) })))
  }
  line('gCli', '#ffb04a', 0.9)
  line('gAna', '#ffb04a', 0.9)
  line('gAnaN', '#ffb04a', 0.9)
  line('gOfi', '#ffb04a', 0.9)
  line('gMar', '#59c8ff', 1.1, 0.06)
  line('gNorte', '#ffb04a', 0.9)

  const place: Place = {
    group, back: '#03070c', fog: 0.0035, packet: 0.95, float: 0.85, hemi: ['#ffffff', '#ffffff', 0.4], spots: [OFF, OFF],
    screen: ['#000', 0, V(0, 0, 0), 1], fill: ['#000', 0, V(0, 0, 0), 1],
  }
  return { place, px }
}

// ---------- Fondo del mar ----------
const noise = (x: number, z: number) => Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.13 - z * 0.41) * 0.6 + Math.sin(x * 0.83 + z * 0.67) * 0.16 + Math.sin(x * 1.9 - z * 1.3) * 0.07
const mid = (x: number) => Math.sin(x * 0.055) * 5 + Math.sin(x * 0.13) * 1.6
const seabed = (x: number, z: number) => {
  const d = Math.abs(z - mid(x))
  return noise(x, z) * (0.35 + Math.min(1, d / 14) * 1.5) + Math.max(0, d - 7) ** 1.35 * 0.13
}
function sea(mats: Mats, leds: { value: number }[]) {
  const group = new THREE.Group(), b = new Builder(mats)
  curve('mar', Array.from({ length: 34 }, (_, i) => { const x = i * 3.4; return V(x, seabed(x, mid(x)) + 0.16, mid(x)) }))
  const geo = new THREE.PlaneGeometry(190, 90, 260, 130)
  geo.rotateX(-Math.PI / 2)
  geo.translate(55, 0, 0)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, seabed(p.getX(i), p.getZ(i)))
  geo.computeVertexNormals()
  const sand = mats.floor.clone()
  sand.color.set('#55707a')
  const bed = new THREE.Mesh(geo, sand)
  bed.receiveShadow = true
  group.add(bed)
  cable(b, 'mar', 'armor', 0.13, 0, 1, 0, 0)
  // El cable sigue más allá del tramo que se recorre: al sumergirse no se ve la punta
  const floor = (x: number) => V(x, seabed(x, mid(x)) + 0.16, mid(x))
  for (const x0 of [-34, 32 * 3.4]) b.add('armor', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => floor(x0 + i * 3.4)), false, 'centripetal'), 90, 0.128, 10))
  for (const u of [0.24, 0.72]) P.repeater(b, curves.mar.getPointAt(u), curves.mar.getTangentAt(u))
  // Rocas
  for (let i = 0; i < 130; i++) {
    const x = Math.random() * 125 - 8, side = Math.random() < 0.5 ? -1 : 1, z = mid(x) + side * (2.4 + Math.random() ** 1.6 * 22), s = 0.15 + Math.random() ** 3 * 1.6
    const rock = new THREE.IcosahedronGeometry(s, 1)
    rock.scale(1.3, 0.6 + Math.random() * 0.3, 1)
    b.add('concrete', rock, x, seabed(x, z) + s * 0.1, z, 0, Math.random() * 6)
  }
  leds.push(b.build(group))

  const n = 2600, pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) pos.set([Math.random() * 40 - 20, Math.random() * 14, Math.random() * 40 - 20], i * 3)
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const time = { value: 0 }
  leds.push(time)
  const snow = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: `uniform float uTime; varying float vA; void main(){
      vec3 p = position; p.y -= uTime * .16; p.x += sin(uTime * .25 + position.z) * .5;
      p = mod(p - cameraPosition + vec3(20., 7., 20.), vec3(40., 14., 40.)) - vec3(20., 7., 20.) + cameraPosition;
      vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
      gl_PointSize = clamp(26. / -m.z, 1., 7.); vA = smoothstep(.6, 3., -m.z) * exp(m.z * .13) * .55; }`,
    fragmentShader: `varying float vA; void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * vA; gl_FragColor = vec4(vec3(.62, .85, .9) * a, 1.);
      #include <colorspace_fragment>
      }`,
  }))
  snow.frustumCulled = false
  group.add(snow)

  // Claridad que baja de la superficie
  const rays = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; void main(){ float x = vUv.x + (1. - vUv.y) * .12;
      float r = sin(x * 19. + uTime * .3) * .5 + sin(x * 43. - uTime * .22) * .3 + .3;
      float a = max(0., r) * pow(vUv.y, 1.6) * smoothstep(0., .2, vUv.x) * smoothstep(1., .8, vUv.x) * .1;
      gl_FragColor = vec4(vec3(.25, .62, .75) * a, 1.); }`,
  })
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), rays)
    m.position.set(12 + i * 24, 12, -12 - (i % 2) * 5)
    group.add(m)
  }
  const place: Place = {
    group, back: '#04131c', fog: 0.045, packet: 0.5, float: 0.62, hemi: ['#5fb6d0', '#0a2028', 1.1],
    spots: [['#8fdcf0', 260, V(18, 24, 8), V(30, 0, 0), 0.9], OFF], screen: ['#000', 0, V(0, 0, 0), 1], fill: ['#000', 0, V(0, 0, 0), 1],
  }
  return { place }
}

// ---------- AWS ----------
function cloud(mats: Mats, leds: { value: number }[]) {
  const group = new THREE.Group(), b = new Builder(mats)
  curve('vpnIn', [V(4, 0.07, 6), V(12, 0.07, 7.4), V(19.5, 0.07, 9.4), V(24.4, 0.35, 10), V(27.5, 1.9, 10), V(30, 2.3, 10)])
  curve('dev', [V(30, 2.3, 10), V(31.8, 2.7, 9.6), V(33.3, 3, 8.8), V(33.6, 3.1, 7.95)])
  curve('stg', [V(30, 2.3, 10), V(31.8, 2.7, 10.4), V(33.3, 3, 11.2), V(33.6, 3.1, 12.05)])
  curve('webIn', [V(6, 0.07, -3.4), V(13, 0.07, -5), V(20, 0.07, -7.4), V(24.4, 0.3, -8), V(27.5, 1.6, -8), V(30.2, 2.2, -8)])
  curve('app', [V(30.2, 2.2, -8), V(32.2, 2.7, -8.3), V(35.2, 3, -9.2), V(35.9, 3.1, -10.05)])
  curve('db', [V(35.9, 3.1, -10.05), V(36.2, 3, -9.2), V(38.4, 2.8, -8.2), V(41, 2.8, -8), V(42.4, 2.8, -8)])
  b.box('floor', 120, 0.2, 90, 24, -0.1, 0)

  // Fachada con dos entradas
  const H = 8.6
  b.box('concrete', 1, H, 16, 28, H / 2, 20.4)
  b.box('concrete', 1, H, 13.2, 28, H / 2, 1)
  b.box('concrete', 1, H, 18, 28, H / 2, -19.4)
  b.box('concrete', 1, H - 5.6, 60, 28, 5.6 + (H - 5.6) / 2, 0)
  for (let z = -27; z < 28; z += 2.4) if (Math.abs(z - GATE.z) > 2.7 && Math.abs(z - OPEN.z) > 2.7) b.box('black', 0.04, H, 0.05, 27.48, H / 2, z)
  b.box('whiteLine', 0.06, 0.05, 56, 27.47, H - 0.25, 0)
  const door = (z: number) => b.at(GATE.x, 0, z, 0, () => {
    for (const s of [-1, 1]) {
      b.round('chassis', 1.3, 5.6, 0.6, 0, 2.8, s * 2.35, 0.06)
      b.box('steel', 1.34, 0.12, 0.64, 0, 0.3, s * 2.35)
    }
    b.round('chassis', 1.5, 0.95, 5.3, 0, 5.2, 0, 0.06)
  })
  door(GATE.z); door(OPEN.z)
  // La pública queda iluminada y sin barrera
  for (const s of [-1, 1]) b.box('whiteLine', 0.05, 4.6, 0.06, 26.84, 2.35, OPEN.z + s * 2.05)
  b.box('whiteLine', 0.05, 0.06, 4.1, 26.84, 4.68, OPEN.z)

  const row = (z: number, ry: number, accent: string, n: number, seed: number) => {
    for (let i = 0; i < n; i++) b.at(31.2 + i * 2.36, 0, z, ry, () => P.cabinet(b, accent, i + seed))
  }
  row(7.9, 0, '#ffb13d', 5, 0)
  row(12.1, Math.PI, '#5ab6ff', 5, 3)
  row(-10.1, 0, '#e6f2ff', 4, 1)
  row(-5.9, Math.PI, '#e6f2ff', 4, 4)
  b.at(42.5, 0, -8, -Math.PI / 2, () => P.cabinet(b, '#5fe39a', 2))
  for (const z of [10, -8]) {
    for (let i = 0; i < 5; i++) {
      b.box('tubeLight', 1.7, 0.05, 0.12, 31.2 + i * 2.36, 7.6, z)
      b.box('chassis', 2.36, 0.12, 0.5, 31.2 + i * 2.36, 7.68, z)
    }
    b.box('steel', 14, 0.02, 3.4, 35.4, 0.012, z)
  }
  b.at(30, 0, 10, 0, () => P.hub(b))
  b.at(30.2, 0, -8, 0, () => P.hub(b))
  for (const [z, n] of [[7.1, 5], [12.9, 5], [-10.9, 4], [-5.1, 4]]) b.at(31.2 + (n - 1) * 1.18, 6.52, z, 0, () => P.tray(b, n * 2.36))
  // Cada red privada, marcada en el piso
  const zone = (mat: MatName, z0: number, z1: number, x0: number, x1: number) => {
    b.box(mat, x1 - x0, 0.03, 0.05, (x0 + x1) / 2, 0.03, z0)
    b.box(mat, x1 - x0, 0.03, 0.05, (x0 + x1) / 2, 0.03, z1)
    for (const x of [x0, x1]) b.box(mat, 0.05, 0.03, z1 - z0, x, 0.03, (z0 + z1) / 2)
  }
  zone('amberLine', 7.95, 9.2, 31.3, 42)
  zone('blueLine', 10.8, 12.05, 31.3, 42)
  zone('whiteLine', -9.95, -6.05, 31.6, 42.2)
  // La fibra va por el piso y se conecta al frente de cada equipo; el paquete se despega para entrar
  for (const [x, z, from] of [[30, 10, [V(4, 0.05, 6), V(12, 0.05, 7.4), V(19.5, 0.05, 9.4)]], [30.2, -8, [V(6, 0.05, -3.4), V(13, 0.05, -5), V(20, 0.05, -7.4)]]] as [number, number, THREE.Vector3[]][]) {
    const end = P.HUB_PORT.clone().add(V(x, 0, z))
    b.wire('yellow', 0.045, [...from, V(24.4, 0.05, z), V(27.5, 0.05, z), V(end.x - 1.1, 0.06, z), V(end.x - 0.75, 0.24, z), V(end.x - 0.42, 0.32, z), V(end.x - 0.3, 0.32, z)])
    P.scPlug(b, end, -Math.PI / 2)
  }
  leds.push(b.build(group))

  put(group, sign('AWS', 1.7, '#f2f6ff', 1.5, 780), 27.42, 7.1, 1, -Math.PI / 2)
  put(group, sign('Virginia, us-east-1', 0.62, '#c8d4e4', 1.1), 27.42, 5.95, 1, -Math.PI / 2)
  put(group, sign('ENTRADA PÚBLICA', 0.52, '#ffffff', 1.3), OPEN.x - 0.77, 5.2, OPEN.z, -Math.PI / 2)
  put(group, sign('SOLO TÚNEL VPN', 0.52, '#ffffff', 1.1), GATE.x - 0.77, 5.2, GATE.z, -Math.PI / 2)
  put(group, sign('DEV', 1, '#ffb13d', 1.7), 35.9, 7.05, 8.02)
  put(group, sign('STAGING', 1, '#5ab6ff', 1.7), 35.9, 7.05, 11.98, Math.PI)
  put(group, sign('PROD, zona A', 0.8, '#ffffff', 1.3), 34.7, 7, -9.98)
  put(group, sign('PROD, zona B', 0.8, '#ffffff', 1.3), 34.7, 7, -6.02, Math.PI)
  put(group, sign('BASE DE DATOS', 0.42, '#8ff0bd', 1.4), 42.38, 6.75, -8, -Math.PI / 2)
  put(group, sign('TRANSIT GATEWAY', 0.17, '#e8edf2', 1.1), 29.32, 1.12, 10, -Math.PI / 2)
  put(group, sign('BALANCEADOR', 0.21, '#e8edf2', 1.1), 29.52, 1.12, -8, -Math.PI / 2)

  const place: Place = {
    group, back: '#07090d', fog: 0.017, packet: 0.42, float: 0.27, hemi: ['#8aa6d0', '#14161c', 0.6],
    spots: [['#c8dcff', 420, V(12, 17, -14), V(28, 3, -4), 0.62], ['#c8dcff', 260, V(12, 17, 17), V(28, 3, 9), 0.5]],
    screen: ['#e6f0ff', 26, V(35.5, 6.4, -8), 16], fill: ['#9cc8ff', 14, V(33.5, 6.4, 10), 16],
  }
  return { place }
}

export function buildSets(mats: Mats, small: boolean) {
  const leds: { value: number }[] = []
  const of = office(mats, leds), cli = home(mats, leds, 'cli'), ana = home(mats, leds, 'ana'), geo = map(leds, small), mar = sea(mats, leds), aws = cloud(mats, leds)
  const places: Record<SetId, Place> = { oficina: of.place, cliente: cli.place, casa: ana.place, geo: geo.place, mar: mar.place, aws: aws.place }
  const portals = { ventana: { cliente: cli.out, casa: ana.out }, pantalla: { cliente: cli.glass, casa: ana.glass }, puerto: of.port }
  return { places, leds, portals, px: geo.px, screens: { dev: of.dev, payroll: of.payroll, buyer: cli.screen, remote: ana.screen } }
}
