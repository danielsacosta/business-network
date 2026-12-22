import { km, type GeoCurve } from './geo'
import { destName, type Dest, type From, type Hop, type Kind, type Trip, type Who } from './packets'

export type SetId = 'cliente' | 'geo' | 'mar' | 'borde' | 'aws' | 'nube' | 'oficina' | 'casa'
export type CurveId = GeoCurve | 'cli' | 'ana' | 'mar' | 'desk' | 'mgmt' | 'patch' | 'idn' | 'ges' | 'wan' | 'dns' | 'edge' | 'waf' | 'orig' | 'igw' | 'alb' | 'app' | 'db' | 'vpnIn' | 'vpn2' | 'tgw' | 'dev' | 'stg'
export type Mood = 'normal' | 'blocked' | 'ok' | 'sealed'

export const setOf: Record<CurveId, SetId> = {
  cli: 'cliente', ana: 'casa', mar: 'mar', desk: 'oficina', mgmt: 'oficina', patch: 'oficina', idn: 'oficina', ges: 'oficina', wan: 'oficina',
  gCli: 'geo', gAna: 'geo', gOfi: 'geo', gMar: 'geo', gNorte: 'geo',
  dns: 'borde', edge: 'borde', waf: 'borde', orig: 'borde', igw: 'aws', alb: 'aws', app: 'aws', db: 'aws',
  vpnIn: 'nube', vpn2: 'nube', tgw: 'nube', dev: 'nube', stg: 'nube',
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

const trip = (who: Who, from: From, dest: Dest, vpn: boolean) => (hop: Hop, kind: Kind = 'http', far = false): Trip => ({ kind, hop, who, from, dest, vpn, site: far && dest !== 'prod', cdn: far && dest === 'prod' })
const buyer = trip('cliente', 'calle', 'prod', false)
const guess = trip('dev', 'oficina', 'dev', false)
const worker = trip('dev', 'oficina', 'dev', true)
const remote = trip('dev', 'casa', 'dev', true)
const staff = trip('gestion', 'oficina', 'ges', true)

export const legs: Leg[] = [
  { from: 1.95, to: 2.7, curve: 'cli', trip: buyer('casa', 'dns'), mood: 'normal', before: 0 },
  { from: 2.85, to: 3.8, curve: 'gCli', trip: buyer('red', 'dns'), mood: 'normal', before: 0 },
  { from: 4.15, to: 4.75, curve: 'dns', trip: buyer('dns', 'dns'), mood: 'normal', before: 0 },
  { from: 5.05, to: 5.5, curve: 'dns', range: [1, 0], trip: buyer('dns', 'dnsok'), mood: 'ok', before: 0 },
  { from: 5.75, to: 6.4, curve: 'gCli', range: [1, 0], trip: buyer('red', 'dnsok'), mood: 'ok', before: 0 },
  { from: 6.5, to: 7.4, curve: 'gCli', trip: buyer('red'), mood: 'normal', before: 0 },
  { from: 7.75, to: 8.4, curve: 'edge', trip: buyer('edge'), mood: 'normal', before: 0 },
  { from: 8.65, to: 9.5, curve: 'waf', trip: buyer('waf'), mood: 'normal', before: 0 },
  { from: 9.7, to: 10.2, curve: 'orig', trip: buyer('orig', 'http', true), mood: 'normal', before: 0 },
  { from: 10.35, to: 11.45, curve: 'gOfi', trip: buyer('red', 'http', true), mood: 'normal', before: km.gCli },
  { from: 11.62, to: 13.1, curve: 'mar', trip: buyer('mar', 'http', true), mood: 'normal', before: km.gCli + km.gOfi },
  { from: 13.25, to: 14.35, curve: 'gNorte', trip: buyer('red', 'http', true), mood: 'normal', before: km.gCli + km.gOfi + km.gMar },
  { from: 14.95, to: 15.5, curve: 'igw', trip: buyer('igw', 'http', true), mood: 'normal', before: 0, range: [0.3, 1] },
  { from: 15.75, to: 16.3, curve: 'alb', trip: buyer('web', 'http', true), mood: 'normal', before: 0 },
  { from: 16.55, to: 17.25, curve: 'app', trip: buyer('app', 'http', true), mood: 'normal', before: 0 },
  { from: 17.5, to: 18.2, curve: 'db', trip: buyer('db', 'sql'), mood: 'normal', before: 0 },
  { from: 18.4, to: 18.85, curve: 'db', range: [1, 0], trip: buyer('db', 'rows'), mood: 'ok', before: 0 },
  { from: 19, to: 19.45, curve: 'app', range: [1, 0], trip: buyer('app', 'page'), mood: 'ok', before: 0 },

  { from: 23.25, to: 24.25, curve: 'desk', trip: guess('lan'), mood: 'normal', before: 0 },
  { from: 24.45, to: 24.8, curve: 'patch', range: [0, 0.5], trip: guess('lan'), mood: 'normal', before: 0 },
  { from: 24.8, to: 25.35, curve: 'patch', range: [0.5, 0], trip: guess('lan', 'icmp'), mood: 'blocked', before: 0 },
  { from: 26.75, to: 27.1, curve: 'patch', trip: worker('lan', 'ike'), mood: 'sealed', before: 0 },
  { from: 27.2, to: 27.45, curve: 'patch', range: [1, 0], trip: worker('id', 'radius'), mood: 'normal', before: 0 },
  { from: 27.45, to: 27.95, curve: 'idn', trip: worker('id', 'radius'), mood: 'normal', before: 0 },
  { from: 28.15, to: 28.6, curve: 'idn', range: [1, 0], trip: worker('id', 'accept'), mood: 'ok', before: 0 },
  { from: 28.8, to: 29.55, curve: 'wan', trip: worker('salida', 'http', true), mood: 'sealed', before: 0 },
  { from: 30.45, to: 31.7, curve: 'gOfi', trip: worker('red', 'http', true), mood: 'sealed', before: 0 },
  { from: 31.9, to: 33.2, curve: 'mar', trip: worker('mar', 'http', true), mood: 'sealed', before: km.gOfi },
  { from: 34, to: 34.75, curve: 'vpnIn', trip: worker('puerta', 'http', true), mood: 'sealed', before: 0 },
  { from: 35, to: 35.45, curve: 'tgw', trip: worker('vpn'), mood: 'normal', before: 0 },
  { from: 35.85, to: 36.9, curve: 'dev', trip: worker('vpc'), mood: 'ok', before: 0 },

  { from: 38.1, to: 38.7, curve: 'ana', trip: remote('casa'), mood: 'sealed', before: 0 },
  { from: 38.95, to: 39.95, curve: 'gAna', trip: remote('red'), mood: 'sealed', before: 0 },

  { from: 41.1, to: 42, curve: 'mgmt', trip: staff('lan'), mood: 'sealed', before: 0 },
  { from: 42.05, to: 42.3, curve: 'patch', trip: staff('lan'), mood: 'sealed', before: 0 },
  { from: 42.3, to: 42.55, curve: 'patch', range: [1, 0], trip: staff('ges'), mood: 'normal', before: 0 },
  { from: 42.55, to: 42.95, curve: 'ges', trip: staff('ges'), mood: 'ok', before: 0 },
]

/** Cada escena ocurre en su propio lugar. Para pasar de una a otra siempre se cruza algo real (ver passage.ts). */
export const scenes: { set: SetId; from: number }[] = [
  { set: 'cliente', from: 0 }, { set: 'geo', from: 2.78 }, { set: 'borde', from: 3.9 }, { set: 'geo', from: 5.65 }, { set: 'borde', from: 7.5 }, { set: 'geo', from: 10.28 },
  { set: 'mar', from: 11.55 }, { set: 'geo', from: 13.18 }, { set: 'aws', from: 14.45 }, { set: 'cliente', from: 20.5 },
  { set: 'geo', from: 21.32 }, { set: 'oficina', from: 21.82 }, { set: 'geo', from: 29.65 }, { set: 'mar', from: 31.8 }, { set: 'geo', from: 33.24 }, { set: 'nube', from: 33.62 },
  { set: 'casa', from: 37.35 }, { set: 'geo', from: 38.8 }, { set: 'oficina', from: 40.1 }, { set: 'geo', from: 43.2 },
]
/** Tramos cortos por el mapa: aquí los pasos son más rápidos. */
export const brief = (i: number) => scenes[i].from - scenes[i - 1].from < 0.6 || (scenes[i + 1]?.from ?? 99) - scenes[i].from < 0.6
export const END = 44.9
/** Desde aquí se ve todo el mapa y aparecen los controles. */
export const PLAY = 44.25

export const captions: { from: number; to: number; text: string }[] = [
  { from: 0.95, to: 1.85, text: 'Un cliente abre la página de la empresa' },
  { from: 1.98, to: 3.75, text: 'Primero pregunta dónde queda' },
  { from: 4.1, to: 5.5, text: 'Route 53 le da la dirección más cercana' },
  { from: 5.75, to: 6.42, text: 'La respuesta vuelve a Cali' },
  { from: 6.5, to: 7.4, text: 'Ahora sí sale el pedido' },
  { from: 7.65, to: 8.5, text: 'CloudFront lo recibe en Bogotá' },
  { from: 8.6, to: 9.3, text: 'El WAF revisa que no sea un ataque' },
  { from: 9.4, to: 10.15, text: 'No hay copia guardada: toca ir al origen' },
  { from: 10.4, to: 11.45, text: 'Sale del país por la red de AWS' },
  { from: 11.7, to: 13.05, text: 'Cruza el Caribe por el fondo del mar' },
  { from: 13.3, to: 14.3, text: 'Y sube hasta Virginia' },
  { from: 14.6, to: 15.6, text: 'PROD tiene una sola puerta a internet' },
  { from: 15.7, to: 16.5, text: 'El balanceador escoge un servidor sano' },
  { from: 16.6, to: 17.4, text: 'La aplicación no se ve desde internet' },
  { from: 17.5, to: 18.9, text: 'Y la base de datos solo le habla a ella' },
  { from: 19, to: 19.5, text: 'La respuesta desanda el camino' },
  { from: 19.6, to: 20.35, text: 'Todo queda registrado' },
  { from: 20.58, to: 21.15, text: 'Ida y vuelta: más de 10.000 kilómetros' },
  { from: 21.9, to: 23.1, text: 'En la oficina, desarrollo quiere abrir DEV' },
  { from: 24.55, to: 25.5, text: 'Nadie se identificó. No pasa' },
  { from: 25.7, to: 26.65, text: 'Entra a la VPN con su correo' },
  { from: 27.15, to: 28.55, text: 'El servidor de identidad lo reconoce' },
  { from: 29.8, to: 31.65, text: 'Un túnel cifrado une la oficina con AWS' },
  { from: 31.95, to: 33.2, text: 'El mismo mar, pero nadie puede leerlo' },
  { from: 33.75, to: 34.9, text: 'DEV y STAGING solo abren por el túnel' },
  { from: 35, to: 35.8, text: 'El Transit Gateway sabe a qué red llevarlo' },
  { from: 35.9, to: 37.05, text: 'DEV vive aparte, sin camino hacia PROD' },
  { from: 37.5, to: 38.65, text: 'Desde la casa también, con el mismo correo' },
  { from: 38.95, to: 40, text: 'Primero pasa por la oficina y de ahí a AWS' },
  { from: 40.25, to: 41.85, text: 'La nómina no está en la nube' },
  { from: 42.05, to: 43.1, text: 'Por ley, se guarda en este edificio' },
]

/** En la prueba libre, lo que va pasando se cuenta igual que en el viaje. */
export function say({ curve, trip, range }: RunLeg): string {
  if (trip.kind === 'icmp') return 'No pasa. Se devuelve'
  switch (curve) {
    case 'cli': case 'ana': case 'desk': case 'mgmt': return trip.vpn && trip.dest !== 'prod' ? 'Sale cifrado del computador' : 'Sale del computador'
    case 'patch': return 'El firewall lo revisa'
    case 'wan': return trip.site ? 'Entra al túnel hacia AWS' : 'Sale a internet'
    case 'gCli': case 'gAna': return range ? 'Busca el camino por internet' : 'Viaja hasta Bogotá'
    case 'edge': return 'CloudFront lo recibe en Bogotá'
    case 'waf': return 'El WAF revisa que no sea un ataque'
    case 'orig': return 'Toca ir hasta el origen'
    case 'gOfi': return trip.site ? 'Va hacia el mar dentro del túnel' : 'Sale del país por la red de AWS'
    case 'mar': return trip.site ? 'Cruza el mar sin que nadie lo lea' : 'Cruza el Caribe por el fondo del mar'
    case 'gNorte': return 'Y sube hasta Virginia'
    case 'igw': return 'Entra por la única puerta de PROD'
    case 'alb': return 'El balanceador escoge un servidor sano'
    case 'app': return 'La aplicación lo atiende'
    case 'db': return 'Y le pregunta a la base de datos'
    case 'vpnIn': return 'Sale del túnel, ya en AWS'
    case 'tgw': return 'El Transit Gateway escoge la red'
    case 'dev': case 'stg': return `Llega al servidor de ${destName[trip.dest]}`
    case 'ges': return 'La nómina está en este edificio'
    default: return ''
  }
}

/** Quién puede llegar a qué, y por dónde. */
export function plan(who: Who, from: From, dest: Dest, vpn: boolean): { legs: RunLeg[]; ok: boolean; says: string } {
  const t = trip(who, from, dest, vpn)
  const leg = (curve: CurveId, tr: Trip, mood: Mood, range?: [number, number]): RunLeg => ({ curve, trip: tr, mood, range })
  const desk: CurveId = who === 'gestion' ? 'mgmt' : 'desk'
  const home: CurveId = from === 'calle' ? 'cli' : 'ana', road: CurveId = from === 'calle' ? 'gCli' : 'gAna'

  if (dest === 'prod') {
    const out = from === 'oficina'
      ? [leg(desk, t('lan'), 'normal'), leg('patch', t('lan'), 'normal'), leg('wan', t('salida'), 'normal'), leg('edge', t('edge'), 'normal')]
      : [leg(home, t('casa'), 'normal'), leg(road, t('red'), 'normal'), leg('edge', t('edge'), 'normal')]
    return {
      ok: true, says: vpn ? 'PROD respondió, sin usar la VPN' : 'PROD respondió',
      legs: [...out, leg('waf', t('waf'), 'normal'), leg('orig', t('orig', 'http', true), 'normal'),
        leg('gOfi', t('red', 'http', true), 'normal'), leg('mar', t('mar', 'http', true), 'normal'), leg('gNorte', t('red', 'http', true), 'normal'),
        leg('igw', t('igw', 'http', true), 'normal', [0.3, 1]), leg('alb', t('web', 'http', true), 'normal'), leg('app', t('app', 'http', true), 'normal'), leg('db', t('db', 'sql'), 'ok')],
    }
  }
  if (from !== 'oficina' && !vpn) {
    return {
      ok: false, says: 'Internet no conoce esa dirección',
      legs: [leg(home, t('casa'), 'normal'), leg(road, t('red'), 'normal', [0, 0.35]), leg(road, t('red', 'icmp'), 'blocked', [0.35, 0])],
    }
  }
  const start = from === 'oficina' ? [leg(desk, t('lan'), vpn ? 'sealed' : 'normal')] : [leg('ana', t('casa'), 'sealed'), leg('gAna', t('red'), 'sealed')]
  const allowed = vpn && (who === 'gestion') === (dest === 'ges')
  if (!allowed) {
    return {
      ok: false, says: vpn ? 'Su rol no llega hasta ahí' : 'Falta entrar a la VPN',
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
      leg('gNorte', t('red', 'http', true), 'sealed'), leg('vpnIn', t('puerta', 'http', true), 'sealed', [0.3, 1]), leg('tgw', t('vpn'), 'normal'), leg(dest, t('vpc'), 'ok')],
  }
}
