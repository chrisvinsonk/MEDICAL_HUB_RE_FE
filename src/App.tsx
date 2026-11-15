import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SidebarLayout, type NavKey } from '@/components/layout/SidebarLayout'
import { AppStateProvider } from '@/modules/AppState'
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
  // timeline/medschedules are patient-tethered screens opened from the member dashboard (not sidebar nav)
  const keys: NavKey[] = ['dashboard', 'cases', 'records', 'medschedules', 'insurance', 'timeline', 'documents', 'masterdata']
  return (keys as string[]).includes(resolved) ? (resolved as NavKey) : 'dashboard'
}

function AppShell() {
  const [active, setActive] = useState<NavKey>(keyFromHash())

  useEffect(() => {
    const onHash = () => setActive(keyFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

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
    <SidebarLayout active={active} onNavigate={navigate}>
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
