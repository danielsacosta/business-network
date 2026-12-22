// Qué lleva el paquete por dentro en cada tramo de la red de Packet Tracer.
import type { DeviceId, Who } from './net'

export type Kind = 'http' | 'ike' | 'radius' | 'accept'
/** link: tramo donde va. vpn: viaja (o ya viajó) por el túnel. sealed: todavía está cerrado. */
export interface Trip { kind: Kind; who: Who; host: string; from: DeviceId; to: DeviceId; vpn: boolean; sealed: boolean }
export interface Layer { name: string; bytes?: number; tone: 'light' | 'pale' | 'hot' | 'peach' | 'white' | 'navy'; fields: [string, string][]; note: string }

const ipOf: Record<Who, string> = { pc1: '192.168.10.21', ana: '198.51.100.10', carlos: '198.51.100.11' }
const vpnIp: Record<Who, string> = { pc1: '10.10.99.10', ana: '10.10.99.10', carlos: '10.10.99.11' }
const nameOf: Partial<Record<DeviceId, string>> = { pc1: 'PC-OFICINA-1', ana: 'REMOTO-ANA', carlos: 'REMOTO-CARLOS', re: 'R-EMPRESA', inet: 'INTERNET', rn: 'R-NUBE', srv: 'SRV-LOCAL', dev: 'SRV-DEV', stg: 'SRV-STAGING' }
const hostIp: Record<string, string> = { 'dev.empresa.com': '10.20.10.10', 'staging.empresa.com': '10.20.20.10', 'intranet.empresa.com': '192.168.30.10' }

export function layersOf(t: Trip): Layer[] {
  // El switch no cambia el Ethernet: va de un equipo con dirección al siguiente
  const eth: Layer = { name: 'Ethernet', bytes: 18, tone: 'light', fields: [['De', nameOf[t.from]!], ['Para', nameOf[t.to]!]], note: 'Dice cuál es el siguiente equipo. Cada router la quita y pone una nueva.' }
  const lane = t.to === 'dev' ? 10 : t.to === 'stg' ? 20 : t.to === 'srv' || t.from === 'srv' ? 30 : 0
  const vlan: Layer[] = lane ? [{ name: 'VLAN', bytes: 4, tone: 'pale', fields: [['Carril', String(lane)]], note: 'Mantiene separadas las redes que comparten un mismo cable troncal.' }] : []
  const ip = (a: string, b: string, what: string, note: string, name = 'IP'): Layer => ({ name, bytes: 20, tone: 'hot', fields: [['De', a], ['Para', b], ['Lleva', what]], note })
  const door = t.who === 'pc1' ? '192.168.10.1' : '203.0.113.2'
  if (t.kind === 'ike') return [eth, ip(ipOf[t.who], door, 'UDP', 'Va a la puerta de la empresa.'), { name: 'UDP', bytes: 8, tone: 'peach', fields: [['Puerto', '500']], note: 'El que usan los dos lados para acordar el túnel.' },
    { name: 'Credenciales', tone: 'navy', fields: [['Contenido', 'cifrado']], note: 'El correo y la contraseña, ya protegidos.' }]
  if (t.kind === 'radius' || t.kind === 'accept') {
    const q = t.kind === 'radius', a = '192.168.30.1', b = '192.168.30.10'
    return [eth, ...vlan, ip(q ? a : b, q ? b : a, 'UDP', 'El router y el mini servidor hablan entre ellos.'), { name: 'UDP', bytes: 8, tone: 'peach', fields: [['Puerto', '1645']], note: 'El del servicio que valida usuarios.' },
      { name: 'RADIUS', tone: 'white', fields: q ? [['Pregunta', '¿puede entrar?']] : [['Respuesta', 'aceptado']], note: q ? 'La contraseña no viaja a la vista.' : 'El correo existe y la contraseña coincide.' }]
  }
  const text = `GET / HTTP/1.1\r\nHost: ${t.host}\r\n\r\n`
  const inner = [ip(t.vpn ? vpnIp[t.who] : ipOf[t.who], hostIp[t.host], 'TCP', t.vpn ? 'Con el correo validado, el equipo recibió una dirección de la empresa.' : 'Muestra de dónde viene, pero nadie se ha identificado.'),
    { name: 'TCP', bytes: 20, tone: 'peach', fields: [['Puerto', '80, web']], note: 'Numera los datos para que lleguen completos y en orden.' } as Layer,
    { name: 'Mensaje', bytes: text.length, tone: 'white', fields: [['Pide', t.host]], note: 'Lo único que la persona quería enviar.' } as Layer]
  if (!t.sealed) return [eth, ...vlan, ...inner]
  const len = 40 + text.length, body = Math.ceil((len + 2) / 16) * 16
  return [eth, ip(ipOf[t.who], door, 'ESP', 'Lo único que se ve desde afuera: alguien habla con la empresa.', 'IP exterior'),
    { name: 'Túnel', bytes: 36 + body, tone: 'navy', fields: [['Protocolo', 'ESP'], ['Cifrado', 'AES de 256 bits']], note: 'El paquete completo va encerrado aquí. Solo R-EMPRESA puede abrirlo.' }]
}
export const totalBytes = (l: Layer[]) => (l.every((x) => x.bytes) ? l.reduce((n, x) => n + x.bytes!, 0) : undefined)
