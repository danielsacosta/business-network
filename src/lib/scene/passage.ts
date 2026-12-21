import * as THREE from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import type { SetId } from '../story'

/** Cómo se pasa de un lugar a otro. Siempre se cruza algo que existe en la escena. */
export type Passage = 'fundido' | 'ventana' | 'puerto' | 'pantalla' | 'hundir' | 'emerger' | 'bajar' | 'subir'

export function passageOf(a: SetId, b: SetId): Passage {
  if (b === 'mar') return 'hundir'
  if (a === 'mar') return 'emerger'
  if ((a === 'cliente' || a === 'casa') && b === 'geo') return 'ventana'
  if (a === 'aws' && (b === 'cliente' || b === 'casa')) return 'pantalla'
  return b === 'geo' ? 'subir' : 'bajar'
}

/** Recorta un hueco en lo ya dibujado: por ahí se ve el otro lugar. */
export function portal(geometry: THREE.BufferGeometry, front = false) {
  const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: !front, blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uOpen: { value: 0 } },
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uOpen; void main(){ gl_FragColor = vec4(0., 0., 0., uOpen); }`,
  }))
  m.visible = false
  m.renderOrder = 20
  return m
}
export type Portal = ReturnType<typeof portal>

const KIND: Record<Passage, number> = { fundido: 0, ventana: 1, puerto: 1, pantalla: 1, hundir: 2, emerger: 2, bajar: 3, subir: 3 }

export class PassagePass extends ShaderPass {
  private u: Record<string, THREE.IUniform>
  constructor(front: THREE.Texture) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null }, tFront: { value: front }, uKind: { value: 0 }, uK: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uDown: { value: 1 },
        uH: { value: new THREE.Matrix3() }, uFit: { value: 0 }, uCover: { value: new THREE.Vector2(1, 1) }, uFull: { value: 0 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tDiffuse, tFront; uniform int uKind; uniform float uK, uTime, uAspect, uDown, uFit, uFull; uniform mat3 uH; uniform vec2 uCover;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }

        vec3 water(){
          float L = mix(-.16, 1.16, uDown > 0. ? uK : 1. - uK), calm = 1. - abs(uK * 2. - 1.), x = vUv.x * uAspect;
          float wave = .035 * sin(x * 3.1 + uTime * 1.3) + .016 * sin(x * 8.3 - uTime * 2.1) + .007 * sin(x * 21. + uTime * 3.4) + .02 * (n2(vec2(x * 4., uTime * .9)) - .5);
          float d = vUv.y - L - wave;
          float near = exp(-abs(d) * 9.);
          vec2 bend = vec2(sin(vUv.y * 26. + uTime * 2.6), cos(x * 17. + uTime * 2.1)) * .012 * near;
          vec2 au = clamp(vUv + bend * .4, 0., 1.), bu = clamp(vUv + bend, 0., 1.);
          vec3 above = uDown > 0. ? texture2D(tFront, au).rgb : texture2D(tDiffuse, au).rgb;
          vec3 below = uDown > 0. ? texture2D(tDiffuse, bu).rgb : texture2D(tFront, bu).rgb;
          // Claridad que entra desde la superficie
          float shaft = .55 + .45 * sin(x * 11. + d * 5. + uTime * .8) * sin(x * 5.3 - uTime * .5);
          below += vec3(.018, .11, .14) * exp(min(d, 0.) * 5.) * shaft;
          // Burbujas que suben después de cruzar
          for (int i = 0; i < 3; i++) {
            float s = 13. + float(i) * 13.;
            vec2 p = vec2(x + sin(vUv.y * 9. + float(i)) * .012, vUv.y - uTime * (.16 + .05 * float(i))) * s, c = floor(p), f = fract(p) - .5;
            float r = .04 + .13 * h(c + 3.) * h(c + 7.), q = length(f - (vec2(h(c), h(c + 9.)) - .5) * .5);
            float ring = smoothstep(.04, .0, abs(q - r)) * .35 + smoothstep(r, 0., q) * .2;
            below += vec3(.3, .62, .68) * ring * step(.86, h(c + 5.)) * calm * smoothstep(.0, -.12, d) * .5;
          }
          float k = smoothstep(.0025, -.0025, d);
          vec3 col = mix(above, below, k);
          col *= 1. - .55 * exp(-pow((d + .018) * 60., 2.));
          col += vec3(.42, .72, .8) * (exp(-abs(d) * 300.) * .42 + exp(-abs(d) * 40.) * .06);
          return col;
        }

        vec3 clouds(vec3 a, vec3 b){
          vec2 p = (vUv - .5) * vec2(uAspect, 1.);
          float z = uDown > 0. ? uK : 1. - uK, peak = sin(3.14159 * uK);
          // Dos capas a distinta distancia: la cercana pasa más rápido
          vec2 q = p * mix(3.4, 1.1, z) + vec2(uTime * .03, 3.), q2 = p * mix(2.2, .35, z) + vec2(-uTime * .05, 11.);
          float far = fbm(q + fbm(q * .7) * .8), close = fbm(q2 + far * .35);
          float seen = smoothstep(-.1, .1, uK * 1.4 - .2 - far);
          vec3 col = mix(a, b, seen);
          float lit = smoothstep(.25, .8, fbm(q + vec2(.12, .22)) * .5 + close * .5);
          vec3 tone = mix(vec3(.006, .011, .019), vec3(.1, .135, .185), lit) + vec3(.07, .04, .015) * smoothstep(.2, -.6, p.y) * close * z;
          float c1 = clamp(peak * 1.7 - .55 + (far - .5) * 2.2, 0., 1.), c2 = clamp(peak * 1.8 - .7 + (close - .5) * 2.4, 0., 1.);
          col = mix(col, tone, c1 * c1 * (3. - 2. * c1));
          return mix(col, tone * 1.35, c2 * .85);
        }

        void main(){
          vec3 col;
          if (uKind == 2) col = water();
          else if (uKind == 3) col = clouds(texture2D(tFront, vUv).rgb, texture2D(tDiffuse, vUv).rgb);
          else if (uKind == 1) {
            vec3 q = uH * vec3(vUv * 2. - 1., 1.);
            vec2 at = mix(vUv, .5 + (q.xy / q.z) * uCover, uFit);
            vec4 f = texture2D(tFront, vUv);
            vec3 back = texture2D(tDiffuse, clamp(at, 0., 1.)).rgb;
            col = mix(f.rgb + back * (1. - clamp(f.a, 0., 1.)), back, uFull);
          } else col = mix(texture2D(tFront, vUv).rgb, texture2D(tDiffuse, vUv).rgb, uK);
          gl_FragColor = vec4(col, 1.);
        }`,
    })
    super(mat)
    this.u = mat.uniforms
    this.enabled = false
  }

  set(kind: Passage, k: number, time: number, aspect: number) {
    const u = this.u
    u.uKind.value = KIND[kind]
    u.uK.value = k
    u.uTime.value = time
    u.uAspect.value = aspect
    u.uDown.value = kind === 'hundir' || kind === 'bajar' ? 1 : -1
    u.uFit.value = 0
    u.uFull.value = kind === 'ventana' || kind === 'puerto' ? THREE.MathUtils.smoothstep(k, 0.8, 0.95) : 0
  }

  /** Pega la imagen del otro lugar al plano de una pantalla. */
  stick(corners: THREE.Vector3[], camera: THREE.PerspectiveCamera, aspect: number, fit: number) {
    const [tl, tr, bl, br] = corners, mid = tl.clone().add(tr).add(bl).add(br).divideScalar(4)
    const m = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const col = (v: THREE.Vector3, w: number) => new THREE.Vector4(v.x, v.y, v.z, w).applyMatrix4(m)
    const across = tr.clone().sub(tl), tall = tl.clone().sub(bl), a = col(across, 0), b = col(tall, 0), c = col(mid, 1)
    ;(this.u.uH.value as THREE.Matrix3).set(a.x, b.x, c.x, a.y, b.y, c.y, a.w, b.w, c.w).invert()
    const shape = across.length() / tall.length()
    ;(this.u.uCover.value as THREE.Vector2).set(Math.min(1, shape / aspect), Math.min(1, aspect / shape))
    this.u.uFit.value = fit
  }
}
