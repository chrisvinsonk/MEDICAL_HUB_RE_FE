import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

function fmtDate(v?: string | null) {
  if (!v) return 'Date not recorded'
  const s = String(v).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : s
}

function eventLabel(e: any) {
  const t = String(e.event_type || '').replace(/_/g, ' ')
  return e.title || e.subtype || t
}

export function TimelineModule() {
  const s = useAppState()
  const [events, setEvents] = useState<any[]>([])
  const [meta, setMeta] = useState<any>(null)
  const [cases, setCases] = useState<any[]>([])
  const [caseId, setCaseId] = useState('')
  const [speciality, setSpeciality] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [selected, setSelected] = useState<any | null>(null)
  const [offset, setOffset] = useState(0)
  const limit = 50

  async function load(reset = true) {
    if (!s.familyId || !s.selectedPatientId) { setEvents([]); setMeta(null); return }
    const off = reset ? 0 : offset
    const res = await api.getPatientTimeline(s.familyId, s.selectedPatientId, { limit, offset: off, case_id: caseId || undefined }, s.userId || undefined)
    const data = res.data || []
    setEvents(prev => reset ? data : [...prev, ...data])
    setMeta(res.meta || null)
    setOffset(off + data.length)
  }

  async function loadCases() {
    if (!s.familyId || !s.selectedPatientId) { setCases([]); return }
    const res = await api.listCases(s.familyId, { patient_id: s.selectedPatientId }, s.userId || undefined)
    setCases(res.data || [])
  }

  useEffect(() => { setOffset(0); setSelected(null); s.run('timeline-cases', loadCases) }, [s.familyId, s.selectedPatientId, s.userId])
  useEffect(() => { setOffset(0); setSelected(null); s.run('timeline', () => load(true)) }, [s.familyId, s.selectedPatientId, caseId, s.userId])

  const specialities = useMemo(() => {
    const set = new Set<string>()
    for (const c of cases) for (const sp of (c.specialities || [])) if (sp?.name) set.add(sp.name)
    return Array.from(set).sort()
  }, [cases])

  const filtered = useMemo(() => {
    return events.filter(e => {
      if (typeFilter && e.event_type !== typeFilter) return false
      if (speciality) {
        const relatedCase = cases.find(c => c.id === e.case_id)
        const names = (relatedCase?.specialities || []).map((x: any) => x.name)
        if (!names.includes(speciality)) return false
      }
      return true
    })
  }, [events, typeFilter, speciality, cases])

  const grouped = useMemo(() => {
    const map = new Map<string, any[]>()
    for (const e of filtered) {
      const key = e.date_missing || !e.event_date ? 'Date not recorded' : String(e.event_date).slice(0,10)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(e)
    }
    return Array.from(map.entries())
  }, [filtered])

  function navigateToSource(e: any) {
    if (!e) return
    if (e.event_type === 'document') { window.location.hash = 'documents'; return }
    if (e.event_type === 'encounter') { window.location.hash = 'records'; return }
    if (['diagnosis','medication_order','medication_statement','investigation','observation','procedure','immunisation'].includes(e.event_type)) { window.location.hash = 'records'; return }
    if (e.case_id) { window.location.hash = 'cases'; return }
  }

  if (!s.familyId || !s.selectedPatientId) return (
    <section className={cardCls}>
      <h2 className="text-xl font-semibold tracking-tight">Unified medical timeline</h2>
      <p className={`${mutedText} mt-2`}>Timeline is specific to a member and can’t be viewed untethered. Select a <strong>family</strong> and <strong>member</strong> from the sidebar or the member dashboard.</p>
      <button className={`${btnSecondary} mt-3`} onClick={() => { window.location.hash = 'dashboard' }}>Back to member dashboard</button>
    </section>
  )

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button className={`${btnSecondary} text-xs`} onClick={() => { window.location.hash = 'dashboard' }}>← Member dashboard</button>
              <span className={mutedText}>Member: <strong className="text-foreground/80">{s.selectedPatient?.preferred_name || s.selectedPatient?.legal_name || '—'}</strong></span>
            </div>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">Unified medical timeline</h2>
            <p className={`${mutedText} mt-1`}>Chronological events for this member, sorted by clinical/event date (not upload date). Missing dates are clearly labelled. Trace events to source modules/case/encounter/document context.</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:w-[620px]">
            <Field label="Case filter"><select className={inputCls} value={caseId} onChange={e => setCaseId(e.target.value)}><option value="">All cases</option>{cases.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
            <Field label="Speciality filter"><select className={inputCls} value={speciality} onChange={e => setSpeciality(e.target.value)}><option value="">All specialities</option>{specialities.map(sp => <option key={sp} value={sp}>{sp}</option>)}</select></Field>
            <Field label="Event type"><select className={inputCls} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}><option value="">All types</option><option value="encounter">encounter</option><option value="diagnosis">diagnosis</option><option value="medication_order">medication order</option><option value="medication_statement">medication statement</option><option value="investigation">investigation</option><option value="observation">observation</option><option value="procedure">procedure</option><option value="immunisation">immunisation</option><option value="document">document</option></select></Field>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <button className={btnSecondary} onClick={() => s.run('timeline-refresh', () => load(true))}>Refresh</button>
          {meta && <span className={mutedText}>Showing {filtered.length} event(s) in view · total clinical: {meta.total ?? '—'} · stable pagination by event date</span>}
          {meta?.documents_merged ? <span className={mutedText}>· documents merged: {meta.documents_merged}</span> : <span className={mutedText}>· document events included when document service reachable</span>}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section className={cardCls}>
          <h3 className="font-medium">Chronological events</h3>
          {grouped.length === 0 ? <p className={`${mutedText} mt-3`}>No timeline events found for this patient/scope. Add encounters, clinical records, or documents to build the timeline (missing data is shown explicitly, never invented).</p> : (
            <div className="mt-4 space-y-5">
              {grouped.map(([date, items]) => (
                <div key={date}>
                  <div className="mb-2 flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${date === 'Date not recorded' ? 'bg-amber-100 text-amber-900' : 'bg-muted text-foreground'}`}>{date}</span><span className={mutedText}>{items.length} event(s)</span></div>
                  <div className="space-y-2">
                    {items.map((e, idx) => (
                      <button key={`${e.event_type}-${e.source_id}-${idx}`} onClick={() => setSelected(e)} className={`w-full rounded-xl border p-3 text-left transition ${selected?.source_id === e.source_id && selected?.event_type === e.event_type ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent/40'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div><p className="font-medium capitalize">{eventLabel(e)} <span className="text-xs font-normal text-muted-foreground">({String(e.event_type).replace(/_/g,' ')})</span></p><p className={mutedText}>{e.summary || e.details?.encounter_type || 'No summary recorded'} {e.case_id ? '· linked to case' : ''}</p></div>
                          <div className="flex items-center gap-2">{e.status && <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{String(e.status)}</span>}{e.subtype && e.subtype !== e.status && <span className="rounded-full bg-muted/70 px-2 py-0.5 text-xs capitalize">{String(e.subtype)}</span>}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {meta?.has_more && <button className={btnSecondary} onClick={() => s.run('timeline-more', () => load(false))}>Load more</button>}
            </div>
          )}
        </section>

        <section className={cardCls}>
          <h3 className="font-medium">Event details & source</h3>
          {!selected ? <p className={`${mutedText} mt-3`}>Select an event to inspect details, provenance/source hints, and navigate to related case/encounter/document/record views.</p> : (
            <div className="mt-3 space-y-3 text-sm">
              <div><p className="font-semibold capitalize">{eventLabel(selected)}</p><p className={mutedText}>Type: {String(selected.event_type).replace(/_/g,' ')} · Date: {fmtDate(selected.event_date)} {selected.date_missing ? '(not recorded)' : ''}</p></div>
              {selected.summary && <div><p className="font-medium">Summary</p><p className={mutedText}>{selected.summary}</p></div>}
              <div className="grid grid-cols-2 gap-2">
                <div><p className="font-medium">Status</p><p className={mutedText}>{selected.status || '—'}</p></div>
                <div><p className="font-medium">Subtype</p><p className={mutedText}>{selected.subtype || '—'}</p></div>
                <div><p className="font-medium">Case link</p><p className={mutedText}>{selected.case_id || '—'}</p></div>
                <div><p className="font-medium">Source ID</p><p className={`${mutedText} break-all`}>{selected.source_id}</p></div>
              </div>
              {selected.details && <div><p className="font-medium">Details</p><pre className="mt-1 max-h-56 overflow-auto rounded-lg bg-muted/40 p-2 text-xs">{JSON.stringify(selected.details, null, 2)}</pre></div>}
              <div className="flex flex-wrap gap-2 pt-1">
                <button className={btnPrimary} onClick={() => navigateToSource(selected)}>Open related module</button>
                {selected.case_id && <button className={btnSecondary} onClick={() => { window.location.hash = 'cases' }}>Go to Cases</button>}
                {selected.event_type === 'document' && <button className={btnSecondary} onClick={() => { window.location.hash = 'documents' }}>Go to Documents</button>}
              </div>
              <p className={mutedText}>Source traceability: event records include source identifiers/provenance fields where available; navigate to the source module for full record/document context.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
