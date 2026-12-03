import MarketplaceReviews from '../reviews/MarketplaceReviews'
import Reveal from './Reveal'

export default function FeaturedReviews() {
  return (
    <section
      id="customer-reviews"
      className="scroll-mt-24 bg-background py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">

        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
            Real experiences. Trusted businesses.
          </p>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            What our customers are saying.
          </h2>

          <p className="mt-5 leading-7 text-muted">
            Discover genuine feedback from customers
            who have completed appointments through BookEase.
          </p>
        </Reveal>

        <div className="mt-12">
          <MarketplaceReviews preview />
        </div>
      </div>
    </section>
  )
}
