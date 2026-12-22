// La red tal como está montada en Packet Tracer (public/red-empresarial.pkt): equipos, puertos, cables y direcciones.
export type DeviceId = 'pc1' | 'pc2' | 'swo' | 'srv' | 're' | 'inet' | 'swr' | 'ana' | 'carlos' | 'rn' | 'swn' | 'dev' | 'stg'
export type Port = { name: string; ip?: string; to?: DeviceId; note?: string }
export interface Device { name: string; model: string; what: string; ports: Port[] }

export const devices: Record<DeviceId, Device> = {
  pc1: { name: 'PC-OFICINA-1', model: 'PC-PT', what: 'Un puesto de la oficina.', ports: [{ name: 'Fa0', ip: '192.168.10.21', to: 'swo' }] },
  pc2: { name: 'PC-OFICINA-2', model: 'PC-PT', what: 'El otro puesto de la oficina.', ports: [{ name: 'Fa0', ip: '192.168.10.22', to: 'swo' }] },
  swo: { name: 'SW-OFICINA', model: '2960-24TT', what: 'Junta la oficina y separa a la gente (VLAN 10) del servidor (VLAN 30).', ports: [
    { name: 'Fa0/1', to: 're', note: 'troncal' }, { name: 'Fa0/2', to: 'pc1', note: 'VLAN 10' }, { name: 'Fa0/3', to: 'pc2', note: 'VLAN 10' }, { name: 'Fa0/4', to: 'srv', note: 'VLAN 30' }] },
  srv: { name: 'SRV-LOCAL', model: 'Server-PT', what: 'Guarda los correos de la empresa y decide quién entra a la VPN. También es la intranet.', ports: [{ name: 'Fa0', ip: '192.168.30.10', to: 'swo' }] },
  re: { name: 'R-EMPRESA', model: '2811 con NM-2FE2W', what: 'La puerta de la empresa. Aquí empieza y termina la VPN.', ports: [
    { name: 'Fa0/0', ip: '203.0.113.2/30', to: 'inet' }, { name: 'Fa0/1', ip: '10.255.0.1/30', to: 'rn' }, { name: 'Fa1/0', ip: '192.168.10.1/24', to: 'swo' }, { name: 'Fa1/0.30', ip: '192.168.30.1/24', to: 'swo' }] },
  inet: { name: 'INTERNET', model: '2911', what: 'Hace de internet. No conoce ninguna dirección privada de la empresa.', ports: [{ name: 'G0/0', ip: '203.0.113.1/30', to: 're' }, { name: 'G0/1', ip: '198.51.100.1/24', to: 'swr' }] },
  swr: { name: 'SW-REMOTOS', model: '2960-24TT', what: 'Conecta a quienes trabajan desde la casa.', ports: [{ name: 'Fa0/1', to: 'inet' }, { name: 'Fa0/2', to: 'ana' }, { name: 'Fa0/3', to: 'carlos' }] },
  ana: { name: 'REMOTO-ANA', model: 'Laptop-PT', what: 'Trabaja desde la casa con ana@empresa.com.', ports: [{ name: 'Fa0', ip: '198.51.100.10', to: 'swr' }] },
  carlos: { name: 'REMOTO-CARLOS', model: 'Laptop-PT', what: 'Trabaja desde la casa con carlos@empresa.com.', ports: [{ name: 'Fa0', ip: '198.51.100.11', to: 'swr' }] },
  rn: { name: 'R-NUBE', model: '2911', what: 'Cuida DEV y STAGING con la lista SOLO-EMPRESA: pasa la VPN y el mini servidor, nadie más.', ports: [
    { name: 'G0/0', ip: '10.255.0.2/30', to: 're' }, { name: 'G0/1.10', ip: '10.20.10.1/24', to: 'swn' }, { name: 'G0/1.20', ip: '10.20.20.1/24', to: 'swn' }] },
  swn: { name: 'SW-NUBE', model: '2960-24TT', what: 'Reparte la nube en dos redes que no se ven entre ellas.', ports: [{ name: 'Fa0/1', to: 'rn', note: 'troncal' }, { name: 'Fa0/2', to: 'dev', note: 'VLAN 10' }, { name: 'Fa0/3', to: 'stg', note: 'VLAN 20' }] },
  dev: { name: 'SRV-DEV', model: 'Server-PT', what: 'dev.empresa.com, donde se construye.', ports: [{ name: 'Fa0', ip: '10.20.10.10', to: 'swn' }] },
  stg: { name: 'SRV-STAGING', model: 'Server-PT', what: 'staging.empresa.com, donde se prueba antes de publicar.', ports: [{ name: 'Fa0', ip: '10.20.20.10', to: 'swn' }] },
}

export type LinkId = 'pc1' | 'pc2' | 'srv' | 'core' | 'wan' | 'priv' | 'rem' | 'ana' | 'carlos' | 'trunk' | 'dev' | 'stg'
/** Cada cable, de equipo a equipo. Los cruzados se dibujan a rayas, como en Packet Tracer. */
export const links: Record<LinkId, { a: DeviceId; b: DeviceId; cross?: boolean }> = {
  pc1: { a: 'pc1', b: 'swo' }, pc2: { a: 'pc2', b: 'swo' }, srv: { a: 'srv', b: 'swo' }, core: { a: 'swo', b: 're' },
  wan: { a: 're', b: 'inet', cross: true }, priv: { a: 're', b: 'rn', cross: true }, rem: { a: 'inet', b: 'swr' },
  ana: { a: 'ana', b: 'swr' }, carlos: { a: 'carlos', b: 'swr' }, trunk: { a: 'rn', b: 'swn' }, dev: { a: 'dev', b: 'swn' }, stg: { a: 'stg', b: 'swn' },
}

export type Who = 'pc1' | 'ana' | 'carlos'
export type Dest = 'dev' | 'stg' | 'srv'
export interface Answer { ok: boolean; says: string; path: DeviceId[]; cause: 'vpn' | 'dest' }
/** Lo mismo que respondió la red al probarla en Packet Tracer. */
export function ask(who: Who, dest: Dest, vpn: boolean): Answer {
  const name = { dev: 'DEV', stg: 'STAGING', srv: 'La intranet' }[dest]
  const start: DeviceId[] = who === 'pc1' ? ['pc1', 'swo', 're'] : [who, 'swr', 'inet']
  if (who !== 'pc1' && !vpn) return { ok: false, says: 'Internet no conoce esa dirección', path: start, cause: 'vpn' }
  const door: DeviceId[] = who === 'pc1' ? start : [...start, 're']
  if (dest === 'srv') return { ok: true, says: `${name} respondió`, path: [...door, 'swo', 'srv'], cause: 'dest' }
  if (!vpn) return { ok: false, says: 'Falta entrar a la VPN', path: [...door, 'rn'], cause: 'vpn' }
  return { ok: true, says: `${name} respondió`, path: [...door, 'rn', 'swn', dest], cause: 'dest' }
}
