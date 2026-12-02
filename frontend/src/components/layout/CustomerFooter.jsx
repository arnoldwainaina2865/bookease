import { Link } from 'react-router-dom'
import { Scissors, ArrowUp } from 'lucide-react'

const groups = [
  {
    title: 'Discover',
    links: [
      ['Explore businesses', '/customer/dashboard'],
      ['Browse services', '/services'],
      ['Explore map', '/services?view=map'],
    ],
  },
  {
    title: 'Your account',
    links: [
      ['My bookings', '/customer/bookings'],
      ['My profile', '/customer/profile'],
      ['Account security', '/customer/change-password'],
    ],
  },
  {
    title: 'BookEase',
    links: [
      ['Home', '/'],
      ['Book a service', '/customer/book'],
    ],
  },
]

export default function CustomerFooter() {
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
    <footer className="mt-8 border-t border-border bg-surface">
      <div className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-7 xl:grid-cols-[1.5fr_1fr_1fr_1fr]">

          <div className="col-span-2 xl:col-span-1">
            <Link
              to="/customer/dashboard"
              className="inline-flex items-center gap-2"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-button bg-primary text-primary-foreground">
                <Scissors size={18} aria-hidden="true" />
              </span>

              <span className="font-heading text-lg font-bold">
                BookEase
              </span>
            </Link>

            <p className="mt-3 text-sm font-medium text-foreground">
              Discover. Book. Experience.
            </p>

            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
              Connecting you with local businesses and
              making everyday appointments easier.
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

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-2 text-xs font-medium text-muted hover:text-primary"
          >
            Back to top
            <ArrowUp size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  )
}
