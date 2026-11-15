import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { DatePicker } from '@/components/ui/date-picker'
import { Banner, Field, Modal, PlusButton, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

const CLINICAL_TYPES = ['diagnoses','medication-orders','medication-statements','investigations','observations','procedures','immunisations'] as const

export function CasesModule() {
  const s = useAppState()
  const [cases, setCases] = useState<any[]>([])
  const [specialities, setSpecialities] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  const [filters, setFilters] = useState({ status: '', speciality_id: '' })
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<any | null>(null)
  const [form, setForm] = useState({ title: '', description: '', status: 'active', start_date: '', end_date: '', primary_diagnosis_text: '', speciality_ids: [] as string[], provider_id: '' })
  const [showCreate, setShowCreate] = useState(false)
  const [encounters, setEncounters] = useState<any[]>([])
  const [clinical, setClinical] = useState<Record<string, any[]>>({})
  const [documents, setDocuments] = useState<any[]>([])
  const [docDetails, setDocDetails] = useState<Record<string, any>>({})

  const selectedCase = useMemo(() => cases.find(c => c.id === selectedId) || detail, [cases, selectedId, detail])

  async function loadRefs() {
    const [sp, pr] = await Promise.all([
      api.listSpecialities({}, s.familyId || undefined, s.userId || undefined),
      api.listProviders({}, s.familyId || undefined, s.userId || undefined),
    ])
    setSpecialities(sp.data || []); setProviders(pr.data || [])
  }
  async function loadCases() {
    if (!s.familyId) { setCases([]); return }
    const res = await api.listCases(s.familyId, { patient_id: s.selectedPatientId || undefined, status: filters.status || undefined, speciality_id: filters.speciality_id || undefined }, s.userId || undefined)
    setCases(res.data || [])
  }
  async function loadDetail(id = selectedId) {
    if (!s.familyId || !id) { setDetail(null); return }
    const res = await api.getCase(s.familyId, id, s.userId || undefined)
    setDetail(res.data || null)
  }
  async function loadWorkspace(caseObj: any) {
    if (!s.familyId || !caseObj) { setEncounters([]); setClinical({}); setDocuments([]); setDocDetails({}); return }
    const pid = caseObj.patient_id || s.selectedPatientId
    if (!pid) { setEncounters([]); setClinical({}); setDocuments([]); return }
    const [encRes, docRes, ...clinRes] = await Promise.all([
      api.listEncounters(s.familyId, pid, caseObj.id, s.userId || undefined).catch(() => ({ data: [] })),
      api.listDocuments(s.familyId, { patient_id: pid }, s.userId || undefined).catch(() => ({ data: [] })),
      ...CLINICAL_TYPES.map(t => api.listClinicalRecords(s.familyId, t, pid, { case_id: caseObj.id }, s.userId || undefined).catch(() => ({ data: [] }))),
    ])
    setEncounters((encRes.data || []).sort((a:any,b:any)=>String(b.encounter_date||b.start_at||b.created_at).localeCompare(String(a.encounter_date||a.start_at||a.created_at))))
    const cMap: Record<string, any[]> = {}
    CLINICAL_TYPES.forEach((t, i) => { cMap[t] = (clinRes[i] as any)?.data || [] })
    setClinical(cMap)
    const docs = (docRes.data || [])
    setDocuments(docs)
    // fetch details/links for a subset to detect case linkage
    const details: Record<string, any> = {}
    const subset = docs.slice(0, 30)
    await Promise.all(subset.map(async (d:any) => {
      try { const r = await api.getDocument(s.familyId, d.id, s.userId || undefined); details[d.id] = r.data || d } catch { details[d.id] = d }
    }))
    setDocDetails(details)
  }

  useEffect(() => { if (!s.familyId) { setCases([]); return } s.run('m3-cases-init', async () => { await Promise.all([loadRefs(), loadCases()]) }) }, [s.familyId, s.userId])
  useEffect(() => { if (s.familyId) s.run('cases', loadCases) }, [s.familyId, s.selectedPatientId, filters.status, filters.speciality_id])
  useEffect(() => { if (selectedId) { s.setSelectedCaseId(selectedId); s.run('case-detail', () => loadDetail(selectedId)) } }, [selectedId])
  useEffect(() => { if (s.selectedCaseId && s.selectedCaseId !== selectedId) setSelectedId(s.selectedCaseId) }, [s.selectedCaseId])
  useEffect(() => { if (selectedCase?.id) s.run('case-workspace', () => loadWorkspace(selectedCase)) }, [selectedCase?.id, selectedCase?.updated_at])
  useEffect(() => { if (s.familyId && s.selectedPatientId) s.run('sync-cases', () => s.refreshCases(s.selectedPatientId)) }, [cases.length])

  function toggleSpec(id: string) {
    setForm(f => ({ ...f, speciality_ids: f.speciality_ids.includes(id) ? f.speciality_ids.filter(x => x !== id) : [...f.speciality_ids, id] }))
  }

  const caseDocuments = useMemo(() => {
    if (!selectedCase) return []
    return documents.filter(d => {
      const full = docDetails[d.id]
      const links = full?.links || []
      return links.some((l:any) => l.target_type === 'case' && String(l.target_id) === String(selectedCase.id))
    })
  }, [documents, docDetails, selectedCase])
  const unlinkedPatientDocs = useMemo(() => documents.filter(d => !caseDocuments.some(cd => cd.id === d.id)).slice(0, 10), [documents, caseDocuments])

  const clinicalEntries = useMemo(() => {
    const out: any[] = []
    for (const t of CLINICAL_TYPES) for (const r of (clinical[t] || [])) out.push({ _type: t, ...r })
    out.sort((a,b)=>String(b.recorded_at||b.created_at||'').localeCompare(String(a.recorded_at||a.created_at||'')))
    return out
  }, [clinical])

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      {!s.familyId ? <section className={cardCls} /> : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <section className={cardCls}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-xl font-semibold tracking-tight">Cases</h2>
              </div>
              <PlusButton label="Create case" onClick={() => { if (!s.selectedPatientId) { s.setNotice('Select a member first.'); return } setForm({ title: '', description: '', status: 'active', start_date: '', end_date: '', primary_diagnosis_text: '', speciality_ids: [], provider_id: '' }); setShowCreate(true) }} disabled={!s.selectedPatientId} />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3">
              <Field label="Patient filter"><select className={inputCls} value={s.selectedPatientId} onChange={e => s.setSelectedPatientId(e.target.value)}><option value="">All accessible patients</option>{s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}</select></Field>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="Status"><select className={inputCls} value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}><option value="">All</option><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option></select></Field>
                <Field label="Speciality"><select className={inputCls} value={filters.speciality_id} onChange={e => setFilters(f => ({ ...f, speciality_id: e.target.value }))}><option value="">All</option>{specialities.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select></Field>
              </div>
              <button className={btnSecondary} onClick={() => s.run('load-cases', loadCases)}>Apply filters</button>
            </div>
            <div className="mt-4 space-y-2 max-h-[520px] overflow-auto pr-1">
              {cases.length === 0 ? <p className={mutedText}>No cases.</p> : cases.map(c => (
                <button key={c.id} onClick={() => setSelectedId(c.id)} className={`w-full rounded-xl border p-3 text-left transition-all duration-200 ${selectedId === c.id ? 'border-primary bg-primary/5 shadow-sm' : 'border-border bg-card hover:bg-accent/40'}`}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="font-medium">{c.title}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{c.status}</span></div>
                  <p className={`${mutedText} mt-1`}>{(c.specialities || []).map((x: any) => x.name).join(', ') || 'No speciality'} · {(c.providers || []).length} provider(s)</p>
                </button>
              ))}
            </div>

            <Modal open={showCreate} title="Create case" onClose={() => setShowCreate(false)} wide>
              <div className="space-y-3">
                <Field label="Title"><input className={inputCls} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field>
                <Field label="Description"><input className={inputCls} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></Field>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Field label="Status"><select className={inputCls} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option></select></Field>
                  <Field label="Start date"><DatePicker value={form.start_date} onChange={v => setForm(f => ({ ...f, start_date: v }))} /></Field>
                </div>
                <Field label="Primary diagnosis (optional)"><input className={inputCls} value={form.primary_diagnosis_text} onChange={e => setForm(f => ({ ...f, primary_diagnosis_text: e.target.value }))} /></Field>
                <div>
                  <p className="mb-1.5 text-sm font-medium text-foreground/90">Specialities</p>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">{specialities.filter(sp => sp.is_active !== false).map(sp => <label key={sp.id} className="inline-flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-sm"><input type="checkbox" checked={form.speciality_ids.includes(sp.id)} onChange={() => toggleSpec(sp.id)} /> {sp.name}</label>)}</div>
                </div>
                <Field label="Initial provider (optional)"><select className={inputCls} value={form.provider_id} onChange={e => setForm(f => ({ ...f, provider_id: e.target.value }))}><option value="">None</option>{providers.map(p => <option key={p.id} value={p.id}>{p.name} ({p.provider_type})</option>)}</select></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setShowCreate(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-case', async () => {
                    const r = await api.createCase(s.familyId, { patient_id: s.selectedPatientId, title: form.title, description: form.description || null, status: form.status, start_date: form.start_date || null, end_date: form.end_date || null, primary_diagnosis_text: form.primary_diagnosis_text || null, speciality_ids: form.speciality_ids, providers: form.provider_id ? [{ provider_id: form.provider_id, role: 'primary' }] : [] }, s.userId || undefined)
                    setForm({ title: '', description: '', status: 'active', start_date: '', end_date: '', primary_diagnosis_text: '', speciality_ids: [], provider_id: '' })
                    setShowCreate(false)
                    s.setNotice('Case created — next add encounters & lab tests')
                    await loadCases(); await s.refreshCases(s.selectedPatientId)
                    if (r?.data?.id) { setSelectedId(r.data.id); s.setSelectedCaseId(r.data.id) }
                  })}>Create case</button>
                </div>
              </div>
            </Modal>
          </section>

          <section className={cardCls}>
            {!selectedCase ? <p className={mutedText}>Select a case.</p> : (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight">{selectedCase.title}</h2>
                    <p className={mutedText}>Status: <span className="capitalize text-foreground">{selectedCase.status}</span> · Start: {selectedCase.start_date || '—'} · End: {selectedCase.end_date || '—'} · Patient: {selectedCase.patient_id || '—'}</p>
                    {selectedCase.primary_diagnosis_text && <p className="mt-1 text-sm">Primary diagnosis: {selectedCase.primary_diagnosis_text}</p>}
                    {selectedCase.description && <p className="mt-2 text-sm">{selectedCase.description}</p>}
                    {!selectedCase.description && <p className={`${mutedText} mt-2`}>No case notes/description recorded.</p>}
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                    <button className={btnSecondary} onClick={() => s.run('close-case', async () => { await api.closeCase(s.familyId, selectedCase.id, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Close</button>
                    <button className={btnPrimary} onClick={() => s.run('reopen-case', async () => { await api.reopenCase(s.familyId, selectedCase.id, 'active', s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Reopen</button>
                    <button className={btnSecondary} onClick={() => s.run('case-workspace', () => loadWorkspace(selectedCase))}>Refresh workspace</button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Specialities</h3>
                    <ul className="mt-2 space-y-2 text-sm">{(selectedCase.specialities || []).length === 0 ? <li className={mutedText}>No specialities linked.</li> : (selectedCase.specialities || []).map((sp: any) => <li key={sp.id} className="flex items-center justify-between rounded-lg border border-border p-2"><span>{sp.name}{sp.is_primary ? ' (primary)' : ''}</span><button className={btnSecondary} onClick={() => s.run('unlink-spec', async () => { await api.unlinkCaseSpeciality(s.familyId, selectedCase.id, sp.id, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Unlink</button></li>)}</ul>
                    <div className="mt-3 flex gap-2"><select id="link-spec" className={inputCls}><option value="">Select speciality</option>{specialities.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select><button className={btnSecondary} onClick={() => { const el = document.getElementById('link-spec') as HTMLSelectElement | null; const val = el?.value; if (!val) return; s.run('link-spec', async () => { await api.linkCaseSpeciality(s.familyId, selectedCase.id, { speciality_id: val }, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) }) }}>Link</button></div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Providers</h3>
                    <ul className="mt-2 space-y-2 text-sm">{(selectedCase.providers || []).length === 0 ? <li className={mutedText}>No providers linked.</li> : (selectedCase.providers || []).map((p: any) => <li key={p.link_id || p.provider_id} className="flex items-center justify-between rounded-lg border border-border p-2"><span>{p.name} <span className={mutedText}>({p.provider_type}{p.role ? `, ${p.role}` : ''})</span></span><button className={btnSecondary} onClick={() => s.run('unlink-prov', async () => { await api.unlinkCaseProvider(s.familyId, selectedCase.id, p.link_id, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Unlink</button></li>)}</ul>
                    <div className="mt-3 flex gap-2"><select id="link-prov" className={inputCls}><option value="">Select provider</option>{providers.map(p => <option key={p.id} value={p.id}>{p.name} ({p.provider_type})</option>)}</select><button className={btnSecondary} onClick={() => { const el = document.getElementById('link-prov') as HTMLSelectElement | null; const val = el?.value; if (!val) return; s.run('link-prov', async () => { await api.linkCaseProvider(s.familyId, selectedCase.id, { provider_id: val, role: 'associated' }, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) }) }}>Link</button></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Encounter timeline (case)</h3>
                    <ul className="mt-2 space-y-2 text-sm max-h-72 overflow-auto pr-1">
                      {encounters.length === 0 ? <li className={mutedText}>No encounters linked to this case.</li> : encounters.map(e => (
                        <li key={e.id} className="rounded-lg border border-border p-2">
                          <p className="font-medium capitalize">{String(e.encounter_type||'encounter').replace('_',' ')} <span className={mutedText}>· {e.status}</span></p>
                          <p className={mutedText}>{e.encounter_date || (e.start_at ? String(e.start_at).slice(0,10) : 'Date not recorded')} {e.reason ? `· ${e.reason}` : ''}</p>
                          {e.notes && <p className="mt-1">{e.notes}</p>}
                        </li>
                      ))}
                    </ul>
                    <button className={`${btnSecondary} mt-3`} onClick={() => { window.location.hash = 'records' }}>Manage encounters/records</button>
                  </div>

                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Documents (case-linked)</h3>
                    <ul className="mt-2 space-y-2 text-sm max-h-72 overflow-auto pr-1">
                      {caseDocuments.length === 0 ? <li className={mutedText}>No documents explicitly linked to this case. Link documents from the Documents module (target: case). Patient documents shown below for context.</li> : caseDocuments.map(d => (
                        <li key={d.id} className="rounded-lg border border-border p-2">
                          <p className="font-medium">{d.title || 'Untitled document'}</p>
                          <p className={mutedText}>{d.category || 'No category'} · {d.document_date || 'Date not recorded'} · {d.status || '—'}</p>
                          <a className="mt-1 inline-block text-sm underline" href={api.documentDownloadUrl(s.familyId, d.id)} target="_blank" rel="noreferrer">Open/download</a>
                        </li>
                      ))}
                    </ul>
                    {unlinkedPatientDocs.length > 0 && <div className="mt-3 border-t border-border pt-3"><p className="text-xs font-medium text-muted-foreground uppercase">Other patient documents (context)</p><ul className="mt-2 space-y-1 text-sm">{unlinkedPatientDocs.map(d => <li key={d.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><span className="truncate">{d.title || d.id}</span><span className={mutedText}>{d.status}</span></li>)}</ul></div>}
                    <button className={`${btnSecondary} mt-3`} onClick={() => { window.location.hash = 'documents' }}>Open Documents module</button>
                  </div>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <h3 className="font-medium">Clinical records (case-linked)</h3>
                  {clinicalEntries.length === 0 ? <p className={`${mutedText} mt-2`}>No structured clinical records linked to this case. Add/link records from Clinical Records module (case association).</p> : (
                    <ul className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2 text-sm max-h-80 overflow-auto pr-1">
                      {clinicalEntries.slice(0, 40).map((r:any) => (
                        <li key={`${r._type}-${r.id}`} className="rounded-lg border border-border p-2">
                          <p className="font-medium capitalize">{String(r._type).replace(/-/g,' ')}: {r.display_text || r.medication_name || r.test_name || r.procedure_name || r.vaccine_name || r.id}</p>
                          <p className={mutedText}>{r.verification_status || r.status || '—'} · {String(r.recorded_at || r.created_at || '').slice(0,10) || 'Date not recorded'}</p>
                          {r.notes && <p className="mt-1 line-clamp-2">{r.notes}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button className={`${btnSecondary} mt-3`} onClick={() => { window.location.hash = 'records' }}>Open Clinical Records</button>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <h3 className="font-medium">Case notes & history (audit trail)</h3>
                  <p className={mutedText}>Case notes/description shown in overview. Changes are reflected through API-backed case updates/history.</p>
                  <ul className="mt-2 space-y-2 text-sm max-h-64 overflow-auto pr-1">{(selectedCase.history || []).length === 0 ? <li className={mutedText}>No history entries recorded.</li> : (selectedCase.history || []).map((h: any) => <li key={h.id} className="rounded-lg bg-muted/40 p-2"><span className="font-medium">{h.action}</span> {h.from_status || h.to_status ? <span className={mutedText}>({h.from_status || '—'} → {h.to_status || '—'})</span> : null} <span className={mutedText}>· {h.created_at ? new Date(h.created_at).toLocaleString() : ''}</span></li>)}</ul>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
