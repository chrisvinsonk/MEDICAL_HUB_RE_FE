import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown } from 'lucide-react'
import { SignIn, SignUp, Show, useAuth, useUser } from '@clerk/react'
import { api, setTokenGetter } from '@/lib/api'
import { SidebarLayout, type NavKey } from '@/components/layout/SidebarLayout'
import { AppStateProvider, Banner, btnPrimary, cardCls, useAppState } from '@/modules/AppState'
import { DashboardModule } from '@/modules/dashboard/DashboardModule'
import { MasterDataModule } from '@/modules/master-data/MasterDataModule'
import { CasesModule } from '@/modules/cases/CasesModule'
import { ClinicalRecordsModule } from '@/modules/clinical-records/ClinicalRecordsModule'
import { MedicationSchedulesModule } from '@/modules/medication-schedules/MedicationSchedulesModule'
import { InsuranceModule } from '@/modules/insurance/InsuranceModule'
import { DocumentsModule } from '@/modules/documents/DocumentsModule'
import { TimelineModule } from '@/modules/timeline/TimelineModule'

function keyFromHash(): NavKey {
  const h = (window.location.hash || '#dashboard').replace('#', '')
  const aliases: Record<string, NavKey> = {
    families: 'masterdata', patients: 'masterdata', members: 'masterdata', taxonomy: 'masterdata',
    appointments: 'dashboard', interoperability: 'dashboard', export: 'dashboard', clinical: 'dashboard', labtrends: 'dashboard',
  }
  const resolved = aliases[h] || h
  const keys: NavKey[] = ['dashboard', 'cases', 'records', 'medschedules', 'insurance', 'timeline', 'documents', 'masterdata']
  return (keys as string[]).includes(resolved) ? (resolved as NavKey) : 'dashboard'
}

function AuthRoutes() {
  const path = window.location.pathname
  if (path.startsWith('/sign-up')) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 [padding-top:max(1rem,env(safe-area-inset-top))] [padding-bottom:max(1rem,env(safe-area-inset-bottom))]">
        <SignUp signInUrl="/sign-in" fallbackRedirectUrl="/" forceRedirectUrl="/" />
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 [padding-top:max(1rem,env(safe-area-inset-top))] [padding-bottom:max(1rem,env(safe-area-inset-bottom))]">
      <SignIn signUpUrl="/sign-up" fallbackRedirectUrl="/" forceRedirectUrl="/" />
    </div>
  )
}

function RedirectToSignIn() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (window.location.pathname !== '/sign-in') {
      window.history.replaceState(null, '', '/sign-in' + window.location.search + window.location.hash)
    }
    setReady(true)
  }, [])
  if (!ready) return <div className="min-h-screen bg-background" />
  return <AuthRoutes />
}

function SelectionGate() {
  const s = useAppState()
  const [familyId, setFamilyId] = useState('')
  const [patientId, setPatientId] = useState('')
  const [draftPatients, setDraftPatients] = useState<any[]>([])
  const sel = 'h-11 w-full appearance-none rounded-xl border border-input bg-background pl-3 pr-9 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:opacity-50'

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!familyId) { setDraftPatients([]); setPatientId(''); return }
      try {
        const res = await api.listPatients(familyId, s.userId || undefined)
        if (!cancelled) { setDraftPatients(res.data || []); setPatientId('') }
      } catch { if (!cancelled) { setDraftPatients([]); setPatientId('') } }
    }
    load()
    return () => { cancelled = true }
  }, [familyId, s.userId])

  const canContinue = !!familyId && !!patientId
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 [padding-top:max(1rem,env(safe-area-inset-top))] [padding-bottom:max(1rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-1">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm">MH</div>
          <h1 className="text-2xl font-semibold tracking-tight">Medical Hub</h1>
          <p className="text-sm text-muted-foreground">Select a family and member to continue</p>
        </div>
        <section className={cardCls}>
          <Banner error={s.error} notice={s.notice} />
          <div className="space-y-4">
            <div className="relative">
              <label className="mb-1.5 block text-sm font-medium">Family</label>
              <select className={sel} value={familyId} onChange={e => setFamilyId(e.target.value)}>
                <option value="">Select family</option>
                {s.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-muted-foreground" />
            </div>
            <div className="relative">
              <label className="mb-1.5 block text-sm font-medium">Member</label>
              <select className={sel} value={patientId} onChange={e => setPatientId(e.target.value)} disabled={!familyId}>
                <option value="">{familyId ? 'Select member' : 'Select family first'}</option>
                {draftPatients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-muted-foreground" />
            </div>
            <button className={`${btnPrimary} w-full`} disabled={!canContinue} onClick={() => {
              if (!canContinue) return
              s.setFamilyId(familyId)
              s.setSelectedPatientId(patientId)
              s.setSelectedCaseId('')
              window.location.hash = 'dashboard'
            }}>Continue</button>
          </div>
        </section>
      </div>
    </div>
  )
}

function AppShell() {
  const s = useAppState()
  const [active, setActive] = useState<NavKey>(keyFromHash())
  const gated = !s.familyId || !s.selectedPatientId

  useEffect(() => {
    const onHash = () => setActive(keyFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function navigate(k: NavKey) { window.location.hash = k; setActive(k) }

  if (gated) return <SelectionGate />

  const content = (() => {
    switch (active) {
      case 'dashboard': return <DashboardModule />
      case 'cases': return <CasesModule />
      case 'records': return <ClinicalRecordsModule />
      case 'medschedules': return <MedicationSchedulesModule />
      case 'insurance': return <InsuranceModule />
      case 'timeline': return <TimelineModule />
      case 'documents': return <DocumentsModule />
      case 'masterdata': return <MasterDataModule />
      default: return <DashboardModule />
    }
  })()

  return (
    <SidebarLayout active={active} onNavigate={navigate}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={active}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          {content}
        </motion.div>
      </AnimatePresence>
    </SidebarLayout>
  )
}

function SignedInApp() {
  const { getToken, isLoaded } = useAuth()
  const { user } = useUser()

  useEffect(() => {
    setTokenGetter(async () => {
      try { return await getToken() } catch { return null }
    })
    return () => setTokenGetter(null)
  }, [getToken])

  if (!isLoaded) {
    return <div className="min-h-screen bg-background text-foreground flex items-center justify-center"><p className="text-sm text-muted-foreground">Loading…</p></div>
  }

  // Clerk provides external identity; internal app identity is resolved by backend from token.
  // Keep local app userId unset so API relies on Authorization token rather than x-user-id.
  void user
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  )
}

function AuthGate() {
  const path = window.location.pathname
  if (path.startsWith('/sign-in') || path.startsWith('/sign-up')) {
    return <AuthRoutes />
  }
  return (
    <>
      <Show when="signed-out">
        <RedirectToSignIn />
      </Show>
      <Show when="signed-in">
        <SignedInApp />
      </Show>
    </>
  )
}

export default function App() {
  // normalize root to sign-in for signed-out handled by Clerk components/redirects; ensure hash routes work on /
  return <AuthGate />
}
