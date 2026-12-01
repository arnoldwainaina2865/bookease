import PublicLayout from './PublicLayout'
import CustomerLayout from './CustomerLayout'

import {
  getCurrentUser,
  isAuthenticated,
} from '../../services/authService'

export default function DiscoveryLayout({ children }) {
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
