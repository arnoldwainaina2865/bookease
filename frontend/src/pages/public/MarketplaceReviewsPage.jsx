import MarketplaceReviews from '../../components/reviews/MarketplaceReviews'

export default function MarketplaceReviewsPage() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-10 lg:px-8 lg:py-14">

      <header className="mb-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
          The BookEase community
        </p>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Reviews & Ratings
        </h1>

        <p className="mt-4 max-w-2xl leading-7 text-muted">
          Explore genuine customer experiences and make
          informed decisions when choosing your next service.
        </p>
      </header>

      <MarketplaceReviews />
    </section>
  )
}
