import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { KM_PER_MS, routes, spots, type GeoCurve } from '../geo'
import { PER_ROW, layersOf, rowsOf, type Trip } from '../packets'
import { END, PLAY, brief, kmOf, legs, scenes, setOf, type CurveId, type Leg, type Mood, type RunLeg, type SetId } from '../story'
import { materials } from './kit'
import { Packet } from './packet'
import { PassagePass, passageOf, type Passage } from './passage'
import { curves } from './base'
import { GATE, type Reach } from './cloud'
import { FIREWALL, PORT, buildSets, globe, upAt } from './sets'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const step = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const lerp = THREE.MathUtils.lerp
/** Arranca y frena suave sin perder el control del dedo. */
const travel = (x: number) => x - (Math.sin(2 * Math.PI * x) / (2 * Math.PI)) * 0.55
const moodColor: Record<Mood, string> = { normal: '#ffb04a', blocked: '#ff3b30', ok: '#4dff9a', sealed: '#8b7bff' }
/** Media duración, en pantallas de scroll, del paso entre dos lugares. */
const CUT = 0.24, CUT_SHORT = 0.19
/** Segundos que dura el paso en la prueba libre. */
const CUT_TIME = 1.35

interface Cam { pos: THREE.Vector3; look: THREE.Vector3 }
interface Side { set: SetId; cam: Cam }
interface Crossing { kind: Passage; k: number; a: Side; b: Side }
type Shot = [number, (t: number) => Cam, number?]
export interface Slots { rows: HTMLElement[]; focus: number }
export interface Hud { km: number; ms: number }
export interface Label { el: HTMLElement; at: [number, number]; w?: number; h?: number; side?: number }
interface Tunnel { id: CurveId; mat: THREE.ShaderMaterial; mesh: THREE.Mesh; to: number }

export class World {
  /** paquete que se ve en este momento */
  trip: Trip | null = null
  t = 0
  private renderer: THREE.WebGLRenderer
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(42, 1, 0.05, 420)
  private over = new THREE.Scene()
  private overCam = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000)
  private veil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private front: THREE.WebGLRenderTarget
  private pass: PassagePass
  private crossing: Crossing | null = null
  private packet = new Packet(1.25)
  private parts = new Packet(1.15)
  // Un solo juego de luces, que se muda con cada escenario
  private hemi = new THREE.HemisphereLight()
  private spots = [new THREE.SpotLight(), new THREE.SpotLight()]
  private packetLight = new THREE.PointLight('#fff', 0, 9, 1.6)
  private gateLight = new THREE.PointLight('#f33', 0, 13, 1.4)
  private fillLight = new THREE.PointLight('#fff', 0, 8, 1.3)
  private screenLight = new THREE.PointLight('#fff', 0, 8, 1.5)
  private sets: ReturnType<typeof buildSets>
  private active: SetId | null = null
  private dressed = ''
  // Las sombras del lugar que se deja y del que llega se guardan aparte
  private shade: { key: string; maps: THREE.SpotLight['shadow'][] }[] = []
    private packetIn: SetId | null = null
  private cloudGate!: THREE.ShaderMaterial
  private firewall!: THREE.ShaderMaterial
  private firewallMesh!: THREE.Mesh
  private tunnels: Tunnel[] = []
  private portrait = 0
  private w = 1
  private h = 1
  private ratio = 1
  private raf = 0
  private last = 0
  private clock = 0
  private slow = 0
  private sy = 0
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches
  private opened = 0
  private slots: (() => Slots) | null = null
  private from = { x: 0, y: 0, s: 40 }
  private slotY: number[] = []
  private run: { legs: RunLeg[]; i: number; x: number; ok: boolean; wait: number; set: SetId; km: number; end: () => void; tell: (leg: RunLeg) => void; told: number } | null = null
  private idle: RunLeg | null = null
  private cut: { x: number; from: Side } | null = null
  private lastCam: Cam = { pos: V(0, 4, 8), look: V(0, 3, 0) }
  private runCam: Cam | null = null
  private here: { curve: CurveId; u: number } | null = null
  private gateOn = 0
  private shots: Shot[][]
  private ro: ResizeObserver

  constructor(
    private canvas: HTMLCanvasElement,
    private hooks: { pin: HTMLElement; labels: Label[]; tick: (t: number, hud: Hud | null) => void },
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.scene.background = new THREE.Color('#07090d')
    this.scene.fog = new THREE.FogExp2('#07090d', 0.02)
    const pm = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.16
    pm.dispose()

    const small = Math.min(innerWidth, innerHeight) < 600
    this.sets = buildSets(materials(), small)
    for (const p of Object.values(this.sets.places)) this.scene.add(p.group)
    for (const s of this.spots) {
      s.penumbra = 0.7
      s.decay = 1.3
      s.distance = 60
      s.castShadow = true
      this.scene.add(s, s.target)
    }
    this.shade = [0, 1].map(() => ({
      key: '',
      maps: this.spots.map(() => {
        const m = new THREE.SpotLight().shadow
        m.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048)
        m.bias = -0.0006
        m.normalBias = 0.03
        m.radius = 4
        m.camera.near = 1
        return m
      }),
    }))
    this.scene.add(this.hemi, this.packet.group, this.packetLight, this.gateLight, this.fillLight, this.screenLight)
    this.buildGates()
    this.buildTunnels()

    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#05070a', transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }))
    this.veil.renderOrder = -1
    // Transparentes para que se dibujen después del velo
    this.parts.slabs.forEach((m) => (m.material.transparent = true))
    this.over.add(this.veil, this.parts.group)

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 2 : 4 })
    this.composer = new EffectComposer(this.renderer, target)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.front = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 })
    this.pass = new PassagePass(this.front.texture)
    this.composer.addPass(this.pass)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.36, 0.5, 1.15)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.ratio = Math.min(devicePixelRatio, 2, Math.sqrt((small ? 1.1e6 : 2.6e6) / (innerWidth * innerHeight)))

    this.shots = this.makeShots()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()
    this.warm()
    this.sy = this.scroll()
    this.raf = requestAnimationFrame(this.frame)
  }

  /** Sube todos los lugares a la tarjeta gráfica durante la carga, para que ninguno se trabe la primera vez que se ve. */
  private warm() {
    const target = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType }), undo: (() => void)[] = []
    const places = new Set<THREE.Object3D>(Object.values(this.sets.places).map((p) => p.group))
    this.scene.traverse((o) => {
      const { visible, frustumCulled } = o
      if (places.has(o) || o instanceof THREE.Light) return
      undo.push(() => { o.visible = visible; o.frustumCulled = frustumCulled })
      o.visible = true
      o.frustumCulled = false
    })
    for (const live of Object.values(this.sets.live)) live(this.reach(0))
    this.screens(0)
    this.renderer.setRenderTarget(target)
    for (const id of Object.keys(this.sets.places) as SetId[]) { this.enter(id); this.renderer.render(this.scene, this.camera) }
    this.renderer.setRenderTarget(null)
    undo.forEach((f) => f())
    target.dispose()
    // Las sombras se vuelven a calcular con cada cosa en su estado real
    this.dressed = ''
    this.shade.forEach((x) => (x.key = ''))
  }

  private get mgmt() { return this.run ? this.run.legs[0].trip.who === 'gestion' : this.t > 38.25 }

  /** Muestra un escenario y le lleva las luces. */
  private enter(id: SetId) {
    const right = id === 'oficina' && this.mgmt, key = right ? id + '2' : id
    if (this.dressed !== key) {
      this.dressed = key
      for (const [k, p] of Object.entries(this.sets.places)) p.group.visible = k === id
      const p = this.sets.places[id]
      ;(this.scene.background as THREE.Color).set(p.back)
      const fog = this.scene.fog as THREE.FogExp2
      fog.color.set(p.back)
      fog.density = p.fog
      this.hemi.color.set(p.hemi[0]); this.hemi.groundColor.set(p.hemi[1]); this.hemi.intensity = p.hemi[2]
      let slot = this.shade.find((s) => s.key === key)
      if (!slot) {
        slot = this.shade[0]
        slot.key = key
        this.renderer.shadowMap.needsUpdate = true
      }
      // La más reciente queda de última
      this.shade = [this.shade.find((s) => s !== slot)!, slot]
      p.spots.forEach(([color, power, at, to, angle], i) => {
        const s = this.spots[i], x = right && i === 0 ? -10 : 0 // la lámpara acompaña el puesto que se está viendo
        s.shadow = slot.maps[i]
        s.color.set(color); s.intensity = power; s.angle = angle
        s.position.copy(at); s.target.position.copy(to)
        s.position.x += x; s.target.position.x += x
        s.updateMatrixWorld(); s.target.updateMatrixWorld()
      })
      for (const [l, d] of [[this.screenLight, p.screen], [this.fillLight, p.fill]] as const) {
        l.color.set(d[0]); if (l === this.screenLight || id !== 'oficina') l.intensity = d[1]; l.position.copy(d[2]); l.distance = d[3]
      }
    }
    this.accent(id)
    const has = this.packetIn === id
    this.packet.group.visible = has && this.packetSize > 0.01 && this.opened < 0.02
    this.packetLight.intensity = has ? 5 * this.packetSize : 0
  }
  private packetSize = 0
  private greet = 0

  // ---------- Paso de un lugar a otro ----------

  /** Mueve la cámara de cada lado para que el recorrido no se corte. */
  private bridge(c: Crossing) {
    const { kind, k, a, b } = c, mix = (p: Cam, pos: THREE.Vector3, look: THREE.Vector3, e: number) => { p.pos.lerp(pos, e); p.look.lerp(look, e) }
    const zoom = (p: Cam, s: number) => { p.pos.sub(p.look).multiplyScalar(s).add(p.look) }
    const go = step(0, 1, k), late = k * k * (2 - k), left = (1 - k) ** 2
    if (kind === 'ventana') {
      a.cam.pos.lerp(V(-0.35, 5.9, -3), step(0, 0.9, k))
      a.cam.look.lerp(V(-0.35, 5.8, -9), step(0, 0.42, k)) // primero mira hacia la ventana
      zoom(b.cam, 1 + left * 0.8)
    } else if (kind === 'puerto') {
      const e = step(0, 0.92, k)
      mix(a.cam, PORT.clone().add(V(0, 0.01, 0.1)), PORT, 1 - (1 - e) ** 2)
      zoom(b.cam, lerp(0.35, 1, go))
    } else if (kind === 'pantalla') {
      const dir = a.cam.look.clone().sub(a.cam.pos).normalize()
      a.cam.pos.addScaledVector(dir, k * 1.2)
      const q = this.corners(b.set), mid = q[0].clone().add(q[3]).multiplyScalar(0.5), across = q[1].clone().sub(q[0]), tall = q[0].clone().sub(q[2])
      const half = Math.tan((this.camera.fov * Math.PI) / 360), d = Math.min(tall.length() / 2 / half, across.length() / 2 / half / this.camera.aspect) * 0.97
      const n = across.clone().cross(tall).normalize()
      mix(b.cam, mid.clone().addScaledVector(n, d), mid, 1 - step(0.06, 1, k))
    } else if (kind === 'hundir') {
      const p = a.cam.look.clone(), up = upAt(p)
      mix(a.cam, a.cam.pos.clone().lerp(p, 0.72).addScaledVector(up, -0.6), p.clone().add(p.clone().sub(a.cam.pos).multiplyScalar(0.6)), late)
      b.cam.pos.y += left * 9; b.cam.look.y += left * 6
    } else if (kind === 'emerger') {
      a.cam.pos.y += late * 9; a.cam.look.y += late * 12
      if (b.set === 'geo') { zoom(b.cam, lerp(0.4, 1, go)) } else { b.cam.pos.y = lerp(1.6, b.cam.pos.y, go); b.cam.look.y += left * 3 }
    } else if (kind === 'bajar') {
      if (a.set === 'geo') zoom(a.cam, lerp(1, 0.16, go)); else { a.cam.pos.y += late * 12 }
      b.cam.pos.y += left * 17; b.cam.pos.x -= b.set === 'aws' || b.set === 'nube' ? left * 6 : 0
    } else if (kind === 'subir') {
      if (a.set === 'geo') zoom(a.cam, lerp(1, 1.5, go)); else { a.cam.pos.y += late * 16; a.cam.pos.z += late * 3 }
      zoom(b.cam, lerp(0.3, 1, go))
    }
  }

  /** Esquinas de la pantalla del portátil: arriba izq., arriba der., abajo izq., abajo der. */
  private corners(id: SetId) {
    const m = this.sets.portals.pantalla[id === 'casa' ? 'casa' : 'cliente'], p = m.geometry.attributes.position
    m.updateWorldMatrix(true, false)
    return [0, 1, 2, 3].map((i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld))
  }

  private aim(cam: Cam, id: SetId) {
    if (id === 'borde' || id === 'aws' || id === 'nube') {
      const p = cam.look, x = Math.max(p.x, id === 'borde' ? 0 : 31)
      this.screenLight.position.set(x + 1.5, 5.6, p.z + 1)
      this.fillLight.position.copy(cam.pos).add(V(1.5, 1.2, 0))
    }
    const sway = this.still ? 0 : id === 'geo' ? 0.12 : 0.035, near = this.crossing ? Math.abs(this.crossing.k * 2 - 1) : 1
    this.camera.position.copy(cam.pos)
    this.camera.position.x += Math.sin(this.clock * 0.5) * sway * near
    this.camera.position.y += Math.sin(this.clock * 0.37) * sway * near
    this.camera.lookAt(cam.look)
    this.camera.updateMatrixWorld()
  }

  /** Dibuja el lugar de adelante y deja listo el de atrás para el resto de la cadena. */
  private cross() {
    const c = this.crossing
    this.pass.enabled = !!c
    if (!c) return
    const { kind, k } = c, out = kind === 'pantalla', front = out ? c.b : c.a, back = out ? c.a : c.b
    this.pass.set(kind, k, this.clock, this.camera.aspect)
    const home = front.set === 'casa' ? 'casa' : 'cliente'
    const hole = kind === 'ventana' ? this.sets.portals.ventana[home] : out ? this.sets.portals.pantalla[home] : kind === 'puerto' ? this.sets.portals.puerto : null
    this.enter(front.set)
    this.aim(front.cam, front.set)
    if (hole) {
      hole.visible = true
      hole.material.uniforms.uOpen.value = kind === 'ventana' ? step(0.12, 0.62, k) : out ? 1 - step(0.58, 0.86, k) : step(0.05, 0.4, k)
      if (out) this.pass.stick(this.corners(front.set), this.camera, this.camera.aspect, step(0, 0.4, k))
    }
    this.renderer.setRenderTarget(this.front)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    this.renderer.setRenderTarget(null)
    if (hole) hole.visible = false
    this.enter(back.set)
    this.aim(back.cam, back.set)
  }

  private buildGates() {
    const make = (w: number, h: number, ring: number, bars: number) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#ff2f24') }, uOpen: { value: 0 }, uHit: { value: 0 }, uShow: { value: 1 }, uDim: { value: new THREE.Vector4(w, h, ring, bars) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying vec2 vUv; uniform float uTime, uOpen, uHit, uShow; uniform vec3 uColor; uniform vec4 uDim;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
        void main(){
          vec2 p = vec2((vUv.x - .5) * uDim.x, vUv.y * uDim.y);
          float bars = smoothstep(.5, .06, abs(fract(p.x * uDim.w) - .5) * 1.6);
          float run = h(vec2(floor(p.x * uDim.w), floor(p.y * uDim.w * 1.8 - uTime * 5.)));
          float beam = bars * (.35 + .9 * run * run);
          float d = length(p - vec2(0., uDim.z)) / uDim.x * 4.;
          float ring = exp(-pow((d - uHit * 3.4) * 3.2, 2.)) * (1. - uHit) * step(.001, uHit) * 5.;
          float half_ = uDim.x * .5;
          float gap = smoothstep(uOpen * half_ * 1.25 - .17 * half_, uOpen * half_ * 1.25 + .02, abs(p.x) + .001);
          float a = beam * gap + ring * (1. - uOpen);
          vec2 q = min(vUv, 1. - vUv);
          a += smoothstep(.02, .0, min(q.x * uDim.x, q.y * uDim.y)) * .6 * step(uDim.y, 3.);
          gl_FragColor = vec4(uColor * a * 1.35 * uShow, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.cloudGate = make(4.1, 4.75, 1.9, 5)
    const g = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.75), this.cloudGate)
    g.position.set(GATE.x, 2.37, GATE.z)
    g.rotation.y = -Math.PI / 2
    this.sets.places.nube.group.add(g)
    // El firewall revisa todo lo que pasa entre el switch y el router
    this.firewall = make(1.7, 1.15, 0.57, 14)
    this.firewallMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), this.firewall)
    this.firewallMesh.position.copy(FIREWALL)
    this.firewallMesh.rotation.x = -Math.PI / 2 + 0.12
    this.sets.places.oficina.group.add(this.firewallMesh)
  }

  private buildTunnels() {
    const c = document.createElement('canvas')
    c.width = 1024; c.height = 64
    const g = c.getContext('2d')!
    g.font = "600 52px 'Archivo Variable', sans-serif"
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#fff'
    ;[...'0123456789ABCDEF'].forEach((ch, i) => g.fillText(ch, i * 64 + 32, 34))
    const glyphs = new THREE.CanvasTexture(c)
    glyphs.generateMipmaps = false
    glyphs.minFilter = THREE.LinearFilter
    const make = (id: CurveId, r: number, lift = 0, side = 0, power = 1) => {
      const src = curves[id], len = src.getLength()
      const pts = Array.from({ length: 70 }, (_, i) => {
        const u = i / 69, p = src.getPointAt(u), d = src.getTangentAt(u), up = setOf[id] === 'geo' ? upAt(p) : V(0, 1, 0)
        return p.addScaledVector(up, lift).addScaledVector(d.cross(up).normalize(), side)
      })
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uMap: { value: glyphs }, uTo: { value: 0 }, uLen: { value: len }, uAt: { value: -1 }, uGrid: { value: 2.8 / r }, uPower: { value: power } },
        vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
        fragmentShader: `
          varying vec2 vUv; varying float vD; uniform sampler2D uMap; uniform float uTime, uTo, uLen, uAt, uGrid, uPower;
          float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
          void main(){
            if (vUv.x > uTo || uTo < .003) discard;
            vec2 p = vec2(vUv.x * uLen * uGrid, vUv.y * 22.);
            vec2 cell = floor(p), f = fract(p);
            float s = h(cell);
            float glyph = floor(h(cell + floor(uTime * (1. + s * 5.))) * 16.);
            float ink = texture2D(uMap, vec2((glyph + clamp(gl_FrontFacing ? 1. - f.y : f.y, .02, .98)) / 16., f.x)).a;
            float near = uAt < 0. ? 0. : exp(-abs(vUv.x - uAt) * uLen * uGrid * .14);
            float hoop = smoothstep(.93, 1., fract(vUv.x * uLen * uGrid * .125));
            float tip = exp(-(uTo - vUv.x) * uLen * uGrid * .35) * step(uTo, .998);
            vec3 col = mix(vec3(.36, .3, 1.), vec3(.82, .8, 1.), near * .7);
            float a = ink * (.1 + s * s * .5 + near * .75) + hoop * .22 + tip * 1.4 + .03;
            gl_FragColor = vec4(col * a * uPower * exp(-vD / uLen * 1.6), 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      })
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.ceil(len * 3), r, 20), mat)
      this.sets.places[setOf[id]].group.add(mesh)
      this.tunnels.push({ id, mat, mesh, to: 0 })
    }
    // AWS entrega dos túneles por conexión: el segundo espera por si el primero falla
    for (const id of ['gOfi', 'gMar', 'gNorte'] as const) { make(id, 0.62, 0.85, 0, 1.7); make(id, 0.22, 0.5, 1.25, 1.1) }
    make('gAna', 0.55, 0.85, 0, 1.7)
    make('mar', 1.15, 0.62)
    make('vpnIn', 0.62, 0.27)
    make('vpn2', 0.24, 0.1)
    make('ana', 0.36, 0.2)
  }

  // ---------- Cámara ----------

  private progress(leg: { curve: CurveId; range?: [number, number] }, x: number) {
    const [a, z] = leg.range ?? [0, 1]
    return lerp(a, z, travel(clamp(x)))
  }

  private chase(id: CurveId, u: number, back: number, up: number, side: number, dir = 1): Cam {
    const c = curves[id], len = c.getLength(), geo = setOf[id] === 'geo'
    const at = (d: number) => {
      const k = u + (d * dir) / len, p = c.getPointAt(clamp(k))
      if (k < 0) p.addScaledVector(c.getTangentAt(0), k * len * 0.7)
      if (k > 1) p.addScaledVector(c.getTangentAt(1), (k - 1) * len * 0.7)
      return p
    }
    const behind = at(-back * 0.6).add(at(-back)).add(at(-back * 1.4)).divideScalar(3)
    const look = at(0).multiplyScalar(2).add(at(back * 0.55)).divideScalar(3)
    const flat = look.clone().sub(behind), s = V(-flat.z, 0, flat.x).normalize()
    if (geo) {
      behind.addScaledVector(s, side).addScaledVector(upAt(look), up)
      look.addScaledVector(upAt(look), 0.6)
    } else {
      behind.addScaledVector(s, side)
      behind.y = Math.max(0.45, behind.y + up)
      look.y += this.sets.places[setOf[id]].float * 0.6
    }
    return { pos: behind, look }
  }

  private makeShots(): Shot[][] {
    const at = (t: number, wide: number[], tall?: number[], arc = 0): Shot => [t, () => {
      const v = wide.map((n, i) => lerp(n, (tall ?? wide)[i], this.portrait))
      return { pos: V(v[0], v[1], v[2]), look: V(v[3], v[4], v[5]) }
    }, arc]
    const ride = (t: number, back: number, up: number, side: number, id?: CurveId): Shot => {
      const leg = legs.find((l) => t >= l.from && t <= l.to && (!id || l.curve === id))!
      return [t, (now) => this.chase(leg.curve, this.progress(leg, (now - leg.from) / (leg.to - leg.from)), back, up, side)]
    }
    const over = (t: number, lat: number, lon: number, dx: number, dy: number, dz: number, tall = lat, wide = lon): Shot => [t, () => {
      const look = globe(lerp(lat, tall, this.portrait), lerp(wide, lon, this.portrait)), k = lerp(1, 1.25, this.portrait)
      return { pos: look.clone().add(V(dx * k, dy * k, dz * k)), look }
    }]
    return [
      [
        at(0, [-4.3, 5.6, 8.4, 2.3, 1.9, -0.6], [-2.1, 5.5, 9.4, 0.4, 2, -0.6]),
        at(0.5, [-3.3, 5.3, 7.2, 1.6, 2.6, -0.6], [-1.4, 5.3, 8.2, 0.3, 2.5, -0.6]),
        at(1.05, [0.1, 4, 2.5, 0, 3.25, -0.7], [0, 4.15, 3.6, 0, 3.1, -0.7]),
        at(1.85, [0, 3.95, 2.05, 0, 3.33, -0.7], [0, 4.1, 3.2, 0, 3.15, -0.7]),
        at(2.2, [4.2, 4.7, 2.4, 1.9, 3.1, -1.2], [3.9, 4.9, 3.5, 1.9, 3.1, -1.2]),
        at(2.75, [5.2, 5.3, 1.9, 3.6, 4.7, -2.2], [4.7, 5.4, 2.8, 3.5, 4.6, -2.2]),
      ],
      [ride(2.95, 8, 6.5, 2.6), ride(3.6, 8, 6.4, 2.4), over(4.1, 4.71, -74.07, 0.6, 4, 5)],
      [
        at(3.9, [-5.5, 5, 9.5, 5, 1.85, -1.6], [-6.5, 5.4, 9, 5.4, 2.05, -1.4]),
        at(4.3, [-1.6, 3.3, 6.2, 5.4, 1.5, -2], [-2.2, 3.9, 7, 6, 1.45, -1]),
        at(4.8, [1.6, 3, 4.9, 6.8, 1.55, -2], [1.2, 3.5, 6.6, 6.9, 1.45, -1.2]),
        at(5.4, [0.6, 2.9, 5.4, 6.4, 1.5, -1.9], [0.2, 3.5, 7, 6.6, 1.35, -1.1]),
      ],
      [over(5.65, 4.3, -75.2, 0.5, 9.5, 9), over(6.5, 4.2, -75.3, 1.2, 8.5, 9), over(7.5, 4.6, -74.2, 1.2, 5, 6)],
      [
        at(7.5, [2.4, 4.6, 10.5, 14, 1.65, 0.5], [1.6, 5, 10.5, 14, 1.85, 0.8]),
        at(8, [6.6, 3.3, 7.2, 14.6, 1.05, 0.6], [6.4, 3.8, 7.8, 14.8, 1.15, 0.8]),
        at(8.5, [10.8, 2.9, 6.4, 16.4, 1.4, 0.1], [10.4, 3.4, 7.2, 16.2, 1.15, 0.6]),
        at(8.95, [15.6, 2.9, 6, 21.4, 1.4, 0.3], [15, 3.3, 6.6, 21.6, 1.15, 0.7]),
        at(9.45, [19.8, 2.8, 4.9, 26, 1.6, 0.7], [18.8, 3.2, 5.4, 26, 1.25, 1.2]),
        at(9.75, [22.6, 3.4, 7, 28.6, 1.5, 2.2], [21.6, 3.9, 8, 28.6, 1.5, 2.2]),
        at(10.3, [26, 4.4, 8.4, 34.6, 0.8, 4], [25, 5, 9.4, 34, 0.8, 4]),
      ],
      [over(10.1, 4.8, -74.1, 1, 6, 7), ride(10.5, 9, 7, 2.6), ride(11.1, 9, 7, 2.6), ride(11.44, 6, 3.6, 1.5)],
      [ride(11.64, 4.6, 2, 1.5), ride(12.2, 4.2, 1.1, -1.5), ride(12.7, 4.4, 1.7, 1.6), ride(13.08, 5.5, 3, 1)],
      [ride(13.27, 9, 7, 3), ride(14.1, 9, 7.5, 3), over(14.45, 39.04, -77.49, 1.4, 5, 5)],
      [
        at(14.45, [2, 6.8, 4.5, 28, 3.9, 1], [-18, 9, 3, 28, 4, 1]),
        at(14.85, [9, 5, -2.6, 28, 3.3, -5], [-6, 6.6, -1, 28, 3.6, -5]),
        at(15.2, [18.2, 3.5, -7.2, 29, 1.6, -8], [15.6, 3.7, -7.4, 29, 1.5, -8]),
        at(15.52, [23.4, 3, -7.9, 30, 2.1, -8], [21.8, 3.1, -7.9, 30, 2.2, -8]),
        at(15.75, [30.2, 6, -7, 38.6, 0.8, -9.8], [29, 6.8, -7.4, 38, 0.9, -10.4]),
        at(16.25, [32, 4, -8.7, 38, 1.45, -13.5], [30.2, 4.9, -8.2, 37.4, 1.1, -13.2]),
        at(16.75, [40.6, 3.6, -8.3, 47.4, 1.45, -13.7], [38.4, 4.5, -7.7, 47.4, 1.1, -13.6]),
        at(17.3, [43.6, 3.5, -8.4, 50, 1.45, -13.9], [41, 4.3, -7.7, 49.4, 1.1, -13.7]),
        at(17.75, [54.4, 3.6, -8.2, 61.2, 1.45, -13.7], [52.4, 4.5, -7.5, 61, 1.1, -13.6]),
        at(18.35, [57, 3.4, -8.4, 63.2, 1.45, -13.6], [54.6, 4.3, -7.7, 62.8, 1.1, -13.5]),
        at(18.9, [55.2, 4.6, -7.8, 62, 1.15, -12.5], [54, 5, -7.8, 61.8, 0.8, -11.8]),
        at(19.2, [42.4, 4.2, -7.6, 49, 0.8, -12.4], [41, 4.6, -7.4, 48.6, 0.8, -12.3]),
        at(19.7, [57.6, 5.1, -8, 73.6, 3.4, -8], [62.5, 4.4, -11.8, 73.6, 3.5, -13.9]),
        at(19.95, [58.6, 5, -8, 73.6, 3.4, -8], [62.5, 4.4, -6.5, 73.6, 3.5, -3]),
        at(20.4, [70.5, 11.5, -6, 53, 0, -9], [72, 14, -7, 55, 0, -9]),
      ],
      [
        at(20.5, [0, 4, 2.7, 0, 3.3, -0.7], [0, 4.2, 3.7, 0, 3.1, -0.7]),
        at(21.2, [0, 3.95, 2.2, 0, 3.33, -0.7], [0, 4.1, 3.2, 0, 3.15, -0.7]),
      ],
      [over(21.12, 3.6, -76.3, 0.6, 8, 9), over(22.02, 4.7, -74.1, 0.4, 9, 9)],
      [
        at(21.8, [-6.8, 6.6, 12.4, 3.4, 2.7, 0], [-5, 7.2, 18, 5, 2.6, 0]),
        at(22.1, [-5, 5.9, 10, 3, 2.9, 0], [-3, 6.4, 14, 3.6, 2.8, 0]),
        at(22.55, [0.1, 4.45, 2.6, 0, 4.05, -0.5], [0, 4.5, 5.2, 0, 3.75, -0.5]),
        at(23.1, [0.05, 4.35, 2.15, 0, 4.12, -0.5], [0, 4.35, 4.8, 0, 3.8, -0.5]),
        at(23.4, [5.2, 4.9, -1, 2.1, 3.2, -1], [5.4, 4.9, -1.3, 2.2, 3, -1]),
        ride(23.7, 2.7, 0.9, 0.5), ride(24.1, 2.6, 0.7, 0.6),
        at(24.37, [7.3, 5.5, 5.4, 9.4, 4.35, 1.8], [8.4, 5.6, 6.2, 9.4, 4.3, 1.8]),
        at(25.4, [7.6, 5.6, 5, 9.3, 4.4, 1.8], [8.6, 5.6, 5.8, 9.3, 4.35, 1.8], 5),
        at(25.75, [0.1, 4.45, 2.6, 0, 4.1, -0.5], [0, 4.5, 5, 0, 3.8, -0.5]),
        at(26.55, [0.05, 4.35, 2.1, 0, 4.12, -0.5], [0, 4.35, 4.6, 0, 3.85, -0.5], 5),
        at(26.77, [7.3, 5.5, 5.4, 9.4, 4.35, 1.8], [8.4, 5.6, 6.2, 9.4, 4.3, 1.8]),
        at(27.35, [7.7, 4.6, 6.6, 9.7, 3.7, 1.2], [8.7, 4.6, 7.6, 9.5, 3.7, 1.2]),
        at(27.95, [7.9, 3.9, 5.9, 9.5, 3.25, 1.2], [8.9, 3.9, 6.7, 9.3, 3.3, 1.2]),
        at(28.55, [8.2, 3.9, 5.7, 9.7, 3.35, 1.2], [9, 4, 6.5, 9.5, 3.4, 1.2]),
        at(28.9, [13, 4.9, 6.4, 11.8, 3.7, 1.1], [12.4, 4.9, 7.2, 11.8, 3.6, 1.1]),
        at(29.6, [16.2, 5.2, 2.7, 14.8, 4, -2.4], [15.6, 5.2, 3.6, 14.8, 3.9, -2.4]),
      ],
      [
        over(29.65, 17, -75, 6, 44, 38), over(30.3, 13, -76.5, 3, 50, 40, 11),
        ride(30.7, 9, 7, 3), ride(31.35, 8.5, 6, 2.6), ride(31.69, 6, 3.6, 1.5),
      ],
      [ride(31.92, 3.2, 1, 0.42), ride(32.65, 3.2, 0.95, -0.42), ride(33.19, 3.2, 1, 0.3)],
      [over(33.05, 29, -79.6, 0.5, 8, 9), over(33.8, 38.8, -77.5, 0.5, 8, 8)],
      [
        at(33.45, [6, 6.4, 0, 28, 3.7, 2.6], [-8, 7.8, 2, 28, 4.5, 2.6]),
        at(33.9, [12, 4.6, 7.4, 28, 3.3, 9.4], [8, 5, 8, 28, 3.4, 9.6]),
        at(34.3, [19.6, 3.6, 9.4, 30, 1.6, 9.4], [18, 3.7, 9.8, 30, 1.7, 9.8]),
        at(34.72, [26.6, 3.7, 10.6, 33.6, 1.1, 7.4], [24.6, 4.4, 11.4, 33.4, 0.7, 7.1]),
        at(35.2, [33.2, 4.4, 12, 40.8, 1.1, 8.2], [31.5, 5.3, 13, 40.6, 1, 7.8]),
        at(35.72, [34.6, 4.2, 11.6, 41.6, 1.5, 8], [33.2, 4.8, 12.2, 41.4, 1.5, 8]),
        at(35.98, [40.4, 7.4, 14.4, 43.2, -0.6, 7.6], [40.2, 8.2, 14.8, 42.9, -0.4, 7.6]),
        at(36.25, [41.2, 5.6, 12.6, 46.9, -0.5, 6], [40.6, 6.6, 13.6, 45.6, -0.2, 6.6]),
        at(36.6, [45.6, 4.2, 9.8, 52.2, 0.2, 4], [44.6, 5, 10.8, 52.2, 0.7, 4]),
        at(37.2, [49.6, 3.6, 8.6, 55.6, 1.2, 4], [47.2, 4.5, 10, 55, 1.2, 3.5]),
      ],
      [
        at(37.35, [3.4, 5.7, 6.2, 0, 3.2, -0.6], [1.8, 5.6, 7.6, 0, 3.1, -0.6]),
        at(37.85, [0.2, 4.05, 2.6, 0, 3.3, -0.7], [0, 4.2, 3.7, 0, 3.1, -0.7]),
        at(38.1, [0.4, 4.1, 2.6, 0.2, 3.3, -0.7], [0.3, 4.3, 3.7, 0.2, 3.1, -0.7]),
        at(38.35, [4.2, 4.7, 2.4, 1.9, 3.1, -1.2], [3.9, 4.9, 3.5, 1.9, 3.1, -1.2]),
        at(38.75, [5.2, 5.3, 1.9, 3.6, 4.7, -2.2], [4.7, 5.4, 2.8, 3.5, 4.6, -2.2]),
      ],
      [over(38.8, 6.2, -75.4, 2, 9, 9), over(39.4, 6.6, -75.2, 1.5, 11, 12), over(40.1, 9.5, -75.4, 2, 17, 20)],
      [
        at(40.1, [-14.2, 5.7, 7.6, -9, 3.5, -0.4], [-11.6, 5.8, 9.4, -9.6, 3.4, -0.4]),
        at(40.6, [-9.9, 4.45, 2.6, -10, 4.05, -0.5], [-10, 4.5, 5.1, -10, 3.75, -0.5]),
        at(41.05, [-9.95, 4.35, 2.2, -10, 4.12, -0.5], [-10, 4.35, 4.8, -10, 3.8, -0.5]),
        at(41.27, [-3.8, 4.6, 2.4, -7.2, 1.8, -1.6], [-4.4, 5, 3, -7.4, 1.8, -1.6]),
        ride(41.65, 2.9, 1.1, 0.7, 'mgmt'), ride(41.93, 2.7, 0.8, 0.6, 'mgmt'),
        at(42.07, [7.3, 5.2, 6.4, 9.7, 4.1, 1.5], [8.6, 5.3, 7.4, 9.6, 4, 1.5]),
        at(42.65, [8.7, 4.2, 6.2, 10.6, 3.4, 1.2], [9.7, 4.2, 7, 10.5, 3.4, 1.2]),
        at(43.2, [9.9, 3.6, 5.2, 11.1, 2.6, 1.2], [10.4, 3.7, 5.8, 11, 2.7, 1.2]),
      ],
      [over(43.2, 8, -74.5, 3, 20, 22), over(PLAY, 9.5, -76.5, 2, 58, 44, 3, -85)],
    ]
  }

  private camAt(t: number, scene: number): Cam {
    const s = this.shots[scene]
    let i = 0
    while (i < s.length - 2 && t >= s[i + 1][0]) i++
    const k = step(s[i][0], s[i + 1][0], t), a = s[i][1](t)
    if (k <= 0) return a
    const b = s[i + 1][1](t)
    const pos = a.pos.lerp(b.pos, k)
    pos.z += Math.sin(k * Math.PI) * (s[i][2] ?? 0) // se aleja para no rozar los equipos
    return { pos, look: a.look.lerp(b.look, k) }
  }

  /** Encuadre de la prueba libre. */
  private runShot(leg: RunLeg, u: number): Cam {
    const p = this.portrait, f = (a: number[], b = a) => { const v = a.map((n, i) => lerp(n, b[i], p)); return { pos: V(v[0], v[1], v[2]), look: V(v[3], v[4], v[5]) } }
    const dir = leg.range && leg.range[1] < leg.range[0] ? -1 : 1
    switch (leg.curve) {
      case 'cli': case 'ana': return f([4.4, 4.9, 2.6, 2.3, 3.5, -1.5], [4, 5, 3.7, 2.2, 3.4, -1.5])
      case 'patch': return f([7.3, 5.5, 5.4, 9.4, 4.35, 1.8], [8.4, 5.6, 6.2, 9.4, 4.3, 1.8])
      case 'ges': case 'idn': return f([8.7, 4.2, 6.2, 10.6, 3.4, 1.2], [9.7, 4.2, 7, 10.5, 3.4, 1.2])
      case 'wan': return f([15.6, 5.4, 5.8, 12.8, 3.7, 0], [14.4, 5.4, 7, 12.9, 3.6, 0])
      case 'edge': case 'waf': case 'orig': return this.chase(leg.curve, u, 5.4, 2.1, 3)
      case 'igw': case 'vpnIn': return this.chase(leg.curve, u, 5.6, 2.1, 0.6)
      case 'alb': case 'app': case 'db': return this.chase(leg.curve, u, 6, 2.7, 3)
      case 'tgw': case 'dev': return this.chase(leg.curve, u, 6, 2.8, 2.8)
      case 'stg': return this.chase(leg.curve, u, 6, 2.8, -2.8)
      case 'mar': return this.chase('mar', u, leg.mood === 'sealed' ? 3.2 : 4.6, leg.mood === 'sealed' ? 1 : 1.9, leg.mood === 'sealed' ? 0.42 : 1.5)
      case 'desk': case 'mgmt': return this.chase(leg.curve, u, 3, 1.1, 0.6)
      default: return this.chase(leg.curve, u, 9, 7, 3, dir === -1 ? 1 : 1)
    }
  }

  // ---------- Paquete ----------

  private place(leg: RunLeg, x: number) {
    const u = this.progress(leg, x), c = curves[leg.curve], len = c.getLength(), set = this.sets.places[setOf[leg.curve]]
    const back = !!leg.range && leg.range[1] < leg.range[0], fade = set.packet * 1.9
    const start = step(0, fade, u * len)
    const end = step(0, fade, (1 - u) * len) * (leg.trip.kind === 'icmp' ? 1 - step(0.86, 1, x) : 1)
    const size = Math.min(start, end)
    const g = this.packet.group
    c.getPointAt(u, g.position)
    g.position.addScaledVector(setOf[leg.curve] === 'geo' ? upAt(g.position) : V(0, 1, 0), set.float * size)
    const d = c.getTangentAt(u).multiplyScalar(back ? -1 : 1)
    g.lookAt(g.position.clone().add(d))
    this.trip = leg.trip
    this.here = { curve: leg.curve, u }
    this.packet.setLayers(layersOf(leg.trip))
    this.packet.assemble(set.packet)
    g.scale.setScalar(Math.max(0.001, size))
    this.packetIn = setOf[leg.curve]
    this.packet.each((v) => {
      v.uTime.value = this.clock
      v.uTint.value.set(moodColor[leg.mood])
      v.uMix.value = leg.mood === 'normal' ? 0 : 0.62
    })
    this.packetLight.position.copy(g.position).y += 0.35
    this.packetLight.color.set(moodColor[leg.mood])
    return size
  }

  /** Lleva el paquete a la vista abierta: cada capa viaja a su fila. */
  open(slots: () => Slots) {
    this.slots = slots
    this.slotY = []
  }
  close() { this.slots = null }

  private drawParts(dt: number) {
    const goal = this.slots ? 1 : 0
    this.opened = this.still ? goal : this.opened + (goal - this.opened) * (1 - Math.exp(-dt * 7))
    if (Math.abs(goal - this.opened) < 0.003) this.opened = goal
    this.parts.group.visible = this.opened > 0.003
    this.veil.material.opacity = this.opened * 0.86
    if (!this.parts.group.visible) return
    const now = this.slots?.()
    if (now) { this.lastSlots = this.measure(now) }
    const s = this.lastSlots
    if (!s) return
    const k = this.opened, layers = this.parts.layers
    const cell = this.from.s / PER_ROW
    let run = -layers.reduce((n, l) => n + rowsOf(l), 0) / 2
    layers.forEach((l, i) => {
      const rows = rowsOf(l), row = s.rows[i]
      if (!row) return
      if (this.slotY[i] === undefined) this.slotY[i] = row.y
      this.slotY[i] += (row.y - this.slotY[i]) * (this.still ? 1 : 1 - Math.exp(-dt * 14))
      const e = step(i * 0.05, 0.75 + i * 0.05, k)
      const m = this.parts.slabs[i]
      const c = lerp(cell, row.w / PER_ROW, e)
      this.parts.size(i, c * PER_ROW, c * PER_ROW * lerp(1, 0.55, e), c * rows)
      const mid = run + rows / 2
      m.position.set(lerp(this.from.x, row.x, e), -lerp(this.from.y + mid * cell, this.slotY[i], e), 0)
      m.rotation.set(0, 0, 0)
      m.rotateX(-Math.PI / 2 + 0.42)
      m.rotateZ(lerp(0.9, 0.5, e) + (this.still ? 0 : Math.sin(this.clock * 0.7 + i * 0.5) * 0.05))
      const u = m.material.uniforms
      u.uTime.value = this.clock
      u.uFocus.value += ((s.focus < 0 || s.focus === i ? 1.25 : 0.42) - u.uFocus.value) * Math.min(1, dt * 9)
      run += rows
    })
  }
  private lastSlots: { rows: { x: number; y: number; w: number }[]; focus: number } | null = null
  private measure({ rows, focus }: Slots) {
    return { focus, rows: rows.map((r) => { const b = r.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width * 0.68 } }) }
  }
  setParts(layers: ReturnType<typeof layersOf>) {
    this.parts.setLayers(layers)
    this.slotY.length = Math.min(this.slotY.length, layers.length)
  }

  // ---------- Prueba libre ----------

  /** Deja el paquete esperando en el mapa, en su punto de partida. */
  wait(leg: RunLeg) {
    const from = (this.sets.places.geo.packet * 1.95) / curves[leg.curve].getLength()
    this.idle = { ...leg, range: [from, 1] }
  }
  send(route: { legs: RunLeg[]; ok: boolean }, end: () => void, tell: (leg: RunLeg) => void) {
    const first = setOf[route.legs[0].curve]
    this.jump()
    this.run = { legs: route.legs, ok: route.ok, i: 0, x: 0, wait: 0, km: 0, set: first, end, tell, told: -1 }
  }
  /** Congela lo que se está viendo como punto de partida del paso. */
  private jump() {
    this.cut = { x: 0, from: { set: this.active!, cam: { pos: this.lastCam.pos.clone(), look: this.lastCam.look.clone() } } }
    this.runCam = null
  }

  /** Avanza la prueba. Devuelve la cámara y el tamaño del paquete. */
  private play(dt: number): { cam: Cam | null; size: number } {
    const r = this.run!
    const leg = r.legs[Math.min(r.i, r.legs.length - 1)]
    const [a, z] = leg.range ?? [0, 1]
    let size = 0
    if (r.i < r.legs.length) {
      if (r.told !== r.i && (!this.cut || this.cut.x > 0.5)) { r.told = r.i; r.tell(leg) }
      if (!this.slots && (!this.cut || this.cut.x > 0.6)) r.x += dt / clamp((curves[leg.curve].getLength() * Math.abs(z - a)) / 11, 1.15, 3)
      size = this.place(leg, r.x)
      if (r.x >= 1) {
        const next = r.legs[r.i + 1]
        r.km += leg.trip.kind === 'icmp' ? 0 : kmOf(leg.curve) * Math.abs(z - a)
        if (next && setOf[next.curve] !== r.set) {
          if (!this.cut) { this.jump(); r.i++; r.x = 0; r.set = setOf[next.curve]; return this.play(0) }
        } else { r.i++; r.x = 0 }
      }
    } else {
      r.wait += dt
      if (r.wait > 0.8 && !this.cut) { this.jump(); this.run = null; r.end(); return { cam: null, size: 0 } }
    }
    return { cam: this.runShot(leg, this.progress(leg, r.i < r.legs.length ? r.x : 1)), size }
  }

  // ---------- Cuadro a cuadro ----------

  private scroll() {
    const max = document.documentElement.scrollHeight - innerHeight
    return max > 0 ? (scrollY / max) * END : 0
  }

  private resize() {
    this.w = this.canvas.clientWidth || innerWidth
    this.h = this.canvas.clientHeight || innerHeight
    const aspect = this.w / this.h
    this.portrait = 1 - step(0.7, 1.25, aspect)
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(this.w, this.h, false)
    this.composer.setPixelRatio(this.ratio)
    this.composer.setSize(this.w, this.h)
    this.bloom.setSize(this.w * 0.55, this.h * 0.55)
    this.camera.aspect = aspect
    this.camera.fov = lerp(aspect > 1.9 ? 38 : 42, 66, this.portrait)
    this.camera.updateProjectionMatrix()
    this.sets.px.value = (this.h * this.ratio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    this.overCam.right = this.w
    this.overCam.bottom = -this.h
    this.overCam.updateProjectionMatrix()
    this.veil.scale.set(this.w, this.h, 1)
    this.veil.position.set(this.w / 2, -this.h / 2, -1500)
    this.front.setSize(Math.round(this.w * this.ratio), Math.round(this.h * this.ratio))
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const raw = this.last ? (now - this.last) / 1000 : 0.016
    this.last = now
    const dt = Math.min(raw, 0.05)
    this.adapt(raw)
    if (!this.still) this.clock += dt
    const goal = this.scroll()
    this.sy = this.still ? goal : this.sy + (goal - this.sy) * (1 - Math.exp(-dt * 8))
    if (Math.abs(goal - this.sy) < 0.0005) this.sy = goal
    if (!this.slots) this.t = this.sy
    this.update(this.t, dt)
    this.cross()
    this.composer.render(dt)
    if (this.parts.group.visible) {
      this.renderer.autoClear = false
      this.renderer.setRenderTarget(null)
      this.renderer.clearDepth()
      this.renderer.render(this.over, this.overCam)
      this.renderer.autoClear = true
    }
  }

  /** Si el equipo no alcanza, baja un poco la resolución en vez de trabarse. */
  private adapt(raw: number) {
    this.slow = raw > 0.024 && raw < 0.2 ? this.slow + 1 : Math.max(0, this.slow - 0.07)
    if (this.slow > 14 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.2)
      this.slow = 0
      this.resize()
    }
  }

  private update(t: number, dt: number) {
    if (this.run && t < PLAY - 0.35) { const end = this.run.end; this.run = null; this.cut = null; end() }
    if (this.cut) {
      this.cut.x += dt / CUT_TIME
      if (this.cut.x >= 1) this.cut = null
    }
    let scene = scenes.length - 1
    while (scene > 0 && t < scenes[scene].from) scene--

    this.here = null
    let cam = this.camAt(t, scene), size = 0, hud: Hud | null = null
    if (this.run) {
      const r = this.run, played = this.play(dt)
      size = played.size
      if (played.cam) {
        this.runCam ??= { pos: played.cam.pos.clone(), look: played.cam.look.clone() }
        const s = this.still ? 1 : 1 - Math.exp(-dt * 5)
        this.runCam.pos.lerp(played.cam.pos, s)
        this.runCam.look.lerp(played.cam.look, s)
        cam = { pos: this.runCam.pos.clone(), look: this.runCam.look.clone() }
      }
      const leg = r.legs[r.i]
      if (leg && kmOf(leg.curve) && this.here && leg.trip.kind !== 'icmp') hud = this.count(r.km + kmOf(leg.curve) * (this.here as { u: number }).u)
    } else {
      const leg = legs.find((l) => t >= l.from && t < l.to)
      if (leg) {
        size = this.place(leg, (t - leg.from) / (leg.to - leg.from))
        if (kmOf(leg.curve)) hud = this.count(leg.before + kmOf(leg.curve) * this.here!.u)
      } else if (this.idle && t > PLAY - 0.35) size = this.place(this.idle, 0) * step(PLAY - 0.35, PLAY - 0.05, t)
    }
    this.packetSize = size
    if (size <= 0.01) {
      if (!this.slots) this.trip = null
    }

    // ¿Se está pasando de un lugar a otro?
    let side: Side = { set: this.run ? this.run.set : scenes[scene].set, cam }
    this.crossing = null
    if (this.cut) this.crossing = { kind: this.kind(this.cut.from.set, side.set), k: this.cut.x, a: { set: this.cut.from.set, cam: { pos: this.cut.from.cam.pos.clone(), look: this.cut.from.cam.look.clone() } }, b: side }
    else if (!this.run) for (let i = 1; i < scenes.length; i++) {
      const half = brief(i) ? CUT_SHORT : CUT, k = (t - scenes[i].from + half) / (half * 2)
      if (k <= 0 || k >= 1) continue
      this.crossing = { kind: this.kind(scenes[i - 1].set, scenes[i].set), k, a: { set: scenes[i - 1].set, cam: this.camAt(t, i - 1) }, b: { set: scenes[i].set, cam: this.camAt(t, i) } }
    }
    if (this.crossing) {
      if (!this.still) this.bridge(this.crossing)
      side = this.crossing.k < 0.5 ? this.crossing.a : this.crossing.b
    }
    this.active = side.set
    this.lastCam = side.cam
    const k = this.crossing ? 1 - Math.abs(this.crossing.k * 2 - 1) : 0

    this.sets.live[side.set]?.(this.reach(t))
    if (this.crossing) { const o = this.crossing.k < 0.5 ? this.crossing.b : this.crossing.a; this.sets.live[o.set]?.(this.reach(t)) }
    this.lights(t, dt)
    this.enter(side.set)
    this.aim(side.cam, side.set)
    this.screens(t)
    this.pin(k > 0.45 || this.packetIn !== this.active ? 0 : size)
    this.drawParts(dt)
    this.labels(t, k)
    this.hooks.tick(this.t, hud)
  }
  private kind(a: SetId, b: SetId): Passage {
    if (this.still) return 'fundido'
    // Con el paquete ya en la fibra, se sale por el puerto; si no, por el techo abierto
    if (a === 'oficina' && (b === 'geo' || b === 'borde') && (this.run || this.t < 30.6)) return 'puerto'
    return passageOf(a, b)
  }
  /** Hasta dónde ha llegado el paquete en cada tramo, para que tableros y reglas respondan a él. */
  private reach(t: number): Reach {
    const run = this.run
    const of = (id: CurveId, back: boolean) => {
      let best = 0
      const list: RunLeg[] = run ? run.legs : legs
      list.forEach((l, i) => {
        if (l.curve !== id || (!!l.range && l.range[1] < l.range[0]) !== back) return
        const x = run ? (i < run.i ? 1 : i === run.i ? run.x : 0) : (t - (l as Leg).from) / ((l as Leg).to - (l as Leg).from)
        if (x <= 0) return
        const u = this.progress(l, x)
        best = Math.max(best, back ? 1 - u : u)
      })
      return best
    }
    return { go: (c) => of(c, false), back: (c) => of(c, true), log: run ? 0 : clamp((t - 19.35) / 1), clock: this.clock }
  }
  private count(km: number): Hud { return { km, ms: km / KM_PER_MS } }

  private lights(t: number, dt: number) {
    for (const u of this.sets.leds) u.value = this.clock
    const run = this.run, leg = run?.legs[run.i]
    const ease = run ? 1 - Math.exp(-dt * 9) : 1

    // Puerta de AWS: solo abre para lo que llega por el túnel
    const want = run ? (leg?.curve === 'vpnIn' ? step(0.42, 0.62, run.x) : run.set === 'nube' ? 1 : 0) : step(34.2, 34.38, t)
    this.gateOn += (want - this.gateOn) * ease
    const col = this.cloudGate.uniforms.uColor.value as THREE.Color
    col.set('#ff2f24').lerp(new THREE.Color('#33ff8c'), this.gateOn)
    this.cloudGate.uniforms.uOpen.value = this.gateOn
    this.cloudGate.uniforms.uTime.value = this.firewall.uniforms.uTime.value = this.clock

    // Firewall de la oficina
    let show = 0, hit = 0, pass = 0
    if (run) {
      if (leg?.curve === 'patch') {
        show = 1
        pass = run.ok ? 1 : 0
        if (leg.trip.kind === 'icmp') hit = Math.max(0.01, run.x)
      }
    } else {
      show = step(24.3, 24.5, t) * (1 - step(25.4, 25.6, t)) + step(26.7, 26.8, t) * (1 - step(27.35, 27.55, t)) + step(42, 42.1, t) * (1 - step(42.55, 42.65, t))
      pass = t > 25.85 ? 1 : 0
      hit = t < 25.85 ? clamp((t - 24.77) / 0.5) : 0
    }
    const fw = this.firewall.uniforms
    fw.uShow.value += (show - fw.uShow.value) * ease
    this.firewallMesh.visible = fw.uShow.value > 0.01
    ;(fw.uColor.value as THREE.Color).set(pass ? '#33ff8c' : '#ff2f24')
    fw.uOpen.value = pass
    fw.uHit.value = hit >= 1 ? 0 : hit

    const greet = run ? 0 : Math.max(step(27.93, 28.05, t) * (1 - step(28.65, 28.85, t)), step(42.87, 42.99, t))
    const done = run && run.ok && run.set === 'oficina' && run.i >= run.legs.length ? 1 : 0
    this.greet += (Math.max(greet, done) - this.greet) * ease

    const secure = run ? run.legs[0].trip.vpn && run.legs[0].trip.dest !== 'prod' : false
    const home = run ? secure && run.legs[0].trip.from === 'casa' : false
    const site = run ? run.legs.some((l) => l.trip.site) : false
    for (const tu of this.tunnels) {
      let to = 0
      if (tu.id === 'gOfi') to = t < 29.55 ? 0 : clamp((t - 29.77) / 0.16)
      else if (tu.id === 'gMar') to = t < 29.55 ? 0 : clamp((t - 29.93) / 0.24)
      else if (tu.id === 'gNorte') to = t < 29.55 ? 0 : clamp((t - 30.17) / 0.2)
      else if (tu.id === 'mar') to = run ? Number(site) : Number(t > 31.35)
      else if (tu.id === 'vpnIn' || tu.id === 'vpn2') to = run ? Number(site) : Number(t > 31.35)
      else if (tu.id === 'ana') to = run ? Number(home) : step(38, 38.25, t)
      else if (tu.id === 'gAna') to = run ? Number(home) : t > 38.25 && t < 43.15 ? step(38.75, 39, t) : 0
      tu.mesh.visible = to > 0.003
      const u = tu.mat.uniforms
      u.uTo.value = to
      u.uTime.value = this.clock
      u.uAt.value = this.here?.curve === tu.id ? this.here.u : -1
    }
  }

  /** Luces que dependen de lo que pasa en cada lugar. */
  private accent(id: SetId) {
    if (id === 'nube') {
      this.gateLight.position.set(GATE.x - 1.6, 2.6, GATE.z)
      this.gateLight.color.copy(this.cloudGate.uniforms.uColor.value)
      this.gateLight.intensity = 14 + this.gateOn * 10
    } else if (id === 'oficina') {
      const fw = this.firewall.uniforms, hit = fw.uHit.value
      this.gateLight.position.copy(FIREWALL).add(V(0, 0.3, 0.8))
      this.gateLight.color.copy(fw.uColor.value)
      this.gateLight.intensity = fw.uShow.value * (hit > 0 && hit < 1 ? 16 * (1 - hit) + 3 : 2.5)
      this.fillLight.position.x = this.mgmt ? 11 : 8.9
      this.fillLight.intensity = this.greet * 26
      this.screenLight.position.x = this.mgmt ? -10 : 0
    } else this.gateLight.intensity = 0
  }

  private screens(t: number) {
    const type = (s: string, a: number, b: number) => s.slice(0, Math.round(clamp((t - a) / (b - a)) * s.length))
    const s = this.sets.screens, mail = 'ana@empresa.com', run = this.run
    s.buyer.set(run ? 'www.empresa.com' : type('www.empresa.com', 1.02, 1.5), run ? 1 : t < 1.6 ? 0 : t < 20.4 ? 1 : 2)
    s.dev.set(
      type('dev.empresa.com', 22.55, 22.97), t < 23.05 ? 0 : t < 24.85 ? 1 : t < 28.65 ? 2 : t < 35.25 ? 1 : 3,
      t < 25.6 || t > 35.25 ? 0 : t < 26.57 ? 1 : t < 28.55 ? 2 : 3, type(mail, 25.8, 26.25), Math.round(clamp((t - 26.27) / 0.24) * 10),
    )
    s.remote.set(type(mail, 37.5, 37.75), Math.round(clamp((t - 37.75) / 0.16) * 10), t < 37.95 ? 0 : t < 38.05 ? 1 : 2)
    s.payroll.set(1)
  }

  private pin(size: number) {
    const pin = this.hooks.pin, g = this.packet.group
    const p = g.position.clone().project(this.camera)
    const x = (p.x * 0.5 + 0.5) * this.w, y = (0.5 - p.y * 0.5) * this.h
    const show = size > 0.55 && p.z < 1 && x > 0 && x < this.w && y > 0 && y < this.h && !this.slots
    const width = this.active ? this.sets.places[this.active].packet : 0.36
    const px = (width * size * this.h) / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * Math.max(0.3, this.camera.position.distanceTo(g.position)))
    if (show && this.opened < 0.02) this.from = { x, y, s: px }
    pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
    pin.style.setProperty('--d', `${Math.min(Math.max(64, px * 2.7), this.w * 0.5).toFixed(0)}px`)
    if ((pin.dataset.on === '1') !== show) {
      pin.dataset.on = show ? '1' : '0'
      ;(pin as HTMLButtonElement).tabIndex = show ? 0 : -1
    }
  }

  /** Nombres del mapa: cada uno busca un lado libre y, si no lo hay, se esconde. */
  private labels(t: number, k: number) {
    const all = t > PLAY - 0.4 && !this.run
    const wide = t > 29.65 && t < 30.45 && !this.run
    const on = this.active === 'geo' && k < 0.5 && this.opened < 0.05
    const floor = this.h * (all ? lerp(0.7, 0.6, this.portrait) : this.run ? lerp(0.68, 0.58, this.portrait) : 0.76)
    const taken: number[][] = [[0, floor, this.w * lerp(0.55, 1, this.portrait), this.h]]
    if (this.packet.group.visible) {
      const c = this.packet.group.position.clone().project(this.camera), x = (c.x * 0.5 + 0.5) * this.w, y = (0.5 - c.y * 0.5) * this.h
      const r = all ? 34 : Math.min(this.w, this.h) * 0.2
      taken.push([x - r, y - r - 40, x + r, y + r])
    }
    // En la prueba libre, de los tres puntos de partida solo se nombra el escogido
    const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]
    const start = all && this.idle ? routes[this.idle.curve as GeoCurve][0] : null
    const starts = [spots.cali, spots.medellin, spots.bogota]
    for (const l of this.hooks.labels) {
      let o = 0
      if (on && !(start && !same(l.at, start) && starts.some((s) => same(l.at, s)))) {
        const p = globe(l.at[0], l.at[1], 0.2), v = p.clone().project(this.camera)
        const close = this.packet.group.visible ? 1 - step(9, 15, p.distanceTo(this.packet.group.position)) : 0
        if (v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.95 && (all || wide || close > 0)) {
          l.w ||= l.el.offsetWidth; l.h ||= l.el.offsetHeight
          const w = l.w, h = l.h, x = (v.x * 0.5 + 0.5) * this.w, y = (0.5 - v.y * 0.5) * this.h, g = start && same(l.at, start) ? 44 : 12
          const sides = [[x - w / 2, y - h - g], [x + g, y - h / 2], [x - w - g, y - h / 2], [x - w / 2, y + g]]
          const free = ([a, b]: number[]) => a > 8 && a + w < this.w - 8 && b > 8 && taken.every((q) => a + w + 6 < q[0] || a > q[2] + 6 || b + h + 2 < q[1] || b > q[3] + 2)
          const side = l.side !== undefined && free(sides[l.side]) ? l.side : sides.findIndex(free)
          if (side >= 0) {
            const [a, b] = sides[side]
            l.side = side
            o = all || wide ? 1 : close
            taken.push([a, b, a + w, b + h])
            l.el.style.transform = `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px)`
          }
        }
      }
      l.el.style.opacity = o.toFixed(2)
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.front.dispose()
    this.composer.dispose()
    this.renderer.dispose()
  }
}
