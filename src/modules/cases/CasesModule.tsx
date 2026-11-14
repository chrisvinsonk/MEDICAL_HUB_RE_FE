import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

export function CasesModule() {
  const s = useAppState()
  const [cases, setCases] = useState<any[]>([])
  const [specialities, setSpecialities] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  const [filters, setFilters] = useState({ status: '', speciality_id: '' })
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<any | null>(null)
  const [form, setForm] = useState({ title: '', description: '', status: 'active', start_date: '', end_date: '', primary_diagnosis_text: '', speciality_ids: [] as string[], provider_id: '' })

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

  useEffect(() => { s.run('m3-cases-init', async () => { await Promise.all([loadRefs(), loadCases()]) }) }, [s.familyId, s.userId])
  useEffect(() => { if (s.familyId) s.run('cases', loadCases) }, [s.selectedPatientId, filters.status, filters.speciality_id])
  useEffect(() => { if (selectedId) s.run('case-detail', () => loadDetail(selectedId)) }, [selectedId])

  function toggleSpec(id: string) {
    setForm(f => ({ ...f, speciality_ids: f.speciality_ids.includes(id) ? f.speciality_ids.filter(x => x !== id) : [...f.speciality_ids, id] }))
  }

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      {!s.familyId ? <section className={cardCls}><p className={mutedText}>Select a family (Dashboard) to manage cases.</p></section> : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <section className={cardCls}>
            <h2 className="text-xl font-semibold tracking-tight">Cases</h2>
            <p className={`${mutedText} mt-1`}>Patient-scoped cases with status, dates, specialities, and providers. Filter by patient/status/speciality.</p>
            <div className="mt-4 grid grid-cols-1 gap-3">
              <Field label="Patient filter"><select className={inputCls} value={s.selectedPatientId} onChange={e => s.setSelectedPatientId(e.target.value)}><option value="">All accessible patients</option>{s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}</select></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Status"><select className={inputCls} value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}><option value="">All</option><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option></select></Field>
                <Field label="Speciality"><select className={inputCls} value={filters.speciality_id} onChange={e => setFilters(f => ({ ...f, speciality_id: e.target.value }))}><option value="">All</option>{specialities.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select></Field>
              </div>
              <button className={btnSecondary} onClick={() => s.run('load-cases', loadCases)}>Apply filters</button>
            </div>
            <div className="mt-4 space-y-2 max-h-[420px] overflow-auto pr-1">
              {cases.length === 0 ? <p className={mutedText}>No cases found for current scope/filters.</p> : cases.map(c => (
                <button key={c.id} onClick={() => setSelectedId(c.id)} className={`w-full rounded-xl border p-3 text-left transition ${selectedId === c.id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-accent/40'}`}>
                  <div className="flex items-center justify-between gap-2"><p className="font-medium">{c.title}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{c.status}</span></div>
                  <p className={`${mutedText} mt-1`}>{(c.specialities || []).map((x: any) => x.name).join(', ') || 'No speciality'} · {(c.providers || []).length} provider(s)</p>
                </button>
              ))}
            </div>

            <div className="mt-6 border-t border-border pt-4 space-y-3">
              <h3 className="font-medium">Create case</h3>
              {!s.selectedPatientId ? <p className={mutedText}>Select a patient (filter above) to create a patient-scoped case.</p> : (
                <>
                  <Field label="Title"><input className={inputCls} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field>
                  <Field label="Description"><input className={inputCls} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Status"><select className={inputCls} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option></select></Field>
                    <Field label="Start date"><input type="date" className={inputCls} value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} /></Field>
                  </div>
                  <Field label="Primary diagnosis (optional)"><input className={inputCls} value={form.primary_diagnosis_text} onChange={e => setForm(f => ({ ...f, primary_diagnosis_text: e.target.value }))} /></Field>
                  <div>
                    <p className="mb-1.5 text-sm font-medium text-foreground/90">Specialities</p>
                    <div className="flex flex-wrap gap-2">{specialities.filter(sp => sp.is_active !== false).map(sp => <label key={sp.id} className="inline-flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-sm"><input type="checkbox" checked={form.speciality_ids.includes(sp.id)} onChange={() => toggleSpec(sp.id)} /> {sp.name}</label>)}</div>
                  </div>
                  <Field label="Initial provider (optional)"><select className={inputCls} value={form.provider_id} onChange={e => setForm(f => ({ ...f, provider_id: e.target.value }))}><option value="">None</option>{providers.map(p => <option key={p.id} value={p.id}>{p.name} ({p.provider_type})</option>)}</select></Field>
                  <button className={btnPrimary} onClick={() => s.run('create-case', async () => {
                    await api.createCase(s.familyId, { patient_id: s.selectedPatientId, title: form.title, description: form.description || null, status: form.status, start_date: form.start_date || null, end_date: form.end_date || null, primary_diagnosis_text: form.primary_diagnosis_text || null, speciality_ids: form.speciality_ids, providers: form.provider_id ? [{ provider_id: form.provider_id, role: 'primary' }] : [] }, s.userId || undefined)
                    setForm({ title: '', description: '', status: 'active', start_date: '', end_date: '', primary_diagnosis_text: '', speciality_ids: [], provider_id: '' })
                    s.setNotice('Case created'); await loadCases()
                  })}>Create case</button>
                </>
              )}
            </div>
          </section>

          <section className={cardCls}>
            {!selectedCase ? <p className={mutedText}>Select a case to view details, manage status, and link/unlink specialities and providers.</p> : (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div><h2 className="text-xl font-semibold tracking-tight">{selectedCase.title}</h2><p className={mutedText}>Status: <span className="capitalize text-foreground">{selectedCase.status}</span> · Start: {selectedCase.start_date || '—'} · End: {selectedCase.end_date || '—'}</p>{selectedCase.description && <p className="mt-2 text-sm">{selectedCase.description}</p>}</div>
                  <div className="flex flex-wrap gap-2">
                    <button className={btnSecondary} onClick={() => s.run('close-case', async () => { await api.closeCase(s.familyId, selectedCase.id, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Close</button>
                    <button className={btnPrimary} onClick={() => s.run('reopen-case', async () => { await api.reopenCase(s.familyId, selectedCase.id, 'active', s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Reopen</button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Specialities</h3>
                    <ul className="mt-2 space-y-2 text-sm">{(selectedCase.specialities || []).length === 0 ? <li className={mutedText}>None linked.</li> : (selectedCase.specialities || []).map((sp: any) => <li key={sp.id} className="flex items-center justify-between rounded-lg border border-border p-2"><span>{sp.name}{sp.is_primary ? ' (primary)' : ''}</span><button className={btnSecondary} onClick={() => s.run('unlink-spec', async () => { await api.unlinkCaseSpeciality(s.familyId, selectedCase.id, sp.id, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Unlink</button></li>)}</ul>
                    <div className="mt-3 flex gap-2"><select id="link-spec" className={inputCls}><option value="">Select speciality</option>{specialities.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select><button className={btnSecondary} onClick={() => { const el = document.getElementById('link-spec') as HTMLSelectElement | null; const val = el?.value; if (!val) return; s.run('link-spec', async () => { await api.linkCaseSpeciality(s.familyId, selectedCase.id, { speciality_id: val }, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) }) }}>Link</button></div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Providers</h3>
                    <ul className="mt-2 space-y-2 text-sm">{(selectedCase.providers || []).length === 0 ? <li className={mutedText}>None linked.</li> : (selectedCase.providers || []).map((p: any) => <li key={p.link_id || p.provider_id} className="flex items-center justify-between rounded-lg border border-border p-2"><span>{p.name} <span className={mutedText}>({p.provider_type}{p.role ? `, ${p.role}` : ''})</span></span><button className={btnSecondary} onClick={() => s.run('unlink-prov', async () => { await api.unlinkCaseProvider(s.familyId, selectedCase.id, p.link_id, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) })}>Unlink</button></li>)}</ul>
                    <div className="mt-3 flex gap-2"><select id="link-prov" className={inputCls}><option value="">Select provider</option>{providers.map(p => <option key={p.id} value={p.id}>{p.name} ({p.provider_type})</option>)}</select><button className={btnSecondary} onClick={() => { const el = document.getElementById('link-prov') as HTMLSelectElement | null; const val = el?.value; if (!val) return; s.run('link-prov', async () => { await api.linkCaseProvider(s.familyId, selectedCase.id, { provider_id: val, role: 'associated' }, s.userId || undefined); await loadCases(); await loadDetail(selectedCase.id) }) }}>Link</button></div>
                  </div>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <h3 className="font-medium">Case history (audit trail)</h3>
                  <ul className="mt-2 space-y-2 text-sm max-h-64 overflow-auto pr-1">{(selectedCase.history || []).length === 0 ? <li className={mutedText}>No history yet.</li> : (selectedCase.history || []).map((h: any) => <li key={h.id} className="rounded-lg bg-muted/40 p-2"><span className="font-medium">{h.action}</span> {h.from_status || h.to_status ? <span className={mutedText}>({h.from_status || '—'} → {h.to_status || '—'})</span> : null} <span className={mutedText}>· {new Date(h.created_at).toLocaleString()}</span></li>)}</ul>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}