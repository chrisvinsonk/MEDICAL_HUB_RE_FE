import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, btnPrimary, btnSecondary, cardCls, mutedText, useAppState } from '@/modules/AppState'

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/20 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
      {hint && <p className={`${mutedText} mt-1`}>{hint}</p>}
    </div>
  )
}

function Pill({ children, tone = 'muted' }: { children: any; tone?: 'muted' | 'ok' | 'warn' | 'bad' }) {
  const cls = tone === 'ok' ? 'bg-emerald-100 text-emerald-800' : tone === 'warn' ? 'bg-amber-100 text-amber-800' : tone === 'bad' ? 'bg-rose-100 text-rose-800' : 'bg-muted text-muted-foreground'
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>
}

export function DashboardModule() {
  const s = useAppState()
  const [encounters, setEncounters] = useState<any[]>([])
  const [docsCount, setDocsCount] = useState(0)
  const [recordsSummary, setRecordsSummary] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState('')
  const [fhirEval, setFhirEval] = useState<any>(null)
  const [exportMeta, setExportMeta] = useState<any>(null)
  const [showEval, setShowEval] = useState(false)

  async function loadAll() {
    if (!s.familyId) return
    setLoading('overview')
    try {
      // FHIR evaluation (family-level)
      try { const e = await api.getFhirEvaluation(s.familyId, s.userId || undefined); setFhirEval(e.data || e) } catch { /* optional */ }
      if (!s.selectedPatientId) { setEncounters([]); setDocsCount(0); setRecordsSummary({}); return }
      const pid = s.selectedPatientId
      const types = ['diagnoses','medication-orders','medication-statements','investigations','observations','procedures','immunisations'] as const
      const [encRes, docsRes, ...recRes] = await Promise.all([
        api.listEncounters(s.familyId, pid, undefined, s.userId || undefined).catch(() => ({ data: [] })),
        api.listDocuments(s.familyId, { patient_id: pid }, s.userId || undefined).catch(() => ({ data: [] })),
        ...types.map(t => api.listClinicalRecords(s.familyId, t, pid, {}, s.userId || undefined).catch(() => ({ data: [] }))),
      ])
      const enc = (encRes.data || []).slice().sort((a: any, b: any) => String(b.encounter_date || b.start_at || b.created_at || '').localeCompare(String(a.encounter_date || a.start_at || a.created_at || '')))
      setEncounters(enc)
      setDocsCount((docsRes.data || []).length)
      const rs: Record<string, number> = {}
      types.forEach((t, i) => { rs[t] = ((recRes[i] as any)?.data || []).length })
      setRecordsSummary(rs)
      await s.refreshCases(pid)
    } finally { setLoading('') }
  }

  useEffect(() => { s.run('dash', loadAll) }, [s.familyId, s.selectedPatientId, s.userId])

  async function doExport() {
    if (!s.familyId || !s.selectedPatientId) throw new Error('Select a family and member first')
    const r = await api.exportFhirPatient(s.familyId, s.selectedPatientId, s.userId || undefined)
    setExportMeta(r.meta || r)
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/fhir+json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `member-export-${s.selectedPatientId}.json`
    a.click()
    URL.revokeObjectURL(url)
    s.setNotice('Member data export downloaded (FHIR-like JSON, best-effort, no full compliance claim)')
  }

  const member = s.selectedPatient
  const cases = s.cases || []
  const activeCases = cases.filter(c => ['active','monitoring','open','in_progress'].includes(String(c.status||'').toLowerCase()))
  const recentEncounters = encounters.slice(0, 8)
  const encountersByCase = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of encounters) { if (e.case_id) m.set(e.case_id, (m.get(e.case_id) || 0) + 1) }
    return m
  }, [encounters])
  const totalLab = (recordsSummary['investigations'] || 0) + (recordsSummary['observations'] || 0)
  const totalClinical = Object.values(recordsSummary).reduce((a, b) => a + b, 0)

  if (!s.familyId) {
    return (
      <div className="space-y-6">
        <Banner error={s.error} notice={s.notice} />
        <section className={cardCls}>
          <h2 className="text-2xl font-semibold tracking-tight">Member dashboard</h2>
          <p className={`${mutedText} mt-2`}>Select a <strong>family</strong> and <strong>member</strong> from the sidebar to view a complete summary — profile, cases, encounters, clinical records, and export options.</p>
          <button className={`${btnPrimary} mt-4`} onClick={() => { window.location.hash = 'members' }}>Go to Members</button>
        </section>
      </div>
    )
  }

  if (!s.selectedPatientId || !member) {
    return (
      <div className="space-y-6">
        <Banner error={s.error} notice={s.notice} />
        <section className={cardCls}>
          <h2 className="text-2xl font-semibold tracking-tight">Member dashboard</h2>
          <p className={`${mutedText} mt-2`}>Family selected: <strong>{s.selectedFamily?.name || '—'}</strong>. Choose a member from the sidebar to see their full summary (cases, encounters, records, and export).</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={btnPrimary} onClick={() => { window.location.hash = 'members' }}>Add / select member</button>
            <button className={btnSecondary} onClick={() => s.run('dash', loadAll)}>Refresh</button>
          </div>
        </section>
        <section className={cardCls}>
          <h3 className="font-medium">Members in this family</h3>
          {s.patients.length === 0 ? <p className={`${mutedText} mt-2`}>No members yet.</p> : (
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {s.patients.map(p => (
                <li key={p.id}><button className="w-full rounded-xl border border-border p-3 text-left hover:bg-accent/40" onClick={() => s.setSelectedPatientId(p.id)}>
                  <p className="font-medium">{p.preferred_name || p.legal_name}</p>
                  <p className={mutedText}>{p.date_of_birth ? `DOB: ${String(p.date_of_birth).slice(0,10)}` : 'DOB not recorded'} · {p.status || 'active'}</p>
                </button></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    )
  }

  const memberName = member.preferred_name || member.legal_name

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />

      {/* Profile + quick actions */}
      <section className={cardCls}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
              {memberName.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{memberName}</h2>
              {member.preferred_name && member.legal_name && member.preferred_name !== member.legal_name && <p className={mutedText}>Legal name: {member.legal_name}</p>}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>DOB: <strong className="text-foreground/80">{member.date_of_birth ? String(member.date_of_birth).slice(0,10) : 'Not recorded'}</strong></span>
                <span>Blood group: <strong className="text-foreground/80">{(member as any).blood_group || 'Not recorded'}</strong></span>
                <span>Status: <strong className="text-foreground/80 capitalize">{member.status || 'active'}</strong></span>
              </div>
              <p className={`${mutedText} mt-1`}>Family: {s.selectedFamily?.name || '—'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btnSecondary} onClick={() => s.run('dash', loadAll)} disabled={!!loading}>{loading ? 'Refreshing…' : 'Refresh summary'}</button>
            <button className={btnSecondary} onClick={() => { window.location.hash = 'members' }}>Edit member</button>
            <button className={btnPrimary} onClick={() => s.run('export', doExport)} disabled={!s.selectedPatientId}>Export member data</button>
          </div>
        </div>
      </section>

      {/* Member tools (patient-tethered) */}
      <section className={cardCls}>
        <h3 className="text-lg font-semibold">Member tools</h3>
        <p className={`${mutedText} mt-1`}>Timeline and medication schedules are specific to <strong>{memberName}</strong>. Open them from here (they are not available without a selected member).</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button onClick={() => { window.location.hash = 'timeline' }} className="group rounded-xl border border-border p-4 text-left transition hover:border-primary/40 hover:bg-accent/30">
            <p className="font-medium">Unified timeline</p>
            <p className={`${mutedText} mt-1`}>Chronological encounters, clinical records, and documents for this member. Filter by case/speciality/type and trace source details.</p>
            <span className="mt-3 inline-flex text-sm font-medium text-primary">Open timeline →</span>
          </button>
          <button onClick={() => { window.location.hash = 'medschedules' }} className="group rounded-xl border border-border p-4 text-left transition hover:border-primary/40 hover:bg-accent/30">
            <p className="font-medium">Medication schedules &amp; reminders</p>
            <p className={`${mutedText} mt-1`}>User-entered schedules, opt-in reminders, and adherence notes for this member (distinct from prescribed orders).</p>
            <span className="mt-3 inline-flex text-sm font-medium text-primary">Open schedules →</span>
          </button>
        </div>
      </section>

      {/* At a glance */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Cases" value={cases.length} hint={`${activeCases.length} active`} />
        <Stat label="Encounters" value={encounters.length} hint={recentEncounters[0] ? `Latest: ${String(recentEncounters[0].encounter_date || recentEncounters[0].start_at || '').slice(0,10) || 'dated'}` : 'None yet'} />
        <Stat label="Lab tests/results" value={totalLab} hint={`${recordsSummary['investigations']||0} investigations, ${recordsSummary['observations']||0} observations`} />
        <Stat label="Clinical records" value={totalClinical} hint="All structured types" />
        <Stat label="Documents" value={docsCount} hint="All member documents" />
        <Stat label="Diagnoses" value={recordsSummary['diagnoses'] || 0} hint="Structured diagnoses" />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Cases */}
        <section className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Cases</h3>
            <button className={btnSecondary} onClick={() => { window.location.hash = 'cases' }}>Manage cases</button>
          </div>
          <p className={`${mutedText} mt-1`}>Care episodes for this member. Select a case in the sidebar to work in its context.</p>
          {cases.length === 0 ? <p className={`${mutedText} mt-4`}>No cases yet. Create a case to organize encounters and documents.</p> : (
            <ul className="mt-3 space-y-2">
              {cases.map(c => (
                <li key={c.id} className={`rounded-xl border p-3 ${s.selectedCaseId === c.id ? 'border-primary bg-primary/5' : 'border-border'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button className="text-left font-medium hover:underline" onClick={() => { s.setSelectedCaseId(c.id); window.location.hash = 'cases' }}>{c.title}</button>
                    <div className="flex items-center gap-2">
                      <Pill tone={['active','monitoring','open','in_progress'].includes(String(c.status||'').toLowerCase()) ? 'ok' : 'muted'}>{c.status || '—'}</Pill>
                      <span className={mutedText}>{encountersByCase.get(c.id) || 0} encounter(s)</span>
                    </div>
                  </div>
                  <p className={`${mutedText} mt-1`}>{[(c as any).start_date && `Start: ${String((c as any).start_date).slice(0,10)}`, (c as any).primary_diagnosis_text].filter(Boolean).join(' · ') || 'No dates/diagnosis recorded'}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Encounters summary */}
        <section className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Encounters &amp; visits</h3>
            <button className={btnSecondary} onClick={() => { window.location.hash = 'records' }}>Open encounters</button>
          </div>
          <p className={`${mutedText} mt-1`}>Recent visits/events (create encounters and upload their documents in one flow).</p>
          {encounters.length === 0 ? <p className={`${mutedText} mt-4`}>No encounters recorded yet.</p> : (
            <ul className="mt-3 space-y-2">
              {recentEncounters.map(e => {
                const caseTitle = cases.find(c => c.id === e.case_id)?.title
                return (
                  <li key={e.id} className="rounded-xl border border-border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium capitalize">{String(e.encounter_type || 'encounter').replace(/_/g,' ')}</p>
                      <Pill tone={e.status === 'completed' ? 'ok' : e.status === 'cancelled' ? 'bad' : 'muted'}>{e.status || '—'}</Pill>
                    </div>
                    <p className={mutedText}>{e.encounter_date || (e.start_at ? String(e.start_at).slice(0,10) : 'Date not recorded')}{e.reason ? ` · ${e.reason}` : ''}</p>
                    <p className={mutedText}>{caseTitle ? `Case: ${caseTitle}` : 'No case linked'}</p>
                  </li>
                )
              })}
              {encounters.length > 8 && <li className={mutedText}>+ {encounters.length - 8} more encounter(s)</li>}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Clinical snapshot */}
        <section className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Clinical snapshot</h3>
            <button className={btnSecondary} onClick={() => { window.location.hash = 'records' }}>Manage records</button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            {[
              ['Diagnoses', recordsSummary['diagnoses']||0],
              ['Medication orders', recordsSummary['medication-orders']||0],
              ['Medication statements', recordsSummary['medication-statements']||0],
              ['Investigations', recordsSummary['investigations']||0],
              ['Observations / lab results', recordsSummary['observations']||0],
              ['Procedures', recordsSummary['procedures']||0],
              ['Immunisations', recordsSummary['immunisations']||0],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex items-center justify-between rounded-lg border border-border px-3 py-2"><span className="text-muted-foreground">{label}</span><span className="font-medium">{val as number}</span></div>
            ))}
          </div>
          <p className={`${mutedText} mt-4`}>Diagnoses, medications, investigations, observations, procedures, and immunisations are tracked in Encounters &amp; Lab Tests and Clinical Records.</p>
          <button className={`${btnSecondary} mt-3`} onClick={() => { window.location.hash = 'records' }}>Open clinical records</button>
        </section>

        {/* Export */}
        <section className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Export member data</h3>
            <button className={btnPrimary} onClick={() => s.run('export', doExport)}>Download export</button>
          </div>
          <p className={`${mutedText} mt-1`}>Best-effort FHIR-like JSON export for the selected member (Patient, Condition, AllergyIntolerance, MedicationRequest, Observation, Encounter, DocumentReference where available). <strong>No claim of full FHIR compliance.</strong> Import not supported.</p>
          {exportMeta && (
            <div className="mt-3 rounded-xl border border-border bg-muted/30 p-3 text-sm">
              <p className="font-medium">Last export</p>
              <pre className="mt-1 max-h-40 overflow-auto text-xs text-muted-foreground">{JSON.stringify(exportMeta, null, 2)}</pre>
            </div>
          )}
          {fhirEval && (
            <div className="mt-3">
              <button className={btnSecondary} onClick={() => setShowEval(v => !v)}>{showEval ? 'Hide' : 'Show'} mapping &amp; limitations</button>
              {showEval && (
                <div className="mt-2 rounded-xl border border-border p-3 text-sm">
                  <p><strong>Status:</strong> {fhirEval.status} · <strong>Mapped:</strong> {(fhirEval.mapped_concepts || []).join(', ')}</p>
                  <p className="mt-1 text-muted-foreground">{fhirEval.compliance_claim}</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">{(fhirEval.unsupported_fields_and_mapping_limitations || []).slice(0, 8).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
