import { useMemo, useState } from 'react'
import { BaseLayout } from '@/components/layout/BaseLayout'
import { PatientCard, type Patient } from '@/components/clinical/PatientCard'
import { ClinicalGrid } from '@/components/clinical/ClinicalGrid'
import { ClinicalForm, type PatientDraft } from '@/components/clinical/ClinicalForm'

function createId() {
  return Math.random().toString(36).slice(2, 10)
}

const seedPatients: Patient[] = [
  {
    id: 'p-1001',
    legalName: 'Amina Yusuf',
    preferredName: 'Amina',
    dateOfBirth: '1991-04-18',
    bloodGroup: 'O+',
    status: 'active',
  },
  {
    id: 'p-1002',
    legalName: 'Daniel Okoye',
    dateOfBirth: '1984-11-02',
    bloodGroup: 'A-',
    status: 'monitoring',
  },
  {
    id: 'p-1003',
    legalName: 'Grace Mensah',
    preferredName: 'Grace',
    dateOfBirth: '1976-07-29',
    bloodGroup: 'B+',
    status: 'resolved',
  },
]

export default function App() {
  const [patients, setPatients] = useState<Patient[]>(seedPatients)
  const [query, setQuery] = useState('')

  const navItems = [
    { href: '#dashboard', label: 'Dashboard' },
    { href: '#patients', label: 'Patients' },
    { href: '#encounters', label: 'Encounters' },
    { href: '#settings', label: 'Settings' },
  ]

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return patients
    return patients.filter((p) =>
      [p.legalName, p.preferredName, p.bloodGroup, p.status]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    )
  }, [patients, query])

  const handleCreate = (draft: PatientDraft) => {
    const newPatient: Patient = {
      id: createId(),
      legalName: draft.legalName,
      preferredName: draft.preferredName || undefined,
      dateOfBirth: draft.dateOfBirth || undefined,
      bloodGroup: draft.bloodGroup || undefined,
      status: draft.status,
    }
    setPatients((prev) => [newPatient, ...prev])
  }

  return (
    <BaseLayout title="Medical Hub" navItems={navItems}>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-medical-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-medium uppercase tracking-wide text-medical-500">Clinical Overview</p>
              <h2 className="mt-1 text-2xl font-semibold text-medical-900">Patient Dashboard</h2>
              <p className="mt-2 max-w-2xl text-sm text-medical-600">
                Review active records, monitor patient status, and add new patients to your workspace.
              </p>
            </div>
            <div className="w-full md:w-80">
              <label htmlFor="patient-search" className="mb-1 block text-sm font-medium text-medical-700">
                Search patients
              </label>
              <input
                id="patient-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, blood group, or status"
                className="w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none ring-medical-info placeholder:text-medical-400 focus:border-medical-info focus:ring-2"
              />
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-medical-50 p-4">
              <p className="text-sm text-medical-500">Total patients</p>
              <p className="mt-1 text-2xl font-semibold text-medical-900">{patients.length}</p>
            </div>
            <div className="rounded-xl bg-medical-50 p-4">
              <p className="text-sm text-medical-500">Active / monitoring</p>
              <p className="mt-1 text-2xl font-semibold text-medical-900">
                {patients.filter((p) => p.status === 'active' || p.status === 'monitoring').length}
              </p>
            </div>
            <div className="rounded-xl bg-medical-50 p-4">
              <p className="text-sm text-medical-500">Showing</p>
              <p className="mt-1 text-2xl font-semibold text-medical-900">{filteredPatients.length}</p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(360px,1fr)]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-medical-900">Patients</h3>
              <span className="text-sm text-medical-500">{filteredPatients.length} record(s)</span>
            </div>
            {filteredPatients.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-medical-300 bg-white p-10 text-center">
                <h4 className="text-lg font-medium text-medical-800">No patients found</h4>
                <p className="mt-2 text-sm text-medical-500">
                  Try adjusting your search or add a new patient using the form.
                </p>
              </div>
            ) : (
              <ClinicalGrid>
                {filteredPatients.map((patient) => (
                  <PatientCard key={patient.id} patient={patient} />
                ))}
              </ClinicalGrid>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-medical-900">Add patient</h3>
            <ClinicalForm onSubmit={handleCreate} />
          </div>
        </section>
      </main>
    </BaseLayout>
  )
}