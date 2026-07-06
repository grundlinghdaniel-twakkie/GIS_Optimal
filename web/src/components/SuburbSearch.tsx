// Debounced Australian suburb autocomplete backed by the Photon geocoder.

import { useEffect, useRef, useState } from 'react'
import { MapPin, Loader2 } from 'lucide-react'
import { searchPlaces, type PlaceResult } from '../lib/geocode'

interface SuburbSearchProps {
  onSelect: (place: PlaceResult) => void
  placeholder?: string
}

export default function SuburbSearch({ onSelect, placeholder = 'Search a suburb, e.g. Parramatta' }: SuburbSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const suppressSearchRef = useRef(false)

  useEffect(() => {
    if (suppressSearchRef.current) {
      suppressSearchRef.current = false
      return
    }
    if (query.trim().length < 2) {
      setResults([])
      setOpen(false)
      return
    }
    const timer = setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setLoading(true)
      try {
        const places = await searchPlaces(query, controller.signal)
        setResults(places)
        setOpen(true)
        setHighlighted(0)
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setResults([])
      } finally {
        setLoading(false)
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [query])

  // Close on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const choose = (place: PlaceResult) => {
    suppressSearchRef.current = true
    setQuery(`${place.label}${place.region ? `, ${place.region}` : ''}`)
    setResults([])
    setOpen(false)
    onSelect(place)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlighted(h => Math.min(h + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlighted(h => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(results[highlighted])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        onChange={e => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        onKeyDown={onKeyDown}
        className="w-full pl-9 pr-9 py-3 bg-slate-800/80 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400/60 transition"
      />
      {loading && (
        <Loader2 size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 animate-spin" />
      )}

      {open && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-white/10 rounded-xl overflow-hidden z-30 shadow-2xl">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-500">No Australian places found</p>
          ) : (
            results.map((r, i) => (
              <button
                key={`${r.label}-${r.lat}-${r.lng}`}
                onClick={() => choose(r)}
                onMouseEnter={() => setHighlighted(i)}
                className={`w-full px-4 py-3 text-left transition flex items-center gap-3 ${
                  i === highlighted ? 'bg-emerald-400/10' : ''
                }`}
              >
                <MapPin size={14} className="text-emerald-400 shrink-0" />
                <span className="text-sm text-white">{r.label}</span>
                {r.region && <span className="text-xs text-slate-500 truncate">{r.region}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
