import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import './index.css'
import App from './App.tsx'
import { initTheme } from './lib/theme'

initTheme()

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

function MissingClerkKey() {
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 space-y-3">
        <h1 className="text-xl font-semibold">Clerk configuration required</h1>
        <p className="text-sm text-muted-foreground">Set <code>VITE_CLERK_PUBLISHABLE_KEY</code> in <code>MEDICAL_HUB_RE_FE/.env</code> (publishable key for app <code>app_3M8i37rIJdSLbCbuf4WsjuQp2Eu</code>) and restart the frontend.</p>
        <p className="text-sm text-muted-foreground">From a host terminal (after <code>npx -y clerk@latest auth login</code>), you can run <code>npx -y clerk@latest link --app app_3M8i37rIJdSLbCbuf4WsjuQp2Eu</code> then <code>npx -y clerk@latest env pull</code> in <code>MEDICAL_HUB_RE_FE</code> to populate dev keys.</p>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {PUBLISHABLE_KEY ? (
      <ClerkProvider
        publishableKey={PUBLISHABLE_KEY}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/sign-in"
        signInFallbackRedirectUrl="/"
        signUpFallbackRedirectUrl="/"
      >
        <App />
      </ClerkProvider>
    ) : (
      <MissingClerkKey />
    )}
  </StrictMode>,
)
