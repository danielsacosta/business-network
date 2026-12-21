import * as THREE from 'three'
import type { Layer } from '../packets'

/** Bytes por fila: cada celda dibujada en el paquete es un byte real. */
export const PER_ROW = 8
export const rowsOf = (l: Layer) => (l.medium ? 1 : l.bytes ? Math.ceil(l.bytes / PER_ROW) : 6)
const MAX = 8

const vertexShader = `
  uniform vec3 uSize; varying vec3 vP, vN, vV;
  void main(){
    vP = position * uSize; vN = normal;
    vec4 m = modelViewMatrix * vec4(position, 1.);
    vV = normalize((vec4(-m.xyz, 0.) * modelViewMatrix).xyz * uSize);
    gl_Position = projectionMatrix * m;
  }`
const fragmentShader = `
  uniform vec3 uSize, uColor, uTint; uniform float uBytes, uRows, uSeal, uTime, uMix, uSeed, uFocus, uGain;
  varying vec3 vP, vN, vV;
  float h(float n){ return fract(sin(n * 12.9898 + uSeed) * 43758.5453); }
  void main(){
    vec3 n = abs(vN);
    vec3 q = vP + uSize * .5;
    vec3 base = mix(uColor, uTint, uMix);
    float lit;
    if (n.z > .5) {
      float d = max(abs(vP.x), abs(vP.y)) / uSize.x;
      lit = .13 + .2 * exp(-pow((d - .3) * 22., 2.)) + .16 * d;
    } else {
      float across = (n.x > .5 ? q.y / uSize.y : q.x / uSize.x) * 8.;
      float along = (1. - q.z / uSize.z) * uRows;
      vec2 cell = floor(vec2(across, along)); vec2 f = abs(fract(vec2(across, along)) - .5);
      float id = cell.y * 8. + cell.x;
      float w = max(fwidth(across), fwidth(along));
      float box = smoothstep(.4 + w, .4 - w, max(f.x, f.y));
      float v = h(id + floor(uTime * 9. + h(id) * 9.) * uSeal * 31.);
      float real = step(id + .5, uBytes);
      lit = .1 + box * mix(.05, .3 + .75 * v * v, real);
    }
    float rim = pow(1. - abs(dot(normalize(vV), vN)), 2.5);
    vec3 e = min(q, uSize - q) / max(uSize.x, .0001);
    float edge = (n.x > .5 ? min(e.y, e.z) : n.y > .5 ? min(e.x, e.z) : min(e.x, e.y));
    lit += smoothstep(.022, .008, edge) * .55 + rim * .3;
    gl_FragColor = vec4(base * lit * uFocus * uGain, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export class Packet {
  group = new THREE.Group()
  slabs: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>[] = []
  layers: Layer[] = []
  private key = ''
  constructor(gain: number) {
    const geo = new THREE.BoxGeometry(1, 1, 1)
    for (let i = 0; i < MAX; i++) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        vertexShader, fragmentShader,
        uniforms: {
          uSize: { value: new THREE.Vector3(1, 1, 1) }, uColor: { value: new THREE.Color() }, uTint: { value: new THREE.Color() },
          uBytes: { value: 1 }, uRows: { value: 1 }, uSeal: { value: 0 }, uTime: { value: 0 }, uMix: { value: 0 },
          uSeed: { value: i * 7.3 }, uFocus: { value: 1 }, uGain: { value: gain },
        },
      }))
      this.slabs.push(m)
      this.group.add(m)
    }
  }
  setLayers(layers: Layer[]) {
    this.layers = layers
    const key = layers.map((l) => l.id + l.name + l.bytes + l.sealed).join()
    if (key === this.key) return
    this.key = key
    this.slabs.forEach((m, i) => {
      const l = layers[i]
      m.visible = !!l
      if (!l) return
      const u = m.material.uniforms
      u.uColor.value.set(l.color)
      u.uBytes.value = l.medium ? 0 : (l.bytes ?? rowsOf(l) * PER_ROW)
      u.uRows.value = rowsOf(l)
      u.uSeal.value = l.sealed ? 1 : 0
    })
  }
  size(i: number, x: number, y: number, z: number) {
    const m = this.slabs[i]
    m.scale.set(x, y, z)
    m.material.uniforms.uSize.value.set(x, y, z)
  }
  /** Fila de capas pegadas, con la primera al frente (hacia +z). */
  assemble(width: number) {
    const cell = width / PER_ROW, gap = cell * 0.35
    const total = this.layers.reduce((s, l) => s + rowsOf(l) * cell + gap, -gap)
    let z = total / 2
    this.layers.forEach((l, i) => {
      const len = rowsOf(l) * cell
      this.size(i, width, width, len)
      this.slabs[i].position.set(0, 0, z - len / 2)
      z -= len + gap
    })
    return total
  }
  each(fn: (u: Record<string, THREE.IUniform>, i: number) => void) {
    this.slabs.forEach((m, i) => fn(m.material.uniforms, i))
  }
}
