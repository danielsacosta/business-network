import * as THREE from 'three'
import { devices, links, type DeviceId, type LinkId, type Who } from '../net'
import type { Trip } from '../packets'
import { Cable, Path, Piece, V, VIEW, inks, orient, sign, view, type Inks } from './kit'
import { Route, arrange, buildNet, type Net, type PlaceId } from './places'
import { END, PLAY, at, builds, cables, clamp, ease, gateKeys, lids, routes, runs, shots, tunnels, type Run, type Shot } from './script'

const BG = '#c9d5ee'
const SIZE = 0.62
const RIGHT = V(1, 0, -1).normalize(), UP = VIEW.clone().cross(RIGHT)

/** El paquete: una lámina por capa. Cerrado, va dentro de una caja con candado. */
class Packet {
  group = new THREE.Group()
  private slabs: THREE.Group[]
  private shell: THREE.Group
  k = 0
  constructor(mat: Inks) {
    const h = 0.15
    this.slabs = (['light', 'hot', 'peach', 'white'] as const).map((t, i) => {
      const p = new Piece()
      p.box(SIZE, h, SIZE, 0, 0, 0, t, { ink: 0.034 })
      if (i === 3) p.box(SIZE * 0.5, 0.01, 0.05, 0, h, -0.08, 'navy', { ink: false }).box(SIZE * 0.5, 0.01, 0.05, 0, h, 0.06, 'navy', { ink: false })
      const g = p.build(mat)
      this.group.add(g)
      return g
    })
    const s = new Piece(), w = SIZE * 1.18
    s.box(w, h * 4.7, w, 0, 0, 0, 'navy', { ink: 0.038 }).box(w + 0.02, 0.1, w + 0.02, 0, h * 2, 0, 'hot', { ink: 0.026 })
    s.box(0.24, 0.2, 0.03, 0, h * 1.7, w / 2 + 0.01, 'white', { ink: 0.026 }).box(0.03, 0.2, 0.24, w / 2 + 0.01, h * 1.7, 0, 'white', { ink: 0.026 })
    this.shell = s.build(mat)
    this.group.add(this.shell)
  }
  /** open: capas separadas. sealed: 0 a 1. fall: 0 a 1 cuando se rechaza. */
  pose(p: THREE.Vector3, size: number, open: number, sealed: number, fall: number) {
    this.group.visible = size > 0.01
    if (!this.group.visible) return
    this.group.position.copy(p)
    this.group.scale.setScalar(size)
    const gap = 0.155 + open * 0.17
    this.slabs.forEach((g, i) => {
      g.visible = sealed < 0.97
      const a = i * 1.9 + 0.4
      g.position.set(Math.cos(a) * fall * 0.75, 0.05 + i * gap * (1 - fall), Math.sin(a) * fall * 0.75)
    })
    this.shell.visible = sealed > 0.02
    this.shell.scale.set(1, sealed, 1)
  }
}

export interface Hooks { tick: (t: number) => void; tag: (id: DeviceId | null, x: number, y: number) => void }
interface Cam { at: THREE.Vector3; z: number; s: [number, number] }
interface Free { route: Route; d: number; who: Who; host: string; vpn: boolean; ok: boolean; stop: number; fall: number; wait: number; end: () => void }

export class World {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600)
  private net: Net
  private packetInk = inks()
  /** Los paquetes van en su propia tinta para verse siempre por encima del túnel. */
  private boxInk = inks()
  private packets: Packet[]
  private cables = {} as Record<LinkId, Cable>
  private tubes = {} as Record<Who, Cable>
  private lamps: { mesh: THREE.Group; link: LinkId; end: number }[] = []
  private routes: Record<string, Route> = {}
  private plugs = {} as Record<LinkId, THREE.Group[]>
  private lengths = {} as Record<LinkId, number>
  private ground: THREE.Mesh[] = []
  private tall = false
  private gateAt = V()
  private gateD = 0
  private w = 1
  private h = 1
  private zoom = 20
  private raf = 0
  private last = 0
  private sy = 0
  private clock = 0
  private slow = 0
  private ratio: number
  private lid = Object.fromEntries(Object.keys(devices).map((k) => [k, 0])) as Record<DeviceId, number>
  private barrier = 0
  private look: Cam | null = null
  private glide = 0
  private free: Free | null = null
  private picked: DeviceId | 'packet' | null = null
  private side: [number, number] = [0, 0]
  private frozen = 0
  private head = V()
  private live: { trip: Trip; at: THREE.Vector3; size: number } | null = null
  private ro: ResizeObserver
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private canvas: HTMLCanvasElement, private hooks: Hooks) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace // los colores ya van como se ven
    this.renderer.setClearColor(new THREE.Color().setStyle(BG, THREE.LinearSRGBColorSpace))
    this.ratio = Math.min(devicePixelRatio, 2)
    this.net = buildNet()
    for (const p of Object.values(this.net.places)) this.scene.add(p.group)
    this.scene.add(this.paper())
    this.boxInk.fill.transparent = true
    this.packets = Array.from({ length: 3 }, () => { const p = new Packet(this.boxInk); p.group.traverse((o) => { o.renderOrder = (o as THREE.Mesh).material === this.boxInk.line ? 201 : 200 }); this.scene.add(p.group); return p })
    for (const id of Object.keys(links) as LinkId[]) for (const end of [0, 1]) {
      const p = new Piece()
      p.cyl(0.13, 0.24, 0, 0, 0, 'hot', { top: 0.001, n: 4, ink: 0.03 })
      const mesh = p.build(this.packetInk)
      this.scene.add(mesh)
      this.lamps.push({ mesh, link: id, end })
    }
    // Conector RJ45: cuerpo transparente, pestaña y capuchón
    for (const id of Object.keys(links) as LinkId[]) this.plugs[id] = [0, 1].map(() => {
      const p = new Piece()
      p.box(0.12, 0.1, 0.15, 0, -0.05, 0.05, 'pale', { ink: 0.014 }).box(0.05, 0.02, 0.13, 0, 0.05, 0.07, 'white', { ink: 0.01 }).box(0.13, 0.12, 0.13, 0, -0.06, 0.19, links[id].cross ? 'blue' : 'light', { ink: 0.014 })
      const g = p.build(this.packetInk)
      this.scene.add(g)
      return g
    })
    this.place(innerWidth / innerHeight < 0.9)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()
    this.sy = this.scroll()
    this.update(this.sy, 0, true)
    // Sube todo a la tarjeta de video desde ya, para que nada se trabe al aparecer
    this.scene.traverse((o) => { o.userData.fc = o.frustumCulled; o.frustumCulled = false })
    this.renderer.render(this.scene, this.cam)
    this.scene.traverse((o) => { o.frustumCulled = o.userData.fc })
    canvas.addEventListener('pointermove', this.hover)
    canvas.addEventListener('pointerleave', this.leave)
    this.raf = requestAnimationFrame(this.frame)
  }

  /** Cuadrícula de papel isométrico. */
  private paper() {
    const c = new THREE.Color().setStyle(BG, THREE.LinearSRGBColorSpace)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { uBg: { value: c } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 uBg; varying vec2 vP;
        float grid(vec2 p, float w){ vec2 f = fwidth(p), g = abs(fract(p - .5) - .5) / f; return 1. - clamp(min(g.x, g.y) - w + .5, 0., 1.); }
        void main(){ float a = grid(vP / 2., .7) * .55 * clamp(.09 / fwidth(vP.x / 2.) , 0., 1.) + grid(vP / 10., .8) * .35; gl_FragColor = vec4(mix(uBg, vec3(1.), min(a, .8)), 1.); }`,
    }))
    m.position.y = -0.505
    m.renderOrder = -5
    return m
  }

  /** Acomoda los lugares y tiende los cables para la forma de la pantalla. */
  private place(tall: boolean) {
    this.tall = tall
    const pts = arrange(this.net, tall)
    this.routes = {}
    for (const [k, ids] of Object.entries(routes)) this.routes[k] = new Route(this.net, pts, ids)
    for (const id of Object.keys(links) as LinkId[]) {
      const path = new Path(pts[id])
      this.lengths[id] = path.length
      if (this.cables[id]) this.cables[id].route(path)
      else {
        const x = links[id].cross
        this.cables[id] = new Cable(path, 0.1, '#ffffff', x ? '#365ce6' : '#ffffff', x ? 1.3 : 0)
        this.scene.add(this.cables[id].mesh)
      }
      for (const l of this.lamps) if (l.link === id) {
        // Junto a cada equipo, donde el cable ya va acostado
        let d = 0.9
        const p = V(), q = V()
        while (d < path.length / 2 && Math.abs(path.point(l.end ? path.length - d : d, p).y - path.point(l.end ? path.length - d - 0.3 : d + 0.3, q).y) > 0.02) d += 0.1
        l.mesh.position.copy(path.point(l.end ? path.length - d - 0.35 : d + 0.35))
      }
      pts[id].slice(0, 1).concat(pts[id].slice(-1)).forEach((p, i) => { this.plugs[id][i].position.copy(p) })
    }
    for (const who of ['pc1', 'ana', 'carlos'] as const) {
      const r = this.routes[who === 'pc1' ? 'login' : who]
      if (this.tubes[who]) this.tubes[who].route(r.path)
      else { this.tubes[who] = new Cable(r.path, 0.95, '#365ce6', '#7f9cf0', 0, true); this.scene.add(this.tubes[who].mesh) }
      r.marks.slice(1, -1).filter((m) => who === 'pc1' || m.id !== 're').slice(0, 3).forEach((m, i) => this.tubes[who].u.uGap.value[i].set(m.in - 0.12, m.out + 0.12))
    }
    const n = this.net.places.nube.group.position
    this.gateAt = V(n.x + 1.38, 1, n.z + 4.2)
    this.gateD = this.near(this.routes.office, this.gateAt)
    for (const m of this.ground) { this.scene.remove(m); m.geometry.dispose() }
    const say = (text: string, place: PlaceId, x: number, z: number, along: 'floor' | 'floorz') => {
      const m = sign(text, 1.25, '#5b74b8', this.packetInk), o = this.net.places[place].group.position
      orient(m, along)
      m.position.set(o.x + x, -0.49, o.z + z)
      m.userData.place = place
      this.scene.add(m)
      this.ground.push(m)
    }
    say('OFICINA', 'oficina', 0.2, 15.2, 'floor')
    say('CASA DE ANA', 'ana', -0.2, 9.4, 'floor')
    say('CASA DE CARLOS', 'carlos', -0.2, 9.4, 'floor')
    say('NUBE', 'nube', 0.2, 17.7, 'floor')
  }
  private near(r: Route, v: THREE.Vector3) {
    let best = 0, d = 1e9
    r.path.pts.forEach((p, i) => { if (!i) return; const q = r.path.pts[i - 1], l = p.distanceTo(q), u = clamp(v.clone().sub(q).dot(p.clone().sub(q)) / (l * l)), e = q.clone().lerp(p, u).distanceTo(v); if (e < d) { d = e; best = r.path.at[i - 1] + u * l } })
    return best
  }

  private resize() {
    this.w = this.canvas.clientWidth || innerWidth
    this.h = this.canvas.clientHeight || innerHeight
    if ((this.w / this.h < 0.9) !== this.tall) { this.place(!this.tall); this.look = null }
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(this.w, this.h, false)
    view.uRes.value.set(this.w * this.ratio, this.h * this.ratio)
  }
  private scroll() {
    const max = document.documentElement.scrollHeight - innerHeight
    return max > 0 ? (scrollY / max) * END : 0
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const raw = this.last ? (now - this.last) / 1000 : 0.016
    this.last = now
    const dt = Math.min(raw, 0.05)
    this.slow = raw > 0.024 && raw < 0.2 ? this.slow + 1 : Math.max(0, this.slow - 0.07)
    if (this.slow > 14 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 0; this.resize() }
    if (!this.still) this.clock += dt
    const goal = this.scroll()
    this.sy = this.still ? goal : this.sy + (goal - this.sy) * (1 - Math.exp(-dt * 7))
    if (Math.abs(goal - this.sy) < 0.0004) this.sy = goal
    this.update(this.sy, dt)
    this.renderer.render(this.scene, this.cam)
  }

  // ---------- Cuadro a cuadro ----------

  private update(t: number, dt: number, snap = false) {
    view.uTime.value = this.clock
    if (this.free && t < PLAY - 0.5) { const e = this.free.end; this.free = null; e() }
    for (const [id, p] of Object.entries(this.net.places)) {
      const b = builds[id as PlaceId], k = b ? clamp((t - b[0]) / (b[1] - b[0])) : 1
      p.mat.cut.value = k >= 1 ? 99 : -1.2 + (p.height + 1.4) * k * k * (3 - 2 * k)
      p.group.visible = k > 0
    }
    for (const m of this.ground) { const b = builds[m.userData.place as PlaceId]; (m.material as THREE.ShaderMaterial).uniforms.uShow.value = b ? ease((t - b[1] + 0.2) / 0.4) : 1 }
    for (const id of Object.keys(links) as LinkId[]) {
      const c = cables[id], k = c ? ease((t - c[0]) / (c[1] - c[0])) : 1
      this.cables[id].u.uTo.value = k >= 1 ? 1e4 : k * this.lengths[id]
      this.cables[id].mesh.visible = k > 0
      this.plugs[id].forEach((g, i) => { g.visible = i ? k >= 1 : k > 0 })
    }

    // Paquetes
    let main: { p: THREE.Vector3; size: number } | null = null
    this.live = null
    const grow = Math.max(1, 17 / (SIZE * this.zoom))
    let used = 0
    const show = (r: Route, d: number, o: { who: Who; kind: Trip['kind']; host: string; vpn: boolean; fall?: number; size?: number; back?: boolean }) => {
      if (used >= this.packets.length) return
      const re = r.marks.find((m) => m.id === 're'), sealed = o.kind === 'ike' ? 1 : o.vpn && re && r.ids[0] === o.who ? 1 - ease((d - re.mid + 0.5) / 0.8) : 0
      let open = 0
      for (const m of r.marks) if (this.lid[m.id] > 0.5) open = Math.max(open, (1 - clamp(Math.abs(d - m.mid) / 1.1)) * this.lid[m.id])
      const p = r.path.point(d).addScaledVector(V(0, 1, 0), 0.04), size = (o.size ?? 1) * grow
      this.packets[used++].pose(p, size, open, sealed, o.fall ?? 0)
      if (!main) {
        main = { p, size }
        this.head.copy(p)
        const stops = r.marks.filter((m) => !['swo', 'swr', 'swn'].includes(m.id))
        let i = 0
        while (i < stops.length - 2 && d > stops[i + 1].mid) i++
        const a = stops[i].id, b = (stops[i + 1] ?? stops[i]).id
        this.live = { at: p.clone(), size, trip: { kind: o.kind, who: o.who, host: o.host, vpn: o.vpn, sealed: sealed > 0.5, from: o.back ? b : a, to: o.back ? a : b } }
      }
    }
    if (this.free) this.play(dt, show)
    else if (t >= PLAY - 0.05) {
      // Con todo armado, la red sigue trabajando
      for (const [i, id] of (['ana', 'office', 'carlos'] as const).entries()) {
        const r = this.routes[id], end = r.path.length, d = ((this.picked ? this.frozen : this.clock) * 6.5 + i * 41) % (end + 12)
        if (d < end) show(r, d, { who: r.ids[0] as Who, kind: 'http', host: id === 'ana' ? 'staging.empresa.com' : 'dev.empresa.com', vpn: true, size: Math.min(ease(d), ease(end - d)) })
      }
    } else for (const run of runs) {
      const k = run.keys, t0 = k[0][0], t1 = k[k.length - 1][0]
      const extra = run.stop ? 0.45 : 0
      if (t < t0 || t > t1 + extra) continue
      const r = this.routes[run.route], d = this.along(run, r, t)
      const hit = run.stop ? clamp((t - t1) / extra) : 0
      show(r, d - 1.9 * ease(Math.min(1, hit * 2.2)), { who: run.who, kind: run.kind, host: run.host, vpn: run.vpn, back: run.back, fall: ease((hit - 0.3) / 0.35), size: Math.min(ease((t - t0) / 0.12), run.stop ? 1 - ease((hit - 0.8) / 0.2) : 1 - ease((t - t1 + 0.1) / 0.1)) })
    }
    for (let i = used; i < this.packets.length; i++) this.packets[i].group.visible = false
    if (!main && !this.free) this.anchor(t)

    // Equipos, talanquera y túneles
    const near = 1 - Math.exp(-dt * 7)
    for (const id of Object.keys(devices) as DeviceId[]) {
      let k = lids[id] ? at(lids[id]!, t) : 0
      if (this.free) { const m = this.free.route.marks.find((x) => x.id === id); k = m && this.free.d > m.in - 2.5 && this.free.d < m.out + 1.5 ? 1 : 0 }
      if (this.picked) k = this.picked === id ? 1 : 0
      this.lid[id] = this.free || this.picked || Math.abs(this.lid[id] - k) > 0.35 ? this.lid[id] + (k - this.lid[id]) * (snap ? 1 : near) : k
      this.net.props[id].open(this.lid[id])
    }
    const want = this.free ? (this.free.vpn && this.free.d > this.gateD - 6 ? 1 : 0) : at(gateKeys, t)
    this.barrier = this.free ? this.barrier + (want - this.barrier) * near : want
    this.net.gate(this.barrier)
    for (const who of ['pc1', 'ana', 'carlos'] as const) {
      const r = this.routes[who === 'pc1' ? 'login' : who], k = this.free ? (this.free.who === who && this.free.vpn ? 1 : 0) : at(tunnels[who], t)
      const u = this.tubes[who].u, from = r.marks[0].out
      this.tubes[who].mesh.visible = k > 0.002
      u.uFrom.value = from
      u.uTo.value = from + (r.d('re<') - from) * k
    }
    const lamp = Math.max(1, 7 / (0.34 * this.zoom))
    for (const l of this.lamps) {
      const c = cables[l.link], k = c ? ease((t - c[1]) / 0.15) : 1
      l.mesh.visible = k > 0.01
      l.mesh.scale.setScalar(k * lamp)
    }
    this.screens(t)
    this.aim(t, dt, snap)
    this.hooks.tick(t)
  }

  private along(run: Run, r: Route, t: number) {
    const k = run.keys, d = (key: string) => (key === 'gate' ? this.gateD - 0.55 : r.d(key))
    for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const u = clamp((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return THREE.MathUtils.lerp(d(k[i - 1][1]), d(k[i][1]), u) }
    return d(k[k.length - 1][1])
  }
  /** Sin paquete en escena, la cámara recuerda dónde estaba el más cercano. */
  private anchor(t: number) {
    let best = runs[0], gap = 1e9, when = 0
    for (const r of runs) { const a = r.keys[0][0], b = r.keys[r.keys.length - 1][0], g = t < a ? a - t : t - b; if (g < gap) { gap = g; best = r; when = t < a ? a : b } }
    this.routes[best.route].path.point(this.along(best, this.routes[best.route], when), this.head)
  }

  private screens(t: number) {
    const type = (s: string, a: number, b: number) => s.slice(0, Math.round(clamp((t - a) / (b - a)) * s.length)), dots = (a: number, b: number) => Math.round(clamp((t - a) / (b - a)) * 10)
    const s = this.net.screens, f = this.free
    if (f) {
      const mode = f.wait > 0 ? (f.ok ? 'ok' : 'no') : 'wait'
      for (const id of ['pc1', 'ana', 'carlos'] as const) s[id].set(id === f.who ? mode : 'web', '', 0, f.host)
    } else {
      const mail = 'ana@empresa.com'
      s.pc1.set(t < 1.5 ? 'web' : t < 5.35 ? 'wait' : t < 6.15 ? 'no' : t < 8.8 ? 'login' : t < 12.6 ? 'wait' : 'ok', t < 6.15 ? '' : type(mail, 6.18, 6.36), t < 6.15 ? 0 : dots(6.36, 6.5))
      s.ana.set(t < 15.05 ? 'login' : t < 18.6 ? 'wait' : 'ok', type(mail, 14.55, 14.78), dots(14.8, 14.95), 'staging.empresa.com')
      s.carlos.set(t < 15.2 ? 'login' : t < 18.8 ? 'wait' : 'ok', type('carlos@empresa.com', 14.5, 14.8), dots(14.8, 15), 'dev.empresa.com')
    }
    s.pc2.set('web', '', 0, 'intranet.empresa.com')
  }

  // ---------- Cámara ----------

  private center(id: DeviceId) {
    const q = this.net.props[id]
    return this.net.places[q.place].group.position.clone().add(q.group.position).add(V(0, q.size.y / 2, 0))
  }
  private spot(a: Shot['at']): THREE.Vector3 {
    if (a === 'packet') return this.head.clone()
    if (a === 'gate') return this.gateAt.clone().add(V(0.4, 0.2, -0.6))
    if (a === 'all') return this.whole().at
    if (typeof a === 'string') return this.center(a).add(V(0, id0(a) ? 0.35 : 0, 0))
    if (Array.isArray(a)) return V(...a)
    return this.net.places[a.place].group.position.clone().add(V(...a.at))
  }
  /** Encuadre que muestra la red entera, dejando libre el espacio de la pregunta. */
  private whole(): Cam {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const p of Object.values(this.net.places)) {
      const o = p.group.position, [w, d] = p.size
      for (const [a, b, c] of [[0, 0, 0], [w, 0, 0], [0, 0, d], [w, 0, d], [0, p.height, 0], [w, p.height, 0], [0, p.height, d]]) {
        const v = V(o.x + a, b, o.z + c), x = v.dot(RIGHT), y = v.dot(UP)
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      }
    }
    const top = this.tall ? 0.04 : 0.05, low = this.tall ? (this.w < 600 ? 275 : 215) / this.h : 0.05, z = Math.min((this.w * (this.tall ? 0.93 : 0.83)) / (x1 - x0), (this.h * (1 - top - low)) / (y1 - y0))
    return { at: RIGHT.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(UP, (y0 + y1) / 2), z, s: [this.tall ? 0 : 0.07, (low - top) / 2] }
  }
  private frameOf(s: Shot): Cam {
    if (s.at === 'all') return this.whole()
    const q = this.tall && s.tall ? s.tall : s, spot = (this.tall && s.tall?.at) || s.at
    return { at: this.spot(spot), z: Math.min(this.w / q.w, this.h / q.h), s: q.s ?? [0, 0] }
  }
  private shotAt(t: number): Cam {
    let i = 0
    while (i < shots.length - 2 && t >= shots[i + 1].t) i++
    const a = this.frameOf(shots[i]), b = this.frameOf(shots[i + 1]), k = ease((t - shots[i].t) / (shots[i + 1].t - shots[i].t))
    return { at: a.at.lerp(b.at, k), z: Math.exp(THREE.MathUtils.lerp(Math.log(a.z), Math.log(b.z), k)), s: [THREE.MathUtils.lerp(a.s[0], b.s[0], k), THREE.MathUtils.lerp(a.s[1], b.s[1], k)] }
  }
  private aim(t: number, dt: number, snap: boolean) {
    let to = this.shotAt(t), loose = false
    if (this.picked) {
      loose = true
      if (this.picked === 'packet') to = { at: this.head.clone(), z: Math.min(this.w / 9, this.h / 8), s: this.side }
      else {
        const q = this.net.props[this.picked], big = Math.max(q.size.x, q.size.z) + q.size.y * 0.7
        const [fx, fy] = this.tall ? [1, 0.5] : [0.62, 1]
        to = { at: this.center(this.picked).add(V(0, 0.4, 0)), z: Math.min((this.w * fx) / (big * 1.75), (this.h * fy) / (big * 1.45)), s: this.side }
      }
    } else if (this.free) { loose = true; to = { at: this.head.clone(), z: Math.min(this.w / (this.tall ? 15 : 24), this.h / 17), s: [0, this.tall ? 0.06 : 0] } }
    // Al soltar un equipo o terminar una prueba, la cámara vuelve sin saltos
    if (loose) this.glide = 1
    else this.glide = Math.max(0, this.glide - dt / 1.4)
    if (snap || !this.look || this.still || this.glide <= 0) this.look = to
    else {
      const k = 1 - Math.exp(-dt * (loose ? 4.5 : 4.5 + (1 - this.glide) * 30))
      this.look.at.lerp(to.at, k)
      this.look.z = Math.exp(THREE.MathUtils.lerp(Math.log(this.look.z), Math.log(to.z), k))
      this.look.s = [THREE.MathUtils.lerp(this.look.s[0], to.s[0], k), THREE.MathUtils.lerp(this.look.s[1], to.s[1], k)]
    }
    const { at: p, z, s } = this.look
    this.zoom = z
    view.uPx.value = z * this.ratio
    const c = this.cam, hw = this.w / 2 / z, hh = this.h / 2 / z
    c.left = -hw - s[0] * 2 * hw; c.right = hw - s[0] * 2 * hw; c.top = hh - s[1] * 2 * hh; c.bottom = -hh - s[1] * 2 * hh
    c.position.copy(p).addScaledVector(VIEW, 300)
    c.lookAt(p)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }

  // ---------- Tocar ----------

  private project(v: THREE.Vector3) { const p = v.clone().project(this.cam); return { x: (p.x * 0.5 + 0.5) * this.w, y: (0.5 - p.y * 0.5) * this.h } }
  /** Qué hay en un punto de la pantalla: el paquete o un equipo. */
  hit(x: number, y: number): DeviceId | 'packet' | null {
    if (this.live) { const p = this.project(this.live.at.clone().add(V(0, 0.3 * this.live.size, 0))), r = Math.max(26, SIZE * this.live.size * this.zoom); if (Math.hypot(p.x - x, p.y - y) < r) return 'packet' }
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam)
    let best: DeviceId | null = null, near = 1e9
    const pad = Math.max(0.12, 13 / this.zoom), q = V()
    for (const id of Object.keys(devices) as DeviceId[]) {
      const d = this.net.props[id]
      if (this.net.places[d.place].mat.cut.value < 50) continue
      const o = this.net.places[d.place].group.position.clone().add(d.group.position)
      const box = new THREE.Box3(V(o.x - d.size.x / 2 - pad, o.y, o.z - d.size.z / 2 - pad), V(o.x + d.size.x / 2 + pad, o.y + d.size.y + pad, o.z + d.size.z / 2 + pad))
      if (ray.ray.intersectBox(box, q)) { const e = q.distanceTo(ray.ray.origin); if (e < near) { near = e; best = id } }
    }
    return best
  }
  private hover = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || this.picked) return
    const h = this.hit(e.clientX, e.clientY)
    this.canvas.style.cursor = h ? 'pointer' : ''
    if (h && h !== 'packet') { const p = this.project(this.center(h).add(V(0, this.net.props[h].size.y / 2 + 0.4, 0))); this.hooks.tag(h, p.x, p.y) } else this.hooks.tag(null, 0, 0)
  }
  private leave = () => this.hooks.tag(null, 0, 0)

  get trip() { return this.live?.trip ?? null }
  /** side: hacia dónde correr la imagen para dejarle espacio a la ficha. */
  pick(what: DeviceId | 'packet' | null) {
    this.picked = what
    this.frozen = this.clock
    this.side = this.tall ? [0, 0.23] : [-0.17, 0]
    this.hooks.tag(null, 0, 0)
    this.canvas.style.cursor = ''
  }

  // ---------- Prueba libre ----------

  send(ids: DeviceId[], who: Who, host: string, vpn: boolean, ok: boolean, end: () => void) {
    const r = new Route(this.net, arrange(this.net, this.tall), ids)
    const stop = ok ? r.path.length : ids[ids.length - 1] === 'rn' ? this.near(r, this.gateAt) - 0.55 : r.marks[r.marks.length - 1].mid
    this.free = { route: r, d: 0, who, host, vpn, ok, stop, fall: 0, wait: 0, end }
    this.barrier = 0
  }
  private play(dt: number, show: (r: Route, d: number, o: { who: Who; kind: 'http'; host: string; vpn: boolean; fall?: number; size?: number }) => void) {
    const f = this.free!
    if (this.picked) dt = 0
    // Rápido por los cables largos, despacio dentro de los equipos
    const inside = f.route.marks.some((m) => f.d > m.in - 1 && f.d < m.out + 0.6)
    if (f.d < f.stop) f.d = Math.min(f.stop, f.d + dt * (inside ? 3.2 : clamp(f.route.path.length / 7, 7, 17)))
    else { f.wait += dt; if (!f.ok) f.fall = Math.min(1, f.fall + dt * 2) }
    const back = f.ok || f.route.ids[f.route.ids.length - 1] !== 'rn' ? 0 : 1.9 * ease(f.wait * 3)
    show(f.route, f.d - back, { who: f.who, kind: 'http', host: f.host, vpn: f.vpn, fall: ease(f.fall * 1.4 - 0.4), size: Math.min(ease(f.d * 2 + 0.2), 1 - ease((f.wait - 1) / 0.3)) })
    if (f.wait > 1.4) { this.free = null; f.end() }
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.canvas.removeEventListener('pointermove', this.hover)
    this.canvas.removeEventListener('pointerleave', this.leave)
    this.renderer.dispose()
  }
}
const id0 = (id: string) => ['swo', 're', 'inet', 'swr', 'rn', 'swn'].includes(id)
