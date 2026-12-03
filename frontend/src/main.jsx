import ToastNotifications from './components/ui/ToastNotifications'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'

import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './index.css'

import ThemeProvider from './context/ThemeProvider.jsx'
import App from './App.jsx'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      {googleClientId ? (
        <GoogleOAuthProvider clientId={googleClientId}>
          <App />
        </GoogleOAuthProvider>
      ) : (
        <App />
      )}
    </ThemeProvider>
    <ToastNotifications />
    </StrictMode>,
)
