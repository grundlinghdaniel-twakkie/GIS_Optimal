// The anti-Placer credibility section (D-013/D-015): Placer sells a black-box
// foot-traffic panel; we sell published spatial statistics with the working
// shown. Named methods, honest performance figures, plain-English answers.

import { Flame, GitCompareArrows, BrainCircuit, LineChart, BadgeCheck } from 'lucide-react'
import { DATA_STATS } from '../lib/constants'

const METHODS = [
  {
    icon: Flame,
    name: 'Getis-Ord Gi* hotspot analysis',
    since: 'Getis & Ord, 1992',
    answers: 'Where are stations and chargers already clustered — and where are the statistically significant gaps?',
    detail:
      'Every existing fuel station and EV charger, mapped onto a 1 km hexagon grid and tested for clustering at 90/95/99% confidence. Red is a saturated cluster; the cold cells on a busy corridor are the opening.',
  },
  {
    icon: BrainCircuit,
    name: 'SVM suitability modelling',
    since: 'Support Vector Machine, RBF kernel',
    answers: 'Given traffic, population, income and road access — does this cell look like the sites that already work?',
    detail: `Trained on where stations and chargers actually operate today, cross-validated at AUC ${DATA_STATS.svmAucRange}. The Opportunity layer shows cells the model rates highly that nobody serves yet.`,
  },
  {
    icon: LineChart,
    name: 'OLS regression',
    since: 'Ordinary Least Squares, full inference',
    answers: 'Which site drivers actually explain where the network is — coefficients, t statistics, p-values?',
    detail:
      "Ranked drivers with standardised betas and R² printed per vertical. Queensland's EV network shows R² = 0.17 against demand fundamentals — it doesn't follow demand yet. That gap is the first-mover case.",
  },
  {
    icon: GitCompareArrows,
    name: 'Pearson correlation analysis',
    since: 'r values, with p-values',
    answers: 'Which factors move together across the grid — and which are noise?',
    detail:
      'The full correlation matrix between traffic, demographics, station and charger presence is computed across the grid and printed in your report, so every number is defensible.',
  },
]

const STATS = [
  { value: DATA_STATS.analysisCells, label: 'analysis cells (1 km hex grid)' },
  { value: DATA_STATS.trafficPoints, label: 'AADT traffic counts' },
  { value: DATA_STATS.stationsChargers, label: 'stations & chargers mapped (incl. DC-fast split)' },
  { value: DATA_STATS.svmAucRange, label: 'cross-validated model AUC' },
]

export default function Methodology() {
  return (
    <section id="method" className="py-24 px-6 bg-slate-950 border-y border-white/5 relative overflow-hidden">
      {/* soft accent glow */}
      <div className="absolute -top-32 left-1/3 w-[520px] h-64 bg-cyan-500/10 blur-3xl rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto relative">
        <div className="max-w-3xl mb-14">
          <p className="text-sm font-semibold text-cyan-400 tracking-widest uppercase mb-3">The method</p>
          <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-4">
            Not a black box.
            <br />
            Statistics with the working shown.
          </h2>
          <p className="text-lg text-slate-400 leading-relaxed">
            Foot-traffic panels ask you to trust a proprietary signal. Cartolith
            runs published spatial statistics — the same methods taught in every
            GIS masters program — over open Australian data, and prints the model
            performance in every report.
          </p>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6 mb-14">
          {METHODS.map(m => (
            <div
              key={m.name}
              className="rounded-2xl bg-slate-900/60 border border-white/5 p-7 hover:border-cyan-400/30 transition group"
            >
              <div className="w-11 h-11 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center mb-5 group-hover:bg-cyan-400/15 transition">
                <m.icon size={20} className="text-cyan-300" />
              </div>
              <h3 className="font-bold text-white leading-snug mb-1">{m.name}</h3>
              <p className="text-[11px] text-cyan-300/80 font-medium uppercase tracking-wider mb-4">{m.since}</p>
              <p className="text-sm text-slate-200 font-medium leading-relaxed mb-3">{m.answers}</p>
              <p className="text-sm text-slate-400 leading-relaxed">{m.detail}</p>
            </div>
          ))}
        </div>

        {/* Hard numbers strip */}
        <div className="rounded-2xl border border-white/5 bg-slate-900/40 px-8 py-7 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {STATS.map(s => (
            <div key={s.label}>
              <p className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 to-cyan-400 tracking-tight">
                {s.value}
              </p>
              <p className="text-xs text-slate-500 mt-1.5 leading-snug">{s.label}</p>
            </div>
          ))}
        </div>

        <p className="flex items-center gap-2 text-sm text-slate-500 mt-8">
          <BadgeCheck size={15} className="text-emerald-400 shrink-0" />
          Every figure above is reproducible from the open datasets listed below — nothing to take on faith.
        </p>
      </div>
    </section>
  )
}
