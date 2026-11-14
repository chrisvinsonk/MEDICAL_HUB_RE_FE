import { useEffect, useState } from 'react'
import { SidebarLayout, type NavKey } from '@/components/layout/SidebarLayout'
import { AppStateProvider } from '@/modules/AppState'
import { DashboardModule } from '@/modules/dashboard/DashboardModule'
import { MembersModule } from '@/modules/members/MembersModule'
import { ClinicalBackgroundModule } from '@/modules/clinical/ClinicalBackgroundModule'
import { MasterDataModule } from '@/modules/master-data/MasterDataModule'
import { CasesModule } from '@/modules/cases/CasesModule'
import { ClinicalRecordsModule } from '@/modules/clinical-records/ClinicalRecordsModule'
import { AppointmentsModule } from '@/modules/appointments/AppointmentsModule'
import { MedicationSchedulesModule } from '@/modules/medication-schedules/MedicationSchedulesModule'
import { LabTrendsModule } from '@/modules/lab-trends/LabTrendsModule'
import { InsuranceModule } from '@/modules/insurance/InsuranceModule'
import { InteroperabilityModule } from '@/modules/interoperability/InteroperabilityModule'
import { DocumentsModule } from '@/modules/documents/DocumentsModule'
import { TimelineModule } from '@/modules/timeline/TimelineModule'

function keyFromHash(): NavKey {
  const h = (window.location.hash || '#dashboard').replace('#', '')
  const aliases: Record<string, NavKey> = { families: 'members', patients: 'members', taxonomy: 'masterdata' }
  const resolved = aliases[h] || h
  const keys: NavKey[] = ['dashboard','members','clinical','cases','records','appointments','medschedules','labtrends','insurance','interoperability','timeline','documents','masterdata']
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

  const content = (
    <>
      {active === 'dashboard' && <DashboardModule />}
      {active === 'members' && <MembersModule />}
      {active === 'clinical' && <ClinicalBackgroundModule />}
      {active === 'masterdata' && <MasterDataModule />}
      {active === 'cases' && <CasesModule />}
      {active === 'records' && <ClinicalRecordsModule />}
      {active === 'appointments' && <AppointmentsModule />}
      {active === 'medschedules' && <MedicationSchedulesModule />}
      {active === 'labtrends' && <LabTrendsModule />}
      {active === 'insurance' && <InsuranceModule />}
      {active === 'interoperability' && <InteroperabilityModule />}
      {active === 'timeline' && <TimelineModule />}
      {active === 'documents' && <DocumentsModule />}
    </>
  )

  return (
    <SidebarLayout active={active} onNavigate={navigate} subtitle="Sidebar-navigated modules for family, patient, cases, records, and documents">
      <div key={active} className="animate-module-switch">
        {content}
      </div>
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
