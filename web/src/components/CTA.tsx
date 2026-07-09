import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function CTA() {
  const navigate = useNavigate()
  return (
    <section className="py-24 px-6 bg-slate-950">
      <div className="max-w-5xl mx-auto rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/15 via-slate-900 to-cyan-500/10 p-12 md:p-20 text-center relative overflow-hidden">
        {/* Soft glow */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 bg-emerald-400/20 blur-3xl rounded-full pointer-events-none" />

        <h2 className="relative text-4xl md:text-6xl font-bold text-white tracking-tight mb-6">
          Your next site is
          <br />
          already on the map.
        </h2>
        <p className="relative text-lg md:text-xl text-slate-300 mb-10 max-w-xl mx-auto">
          Search any Australian suburb and watch the Opportunity layer light up
          the cells the model rates and nobody serves — free, no credit card,
          no sales call.
        </p>
        <button
          onClick={() => navigate('/analyze')}
          className="relative group inline-flex items-center gap-2.5 px-9 py-4 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full font-bold text-lg transition shadow-xl shadow-emerald-500/30"
        >
          Start free analysis
          <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
        </button>
      </div>
    </section>
  )
}
