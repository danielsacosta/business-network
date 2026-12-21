import { km, type GeoCurve } from './geo'
import { destName, type Dest, type From, type Hop, type Kind, type Trip, type Who } from './packets'

export type SetId = 'cliente' | 'geo' | 'mar' | 'aws' | 'oficina' | 'casa'
export type CurveId = GeoCurve | 'cli' | 'ana' | 'mar' | 'desk' | 'mgmt' | 'patch' | 'idn' | 'ges' | 'wan' | 'webIn' | 'app' | 'db' | 'vpnIn' | 'dev' | 'stg'
export type Mood = 'normal' | 'blocked' | 'ok' | 'sealed'

export const setOf: Record<CurveId, SetId> = {
  cli: 'cliente', ana: 'casa', mar: 'mar', desk: 'oficina', mgmt: 'oficina', patch: 'oficina', idn: 'oficina', ges: 'oficina', wan: 'oficina',
  gCli: 'geo', gAna: 'geo', gAnaN: 'geo', gOfi: 'geo', gMar: 'geo', gNorte: 'geo',
  webIn: 'aws', app: 'aws', db: 'aws', vpnIn: 'aws', dev: 'aws', stg: 'aws',
}
/** Kilómetros reales de cada tramo; dentro de un edificio no cuentan. */
export const kmOf = (c: CurveId) => (c === 'mar' ? km.gMar : c in km ? km[c as GeoCurve] : 0)

export interface RunLeg {
  curve: CurveId
  /** recorrido parcial o al revés */
  range?: [number, number]
  trip: Trip
  mood: Mood
}
export interface Leg extends RunLeg {
  from: number
  to: number
  /** kilómetros recorridos antes de este tramo */
  before: number
}

const trip = (who: Who, from: From, dest: Dest, vpn: boolean) => (hop: Hop, kind: Kind = 'http', site = false): Trip => ({ kind, hop, who, from, dest, vpn, site })
const buyer = trip('cliente', 'calle', 'prod', false)
const guess = trip('dev', 'oficina', 'dev', false)
const worker = trip('dev', 'oficina', 'dev', true)
const remote = trip('dev', 'casa', 'dev', true)
const staff = trip('gestion', 'oficina', 'ges', true)

export const legs: Leg[] = [
  { from: 1.95, to: 2.7, curve: 'cli', trip: buyer('casa'), mood: 'normal', before: 0 },
  { from: 2.85, to: 4.25, curve: 'gCli', trip: buyer('red'), mood: 'normal', before: 0 },
  { from: 4.4, to: 5.95, curve: 'mar', trip: buyer('mar'), mood: 'normal', before: km.gCli },
  { from: 6.1, to: 7.2, curve: 'gNorte', trip: buyer('red'), mood: 'normal', before: km.gCli + km.gMar },
  { from: 7.7, to: 8.35, curve: 'webIn', trip: buyer('web'), mood: 'normal', before: 0, range: [0.3, 1] },
  { from: 8.45, to: 9, curve: 'app', trip: buyer('app'), mood: 'normal', before: 0 },
  { from: 9.1, to: 9.7, curve: 'db', trip: buyer('db', 'sql'), mood: 'normal', before: 0 },

  { from: 12.65, to: 13.65, curve: 'desk', trip: guess('lan'), mood: 'normal', before: 0 },
  { from: 13.85, to: 14.2, curve: 'patch', range: [0, 0.5], trip: guess('lan'), mood: 'normal', before: 0 },
  { from: 14.2, to: 14.75, curve: 'patch', range: [0.5, 0], trip: guess('lan', 'icmp'), mood: 'blocked', before: 0 },
  { from: 16.15, to: 16.5, curve: 'patch', trip: worker('lan', 'ike'), mood: 'sealed', before: 0 },
  { from: 16.6, to: 16.85, curve: 'patch', range: [1, 0], trip: worker('id', 'radius'), mood: 'normal', before: 0 },
  { from: 16.85, to: 17.35, curve: 'idn', trip: worker('id', 'radius'), mood: 'normal', before: 0 },
  { from: 17.55, to: 18, curve: 'idn', range: [1, 0], trip: worker('id', 'accept'), mood: 'ok', before: 0 },
  { from: 18.2, to: 18.95, curve: 'wan', trip: worker('salida', 'http', true), mood: 'sealed', before: 0 },
  { from: 19.85, to: 21.1, curve: 'gOfi', trip: worker('red', 'http', true), mood: 'sealed', before: 0 },
  { from: 21.3, to: 22.6, curve: 'mar', trip: worker('mar', 'http', true), mood: 'sealed', before: km.gOfi },
  { from: 23.15, to: 23.95, curve: 'vpnIn', trip: worker('vpn'), mood: 'normal', before: 0 },
  { from: 23.95, to: 24.65, curve: 'dev', trip: worker('vpc'), mood: 'ok', before: 0 },

  { from: 25.6, to: 26.2, curve: 'ana', trip: remote('casa'), mood: 'sealed', before: 0 },
  { from: 26.45, to: 27.45, curve: 'gAna', trip: remote('red'), mood: 'sealed', before: 0 },

  { from: 28.6, to: 29.5, curve: 'mgmt', trip: staff('lan'), mood: 'sealed', before: 0 },
  { from: 29.55, to: 29.8, curve: 'patch', trip: staff('lan'), mood: 'sealed', before: 0 },
  { from: 29.8, to: 30.05, curve: 'patch', range: [1, 0], trip: staff('ges'), mood: 'normal', before: 0 },
  { from: 30.05, to: 30.45, curve: 'ges', trip: staff('ges'), mood: 'ok', before: 0 },
]

/** Cada escena ocurre en su propio lugar. Para pasar de una a otra siempre se cruza algo real (ver passage.ts). */
export const scenes: { set: SetId; from: number }[] = [
  { set: 'cliente', from: 0 }, { set: 'geo', from: 2.78 }, { set: 'mar', from: 4.32 }, { set: 'geo', from: 6.02 }, { set: 'aws', from: 7.3 },
  { set: 'cliente', from: 9.9 }, { set: 'geo', from: 10.72 }, { set: 'oficina', from: 11.22 }, { set: 'geo', from: 19.05 }, { set: 'mar', from: 21.2 }, { set: 'geo', from: 22.64 }, { set: 'aws', from: 23.02 },
  { set: 'casa', from: 24.85 }, { set: 'geo', from: 26.3 }, { set: 'oficina', from: 27.6 }, { set: 'geo', from: 30.7 },
]
/** Tramos cortos por el mapa: aquí los pasos son más rápidos. */
export const brief = (i: number) => scenes[i].from - scenes[i - 1].from < 0.6 || (scenes[i + 1]?.from ?? 99) - scenes[i].from < 0.6
export const END = 32.4
/** Desde aquí se ve todo el mapa y aparecen los controles. */
export const PLAY = 31.75

export const captions: { from: number; to: number; text: string }[] = [
  { from: 0.95, to: 1.9, text: 'Un cliente abre la página de la empresa' },
  { from: 3, to: 4.2, text: 'Su pedido sale del país' },
  { from: 4.5, to: 5.9, text: 'Cruza el Caribe por el fondo del mar' },
  { from: 6.2, to: 7.1, text: 'Y sube hasta AWS, en Virginia' },
  { from: 7.45, to: 8.9, text: 'PROD tiene la puerta abierta para todos' },
  { from: 9.05, to: 9.8, text: 'Sus datos no: solo los toca la aplicación' },
  { from: 9.98, to: 10.55, text: 'Ida y vuelta: 10.000 kilómetros' },
  { from: 11.3, to: 12.5, text: 'En la oficina, desarrollo quiere abrir DEV' },
  { from: 13.95, to: 14.9, text: 'Nadie se identificó. No pasa' },
  { from: 15.1, to: 16.05, text: 'Entra a la VPN con su correo' },
  { from: 16.55, to: 17.95, text: 'El servidor de identidad lo reconoce' },
  { from: 19.2, to: 21.05, text: 'Un túnel cifrado une la oficina con AWS' },
  { from: 21.35, to: 22.6, text: 'El mismo mar, pero nadie puede leerlo' },
  { from: 23.08, to: 24.65, text: 'DEV y STAGING solo abren por el túnel' },
  { from: 25, to: 26.15, text: 'Desde la casa también, con el mismo correo' },
  { from: 26.45, to: 27.5, text: 'Primero pasa por la oficina y de ahí a AWS' },
  { from: 27.75, to: 29.35, text: 'La nómina no está en la nube' },
  { from: 29.55, to: 30.6, text: 'Por ley, se guarda en este edificio' },
]

/** Quién puede llegar a qué, y por dónde. */
export function plan(who: Who, from: From, dest: Dest, vpn: boolean): { legs: RunLeg[]; ok: boolean; says: string } {
  const t = trip(who, from, dest, vpn)
  const leg = (curve: CurveId, tr: Trip, mood: Mood, range?: [number, number]): RunLeg => ({ curve, trip: tr, mood, range })
  const desk: CurveId = who === 'gestion' ? 'mgmt' : 'desk'
  const home: CurveId = from === 'calle' ? 'cli' : 'ana'

  if (dest === 'prod') {
    const out = from === 'oficina'
      ? [leg(desk, t('lan'), 'normal'), leg('patch', t('lan'), 'normal'), leg('wan', t('salida'), 'normal'), leg('gOfi', t('red'), 'normal')]
      : [leg(home, t('casa'), 'normal'), leg(from === 'calle' ? 'gCli' : 'gAnaN', t('red'), 'normal')]
    return {
      ok: true, says: vpn ? 'PROD respondió, sin usar la VPN' : 'PROD respondió',
      legs: [...out, leg('mar', t('mar'), 'normal'), leg('gNorte', t('red'), 'normal'), leg('webIn', t('web'), 'normal'), leg('app', t('app'), 'ok')],
    }
  }
  if (from !== 'oficina' && !vpn) {
    const road: CurveId = from === 'calle' ? 'gCli' : 'gAnaN'
    return {
      ok: false, says: 'Internet no conoce esa dirección',
      legs: [leg(home, t('casa'), 'normal'), leg(road, t('red'), 'normal', [0, 0.35]), leg(road, t('red', 'icmp'), 'blocked', [0.35, 0])],
    }
  }
  const start = from === 'oficina' ? [leg(desk, t('lan'), vpn ? 'sealed' : 'normal')] : [leg('ana', t('casa'), 'sealed'), leg('gAna', t('red'), 'sealed')]
  const allowed = vpn && (who === 'gestion') === (dest === 'ges')
  if (!allowed) {
    return {
      ok: false, says: vpn ? 'Su rol no llega hasta ahí' : 'Falta entrar con el correo',
      legs: from === 'casa'
        ? [...start, leg('patch', t('fw'), 'normal', [1, 0.5]), leg('patch', t('fw', 'icmp'), 'blocked', [0.5, 1])]
        : [...start, leg('patch', t('lan'), vpn ? 'sealed' : 'normal', [0, 0.5]), leg('patch', t('lan', 'icmp'), 'blocked', [0.5, 0])],
    }
  }
  if (from === 'oficina') start.push(leg('patch', t('lan'), 'sealed'))
  if (dest === 'ges') return { ok: true, says: 'Nómina respondió', legs: [...start, leg('patch', t('ges'), 'normal', [1, 0]), leg('ges', t('ges'), 'ok')] }
  return {
    ok: true, says: `${destName[dest]} respondió`,
    legs: [...start, leg('wan', t('salida', 'http', true), 'sealed'), leg('gOfi', t('red', 'http', true), 'sealed'), leg('mar', t('mar', 'http', true), 'sealed'),
      leg('gNorte', t('red', 'http', true), 'sealed'), leg('vpnIn', t('vpn'), 'normal'), leg(dest, t('vpc'), 'ok')],
  }
}
