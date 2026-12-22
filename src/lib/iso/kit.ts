// Dibujo isométrico: caras planas de tres tonos y contorno de tinta.
// La cámara nunca gira, así que el contorno de cada pieza se calcula una sola vez, al construirla.
import * as THREE from 'three'
import { tones, type Tone } from './tones'
export type { Tone }
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const VIEW = V(1, 1, 1).normalize()
export const INK = '#0a1230'

const rgb = Object.fromEntries(Object.entries(tones).map(([k, v]) => [k, v.map((c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] })])) as Record<Tone, number[][]>

// ---------- Materiales ----------

/** Lo que comparten todas las líneas: tamaño de pantalla y escala. */
export const view = { uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 20 }, uTime: { value: 0 } }

export interface Inks { fill: THREE.ShaderMaterial; line: THREE.ShaderMaterial; cut: { value: number } }
/** cut: altura hasta donde está construido el lugar. Por encima solo se alcanza a ver el trazo. */
export function inks(): Inks {
  const cut = { value: 99 }
  return {
    cut,
    fill: new THREE.ShaderMaterial({
      uniforms: { uCut: cut, uTime: view.uTime }, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
      vertexShader: 'varying vec3 vC; varying float vY; void main(){ vC = color; vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uCut, uTime; varying vec3 vC; varying float vY; void main(){ if (vY > uCut) discard; vec3 c = vC;
        if (c.r > 1.5) c = mix(vec3(.35, .43, .72), vec3(1., .47, .27), step(.35, fract(sin(floor(uTime * (3. + c.g * 5.) + c.g * 40.) * 12.9898 + c.g * 78.) * 43758.5)));
        gl_FragColor = vec4(c, 1.); }`,
    }),
    line: new THREE.ShaderMaterial({
      uniforms: { ...view, uCut: cut, uInk: { value: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) } }, transparent: true, depthWrite: false,
      vertexShader: `uniform vec2 uRes; uniform float uPx; attribute vec3 a; attribute vec3 b; attribute float w; varying float vA; varying float vY;
        void main(){
          vec4 wa = modelMatrix * vec4(a, 1.), wb = modelMatrix * vec4(b, 1.);
          vec4 p = projectionMatrix * viewMatrix * wa, q = projectionMatrix * viewMatrix * wb;
          vec2 d = (q.xy - p.xy) * uRes; float l = length(d); d = l > .001 ? d / l : vec2(1., 0.);
          float px = w * uPx, thick = clamp(px, 1., 5.);
          vA = clamp(px * 1.15, 0., 1.);
          vec4 m = mix(p, q, position.x);
          vec2 off = vec2(-d.y, d.x) * position.y * thick + d * (position.x * 2. - 1.) * thick * .5;
          gl_Position = m + vec4(off / uRes, -.00012, 0.);
          vY = mix(wa.y, wb.y, position.x);
        }`,
      fragmentShader: 'uniform float uCut; uniform vec3 uInk; varying float vA; varying float vY; void main(){ float o = vY > uCut ? max(0., .34 - (vY - uCut) * .28) : 1.; if (o <= .01) discard; gl_FragColor = vec4(uInk, vA * o); }',
    }),
  }
}

// ---------- Piezas ----------

const quad = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0)

export interface Opt { r?: number; turn?: number; tilt?: number; roll?: number; ink?: number | false }

/** Acumula volúmenes y los convierte en una sola malla con su contorno. */
export class Piece {
  private pos: number[] = []
  private col: number[] = []
  private seg: number[] = []
  private wid: number[] = []
  private m = new THREE.Matrix4()
  /** free: la pieza va a girar, así que conserva todas sus aristas */
  constructor(private free = false) {}

  at(x: number, y: number, z: number, turn = 0) { this.m.makeRotationY(turn).setPosition(x, y, z); return this }

  add(geo: THREE.BufferGeometry, tone: Tone, ink: number | false = 0.05) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(this.m)
    const p = g.attributes.position as THREE.BufferAttribute, c = rgb[tone]
    const a = V(), b = V(), d = V(), e = V(), n = V()
    const key = (v: THREE.Vector3) => `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`
    const edges = new Map<string, { a: number[]; b: number[]; n: THREE.Vector3[] }>()
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2)
      n.copy(b).sub(a).cross(e.copy(d).sub(a))
      if (n.lengthSq() < 1e-14) continue
      n.normalize()
      const front = n.dot(VIEW) > 1e-4
      if (front || this.free) {
        const k = n.y > 0.72 ? c[0] : n.x > n.z ? c[2] : c[1]
        for (const v of [a, b, d]) { this.pos.push(v.x, v.y, v.z); this.col.push(...k) }
      }
      if (ink === false) continue
      const vs = [a, b, d], ks = vs.map(key)
      for (let j = 0; j < 3; j++) {
        const k = (j + 1) % 3, id = ks[j] < ks[k] ? ks[j] + '|' + ks[k] : ks[k] + '|' + ks[j]
        const s = edges.get(id)
        if (s) s.n.push(n.clone())
        else edges.set(id, { a: vs[j].toArray(), b: vs[k].toArray(), n: [n.clone()] })
      }
    }
    if (ink !== false) for (const s of edges.values()) {
      const [p1, p2] = s.n, f1 = p1.dot(VIEW) > 1e-4, f2 = p2 ? p2.dot(VIEW) > 1e-4 : false
      if (!this.free && !f1 && !f2) continue
      const crease = !p2 || p1.dot(p2) < 0.8
      if (!crease && (this.free || f1 === f2)) continue
      this.seg.push(...s.a, ...s.b)
      this.wid.push(ink)
    }
    g.dispose()
    return this
  }

  /** Caja apoyada en y: x, z son su centro. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, tone: Tone, o: Opt = {}) {
    const g = o.r ? new RoundedBoxGeometry(w, h, d, 3, o.r) : new THREE.BoxGeometry(w, h, d)
    if (o.tilt) g.rotateX(o.tilt)
    if (o.roll) g.rotateZ(o.roll)
    if (o.turn) g.rotateY(o.turn)
    return this.add(g.translate(x, y + h / 2, z), tone, o.ink)
  }
  /** Cilindro apoyado en y, o acostado sobre un eje. */
  cyl(r: number, h: number, x: number, y: number, z: number, tone: Tone, o: Opt & { top?: number; axis?: 'x' | 'z'; n?: number } = {}) {
    const g = new THREE.CylinderGeometry(o.top ?? r, r, h, o.n ?? 20)
    if (o.axis === 'x') g.rotateZ(Math.PI / 2)
    else if (o.axis === 'z') g.rotateX(Math.PI / 2)
    else g.translate(0, h / 2, 0)
    return this.add(g.translate(x, y, z), tone, o.ink)
  }
  ball(r: number, x: number, y: number, z: number, tone: Tone, flat = 1, ink: number | false = 0.05) {
    return this.add(new THREE.IcosahedronGeometry(r, 3).scale(1, flat, 1).translate(x, y, z), tone, ink)
  }
  /** Figura plana con grosor, dibujada en el plano XY y con el frente hacia +z. */
  slab(points: [number, number][], depth: number, x: number, y: number, z: number, tone: Tone, o: Opt = {}) {
    const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)))
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
    if (o.tilt) g.rotateX(o.tilt)
    if (o.turn) g.rotateY(o.turn)
    return this.add(g.translate(x, y, z), tone, o.ink)
  }
  /** Luz de actividad. */
  led(x: number, y: number, z: number, s = 0.06) {
    const from = this.col.length
    this.box(s, s, s, x, y, z, 'hot', { ink: false })
    const beat = (Math.sin(x * 91 + y * 37 + z * 53) + 1) / 2
    for (let i = from; i < this.col.length; i += 3) { this.col[i] = 2; this.col[i + 1] = beat }
    return this
  }
  line(a: THREE.Vector3, b: THREE.Vector3, ink = 0.04) {
    const p = a.clone().applyMatrix4(this.m), q = b.clone().applyMatrix4(this.m)
    this.seg.push(p.x, p.y, p.z, q.x, q.y, q.z)
    this.wid.push(ink)
    return this
  }

  build(mat: Inks, x = 0, y = 0, z = 0) {
    const g = new THREE.Group(), f = new THREE.BufferGeometry()
    f.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    f.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    f.computeBoundingSphere()
    const mesh = new THREE.Mesh(f, mat.fill)
    g.add(mesh)
    if (this.wid.length) {
      const l = new THREE.InstancedBufferGeometry(), buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.seg), 6)
      l.index = quad.index
      l.setAttribute('position', quad.attributes.position)
      l.setAttribute('a', new THREE.InterleavedBufferAttribute(buf, 3, 0))
      l.setAttribute('b', new THREE.InterleavedBufferAttribute(buf, 3, 3))
      l.setAttribute('w', new THREE.InstancedBufferAttribute(new Float32Array(this.wid), 1))
      l.boundingSphere = f.boundingSphere
      const lines = new THREE.Mesh(l, mat.line)
      lines.renderOrder = 1
      g.add(lines)
    }
    g.position.set(x, y, z)
    this.pos = this.col = this.seg = this.wid = []
    return g
  }
}

// ---------- Textos y pantallas ----------

const flat = (map: THREE.Texture, cut: { value: number }) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uCut: cut, uShow: { value: 1 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vUv; varying float vY; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .00008; }',
  fragmentShader: 'uniform sampler2D map; uniform float uCut; uniform float uShow; varying vec2 vUv; varying float vY; void main(){ if (vY > uCut) discard; vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb / max(c.a, .001), c.a * uShow); }',
})
export type Face = 'floor' | 'left' | 'right'
/** floor: se lee a lo largo de x. floorz: a lo largo de z. */
export function orient(o: THREE.Object3D, face: Face | 'floorz') {
  if (face === 'floor') o.rotation.set(-Math.PI / 2, 0, 0)
  else if (face === 'floorz') o.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
  else if (face === 'right') o.rotation.set(0, Math.PI / 2, 0)
}

/** Letrero pintado sobre una superficie. x, z marcan donde empieza. */
export function sign(text: string, size: number, color: string, mat: Inks, weight = 700) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, font = `${weight} 88px 'Archivo Variable', sans-serif`
  g.font = font
  ;(g as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = 'expanded'
  c.width = Math.ceil(g.measureText(text).width) + 12
  c.height = 112
  g.font = font
  ;(g as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = 'expanded'
  g.fillStyle = color
  g.textBaseline = 'middle'
  g.fillText(text, 6, 60)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  t.colorSpace = THREE.NoColorSpace
  const h = size * (112 / 88), w = (h * c.width) / c.height
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(w / 2, 0, 0), flat(t, mat.cut))
  m.renderOrder = 2
  return m
}

/** Pantalla que solo se repinta cuando cambia lo que muestra. */
export class Screen {
  mesh: THREE.Mesh
  private c = document.createElement('canvas')
  private t: THREE.CanvasTexture
  private last = ''
  constructor(w: number, h: number, mat: Inks, private paint: (g: CanvasRenderingContext2D, w: number, h: number, ...s: (string | number)[]) => void) {
    this.c.width = 512
    this.c.height = Math.round((512 * h) / w)
    this.t = new THREE.CanvasTexture(this.c)
    this.t.anisotropy = 8
    this.t.colorSpace = THREE.NoColorSpace
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(this.t, mat.cut))
    this.mesh.renderOrder = 2
  }
  set(...s: (string | number)[]) {
    const k = s.join('|')
    if (k === this.last) return
    this.last = k
    this.paint(this.c.getContext('2d')!, this.c.width, this.c.height, ...s)
    this.t.needsUpdate = true
  }
}

// ---------- Cables ----------

/** Recorrido en ángulos rectos con las esquinas redondeadas. */
export class Path {
  pts: THREE.Vector3[] = []
  at: number[] = [0]
  length = 0
  constructor(points: THREE.Vector3[], r = 0.35) {
    const p = points.filter((q, i) => !i || q.distanceTo(points[i - 1]) > 1e-3)
    this.pts.push(p[0].clone())
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1], k = Math.min(r, a.distanceTo(b) / 2, b.distanceTo(c) / 2)
      const s = b.clone().lerp(a, k / a.distanceTo(b)), e = b.clone().lerp(c, k / b.distanceTo(c))
      for (let j = 0; j <= 6; j++) { const u = j / 6; this.pts.push(s.clone().multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(e, u * u)) }
    }
    this.pts.push(p[p.length - 1].clone())
    for (let i = 1; i < this.pts.length; i++) this.at.push((this.length += this.pts[i].distanceTo(this.pts[i - 1])))
  }
  /** Punto a una distancia dada del comienzo. */
  point(d: number, out = V()) {
    d = Math.min(Math.max(d, 0), this.length)
    let lo = 0, hi = this.at.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.at[m] <= d) lo = m; else hi = m }
    return out.copy(this.pts[lo]).lerp(this.pts[hi], (d - this.at[lo]) / Math.max(1e-6, this.at[hi] - this.at[lo]))
  }
}

let cableId = 0
/**
 * Cable o túnel: una cinta de grosor constante con borde de tinta. Primero va el relleno y luego el borde;
 * la plantilla evita que un tramo pinte sobre otro del mismo cable, así los codos quedan limpios.
 */
export class Cable {
  mesh = new THREE.Group()
  u = {
    ...view, uW: { value: 0.2 }, uFrom: { value: 0 }, uTo: { value: 1e4 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() },
    uInk: { value: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) }, uDash: { value: 0 }, uTube: { value: 0 },
    /** tramos que no se dibujan: por dentro de los equipos */
    uGap: { value: [0, 1, 2].map(() => new THREE.Vector2(-9, -9)) },
  }
  constructor(path: Path, width: number, a: string, b = a, dash = 0, tube = false) {
    this.u.uW.value = width
    this.u.uA.value.setStyle(a, THREE.LinearSRGBColorSpace)
    this.u.uB.value.setStyle(b, THREE.LinearSRGBColorSpace)
    this.u.uDash.value = dash
    this.u.uTube.value = tube ? 1 : 0
    const g = this.geo(path), id = ++cableId
    for (const edge of [0, 1]) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...this.u, uEdge: { value: edge } }, transparent: true, depthWrite: false,
        stencilWrite: true, stencilRef: id, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
        vertexShader: `uniform vec2 uRes; uniform float uPx, uW, uTube, uEdge; attribute vec3 a; attribute vec3 b; attribute vec2 s; varying vec2 vP; varying float vL, vR, vS;
          void main(){
            vec4 p = projectionMatrix * modelViewMatrix * vec4(a, 1.), q = projectionMatrix * modelViewMatrix * vec4(b, 1.);
            vec2 d = (q.xy - p.xy) * uRes * .5; vL = length(d); d = vL > .001 ? d / vL : vec2(1., 0.);
            vR = max(uW * uPx * .5, .9) + uEdge * clamp(.045 * uPx, .9, 3.);
            float along = position.x > .5 ? vL + vR + 1. : -vR - 1., side = position.y * 2. * (vR + 1.);
            vP = vec2(along, side); vS = mix(s.x, s.y, along / max(vL, .001));
            vec4 m = position.x > .5 ? q : p;
            m.xy = p.xy + (d * along + vec2(-d.y, d.x) * side) / (uRes * .5);
            m.z -= uTube > .5 ? .005 : .0002;
            gl_Position = m;
          }`,
        fragmentShader: `uniform float uPx, uFrom, uTo, uDash, uTube, uTime, uEdge; uniform vec2 uGap[3]; uniform vec3 uA, uB, uInk; varying vec2 vP; varying float vL, vR, vS;
          void main(){
            float e = uEdge * clamp(.045 * uPx, .9, 3.) / uPx;
            for (int i = 0; i < 3; i++) if (vS > uGap[i].x + e && vS < uGap[i].y - e) discard;
            if (vS < uFrom - e || vS > uTo + e || length(vec2(vP.x - clamp(vP.x, 0., vL), vP.y)) > vR) discard;
            if (uEdge > .5) { gl_FragColor = vec4(uInk, 1.); return; }
            // En las curvas el túnel va liso: ahí las franjas se verían dentadas
            if (uTube > .5) { float st = vL / uPx > .5 ? step(.6, fract((vS + vP.y / uPx) * .9 - uTime * .5)) : .3; gl_FragColor = vec4(mix(uA, uB, st), mix(.34, .66, st)); return; }
            gl_FragColor = vec4(uDash > 0. ? mix(uA, uB, step(.5, fract(vS / uDash))) : uA, 1.);
          }`,
      }))
      m.renderOrder = (tube ? 100 : 10) + id * 2 + edge
      m.frustumCulled = false
      this.mesh.add(m)
    }
  }
  private geo(path: Path) {
    const g = new THREE.InstancedBufferGeometry(), n = path.pts.length - 1, a = new Float32Array(n * 3), b = new Float32Array(n * 3), s = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) { path.pts[i].toArray(a, i * 3); path.pts[i + 1].toArray(b, i * 3); s[i * 2] = path.at[i]; s[i * 2 + 1] = path.at[i + 1] }
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 3))
    g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 3))
    g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 2))
    return g
  }
  route(path: Path) {
    const g = this.geo(path), list = this.mesh.children as THREE.Mesh[]
    list[0].geometry.dispose()
    for (const m of list) m.geometry = g
  }
}
