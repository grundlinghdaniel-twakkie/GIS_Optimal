import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function CTA() {
  const navigate = useNavigate()
  return (
    <section className="py-20 px-6 bg-gradient-to-r from-blue-600 to-blue-800">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
          Ready to Find Your Optimal Location?
        </h2>
        <p className="text-xl text-blue-100 mb-8 leading-relaxed">
          Start with a free analysis today. No credit card required. Get instant insights into your potential fuel station locations.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => navigate('/analyze')}
            className="px-8 py-4 bg-white text-blue-600 rounded-lg hover:bg-gray-100 transition font-bold flex items-center justify-center space-x-2"
          >
            <span>Start Free Analysis</span>
            <ArrowRight size={20} />
          </button>
          <button className="px-8 py-4 border-2 border-white text-white rounded-lg hover:bg-white/10 transition font-bold">
            Schedule Demo
          </button>
        </div>
        <p className="text-blue-100 text-sm mt-6">
          🚀 Join 500+ businesses making smarter location decisions
        </p>
      </div>
    </section>
  )
}
