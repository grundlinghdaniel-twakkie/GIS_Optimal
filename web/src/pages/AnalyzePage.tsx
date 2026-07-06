import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronDown, Download, Lock, Loader2, Check, Layers } from 'lucide-react'
import MapWidget, { type LayerToggles } from '../components/MapWidget'
import SuburbSearch from '../components/SuburbSearch'
import { Logo } from '../components/Navigation'
import { analyzeArea } from '../lib/scoring'
import { fetchAnalysis, type DataState } from '../lib/provider'
import type { PlaceResult } from '../lib/geocode'
import {
  BUSINESS_OPTIONS,
  COMPETITOR_CATEGORY,
  DEFAULT_BUSINESS,
  scoreColor,
  type AnalysisResult,
  type BusinessType,
  type ScoredSite,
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
  const [showPaywall, setShowPaywall] = useState(false)
  const [dataState, setDataState] = useState<DataState>('sample')
  const [layers, setLayers] = useState<LayerToggles>({ population: true, competitors: true })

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
    setBusinessType(b)
    setDropdownOpen(false)
    runAnalysis(area, b)
  }

  const selectedBusiness = BUSINESS_OPTIONS.find(b => b.value === businessType)!
  const sites = analysis.sites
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
            onClick={() => setShowPaywall(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full text-sm font-semibold transition"
          >
            <Download size={14} />
            Full report — $20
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
                    className={`w-full px-4 py-3 text-left hover:bg-white/5 transition text-sm flex items-start gap-3 ${
                      businessType === opt.value ? 'bg-emerald-400/10' : ''
                    }`}
                  >
                    <span className="text-lg">{opt.icon}</span>
                    <span>
                      <span className="font-medium flex items-center gap-2">
                        {opt.label}
                        {businessType === opt.value && <Check size={13} className="text-emerald-400" />}
                      </span>
                      <span className="text-xs text-slate-500">{opt.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Suburb search */}
          <label className="block text-xs text-slate-500 mb-1.5">Search area — anywhere in Australia</label>
          <SuburbSearch onSelect={handlePlaceSelect} />

          {/* Map layers */}
          <div className="mt-4 flex items-center gap-2 text-xs">
            <Layers size={13} className="text-slate-500" />
            {(
              [
                { key: 'population', label: 'Population' },
                { key: 'competitors', label: 'Competitors' },
              ] as { key: keyof LayerToggles; label: string }[]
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
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto dark-scroll p-5">
          {isAnalysing ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3">
              <Loader2 size={30} className="animate-spin text-emerald-400" />
              <p className="text-sm text-slate-300 font-medium">Scoring candidate sites…</p>
              <p className="text-xs text-slate-500">Traffic · demographics · competition · access</p>
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {sites.length} sites — {areaLabel}
                </h3>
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
                    <p className="text-xs text-slate-500">
                      {site.detail.aadt.toLocaleString()} veh/day · {site.detail.competitorsWithin500m} competitors
                    </p>
                  </button>
                ))}
              </div>

              <div className="mt-4 p-4 bg-emerald-400/5 border border-emerald-400/20 rounded-xl">
                <p className="text-xs text-emerald-300 font-semibold mb-1">Free analysis</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  You're seeing composite scores. The $20 report adds the full criteria
                  breakdown, revenue estimates and a downloadable PDF.
                </p>
                <button
                  onClick={() => setShowPaywall(true)}
                  className="mt-2 text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  Get the full report →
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

          <div className="space-y-3.5 mb-5">
            <CriteriaBar label="Traffic volume" value={selectedSite.criteria.traffic} />
            <CriteriaBar label="Population density" value={selectedSite.criteria.population} />
            <CriteriaBar label="Low competition" value={selectedSite.criteria.competition} />
            <CriteriaBar label="Accessibility" value={selectedSite.criteria.accessibility} />
          </div>

          {/* Locked premium criteria */}
          <div className="relative">
            <div className="blur-[5px] pointer-events-none space-y-3.5 select-none" aria-hidden="true">
              <CriteriaBar label="Revenue potential" value={78} />
              <CriteriaBar label="Growth index" value={65} />
              <CriteriaBar label="Zoning suitability" value={91} />
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Lock size={17} className="text-slate-300 mb-1.5" />
              <p className="text-xs text-slate-200 font-medium">Unlock full criteria</p>
              <button
                onClick={() => setShowPaywall(true)}
                className="mt-2 px-3.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full text-xs font-bold transition"
              >
                $20 full report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paywall modal */}
      {showPaywall && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-14 h-14 bg-emerald-400/10 border border-emerald-400/25 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Download size={24} className="text-emerald-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Full site report</h2>
              <p className="text-slate-400 text-sm">
                Complete multi-criteria analysis for{' '}
                <span className="text-white font-medium">{selectedSite?.name ?? areaLabel}</span>
              </p>
            </div>

            <ul className="bg-slate-950/70 rounded-2xl p-5 mb-6 space-y-2.5 text-sm">
              {[
                'Complete criteria breakdown per site',
                'Revenue potential estimates',
                'Zoning & accessibility analysis',
                'Competitor mapping (500m radius)',
                'Strategic recommendations',
                'Downloadable PDF',
              ].map(item => (
                <li key={item} className="flex items-start gap-2.5 text-slate-300">
                  <Check size={15} className="text-emerald-400 shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between mb-6">
              <span className="text-slate-400 text-sm">One-time payment</span>
              <span className="text-3xl font-bold text-white">$20</span>
            </div>

            <button className="w-full py-3.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full font-bold transition mb-2">
              Purchase report — $20
            </button>
            <button
              onClick={() => setShowPaywall(false)}
              className="w-full py-3 text-slate-500 hover:text-slate-300 text-sm transition"
            >
              Maybe later — stay on free tier
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
