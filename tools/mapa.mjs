// Recorta las costas y fronteras reales (Natural Earth) a la zona del viaje.
import fs from 'node:fs'
import { feature, mesh } from 'topojson-client'
const B = [-102, -10, -53, 50]
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../node_modules/world-atlas/${f}`, import.meta.url)))
const land = read('land-50m.json'), countries = read('countries-50m.json')
const cut = ([x, y]) => [+Math.min(B[2], Math.max(B[0], x)).toFixed(2), +Math.min(B[3], Math.max(B[1], y)).toFixed(2)]
const slim = (ring) => ring.map(cut).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1])
const touches = (ring) => ring.some(([x, y]) => x > B[0] && x < B[2] && y > B[1] && y < B[3])
const f = feature(land, land.objects.land)
const polys = (f.features ?? [f]).flatMap((q) => (q.geometry.type === 'Polygon' ? [q.geometry.coordinates] : q.geometry.coordinates))
const rings = polys.flat().filter(touches).map(slim).filter((r) => r.length > 3)
const lines = mesh(countries, countries.objects.countries, (a, b) => a !== b).coordinates.filter(touches).map(slim).filter((r) => r.length > 1)
fs.writeFileSync(new URL('../src/lib/scene/mapa.json', import.meta.url), JSON.stringify({ rings, lines }))
console.log(rings.length, lines.length)
