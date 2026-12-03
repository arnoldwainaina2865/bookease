
import { Link } from 'react-router-dom'
import { Scissors, ArrowUp } from 'lucide-react'

const groups = [
  {
    title: 'Business management',
    links: [
      ['Dashboard', '/provider/dashboard'],
      ['Bookings', '/provider/bookings'],
      ['Services', '/provider/services'],
      ['Customers', '/provider/customers'],
      ['Reviews & Ratings', '/provider/reviews'],
      ['Analytics', '/provider/analytics'],
    ],
  },
  {
    title: 'Your account',
    links: [
      ['Business settings', '/provider/settings'],
      ['My profile', '/provider/profile'],
      ['Account security', '/provider/change-password'],
      ['Explore marketplace', '/services'],
    ],
  },
]

export default function ProviderFooter() {
  const scrollToTop = () => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'instant' : 'smooth',
    })
  }

  return (
    <footer className="mt-auto border-t border-border bg-surface text-foreground">
      <div className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">

        <div className="grid grid-cols-2 gap-7 lg:grid-cols-[1.5fr_1fr_1fr]">

          <div className="col-span-2 lg:col-span-1">
            <Link
              to="/provider/dashboard"
              className="inline-flex items-center gap-2"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-button bg-primary text-primary-foreground">
                <Scissors size={18} aria-hidden="true" />
              </span>

              <span className="font-heading text-lg font-bold">
                BookEase
              </span>
            </Link>

            <p className="mt-3 text-sm font-medium">
              Your business. Simplified.
            </p>

            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
              Manage appointments, grow your business
              and deliver exceptional experiences.
            </p>
          </div>

          {groups.map((group) => (
            <nav
              key={group.title}
              aria-label={`Footer ${group.title}`}
            >
              <h2 className="mb-3 text-sm font-semibold">
                {group.title}
              </h2>

              <ul className="space-y-2.5">
                {group.links.map(([label, path]) => (
                  <li key={path}>
                    <Link
                      to={path}
                      className="text-xs text-muted transition hover:text-primary hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">

          <p className="text-xs text-muted">
            © {new Date().getFullYear()} BookEase.
            All rights reserved.
          </p>

          <span className="text-xs text-muted">
            Provider workspace
          </span>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-2 text-xs font-medium text-muted transition hover:text-primary"
          >
            Back to top
            <ArrowUp size={14} aria-hidden="true" />
          </button>

        </div>
      </div>
    </footer>
  )
}
