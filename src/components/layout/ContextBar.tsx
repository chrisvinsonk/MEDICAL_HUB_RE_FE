import { useEffect } from 'react'
import { Database, RefreshCw } from 'lucide-react'
import { Field, btnSecondary, inputCls, useAppState } from '@/modules/AppState'

function Step({ label, done, active }: { label: string; done: boolean; active: boolean }) {
  return (
    <div className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm ${active ? 'bg-primary/10 text-foreground' : done ? 'text-foreground/80' : 'text-muted-foreground'}`}>
      <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${done ? 'bg-primary text-primary-foreground' : active ? 'border border-primary text-primary' : 'border border-border'}`}>{done ? '✓' : ''}</span>
      <span>{label}</span>
    </div>
  )
}

export function ContextBar() {
  const s = useAppState()

  useEffect(() => { if (!s.families.length && !s.loading) s.run('families', s.refreshFamilies) }, [])

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch]">
        <Step label="Family" done={!!s.familyId} active={!s.familyId} />
        <span className="shrink-0 text-muted-foreground">→</span>
        <Step label="Member" done={!!s.selectedPatientId} active={!!s.familyId && !s.selectedPatientId} />
        <span className="shrink-0 text-muted-foreground">→</span>
        <Step label="Case" done={!!s.selectedCaseId} active={!!s.selectedPatientId && !s.selectedCaseId} />
        <span className="shrink-0 text-muted-foreground">→</span>
        <Step label="Encounters & lab tests" done={!!s.selectedCaseId} active={false} />
        <span className="shrink-0 text-muted-foreground">→</span>
        <Step label="Documents" done={false} active={false} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-end">
        <Field label="Family">
          <select className={inputCls} value={s.familyId} onChange={e => { s.setFamilyId(e.target.value); s.setSelectedPatientId(''); s.setSelectedCaseId('') }}>
            <option value="">Select family</option>
            {s.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </Field>
        <Field label="Member">
          <select className={inputCls} value={s.selectedPatientId} onChange={e => { s.setSelectedPatientId(e.target.value); s.setSelectedCaseId('') }} disabled={!s.familyId}>
            <option value="">{s.familyId ? 'Select member' : '—'}</option>
            {s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
          </select>
        </Field>
        <Field label="Case">
          <select className={inputCls} value={s.selectedCaseId} onChange={e => s.setSelectedCaseId(e.target.value)} disabled={!s.selectedPatientId}>
            <option value="">{s.selectedPatientId ? 'Select case' : '—'}</option>
            {s.cases.map(c => <option key={c.id} value={c.id}>{c.title} ({c.status})</option>)}
          </select>
        </Field>
        <div className="flex gap-2 sm:justify-end">
          <button className={`${btnSecondary} h-10 w-10 shrink-0 !px-0`} title="Refresh" aria-label="Refresh" onClick={() => s.run('refresh', async () => { await s.refreshFamilies(); if (s.familyId) await s.refreshFamilyData(s.familyId); if (s.selectedPatientId) { await s.refreshPatientDetails(s.selectedPatientId); await s.refreshCases(s.selectedPatientId) } })}><RefreshCw className="h-4 w-4" /></button>
          <button className={`${btnSecondary} h-10 w-10 shrink-0 !px-0`} title="Master Data" aria-label="Master Data" onClick={() => { window.location.hash = 'masterdata' }}><Database className="h-4 w-4" /></button>
        </div>
      </div>

    </section>
  )
}
