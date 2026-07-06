import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, MapPin, Fuel, ChevronDown, Search, Download, Lock, Loader } from 'lucide-react'
import MapWidget, { type ScoredLocation } from '../components/MapWidget'

// --- Types ---
type BusinessType = 'fuel' | 'bakery' | 'cafe'

const BUSINESS_OPTIONS: { value: BusinessType; label: string; icon: string; description: string }[] = [
  { value: 'fuel', label: 'Fuel Station', icon: '⛽', description: 'Petrol/diesel station with convenience store' },
  { value: 'bakery', label: 'Bakery', icon: '🥐', description: 'Artisan or franchise bakery' },
  { value: 'cafe', label: 'Café', icon: '☕', description: 'Coffee shop or cafe' },
]

// --- Mock scored locations (Brisbane) — will be replaced by /api/listings ---
const MOCK_LOCATIONS: ScoredLocation[] = [
  { id: '1', lng: 153.0251, lat: -27.4698, name: 'Fortitude Valley', score: 87, traffic: 'High', population: 12400, competition: 'Medium' },
  { id: '2', lng: 153.0100, lat: -27.4620, name: 'Spring Hill', score: 74, traffic: 'High', population: 8900, competition: 'Low' },
  { id: '3', lng: 153.0400, lat: -27.4800, name: 'East Brisbane', score: 62, traffic: 'Medium', population: 6200, competition: 'Low' },
  { id: '4', lng: 152.9900, lat: -27.4900, name: 'Toowong', score: 55, traffic: 'Medium', population: 9100, competition: 'High' },
  { id: '5', lng: 153.0650, lat: -27.4500, name: 'Clayfield', score: 43, traffic: 'Low', population: 4300, competition: 'High' },
  { id: '6', lng: 153.0050, lat: -27.5100, name: 'Woolloongabba', score: 91, traffic: 'High', population: 14200, competition: 'Low' },
]

function CriteriaBar({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  const pct = Math.round((value / max) * 100)
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-400 mb-1">
        <span>{label}</span>
        <span className="font-medium text-white">{pct}%</span>
      </div>
      <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            backgroundColor: pct >= 70 ? '#22c55e' : pct >= 40 ? '#f59e0b' : '#ef4444',
          }}
        />
      </div>
    </div>
  )
}

export default function AnalyzePage() {
  const navigate = useNavigate()
  const [businessType, setBusinessType] = useState<BusinessType>('fuel')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [suburb, setSuburb] = useState('')
  const [isAnalysing, setIsAnalysing] = useState(false)
  const [hasResults, setHasResults] = useState(true) // start with mock data visible
  const [selectedId, setSelectedId] = useState<string | null>('6')
  const [showPaywall, setShowPaywall] = useState(false)

  const selectedBusiness = BUSINESS_OPTIONS.find(b => b.value === businessType)!
  const selectedLocation = MOCK_LOCATIONS.find(l => l.id === selectedId)
  const topLocations = [...MOCK_LOCATIONS].sort((a, b) => b.score - a.score)

  const handleAnalyze = () => {
    setIsAnalysing(true)
    setHasResults(false)
    setTimeout(() => {
      setIsAnalysing(false)
      setHasResults(true)
      setSelectedId('6')
    }, 2000)
  }

  const handleDownloadReport = () => {
    setShowPaywall(true)
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-gray-900 flex-shrink-0">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center space-x-2 text-gray-400 hover:text-white transition text-sm"
          >
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>
          <div className="w-px h-5 bg-gray-700" />
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-blue-700 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-xs">GEO</span>
            </div>
            <span className="font-bold text-white">GIS Optimal</span>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <span className="text-xs text-gray-500">Free analysis</span>
          <button
            onClick={handleDownloadReport}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-medium transition"
          >
            <Download size={14} />
            <span>Full Report — $20</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel */}
        <aside className="w-80 bg-gray-900 border-r border-gray-800 flex flex-col flex-shrink-0 overflow-y-auto">
          {/* Controls */}
          <div className="p-5 border-b border-gray-800">
            <h2 className="text-sm font-bold text-gray-300 mb-4 uppercase tracking-wider">Location Analysis</h2>

            {/* Business Type Dropdown */}
            <div className="mb-4">
              <label className="block text-xs text-gray-500 mb-2">Business Type</label>
              <div className="relative">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg hover:border-blue-500 transition text-sm"
                >
                  <span className="flex items-center space-x-2">
                    <span>{selectedBusiness.icon}</span>
                    <span>{selectedBusiness.label}</span>
                  </span>
                  <ChevronDown size={16} className={`text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {dropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-700 rounded-lg overflow-hidden z-10 shadow-xl">
                    {BUSINESS_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => { setBusinessType(opt.value); setDropdownOpen(false) }}
                        className={`w-full px-4 py-3 text-left hover:bg-gray-700 transition text-sm flex items-start space-x-3 ${businessType === opt.value ? 'bg-gray-700' : ''}`}
                      >
                        <span className="text-lg">{opt.icon}</span>
                        <div>
                          <p className="font-medium">{opt.label}</p>
                          <p className="text-xs text-gray-500">{opt.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Suburb Search */}
            <div className="mb-4">
              <label className="block text-xs text-gray-500 mb-2">Search Area</label>
              <div className="relative">
                <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder="e.g. Brisbane, QLD"
                  value={suburb}
                  onChange={e => setSuburb(e.target.value)}
                  className="w-full pl-8 pr-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-sm placeholder-gray-600 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </div>

            {/* Analyze Button */}
            <button
              onClick={handleAnalyze}
              disabled={isAnalysing}
              className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 rounded-lg text-sm font-bold transition flex items-center justify-center space-x-2"
            >
              {isAnalysing ? (
                <>
                  <Loader size={16} className="animate-spin" />
                  <span>Analysing...</span>
                </>
              ) : (
                <>
                  <Search size={16} />
                  <span>Analyse Location</span>
                </>
              )}
            </button>
          </div>

          {/* Results List */}
          {hasResults && (
            <div className="p-5 flex-1">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                Top Locations — {selectedBusiness.label}
              </h3>
              <div className="space-y-2">
                {topLocations.map((loc, i) => (
                  <button
                    key={loc.id}
                    onClick={() => setSelectedId(loc.id)}
                    className={`w-full p-3 rounded-lg text-left transition border ${
                      selectedId === loc.id
                        ? 'bg-blue-600/20 border-blue-500'
                        : 'bg-gray-800 border-gray-700 hover:border-gray-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-gray-500">#{i + 1}</span>
                        <span className="text-sm font-medium">{loc.name}</span>
                      </div>
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: loc.score >= 80 ? '#16a34a20' : loc.score >= 60 ? '#d9770620' : '#dc262620',
                          color: loc.score >= 80 ? '#22c55e' : loc.score >= 60 ? '#f59e0b' : '#ef4444',
                        }}
                      >
                        {loc.score}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      Traffic: {loc.traffic} · Competition: {loc.competition}
                    </p>
                  </button>
                ))}
              </div>

              {/* Free tier notice */}
              <div className="mt-4 p-3 bg-blue-600/10 border border-blue-600/30 rounded-lg">
                <p className="text-xs text-blue-400 font-medium mb-1">Free Tier</p>
                <p className="text-xs text-gray-400">You're seeing basic scores. Unlock detailed multi-criteria breakdown, revenue estimates and PDF report for $20.</p>
                <button
                  onClick={handleDownloadReport}
                  className="mt-2 text-xs text-blue-400 hover:text-blue-300 underline"
                >
                  Get full report →
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Map */}
        <main className="flex-1 relative">
          {hasResults ? (
            <MapWidget
              locations={MOCK_LOCATIONS}
              selectedId={selectedId}
              onSelectLocation={id => setSelectedId(id || null)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-900">
              <div className="text-center">
                <Loader size={40} className="animate-spin text-blue-500 mx-auto mb-4" />
                <p className="text-gray-400 font-medium">Running multi-criteria analysis...</p>
                <p className="text-gray-600 text-sm mt-1">Scoring demographics, traffic & competition</p>
              </div>
            </div>
          )}

          {/* Detail panel for selected location */}
          {selectedLocation && hasResults && (
            <div className="absolute top-4 right-4 bg-gray-900/95 backdrop-blur border border-gray-700 rounded-xl p-5 w-72 shadow-2xl">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-white">{selectedLocation.name}</h3>
                  <p className="text-xs text-gray-400">Brisbane, QLD</p>
                </div>
                <span
                  className="text-2xl font-bold"
                  style={{ color: selectedLocation.score >= 80 ? '#22c55e' : selectedLocation.score >= 60 ? '#f59e0b' : '#ef4444' }}
                >
                  {selectedLocation.score}
                </span>
              </div>

              <div className="space-y-3 mb-4">
                <CriteriaBar label="Traffic Volume" value={selectedLocation.traffic === 'High' ? 85 : selectedLocation.traffic === 'Medium' ? 55 : 25} />
                <CriteriaBar label="Population Density" value={Math.round((selectedLocation.population / 15000) * 100)} />
                <CriteriaBar label="Low Competition" value={selectedLocation.competition === 'Low' ? 90 : selectedLocation.competition === 'Medium' ? 55 : 20} />
                <CriteriaBar label="Accessibility Score" value={72} />
              </div>

              {/* Locked premium criteria */}
              <div className="space-y-2 relative">
                <div className="blur-sm pointer-events-none space-y-3">
                  <CriteriaBar label="Revenue Potential" value={78} />
                  <CriteriaBar label="Growth Index" value={65} />
                  <CriteriaBar label="Zoning Suitability" value={91} />
                </div>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <Lock size={18} className="text-gray-400 mb-1" />
                  <p className="text-xs text-gray-300 font-medium">Unlock full criteria</p>
                  <button
                    onClick={handleDownloadReport}
                    className="mt-2 px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded-md text-xs font-bold transition"
                  >
                    $20 Full Report
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Paywall Modal */}
      {showPaywall && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-blue-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Download size={28} className="text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Full Location Report</h2>
              <p className="text-gray-400">Get the complete multi-criteria analysis for <span className="text-white font-medium">{selectedLocation?.name || 'all locations'}</span></p>
            </div>

            <div className="bg-gray-800 rounded-xl p-4 mb-6 space-y-2 text-sm">
              {[
                '✅ Complete multi-criteria scoring breakdown',
                '✅ Revenue potential estimates',
                '✅ Zoning & accessibility analysis',
                '✅ Growth index & market projections',
                '✅ Competitor mapping (500m radius)',
                '✅ Downloadable PDF report',
              ].map(item => (
                <p key={item} className="text-gray-300">{item}</p>
              ))}
            </div>

            <div className="flex items-center justify-between mb-6">
              <span className="text-gray-400">One-time payment</span>
              <span className="text-3xl font-bold text-white">$20</span>
            </div>

            <button className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold text-white transition mb-3">
              Purchase Report — $20
            </button>
            <button
              onClick={() => setShowPaywall(false)}
              className="w-full py-3 text-gray-500 hover:text-gray-300 text-sm transition"
            >
              Maybe later — stay on free tier
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
