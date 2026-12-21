// Lugares y trazados del viaje, en latitud y longitud. El trazado del cable es aproximado:
// se conocen sus puntos de amarre y su longitud (CFX-1, unos 2.400 km), no el recorrido exacto.
export type LatLon = [number, number]
export const spots = {
  cali: [3.45, -76.53], medellin: [6.24, -75.57], bogota: [4.71, -74.07], cartagena: [10.39, -75.51],
  florida: [26.36, -80.07], virginia: [39.04, -77.49],
} satisfies Record<string, LatLon>

export type GeoCurve = 'gCli' | 'gAna' | 'gAnaN' | 'gOfi' | 'gMar' | 'gNorte'
export const routes: Record<GeoCurve, LatLon[]> = {
  gCli: [spots.cali, [4.8, -75.75], spots.medellin, [8.75, -75.88], spots.cartagena],
  gAna: [spots.medellin, [5.6, -74.9], spots.bogota],
  gAnaN: [spots.medellin, [8.75, -75.88], spots.cartagena],
  gOfi: [spots.bogota, [5.7, -74.75], [7.06, -73.9], [9.2, -74.75], spots.cartagena],
  gMar: [spots.cartagena, [13.4, -76.1], [16.6, -75.7], [18.7, -74.9], [20.3, -73.75], [22.6, -73.6], [25.4, -75.6], [27.1, -77.9], spots.florida],
  gNorte: [spots.florida, [28.54, -81.38], [30.33, -81.66], [33.75, -84.39], [35.23, -80.84], [37.54, -77.44], spots.virginia],
}
const rad = Math.PI / 180
const between = ([a, b]: LatLon, [c, d]: LatLon) => {
  const h = Math.sin(((c - a) * rad) / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
const length = (r: LatLon[]) => r.slice(1).reduce((n, p, i) => n + between(r[i], p), 0)
export const km: Record<GeoCurve, number> = Object.fromEntries(
  Object.entries(routes).map(([k, r]) => [k, k === 'gMar' ? 2400 : length(r)]),
) as Record<GeoCurve, number>
/** En la fibra la luz recorre unos 200 km por milisegundo. */
export const KM_PER_MS = 200
