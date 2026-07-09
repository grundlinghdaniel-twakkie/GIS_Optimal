import { useState, type ReactNode } from 'react'
import { ChevronDown, Eye, EyeOff, Layers, Sparkles } from 'lucide-react'
import type { AnalysisSurface, LayerToggles } from './MapWidget'
import type { DataState } from '../lib/provider'
import { DATA_STATS } from '../lib/constants'
import type { BusinessType } from '../lib/sites'

/** Overlay rows in the layer list. The criterion-linked layers
 * (traffic/population/competitors) also gate their weight in the composite —
 * hiding one removes it from the scoring model behind the scenes
 * (owner-directed coupling, 2026-07-09; weights themselves stay internal). */
type OverlayKey = 'sites' | 'competitors' | 'traffic' | 'population' | 'income'

interface OverlayDef {
  key: OverlayKey
  label: string
  desc: string
  swatch: ReactNode
  /** Feeds the site-score model — hiding it re-ranks the shortlist */
  scored?: boolean
}

interface SurfaceDef {
  key: Exclude<AnalysisSurface, 'none'>
  label: string
  tag?: string
  desc: string
  gradientClass: string
}

/** Customer-facing names for the statistical surfaces — the science stays
 * in the description line, the label sells the insight. */
const SURFACES: SurfaceDef[] = [
  {
    key: 'opportunity',
    label: 'Opportunity zones',
    tag: 'Flagship',
    desc: 'Locations our models rate highly that no competitor serves — the clearest build signals.',
    gradientClass: 'from-cyan-500/30 via-teal-400/60 to-emerald-300/90',
  },
  {
    key: 'demand',
    label: 'Demand gap',
    tag: 'Regression',
    desc: 'Where traffic, population and income predict more sites than exist today (OLS regression).',
    gradientClass: 'from-orange-400/60 via-slate-400/15 to-teal-400/90',
  },
  {
    key: 'suitability',
    label: 'Suitability model',
    desc: `Machine-learned fit of every 1 km cell for this business (SVM, AUC ${DATA_STATS.svmAucRange}).`,
    gradientClass: 'from-cyan-400/15 via-cyan-400/50 to-cyan-300/90',
  },
  {
    key: 'hotspots',
    label: 'Competition hotspots',
    desc: 'Statistically significant competitor clusters (red) and market gaps (blue) — Getis-Ord Gi*.',
    gradientClass: 'from-blue-500/80 via-slate-400/15 to-red-600/80',
  },
]

function Dot({ className }: { className: string }) {
  return <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${className}`} />
}

function Ramp({ className }: { className: string }) {
  return <span className={`w-5 h-2.5 rounded-sm shrink-0 bg-gradient-to-r ${className}`} />
}

function Section({
  icon,
  title,
  subtitle,
  defaultOpen = true,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle?: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-t border-white/5">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-5 py-2.5 text-left group"
      >
        <span className="text-slate-500">{icon}</span>
        <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider group-hover:text-white transition">
          {title}
        </span>
        <ChevronDown
          size={13}
          className={`ml-auto text-slate-500 transition-transform ${open ? '' : '-rotate-90'}`}
        />
      </button>
      {open && (
        <div className="px-5 pb-3">
          {subtitle && <p className="text-[11px] text-slate-500 mb-2 -mt-0.5">{subtitle}</p>}
          {children}
        </div>
      )}
    </div>
  )
}

export interface AnalysisControlsProps {
  layers: LayerToggles
  onLayersChange: (patch: Partial<LayerToggles>) => void
  business: BusinessType
  dataState: DataState
}

export default function AnalysisControls({
  layers,
  onLayersChange,
  business,
  dataState,
}: AnalysisControlsProps) {
  const competitorNoun = business === 'ev' ? 'EV chargers' : 'fuel stations'

  const overlays: OverlayDef[] = [
    {
      key: 'sites',
      label: 'Candidate sites',
      desc: 'Ranked build locations & on-market listings',
      swatch: <Dot className="bg-emerald-400 ring-2 ring-emerald-400/30" />,
    },
    {
      key: 'competitors',
      label: 'Competitors',
      desc: `Existing ${competitorNoun} — OpenStreetMap`,
      swatch: <Dot className="bg-red-400" />,
      scored: true,
    },
    {
      key: 'traffic',
      label: 'Traffic (AADT)',
      desc: 'QLD TMR road counts — zoom 10+, click a point',
      swatch: <Ramp className="from-yellow-300 via-amber-400 to-red-500" />,
      scored: true,
    },
    {
      key: 'population',
      label: 'Population',
      desc: 'ABS Census 2021 residents per SA2',
      swatch: <Ramp className="from-sky-400/20 via-sky-400/50 to-blue-600/80" />,
      scored: true,
    },
    {
      key: 'income',
      label: 'Median income',
      desc: 'ABS Census $/wk personal',
      swatch: <Ramp className="from-violet-400/20 via-violet-400/50 to-violet-600/80" />,
    },
  ]

  const setSurface = (key: Exclude<AnalysisSurface, 'none'>) =>
    onLayersChange({ analysis: layers.analysis === key ? 'none' : key })

  return (
    <div>
      {/* ------- Map layers (ArcGIS-style list) ------- */}
      <Section icon={<Layers size={13} />} title="Map layers">
        <div className="space-y-0.5 -mx-2">
          {overlays.map(o => {
            const on = layers[o.key]
            return (
              <div
                key={o.key}
                className={`flex items-center gap-2.5 px-2 py-1.5 rounded-lg transition ${
                  on ? '' : 'opacity-45'
                } hover:bg-white/[0.04]`}
              >
                <button
                  onClick={() => onLayersChange({ [o.key]: !on })}
                  title={
                    o.scored
                      ? `${on ? 'Hide' : 'Show'} layer — scoring adapts to the layers in view`
                      : on
                        ? 'Hide layer'
                        : 'Show layer'
                  }
                  aria-label={`${on ? 'Hide' : 'Show'} ${o.label}`}
                  className={`shrink-0 transition ${on ? 'text-emerald-300 hover:text-white' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  {on ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
                {o.swatch}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-200 leading-tight">{o.label}</p>
                  <p className="text-[10px] text-slate-500 truncate">{o.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      {/* ------- Location intelligence (statistical surfaces) ------- */}
      <Section
        icon={<Sparkles size={13} />}
        title="Location intelligence"
        subtitle={`Analysis surfaces built from ${DATA_STATS.analysisCells} statistical cells — one at a time; tap the active one to clear.`}
      >
        <div className="space-y-1.5">
          {SURFACES.map(s => {
            const active = layers.analysis === s.key
            return (
              <button
                key={s.key}
                onClick={() => setSurface(s.key)}
                aria-pressed={active}
                className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'bg-cyan-400/10 border-cyan-400/40'
                    : 'bg-slate-900/50 border-white/5 hover:border-white/20'
                }`}
              >
                <span
                  className={`mt-0.5 w-7 h-3 rounded-sm shrink-0 bg-gradient-to-r ${s.gradientClass}`}
                />
                <span className="flex-1 min-w-0">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    {s.label}
                    {s.tag && (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-300 bg-emerald-400/10 border border-emerald-400/25 rounded-full px-1.5 py-px">
                        {s.tag}
                      </span>
                    )}
                    {active && (
                      <span className="ml-auto flex items-center gap-1 text-[10px] font-semibold text-cyan-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                        on map
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-500 leading-snug block mt-0.5">{s.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
        {dataState !== 'live' && (
          <p className="mt-2 text-[10px] text-amber-300/90 leading-snug">
            This search is scored from sample data — the statistical grid currently covers
            Queensland and needs the live service, so surfaces may not paint here.
          </p>
        )}
      </Section>
    </div>
  )
}
