import { TrendingUp, BarChart3, Zap, Globe, Shield, CheckCircle } from 'lucide-react'

export default function Features() {
  const features = [
    {
      icon: Globe,
      title: 'Multi-Criteria Analysis',
      description: 'Evaluate demographics, traffic patterns, competition, accessibility, and more in one analysis.',
    },
    {
      icon: BarChart3,
      title: 'Data-Driven Insights',
      description: 'Leverage real-world geographic data and GIS intelligence for accurate recommendations.',
    },
    {
      icon: TrendingUp,
      title: 'Revenue Prediction',
      description: 'Estimate potential revenue based on location factors and comparable fuel station data.',
    },
    {
      icon: Zap,
      title: 'Instant Reports',
      description: 'Get comprehensive analysis reports within minutes, not weeks.',
    },
    {
      icon: Shield,
      title: 'Expert Insights',
      description: 'Built by GIS Masters with decades of location intelligence expertise.',
    },
    {
      icon: CheckCircle,
      title: 'Actionable Recommendations',
      description: 'Clear, strategic recommendations you can present to stakeholders.',
    },
  ]

  return (
    <section id="features" className="py-20 px-6 bg-white">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Intelligent Location Analysis
          </h2>
          <p className="text-xl text-gray-600">
            Everything you need to make data-driven location decisions
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <div key={index} className="p-8 rounded-xl border border-gray-200 hover:border-blue-300 transition hover:shadow-lg">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <Icon size={24} className="text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            )
          })}
        </div>

        {/* How It Works */}
        <div className="mt-20 bg-gray-50 rounded-2xl p-12">
          <h3 className="text-3xl font-bold text-gray-900 mb-12 text-center">How It Works</h3>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { num: 1, title: 'Submit Location', desc: 'Provide the address or area for analysis' },
              { num: 2, title: 'Data Collection', desc: 'We gather geographic and demographic data' },
              { num: 3, title: 'Analysis', desc: 'Apply multi-criteria algorithm' },
              { num: 4, title: 'Report', desc: 'Receive detailed recommendations' },
            ].map((step) => (
              <div key={step.num} className="text-center">
                <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center mx-auto mb-4 font-bold">
                  {step.num}
                </div>
                <h4 className="font-bold text-gray-900 mb-2">{step.title}</h4>
                <p className="text-sm text-gray-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
