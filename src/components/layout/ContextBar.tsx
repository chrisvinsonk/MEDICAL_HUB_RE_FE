import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Field, btnPrimary, btnSecondary, inputCls, mutedText, useAppState } from '@/modules/AppState'

function Step({ n, label, done, active }: { n: number; label: string; done: boolean; active: boolean }) {
  return (
    <div className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${active ? 'bg-primary/10 text-foreground' : done ? 'text-foreground/80' : 'text-muted-foreground'}`}>
      <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${done ? 'bg-primary text-primary-foreground' : active ? 'border border-primary text-primary' : 'border border-border'}`}>{done ? '✓' : n}</span>
      <span>{label}</span>
    </div>
  )
}

export function ContextBar() {
  const s = useAppState()
  const [newFamily, setNewFamily] = useState('')
  const [newMember, setNewMember] = useState({ legal_name: '', preferred_name: '', date_of_birth: '' })
  const [showQuick, setShowQuick] = useState(false)

  useEffect(() => { if (!s.families.length && !s.loading) s.run('families', s.refreshFamilies) }, [])

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Care flow</p>
        <Step n={1} label="Family" done={!!s.familyId} active={!s.familyId} />
        <span className="text-muted-foreground">→</span>
        <Step n={2} label="Member" done={!!s.selectedPatientId} active={!!s.familyId && !s.selectedPatientId} />
        <span className="text-muted-foreground">→</span>
        <Step n={3} label="Case" done={!!s.selectedCaseId} active={!!s.selectedPatientId && !s.selectedCaseId} />
        <span className="text-muted-foreground">→</span>
        <Step n={4} label="Encounters & lab tests" done={!!s.selectedCaseId} active={false} />
        <span className="text-muted-foreground">→</span>
        <Step n={5} label="Documents" done={false} active={false} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-end">
        <Field label="1. Family">
          <select className={inputCls} value={s.familyId} onChange={e => { s.setFamilyId(e.target.value); s.setSelectedPatientId(''); s.setSelectedCaseId('') }}>
            <option value="">Select family</option>
            {s.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </Field>
        <Field label="2. Member (patient)">
          <select className={inputCls} value={s.selectedPatientId} onChange={e => { s.setSelectedPatientId(e.target.value); s.setSelectedCaseId('') }} disabled={!s.familyId}>
            <option value="">{s.familyId ? 'Select member' : 'Select a family first'}</option>
            {s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
          </select>
        </Field>
        <Field label="3. Case (for this member)">
          <select className={inputCls} value={s.selectedCaseId} onChange={e => s.setSelectedCaseId(e.target.value)} disabled={!s.selectedPatientId}>
            <option value="">{s.selectedPatientId ? (s.cases.length ? 'Select case' : 'No cases yet — create in Cases') : 'Select a member first'}</option>
            {s.cases.map(c => <option key={c.id} value={c.id}>{c.title} ({c.status})</option>)}
          </select>
        </Field>
        <div className="flex flex-wrap gap-2">
          <button className={btnSecondary} onClick={() => s.run('refresh', async () => { await s.refreshFamilies(); if (s.familyId) await s.refreshFamilyData(s.familyId); if (s.selectedPatientId) { await s.refreshPatientDetails(s.selectedPatientId); await s.refreshCases(s.selectedPatientId) } })}>Refresh</button>
          <button className={btnPrimary} onClick={() => setShowQuick(v => !v)}>{showQuick ? 'Close' : 'Quick add'}</button>
        </div>
      </div>
      <p className={`${mutedText} mt-2`}>
        {!s.familyId && 'Start by selecting or creating a family.'}
        {s.familyId && !s.selectedPatientId && 'Next: select or add a member (every member is a patient).'}
        {s.selectedPatientId && !s.selectedCaseId && 'Next: open Cases to create/select a case for this member, then add encounters/lab tests and upload documents for each encounter.'}
        {s.selectedCaseId && 'Case selected — add encounters & lab tests in Clinical Records, then upload and link documents (each encounter can have its own documents).'}
      </p>
      {showQuick && (
        <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-3 lg:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-medium">New family</p>
            <div className="flex gap-2"><input className={inputCls} value={newFamily} onChange={e => setNewFamily(e.target.value)} placeholder="Family name" /><button className={btnPrimary} onClick={() => s.run('create-family', async () => { if (!newFamily.trim()) throw new Error('Family name required'); const r = await api.createFamily(newFamily.trim(), s.userId || undefined); setNewFamily(''); await s.refreshFamilies(); if (r?.data?.id) s.setFamilyId(r.data.id); s.setNotice('Family created — now select/add a member') })}>Create</button></div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">New member (patient)</p>
            {!s.familyId ? <p className={mutedText}>Select a family first.</p> : (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input className={inputCls} value={newMember.legal_name} onChange={e => setNewMember(v => ({ ...v, legal_name: e.target.value }))} placeholder="Legal name *" />
                  <input className={inputCls} value={newMember.preferred_name} onChange={e => setNewMember(v => ({ ...v, preferred_name: e.target.value }))} placeholder="Preferred name" />
                  <input type="date" className={inputCls} value={newMember.date_of_birth} onChange={e => setNewMember(v => ({ ...v, date_of_birth: e.target.value }))} />
                </div>
                <button className={btnPrimary} onClick={() => s.run('create-member', async () => { if (!newMember.legal_name.trim()) throw new Error('Legal name required'); const r = await api.createPatient(s.familyId, { legal_name: newMember.legal_name, preferred_name: newMember.preferred_name || null, date_of_birth: newMember.date_of_birth || null, status: 'active' }, s.userId || undefined); setNewMember({ legal_name: '', preferred_name: '', date_of_birth: '' }); await s.refreshFamilyData(s.familyId); if (r?.data?.id) s.setSelectedPatientId(r.data.id); s.setNotice('Member added — next create/select a case') })}>Add member</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
