// Paywall modals (D-014/D-016): the Fuel & EV comprehensive suburb GIS
// report (the product — free tool is the preview), and the consultancy
// painted door for every other vertical. Purchase buttons are wired to
// Stripe in Milestone 3.

import { useNavigate } from 'react-router-dom'
import {
  X,
  FileDown,
  BarChart3,
  TrendingUp,
  Swords,
  CornerUpRight,
  Landmark,
  Lock,
  Check,
  Sparkles,
  CalendarClock,
} from 'lucide-react'
import { PRICES } from '../lib/constants'
import { scoreColor } from '../lib/sites'

export type ModalKind = 'report' | 'consult' | null

/* ---------------------------------------------------------------- helpers */

function CriterionRow({
  icon: Icon,
  label,
  value,
  locked,
}: {
  icon: typeof BarChart3
  label: string
  value: number
  locked?: boolean
}) {
  return (
    <div className="flex items-center gap-3">
      <Icon size={14} className={locked ? 'text-slate-500' : 'text-emerald-400'} />
      <span className={`text-xs w-36 shrink-0 ${locked ? 'text-slate-500' : 'text-slate-300'}`}>{label}</span>
      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${locked ? 'bg-slate-600/60' : ''}`}
          style={locked ? { width: `${value}%` } : { width: `${value}%`, backgroundColor: scoreColor(value) }}
        />
      </div>
      {locked ? (
        <Lock size={12} className="text-slate-500 shrink-0" />
      ) : (
        <span className="text-xs font-semibold text-white w-6 text-right shrink-0">{value}</span>
      )}
    </div>
  )
}

function ModalShell({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="relative bg-slate-900 border border-white/10 rounded-3xl max-w-lg w-full shadow-2xl max-h-[92vh] overflow-y-auto dark-scroll"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-500 hover:text-white hover:bg-white/10 transition"
        >
          <X size={16} />
        </button>
        {children}
      </div>
    </div>
  )
}

/* -------------------------- Fuel & EV comprehensive suburb GIS report */

const REPORT_INCLUDES = [
  'Getis-Ord Gi* hotspot & gap mapping',
  'SVM suitability surface (cross-validated)',
  'OLS regression — ranked site drivers, p-values',
  'Pearson correlation analysis',
  'On-market listings scored as candidate sites',
  'DC-fast vs AC destination charger split (EV)',
  'Corridor gap analysis on real AADT',
  'Methodology & data provenance appendix',
  'Board-ready PDF, delivered instantly',
]

export function FullReportModal({
  areaLabel,
  siteName,
  onClose,
}: {
  areaLabel: string
  siteName?: string
  onClose: () => void
}) {
  return (
    <ModalShell onClose={onClose}>
      <div className="p-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/25">
            <FileDown size={22} className="text-slate-950" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white leading-tight">Fuel & EV comprehensive GIS report</h2>
            <p className="text-sm text-slate-400">{siteName ?? areaLabel} — full suburb analysis</p>
          </div>
        </div>

        {/* Every criterion, unlocked — free vs report */}
        <div className="rounded-2xl bg-slate-950/70 border border-white/5 p-5 mb-5">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Free preview
          </p>
          <div className="space-y-2.5 mb-4">
            <CriterionRow icon={BarChart3} label="Traffic volume" value={86} />
            <CriterionRow icon={Landmark} label="Population density" value={74} />
            <CriterionRow icon={Swords} label="Low competition" value={91} />
            <CriterionRow icon={CornerUpRight} label="Accessibility" value={68} />
          </div>
          <p className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Sparkles size={11} /> Unlocked in the report
          </p>
          <div className="space-y-2.5">
            <CriterionRow icon={TrendingUp} label="SVM suitability" value={84} locked />
            <CriterionRow icon={BarChart3} label="Gi* hotspot confidence" value={95} locked />
            <CriterionRow icon={Landmark} label="Median income fit" value={82} locked />
            <CriterionRow icon={TrendingUp} label="Revenue potential" value={78} locked />
          </div>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed mb-5">
          Built on published spatial statistics — Getis-Ord Gi* hotspot analysis,
          OLS regression, Pearson correlation and RBF-kernel SVM suitability
          modelling over a 1&nbsp;km analysis grid of open Australian data. Model
          performance (cross-validated AUC, R²) is printed in every report.
        </p>

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 mb-6">
          {REPORT_INCLUDES.map(item => (
            <li key={item} className="flex items-start gap-2 text-[13px] text-slate-300">
              <Check size={14} className="text-emerald-400 shrink-0 mt-0.5" />
              {item}
            </li>
          ))}
        </ul>

        <div className="flex items-end justify-between mb-5">
          <div>
            <p className="text-3xl font-bold text-white leading-none">
              ${PRICES.report} <span className="text-sm font-medium text-slate-400">AUD</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">One-time · per suburb · instant delivery</p>
          </div>
        </div>

        <button className="w-full py-3.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full font-bold transition">
          Get the comprehensive report — ${PRICES.report}
        </button>
        <button
          onClick={onClose}
          className="w-full py-3 text-slate-500 hover:text-slate-300 text-sm transition"
        >
          Maybe later — stay on the free GIS preview
        </button>
      </div>
    </ModalShell>
  )
}

/* ---------------------------------- consultancy painted door (D-016) */

const CONSULT_INCLUDES = [
  'The same spatial-statistics engine — Gi*, OLS, SVM, correlation',
  'Custom-modelled criteria weights for your vertical',
  'Analyst-prepared report and walkthrough',
  'Portfolio and multi-site comparisons',
  'Site visits and shortlist validation on request',
]

export function ConsultancyModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <ModalShell onClose={onClose}>
      <div className="p-8">
        <div className="flex items-center gap-4 mb-2">
          <div className="w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-br from-slate-200 to-slate-400 flex items-center justify-center shadow-lg shadow-slate-500/25">
            <CalendarClock size={22} className="text-slate-950" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white leading-tight">Consultancy engagement</h2>
            <p className="text-sm text-slate-300 font-medium">Takeaway, café, restaurant & every other vertical</p>
          </div>
        </div>

        <p className="text-sm text-slate-400 leading-relaxed my-5">
          Our self-serve product is focused on fuel and EV charging — the
          verticals our traffic data predicts best. For other business types we
          run the same statistical engine as a professional engagement, with
          criteria modelled specifically for your business.
        </p>

        <ul className="space-y-2.5 mb-6">
          {CONSULT_INCLUDES.map(item => (
            <li key={item} className="flex items-start gap-2.5 text-[13px] text-slate-300">
              <Check size={14} className="text-emerald-400 shrink-0 mt-0.5" />
              {item}
            </li>
          ))}
        </ul>

        <button
          onClick={() => navigate('/contact')}
          className="w-full py-3.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full font-bold transition flex items-center justify-center gap-2"
        >
          <CalendarClock size={16} />
          Contact us — scope your engagement
        </button>
        <button
          onClick={onClose}
          className="w-full py-3 text-slate-500 hover:text-slate-300 text-sm transition"
        >
          Back to Fuel & EV analysis
        </button>

        <p className="text-[11px] text-slate-500 text-center mt-2">
          Building a fuel or EV network?{' '}
          <button onClick={() => navigate('/contact')} className="text-amber-300 hover:text-amber-200 font-medium">
            Talk to us about portfolio work
          </button>
        </p>
      </div>
    </ModalShell>
  )
}
