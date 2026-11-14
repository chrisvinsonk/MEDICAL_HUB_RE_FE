import { CalendarDays, Droplets, UserRound } from 'lucide-react'

export type PatientStatus = 'active' | 'monitoring' | 'resolved' | 'closed'

export interface Patient {
  id: string
  legalName: string
  preferredName?: string
  dateOfBirth?: string
  bloodGroup?: string
  status: PatientStatus
}

const statusStyles: Record<PatientStatus, string> = {
  active: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  monitoring: 'bg-amber-100 text-amber-700 ring-amber-200',
  resolved: 'bg-sky-100 text-sky-700 ring-sky-200',
  closed: 'bg-medical-200 text-foreground/80 ring-medical-300',
}

function formatDate(value?: string) {
  if (!value) return 'Date of birth unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function PatientCard({ patient }: { patient: Patient }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Patient</p>
          <h4 className="mt-1 text-lg font-semibold text-foreground">
            {patient.preferredName || patient.legalName}
          </h4>
          {patient.preferredName && (
            <p className="mt-0.5 text-sm text-muted-foreground">Legal name: {patient.legalName}</p>
          )}
        </div>
        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${statusStyles[patient.status]}`}>
          {patient.status}
        </span>
      </div>

      <dl className="mt-5 space-y-3 text-sm text-foreground/80">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <dt className="sr-only">Date of birth</dt>
          <dd>{formatDate(patient.dateOfBirth)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <Droplets className="h-4 w-4 text-muted-foreground" />
          <dt className="sr-only">Blood group</dt>
          <dd>{patient.bloodGroup ? `Blood group ${patient.bloodGroup}` : 'Blood group not recorded'}</dd>
        </div>
        <div className="flex items-center gap-2">
          <UserRound className="h-4 w-4 text-muted-foreground" />
          <dt className="sr-only">Record ID</dt>
          <dd className="font-mono text-xs text-muted-foreground">ID: {patient.id}</dd>
        </div>
      </dl>
    </article>
  )
}
