import Navigation from '../components/Navigation'
import Hero from '../components/Hero'
import Features from '../components/Features'
import Methodology from '../components/Methodology'
import DataSources from '../components/DataSources'
import Pricing from '../components/Pricing'
import CTA from '../components/CTA'
import Footer from '../components/Footer'

export default function LandingPage() {
  return (
    <div className="w-full bg-slate-950 text-white antialiased">
      <Navigation />
      <Hero />
      <Features />
      <Methodology />
      <DataSources />
      <Pricing />
      <CTA />
      <Footer />
    </div>
  )
}
