import { Car, Users, Swords, CornerUpRight, TrendingUp, FileText, Search, Cpu, FileDown } from 'lucide-react'
import { PRICES } from '../lib/constants'

const FEATURES = [
  {
    icon: Car,
    title: 'Traffic volume (AADT)',
    description: 'Annual average daily traffic from state government counters — the #1 predictor of fuel and EV charging site performance.',
  },
  {
    icon: Users,
    title: 'Demographics that matter',
    description: 'Resident population and income within 1km, straight from ABS Census 2021.',
  },
  {
    icon: Swords,
    title: 'Competition density',
    description: 'Every competitor in your category within 500m — mapped from live OpenStreetMap data and weighed against your site.',
  },
  {
    icon: CornerUpRight,
    title: 'Access & turn-in',
    description: 'Road network density, corner positions and ease of entry — the details that make or break a fuel or charging site.',
  },
  {
    icon: TrendingUp,
    title: 'Revenue potential',
    description: 'Volume estimates from comparable-site modelling, so you can rank sites in dollars, not vibes.',
  },
  {
    icon: FileText,
    title: 'Board-ready GIS reports',
    description: `A $${PRICES.report} comprehensive spatial-statistics report you can put in front of stakeholders — not a $50k consulting engagement.`,
  },
]

const STEPS = [
  {
    icon: Search,
    num: '01',
    title: 'Search any suburb',
    desc: 'Type a suburb anywhere in Australia. We pull on-market listings and every viable corridor site in the area.',
  },
  {
    icon: Cpu,
    num: '02',
    title: 'We run the spatial statistics',
    desc: 'Getis-Ord Gi* hotspot analysis, SVM suitability modelling and multi-criteria scoring across traffic, demographics, competition and access — weighted for fuel and EV site drivers.',
  },
  {
    icon: FileDown,
    num: '03',
    title: 'Act on the answer',
    desc: `Ranked shortlist free, on screen. The comprehensive suburb GIS report — full statistical working, revenue estimates, PDF — for $${PRICES.report}.`,
  },
]

export default function Features() {
  return (
    <section id="product" className="py-24 px-6 bg-slate-950">
      <div className="max-w-7xl mx-auto">
        {/* How it works */}
        <div className="mb-28">
          <p className="text-sm font-semibold text-emerald-400 tracking-widest uppercase mb-3">How it works</p>
          <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-16 max-w-2xl">
            From suburb name to site shortlist in under a minute.
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map(step => (
              <div key={step.num} className="relative p-8 rounded-2xl bg-slate-900/60 border border-white/5">
                <span className="absolute top-6 right-7 text-5xl font-bold text-white/5">{step.num}</span>
                <div className="w-11 h-11 rounded-xl bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center mb-5">
                  <step.icon size={20} className="text-emerald-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
                <p className="text-slate-400 leading-relaxed text-[15px]">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Feature grid */}
        <div>
          <p className="text-sm font-semibold text-emerald-400 tracking-widest uppercase mb-3">Why sites win</p>
          <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-4 max-w-2xl">
            Every factor that makes a site work.
          </h2>
          <p className="text-lg text-slate-400 mb-16 max-w-2xl">
            Generic location tools average across every industry. Cartolith weights
            each criterion the way high-capex sites actually behave — fuel lives on
            corridor capture, EV charging on corridor gaps the network hasn't
            reached yet.
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(f => (
              <div
                key={f.title}
                className="group p-7 rounded-2xl bg-slate-900/60 border border-white/5 hover:border-emerald-400/30 hover:bg-slate-900 transition"
              >
                <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center mb-5 group-hover:bg-emerald-400/10 transition">
                  <f.icon size={20} className="text-emerald-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{f.title}</h3>
                <p className="text-slate-400 leading-relaxed text-[15px]">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
