// Tableros de AWS: cada regla que revisa el paquete, y lo que queda registrado.
import { box, stroke, text, type G } from './screens'

type S = (string | number)[]
const INK = '#eef3f8', SOFT = '#9fb0c2', OK = '#4df09a', WARN = '#ffb13d', BAD = '#ff6a5e'
function fit(g: G, s: string, x: number, y: number, size: number, fill: string, weight: number, max: number) {
  g.font = `${weight} ${size}px 'Archivo Variable', sans-serif`
  text(g, s, x, y, Math.min(size, (size * max) / g.measureText(s).width), fill, weight)
}
function base(g: G, w: number, h: number, title: string) {
  g.textBaseline = 'middle'
  g.fillStyle = '#0a0f15'
  g.fillRect(0, 0, w, h)
  fit(g, title, 56, 84, 74, INK, 720, w - 112)
}

/** Estado de cada fila: 0 sin revisar, 1 cumple, 2 no aplica o cerrado. */
export function drawRules(g: G, w: number, h: number, s: S) {
  const [title, ...rows] = s as string[], n = rows.length / 3, top = 158, gap = 16, rh = (h - top - 36 - gap * (n - 1)) / n
  base(g, w, h, title)
  for (let i = 0; i < n; i++) {
    const [k, v, st] = [rows[i * 3], rows[i * 3 + 1], Number(rows[i * 3 + 2])], y = top + i * (rh + gap), cy = y + rh / 2, r = w - 116
    box(g, 36, y, w - 72, rh, 20, st === 1 ? '#0f3325' : st === 2 ? '#331a1b' : '#161e28')
    fit(g, k, 72, cy - rh * 0.23, Math.min(44, rh * 0.32), st === 1 ? '#9fe8c2' : SOFT, 560, w - 270)
    fit(g, v, 72, cy + rh * 0.17, Math.min(66, rh * 0.45), INK, 680, w - 270)
    if (st === 1) stroke(g, OK, 13, (c) => { c.moveTo(r - 30, cy); c.lineTo(r - 7, cy + 24); c.lineTo(r + 34, cy - 26) })
    else if (st === 2) stroke(g, BAD, 13, (c) => { c.moveTo(r - 22, cy - 22); c.lineTo(r + 22, cy + 22); c.moveTo(r + 22, cy - 22); c.lineTo(r - 22, cy + 22) })
    else stroke(g, '#3b4a5b', 7, (c) => c.arc(r, cy, 25, 0, 7))
  }
}

/** Uso de procesador y número de servidores. k va de 0 a 20. */
export function drawMetrics(g: G, w: number, h: number, s: S) {
  const k = Number(s[0]) / 20, l = 60, r = w - 60, t = 250, b = h - 70, Y = (v: number) => b - (b - t) * (v / 100)
  base(g, w, h, 'CloudWatch')
  text(g, 'Procesador de la aplicación', 56, 166, 44, SOFT, 540)
  for (const v of [0, 50, 100]) stroke(g, '#1c2733', 3, (c) => { c.moveTo(l, Y(v)); c.lineTo(r, Y(v)) })
  g.setLineDash([18, 14])
  stroke(g, WARN, 5, (c) => { c.moveTo(l, Y(70)); c.lineTo(r, Y(70)) })
  g.setLineDash([])
  text(g, 'Alarma, 70 %', l, Y(70) - 34, 38, WARN, 620)
  const at = (x: number) => 34 + 5 * Math.sin(x * 19) + 3 * Math.sin(x * 47) + 50 * Math.exp(-(((x - 0.6) / 0.17) ** 2)) - 4 * x
  stroke(g, k > 0.5 && k < 0.72 ? WARN : '#5ab6ff', 9, (c) => { for (let i = 0; i <= 120 * k; i++) { const x = i / 120; c.lineTo(l + (r - l) * x, Y(at(x))) } })
  text(g, k > 0.62 ? '3 servidores' : '2 servidores', r, 88, 56, k > 0.62 ? OK : INK, 700, 'right')
}

/** Registros de flujo: quién habló con quién y qué se decidió. */
export function drawFlow(g: G, w: number, h: number, s: S) {
  const lines: [string, string, string, boolean][] = [
    ['192.0.2.120', '10.30.1.10', '443', true], ['10.30.1.10', '10.30.11.10', '8080', true],
    ['10.30.11.10', '10.30.21.10', '5432', true], ['203.0.113.99', '10.30.1.10', '22', false],
  ]
  base(g, w, h, 'VPC Flow Logs')
  for (const [i, c] of ['Origen', 'Destino', 'Puerto', 'Decisión'].entries()) text(g, c, [56, 420, 780, 960][i], 178, 40, SOFT, 540)
  const rh = (h - 230) / 4
  lines.slice(0, Number(s[0])).forEach(([a, b, p, ok], i) => {
    const y = 220 + i * rh
    box(g, 36, y, w - 72, rh - 16, 16, '#141c26')
    const cy = y + (rh - 16) / 2
    text(g, a, 56, cy, 50, INK, 600); text(g, b, 420, cy, 50, INK, 600); text(g, p, 780, cy, 50, INK, 600)
    text(g, ok ? 'ACCEPT' : 'REJECT', 960, cy, 50, ok ? OK : BAD, 720)
  })
}

/** CloudTrail no ve paquetes: anota órdenes dadas a la cuenta. */
export function drawTrail(g: G, w: number, h: number, s: S) {
  const rows: [string, string][] = [['GetSecretValue', 'la aplicación, al arrancar'], ['RunInstances', 'Auto Scaling'], ['RegisterTargets', 'Auto Scaling']]
  base(g, w, h, 'CloudTrail')
  text(g, 'Órdenes dadas a la cuenta', 56, 166, 44, SOFT, 540)
  const rh = (h - 230) / 3
  rows.slice(0, Number(s[0])).forEach(([a, b], i) => {
    const y = 214 + i * rh
    box(g, 36, y, w - 72, rh - 16, 16, '#141c26')
    text(g, a, 64, y + rh * 0.3, 58, INK, 700)
    text(g, b, 64, y + rh * 0.62, 44, SOFT, 540)
  })
}
