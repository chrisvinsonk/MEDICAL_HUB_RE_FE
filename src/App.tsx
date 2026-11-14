import { useEffect, useState } from 'react'
import { SidebarLayout, type NavKey } from '@/components/layout/SidebarLayout'
import { AppStateProvider } from '@/modules/AppState'
import { DashboardModule } from '@/modules/dashboard/DashboardModule'
import { FamiliesModule } from '@/modules/families/FamiliesModule'
import { PatientsModule } from '@/modules/patients/PatientsModule'
import { ClinicalBackgroundModule } from '@/modules/clinical/ClinicalBackgroundModule'
import { TaxonomyProvidersModule } from '@/modules/taxonomy/TaxonomyProvidersModule'
import { CasesModule } from '@/modules/cases/CasesModule'
import { ClinicalRecordsModule } from '@/modules/clinical-records/ClinicalRecordsModule'
import { DocumentsModule } from '@/modules/documents/DocumentsModule'
import { TimelineModule } from '@/modules/timeline/TimelineModule'

function keyFromHash(): NavKey {
  const h = (window.location.hash || '#dashboard').replace('#', '')
  if (h === 'families' || h === 'patients' || h === 'clinical' || h === 'taxonomy' || h === 'cases' || h === 'records' || h === 'documents' || h === 'timeline' || h === 'dashboard') return h
  return 'dashboard'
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

  return (
    <SidebarLayout active={active} onNavigate={navigate} subtitle="Sidebar-navigated modules for family, patient, cases, records, and documents">
      {active === 'dashboard' && <DashboardModule />}
      {active === 'families' && <FamiliesModule />}
      {active === 'patients' && <PatientsModule />}
      {active === 'clinical' && <ClinicalBackgroundModule />}
      {active === 'taxonomy' && <TaxonomyProvidersModule />}
      {active === 'cases' && <CasesModule />}
      {active === 'records' && <ClinicalRecordsModule />}
      {active === 'timeline' && <TimelineModule />}
      {active === 'documents' && <DocumentsModule />}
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
