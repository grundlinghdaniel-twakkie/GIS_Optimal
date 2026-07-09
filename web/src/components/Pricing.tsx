import { Check, Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PRICES } from '../lib/constants'

type Accent = 'standard' | 'popular' | 'specialist'

const PLANS: {
  name: string
  price: string
  per: string
  description: string
  features: string[]
  cta: string
  ctaTo: string
  accent: Accent
  badge?: string
}[] = [
  {
    name: 'Free GIS preview',
    price: '$0',
    per: '',
    description: 'Score any suburb for fuel & EV in seconds',
    features: [
      'Fuel station & EV charging verticals',
      'Ranked shortlist incl. on-market listings',
      'Opportunity & Gi* hotspot map layers',
      'Population & competitor layers',
      'Unlimited searches',
    ],
    cta: 'Start now',
    ctaTo: '/analyze',
    accent: 'standard',
  },
  {
    name: 'Fuel & EV GIS report',
    price: `$${PRICES.report}`,
    per: '/suburb',
    description: 'The full spatial-statistics working, board-ready',
    features: [
      'Everything in Free, plus:',
      'Getis-Ord Gi* hotspot & gap mapping',
      'SVM suitability modelling (cross-validated)',
      'OLS regression — ranked drivers, p-values',
      'On-market listings scored & linked',
      'DC-fast vs AC charger market split',
      'Methodology appendix · board-ready PDF',
    ],
    cta: 'Get a report',
    ctaTo: '/analyze',
    accent: 'popular',
    badge: 'The product',
  },
  {
    name: 'Consultancy',
    price: 'Custom',
    per: '',
    description: 'Every other vertical, and network-scale work',
    features: [
      'Takeaway, café, restaurant & any vertical',
      'Same statistical engine, custom-modelled criteria',
      'Fuel & EV portfolio and network rollouts',
      'Analyst-prepared reports & walkthroughs',
      'Site visits and shortlist validation',
    ],
    cta: 'Talk to us',
    ctaTo: '/contact',
    accent: 'specialist',
    badge: 'Professional services',
  },
]

const ACCENT_STYLES: Record<Accent, { card: string; badge: string; button: string }> = {
  standard: {
    card: 'bg-slate-900/60 border-white/5 hover:border-white/15',
    badge: '',
    button: 'bg-white/10 hover:bg-white/15 text-white',
  },
  popular: {
    card: 'bg-gradient-to-b from-emerald-400/15 to-slate-900 border-emerald-400/40 shadow-2xl shadow-emerald-500/10 md:-mt-4 md:pb-12',
    badge: 'bg-emerald-400 text-slate-950',
    button: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
  },
  specialist: {
    card: 'bg-gradient-to-b from-amber-400/10 to-slate-900 border-amber-300/30',
    badge: 'bg-amber-400 text-slate-950',
    button: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
  },
}

export default function Pricing() {
  const navigate = useNavigate()
  return (
    <section id="pricing" className="py-24 px-6 bg-slate-950">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold text-emerald-400 tracking-widest uppercase mb-3">Pricing</p>
          <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-4">
            Enterprise-grade GIS, a fraction of enterprise price.
          </h2>
          <p className="text-lg text-slate-400">
            Fuel & EV site selection is the product — preview free, pay per
            suburb for the full statistical working. Everything else is a
            consultancy engagement.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto items-start">
          {PLANS.map(plan => {
            const style = ACCENT_STYLES[plan.accent]
            return (
              <div key={plan.name} className={`rounded-2xl p-8 border transition ${style.card}`}>
                {plan.badge && (
                  <span
                    className={`inline-flex items-center gap-1.5 mb-4 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${style.badge}`}
                  >
                    {plan.accent === 'specialist' && <Lock size={11} />}
                    {plan.badge}
                  </span>
                )}
                <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                <p className="text-sm text-slate-400 mb-6">{plan.description}</p>
                <div className="mb-7">
                  <span className="text-5xl font-bold text-white tracking-tight">{plan.price}</span>
                  {plan.per && <span className="text-slate-400 ml-1">{plan.per}</span>}
                </div>
                <button
                  onClick={() => navigate(plan.ctaTo)}
                  className={`w-full py-3 rounded-full font-semibold transition mb-8 ${style.button}`}
                >
                  {plan.cta}
                </button>
                <ul className="space-y-3.5">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-3 text-[15px]">
                      <Check
                        size={17}
                        className={`shrink-0 mt-0.5 ${plan.accent === 'specialist' ? 'text-amber-300' : 'text-emerald-400'}`}
                      />
                      <span className="text-slate-300">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <p className="text-center text-sm text-slate-500 mt-10">
          Rolling out a charging network or fuel portfolio?{' '}
          <button onClick={() => navigate('/contact')} className="text-emerald-400 hover:text-emerald-300 font-medium">
            Talk to us
          </button>{' '}
          — high-capex sites, done properly, is exactly what we do.
        </p>
      </div>
    </section>
  )
}
