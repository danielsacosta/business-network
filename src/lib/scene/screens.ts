export type G = CanvasRenderingContext2D
type S = (string | number)[]
export const type = (g: G, size: number, weight = 500) => { g.font = `${weight} ${size}px 'Archivo Variable', sans-serif` }
export function box(g: G, x: number, y: number, w: number, h: number, r: number | number[], fill: string | CanvasGradient) {
  g.fillStyle = fill
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}
export function text(g: G, s: string, x: number, y: number, size: number, fill: string, weight = 500, align: CanvasTextAlign = 'left') {
  type(g, size, weight)
  g.fillStyle = fill
  g.textAlign = align
  g.fillText(s, x, y)
  g.textAlign = 'left'
}
export function stroke(g: G, color: string, width: number, path: (g: G) => void) {
  g.strokeStyle = color
  g.lineWidth = width
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  path(g)
  g.stroke()
}

interface Tab { title: string; url: string; typing?: boolean; loading?: boolean; suggest?: string; secure?: boolean }
/** Ventana de navegador con sus piezas de siempre. Devuelve dónde empieza la página. */
function browser(g: G, x: number, y: number, w: number, h: number, o: Tab) {
  g.textBaseline = 'middle'
  box(g, x, y, w, h, 16, '#1f2329')
  ;['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 28 + i * 26, y + 31, 8.5, 0, 7); g.fill() })
  box(g, x + 116, y + 12, 330, 50, [12, 12, 0, 0], '#343a43')
  if (o.loading) stroke(g, '#7fb6ff', 4, (k) => k.arc(x + 146, y + 37, 10, -1.4, 2.4))
  else { box(g, x + 136, y + 27, 20, 20, 5, o.title === 'Pestaña nueva' ? '#7b8593' : '#ffb04a') }
  text(g, o.title, x + 170, y + 38, 21, '#e8ecf1')
  stroke(g, '#a4acb7', 2.5, (k) => { k.moveTo(x + 418, y + 32); k.lineTo(x + 428, y + 42); k.moveTo(x + 428, y + 32); k.lineTo(x + 418, y + 42) })
  stroke(g, '#a4acb7', 2.5, (k) => { k.moveTo(x + 472, y + 37); k.lineTo(x + 490, y + 37); k.moveTo(x + 481, y + 28); k.lineTo(x + 481, y + 46) })
  g.fillStyle = '#343a43'
  g.fillRect(x, y + 62, w, 78)
  const by = y + 101
  stroke(g, '#dfe4ea', 3.5, (k) => { k.moveTo(x + 50, by); k.lineTo(x + 28, by); k.moveTo(x + 38, by - 10); k.lineTo(x + 28, by); k.lineTo(x + 38, by + 10) })
  stroke(g, '#737c88', 3.5, (k) => { k.moveTo(x + 84, by); k.lineTo(x + 106, by); k.moveTo(x + 96, by - 10); k.lineTo(x + 106, by); k.lineTo(x + 96, by + 10) })
  if (o.loading) stroke(g, '#dfe4ea', 3.5, (k) => { k.moveTo(x + 144, by - 9); k.lineTo(x + 162, by + 9); k.moveTo(x + 162, by - 9); k.lineTo(x + 144, by + 9) })
  else stroke(g, '#dfe4ea', 3.5, (k) => { k.arc(x + 153, by, 10, -0.5, 4.6); k.moveTo(x + 162, by - 15); k.lineTo(x + 162, by - 5); k.lineTo(x + 152, by - 5) })
  const ox = x + 190, ow = w - 330
  box(g, ox, by - 28, ow, 56, 28, '#1b1f25')
  if (o.typing) stroke(g, '#7fb6ff', 3, (k) => k.roundRect(ox, by - 28, ow, 56, 28))
  if (o.secure) { box(g, ox + 24, by - 4, 18, 14, 3, '#c5ccd5'); stroke(g, '#c5ccd5', 3, (k) => k.arc(ox + 33, by - 5, 6, Math.PI, 0)) }
  else stroke(g, '#9aa3ae', 3, (k) => { k.arc(ox + 32, by - 2, 8, 0, 7); k.moveTo(ox + 38, by + 5); k.lineTo(ox + 44, by + 11) })
  if (o.url) text(g, o.url, ox + 62, by + 1, 31, '#f5f7fa', 480)
  else text(g, 'Busca o escribe una dirección', ox + 62, by + 1, 27, '#8d96a2')
  if (o.typing) { type(g, 31, 480); g.fillStyle = '#7fb6ff'; g.fillRect(ox + 64 + (o.url ? g.measureText(o.url).width : 0), by - 17, 3, 34) }
  stroke(g, '#c5ccd5', 3, (k) => { const s = x + w - 116; for (let i = 0; i < 11; i++) { const r = i % 2 ? 6 : 13, a = -Math.PI / 2 + (i * Math.PI) / 5; k.lineTo(s + Math.cos(a) * r, by + Math.sin(a) * r) } })
  g.fillStyle = '#6a8fd8'; g.beginPath(); g.arc(x + w - 66, by, 16, 0, 7); g.fill()
  for (const d of [-9, 0, 9]) { g.fillStyle = '#c5ccd5'; g.beginPath(); g.arc(x + w - 26, by + d, 3, 0, 7); g.fill() }
  const top = y + 140
  g.save()
  g.beginPath(); g.roundRect(x, top, w, h - 140, [0, 0, 16, 16]); g.clip()
  g.fillStyle = '#14171b'
  g.fillRect(x, top, w, h - 140)
  return { x, y: top, w, h: h - 140, end: () => {
    g.restore()
    if (o.typing && o.suggest && o.url.length > 1) {
      box(g, ox, by + 34, ow, 128, 20, '#2a3038')
      box(g, ox + 10, by + 44, ow - 20, 52, 12, '#3b434e')
      stroke(g, '#c5ccd5', 3, (k) => k.arc(ox + 34, by + 70, 9, 0, 7))
      text(g, o.suggest, ox + 62, by + 71, 27, '#f5f7fa', 600)
      stroke(g, '#9aa3ae', 3, (k) => { k.arc(ox + 32, by + 126, 8, 0, 7); k.moveTo(ox + 38, by + 133); k.lineTo(ox + 44, by + 139) })
      text(g, `Buscar ${o.url}`, ox + 62, by + 130, 25, '#aab2bd')
    }
  } }
}

function newTab(g: G, p: { x: number; y: number; w: number; h: number }) {
  const cx = p.x + p.w / 2
  box(g, cx - 330, p.y + p.h * 0.3, 660, 66, 33, '#252a31')
  stroke(g, '#9aa3ae', 3, (k) => { k.arc(cx - 296, p.y + p.h * 0.3 + 31, 9, 0, 7); k.moveTo(cx - 289, p.y + p.h * 0.3 + 38); k.lineTo(cx - 282, p.y + p.h * 0.3 + 45) })
  text(g, 'Buscar en la web', cx - 262, p.y + p.h * 0.3 + 34, 25, '#8d96a2')
  ;['Correo', 'Calendario', 'Mapas', 'Noticias', 'Música'].forEach((n, i) => {
    const x = cx - 264 + i * 132, y = p.y + p.h * 0.3 + 140
    g.fillStyle = '#252a31'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill()
    box(g, x - 13, y - 13, 26, 26, 8, ['#ff7a59', '#6a8fd8', '#46b98a', '#c9d2dc', '#c77dff'][i])
    text(g, n, x, y + 58, 20, '#c5ccd5', 500, 'center')
  })
}

/** La página del producto. DEV es la misma, con marca de prueba. */
function shop(g: G, p: { x: number; y: number; w: number; h: number }, dev: boolean) {
  g.fillStyle = '#171310'
  g.fillRect(p.x, p.y, p.w, p.h)
  let y = p.y
  if (dev) {
    g.fillStyle = '#ffb04a'
    g.fillRect(p.x, y, p.w, 46)
    text(g, 'DEV: versión en construcción, datos de prueba', p.x + p.w / 2, y + 24, 24, '#2a1700', 650, 'center')
    y += 46
  }
  text(g, 'Empresa', p.x + 48, y + 46, 34, '#fff', 760)
  ;['Sala', 'Cocina', 'Oficina', 'Ofertas'].forEach((n, i) => text(g, n, p.x + 330 + i * 130, y + 46, 23, '#cfc5ba'))
  box(g, p.x + p.w - 200, y + 20, 152, 50, 25, '#f2efe9')
  text(g, 'Carrito', p.x + p.w - 124, y + 46, 23, '#171310', 650, 'center')
  const hero = g.createLinearGradient(p.x, 0, p.x + p.w, 0)
  hero.addColorStop(0, '#7a3a22')
  hero.addColorStop(1, '#d08a4a')
  box(g, p.x + 48, y + 92, p.w - 96, 210, 18, hero)
  text(g, 'Lámparas hechas a mano', p.x + 92, y + 170, 50, '#fff', 720)
  text(g, 'Envío a todo el país', p.x + 92, y + 230, 27, '#ffe9d2')
  stroke(g, '#2b1408', 9, (k) => { k.moveTo(p.x + p.w - 240, y + 284); k.lineTo(p.x + p.w - 240, y + 180) })
  g.fillStyle = '#ffe2ae'; g.beginPath(); g.moveTo(p.x + p.w - 290, y + 196); g.lineTo(p.x + p.w - 264, y + 122); g.lineTo(p.x + p.w - 216, y + 122); g.lineTo(p.x + p.w - 190, y + 196); g.fill()
  const cw = (p.w - 96 - 60) / 4
  ;['Roble', 'Barro', 'Cobre', 'Lino'].forEach((n, i) => {
    const x = p.x + 48 + i * (cw + 20), cy = y + 324
    box(g, x, cy, cw, 230, 14, '#241d18')
    box(g, x, cy, cw, 128, [14, 14, 0, 0], ['#a5784c', '#a9553a', '#b9713c', '#b8ab94'][i])
    g.fillStyle = 'rgba(255,240,210,.85)'; g.beginPath(); g.arc(x + cw / 2, cy + 64, 32, 0, 7); g.fill()
    text(g, n, x + 20, cy + 160, 24, '#fff', 600)
    text(g, ['$ 189.000', '$ 142.000', '$ 230.000', '$ 118.000'][i], x + 20, cy + 194, 22, '#cfc5ba')
  })
}

function failed(g: G, p: { x: number; y: number; w: number; h: number }, host: string) {
  const x = p.x + p.w * 0.22, y = p.y + p.h * 0.2
  stroke(g, '#aab2bd', 5, (k) => { k.moveTo(x, y); k.lineTo(x + 44, y); k.lineTo(x + 64, y + 20); k.lineTo(x + 64, y + 78); k.lineTo(x, y + 78); k.closePath(); k.moveTo(x + 18, y + 62); k.quadraticCurveTo(x + 32, y + 46, x + 46, y + 62) })
  g.fillStyle = '#aab2bd'; g.fillRect(x + 17, y + 32, 7, 7); g.fillRect(x + 40, y + 32, 7, 7)
  text(g, 'No se puede acceder a este sitio', x, y + 134, 38, '#f0f3f6', 560)
  text(g, `${host} no está disponible desde esta red.`, x, y + 186, 25, '#aab2bd')
  text(g, 'ERR_ADDRESS_UNREACHABLE', x, y + 236, 21, '#808995')
  box(g, x, y + 276, 190, 54, 27, '#8ab4f8')
  text(g, 'Volver a cargar', x + 95, y + 304, 22, '#0d2440', 620, 'center')
}

function desktop(g: G, w: number, h: number, a: string, b: string) {
  const back = g.createLinearGradient(0, 0, w, h)
  back.addColorStop(0, a)
  back.addColorStop(1, b)
  g.fillStyle = back
  g.fillRect(0, 0, w, h)
}

/** Portátil de quien compra. fase: 0 escribe, 1 carga, 2 página */
export function drawBuyer(g: G, w: number, h: number, [url, phase]: S) {
  desktop(g, w, h, '#24435c', '#0b1722')
  const p = browser(g, 0, 0, w, h, { title: phase === 2 ? 'Empresa' : 'Pestaña nueva', url: String(url), typing: phase === 0, loading: phase === 1, secure: phase === 2, suggest: 'www.empresa.com' })
  if (phase === 2) shop(g, p, false)
  else newTab(g, p)
  p.end()
}

/** Inicio de sesión de la VPN */
function login(g: G, x: number, y: number, mail: string, dots: number, phase: number) {
  g.save()
  g.shadowColor = 'rgba(0,0,0,.6)'
  g.shadowBlur = 50
  box(g, x, y, 640, 500, 24, '#1a1828')
  g.restore()
  g.textBaseline = 'middle'
  text(g, 'VPN Red empresarial', x + 44, y + 66, 38, '#fff', 680)
  if (phase === 2) {
    g.fillStyle = '#5fe39a'; g.beginPath(); g.arc(x + 320, y + 240, 74, 0, 7); g.fill()
    stroke(g, '#0c2a1a', 16, (k) => { k.moveTo(x + 288, y + 243); k.lineTo(x + 313, y + 268); k.lineTo(x + 355, y + 212) })
    text(g, 'Conexión segura activa', x + 320, y + 374, 34, '#fff', 620, 'center')
    text(g, mail, x + 320, y + 422, 26, '#aaa4c8', 500, 'center')
    return
  }
  text(g, 'Correo de la empresa', x + 44, y + 128, 23, '#aaa4c8')
  box(g, x + 44, y + 150, 552, 72, 12, '#2b2840')
  text(g, mail, x + 68, y + 187, 33, '#fff')
  text(g, 'Contraseña', x + 44, y + 256, 23, '#aaa4c8')
  box(g, x + 44, y + 278, 552, 72, 12, '#2b2840')
  for (let i = 0; i < dots; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 76 + i * 26, y + 314, 7.5, 0, 7); g.fill() }
  box(g, x + 44, y + 390, 552, 74, 12, phase === 1 ? '#5a4fc0' : '#8b7bff')
  text(g, phase === 1 ? 'Verificando' : 'Entrar', x + 320, y + 428, 32, '#fff', 660, 'center')
}

/** PC de desarrollo. fase: 0 escribe, 1 carga, 2 error, 3 DEV abierto. vpn: 0 oculta, 1 formulario, 2 verificando, 3 activa */
export function drawDev(g: G, w: number, h: number, [url, phase, vpn, mail, dots]: S) {
  desktop(g, w, h, '#16304a', '#0a1420')
  const p = browser(g, 40, 34, w - 80, h - 68, {
    title: phase === 0 ? 'Pestaña nueva' : phase === 3 ? 'Empresa (DEV)' : 'dev.empresa.com', url: String(url), typing: phase === 0, loading: phase === 1, suggest: 'dev.empresa.com',
  })
  if (phase === 2) failed(g, p, 'dev.empresa.com')
  else if (phase === 3) shop(g, p, true)
  else newTab(g, p)
  p.end()
  if (Number(vpn) > 0) login(g, w / 2 - 320, h / 2 - 220, String(mail), Number(dots), Number(vpn) - 1)
}

export function drawRemote(g: G, w: number, h: number, [mail, dots, phase]: S) {
  desktop(g, w, h, '#2b2350', '#0e0c1c')
  login(g, w / 2 - 320, h / 2 - 250, String(mail), Number(dots), Number(phase))
}

/** PC de gestión: la nómina vive en el servidor de la oficina. */
export function drawPayroll(g: G, w: number, h: number, [phase]: S) {
  desktop(g, w, h, '#1d3a34', '#0a1613')
  const p = browser(g, 40, 34, w - 80, h - 68, { title: 'Nómina', url: 'nomina.empresa.com', secure: true, loading: phase === 0 })
  text(g, 'Nómina de diciembre', p.x + 60, p.y + 66, 42, '#fff', 700)
  box(g, p.x + p.w - 330, p.y + 40, 270, 52, 26, '#1f4d3a')
  text(g, 'En la oficina', p.x + p.w - 195, p.y + 67, 24, '#8ff0bd', 620, 'center')
  const cols = [p.x + 60, p.x + p.w * 0.36, p.x + p.w * 0.62, p.x + p.w * 0.82]
  ;['Persona', 'Contrato', 'Salario', 'Estado'].forEach((n, i) => text(g, n, cols[i], p.y + 142, 23, '#97a19c'))
  for (let i = 0; i < 6; i++) {
    const y = p.y + 196 + i * 62
    g.fillStyle = '#262c30'
    g.fillRect(p.x + 60, y - 32, p.w - 120, 2)
    box(g, cols[0], y - 14, 170 + ((i * 47) % 90), 28, 6, '#3a434a')
    text(g, i % 3 ? 'Indefinido' : 'Obra', cols[1], y + 1, 25, '#dfe5e2')
    box(g, cols[2], y - 14, 150, 28, 6, '#3a434a')
    g.fillStyle = '#5fe39a'; g.beginPath(); g.arc(cols[3] + 8, y, 8, 0, 7); g.fill()
    text(g, 'Lista', cols[3] + 30, y + 1, 25, '#dfe5e2')
  }
  p.end()
}
