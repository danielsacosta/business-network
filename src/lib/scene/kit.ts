import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  return c
}
function texture(c: HTMLCanvasElement, color = true, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(rx, ry)
  t.anisotropy = 8
  return t
}

const wood = (base: string, dark: string) => texture(canvas(1024, 512, (g) => {
  g.fillStyle = base
  g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * 512
    g.strokeStyle = dark
    g.globalAlpha = 0.04 + Math.random() * 0.14
    g.lineWidth = 0.5 + Math.random() * 2.5
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(340, y + (Math.random() - 0.5) * 34, 680, y + (Math.random() - 0.5) * 34, 1024, y)
    g.stroke()
  }
}))

const grain = (amount: number, base: number, scale: number) => texture(canvas(512, 512, (g) => {
  g.fillStyle = `rgb(${base},${base},${base})`
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 5000; i++) {
    const v = base + (Math.random() - 0.5) * amount
    g.fillStyle = `rgba(${v},${v},${v},.35)`
    const r = Math.random() ** 3 * 26 + 0.6
    g.beginPath()
    g.arc(Math.random() * 512, Math.random() * 512, r, 0, 7)
    g.fill()
  }
}), false, scale, scale)

const holes = texture(canvas(256, 256, (g) => {
  g.fillStyle = '#8a8f96'
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = '#060708'
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    g.beginPath()
    g.arc(x * 16 + (y % 2 ? 8 : 0), y * 16 + 8, 5.6, 0, 7)
    g.fill()
  }
}))

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

export function materials() {
  return {
    floor: std({ color: '#30353d', roughness: 1, roughnessMap: grain(90, 120, 32), metalness: 0.15 }),
    wall: std({ color: '#3a4450', roughness: 0.95 }),
    wallWarm: std({ color: '#5a4638', roughness: 0.95 }),
    oak: std({ map: wood('#8a5f3d', '#3d2413'), roughness: 0.5 }),
    walnut: std({ map: wood('#5d3d28', '#26140a'), roughness: 0.45 }),
    black: std({ color: '#101215', roughness: 0.42, metalness: 0.3 }),
    rubber: std({ color: '#0b0c0e', roughness: 0.85 }),
    void: std({ color: '#020203', roughness: 1 }),
    steel: std({ color: '#6d747d', roughness: 0.34, metalness: 0.9 }),
    alu: std({ color: '#b9bec5', roughness: 0.3, metalness: 0.92 }),
    lid: std({ color: '#6b7078', roughness: 0.6, metalness: 0.35 }),
    chassis: std({ color: '#2b343d', roughness: 0.46, metalness: 0.65 }),
    teal: std({ color: '#1f4a55', roughness: 0.42, metalness: 0.55 }),
    face: std({ color: '#1b2026', roughness: 0.5, metalness: 0.5 }),
    mesh: std({ map: holes, color: '#9aa1aa', roughness: 0.5, metalness: 0.7 }),
    key: std({ color: '#24272c', roughness: 0.62 }),
    keyLight: std({ color: '#c9ccd1', roughness: 0.6 }),
    gold: std({ color: '#e0aa4e', roughness: 0.28, metalness: 1 }),
    white: std({ color: '#dfe2e6', roughness: 0.38 }),
    ceramic: std({ color: '#c4573a', roughness: 0.25 }),
    leaf: std({ color: '#3c6b46', roughness: 0.7, side: THREE.DoubleSide }),
    clear: std({ color: '#cfe0ea', roughness: 0.15, transparent: true, opacity: 0.45 }),
    blue: std({ color: '#2467b8', roughness: 0.5 }),
    yellow: std({ color: '#d79a26', roughness: 0.5 }),
    grey: std({ color: '#7f868f', roughness: 0.55 }),
    plastic: std({ color: '#9fa5ac', roughness: 0.55 }),
    orange: std({ color: '#d2662a', roughness: 0.5 }),
    brown: std({ color: '#6b4329', roughness: 0.55 }),
    apc: std({ color: '#2f9e63', roughness: 0.42 }),
    red: std({ color: '#b23a30', roughness: 0.5 }),
    curtain: std({ color: '#2a3038', roughness: 0.95 }),
    wallCool: std({ color: '#33485a', roughness: 0.95 }),
    concrete: std({ color: '#59616b', roughness: 0.92, roughnessMap: grain(70, 150, 5), metalness: 0.05 }),
    armor: std({ color: '#1a1d20', roughness: 0.55, metalness: 0.35 }),
    amberLine: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb13d').multiplyScalar(1.5) }),
    blueLine: new THREE.MeshBasicMaterial({ color: new THREE.Color('#5ab6ff').multiplyScalar(1.5) }),
    whiteLine: new THREE.MeshBasicMaterial({ color: new THREE.Color('#e6f2ff').multiplyScalar(1.3) }),
    greenLine: new THREE.MeshBasicMaterial({ color: new THREE.Color('#5fe39a').multiplyScalar(1.3) }),
    dimLine: new THREE.MeshBasicMaterial({ color: new THREE.Color('#7d93ad').multiplyScalar(0.7) }),
    bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc98a').multiplyScalar(2.4) }),
    tubeLight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfe4ff').multiplyScalar(1.5) }),
  }
}
export type Mats = ReturnType<typeof materials>
export type MatName = keyof Mats

interface Led { p: THREE.Vector3; color: THREE.Color; rate: number; size: number }

/** Acumula piezas y las une por material, para dibujar mucho detalle con pocas llamadas. */
export class Builder {
  private buckets = new Map<MatName, THREE.BufferGeometry[]>()
  private leds: Led[] = []
  private base = new THREE.Matrix4()
  constructor(public mats: Mats) {}

  at(x: number, y: number, z: number, ry: number, fn: () => void) {
    const prev = this.base.clone()
    this.base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z))
    fn()
    this.base.copy(prev)
  }
  /** Como `at`, pero también inclina y cambia de tamaño. */
  pose(p: THREE.Vector3, ry: number, rx: number, k: number, fn: () => void) {
    const prev = this.base.clone()
    this.base.multiply(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(k, k, k)))
    fn()
    this.base.copy(prev)
  }
  /** Cable redondo que pasa por varios puntos. */
  wire(mat: MatName, r: number, pts: THREE.Vector3[]) {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    this.add(mat, new THREE.TubeGeometry(c, Math.min(640, Math.max(16, Math.ceil(c.getLength() * 12))), r, 10))
  }
  point(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.base) }

  add(mat: MatName, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z).premultiply(this.base))
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    const list = this.buckets.get(mat)
    if (list) list.push(g)
    else this.buckets.set(mat, [g])
  }
  box(mat: MatName, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz)
  }
  round(mat: MatName, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.04, rx = 0, ry = 0, rz = 0) {
    this.add(mat, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), x, y, z, rx, ry, rz)
  }
  cyl(mat: MatName, r0: number, r1: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0, seg = 28) {
    this.add(mat, new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, rx, 0, rz)
  }
  led(color: string, x: number, y: number, z: number, rate = 0, size = 0.035) {
    this.leds.push({ p: this.point(x, y, z), color: new THREE.Color(color), rate, size })
  }

  build(scene: THREE.Object3D) {
    for (const [name, list] of this.buckets) {
      const mesh = new THREE.Mesh(mergeGeometries(list), this.mats[name])
      const lit = !['bulb', 'tubeLight', 'amberLine', 'blueLine', 'whiteLine', 'greenLine', 'dimLine'].includes(name)
      mesh.castShadow = lit && name !== 'floor' && name !== 'wall' && name !== 'wallWarm' && name !== 'clear'
      mesh.receiveShadow = lit
      scene.add(mesh)
    }
    const geo = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1) as unknown as THREE.InstancedBufferGeometry)
    const n = this.leds.length
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), data = new Float32Array(n * 3)
    this.leds.forEach((l, i) => {
      l.p.toArray(pos, i * 3)
      l.color.toArray(col, i * 3)
      data.set([l.rate, l.size, Math.random() * 100], i * 3)
    })
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3))
    geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3))
    geo.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 3))
    geo.instanceCount = n
    const time = { value: 0 }
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      vertexShader: `
        attribute vec3 iPos, iCol, iData; varying vec3 vC; uniform float uTime;
        float h(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          float on = iData.x > 0. ? step(.38, h(floor(uTime * iData.x) + iData.z)) : 1.;
          vC = iCol * mix(.12, 2.6, on);
          gl_Position = projectionMatrix * viewMatrix * vec4(iPos + position * iData.y, 1.);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    scene.add(mesh)
    return time
  }
}

/** Letrero impreso o luminoso sobre un equipo. */
export function sign(text: string, height: number, color: string, glow = 1, weight = 650) {
  const px = 96
  const font = `${weight} ${px}px 'Archivo Variable', sans-serif`
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = font
  const w = Math.ceil(probe.measureText(text).width) + 24
  const c = canvas(w, 128, (g) => {
    g.font = font
    g.fillStyle = '#fff'
    g.textBaseline = 'middle'
    g.fillText(text, 12, 68)
  })
  const mat = new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, color: new THREE.Color(color).multiplyScalar(glow), depthWrite: false })
  return new THREE.Mesh(new THREE.PlaneGeometry((height * w) / 128, height), mat)
}

/** Pantalla cuyo contenido se vuelve a pintar solo cuando cambia. */
export class Screen {
  private c = document.createElement('canvas')
  private g: CanvasRenderingContext2D
  private tex: THREE.CanvasTexture
  private key = ''
  mesh: THREE.Mesh
  constructor(w: number, h: number, private draw: (g: CanvasRenderingContext2D, w: number, h: number, state: (string | number)[]) => void) {
    this.c.width = 1280
    this.c.height = Math.round((1280 * h) / w)
    this.g = this.c.getContext('2d')!
    this.tex = texture(this.c)
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(0.92, 0.92, 0.92) }))
  }
  set(...state: (string | number)[]) {
    const key = state.join('|')
    if (key === this.key) return
    this.key = key
    this.draw(this.g, this.c.width, this.c.height, state)
    this.tex.needsUpdate = true
  }
}
