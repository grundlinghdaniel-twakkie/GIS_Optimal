import { Check, X } from 'lucide-react'
import { PRICES } from '../lib/constants'

const SOURCES = [
  { name: 'ABS Census 2021', detail: 'Population, income & vehicle ownership by SA2' },
  { name: 'State traffic counts', detail: 'AADT from QLD Transport & Main Roads, expanding nationally' },
  { name: 'OpenStreetMap', detail: 'Competitor fuel stations, road network & access' },
  { name: 'Commercial listings', detail: 'On-market sites scored as ranked candidates (sample set live; Domain feed pending key)' },
]

const COMPARISON: { point: string; cartolith: string | true; others: string | false }[] = [
  { point: 'Built for Australia', cartolith: true, others: 'US-first, AU as an afterthought' },
  { point: 'Fuel & EV-tuned scoring — corridor & gap analysis', cartolith: true, others: 'Generic retail averages' },
  { point: 'Free first analysis', cartolith: true, others: false },
  { point: 'Published spatial statistics (Gi*, OLS, SVM), shown working', cartolith: true, others: 'Black-box panel data' },
  { point: 'Comprehensive GIS report', cartolith: `$${PRICES.report}, instant`, others: 'Enterprise contract, weeks' },
]

export default function DataSources() {
  return (
    <section id="data" className="py-24 px-6 bg-slate-900/40 border-y border-white/5">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-start">
        {/* Data sources */}
        <div>
          <p className="text-sm font-semibold text-emerald-400 tracking-widest uppercase mb-3">The data</p>
          <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-4">
            Open Australian data.
            <br />
            Nothing to take on faith.
          </h2>
          <p className="text-lg text-slate-400 mb-10 max-w-xl">
            No black-box foot-traffic panel. Every score traces back to a public,
            auditable Australian dataset — and we show our working.
          </p>
          <div className="space-y-4">
            {SOURCES.map(s => (
              <div key={s.name} className="flex items-start gap-4 p-5 rounded-xl bg-slate-950/60 border border-white/5">
                <div className="w-9 h-9 shrink-0 rounded-lg bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center">
                  <Check size={16} className="text-emerald-400" />
                </div>
                <div>
                  <p className="font-semibold text-white">{s.name}</p>
                  <p className="text-sm text-slate-400">{s.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Comparison */}
        <div className="lg:pt-24">
          <div className="rounded-2xl border border-white/10 overflow-hidden bg-slate-950/60">
            <div className="grid grid-cols-[1fr_auto_auto] text-sm">
              <div className="px-6 py-4 text-slate-400 font-medium border-b border-white/10">&nbsp;</div>
              <div className="px-6 py-4 font-bold text-emerald-400 border-b border-white/10 text-center">Cartolith</div>
              <div className="px-6 py-4 font-medium text-slate-500 border-b border-white/10 text-center">US enterprise tools</div>
              {COMPARISON.map(row => (
                <div key={row.point} className="contents">
                  <div className="px-6 py-4 text-slate-200 border-b border-white/5 last:border-0">{row.point}</div>
                  <div className="px-6 py-4 border-b border-white/5 last:border-0 text-center">
                    {row.cartolith === true
                      ? <Check size={18} className="text-emerald-400 inline" />
                      : <span className="text-emerald-300 font-semibold">{row.cartolith}</span>}
                  </div>
                  <div className="px-6 py-4 border-b border-white/5 last:border-0 text-center">
                    {row.others === false
                      ? <X size={18} className="text-slate-600 inline" />
                      : <span className="text-slate-500">{row.others}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500 text-center">
            Comparison against typical US-centric enterprise location-analytics offerings.
          </p>
        </div>
      </div>
    </section>
  )
}
