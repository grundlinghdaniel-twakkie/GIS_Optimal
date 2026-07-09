import { useState, type ReactNode } from 'react'
import { ChevronDown, Eye, EyeOff, FlaskConical, Layers, SlidersHorizontal } from 'lucide-react'
import type { AnalysisSurface, LayerToggles } from './MapWidget'
import type { DataState } from '../lib/provider'
import { CRITERION_KEYS, normaliseWeights, type CriterionKey } from '../lib/scoring'
import { DATA_STATS } from '../lib/constants'
import type { BusinessType, SiteCriteria } from '../lib/sites'

/** Overlay rows in the layer list. `criterion` links a layer to its weight
 * in the composite: hiding the layer removes the criterion from the model
 * (owner-directed coupling, 2026-07-09). */
type OverlayKey = 'sites' | 'competitors' | 'traffic' | 'population' | 'income'

interface OverlayDef {
  key: OverlayKey
  label: string
  desc: string
  swatch: ReactNode
  criterion?: CriterionKey
}

const CRITERION_LABELS: Record<CriterionKey, string> = {
  traffic: 'Traffic',
  population: 'Population',
  competition: 'Low competition',
  accessibility: 'Accessibility',
}

/** Which map layer gates each criterion (accessibility is model-only) */
const CRITERION_LAYER: Partial<Record<CriterionKey, OverlayKey>> = {
  traffic: 'traffic',
  population: 'population',
  competition: 'competitors',
}

interface SurfaceDef {
  key: Exclude<AnalysisSurface, 'none'>
  label: string
  tag?: string
  desc: string
  gradientClass: string
}

const SURFACES: SurfaceDef[] = [
  {
    key: 'opportunity',
    label: 'Opportunity',
    tag: 'Flagship',
    desc: 'High-suitability cells no one serves yet — build here.',
    gradientClass: 'from-cyan-500/30 via-teal-400/60 to-emerald-300/90',
  },
  {
    key: 'suitability',
    label: 'SVM suitability',
    desc: `Calibrated RBF-SVM fit per 1 km hex (AUC ${DATA_STATS.svmAucRange}).`,
    gradientClass: 'from-cyan-400/15 via-cyan-400/50 to-cyan-300/90',
  },
  {
    key: 'hotspots',
    label: 'Gi* hotspots',
    desc: 'Getis-Ord Gi* clustering of competitors — blue gap, red saturated.',
    gradientClass: 'from-blue-500/80 via-slate-400/15 to-red-600/80',
  },
]

function Dot({ className }: { className: string }) {
  return <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${className}`} />
}

function Ramp({ className }: { className: string }) {
  return <span className={`w-5 h-2.5 rounded-sm shrink-0 bg-gradient-to-r ${className}`} />
}

/** Rounded percentages that always total exactly 100 (largest remainder) */
function displayPercents(eff: SiteCriteria): Record<CriterionKey, number> {
  const raw = CRITERION_KEYS.map(k => eff[k] * 100)
  const floors = raw.map(Math.floor)
  let remainder = 100 - floors.reduce((a, b) => a + b, 0)
  const total = raw.reduce((a, b) => a + b, 0)
  if (total < 1) remainder = 0 // everything disabled — show zeros, not phantom %
  const order = raw
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac)
  for (let n = 0; n < remainder; n++) floors[order[n % order.length].i] += 1
  return Object.fromEntries(CRITERION_KEYS.map((k, i) => [k, floors[i]])) as Record<
    CriterionKey,
    number
  >
}

function Section({
  icon,
  title,
  subtitle,
  right,
  defaultOpen = true,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle?: string
  right?: ReactNode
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
        {right}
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
  businessLabel: string
  /** Active raw weights — the vertical's defaults or the user's custom set */
  weights: SiteCriteria
  customWeights: boolean
  onWeightsChange: (w: SiteCriteria) => void
  onResetWeights: () => void
  dataState: DataState
}

export default function AnalysisControls({
  layers,
  onLayersChange,
  business,
  businessLabel,
  weights,
  customWeights,
  onWeightsChange,
  onResetWeights,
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
      criterion: 'competition',
    },
    {
      key: 'traffic',
      label: 'Traffic (AADT)',
      desc: 'QLD TMR road counts — zoom 10+, click a point',
      swatch: <Ramp className="from-yellow-300 via-amber-400 to-red-500" />,
      criterion: 'traffic',
    },
    {
      key: 'population',
      label: 'Population',
      desc: 'ABS Census 2021 residents per SA2',
      swatch: <Ramp className="from-sky-400/20 via-sky-400/50 to-blue-600/80" />,
      criterion: 'population',
    },
    {
      key: 'income',
      label: 'Median income',
      desc: 'ABS Census $/wk personal — visual layer',
      swatch: <Ramp className="from-violet-400/20 via-violet-400/50 to-violet-600/80" />,
    },
  ]

  const enabled: Record<CriterionKey, boolean> = {
    traffic: layers.traffic,
    population: layers.population,
    competition: layers.competitors,
    accessibility: true,
  }
  const eff = normaliseWeights(weights, enabled)
  const percents = displayPercents(eff)
  const enabledKeys = CRITERION_KEYS.filter(k => enabled[k])

  /** Set one criterion's share; rescale the other enabled criteria so the
   * shares (and the sliders) always total 100%. */
  const handleSlide = (key: CriterionKey, pct: number) => {
    const p = pct / 100
    const others = enabledKeys.filter(k => k !== key)
    const othersSum = others.reduce((s, k) => s + eff[k], 0)
    const next = { ...weights, [key]: p }
    for (const k of others) {
      next[k] = othersSum > 0 ? (eff[k] * (1 - p)) / othersSum : (1 - p) / others.length
    }
    onWeightsChange(next)
  }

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
                  title={on ? 'Hide layer' : 'Show layer'}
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
                {o.criterion && (
                  <span
                    title={
                      on
                        ? `${CRITERION_LABELS[o.criterion]} carries ${percents[o.criterion]}% of the site score`
                        : 'Hidden — excluded from the scoring model'
                    }
                    className={`text-[10px] font-semibold rounded-full px-1.5 py-0.5 border shrink-0 ${
                      on
                        ? 'text-emerald-300 bg-emerald-400/10 border-emerald-400/25'
                        : 'text-slate-500 bg-slate-800/60 border-white/10'
                    }`}
                  >
                    {on ? `${percents[o.criterion]}%` : 'off'}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      {/* ------- Scoring priorities ------- */}
      <Section
        icon={<SlidersHorizontal size={13} />}
        title="Scoring priorities"
        subtitle="Weights re-rank sites live and always total 100%. Hidden layers drop out of the model."
        right={
          customWeights && (
            <button
              onClick={e => {
                e.stopPropagation()
                onResetWeights()
              }}
              className="ml-2 text-[10px] normal-case tracking-normal font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Reset to {businessLabel} defaults
            </button>
          )
        }
      >
        <div className="space-y-1.5">
          {CRITERION_KEYS.map(key => {
            const layerKey = CRITERION_LAYER[key]
            const isOn = enabled[key]
            const soloEnabled = enabledKeys.length === 1 && isOn
            return (
              <div
                key={key}
                className={`flex items-center gap-2.5 text-xs ${isOn ? '' : 'opacity-40'}`}
              >
                <span className="w-[104px] shrink-0 text-slate-400 flex items-center gap-1">
                  {CRITERION_LABELS[key]}
                  {!layerKey && (
                    <span
                      className="text-slate-600"
                      title="Model-only input — road access, corner position, turn-in ease"
                    >
                      *
                    </span>
                  )}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={percents[key]}
                  disabled={!isOn || soloEnabled}
                  onChange={e => handleSlide(key, Number(e.target.value))}
                  className="flex-1 h-1 accent-emerald-400 cursor-pointer disabled:cursor-not-allowed"
                  aria-label={`${CRITERION_LABELS[key]} weight`}
                />
                <span className="w-9 text-right font-semibold text-slate-300">
                  {isOn ? `${percents[key]}%` : '—'}
                </span>
              </div>
            )
          })}
        </div>
      </Section>

      {/* ------- GIS processes (statistical surfaces) ------- */}
      <Section
        icon={<FlaskConical size={13} />}
        title="GIS processes"
        subtitle={`Statistical surfaces on a ${DATA_STATS.analysisCells}-cell hex grid — one at a time; tap the active one to turn it off.`}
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
