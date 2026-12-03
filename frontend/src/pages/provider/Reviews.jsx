import DashboardLayout from '../../components/layout/DashboardLayout'
import ReviewsPanel from '../../components/reviews/ReviewsPanel'

export default function Reviews() {
  return (
    <DashboardLayout>
      <div className="space-y-8">

        <header>
          <p className="text-sm text-muted">
            Provider workspace
          </p>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            Reviews & Ratings
          </h1>

          <p className="mt-2 text-sm text-muted">
            Understand your customers' experiences and
            discover opportunities to improve your business.
          </p>
        </header>

        <ReviewsPanel />
      </div>
    </DashboardLayout>
  )
}
