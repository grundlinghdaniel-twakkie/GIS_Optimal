// Live map behind the landing hero — the actual product, not a screenshot.
// Non-interactive, gently drifting camera over Brisbane with the same scored
// sites the analyser produces (dogfoods the scoring engine).

import { useEffect, useMemo, useRef } from 'react'
import Map, { Marker } from 'react-map-gl/maplibre'
import type { MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { analyzeArea } from '../lib/scoring'
import { scoreColor } from '../lib/sites'

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const BRISBANE = { lat: -27.4698, lng: 153.0251 }

export default function HeroMap() {
  const mapRef = useRef<MapRef>(null)
  const sites = useMemo(() => analyzeArea(BRISBANE.lat, BRISBANE.lng, 'takeaway', 'Brisbane').sites, [])

  // Slow camera drift — subtle life without stealing attention
  useEffect(() => {
    let raf = 0
    let bearing = -12
    const tick = () => {
      bearing += 0.008
      mapRef.current?.jumpTo({ bearing })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="absolute inset-0" aria-hidden="true">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: BRISBANE.lng,
          latitude: BRISBANE.lat,
          zoom: 12.4,
          pitch: 55,
          bearing: -12,
        }}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        interactive={false}
        attributionControl={false}
      >
        {sites.map(site => (
          <Marker key={site.id} longitude={site.lng} latitude={site.lat} anchor="center">
            <div className="relative">
              <div
                className="w-3.5 h-3.5 rounded-full animate-site-pulse"
                style={{ backgroundColor: scoreColor(site.score), boxShadow: `0 0 18px 4px ${scoreColor(site.score)}66` }}
              />
            </div>
          </Marker>
        ))}
      </Map>
      {/* Legibility gradients — dark on the left where the copy sits, map visible on the right */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-transparent to-slate-950" />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/55 to-transparent" />
    </div>
  )
}
