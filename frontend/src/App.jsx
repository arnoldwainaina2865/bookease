import { lazy as lazyAnalytics, Suspense as AnalyticsSuspense } from 'react'

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom'

import CustomerLayout from './components/layout/CustomerLayout'
import PublicLayout from './components/layout/PublicLayout'

import DashboardLayout from './components/layout/DashboardLayout'

import {
  getCurrentUser,
  isAuthenticated,
} from './services/authService'

// Protect provider-only pages.
function ProviderRoute({ children }) {
  const user = getCurrentUser()

  if (!isAuthenticated() || !user || user.role !== 'provider') {
    return <Navigate to="/provider/login" replace />
  }

  return children
}

// Protect customer-only pages.
function CustomerRoute({ children }) {
  const user = getCurrentUser()

  if (!isAuthenticated() || !user || user.role !== 'customer') {
    return <Navigate to="/customer/login" replace />
  }

  return children
}

// Redirect authenticated users to their correct workspace.
function HomeRedirect() {
  const user = getCurrentUser()

  if (isAuthenticated() && user?.role === 'provider') {
    return <Navigate to="/provider/dashboard" replace />
  }

  if (isAuthenticated() && user?.role === 'customer') {
    return <Navigate to="/customer/dashboard" replace />
  }

  return <Navigate to="/login" replace />
}

// Unified authentication route.
function AuthRoute({ role, mode }) {
  const user = getCurrentUser()
  const location = useLocation()
  const serviceId = new URLSearchParams(location.search).get('serviceId')
  const bookingDestination = /^[1-9][0-9]*$/.test(serviceId || '')
    ? `/customer/book?serviceId=${serviceId}`
    : '/customer/dashboard'

  if (isAuthenticated() && user?.role === 'provider') {
    return <Navigate to="/provider/dashboard" replace />
  }

  if (isAuthenticated() && user?.role === 'customer') {
    return <Navigate to={bookingDestination} replace />
  }

  return (
    <UnifiedAuth
      key={`${role}-${mode}`}
      initialRole={role}
      initialMode={mode}
    />
  )
}

function LegacyAuthRedirect({ mode }) {
  const location = useLocation()
  const params = new URLSearchParams(location.search)

  const role = params.get('role') === 'provider'
    ? 'provider'
    : 'customer'

  params.delete('role')

  if (role === 'provider') {
    params.delete('serviceId')
  }

  const query = params.toString()

  return (
    <Navigate
      to={`/${role}/${mode}${query ? `?${query}` : ''}`}
      state={location.state}
      replace
    />
  )
}

// Display public reviews using the appropriate workspace.
function ReviewsLayout({ children }) {
  const user = getCurrentUser()

  if (isAuthenticated() && user?.role === 'customer') {
    return (
      <CustomerLayout>
        {children}
      </CustomerLayout>
    )
  }

  return (
    <PublicLayout>
      {children}
    </PublicLayout>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AnalyticsSuspense
        fallback={
          <div
            role="status"
            className="flex min-h-screen items-center justify-center bg-background text-muted"
          >
            Loading BookEase...
          </div>
        }
      >
      <Routes>

        <Route
          path="/"
          element={
            <AnalyticsSuspense
              fallback={
                <div
                  role="status"
                  className="flex min-h-screen items-center justify-center bg-background text-muted"
                >
                  Loading BookEase...
                </div>
              }
            >
              <LandingPage />
            </AnalyticsSuspense>
          }
        />

        <Route
          path="/services"
          element={
            <AnalyticsSuspense
              fallback={
                <div role="status" className="flex min-h-screen items-center justify-center bg-background text-muted">
                  Loading services...
                </div>
              }
            >
              <Marketplace />
            </AnalyticsSuspense>
          }
        />

        <Route
          path="/businesses/:providerId"
          element={
            <AnalyticsSuspense
              fallback={
                <div role="status" className="flex min-h-screen items-center justify-center bg-background text-muted">
                  Loading business...
                </div>
              }
            >
              <ProviderProfile />
            </AnalyticsSuspense>
          }
        />

        {/* Public marketplace reviews */}
        <Route
          path="/reviews"
          element={
            <ReviewsLayout>
              <AnalyticsSuspense
                fallback={
                  <div
                    role="status"
                    className="flex min-h-64 items-center justify-center text-muted"
                  >
                    Loading customer reviews...
                  </div>
                }
              >
                <MarketplaceReviewsPage />
              </AnalyticsSuspense>
            </ReviewsLayout>
          }
        />

        {/* Unified authentication */}
        <Route path="/login" element={<LegacyAuthRedirect mode="login" />} />

        {/* Public password recovery */}
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/register" element={<LegacyAuthRedirect mode="register" />} />
        <Route path="/customer/login" element={<AuthRoute role="customer" mode="login" />} />
        <Route path="/customer/register" element={<AuthRoute role="customer" mode="register" />} />
        <Route path="/provider/login" element={<AuthRoute role="provider" mode="login" />} />
        <Route path="/provider/register" element={<AuthRoute role="provider" mode="register" />} />

        {/* Provider workspace */}
        <Route
          path="/provider/dashboard"
          element={
            <ProviderRoute>
              <ProviderDashboard />
            </ProviderRoute>
          }
        />

        <Route
          path="/provider/analytics"
          element={
            <ProviderRoute>
              <AnalyticsSuspense
                fallback={
                  <div
                    role="status"
                    className="flex min-h-screen items-center justify-center bg-background text-muted"
                  >
                    Loading analytics...
                  </div>
                }
              >
                <Analytics />
              </AnalyticsSuspense>
            </ProviderRoute>
          }
        />

        <Route
          path="/provider/bookings"
          element={
            <ProviderRoute>
              <Bookings />
            </ProviderRoute>
          }
        />

        <Route
          path="/provider/services"
          element={
            <ProviderRoute>
              <Services />
            </ProviderRoute>
          }
        />

        <Route
          path="/provider/customers"
          element={
            <ProviderRoute>
              <Customers />
            </ProviderRoute>
          }
        />

        <Route
          path="/provider/reviews"
          element={
            <ProviderRoute>
              <Reviews />
            </ProviderRoute>
          }
        />

        <Route
  path="/provider/settings"
  element={
    <ProviderRoute>
      <Settings />
    </ProviderRoute>
  }
/>
<Route
  path="/provider/profile"
  element={
    <ProviderRoute>
      <DashboardLayout>
        <Profile />
      </DashboardLayout>
    </ProviderRoute>
  }
/>
<Route
  path="/provider/change-password"
  element={
    <ProviderRoute>
      <DashboardLayout>
        <ChangePassword />
      </DashboardLayout>
    </ProviderRoute>
  }
/>

        {/* Customer workspace */}
        <Route
          path="/customer/dashboard"
          element={
            <CustomerRoute>
              <CustomerLayout>
                <CustomerDashboard />
              </CustomerLayout>
            </CustomerRoute>
          }
        />

        <Route
          path="/customer/book"
          element={
            <CustomerRoute>
              <CustomerLayout>
                <BookAppointment />
              </CustomerLayout>
            </CustomerRoute>
          }
        />

        <Route
          path="/customer/bookings"
          element={
            <CustomerRoute>
              <CustomerLayout>
                <CustomerBookings />
              </CustomerLayout>
            </CustomerRoute>
          }
        />
        <Route
  path="/customer/profile"
  element={
    <CustomerRoute>
      <CustomerLayout>
        <Profile />
      </CustomerLayout>
    </CustomerRoute>
  }
/>

<Route
  path="/customer/change-password"
  element={
    <CustomerRoute>
      <CustomerLayout>
        <ChangePassword />
      </CustomerLayout>
    </CustomerRoute>
  }
/>

        {/* Unknown routes */}
        <Route path="*" element={<HomeRedirect />} />

      </Routes>
      </AnalyticsSuspense>
    </BrowserRouter>
  )
}

export default App

const Analytics = lazyAnalytics(
  () => import('./pages/provider/Analytics')
)

const LandingPage = lazyAnalytics(
  () => import('./pages/public/LandingPage')
)

const Marketplace = lazyAnalytics(
  () => import('./pages/public/Marketplace')
)

const ProviderProfile = lazyAnalytics(
  () => import('./pages/public/ProviderProfile')
)

const MarketplaceReviewsPage = lazyAnalytics(
  () => import('./pages/public/MarketplaceReviewsPage')
)

const UnifiedAuth = lazyAnalytics(
  () => import('./pages/auth/UnifiedAuth')
)

const ForgotPassword = lazyAnalytics(
  () => import('./pages/auth/ForgotPassword')
)

const ResetPassword = lazyAnalytics(
  () => import('./pages/auth/ResetPassword')
)

const ProviderDashboard = lazyAnalytics(
  () => import('./pages/provider/ProviderDashboard')
)

const Bookings = lazyAnalytics(
  () => import('./pages/provider/Bookings')
)

const Services = lazyAnalytics(
  () => import('./pages/provider/Services')
)

const Customers = lazyAnalytics(
  () => import('./pages/provider/Customers')
)

const Reviews = lazyAnalytics(
  () => import('./pages/provider/Reviews')
)

const Settings = lazyAnalytics(
  () => import('./pages/provider/Settings')
)

const CustomerDashboard = lazyAnalytics(
  () => import('./pages/customer/CustomerDashboard')
)

const BookAppointment = lazyAnalytics(
  () => import('./pages/customer/BookAppointment')
)

const CustomerBookings = lazyAnalytics(
  () => import('./pages/customer/CustomerBookings')
)

const Profile = lazyAnalytics(
  () => import('./pages/profile/Profile')
)

const ChangePassword = lazyAnalytics(
  () => import('./pages/profile/ChangePassword')
)
