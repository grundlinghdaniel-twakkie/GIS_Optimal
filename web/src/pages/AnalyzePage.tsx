import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronDown, Download, Lock, Loader2, Check, Layers } from 'lucide-react'
import MapWidget, { type AnalysisSurface, type LayerToggles } from '../components/MapWidget'
import SuburbSearch from '../components/SuburbSearch'
import { Logo } from '../components/Navigation'
import { FullReportModal, ConsultancyModal, type ModalKind } from '../components/ReportModal'
import { PRICES } from '../lib/constants'
import { analyzeArea, VERTICAL_WEIGHTS } from '../lib/scoring'
import { fetchAnalysis, type DataState } from '../lib/provider'
import type { PlaceResult } from '../lib/geocode'
import {
  BUSINESS_OPTIONS,
  COMPETITOR_CATEGORY,
  DEFAULT_BUSINESS,
  OTHER_VERTICALS,
  scoreColor,
  type AnalysisResult,
  type BusinessType,
  type ScoredSite,
  type SiteCriteria,
} from '../lib/sites'

const DEFAULT_AREA: PlaceResult = { label: 'Brisbane', region: 'QLD', lat: -27.4698, lng: 153.0251 }

function CriteriaBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-slate-400">{label}</span>
        <span className="font-semibold text-white">{value}</span>
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${value}%`, backgroundColor: scoreColor(value) }}
        />
      </div>
    </div>
  )
}

function DataBadge({ state }: { state: DataState }) {
  const live = state === 'live'
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
        live
          ? 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30'
          : 'bg-amber-400/10 text-amber-300 border border-amber-400/30'
      }`}
      title={live ? 'Scored from real QLD datasets' : 'Demo scores — live data unavailable for this area'}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-emerald-400' : 'bg-amber-400'}`} />
      {live ? 'Live data' : 'Sample data'}
    </span>
  )
}

export default function AnalyzePage() {
  const navigate = useNavigate()
  const [businessType, setBusinessType] = useState<BusinessType>(DEFAULT_BUSINESS)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [area, setArea] = useState<PlaceResult>(DEFAULT_AREA)
  const [isAnalysing, setIsAnalysing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalKind>(null)
  const [dataState, setDataState] = useState<DataState>('sample')
  // Opportunity is the flagship surface and paints by default (D-015);
  // population starts off so the analysis surface isn't muddied by the
  // choropleth underneath — both remain one tap away.
  const [layers, setLayers] = useState<LayerToggles>({
    population: false,
    competitors: true,
    analysis: 'opportunity',
  })
  // Scoring priorities (D-019): null = the vertical's default weights.
  // Custom weights re-score and re-rank every site client-side — the map
  // responds to the sliders instantly.
  const [weights, setWeights] = useState<SiteCriteria | null>(null)

  // Instant first paint from the offline mock, upgraded by the live API
  // as soon as it responds (provider seam, D-006).
  const [analysis, setAnalysis] = useState<AnalysisResult>(() =>
    analyzeArea(DEFAULT_AREA.lat, DEFAULT_AREA.lng, DEFAULT_BUSINESS, DEFAULT_AREA.label),
  )

  // Monotonic request id: only the latest analysis may write state, so a
  // slow/aborted earlier request can't overwrite a newer result
  // (StrictMode double-mount, rapid re-searches).
  const requestSeq = useRef(0)

  const runAnalysis = useCallback((place: PlaceResult, business: BusinessType) => {
    const id = ++requestSeq.current
    setIsAnalysing(true)
    setSelectedId(null)
    fetchAnalysis(place.lat, place.lng, business, place.label).then(({ result, state }) => {
      if (id !== requestSeq.current) return
      setAnalysis(result)
      setDataState(state)
      setIsAnalysing(false)
    })
  }, [])

  useEffect(() => {
    runAnalysis(DEFAULT_AREA, DEFAULT_BUSINESS)
  }, [runAnalysis])

  const handlePlaceSelect = (place: PlaceResult) => {
    setArea(place)
    runAnalysis(place, businessType)
  }

  const handleBusinessChange = (b: BusinessType) => {
    setDropdownOpen(false)
    setBusinessType(b)
    setWeights(null) // back to the vertical's tuned weights
    runAnalysis(area, b)
  }

  const selectedBusiness = BUSINESS_OPTIONS.find(b => b.value === businessType)!

  // Sites re-scored by the active priorities (D-019). Criteria are 0–100 per
  // site, so the composite is recomputable client-side with any weights —
  // identical maths to the server composite, just a different weight vector.
  const activeWeights = weights ?? VERTICAL_WEIGHTS[businessType]
  const sites = useMemo(() => {
    if (!weights) return analysis.sites
    const total =
      weights.traffic + weights.population + weights.competition + weights.accessibility
    if (total <= 0) return analysis.sites
    return [...analysis.sites]
      .map(s => ({
        ...s,
        score: Math.round(
          (s.criteria.traffic * weights.traffic +
            s.criteria.population * weights.population +
            s.criteria.competition * weights.competition +
            s.criteria.accessibility * weights.accessibility) /
            total,
        ),
      }))
      .sort((a, b) => b.score - a.score)
  }, [analysis, weights])

  const selectedSite: ScoredSite | undefined = useMemo(
    () => sites.find(s => s.id === selectedId),
    [sites, selectedId],
  )
  const areaLabel = `${analysis.area.label}${area.region ? `, ${area.region}` : ''}`

  return (
    <div className="h-screen bg-slate-950 text-white overflow-hidden relative">
      {/* Full-bleed map */}
      <div className="absolute inset-0">
        <MapWidget
          sites={isAnalysing ? [] : sites}
          selectedId={selectedId}
          onSelectSite={setSelectedId}
          center={{ lat: analysis.area.lat, lng: analysis.area.lng }}
          layers={layers}
          competitorCategory={COMPETITOR_CATEGORY[businessType]}
          business={businessType}
        />
      </div>

      {/* Top bar */}
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 py-3 bg-slate-950/75 backdrop-blur-xl border-b border-white/5">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white transition text-sm"
          >
            <ArrowLeft size={15} />
            Back
          </button>
          <div className="w-px h-5 bg-white/10" />
          <Logo size="sm" />
        </div>
        <div className="flex items-center gap-3">
          <DataBadge state={dataState} />
          <button
            onClick={() => setModal('report')}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full text-sm font-semibold transition"
          >
            <Download size={14} />
            GIS report — ${PRICES.report}
          </button>
        </div>
      </header>

      {/* Left workspace panel */}
      <aside className="absolute top-[68px] left-4 bottom-4 z-10 w-[360px] max-w-[calc(100vw-2rem)] flex flex-col rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-white/5">
          {/* Business type */}
          <label className="block text-xs text-slate-500 mb-1.5">Business type</label>
          <div className="relative mb-4">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-800/80 border border-white/10 rounded-xl hover:border-emerald-400/50 transition text-sm"
            >
              <span className="flex items-center gap-2.5">
                <span>{selectedBusiness.icon}</span>
                <span className="font-medium">{selectedBusiness.label}</span>
              </span>
              <ChevronDown
                size={16}
                className={`text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {dropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-white/10 rounded-xl overflow-hidden z-30 shadow-2xl">
                {BUSINESS_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => handleBusinessChange(opt.value)}
                    className={`w-full px-4 py-3 text-left transition text-sm flex items-start gap-3 hover:bg-white/5 ${
                      businessType === opt.value ? 'bg-emerald-400/10' : ''
                    }`}
                  >
                    <span className="text-lg">{opt.icon}</span>
                    <span className="flex-1 min-w-0">
                      <span className="font-medium flex items-center gap-2">
                        {opt.label}
                        {businessType === opt.value && <Check size={13} className="text-emerald-400" />}
                      </span>
                      <span className="text-xs text-slate-500">{opt.description}</span>
                    </span>
                  </button>
                ))}
                {/* The one painted door (D-019): every other vertical,
                    categorised together — straight to consultancy */}
                <button
                  onClick={() => {
                    setDropdownOpen(false)
                    setModal('consult')
                  }}
                  className="w-full px-4 py-3 text-left transition text-sm flex items-start gap-3 border-t border-white/5 opacity-70 hover:opacity-100 hover:bg-white/[0.03]"
                >
                  <span className="text-lg grayscale-[45%]">{OTHER_VERTICALS.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="font-medium flex items-center gap-2 text-slate-300">
                      {OTHER_VERTICALS.label}
                      <span className="ml-auto flex items-center gap-1.5 shrink-0">
                        <Lock size={11} className="text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-300 bg-white/5 border border-white/15 rounded-full px-2 py-0.5">
                          Consultancy
                        </span>
                      </span>
                    </span>
                    <span className="text-xs text-slate-500">{OTHER_VERTICALS.description}</span>
                  </span>
                </button>
                <div className="px-4 py-2.5 bg-slate-950/60 border-t border-white/5">
                  <p className="text-[11px] text-slate-500">
                    <span className="text-emerald-300">Fuel & EV</span> is the product —
                    free preview, ${PRICES.report} comprehensive report. Everything
                    else is a professional consultancy engagement.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Suburb search */}
          <label className="block text-xs text-slate-500 mb-1.5">Search area — anywhere in Australia</label>
          <SuburbSearch onSelect={handlePlaceSelect} />

          {/* Map layers — free toggles + locked pro layers (D-012 showcase).
              The two analysis surfaces are radio-style (D-015): selecting
              one deselects the other; tap again to turn off. */}
          <div className="mt-4 flex items-center gap-2 text-xs flex-wrap">
            <Layers size={13} className="text-slate-500" />
            {(
              [
                { key: 'population', label: 'Population' },
                { key: 'competitors', label: 'Competitors' },
              ] as { key: 'population' | 'competitors'; label: string }[]
            ).map(l => (
              <button
                key={l.key}
                onClick={() => setLayers(prev => ({ ...prev, [l.key]: !prev[l.key] }))}
                className={`px-2.5 py-1 rounded-full border transition ${
                  layers[l.key]
                    ? 'bg-emerald-400/10 border-emerald-400/40 text-emerald-300'
                    : 'bg-slate-800/60 border-white/10 text-slate-500'
                }`}
              >
                {l.label}
              </button>
            ))}
            {(
              [
                { key: 'opportunity', label: 'Opportunity', title: 'SVM-modelled suitability where the market is unserved — build here' },
                { key: 'hotspots', label: 'Gi* Hotspots', title: 'Getis-Ord Gi* clustering of existing competitors — market structure' },
              ] as { key: Exclude<AnalysisSurface, 'none'>; label: string; title: string }[]
            ).map(l => (
              <button
                key={l.key}
                title={dataState === 'live' ? l.title : 'Statistical surfaces cover QLD — search a Queensland suburb to see them'}
                disabled={dataState !== 'live'}
                onClick={() =>
                  setLayers(prev => ({
                    ...prev,
                    analysis: prev.analysis === l.key ? 'none' : l.key,
                  }))
                }
                className={`px-2.5 py-1 rounded-full border transition ${
                  dataState !== 'live'
                    ? 'bg-slate-800/40 border-white/5 text-slate-600 cursor-not-allowed'
                    : layers.analysis === l.key
                      ? 'bg-cyan-400/10 border-cyan-400/40 text-cyan-300'
                      : 'bg-slate-800/60 border-white/10 text-slate-500'
                }`}
              >
                {l.label}
              </button>
            ))}
            {['Traffic', 'Income'].map(label => (
              <button
                key={label}
                onClick={() => setModal('report')}
                title={`${label} layer is included in the full report`}
                className="px-2.5 py-1 rounded-full border border-white/10 bg-slate-800/40 text-slate-500 hover:border-amber-300/40 hover:text-amber-300 transition flex items-center gap-1.5"
              >
                <Lock size={10} />
                {label}
              </button>
            ))}
          </div>

          {/* Scoring priorities (D-019): drag to re-weight the composite —
              scores, ranking and map markers respond instantly */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-slate-500">
                Scoring priorities — drag to re-rank live
              </label>
              {weights && (
                <button
                  onClick={() => setWeights(null)}
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  Reset to {selectedBusiness.label} defaults
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {(
                [
                  { key: 'traffic', label: 'Traffic' },
                  { key: 'population', label: 'Population' },
                  { key: 'competition', label: 'Low competition' },
                  { key: 'accessibility', label: 'Accessibility' },
                ] as { key: keyof SiteCriteria; label: string }[]
              ).map(c => {
                const total =
                  activeWeights.traffic +
                  activeWeights.population +
                  activeWeights.competition +
                  activeWeights.accessibility
                return (
                  <div key={c.key} className="flex items-center gap-2.5 text-xs">
                    <span className="w-[104px] shrink-0 text-slate-400">{c.label}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(activeWeights[c.key] * 100)}
                      onChange={e =>
                        setWeights({ ...activeWeights, [c.key]: Number(e.target.value) / 100 })
                      }
                      className="flex-1 h-1 accent-emerald-400 cursor-pointer"
                      aria-label={`${c.label} weight`}
                    />
                    <span className="w-9 text-right font-semibold text-slate-300">
                      {total > 0 ? Math.round((activeWeights[c.key] / total) * 100) : 0}%
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto dark-scroll p-5">
          {isAnalysing ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3">
              <Loader2 size={30} className="animate-spin text-emerald-400" />
              <p className="text-sm text-slate-300 font-medium">Scoring candidate sites…</p>
              <p className="text-xs text-slate-500">Gi* hotspots · SVM suitability · traffic · competition</p>
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {sites.length} sites — {areaLabel}
                </h3>
                {weights && (
                  <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-400/10 border border-emerald-400/25 rounded-full px-2 py-0.5">
                    custom weights
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {sites.map((site, i) => (
                  <button
                    key={site.id}
                    onClick={() => setSelectedId(site.id)}
                    className={`w-full p-3.5 rounded-xl text-left transition border ${
                      selectedId === site.id
                        ? 'bg-emerald-400/10 border-emerald-400/50'
                        : 'bg-slate-900/70 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-xs text-slate-500 shrink-0">#{i + 1}</span>
                        <span className="text-sm font-medium truncate">{site.name}</span>
                      </span>
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full text-slate-950 shrink-0"
                        style={{ backgroundColor: scoreColor(site.score) }}
                      >
                        {site.score}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-2">
                      {site.listing && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-400/10 border border-amber-400/30 rounded-full px-1.5 py-px shrink-0">
                          On market
                        </span>
                      )}
                      <span>
                        {site.detail.aadt.toLocaleString()} veh/day · {site.detail.competitorsWithin500m} competitors
                      </span>
                    </p>
                  </button>
                ))}
              </div>

              <div className="mt-4 p-4 bg-emerald-400/5 border border-emerald-400/20 rounded-xl">
                <p className="text-xs text-emerald-300 font-semibold mb-1">Free GIS preview</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  You're seeing the overview — on-market listings and corridor sites,
                  ranked. The ${PRICES.report} comprehensive report adds the full
                  statistical working: Gi* hotspot mapping, SVM suitability, OLS
                  regression, correlation analysis — board-ready PDF.
                </p>
                <button
                  onClick={() => setModal('report')}
                  className="mt-2 text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  Get the comprehensive report →
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Site detail panel */}
      {selectedSite && !isAnalysing && (
        <div className="absolute top-[68px] right-4 z-10 w-72 rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-white/10 p-5 shadow-2xl">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-bold text-white">{selectedSite.name}</h3>
              <p className="text-xs text-slate-400">{areaLabel}</p>
            </div>
            <span className="text-3xl font-bold" style={{ color: scoreColor(selectedSite.score) }}>
              {selectedSite.score}
            </span>
          </div>

          {/* On-market listing behind this site (D-017) */}
          {selectedSite.listing && (
            <div className="mb-4 p-3 rounded-xl bg-amber-400/5 border border-amber-400/25 text-xs space-y-1">
              <p className="font-bold text-amber-300 uppercase tracking-wider text-[10px]">On market</p>
              <p className="text-slate-200 font-medium">{selectedSite.listing.address}</p>
              <p className="text-slate-400">
                {[
                  selectedSite.listing.propertyType,
                  selectedSite.listing.areaSqm && `${selectedSite.listing.areaSqm.toLocaleString()} m²`,
                  selectedSite.listing.rentPa && `$${selectedSite.listing.rentPa.toLocaleString()}/yr`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {selectedSite.listing.url ? (
                <a
                  href={selectedSite.listing.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-amber-300 hover:text-amber-200 font-semibold"
                >
                  View listing →
                </a>
              ) : (
                selectedSite.listing.source === 'sample' && (
                  <p className="text-[10px] text-slate-500">Sample listing — live feed pending</p>
                )
              )}
            </div>
          )}

          <div className="space-y-3.5 mb-5">
            <CriteriaBar label="Traffic volume" value={selectedSite.criteria.traffic} />
            <CriteriaBar label="Population density" value={selectedSite.criteria.population} />
            <CriteriaBar label="Low competition" value={selectedSite.criteria.competition} />
            <CriteriaBar label="Accessibility" value={selectedSite.criteria.accessibility} />
          </div>

          {/* Spatial statistics (D-013): SVM suitability + Gi* hotspot */}
          {selectedSite.model && (
            <div className="mb-5 p-3 rounded-xl bg-cyan-400/5 border border-cyan-400/20 space-y-3">
              <p className="text-[10px] font-semibold text-cyan-300 uppercase tracking-wider">
                Spatial statistics
              </p>
              <CriteriaBar label="SVM suitability" value={selectedSite.model.suitability} />
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400" title="Getis-Ord Gi* z-score of existing-competitor clustering">
                  Gi* hotspot (z = {selectedSite.model.hotspotZ})
                </span>
                <span
                  className={`font-semibold px-2 py-0.5 rounded-full text-[10px] ${
                    selectedSite.model.hotspotClass.startsWith('hot')
                      ? 'bg-red-400/10 text-red-300 border border-red-400/25'
                      : selectedSite.model.hotspotClass.startsWith('cold')
                        ? 'bg-blue-400/10 text-blue-300 border border-blue-400/25'
                        : 'bg-slate-700/40 text-slate-400 border border-white/10'
                  }`}
                >
                  {selectedSite.model.hotspotClass}
                </span>
              </div>
            </div>
          )}

          {/* Locked premium criteria */}
          <div className="relative">
            <div className="blur-[5px] pointer-events-none space-y-3.5 select-none" aria-hidden="true">
              <CriteriaBar label="Revenue potential" value={78} />
              <CriteriaBar label="Growth index" value={65} />
              <CriteriaBar label="Median income fit" value={82} />
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Lock size={17} className="text-slate-300 mb-1.5" />
              <p className="text-xs text-slate-200 font-medium">Unlock full criteria</p>
              <button
                onClick={() => setModal('report')}
                className="mt-2 px-3.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full text-xs font-bold transition"
              >
                ${PRICES.report} GIS report
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'report' && (
        <FullReportModal areaLabel={areaLabel} siteName={selectedSite?.name} onClose={() => setModal(null)} />
      )}
      {modal === 'consult' && <ConsultancyModal onClose={() => setModal(null)} />}
    </div>
  )
}
