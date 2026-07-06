# Cartolith — Product Spec & Build Checklist
*Living document. Check items off as they ship. Last updated: 2026-07-06*

## Positioning

**Cartolith** — fuel site selection intelligence for Australia.
The Placer.ai of the AU market, but focused, affordable, and built on open
Australian data (ABS Census, state traffic counts) instead of US foot-traffic
panels. First vertical: **fuel stations**. Later: bakery, café, QSR.

**One-liner:** *"Know where to build before you buy the land."*

| | Placer.ai | Cartolith |
|---|---|---|
| Region | US-first | Australia-first |
| Data | Mobile foot traffic panel | ABS Census + state AADT traffic + competitor mapping |
| Price | Enterprise ($$$) | Free analysis → $20 report → consulting |
| Focus | Every retail vertical | Fuel site selection, done deeply |

## Brand

- **Name:** Cartolith (matches repo; "GIS Optimal"/"GEO" template branding is retired)
- **Look:** dark, premium, map-first. Emerald→cyan accent on near-black slate.
- **Voice:** confident, plain-spoken, data-literate. Australian spelling (analyse, optimise).

---

## Milestone 1 — Marvelous front door (this session)

- [x] Spec written (this file)
- [x] Shared lib: `web/src/lib/` — site types, deterministic mock scoring engine
      shaped exactly like the future `GET /api/sites` response, AU geocoder client
- [x] **Landing page rebuilt** to Placer.ai benchmark:
  - [x] Live interactive MapLibre map in the hero (not a screenshot — the actual product)
  - [x] Sticky nav, dark premium theme, AU-focused copy
  - [x] "How it works" — 3 steps
  - [x] Data-sources / methodology section (ABS, AADT — our credibility play)
  - [x] Feature grid rewritten for fuel vertical
  - [x] Pricing (Free / $20 report / Enterprise) restyled
  - [x] CTA + footer, consistent Cartolith brand
- [x] **/analyze rebuilt**:
  - [x] Full-bleed map, floating panels (Placer-style workspace)
  - [x] Real AU suburb search — Photon geocoder, debounced autocomplete, AU bbox filter
  - [x] Scored candidate sites generated around any searched suburb
        (deterministic client engine — same shape as future API, swap-in ready)
  - [x] Ranked results list, score detail panel with criteria bars
  - [x] Paywall modal for $20 report (unchanged business logic)
- [x] **Repo cleanup**: template assets removed, `index.html` title/meta/OG tags,
      README rewritten, App.css deleted
- [x] Verified: `tsc` clean, production build passes, dev server renders

## Milestone 2 — Real data under the map

- [ ] ETL: ABS Census 2021 SA2 population + income → `cartolith.population_areas`
- [ ] ETL: QLD AADT traffic counts → `cartolith.traffic_counts`
- [ ] ETL: competitor fuel stations from OSM Overpass (`amenity=fuel`) → new table
- [ ] API: `GET /api/sites?lat=&lng=&radius=&business=` — GeoJSON, scored in SQL
      (ST_DWithin, KNN). Fastify route in `handlers/`, pg client via `DATABASE_URL`
- [ ] Web: swap `lib/scoring.ts` mock for the API (the seam already exists)
- [ ] Score overlay: heat/hex layer of the whole search area, not just point pins

## Milestone 3 — Monetise & deploy

- [ ] Stripe checkout for the $20 report
- [ ] PDF report generation (server-side)
- [ ] Hosted Postgres (Neon/Supabase/RDS) + `DATABASE_URL` in Lambda env
- [ ] Real domain, Route53, deploy CDK stack
- [ ] Basic analytics (Plausible/PostHog)

## Milestone 4 — Moat

- [ ] Drive-time isochrones (OSRM/Valhalla) instead of radius circles
- [ ] Fuel-specific layers: highway ramps, truck routes, EV-charging gap analysis
- [ ] Portfolio compare (N candidate sites side by side)
- [ ] Saved analyses + accounts (Clerk)
- [ ] NSW/VIC traffic datasets — go national

---

## Engineering conventions

- MapLibre GL JS via `react-map-gl/maplibre` (free, no token, WebGL, vector tiles)
- Basemap: CARTO dark-matter (free CDN style)
- Geocoding: Photon (komoot) — free, CORS, autocomplete; filtered to AU bbox
- All geometries SRID 4326
- The mock scoring engine (`web/src/lib/scoring.ts`) is the contract:
  its output type IS the API response type. Backend implements it, web doesn't change.
