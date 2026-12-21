// Qué lleva el paquete por dentro en cada tramo.
// La oficina usa las direcciones del montaje en Packet Tracer; las públicas son de ejemplo (rangos reservados para documentación).
export type Who = 'cliente' | 'dev' | 'gestion'
export type From = 'calle' | 'oficina' | 'casa'
export type Dest = 'prod' | 'stg' | 'dev' | 'ges'
export type Hop = 'lan' | 'fw' | 'id' | 'ges' | 'salida' | 'casa' | 'red' | 'mar' | 'vpn' | 'vpc' | 'web' | 'app' | 'db'
export type Kind = 'http' | 'ike' | 'radius' | 'accept' | 'icmp' | 'sql'

export interface Trip {
  kind: Kind
  hop: Hop
  who: Who
  from: From
  dest: Dest
  vpn: boolean
  /** ya salió de la oficina, dentro del túnel que la une con AWS */
  site?: boolean
}

export interface Layer {
  id: string
  name: string
  /** tamaño real; se omite cuando depende de la negociación */
  bytes?: number
  /** describe el medio, no son bytes del paquete */
  medium?: boolean
  color: string
  fields: [string, string][]
  note: string
  sealed?: boolean
}

export const destName: Record<Dest, string> = { prod: 'PROD', stg: 'STAGING', dev: 'DEV', ges: 'Nómina' }
export const whoName: Record<Who, string> = { cliente: 'Cliente', dev: 'Desarrollo', gestion: 'Gestión' }
const host: Record<Dest, string> = { prod: 'www.empresa.com', stg: 'staging.empresa.com', dev: 'dev.empresa.com', ges: 'nomina.empresa.com' }
const destIp: Record<Dest, string> = { prod: '192.0.2.80', stg: '10.20.20.10', dev: '10.20.10.10', ges: '192.168.40.10' }
const vpnIp: Record<Who, string> = { cliente: '', dev: '10.10.99.10', gestion: '10.10.99.20' }
const mail: Record<Who, string> = { cliente: '', dev: 'ana@empresa.com', gestion: 'carlos@empresa.com' }
const OFFICE = '203.0.113.2', AWS_VPN = '192.0.2.10', CLIENT = '198.51.100.50', HOME = '198.51.100.10'

const C = { eth: '#8ea9c4', vlan: '#46d3bd', ip: '#ffb04a', port: '#ff7a59', data: '#fff0d2', esp: '#8b7bff', tls: '#ff8fc7', ok: '#5fe39a', bad: '#ff5146', light: '#7fd4ff' }

const eth = (from: string, to: string, note = 'Dice cuál es el siguiente equipo en este tramo.'): Layer => ({
  id: 'eth', name: 'Ethernet', bytes: 18, color: C.eth, fields: [['De', from], ['Para', to]],
  note: `${note} Son 14 bytes al frente y 4 al final, para detectar daños en el cable.`,
})
const vlan = (id: number): Layer => ({
  id: 'vlan', name: 'VLAN', bytes: 4, color: C.vlan, fields: [['Carril', String(id)]],
  note: 'Etiqueta 802.1Q: separa redes distintas que comparten el mismo cable.',
})
const ip = (src: string, dst: string, proto: string, note: string, ttl?: number, id = 'ip', name = 'IP'): Layer => ({
  id, name, bytes: 20, color: C.ip,
  fields: [['De', src], ['Para', dst], ...(ttl ? [['TTL', String(ttl)] as [string, string]] : []), ['Lleva', proto]], note,
})
const udp = (port: number, note = 'Entrega directa, sin confirmar cada pieza.'): Layer => ({
  id: 'port', name: 'UDP', bytes: 8, color: C.port, fields: [['Puerto', String(port)]], note,
})
const tcp = (port: number, what: string): Layer => ({
  id: 'port', name: 'TCP', bytes: 20, color: C.port, fields: [['Puerto', `${port}, ${what}`]], note: 'Numera los datos para que lleguen completos y en orden.',
})
const medium = (name: string, fields: [string, string][], note: string): Layer => ({ id: 'medio', name, medium: true, color: C.light, fields, note })

function linkOf(t: Trip): Layer[] {
  const pc = t.who === 'gestion' ? 'PC-GESTIÓN' : 'PC-OFICINA-1'
  const back = t.kind === 'icmp' || t.kind === 'accept'
  const pair = (a: string, b: string, note?: string) => (back ? eth(b, a, note) : eth(a, b, note))
  switch (t.hop) {
    case 'lan': return [pair(pc, 'R-EMPRESA', 'El switch no cambia nada: lee el destino y entrega.')]
    case 'fw': return [medium('Dentro del router', [['Equipo', 'R-EMPRESA']], 'El router abrió el túnel que venía de la casa y revisa a dónde quiere ir.')]
    case 'id': return [pair('R-EMPRESA', 'SRV-IDENTIDAD'), vlan(30)]
    case 'ges': return [pair('R-EMPRESA', 'SRV-GESTIÓN'), vlan(40)]
    case 'salida': return [pair('R-EMPRESA', 'OPERADOR', 'Hasta aquí llega la red de la empresa. Desde el operador, el cable es de otros.')]
    case 'casa': return [pair('PORTÁTIL', 'ROUTER DE CASA')]
    case 'red': return [medium('Fibra terrestre', [['Medio', 'luz'], ['Dueño', 'operadores']],
      'Pasa de operador en operador. Cada router quita la capa de enlace anterior y pone la suya.')]
    case 'mar': return [medium('Cable submarino', [['Cable', 'CFX-1'], ['Tramo', 'Cartagena a Boca Raton']],
      'La misma luz lleva miles de paquetes mezclados. Cada 70 km, más o menos, un repetidor la refuerza.')]
    default: {
      const to: Partial<Record<Hop, [string, string]>> = {
        vpn: ['PUERTA VPN', 'TRANSIT GATEWAY'], vpc: ['TRANSIT GATEWAY', t.dest === 'stg' ? 'SRV-STAGING' : 'SRV-DEV'],
        web: ['INTERNET', 'BALANCEADOR'], app: ['BALANCEADOR', 'APLICACIÓN'], db: ['APLICACIÓN', 'BASE DE DATOS'],
      }
      const [a, b] = to[t.hop]!
      return [medium('Red de AWS', [['De', a], ['Para', b]], 'AWS mueve los paquetes entre edificios con su propia red. Ese envoltorio interno no es visible para la empresa.')]
    }
  }
}

function esp(inner: Layer[], opened: boolean, note: string): Layer[] {
  const len = inner.reduce((n, l) => n + (l.bytes ?? 0), 0)
  const body = Math.ceil((len + 2) / 16) * 16
  if (!opened) {
    return [{ id: 'esp', name: 'Túnel', bytes: 36 + body, color: C.esp, sealed: true, fields: [['Protocolo', 'ESP'], ['Cifrado', 'AES de 256 bits']], note }]
  }
  return [{ id: 'esp', name: 'Túnel', bytes: 36 + body - len, color: C.esp, fields: [['Protocolo', 'ESP'], ['Agrega', 'sello y relleno']], note: 'Datos que permiten descifrar y comprobar que nadie alteró nada.' }, ...inner]
}

/** opened: se mira con la llave que lo descifra. */
export function layersOf(t: Trip, opened = false): Layer[] {
  const link = linkOf(t)
  const pcIp = t.who === 'gestion' ? '192.168.20.21' : '192.168.10.21'

  if (t.kind === 'radius' || t.kind === 'accept') {
    const ask = t.kind === 'radius'
    const [a, b] = ask ? ['192.168.30.1', '192.168.30.10'] : ['192.168.30.10', '192.168.30.1']
    return [...link, ip(a, b, 'UDP', 'El router y el servidor de identidad hablan entre ellos, dentro de la oficina.', ask ? 255 : 128), udp(1645),
      ask
        ? { id: 'data', name: 'RADIUS', color: C.data, fields: [['Pregunta', 'Access-Request'], ['Usuario', mail[t.who]], ['Contraseña', 'oculta']], note: 'El router pregunta si puede dejar entrar a esta persona. La contraseña no viaja a la vista.' }
        : { id: 'data', name: 'RADIUS', color: C.ok, fields: [['Respuesta', 'Access-Accept'], ['Rol', t.who === 'gestion' ? 'gestión' : 'desarrollo']], note: 'El correo existe, la contraseña coincide y ya se sabe a qué puede entrar.' }]
  }
  if (t.kind === 'ike') {
    const home = t.from === 'casa'
    return [...link, ip(home ? '192.168.1.10' : pcIp, home ? OFFICE : '192.168.10.1', 'UDP', 'Va a la puerta de la empresa.', 128), udp(500),
      { id: 'data', name: 'Credenciales', color: C.esp, sealed: true, fields: [['Protocolo', 'ISAKMP'], ['Contenido', 'cifrado']], note: 'Aquí van el correo y la contraseña, ya protegidos.' }]
  }
  if (t.kind === 'icmp') {
    const inside = t.hop === 'lan' || t.hop === 'fw'
    return [...link, ip(inside ? '192.168.10.1' : 'operador', t.hop === 'fw' ? vpnIp[t.who] : inside ? pcIp : t.from === 'casa' ? HOME : CLIENT, 'ICMP', 'Vuelve a quien envió el paquete original.'),
      { id: 'data', name: 'ICMP', bytes: 36, color: C.bad, fields: [['Tipo', '3'], ['Significa', 'destino inalcanzable']], note: 'Un aviso, no una respuesta: el servidor nunca se enteró. Incluye un pedazo del paquete rechazado.' }]
  }
  if (t.kind === 'sql') {
    const q = 'SELECT * FROM productos;'
    return [...link, ip('10.30.11.10', '10.30.21.10', 'TCP', 'La base solo acepta a la aplicación. No tiene dirección pública.'), tcp(5432, 'base de datos'),
      { id: 'data', name: 'Consulta', bytes: q.length + 6, color: C.data, fields: [['Pide', 'productos']], note: 'La petición del cliente terminó aquí. La página se arma con esta respuesta.' }]
  }

  const secure = t.dest === 'prod' || t.dest === 'ges'
  const afterBalancer = t.hop === 'app'
  const reaches = t.vpn || t.dest === 'prod'
  const name = reaches || t.from === 'oficina' ? host[t.dest] : destIp[t.dest]
  const publicIp = t.from === 'calle' ? CLIENT : t.from === 'casa' ? HOME : OFFICE
  const text = `GET / HTTP/1.1\r\nHost: ${name}\r\n${afterBalancer ? `X-Forwarded-For: ${publicIp}\r\n` : ''}\r\n`
  const message: Layer = {
    id: 'data', name: 'Mensaje', bytes: text.length, color: C.data, fields: [['Pide', 'GET /'], ['A', name], ...(afterBalancer ? [['Quién era', publicIp] as [string, string]] : [])],
    note: 'Lo único que la persona quería enviar. Un navegador real agrega más datos, como el idioma y las cookies.',
  }
  const tls: Layer[] = !secure || afterBalancer ? [message] : opened
    ? [{ id: 'tls', name: 'TLS', bytes: 22, color: C.tls, fields: [['Agrega', 'sello']], note: 'Es el candado del navegador. Comprueba que nadie tocó el mensaje.' }, message]
    : [{ id: 'tls', name: 'TLS', bytes: text.length + 22, color: C.tls, sealed: true, fields: [['Contenido', 'cifrado'], ['Candado', 'https']], note: 'Solo el servidor puede leerlo. En el camino se ve a dónde va, pero no qué dice.' }]
  const port = afterBalancer ? tcp(8080, 'aplicación') : secure ? tcp(443, 'web segura') : tcp(80, 'web')

  if (afterBalancer) return [...link, ip('10.30.1.10', '10.30.11.10', 'TCP', 'El balanceador abrió una conexión nueva hacia un servidor privado. El cliente nunca lo toca directamente.'), port, ...tls]

  if (t.dest === 'prod' || !t.vpn) {
    const local = t.hop === 'lan' || t.hop === 'casa'
    const from = local ? (t.hop === 'lan' ? pcIp : t.from === 'casa' ? '192.168.1.10' : '192.168.1.20') : publicIp
    const note = t.dest !== 'prod' ? (t.from === 'oficina' ? 'Muestra de dónde viene, pero nadie se ha identificado. El firewall lo revisa.' : 'Una dirección privada como destino: internet no sabe llegar hasta ahí.')
      : local ? 'Una dirección privada como origen. El router la cambia por la pública al salir.'
        : 'El router cambió el origen privado por la dirección pública. Así puede volver la respuesta.'
    return [...link, ip(from, destIp[t.dest], 'TCP', note, local ? 128 : undefined), port, ...tls]
  }

  const inner = [ip(vpnIp[t.who], destIp[t.dest], 'TCP', 'Con el correo validado, el equipo recibió una dirección de la empresa ligada a su rol. Con ella se decide a dónde puede llegar.',
    t.hop === 'lan' || t.hop === 'casa' || (t.hop === 'red' && !t.site) ? 128 : t.hop === 'vpn' || t.hop === 'vpc' ? undefined : 127, 'ip', 'IP'), port, ...tls]
  if (t.site) {
    return [...link, ip(OFFICE, AWS_VPN, 'ESP', 'Lo único que ve internet: la oficina habla con AWS.', undefined, 'outer', 'IP exterior'),
      ...esp(inner, opened, 'El paquete completo va encerrado aquí. AWS da dos túneles por conexión: si uno cae, sigue el otro.')]
  }
  if (t.hop === 'lan') {
    return [...link, ip(pcIp, '192.168.10.1', 'ESP', 'Va hasta el router de la empresa, que lo abre y revisa.', 128, 'outer', 'IP exterior'),
      ...esp(inner, opened, 'También dentro de la oficina va cifrado, porque estar en el edificio no basta para entrar.')]
  }
  if (t.hop === 'casa' || t.hop === 'red') {
    return [...link, ip(t.hop === 'casa' ? '192.168.1.10' : HOME, OFFICE, 'UDP', 'La parte visible: alguien habla con la puerta de la empresa.', t.hop === 'casa' ? 128 : undefined, 'outer', 'IP exterior'),
      udp(4500, 'El túnel viaja dentro de UDP para poder atravesar el router de la casa.'), ...esp(inner, opened, 'El paquete completo va encerrado aquí hasta llegar a la oficina.')]
  }
  return [...link, ...inner]
}

export const totalBytes = (layers: Layer[]) => {
  const own = layers.filter((l) => !l.medium)
  return own.every((l) => l.bytes) ? own.reduce((n, l) => n + l.bytes!, 0) : undefined
}

/** Bytes por fila: cada celda dibujada en el paquete es un byte real. */
export const PER_ROW = 8
export const rowsOf = (l: Layer) => (l.medium ? 1 : l.bytes ? Math.ceil(l.bytes / PER_ROW) : 6)
