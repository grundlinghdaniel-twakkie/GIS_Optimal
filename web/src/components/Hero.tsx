import { ArrowRight, MapPin } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function Hero() {
  const navigate = useNavigate()
  return (
    <div className="w-full pt-32 pb-20 px-6 bg-gradient-to-br from-blue-50 via-white to-blue-50">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          {/* Left Column */}
          <div>
            <div className="inline-flex items-center space-x-2 mb-6 px-4 py-2 bg-blue-100 rounded-full">
              <MapPin size={16} className="text-blue-600" />
              <span className="text-sm font-medium text-blue-600">Fuel Location Intelligence</span>
            </div>

            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight">
              Find Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-blue-800">Optimal Location</span>
            </h1>

            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
              Data-driven geographic analysis for fuel stations. Identify high-potential locations using advanced multi-criteria analysis and GIS intelligence.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={() => navigate('/analyze')}
                className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium flex items-center justify-center space-x-2"
              >
                <span>Start Free Analysis</span>
                <ArrowRight size={18} />
              </button>
              <button className="px-8 py-3 border-2 border-gray-300 text-gray-900 rounded-lg hover:border-gray-400 transition font-medium">
                Learn More
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-6 mt-16 pt-8 border-t border-gray-200">
              <div>
                <p className="text-3xl font-bold text-gray-900">500+</p>
                <p className="text-sm text-gray-600 mt-1">Locations Analyzed</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-gray-900">95%</p>
                <p className="text-sm text-gray-600 mt-1">Accuracy Rate</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-gray-900">$2.5M</p>
                <p className="text-sm text-gray-600 mt-1">Revenue Identified</p>
              </div>
            </div>
          </div>

          {/* Right Column - Visual */}
          <div className="relative hidden md:block">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-400/20 to-blue-600/20 rounded-2xl blur-3xl"></div>
            <div className="relative bg-white rounded-2xl p-8 border border-gray-100 shadow-2xl">
              <div className="space-y-4">
                <div className="h-3 bg-gradient-to-r from-blue-600 to-blue-400 rounded-full w-full"></div>
                <div className="space-y-2">
                  <div className="h-2 bg-gray-200 rounded w-5/6"></div>
                  <div className="h-2 bg-gray-200 rounded w-4/6"></div>
                  <div className="h-2 bg-gray-200 rounded w-full"></div>
                </div>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-xs text-gray-600">Demographics</p>
                  <p className="text-lg font-bold text-gray-900 mt-2">89%</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-xs text-gray-600">Traffic Flow</p>
                  <p className="text-lg font-bold text-gray-900 mt-2">High</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-xs text-gray-600">Competition</p>
                  <p className="text-lg font-bold text-gray-900 mt-2">Low</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-xs text-gray-600">Accessibility</p>
                  <p className="text-lg font-bold text-gray-900 mt-2">Excellent</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
