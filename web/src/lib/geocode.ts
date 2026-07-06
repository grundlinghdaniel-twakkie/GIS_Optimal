// Australian suburb/place search via Photon (komoot) — free, CORS-enabled,
// built for keystroke autocomplete. Results constrained to the Australian
// bounding box and filtered to AU country code.

export interface PlaceResult {
  label: string
  region: string // state + postcode context line
  lat: number
  lng: number
}

const PHOTON = 'https://photon.komoot.io/api/'
// Australia incl. Tasmania
const AU_BBOX = '112.5,-44.2,154.1,-9.9'

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: {
    name?: string
    city?: string
    state?: string
    postcode?: string
    countrycode?: string
    osm_value?: string
  }
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  if (query.trim().length < 2) return []
  const url = `${PHOTON}?q=${encodeURIComponent(query)}&bbox=${AU_BBOX}&limit=8&lang=en`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Geocoder error ${res.status}`)
  const data = (await res.json()) as { features: PhotonFeature[] }

  const seen = new Set<string>()
  const results: PlaceResult[] = []
  for (const f of data.features) {
    const p = f.properties
    if (p.countrycode && p.countrycode !== 'AU') continue
    const name = p.name ?? p.city
    if (!name) continue
    const region = [p.city && p.city !== name ? p.city : null, p.state, p.postcode]
      .filter(Boolean)
      .join(', ')
    const key = `${name}|${region}`
    if (seen.has(key)) continue
    seen.add(key)
    results.push({
      label: name,
      region,
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
    })
  }
  return results
}
