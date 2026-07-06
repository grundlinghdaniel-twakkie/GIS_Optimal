import { Link } from 'react-router-dom'
import { Logo } from './Navigation'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Analyse a suburb', href: '/analyze', route: true },
      { label: 'Product', href: '#product' },
      { label: 'Data & methodology', href: '#data' },
      { label: 'Pricing', href: '#pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Contact', href: '/contact', route: true },
      { label: 'About', href: '#' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy Policy', href: '#' },
      { label: 'Terms of Service', href: '#' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="bg-slate-950 border-t border-white/5 py-16 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-4 gap-10 mb-12">
          <div>
            <Logo size="sm" />
            <p className="text-sm text-slate-400 mt-4 leading-relaxed">
              Fuel site selection intelligence, built for Australia on open
              government data.
            </p>
          </div>
          {COLUMNS.map(col => (
            <div key={col.title}>
              <h4 className="font-semibold text-white mb-4 text-sm tracking-wide">{col.title}</h4>
              <ul className="space-y-2.5 text-sm">
                {col.links.map(l => (
                  <li key={l.label}>
                    {l.route ? (
                      <Link to={l.href} className="text-slate-400 hover:text-white transition">{l.label}</Link>
                    ) : (
                      <a href={l.href} className="text-slate-400 hover:text-white transition">{l.label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-slate-500">© 2026 Cartolith. Made in Australia 🇦🇺</p>
          <p className="text-xs text-slate-600">
            Data: ABS Census 2021 · QLD Transport & Main Roads · © OpenStreetMap contributors
          </p>
        </div>
      </div>
    </footer>
  )
}
