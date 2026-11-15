import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown } from 'lucide-react'
import { api } from '@/lib/api'
import { SidebarLayout, type NavKey } from '@/components/layout/SidebarLayout'
import { AppStateProvider, Banner, btnPrimary, btnSecondary, cardCls, useAppState } from '@/modules/AppState'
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

const AUTH_KEY = 'mh-sim-auth'

function LandingPage({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 [padding-top:max(1rem,env(safe-area-inset-top))] [padding-bottom:max(1rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-base font-semibold text-primary-foreground shadow-sm">MH</div>
          <h1 className="text-3xl font-semibold tracking-tight">Medical Hub</h1>
          <p className="text-sm text-muted-foreground">Sign in to continue</p>
        </div>
        <section className={cardCls}>
          <div className="space-y-3">
            <button className={`${btnPrimary} w-full`} onClick={onLogin}>Continue with Email</button>
            <button className={`${btnSecondary} w-full`} onClick={onLogin}>Continue with Google</button>
            <button className={`${btnSecondary} w-full`} onClick={onLogin}>Continue with Apple</button>
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">Placeholder login options</p>
        </section>
      </div>
    </div>
  )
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
  const [authed, setAuthed] = useState<boolean>(() => {
    try { return window.localStorage.getItem(AUTH_KEY) === '1' } catch { return false }
  })
  const gated = !s.familyId || !s.selectedPatientId

  useEffect(() => {
    const onHash = () => setActive(keyFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (gated) {
      if (window.location.hash && window.location.hash !== '#dashboard') window.location.hash = 'dashboard'
      if (active !== 'dashboard') setActive('dashboard')
      return
    }
    if (active !== 'dashboard' && keyFromHash() === 'dashboard' && (!window.location.hash || window.location.hash === '#')) {
      window.location.hash = 'dashboard'
    }
  }, [gated, active])

  useEffect(() => {
    if (!gated && keyFromHash() !== 'dashboard' && (window.location.hash === '' || window.location.hash === '#')) {
      window.location.hash = 'dashboard'
      setActive('dashboard')
    }
  }, [gated])

  function login() {
    try { window.localStorage.setItem(AUTH_KEY, '1') } catch {}
    setAuthed(true)
    window.location.hash = 'dashboard'
  }
  function logout() {
    try { window.localStorage.removeItem(AUTH_KEY) } catch {}
    s.setFamilyId('')
    s.setSelectedPatientId('')
    s.setSelectedCaseId('')
    setAuthed(false)
    window.location.hash = 'dashboard'
    setActive('dashboard')
  }

  if (!authed) return <LandingPage onLogin={login} />
  if (gated) return <SelectionGate />

  const navigate = (key: NavKey) => {
    window.location.hash = key
    setActive(key)
  }

  const page =
    active === 'masterdata' ? <MasterDataModule /> :
    active === 'cases' ? <CasesModule /> :
    active === 'records' ? <ClinicalRecordsModule /> :
    active === 'medschedules' ? <MedicationSchedulesModule /> :
    active === 'insurance' ? <InsuranceModule /> :
    active === 'timeline' ? <TimelineModule /> :
    active === 'documents' ? <DocumentsModule /> :
    <DashboardModule />

  const content = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={active}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12, ease: 'easeOut' }}
      >
        {page}
      </motion.div>
    </AnimatePresence>
  )

  return (
    <SidebarLayout active={active} onNavigate={navigate} onLogout={logout}>
      {content}
    </SidebarLayout>
  )
}

export default function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  )
}
