// El guion: qué pasa en cada punto del scroll. Una unidad es una pantalla de recorrido.
import type { DeviceId, Who } from '../net'
import type { Kind } from '../packets'
import type { PlaceId } from './places'

export const END = 20
/** Desde aquí se ve toda la red y se puede probar. */
export const PLAY = 19.35

type Keys = [number, number][]
/** Cuándo se levanta cada lugar. */
export const builds: Partial<Record<PlaceId, [number, number]>> = { nube: [4.15, 5], inet: [13.1, 13.7], swr: [13.35, 13.8], ana: [13.6, 14.35], carlos: [13.9, 14.7] }
/** Cuándo se tiende cada cable. Los de la oficina ya están puestos. */
export const cables: Record<string, [number, number]> = {
  priv: [4.1, 4.75], trunk: [4.9, 5.1], dev: [4.95, 5.25], stg: [4.95, 5.25], wan: [12.95, 13.5], rem: [13.4, 13.8], ana: [13.95, 14.35], carlos: [14.2, 14.7],
}
/** Cuándo se abre cada equipo. */
export const lids: Partial<Record<DeviceId, Keys>> = {
  pc1: [[1.05, 0], [1.6, 1], [2.3, 1], [2.7, 0]],
  swo: [[2.45, 0], [2.85, 1], [3.35, 1], [3.7, 0]],
  re: [[3.35, 0], [3.75, 1], [4.2, 1], [4.5, 0], [6.95, 0], [7.25, 1], [9, 1], [9.35, 0.0], [9.95, 0], [10.2, 1], [10.65, 1], [10.95, 0], [16.4, 0], [16.7, 1], [17.1, 1], [17.4, 0]],
  srv: [[7.3, 0], [7.8, 1], [8.3, 1], [8.7, 0]],
  rn: [[11.15, 0], [11.4, 1], [11.75, 1], [12, 0]],
  swn: [[11.5, 0], [11.75, 1], [12.1, 1], [12.35, 0]],
  dev: [[12.05, 0], [12.4, 1], [12.85, 1], [13.2, 0], [18.2, 0], [18.55, 1], [18.9, 1], [19.15, 0]],
  stg: [[18, 0], [18.35, 1], [18.8, 1], [19.1, 0]],
  inet: [[15.75, 0], [16, 1], [16.35, 1], [16.6, 0]],
}
export const gateKeys: Keys = [[10.95, 0], [11.15, 1], [12.4, 1], [12.7, 0], [17.35, 0], [17.55, 1]]
/** Túneles: cuánto se ha extendido cada uno, desde quien se conecta hasta R-EMPRESA. */
export const tunnels: Record<Who, Keys> = { pc1: [[8.75, 0], [9.25, 1]], ana: [[15, 0], [15.55, 1]], carlos: [[15.2, 0], [15.7, 1]] }

export interface Run { route: string; who: Who; kind: Kind; host: string; vpn: boolean; keys: [number, string][]; back?: boolean; stop?: 'gate' }
export const routes: Record<string, DeviceId[]> = {
  office: ['pc1', 'swo', 're', 'rn', 'swn', 'dev'], login: ['pc1', 'swo', 're'], id: ['re', 'swo', 'srv'],
  ana: ['ana', 'swr', 'inet', 're', 'rn', 'swn', 'stg'], carlos: ['carlos', 'swr', 'inet', 're', 'rn', 'swn', 'dev'],
}
export const runs: Run[] = [
  { route: 'office', who: 'pc1', kind: 'http', host: 'dev.empresa.com', vpn: false, stop: 'gate', keys: [[1.5, 'pc1'], [2.05, 'pc1'], [2.15, 'pc1>'], [2.75, 'swo<'], [3.05, 'swo'], [3.25, 'swo>'], [3.6, 're<'], [3.85, 're'], [4.1, 're>'], [5.15, 'gate']] },
  { route: 'login', who: 'pc1', kind: 'ike', host: '', vpn: false, keys: [[6.55, 'pc1'], [6.65, 'pc1>'], [6.95, 'swo<'], [7.05, 'swo>'], [7.2, 're<'], [7.3, 're']] },
  { route: 'id', who: 'pc1', kind: 'radius', host: '', vpn: false, keys: [[7.34, 're'], [7.42, 're>'], [7.5, 'swo<'], [7.56, 'swo>'], [7.85, 'srv<'], [7.98, 'srv']] },
  { route: 'id', who: 'pc1', kind: 'accept', host: '', vpn: false, back: true, keys: [[8.12, 'srv'], [8.22, 'srv<'], [8.5, 'swo>'], [8.56, 'swo<'], [8.64, 're>'], [8.74, 're']] },
  { route: 'office', who: 'pc1', kind: 'http', host: 'dev.empresa.com', vpn: true, keys: [[9.3, 'pc1'], [9.42, 'pc1>'], [9.8, 'swo<'], [9.95, 'swo>'], [10.15, 're<'], [10.38, 're'], [10.55, 're>'], [11.4, 'rn<'], [11.55, 'rn'], [11.65, 'rn>'], [11.8, 'swn<'], [11.95, 'swn'], [12.05, 'swn>'], [12.4, 'dev<'], [12.55, 'dev'], [12.95, 'dev']] },
  { route: 'ana', who: 'ana', kind: 'http', host: 'staging.empresa.com', vpn: true, keys: [[15.4, 'ana'], [15.5, 'ana>'], [15.8, 'swr<'], [15.88, 'swr>'], [16.1, 'inet<'], [16.2, 'inet>'], [16.7, 're<'], [16.88, 're'], [17.02, 're>'], [17.75, 'rn<'], [17.88, 'rn>'], [18.02, 'swn<'], [18.12, 'swn>'], [18.42, 'stg<'], [18.55, 'stg'], [18.95, 'stg']] },
  { route: 'carlos', who: 'carlos', kind: 'http', host: 'dev.empresa.com', vpn: true, keys: [[15.6, 'carlos'], [15.7, 'carlos>'], [16.05, 'swr<'], [16.12, 'swr>'], [16.36, 'inet<'], [16.46, 'inet>'], [16.98, 're<'], [17.12, 're'], [17.24, 're>'], [17.98, 'rn<'], [18.1, 'rn>'], [18.24, 'swn<'], [18.32, 'swn>'], [18.62, 'dev<'], [18.75, 'dev'], [18.95, 'dev']] },
]

type Spot = DeviceId | 'packet' | 'gate' | 'all' | [number, number, number] | { place: PlaceId; at: [number, number, number] }
/** Encuadre: qué se mira y cuánto espacio debe caber, a lo ancho y a lo alto. En pantallas altas puede cambiar. */
export interface Shot { t: number; at: Spot; w: number; h: number; s?: [number, number]; tall?: { w: number; h: number; s?: [number, number]; at?: Spot } }
export const shots: Shot[] = [
  { t: 0, at: [7, 2, 7], w: 37.5, h: 21, s: [0.212, 0], tall: { w: 21.6, h: 36, s: [0, -0.13] } },
  { t: 0.75, at: [7, 2, 7], w: 35, h: 19.5, s: [0.18, 0], tall: { w: 21, h: 34, s: [0, -0.1] } },
  { t: 1.35, at: 'pc1', w: 8.5, h: 5.6 }, { t: 2.05, at: 'pc1', w: 7.5, h: 5 },
  { t: 2.45, at: 'packet', w: 11, h: 8 },
  { t: 2.85, at: 'swo', w: 7, h: 4.8 }, { t: 3.3, at: 'swo', w: 6.4, h: 4.5 },
  { t: 3.75, at: 're', w: 7, h: 5.4 }, { t: 4.12, at: 're', w: 6.6, h: 5.2 },
  { t: 4.55, at: 'packet', w: 20, h: 14, tall: { w: 14, h: 20 } },
  { t: 5, at: 'gate', w: 14, h: 9.5, tall: { w: 11, h: 14 } }, { t: 5.6, at: 'gate', w: 11.5, h: 8, tall: { w: 9.5, h: 12 } },
  { t: 6.1, at: [0.9, 3.1, 3.1], w: 6.2, h: 4.6 }, { t: 6.55, at: [0.9, 3.1, 3.1], w: 6, h: 4.4 },
  { t: 7.05, at: [7, 1, 4], w: 15, h: 10.5 }, { t: 7.35, at: [8.5, 1, 4.6], w: 14, h: 10.5 },
  { t: 7.85, at: 'srv', w: 8, h: 6.4 }, { t: 8.25, at: 'srv', w: 7.6, h: 6 },
  { t: 8.75, at: [6.2, 1, 4], w: 17, h: 12 }, { t: 9.35, at: [6.2, 1, 4], w: 16.5, h: 11.5 },
  { t: 9.8, at: 'packet', w: 9.5, h: 7 }, { t: 10.2, at: 're', w: 8, h: 6 }, { t: 10.5, at: 're', w: 8, h: 6 },
  { t: 10.85, at: 'packet', w: 14, h: 10 }, { t: 11.2, at: 'gate', w: 11, h: 8 },
  { t: 11.6, at: { place: 'nube', at: [6.4, 1.6, 1.8] }, w: 11, h: 7.5 }, { t: 11.95, at: 'swn', w: 9, h: 7 },
  { t: 12.4, at: 'dev', w: 10, h: 8 }, { t: 12.85, at: 'dev', w: 9.5, h: 7.6 },
  { t: 13.4, at: 'inet', w: 26, h: 17, tall: { w: 17, h: 26 } },
  { t: 14, at: 'swr', w: 40, h: 26, tall: { w: 24, h: 40 } },
  { t: 14.6, at: { place: 'ana', at: [2.2, 1.8, 3.9] }, w: 8.5, h: 6.4 }, { t: 14.95, at: { place: 'ana', at: [1.6, 2.2, 3.9] }, w: 6.8, h: 5.2 },
  { t: 15.45, at: 'swr', w: 42, h: 27, tall: { w: 25, h: 42 } },
  { t: 15.85, at: 'packet', w: 14, h: 10 }, { t: 16.2, at: 'inet', w: 10, h: 8 },
  { t: 16.5, at: 'packet', w: 17, h: 12 }, { t: 16.9, at: 're', w: 8.5, h: 6.4 },
  { t: 17.3, at: 'packet', w: 14, h: 10 }, { t: 17.7, at: { place: 'nube', at: [4, 1, 3.5] }, w: 13, h: 9 },
  { t: 18.3, at: { place: 'nube', at: [8, 1.6, 9] }, w: 26, h: 17, tall: { w: 19, h: 26 } }, { t: 18.8, at: { place: 'nube', at: [8, 1.6, 9] }, w: 25, h: 16.5, tall: { w: 18.6, h: 26 } },
  { t: PLAY, at: 'all', w: 0, h: 0 },
]

/** Valor en t de una lista de momentos, con entradas y salidas suaves. */
export function at(keys: Keys, t: number) {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + (y - x) * ease((t - a) / (b - a)) }
  return keys[keys.length - 1][1]
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
