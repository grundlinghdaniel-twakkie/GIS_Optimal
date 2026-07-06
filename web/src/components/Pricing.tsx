import { Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const PLANS = [
  {
    name: 'Free analysis',
    price: '$0',
    per: '',
    description: 'Score any suburb in seconds',
    features: [
      'Ranked site shortlist on the map',
      'Composite scores for every site',
      'Traffic, population & competition signals',
      'Unlimited searches',
    ],
    cta: 'Start now',
    highlighted: false,
  },
  {
    name: 'Detailed report',
    price: '$20',
    per: '/report',
    description: 'The full working, board-ready',
    features: [
      'Everything in Free, plus:',
      'Full multi-criteria breakdown per site',
      'Revenue potential estimates',
      'Competitor map (500m radius)',
      'Strategic recommendations',
      'Downloadable PDF',
    ],
    cta: 'Get a report',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    per: '',
    description: 'Portfolios & bespoke criteria',
    features: [
      'Everything in Report, plus:',
      'Multi-site portfolio comparison',
      'Custom scoring criteria',
      'Dedicated GIS analyst',
      'White-label & presentation support',
    ],
    cta: 'Talk to us',
    highlighted: false,
  },
]

export default function Pricing() {
  const navigate = useNavigate()
  return (
    <section id="pricing" className="py-24 px-6 bg-slate-950">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold text-emerald-400 tracking-widest uppercase mb-3">Pricing</p>
          <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-4">
            A site decision for the price of lunch.
          </h2>
          <p className="text-lg text-slate-400">Start free. Pay only when you want the full working.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto items-start">
          {PLANS.map(plan => (
            <div
              key={plan.name}
              className={`rounded-2xl p-8 border transition ${
                plan.highlighted
                  ? 'bg-gradient-to-b from-emerald-400/15 to-slate-900 border-emerald-400/40 shadow-2xl shadow-emerald-500/10 md:-mt-4 md:pb-12'
                  : 'bg-slate-900/60 border-white/5 hover:border-white/15'
              }`}
            >
              {plan.highlighted && (
                <span className="inline-block mb-4 px-3 py-1 rounded-full bg-emerald-400 text-slate-950 text-xs font-bold uppercase tracking-wide">
                  Most popular
                </span>
              )}
              <h3 className="text-lg font-bold text-white">{plan.name}</h3>
              <p className="text-sm text-slate-400 mb-6">{plan.description}</p>
              <div className="mb-7">
                <span className="text-5xl font-bold text-white tracking-tight">{plan.price}</span>
                {plan.per && <span className="text-slate-400 ml-1">{plan.per}</span>}
              </div>
              <button
                onClick={() => navigate(plan.name === 'Enterprise' ? '/contact' : '/analyze')}
                className={`w-full py-3 rounded-full font-semibold transition mb-8 ${
                  plan.highlighted
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                    : 'bg-white/10 hover:bg-white/15 text-white'
                }`}
              >
                {plan.cta}
              </button>
              <ul className="space-y-3.5">
                {plan.features.map(f => (
                  <li key={f} className="flex items-start gap-3 text-[15px]">
                    <Check size={17} className="text-emerald-400 shrink-0 mt-0.5" />
                    <span className="text-slate-300">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
