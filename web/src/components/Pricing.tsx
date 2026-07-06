import { Check } from 'lucide-react'

export default function Pricing() {
  const plans = [
    {
      name: 'Free Analysis',
      price: '$0',
      description: 'Get started with basic insights',
      features: [
        'Basic location scoring',
        'Demographics overview',
        'Competition analysis',
        'Export basic report',
      ],
      cta: 'Start Now',
      highlighted: false,
    },
    {
      name: 'Detailed Report',
      price: '$20',
      description: 'Complete location intelligence',
      features: [
        'Everything in Free, plus:',
        'Multi-criteria analysis',
        'Revenue potential estimates',
        'Detailed recommendations',
        'Strategic insights',
        'Download PDF report',
        'Email support',
      ],
      cta: 'Get Report',
      highlighted: true,
    },
    {
      name: 'Enterprise Consulting',
      price: 'Custom',
      description: 'For large-scale projects',
      features: [
        'Everything in Detailed Report, plus:',
        'Custom analysis criteria',
        'Multi-location portfolio analysis',
        'Strategic consultation',
        'Presentation support',
        'Ongoing support',
        'White-label options',
      ],
      cta: 'Contact Sales',
      highlighted: false,
    },
  ]

  return (
    <section id="pricing" className="py-20 px-6 bg-gray-50">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Simple, Transparent Pricing
          </h2>
          <p className="text-xl text-gray-600">
            Start free. Scale as you grow.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {plans.map((plan, index) => (
            <div
              key={index}
              className={`rounded-2xl p-8 transition ${
                plan.highlighted
                  ? 'bg-blue-600 text-white shadow-2xl scale-105'
                  : 'bg-white border-2 border-gray-200 hover:border-gray-300'
              }`}
            >
              <h3 className={`text-2xl font-bold mb-2 ${plan.highlighted ? 'text-white' : 'text-gray-900'}`}>
                {plan.name}
              </h3>
              <p className={plan.highlighted ? 'text-blue-100' : 'text-gray-600'}>
                {plan.description}
              </p>

              <div className="mt-6 mb-6">
                <span className="text-4xl font-bold">{plan.price}</span>
                {plan.price !== 'Custom' && <span className={plan.highlighted ? 'text-blue-100' : 'text-gray-600'}>/report</span>}
              </div>

              <button
                className={`w-full py-3 rounded-lg font-medium transition mb-8 ${
                  plan.highlighted
                    ? 'bg-white text-blue-600 hover:bg-gray-100'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {plan.cta}
              </button>

              <div className="space-y-4">
                {plan.features.map((feature, i) => (
                  <div key={i} className="flex items-start space-x-3">
                    <Check size={20} className={plan.highlighted ? 'text-green-200 flex-shrink-0' : 'text-green-500 flex-shrink-0'} />
                    <span className={plan.highlighted ? 'text-blue-50' : 'text-gray-700'}>{feature}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <div className="mt-20">
          <h3 className="text-2xl font-bold text-gray-900 text-center mb-12">Common Questions</h3>
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {[
              {
                q: 'How long does analysis take?',
                a: 'Most analyses complete within 5-15 minutes. Complex multi-location portfolios may take longer.',
              },
              {
                q: 'Can I analyze multiple locations?',
                a: 'Yes! Our enterprise plan supports portfolio analysis for multiple potential sites.',
              },
              {
                q: 'Is the data accurate?',
                a: 'We use verified GIS data, census data, and real-world metrics. Our accuracy rate is 95%+.',
              },
              {
                q: 'What if I need custom analysis?',
                a: 'Contact our team for consulting. We tailor analysis to your specific criteria and needs.',
              },
            ].map((faq, i) => (
              <div key={i} className="p-6 bg-white rounded-lg border border-gray-200">
                <h4 className="font-bold text-gray-900 mb-2">{faq.q}</h4>
                <p className="text-gray-600">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
