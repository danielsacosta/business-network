import * as THREE from 'three'
import type { Builder, MatName } from './kit'

export function desk(b: Builder, top: MatName, w = 6.4, d = 3) {
  b.round(top, w, 0.14, d, 0, 2.53, 0, 0.03)
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) {
    for (const z of [-d / 2 + 0.25, d / 2 - 0.25]) b.box('black', 0.11, 2.46, 0.11, x, 1.23, z)
    b.box('black', 0.09, 0.09, d - 0.5, x, 2.41, 0)
    b.box('black', 0.09, 0.09, d - 0.5, x, 0.06, 0)
  }
}

function keys(b: Builder, mat: MatName, w: number, d: number, y: number, z0: number) {
  const rows = [14, 14, 13, 12, 8]
  const rd = d / rows.length
  rows.forEach((n, r) => {
    const z = z0 - d / 2 + rd * (r + 0.5)
    if (r === 4) {
      let x = -w / 2
      for (const k of [1.2, 1, 1.2, 5.6, 1.2, 1, 1.4, 1.4]) {
        const kw = (k / 14) * w
        b.round(mat, kw - 0.022, 0.045, rd - 0.022, x + kw / 2, y, z, 0.015)
        x += kw
      }
      return
    }
    for (let i = 0; i < n; i++) b.round(mat, w / n - 0.022, 0.045, rd - 0.022, -w / 2 + (w / n) * (i + 0.5), y, z, 0.015)
  })
}

export const MONITOR = { w: 3.1, h: 1.76, y: 1.52 }
export function monitor(b: Builder) {
  const { w, h, y } = MONITOR
  b.round('black', w + 0.12, h + 0.16, 0.1, 0, y - 0.02, -0.055, 0.04)
  b.round('black', w * 0.55, h * 0.6, 0.14, 0, y - 0.05, -0.15, 0.06)
  b.box('alu', 0.3, 0.95, 0.07, 0, 0.62, -0.26, 0.05)
  b.round('alu', 1.15, 0.05, 0.75, 0, 0.03, -0.18, 0.02)
  b.led('#9fd0ff', w / 2 - 0.12, y - h / 2 - 0.05, 0.004, 0, 0.022)
  for (const x of [-0.3, 0.3]) b.box('void', 0.2, 0.07, 0.01, x, y - 0.4, -0.222)
}

export function keyboard(b: Builder) {
  b.round('black', 1.85, 0.07, 0.64, 0, 0.035, 0, 0.03)
  keys(b, 'key', 1.76, 0.56, 0.09, 0)
}
export function mouse(b: Builder) {
  const g = new THREE.SphereGeometry(0.17, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  g.scale(0.85, 0.72, 1.3)
  b.add('black', g, 0, 0, 0)
  b.cyl('steel', 0.03, 0.03, 0.03, 0, 0.115, -0.1, 0, Math.PI / 2)
}
export function mug(b: Builder) {
  b.cyl('ceramic', 0.15, 0.14, 0.34, 0, 0.17, 0)
  b.cyl('void', 0.128, 0.128, 0.01, 0, 0.338, 0)
  b.add('ceramic', new THREE.TorusGeometry(0.095, 0.024, 10, 24), 0.18, 0.18, 0)
}
export function plant(b: Builder) {
  b.cyl('white', 0.24, 0.18, 0.4, 0, 0.2, 0)
  b.cyl('rubber', 0.215, 0.215, 0.02, 0, 0.39, 0)
  for (let i = 0; i < 15; i++) {
    const s = new THREE.SphereGeometry(0.2, 10, 8)
    s.scale(0.36, 0.05, 1.35)
    s.translate(0, 0, 0.24)
    const a = i * 2.4
    s.rotateX(-0.45 - (i % 5) * 0.2)
    s.rotateY(a)
    b.add('leaf', s, 0, 0.42 + (i % 4) * 0.06, 0)
  }
}
export function books(b: Builder) {
  b.round('blue', 1.05, 0.12, 0.74, 0, 0.06, 0, 0.02)
  b.box('white', 1, 0.09, 0.7, 0.04, 0.06, 0)
  b.round('red', 0.95, 0.1, 0.68, 0.03, 0.17, 0.01, 0.02, 0, 0.14)
}

/** Computador compacto de oficina. */
export function desktopPc(b: Builder) {
  b.round('black', 0.62, 1.5, 1.5, 0, 0.75, 0, 0.04)
  b.box('mesh', 0.5, 0.85, 0.02, 0, 0.52, 0.752)
  b.box('face', 0.5, 0.36, 0.02, 0, 1.2, 0.752)
  for (const y of [1.12, 1.2]) b.box('void', 0.13, 0.045, 0.02, -0.12, y, 0.76)
  b.cyl('alu', 0.05, 0.05, 0.025, 0.14, 1.28, 0.76, Math.PI / 2)
  b.led('#ffffff', 0.14, 1.28, 0.776, 0, 0.03)
  b.led('#ff9b3d', 0.14, 1.12, 0.766, 7, 0.024)
  // Parte de atrás: placa de conexiones, ranuras y fuente
  b.at(0, 0, -0.75, Math.PI, () => {
    b.box('steel', 0.27, 0.78, 0.012, 0, 0.91, 0.003)
    port(b, 0, PC_PORT.y, 0.01, true)
    for (const y of [0.85, 0.94]) for (const x of [-0.055, 0.055]) { b.box('void', 0.085, 0.036, 0.012, x, y, 0.006); b.box('blue', 0.066, 0.01, 0.014, x, y + 0.006, 0.006) }
    b.box('void', 0.12, 0.046, 0.012, 0, 1.05, 0.006)
    b.box('void', 0.12, 0.046, 0.012, 0, 1.14, 0.006)
    for (const [i, m] of (['apc', 'blue', 'red'] as const).entries()) b.cyl(m, 0.024, 0.024, 0.014, -0.075 + i * 0.075, 1.24, 0.008, Math.PI / 2, 0, 16)
    for (let i = 0; i < 4; i++) b.box('steel', 0.028, 0.62, 0.012, 0.19 + i * 0.03, 0.95, 0.003)
    b.box('steel', 0.52, 0.36, 0.012, 0, 0.27, 0.003)
    b.cyl('void', 0.14, 0.14, 0.01, 0.09, 0.27, 0.007, Math.PI / 2, 0, 30)
    for (const r of [0.045, 0.085, 0.125]) b.add('steel', new THREE.TorusGeometry(r, 0.005, 6, 30), 0.09, 0.27, 0.014)
    b.box('void', 0.12, 0.09, 0.014, -0.16, 0.3, 0.006)
    b.box('black', 0.09, 0.07, 0.16, -0.16, 0.3, 0.08)
    b.box('red', 0.05, 0.03, 0.014, -0.16, 0.18, 0.008)
  })
}
export const PC_PORT = new THREE.Vector3(0, 0.65, -0.75)

/** Toma de corriente de pared, con dos clavijas puestas. */
export function outlet(b: Builder, plugs = 2) {
  b.round('white', 0.34, 0.52, 0.04, 0, 0, 0.02, 0.02)
  for (let i = 0; i < 2; i++) {
    const y = i ? -0.12 : 0.12
    b.round('keyLight', 0.2, 0.19, 0.012, 0, y, 0.042, 0.005)
    for (const x of [-0.04, 0.04]) b.box('void', 0.014, 0.06, 0.006, x, y + 0.02, 0.047)
    b.cyl('void', 0.018, 0.018, 0.006, 0, y - 0.05, 0.047, Math.PI / 2, 0, 12)
    if (i < plugs) b.round('black', 0.13, 0.13, 0.15, 0, y, 0.11, 0.03)
  }
}

/** Puerto RJ45: marco metálico, hueco con la muesca del seguro y ocho contactos. */
export function port(b: Builder, x: number, y: number, z: number, live = false) {
  b.box('steel', 0.176, 0.156, 0.02, x, y, z)
  b.box('alu', 0.152, 0.004, 0.024, x, y + 0.062, z + 0.001)
  b.box('void', 0.138, 0.104, 0.022, x, y + 0.004, z + 0.001)
  b.box('void', 0.078, 0.022, 0.022, x, y - 0.056, z + 0.001)
  b.box('void', 0.046, 0.014, 0.022, x, y - 0.069, z + 0.001)
  for (let i = 0; i < 8; i++) b.box('gold', 0.007, 0.034, 0.004, x - 0.05 + i * 0.0143, y + 0.035, z + 0.013)
  b.led(live ? '#4dff88' : '#123018', x - 0.05, y + 0.1, z + 0.012, live ? 9 : 0, 0.024)
  b.led(live ? '#ffb13d' : '#2e2208', x + 0.05, y + 0.1, z + 0.012, live ? 13 : 0, 0.024)
}

/** Los ocho hilos en el orden T568B, el que se usa en casi todas las oficinas. */
const T568B: MatName[] = ['white', 'orange', 'white', 'blue', 'white', 'leaf', 'white', 'brown']
/** Conector RJ45: cuerpo transparente, hilos, contactos, seguro y funda. Mira hacia +z salvo que se gire. */
export function plug(b: Builder, p: THREE.Vector3, boot: MatName, ry = 0, rx = 0, k = 1) {
  b.pose(p, ry, rx, k, () => {
    T568B.forEach((m, i) => {
      const x = -0.0452 + i * 0.0129
      b.box(m, 0.0095, 0.011, 0.17, x, 0.014, 0.1)
      if (m === 'white') b.box((['orange', 'leaf', 'blue', 'brown'] as const)[i / 2], 0.0035, 0.0125, 0.17, x, 0.0145, 0.1)
      b.box('gold', 0.0065, 0.014, 0.05, x, 0.042, 0.03)
    })
    b.round('clear', 0.118, 0.094, 0.25, 0, 0, 0.075, 0.008)
    b.box('clear', 0.118, 0.018, 0.07, 0, -0.036, 0.16)
    // Seguro que hace clic
    b.box('clear', 0.044, 0.011, 0.19, 0, -0.068, 0.11, 0.16)
    b.box('clear', 0.056, 0.014, 0.03, 0, -0.056, 0.03)
    // Funda con anillos para que el cable no se quiebre
    b.round(boot, 0.128, 0.108, 0.09, 0, 0, 0.225, 0.02)
    b.box(boot, 0.06, 0.02, 0.1, 0, -0.07, 0.24, 0.1)
    b.cyl(boot, 0.05, 0.06, 0.2, 0, 0, 0.35, Math.PI / 2, 0, 18)
    for (let i = 0; i < 4; i++) b.cyl(boot, 0.062 - i * 0.0025, 0.062 - i * 0.0025, 0.016, 0, 0, 0.3 + i * 0.038, Math.PI / 2, 0, 18)
  })
}

/** Adaptador de fibra SC. El verde es el pulido en ángulo que usan los operadores. */
export function scPort(b: Builder, capped = false) {
  b.box('apc', 0.17, 0.16, 0.03, 0, 0, 0.005)
  b.box('void', 0.112, 0.112, 0.03, 0, 0, 0.008)
  b.box('void', 0.04, 0.02, 0.03, 0, 0.064, 0.008)
  if (capped) { b.round('black', 0.1, 0.1, 0.08, 0, 0, 0.05, 0.01); b.box('black', 0.05, 0.05, 0.04, 0, 0, 0.1) } else b.cyl('white', 0.016, 0.016, 0.03, 0, 0, 0.012, Math.PI / 2, 0, 14)
}
/** Conector de fibra SC. */
export function scPlug(b: Builder, p: THREE.Vector3, ry = 0, rx = 0, k = 1) {
  b.pose(p, ry, rx, k, () => {
    b.round('apc', 0.104, 0.104, 0.2, 0, 0, 0.115, 0.008)
    b.box('white', 0.084, 0.084, 0.05, 0, 0, 0.02)
    b.box('apc', 0.034, 0.014, 0.12, 0, 0.056, 0.09)
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.box('leaf', 0.008, 0.07, 0.012, s * 0.053, 0, 0.12 + i * 0.024)
    b.cyl('steel', 0.036, 0.036, 0.04, 0, 0, 0.23, Math.PI / 2, 0, 18)
    b.cyl('apc', 0.03, 0.042, 0.2, 0, 0, 0.34, Math.PI / 2, 0, 16)
    for (let i = 0; i < 4; i++) b.cyl('apc', 0.044 - i * 0.002, 0.044 - i * 0.002, 0.012, 0, 0, 0.29 + i * 0.036, Math.PI / 2, 0, 16)
  })
}

/** Jaula SFP: aquí entra el módulo que convierte electricidad en luz. */
export function sfp(b: Builder, x: number, y: number, z: number, live = false) {
  b.box('steel', 0.19, 0.14, 0.02, x, y, z)
  b.box('void', 0.16, 0.108, 0.022, x, y, z + 0.001)
  if (live) {
    b.box('alu', 0.15, 0.1, 0.06, x, y, z + 0.02)
    for (const s of [-1, 1]) b.box('void', 0.052, 0.064, 0.062, x + s * 0.034, y - 0.006, z + 0.021)
    b.box('blue', 0.13, 0.012, 0.07, x, y + 0.054, z + 0.045)
  }
  b.led(live ? '#4dff88' : '#123018', x, y + 0.095, z + 0.012, live ? 11 : 0, 0.024)
}
/** Conector LC doble: una fibra para ir y otra para volver. */
export function lcPlug(b: Builder, p: THREE.Vector3) {
  b.pose(p, 0, 0, 1, () => {
    for (const s of [-1, 1]) {
      const x = s * 0.034
      b.round('blue', 0.05, 0.058, 0.2, x, -0.006, 0.12, 0.006)
      b.box('blue', 0.024, 0.01, 0.13, x, 0.036, 0.13, 0.14)
      b.cyl('white', 0.014, 0.02, 0.1, x, -0.006, 0.26, Math.PI / 2, 0, 12)
    }
    b.box('blue', 0.13, 0.03, 0.05, 0, -0.006, 0.18)
    for (const s of [-1, 1]) b.wire('yellow', 0.013, [new THREE.Vector3(s * 0.034, -0.006, 0.28), new THREE.Vector3(s * 0.028, -0.004, 0.36), new THREE.Vector3(s * 0.006, 0, 0.46)])
    b.cyl('black', 0.032, 0.036, 0.09, 0, 0, 0.47, Math.PI / 2, 0, 14)
  })
}

export const RACK_W = 4.6
export function rackFrame(b: Builder, h: number) {
  for (const x of [-RACK_W / 2, RACK_W / 2]) {
    b.box('black', 0.26, h, 0.3, x, h / 2, 0)
    for (let y = 0.3; y < h - 0.2; y += 0.17) b.box('void', 0.055, 0.055, 0.01, x, y, 0.152)
  }
  b.box('black', RACK_W + 0.26, 0.2, 0.3, 0, h - 0.1, 0)
  b.box('black', RACK_W + 0.9, 0.12, 2.6, 0, 0.06, -0.4)
}

function ears(b: Builder, h: number) {
  for (const s of [-1, 1]) {
    b.box('chassis', 0.24, h, 0.03, s * 2.3, 0, 0.17)
    for (const y of h > 0.6 ? [-h / 3, h / 3] : [0]) b.cyl('steel', 0.045, 0.045, 0.03, s * 2.31, y, 0.19, Math.PI / 2, 0, 12)
  }
}

export const switchPort = (i: number) => new THREE.Vector3(-1.42 + Math.floor(i / 2) * 0.196 + Math.floor(i / 8) * 0.09, i % 2 ? -0.1 : 0.12, 0.19)
/** Switch de 24 puertos, 1U. */
export function ethernetSwitch(b: Builder, live: number[]) {
  b.box('chassis', 4.36, 0.5, 2.3, 0, 0, -0.98)
  b.box('teal', 4.36, 0.5, 0.02, 0, 0, 0.175)
  ears(b, 0.5)
  for (let i = 0; i < 24; i++) { const p = switchPort(i); port(b, p.x, p.y, p.z, live.includes(i)) }
  for (const x of [1.36, 1.6]) sfp(b, x, 0, 0.19)
  for (let i = 0; i < 4; i++) b.led(i ? '#4dff88' : '#4dff88', -2.03, 0.13 - i * 0.085, 0.19, i === 2 ? 5 : 0, 0.026)
}

export const routerPort = (i: number) => new THREE.Vector3([-0.62, -0.3, 0.72, 1.04][i], -0.14, 0.19)
/** Router modular, 2U. */
export function router(b: Builder, live: number[]) {
  b.box('chassis', 4.36, 0.96, 2.6, 0, 0, -1.13)
  b.box('face', 4.36, 0.96, 0.02, 0, 0, 0.175)
  ears(b, 0.96)
  b.box('mesh', 1, 0.5, 0.02, -1.5, -0.1, 0.185)
  b.box('chassis', 1.05, 0.46, 0.03, -0.4, -0.12, 0.178)
  b.box('chassis', 1.05, 0.46, 0.03, 0.9, -0.12, 0.178)
  b.box('chassis', 0.62, 0.46, 0.03, 1.85, -0.12, 0.178)
  for (const x of [-0.86, 0.06, 0.44, 1.36, 1.6, 2.1]) b.cyl('steel', 0.036, 0.036, 0.03, x, -0.3, 0.2, Math.PI / 2, 0, 10)
  for (let i = 0; i < 4; i++) { const p = routerPort(i); (i < 2 ? port : sfp)(b, p.x, p.y, p.z, live.includes(i)) }
  for (let i = 0; i < 3; i++) b.led('#4dff88', 1.7 + i * 0.13, 0.3, 0.19, i === 2 ? 6 : 0, 0.03)
}

export const SERVER = { w: 1.5, h: 2.5, d: 2.2 }
/** Mini servidor de torre. */
export function towerServer(b: Builder) {
  const { w, h, d } = SERVER
  b.round('black', w, h, d, 0, h / 2, -d / 2, 0.05)
  b.box('mesh', w - 0.2, 1.05, 0.02, 0, 0.66, 0.01)
  for (let i = 0; i < 4; i++) {
    const y = 1.36 + i * 0.2
    b.round('face', w - 0.22, 0.17, 0.04, 0, y, 0.01, 0.015)
    b.box('steel', 0.36, 0.05, 0.02, -0.36, y, 0.036)
    b.led('#4dff88', 0.44, y, 0.034, 6 + i * 3, 0.028)
    b.led('#5ab6ff', 0.52, y, 0.034, 0, 0.028)
  }
  b.cyl('alu', 0.055, 0.055, 0.025, 0.6, 2.3, 0.01, Math.PI / 2)
}

export function laptop(b: Builder) {
  b.round('alu', 2.3, 0.08, 1.56, 0, 0.05, 0, 0.035)
  b.box('black', 2.02, 0.012, 0.76, 0, 0.09, -0.26)
  keys(b, 'black', 1.96, 0.7, 0.11, -0.26)
  b.round('steel', 0.76, 0.012, 0.46, 0, 0.092, 0.46, 0.005)
  b.at(0, 0.09, -0.77, 0, () => {
    b.add('lid', new THREE.BoxGeometry(2.3, 1.5, 0.045).translate(0, 0.75, 0), 0, 0, 0, -0.22)
    b.add('black', new THREE.BoxGeometry(2.24, 1.42, 0.01).translate(0, 0.76, 0.026), 0, 0, 0, -0.22)
  })
  b.cyl('steel', 0.035, 0.035, 1.7, 0, 0.09, -0.78, 0, Math.PI / 2, 12)
  // Conexiones del lado derecho: red, HDMI y USB-C
  b.box('lid', 0.02, 0.082, 0.13, 1.143, 0.05, LAPTOP_PORT.z)
  b.box('void', 0.006, 0.062, 0.086, 1.152, 0.05, LAPTOP_PORT.z)
  b.box('void', 0.008, 0.028, 0.11, 1.149, 0.05, -0.34)
  for (const z of [-0.18, -0.06]) b.box('void', 0.008, 0.018, 0.07, 1.149, 0.05, z)
  // Cargador, del otro lado
  b.box('black', 0.14, 0.05, 0.08, -1.21, 0.05, -0.55)
}
export const LAPTOP_PORT = new THREE.Vector3(1.15, 0.05, -0.55)

export function lamp(b: Builder) {
  b.cyl('black', 0.34, 0.36, 0.06, 0, 0.03, 0)
  b.cyl('black', 0.028, 0.028, 1.5, 0.12, 0.78, 0, 0, -0.16, 12)
  b.cyl('black', 0.028, 0.028, 1.1, -0.22, 1.72, 0, 0, 1.05, 12)
  b.cyl('ceramic', 0.09, 0.34, 0.36, -0.78, 1.86, 0, 0, -0.25)
  b.add('bulb', new THREE.SphereGeometry(0.13, 16, 12), -0.74, 1.72, 0)
}

/** Router de casa: red a la izquierda, fibra y corriente a la derecha. */
export function homeBox(b: Builder) {
  b.round('plastic', 1, 0.2, 0.7, 0, 0.13, 0, 0.04)
  for (const x of [-0.36, 0.36]) for (const z of [-0.22, 0.22]) b.cyl('rubber', 0.04, 0.04, 0.03, x, 0.015, z, 0, 0, 14)
  for (const x of [-0.4, 0.4]) {
    b.cyl('plastic', 0.04, 0.045, 0.08, x, 0.25, -0.27, 0, 0, 16)
    b.cyl('plastic', 0.022, 0.03, 0.78, x, 0.62, -0.3, -0.08, x * -0.3, 14)
  }
  for (let i = 0; i < 9; i++) b.box('grey', 0.4, 0.006, 0.012, 0.1, 0.231, -0.2 + i * 0.035)
  for (let i = 0; i < 5; i++) b.led('#7dffb0', -0.24 + i * 0.12, 0.15, 0.352, i % 2 ? 8 : 0, 0.026)
  for (let i = 0; i < 4; i++) b.pose(new THREE.Vector3(-0.502, 0.115, 0.2 - i * 0.14), -Math.PI / 2, 0, 0.6, () => port(b, 0, 0, 0, i === 2))
  b.pose(new THREE.Vector3(0.5, 0.115, HOME_WAN.z), Math.PI / 2, 0, 0.6, () => scPort(b))
  b.cyl('void', 0.03, 0.03, 0.01, 0.5, 0.115, 0.16, 0, Math.PI / 2, 16)
  b.cyl('black', 0.024, 0.028, 0.14, 0.57, 0.115, 0.16, 0, Math.PI / 2, 14)
}
export const HOME_LAN = new THREE.Vector3(-0.5, 0.115, -0.08), HOME_WAN = new THREE.Vector3(0.5, 0.115, -0.08)

/** Caja de pared donde llega la fibra a la casa. */
export function rosette(b: Builder) {
  b.round('white', 0.42, 0.48, 0.13, 0, 0, 0.065, 0.03)
  b.box('keyLight', 0.36, 0.008, 0.01, 0, 0.08, 0.128)
  for (const x of [-0.15, 0.15]) b.cyl('steel', 0.016, 0.016, 0.01, x, 0.17, 0.13, Math.PI / 2, 0, 12)
  b.pose(new THREE.Vector3(0, -0.24, 0.07), 0, Math.PI / 2, 0.62, () => scPort(b))
  b.box('white', 0.12, 5.4, 0.08, 0, 2.9, 0.04)
  for (const y of [0.9, 2.2, 3.5]) b.box('keyLight', 0.14, 0.05, 0.09, 0, y, 0.042)
}

/** Switch de arriba del gabinete: de aquí baja un cable a cada servidor. */
function rackSwitch(b: Builder, y: number, seed: number) {
  b.box('teal', 2.02, 0.3, 1.8, 0, y, -0.92)
  for (let i = 0; i < 12; i++) {
    const x = -0.78 + i * 0.125
    b.box('steel', 0.09, 0.08, 0.02, x, y - 0.02, -0.012)
    b.box('void', 0.07, 0.056, 0.022, x, y - 0.02, -0.01)
    b.led('#4dff88', x, y + 0.055, 0, 5 + ((i * 5 + seed) % 8), 0.018)
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.655 + i * 0.25, side = i < 3 ? -1 : 1, edge = side * (0.95 - (i % 3) * 0.035), to = y - (1 + ((i * 4 + seed) % 7)) * 0.67
    b.box('clear', 0.056, 0.046, 0.06, x, y - 0.02, 0.025)
    b.wire(i % 2 ? 'blue' : 'grey', 0.015, [new THREE.Vector3(x, y - 0.02, 0.03), new THREE.Vector3(x + side * 0.03, y - 0.05, 0.12), new THREE.Vector3(edge, y - 0.24, 0.1), new THREE.Vector3(edge, (y + to) / 2, 0.09), new THREE.Vector3(edge, to + 0.1, 0.1), new THREE.Vector3(edge - side * 0.12, to, 0.07), new THREE.Vector3(edge - side * 0.18, to, 0.0)])
  }
}

/** Bandeja que lleva los cables por encima de los gabinetes. */
export function tray(b: Builder, len: number) {
  for (const z of [-0.3, 0.3]) b.box('steel', len, 0.12, 0.03, 0, 0.06, z)
  for (let x = -len / 2 + 0.2; x < len / 2; x += 0.42) b.box('steel', 0.04, 0.025, 0.6, x, 0.015, 0)
  for (const [i, m] of (['yellow', 'blue', 'grey', 'yellow', 'blue'] as const).entries()) b.cyl(m, 0.035, 0.035, len, 0, 0.07 + (i % 2) * 0.03, -0.18 + i * 0.09, 0, Math.PI / 2, 8)
}

/** Gabinete de centro de datos, lleno de servidores de 1U. */
export function cabinet(b: Builder, accent: string, seed: number) {
  const w = 2.3, h = 6.4, d = 2.6
  for (const x of [-w / 2, w / 2]) {
    b.box('black', 0.05, h, d, x, h / 2, -d / 2)
    b.box('black', 0.13, h, 0.12, x * 0.95, h / 2, 0)
  }
  b.box('black', w, 0.14, d, 0, h, -d / 2)
  b.box('black', w, 0.2, d, 0, 0.1, -d / 2)
  b.box('void', w, h, 0.05, 0, h / 2, -d + 0.1)
  for (let i = 0; i < 17; i++) {
    const y = 0.42 + i * 0.335
    if (i === 16) { rackSwitch(b, y, seed); continue }
    const kind = (i * 7 + seed * 5) % 6
    if (kind === 5) { b.box('mesh', w - 0.3, 0.29, 0.04, 0, y, -0.03); continue }
    b.box('face', w - 0.28, 0.3, 1.8, 0, y, -0.92)
    for (const s of [-1, 1]) b.box('steel', 0.05, 0.2, 0.09, s * (w / 2 - 0.2), y, 0.01)
    if (kind < 3) {
      for (let k = 0; k < 6; k++) {
        b.box('chassis', 0.2, 0.22, 0.03, -0.62 + k * 0.215, y, -0.012)
        b.box('void', 0.13, 0.025, 0.01, -0.62 + k * 0.215, y + 0.05, 0.006)
      }
    } else b.box('mesh', 1.2, 0.2, 0.02, -0.1, y, -0.012)
    b.led('#4dff88', 0.7, y + 0.05, 0.002, 4 + ((i * 3 + seed) % 9), 0.03)
    b.led(accent, 0.7, y - 0.05, 0.002, kind === 2 ? 11 : 0, 0.03)
  }
}

/** Caja donde entra la fibra del operador. */
export function fiberBox(b: Builder) {
  b.round('white', 1.3, 0.95, 0.26, 0, 0, 0.13, 0.04)
  b.box('keyLight', 1.16, 0.012, 0.01, 0, -0.16, 0.262)
  for (const x of [-0.56, 0.56]) for (const y of [-0.38, 0.38]) b.cyl('steel', 0.022, 0.022, 0.012, x, y, 0.262, Math.PI / 2, 0, 12)
  for (let i = 0; i < 4; i++) b.pose(new THREE.Vector3(-0.32 + i * 0.24, -0.32, 0.258), 0, 0, 1, () => scPort(b, i > 0))
  b.cyl('steel', 0.04, 0.04, 0.02, 0.5, 0.2, 0.265, Math.PI / 2, 0, 16)
  b.box('void', 0.01, 0.04, 0.01, 0.5, 0.2, 0.276)
  b.box('white', 0.16, 5.2, 0.1, 0.4, 3.05, 0.05)
  for (const y of [1, 2.4, 3.8]) b.box('keyLight', 0.18, 0.06, 0.11, 0.4, y, 0.052)
}

export function phone(b: Builder) {
  b.round('black', 0.42, 0.05, 0.88, 0, 0.026, 0, 0.024)
  b.box('void', 0.38, 0.004, 0.82, 0, 0.053, 0)
}

export function chair(b: Builder) {
  b.round('rubber', 1.9, 0.26, 1.8, 0, 1.55, 0, 0.12)
  b.round('rubber', 1.75, 2, 0.2, 0, 2.85, 0.95, 0.1, 0.12)
  b.cyl('steel', 0.07, 0.07, 1.2, 0, 0.85, 0)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    b.box('black', 0.95, 0.09, 0.14, Math.cos(a) * 0.45, 0.24, Math.sin(a) * 0.45, 0, -a)
    b.cyl('rubber', 0.11, 0.11, 0.1, Math.cos(a) * 0.88, 0.11, Math.sin(a) * 0.88, Math.PI / 2, 0, 14)
  }
}

/** Repetidor: el cilindro que refuerza la luz cada tantos kilómetros. */
export function repeater(b: Builder, p: THREE.Vector3, dir: THREE.Vector3) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
  const piece = (mat: MatName, r0: number, r1: number, h: number, at: number) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, 32)
    g.translate(0, at, 0)
    g.applyQuaternion(q)
    b.add(mat, g, p.x, p.y, p.z)
  }
  piece('alu', 0.34, 0.34, 2.4, 0)
  for (const s of [-1, 1]) {
    piece('steel', 0.37, 0.37, 0.16, s * 1.1)
    piece('armor', s > 0 ? 0.13 : 0.33, s > 0 ? 0.33 : 0.13, 1.5, s * 1.95)
  }
  for (const k of [-0.5, 0, 0.5]) piece('steel', 0.355, 0.355, 0.05, k)
}

/** Equipo de red de media altura, sobre un pedestal. La fibra entra por abajo, al frente. */
export function hub(b: Builder) {
  b.box('chassis', 1.5, 0.14, 1.7, 0, 0.07, 0)
  b.round('black', 1.3, 1.4, 1.5, 0, 0.83, 0, 0.05)
  b.box('face', 0.02, 0.3, 1.36, -0.65, 0.32, 0)
  b.box('mesh', 0.02, 0.4, 1.3, -0.655, 0.74, 0)
  for (let i = 0; i < 6; i++) b.led('#4dff88', -0.66, 1.38, -0.5 + i * 0.2, i % 2 ? 9 : 5, 0.04)
  for (let i = 0; i < 5; i++) b.pose(new THREE.Vector3(HUB_PORT.x, HUB_PORT.y, -0.5 + i * 0.25), -Math.PI / 2, 0, 1, () => scPort(b, i !== 2))
  for (const s of [-1, 1]) for (const y of [0.22, 0.42]) b.cyl('steel', 0.022, 0.022, 0.012, -0.662, y, s * 0.62, 0, Math.PI / 2, 10)
  b.box('steel', 1.32, 0.05, 1.52, 0, 1.55, 0)
}
export const HUB_PORT = new THREE.Vector3(-0.662, 0.32, 0)
