import { Menu, X, MapPin, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9'
  const text = size === 'sm' ? 'text-base' : 'text-xl'
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${box} rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/25`}>
        <MapPin size={size === 'sm' ? 15 : 18} className="text-slate-950" strokeWidth={2.5} />
      </div>
      <span className={`${text} font-bold tracking-tight text-white`}>
        Cartolith
        <span className="text-emerald-400">.</span>
      </span>
    </div>
  )
}

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false)
  const navigate = useNavigate()

  const links = [
    { href: '#product', label: 'Product' },
    { href: '#method', label: 'Method' },
    { href: '#data', label: 'Data' },
    { href: '#pricing', label: 'Pricing' },
  ]

  return (
    <nav className="fixed w-full z-50 bg-slate-950/70 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex justify-between items-center">
        <a href="#" className="shrink-0"><Logo /></a>

        <div className="hidden md:flex items-center gap-8">
          {links.map(l => (
            <a key={l.href} href={l.href} className="text-sm text-slate-300 hover:text-white transition">
              {l.label}
            </a>
          ))}
          <button
            onClick={() => navigate('/analyze')}
            className="group flex items-center gap-2 px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-full text-sm font-semibold transition shadow-lg shadow-emerald-500/20"
          >
            Start free analysis
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        <button className="md:hidden text-white" onClick={() => setIsOpen(!isOpen)} aria-label="Menu">
          {isOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        {isOpen && (
          <div className="absolute top-full left-0 right-0 bg-slate-950/95 backdrop-blur-xl border-b border-white/5 md:hidden">
            <div className="flex flex-col gap-1 p-4">
              {links.map(l => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-3 text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition"
                >
                  {l.label}
                </a>
              ))}
              <button
                onClick={() => navigate('/analyze')}
                className="mt-2 w-full px-5 py-3 bg-emerald-400 text-slate-950 rounded-full font-semibold"
              >
                Start free analysis
              </button>
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
