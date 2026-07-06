import { ArrowRight, Database } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import HeroMap from './HeroMap'

export default function Hero() {
  const navigate = useNavigate()
  return (
    <header className="relative min-h-screen flex items-center overflow-hidden bg-slate-950">
      <HeroMap />

      <div className="relative max-w-7xl mx-auto px-6 pt-28 pb-20 w-full">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm font-medium text-emerald-300">
              Site selection intelligence · Built for Australia
            </span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold text-white tracking-tight leading-[1.05] mb-6">
            Know where to build
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 to-cyan-400">
              before you buy the land.
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-300 leading-relaxed mb-10 max-w-2xl">
            Cartolith scores every candidate site for your next QSR, café,
            restaurant or fuel stop in any Australian suburb — real traffic,
            demographics, competition and access — in seconds, not months of
            consulting.
          </p>

          <div className="flex flex-col sm:flex-row gap-4">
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

          <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-slate-400">
            <span>No credit card</span>
            <span className="hidden sm:block w-px h-4 bg-white/15" />
            <span>ABS Census 2021</span>
            <span className="hidden sm:block w-px h-4 bg-white/15" />
            <span>State traffic counts (AADT)</span>
            <span className="hidden sm:block w-px h-4 bg-white/15" />
            <span>Results in under a minute</span>
          </div>
        </div>
      </div>

      {/* Live-map hint, bottom right */}
      <div className="absolute bottom-6 right-6 hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900/80 backdrop-blur border border-white/10 text-xs text-slate-300">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        Live scoring — Brisbane, QLD
      </div>
    </header>
  )
}
