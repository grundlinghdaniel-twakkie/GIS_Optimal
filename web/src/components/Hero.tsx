import { useMemo } from 'react'
import { ArrowRight, Database, Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import HeroMap from './HeroMap'
import { analyzeArea } from '../lib/scoring'
import { scoreColor } from '../lib/sites'
import { DATA_STATS } from '../lib/constants'

const BRISBANE = { lat: -27.4698, lng: 153.0251 }

// The product is Fuel & EV (D-016); other verticals are consultancy doors
const VERTICAL_CHIPS = [
  { icon: '⚡', label: 'EV Charging', consult: false },
  { icon: '⛽', label: 'Fuel', consult: false },
  { icon: '🍔', label: 'Takeaway', consult: true },
  { icon: '☕', label: 'Café', consult: true },
  { icon: '🍽️', label: 'Restaurant', consult: true },
]

/** Floating product preview — the same deterministic engine the hero map
 * uses, so the ranked list matches the glowing pins behind it. */
function ProductCard() {
  const top = useMemo(
    () => analyzeArea(BRISBANE.lat, BRISBANE.lng, 'ev', 'Brisbane').sites.slice(0, 3),
    [],
  )
  return (
    <div className="hidden lg:block absolute right-10 xl:right-20 top-1/2 -translate-y-1/2 w-[300px] rounded-2xl bg-slate-950/70 backdrop-blur-xl border border-white/10 shadow-2xl p-5 pointer-events-none select-none">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold text-slate-300">Top EV charging sites — Brisbane, QLD</p>
        <span className="flex items-center gap-1.5 text-[10px] text-emerald-300 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          LIVE
        </span>
      </div>
      <div className="space-y-2">
        {top.map((site, i) => (
          <div
            key={site.id}
            className="rounded-xl bg-white/[0.04] border border-white/5 px-3.5 py-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="text-[10px] text-slate-500 font-semibold">#{i + 1}</span>
                <span className="text-xs text-slate-200 font-medium truncate">{site.name}</span>
              </span>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full text-slate-950 shrink-0"
                style={{ backgroundColor: scoreColor(site.score) }}
              >
                {site.score}
              </span>
            </div>
            {site.model && (
              <p className="mt-1 pl-6 text-[10px] text-slate-500">
                SVM suitability {site.model.suitability} · Gi* {site.model.hotspotClass}
              </p>
            )}
          </div>
        ))}
      </div>
      <p className="mt-4 text-[10px] text-slate-500">
        EV charging · Gi* hotspots · OLS · SVM suitability · on-market listings
      </p>
    </div>
  )
}

export default function Hero() {
  const navigate = useNavigate()
  return (
    <header className="relative min-h-screen flex items-center overflow-hidden bg-slate-950">
      <HeroMap />
      <ProductCard />

      <div className="relative max-w-7xl mx-auto px-6 pt-28 pb-20 w-full">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm font-medium text-emerald-300">
              Fuel & EV site selection · Built for Australia
            </span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold text-white tracking-tight leading-[1.05] mb-6">
            Know where to build
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 to-cyan-400">
              before you sign.
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-300 leading-relaxed mb-9 max-w-2xl">
            Cartolith finds the optimal fuel and EV charging sites in any
            Australian suburb — a real spatial-statistics engine (Getis-Ord
            Gi*, OLS regression, SVM suitability) over traffic, demographics
            and every existing station and charger, ranked against on-market
            commercial listings you can actually acquire.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 mb-9">
            <button
              onClick={() => navigate('/analyze')}
              className="group flex items-center justify-center gap-2.5 px-8 py-4 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full font-bold text-lg transition shadow-xl shadow-emerald-500/30"
            >
              Start free analysis
              <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
            </button>
            <a
              href="#data"
              className="flex items-center justify-center gap-2.5 px-8 py-4 rounded-full font-semibold text-lg text-white border border-white/15 hover:border-white/35 hover:bg-white/5 transition"
            >
              <Database size={18} className="text-emerald-400" />
              See the data behind it
            </a>
          </div>

          {/* Verticals strip */}
          <div className="flex flex-wrap items-center gap-2 mb-10">
            {VERTICAL_CHIPS.map(v => (
              <span
                key={v.label}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
                  v.consult
                    ? 'border-white/10 bg-white/[0.03] text-slate-500'
                    : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                }`}
              >
                <span className={v.consult ? 'grayscale-[55%]' : ''}>{v.icon}</span>
                {v.label}
                {v.consult && <Lock size={10} className="text-slate-500" />}
              </span>
            ))}
            <span className="text-xs text-slate-500 ml-1">Other verticals via consultancy</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-slate-400">
            <span>
              <span className="text-slate-200 font-semibold">{DATA_STATS.analysisCells}</span> analysis cells
            </span>
            <span className="hidden sm:block w-px h-4 bg-white/15" />
            <span>
              <span className="text-slate-200 font-semibold">{DATA_STATS.trafficPoints}</span> traffic counts
            </span>
            <span className="hidden sm:block w-px h-4 bg-white/15" />
            <span>
              Model AUC <span className="text-slate-200 font-semibold">{DATA_STATS.svmAucRange}</span>
            </span>
            <span className="hidden sm:block w-px h-4 bg-white/15" />
            <span>No credit card</span>
          </div>
        </div>
      </div>
    </header>
  )
}
