# Worklog — Cartolith

*Session-by-session record of what was done, how it was verified, and what's
next. Newest first. Companion to [HANDOVER.md](HANDOVER.md) (architecture &
runbook), [SPEC.md](SPEC.md) (milestone checklist) and
[DECISIONS.md](DECISIONS.md) (why). Updated at the end of every working
session.*

---

## 2026-07-09 (session 3) — Geospatial analysis v2: regression surface, water mask, root-cause fixes *(D-021)*

**Trigger (Daniel):** statistical surfaces not rendering in his browser;
candidate site seen in the Fitzroy River; scoring sliders should be hidden
from customers; "GIS processes" needs a customer-friendly name; bring
regression analysis onto the map.

| # | Task | Status |
|---|------|--------|
| 1 | Root-cause "surfaces don't render": API hardcoded to `localhost:3000`, which is the **viewer's** machine through a forwarded port. Fixed with a same-origin proxy (`/sites`, `/tiles` → API) in Vite dev + preview; tile URLs expand via `window.location` (MapLibre requires absolute URLs) | ✅ Done |
| 2 | Water mask: ingested ABS Mesh Block 2021 'Water' polygons (911 for QLD, CC BY 4.0) — `load_abs_water.py` + `water_areas` table; both candidate queries now exclude anything intersecting water. The exact Fitzroy bridge point is gone (26 masked statewide) | ✅ Done |
| 3 | Regression on the map: per-cell **OLS demand gap** (predicted − actual sites given traffic, population, income, surrounding activity) persisted by the analytics engine and painted as the new **Demand gap** surface — teal = underserved, orange = crowded. Cell popup gained "Regression demand ≈ N sites" | ✅ Done |
| 4 | Scoring latency 6 s → ~1.5 s per search: disabled Postgres JIT on the API pool (measured 673 → 205 ms per site-metrics query — classic PostGIS JIT pathology) | ✅ Done |
| 5 | UX: scoring-priority sliders removed — weights run behind the scenes; layer visibility still adapts the model (subtle "scored on visible layers" badge). "GIS processes" renamed **Location intelligence**; surfaces renamed for customers: Opportunity zones · Demand gap · Suitability model · Competition hotspots | ✅ Done |
| 6 | Verified end-to-end by scripted browser through the same-origin path: Brisbane + Rockhampton, Fuel + EV, all four surfaces painting, cell popups, no water-sited candidates | ✅ Done |

**Commit:** `15faa95` on `dev` (mirrored to `main` and GIS_Optimal).
**Note:** searches outside QLD still fall back to clearly-badged demo
scoring; demo points aren't land-masked — resolves as we go national.

---

## 2026-07-09 (session 2) — ArcGIS-style layer workspace & data audit *(D-020)*

**Trigger (Daniel):** confirm EV and fuel are separate datasets; make the
layer UI a professional layer list with everything unlocked; sliders must
total 100%; surfaces should be their own section; audit whether we're on the
best open data for Australia.

| # | Task | Status |
|---|------|--------|
| 1 | Confirmed EV and Fuel are fully separate data end-to-end: OSM `fuel` (1,720 QLD stations) vs `charging_station` (236 chargers, DC-fast/AC enriched); Gi*/SVM/opportunity computed per vertical | ✅ Done |
| 2 | Rebuilt the left panel as an ArcGIS-style workspace: eye-toggle layer list (sites, competitors, traffic, population, income) with legend swatches — Traffic and Income unlocked as real layers (income data was already in our tiles) | ✅ Done |
| 3 | Statistical surfaces moved to their own section with radio-style cards; added a third surface (raw SVM suitability); dead disabled chips and the misleading "search a Queensland suburb" tooltip removed | ✅ Done |
| 4 | Layer ↔ model coupling: hiding a criterion-linked layer removes its weight and re-ranks the shortlist live | ✅ Done |
| 5 | Slider percentages fixed to always total exactly 100% *(superseded in session 3: sliders now internal)* | ✅ Done |
| 6 | Map: TMR traffic points (clickable AADT popups), median-income choropleth, population recoloured blue for legibility; legend card hosts the basemap switcher | ✅ Done |
| 7 | Open-data audit for M2: we're on the best available open sources for QLD (ABS Census 2021, TMR AADT 2026, OSM). Upgrades documented in `data/MANIFEST.md`: **Open Charge Map** (needs free key — owner action), ABS SEIFA 2021, QGSO population projections | ✅ Done |
| 8 | Diagnosed the "Rockhampton sample data" report: the scoring API wasn't reachable from the browser — Rockhampton has full live coverage (fixed properly in session 3) | ✅ Done |

**Commit:** `59d4f2a` on `dev`.

---

## Earlier milestones (summary — details in [HANDOVER.md](HANDOVER.md))

| Date | Milestone | Outcome |
|------|-----------|---------|
| 2026-07-09 | M2.6 + D-019 — Fuel & EV pivot, interactive analysis | EV default vertical, listings as candidates, OLS per vertical, consultancy doors, clickable cells, $399 single price |
| 2026-07-09 | M2.5 — spatial statistics engine (D-013/D-014/D-015) | 25,265-cell hex grid; Gi* hotspots, SVM suitability (CV AUC 0.94–0.98), Pearson matrix; Opportunity flagship surface |
| 2026-07-07 | M2 — real data, fully offline | QLD ETL (546 SA2s, 9,780 POIs, 70,760 AADT points), PostGIS vector tiles, real SQL scoring, live/sample provider seam |
| 2026-07-06 | M1 — brand + front door | Cartolith brand, landing page, /analyze workspace, AU suburb autocomplete |

## Next up

- [ ] **Owner (Daniel):** Open Charge Map free API key → richer EV competitor data ([NEEDED_FROM_YOU.md](NEEDED_FROM_YOU.md))
- [ ] $399 report PDF consuming the stored model payloads (Gi*, SVM AUC, OLS drivers/p-values, correlations) — M3
- [ ] SEIFA 2021 + QGSO projection loaders (make "income fit" and "growth index" real report criteria)
- [ ] Unit tests for the pure statistical/scoring functions; GH Actions ETL workflow; dbmate migrations (audit recommendations)
- [ ] Deploy (M3) — gated on domain, Neon, Stripe (owner actions)
