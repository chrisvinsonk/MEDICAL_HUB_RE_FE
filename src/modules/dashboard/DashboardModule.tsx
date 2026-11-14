import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'
import { useEffect, useMemo, useState } from 'react'

function Empty({ label }: { label: string }) {
  return <p className={mutedText}>{label}</p>
}

export function DashboardModule() {
  const s = useAppState()
  const [newFamilyName, setNewFamilyName] = useState('')
  const [cases, setCases] = useState<any[]>([])
  const [encounters, setEncounters] = useState<any[]>([])
  const [medOrders, setMedOrders] = useState<any[]>([])
  const [medStatements, setMedStatements] = useState<any[]>([])
  const [documents, setDocuments] = useState<any[]>([])
  const [timeline, setTimeline] = useState<any[]>([])
  const activeMemberships = s.memberships.filter(m => m.status === 'active')

  async function loadPatientOverview() {
    if (!s.familyId || !s.selectedPatientId) {
      setCases([]); setEncounters([]); setMedOrders([]); setMedStatements([]); setDocuments([]); setTimeline([])
      return
    }
    const [cs, enc, mo, ms, docs, tl] = await Promise.all([
      api.listCases(s.familyId, { patient_id: s.selectedPatientId, status: 'active' }, s.userId || undefined).catch(() => ({ data: [] })),
      api.listEncounters(s.familyId, s.selectedPatientId, undefined, s.userId || undefined).catch(() => ({ data: [] })),
      api.listClinicalRecords(s.familyId, 'medication-orders', s.selectedPatientId, {}, s.userId || undefined).catch(() => ({ data: [] })),
      api.listClinicalRecords(s.familyId, 'medication-statements', s.selectedPatientId, {}, s.userId || undefined).catch(() => ({ data: [] })),
      api.listDocuments(s.familyId, { patient_id: s.selectedPatientId }, s.userId || undefined).catch(() => ({ data: [] })),
      api.getPatientTimeline(s.familyId, s.selectedPatientId, { limit: 8 }, s.userId || undefined).catch(() => ({ data: [] })),
    ])
    setCases(cs.data || [])
    setEncounters((enc.data || []).slice(0, 5))
    setMedOrders((mo.data || []).filter((m: any) => ['active','on_hold'].includes(m.status)).slice(0, 8))
    setMedStatements((ms.data || []).filter((m: any) => m.status === 'active').slice(0, 8))
    setDocuments((docs.data || []).slice(0, 5))
    setTimeline((tl.data || []).slice(0, 6))
  }

  useEffect(() => { s.run('patient-overview', loadPatientOverview) }, [s.familyId, s.selectedPatientId, s.userId])

  const currentMeds = useMemo(() => {
    const items = [
      ...medOrders.map(m => ({ id: m.id, name: m.medication_name, detail: [m.dose_value && `${m.dose_value}${m.dose_unit ? ' '+m.dose_unit : ''}`, m.frequency, m.route].filter(Boolean).join(' · ') || m.raw_instruction_text || 'No dose details recorded', status: m.status, source: 'order' })),
      ...medStatements.map(m => ({ id: m.id, name: m.medication_name, detail: m.dose_text || [m.frequency, m.route].filter(Boolean).join(' · ') || 'Reported (details not recorded)', status: m.status, source: 'statement' })),
    ]
    return items.slice(0, 10)
  }, [medOrders, medStatements])

  const p = s.selectedPatient

  return (
    <div className="space-y-6">
      <section className={cardCls}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">Patient overview dashboard</h2>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Patient-scoped summary with active cases, allergies, current medication list, recent encounters, recent documents, and timeline entry points. Data shown is only what is recorded (no invented clinical summaries). Empty states distinguish missing/unrecorded data.</p>
          </div>
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-[560px]">
            <Field label="Acting user ID (optional)">
              <input className={inputCls} value={s.userId} onChange={e => s.setUserId(e.target.value)} placeholder="UUID for scoped access" />
            </Field>
            <Field label="Selected family">
              <select className={inputCls} value={s.familyId} onChange={e => s.setFamilyId(e.target.value)}>
                <option value="">Select family</option>
                {s.families.map(f => <option key={f.id} value={f.id}>{f.name} {f.membership_role ? `(${f.membership_role})` : ''}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Selected patient (drives dashboard)">
                <select className={inputCls} value={s.selectedPatientId} onChange={e => s.setSelectedPatientId(e.target.value)} disabled={!s.familyId}>
                  <option value="">{s.familyId ? 'Select patient' : 'Select family first'}</option>
                  {s.patients.map(pt => <option key={pt.id} value={pt.id}>{pt.preferred_name || pt.legal_name}</option>)}
                </select>
              </Field>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={btnSecondary} onClick={() => s.run('families', s.refreshFamilies)} disabled={!!s.loading}>Refresh families</button>
          <button className={btnSecondary} onClick={() => s.run('family', () => s.refreshFamilyData())} disabled={!s.familyId || !!s.loading}>Refresh family data</button>
          <button className={btnSecondary} onClick={() => s.run('patient-overview', loadPatientOverview)} disabled={!s.selectedPatientId || !!s.loading}>Refresh overview</button>
          {s.selectedFamily && <span className="rounded-full bg-muted px-3 py-2 text-xs font-medium text-foreground/80">Family: {s.selectedFamily.name}</span>}
          {s.loading && <span className="text-sm text-muted-foreground">Loading {s.loading}…</span>}
        </div>
        <div className="mt-4"><Banner error={s.error} notice={s.notice} /></div>
      </section>

      <section className={cardCls}>
        <h3 className="text-lg font-semibold text-foreground">Create family workspace</h3>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input className={inputCls} value={newFamilyName} onChange={e => setNewFamilyName(e.target.value)} placeholder="Family name" />
          <button className={btnPrimary} onClick={() => s.run('create-family', async () => { if (!newFamilyName.trim()) throw new Error('Family name required'); await api.createFamily(newFamilyName.trim(), s.userId || undefined); setNewFamilyName(''); s.setNotice('Family created'); await s.refreshFamilies() })}>Create</button>
        </div>
      </section>

      {!s.familyId ? <section className={cardCls}><Empty label="No family selected. Select or create a family to view workspace and patient data." /></section> : !s.selectedPatientId ? (
        <section className={cardCls}>
          <h3 className="text-lg font-semibold">Workspace summary</h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Families</p><p className="mt-1 text-2xl font-semibold text-foreground">{s.families.length}</p></div>
            <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Active members</p><p className="mt-1 text-2xl font-semibold text-foreground">{activeMemberships.length}</p></div>
            <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Visible patients</p><p className="mt-1 text-2xl font-semibold text-foreground">{s.patients.length}</p></div>
          </div>
          <p className={`${mutedText} mt-4`}>Select a patient above to load patient-scoped overview (active cases, allergies, current medications, recent encounters, recent documents, timeline).</p>
        </section>
      ) : (
        <>
          <section className={cardCls}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold">Patient summary</h3>
                <p className="mt-1 text-base font-medium text-foreground">{p?.preferred_name || p?.legal_name || 'Selected patient'}</p>
                <p className={mutedText}>Legal name: {p?.legal_name || '—'} · DOB: {p?.date_of_birth || 'Not recorded'} · Blood group: {p?.blood_group || 'Not recorded'} · Status: {p?.status || '—'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className={btnSecondary} onClick={() => { window.location.hash = 'timeline' }}>Open timeline</button>
                <button className={btnSecondary} onClick={() => { window.location.hash = 'records' }}>Clinical records</button>
                <button className={btnSecondary} onClick={() => { window.location.hash = 'documents' }}>Documents</button>
                <button className={btnSecondary} onClick={() => { window.location.hash = 'cases' }}>Cases</button>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Active cases</p><p className="mt-1 text-2xl font-semibold">{cases.length}</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Allergies recorded</p><p className="mt-1 text-2xl font-semibold">{s.allergies.length}</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Current meds (listed)</p><p className="mt-1 text-2xl font-semibold">{currentMeds.length}</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Recent documents</p><p className="mt-1 text-2xl font-semibold">{documents.length}</p></div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className={cardCls}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Active cases</h3><button className={btnSecondary} onClick={() => { window.location.hash = 'cases' }}>View cases</button></div>
              <div className="mt-3 space-y-2">
                {cases.length === 0 ? <Empty label="No active cases recorded for this patient." /> : cases.slice(0,6).map(c => (
                  <div key={c.id} className="rounded-xl border border-border p-3"><p className="font-medium">{c.title}</p><p className={mutedText}>Status: {c.status} · {(c.specialities||[]).map((x:any)=>x.name).join(', ') || 'No speciality recorded'}</p></div>
                ))}
              </div>
            </section>

            <section className={cardCls}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Allergies</h3><button className={btnSecondary} onClick={() => { window.location.hash = 'clinical' }}>Manage access & clinical</button></div>
              <div className="mt-3 space-y-2">
                {s.allergies.length === 0 ? <Empty label="No allergy records found. Record known allergies or explicitly record 'no known allergies/unknown' in Access & Clinical." /> : s.allergies.slice(0,8).map((a:any) => (
                  <div key={a.id} className="rounded-xl border border-border p-3"><p className="font-medium">{a.substance_name || a.state || 'Allergy record'}</p><p className={mutedText}>State: {a.state || '—'} · Severity: {a.severity || 'Not recorded'} · Reaction: {a.reaction || 'Not recorded'}</p></div>
                ))}
              </div>
            </section>

            <section className={cardCls}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Current medication list</h3><button className={btnSecondary} onClick={() => { window.location.hash = 'records' }}>Open records</button></div>
              <div className="mt-3 space-y-2">
                {currentMeds.length === 0 ? <Empty label="No active/current medications recorded (orders/statements). Add or verify medications in Clinical Records." /> : currentMeds.map(m => (
                  <div key={`${m.source}-${m.id}`} className="rounded-xl border border-border p-3"><p className="font-medium">{m.name}</p><p className={mutedText}>{m.detail} · Status: {m.status} · Source: {m.source}</p></div>
                ))}
              </div>
            </section>

            <section className={cardCls}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Recent encounters</h3><button className={btnSecondary} onClick={() => { window.location.hash = 'records' }}>Open encounters</button></div>
              <div className="mt-3 space-y-2">
                {encounters.length === 0 ? <Empty label="No encounters recorded for this patient." /> : encounters.map(e => (
                  <div key={e.id} className="rounded-xl border border-border p-3"><p className="font-medium capitalize">{String(e.encounter_type||'encounter').replace('_',' ')}</p><p className={mutedText}>{e.encounter_date || (e.start_at ? String(e.start_at).slice(0,10) : 'Date not recorded')} · Status: {e.status} {e.reason ? `· ${e.reason}` : ''}</p></div>
                ))}
              </div>
            </section>

            <section className={cardCls}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Recent documents</h3><button className={btnSecondary} onClick={() => { window.location.hash = 'documents' }}>Open documents</button></div>
              <div className="mt-3 space-y-2">
                {documents.length === 0 ? <Empty label="No documents recorded/linked for this patient." /> : documents.map(d => (
                  <div key={d.id} className="rounded-xl border border-border p-3"><p className="font-medium">{d.title || 'Untitled document'}</p><p className={mutedText}>{d.category || 'No category'} · Date: {d.document_date || 'Not recorded'} · Status: {d.status || '—'}</p></div>
                ))}
              </div>
            </section>

            <section className={cardCls}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Timeline entry points</h3><button className={btnPrimary} onClick={() => { window.location.hash = 'timeline' }}>Open unified timeline</button></div>
              <div className="mt-3 space-y-2">
                {timeline.length === 0 ? <Empty label="No timeline events available yet for this patient. Events will appear as encounters, clinical records, and documents are added." /> : timeline.map((e:any, idx:number) => (
                  <div key={`${e.event_type}-${e.source_id}-${idx}`} className="rounded-xl border border-border p-3"><p className="font-medium capitalize">{e.title || String(e.event_type||'event').replace(/_/g,' ')}</p><p className={mutedText}>{String(e.event_date || '').slice(0,10) || e.date_label || 'Date not recorded'} · {String(e.event_type||'').replace(/_/g,' ')} {e.case_id ? '· case-linked' : ''}</p></div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
