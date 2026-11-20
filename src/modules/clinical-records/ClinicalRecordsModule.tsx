import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { DatePicker } from '@/components/ui/date-picker'
import { Banner, Field, Modal, PlusButton, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

type EncounterForm = {
  encounter_type: string
  status: string
  encounter_date: string
  case_id: string
  facility_id: string
  provider_id: string
  reason: string
  notes: string
}

function emptyEnc(caseId = ''): EncounterForm {
  return { encounter_type: 'consultation', status: 'planned', encounter_date: '', case_id: caseId, facility_id: '', provider_id: '', reason: '', notes: '' }
}

function encounterLabel(e: any) {
  const t = String(e?.encounter_type || 'encounter')
  if (t === 'diagnostic') return 'Diagnostic / clinical record'
  return t.replace(/_/g, ' ')
}

export function ClinicalRecordsModule() {
  const s = useAppState()
  const [encounters, setEncounters] = useState<any[]>([])
  const [cases, setCases] = useState<any[]>([])
  const [facilities, setFacilities] = useState<any[]>([])
  const [doctors, setDoctors] = useState<any[]>([])
  const [encForm, setEncForm] = useState<EncounterForm>(emptyEnc())
  const [encFiles, setEncFiles] = useState<File[]>([])
  const [encUploading, setEncUploading] = useState(false)
  const [showEncCreate, setShowEncCreate] = useState(false)
  const [encDocs, setEncDocs] = useState<Record<string, any[]>>({})
  const [docViewId, setDocViewId] = useState('')
  const [docDetail, setDocDetail] = useState<any | null>(null)
  const [docEditing, setDocEditing] = useState(false)
  const [docForm, setDocForm] = useState({ title: '', category: '', document_date: '', notes: '', status: 'active' })

  const patientId = s.selectedPatientId
  const familyId = s.familyId

  async function loadContext() {
    if (!familyId || !patientId) { setEncounters([]); setCases([]); setFacilities([]); setDoctors([]); setEncDocs({}); return }
    const [enc, cs, docsRes, facRes, provRes] = await Promise.all([
      api.listEncounters(familyId, patientId, undefined, s.userId || undefined),
      api.listCases(familyId, { patient_id: patientId }, s.userId || undefined),
      api.listDocuments(familyId, { patient_id: patientId }, s.userId || undefined).catch(() => ({ data: [] })),
      api.listFacilities(familyId, s.userId || undefined).catch(() => ({ data: [] })),
      api.listProviders({}, familyId, s.userId || undefined).catch(() => ({ data: [] })),
    ])
    const docsList = docsRes.data || []
    const detailed = await Promise.all(docsList.slice(0, 80).map(async (d: any) => {
      try { const r = await api.getDocument(familyId, d.id, s.userId || undefined); return r.data || d } catch { return d }
    }))
    const byId = new Map(detailed.map((d: any) => [d.id, d]))
    const mergedDocs = docsList.map((d: any) => byId.get(d.id) || d)
    const map: Record<string, any[]> = {}
    for (const d of mergedDocs) {
      for (const l of (d.links || [])) {
        if (l.target_type === 'encounter' && l.target_id) {
          const k = String(l.target_id)
          if (!map[k]) map[k] = []
          if (!map[k].some(x => x.id === d.id)) map[k].push(d)
        }
      }
    }
    setEncDocs(map)
    setEncounters(enc.data || [])
    setCases(cs.data || [])
    setFacilities((facRes.data || []).filter((f: any) => f.is_active !== false))
    const provs = (provRes.data || [])
    setDoctors(provs.filter((d: any) => d.is_active !== false))
  }

  useEffect(() => { s.run('enc-context', loadContext) }, [familyId, patientId, s.userId])
  useEffect(() => { setEncForm(f => ({ ...f, case_id: s.selectedCaseId || f.case_id || '' })) }, [s.selectedCaseId])

  async function openDoc(id: string) {
    if (!familyId) return
    setDocViewId(id); setDocEditing(false); setDocDetail(null)
    const res = await api.getDocument(familyId, id, s.userId || undefined)
    const d = res.data || null
    setDocDetail(d)
    if (d) setDocForm({ title: d.title || '', category: d.category || '', document_date: d.document_date || '', notes: d.notes || '', status: d.status || 'active' })
  }
  async function saveDoc() {
    if (!familyId || !docViewId) return
    await api.updateDocument(familyId, docViewId, { ...docForm, document_date: docForm.document_date || null, patient_id: docDetail?.patient_id || patientId || null }, s.userId || undefined)
    s.setNotice('Document updated')
    setDocEditing(false)
    await openDoc(docViewId)
    await loadContext()
  }
  async function deleteDoc() {
    if (!familyId || !docViewId) return
    if (!window.confirm('Delete this document?')) return
    await api.deleteDocument(familyId, docViewId, s.userId || undefined)
    s.setNotice('Document deleted')
    setDocViewId(''); setDocDetail(null); setDocEditing(false)
    await loadContext()
  }

  async function createEncounter() {
    if (!familyId || !patientId) return
    if (!encForm.facility_id || !encForm.provider_id) {
      s.setNotice('')
      throw new Error('Hospital/facility and doctor are required for each encounter')
    }
    setEncUploading(true)
    try {
      const body: any = { ...encForm, patient_id: patientId }
      if (!body.case_id) body.case_id = null
      if (!body.encounter_date) body.encounter_date = null
      if (!body.reason) body.reason = null
      if (!body.notes) body.notes = null
      body.facility_id = encForm.facility_id
      body.provider_id = encForm.provider_id
      // keep details as notes/remarks for diagnostic records (no subcategories)
      if (body.encounter_type === 'diagnostic' && body.notes && body.reason) {
        body.reason = body.reason
      }
      const res = await api.createEncounter(familyId, body, s.userId || undefined)
      const encounterId = res?.data?.id
      let uploaded = 0
      let failed = 0
      if (encounterId && encFiles.length) {
        for (const file of encFiles) {
          try {
            const fd = new FormData()
            fd.append('file', file)
            fd.append('title', file.name)
            fd.append('patient_id', patientId)
            if (body.case_id) fd.append('case_id', body.case_id)
            const docRes = await api.uploadDocument(familyId, fd, s.userId || undefined)
            const docId = docRes?.data?.id
            if (docId) {
              await api.addDocumentLink(familyId, docId, { target_type: 'encounter', target_id: encounterId, link_role: 'encounter_document' }, s.userId || undefined)
              if (body.case_id) {
                try { await api.addDocumentLink(familyId, docId, { target_type: 'case', target_id: body.case_id, link_role: 'encounter_document' }, s.userId || undefined) } catch { /* optional */ }
              }
            }
            uploaded++
          } catch {
            failed++
          }
        }
      }
      const parts = [body.encounter_type === 'diagnostic' ? 'Diagnostic record saved' : 'Encounter saved']
      if (uploaded) parts.push(`${uploaded} document${uploaded > 1 ? 's' : ''} uploaded & linked`)
      if (failed) parts.push(`${failed} document${failed > 1 ? 's' : ''} failed to upload`)
      s.setNotice(parts.join(' · '))
      setEncForm(emptyEnc(s.selectedCaseId || ''))
      setEncFiles([])
      setShowEncCreate(false)
      await loadContext()
    } finally {
      setEncUploading(false)
    }
  }

  if (!familyId) return <section className={cardCls}><Banner error={s.error} notice={s.notice} /></section>
  if (!patientId) return <section className={cardCls}><Banner error={s.error} notice={s.notice} /></section>

  const isDiagnostic = encForm.encounter_type === 'diagnostic'

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">Encounters &amp; Records</h2>
            <p className={`${mutedText} mt-1`}>Each encounter is attributed to a hospital/facility and doctor. Visits and diagnostic/clinical records are captured as encounters in the case timeline; record details as notes/remarks.</p>
            {s.selectedCase && <p className="mt-2 text-sm"><span className={mutedText}>Case:</span> <strong>{s.selectedCase.title}</strong></p>}
          </div>
          <PlusButton label="Add encounter / record" disabled={!s.canWriteClinical} onClick={() => { setEncForm(emptyEnc(s.selectedCaseId || '')); setEncFiles([]); setShowEncCreate(true) }} />
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {encounters.map(e => {
            const docs = encDocs[e.id] || []
            const diag = String(e.encounter_type) === 'diagnostic'
            return (
              <div key={e.id} className="w-full rounded-xl border border-border p-4 text-sm">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium capitalize">{encounterLabel(e)}</p>
                    {diag && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Diagnostic</span>}
                  </div>
                  <span className="w-fit rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{String(e.status || '').replace('_', ' ')}</span>
                </div>
                <p className={mutedText}>{e.encounter_date || (e.start_at ? new Date(e.start_at).toLocaleString() : '—')} {e.case_id ? '· linked to case' : '· no case linked'}</p>
                {(e.facility_name || e.provider_name) && <p className="mt-1"><span className={mutedText}>Hospital/Doctor: </span>{[e.facility_name, e.provider_name].filter(Boolean).join(' · ')}</p>}
                {e.reason && <p className="mt-1"><span className={mutedText}>Title/Reason: </span>{e.reason}</p>}
                {e.notes && <p className="mt-1 whitespace-pre-wrap"><span className={mutedText}>Notes/remarks: </span>{e.notes}</p>}
                {docs.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Documents</p>
                    <ul className="space-y-2">
                      {docs.map((d: any) => (
                        <li key={d.id} className="flex flex-col gap-2 rounded-lg border border-border p-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{d.title || 'Untitled'}</p>
                            <p className={`${mutedText} text-xs`}>{d.category || '—'} · v{d.current_version_number || 1}</p>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <button className={`${btnSecondary} h-9 px-3 text-xs`} onClick={() => s.run('open-doc', () => openDoc(d.id))}>View</button>
                            <a className={`${btnSecondary} inline-flex h-9 items-center px-3 text-xs`} href={familyId ? api.documentPreviewUrl(familyId, d.id, d.current_version_id) : '#'} target="_blank" rel="noreferrer">Preview</a>
                            <a className={`${btnSecondary} inline-flex h-9 items-center px-3 text-xs`} href={familyId ? api.documentDownloadUrl(familyId, d.id, d.current_version_id) : '#'}>Download</a>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {e.status !== 'cancelled' && <button className={btnSecondary} onClick={() => s.run('cancel-enc', async () => { await api.cancelEncounter(familyId, e.id, s.userId || undefined); await loadContext() })}>Cancel</button>}
                </div>
              </div>
            )
          })}
          {encounters.length === 0 && <p className={mutedText}>No encounters or records yet.</p>}
        </div>
      </section>

      <Modal open={showEncCreate} title={isDiagnostic ? 'Add diagnostic / clinical record' : 'Add encounter'} onClose={() => setShowEncCreate(false)} wide>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Type">
              <select className={inputCls} value={encForm.encounter_type} onChange={e=>setEncForm(f=>({...f,encounter_type:e.target.value}))}>
                <option value="diagnostic">Diagnostic / clinical record</option>
                <option value="consultation">Consultation</option>
                <option value="investigation">Investigation visit</option>
                <option value="procedure">Procedure visit</option>
                <option value="admission">Admission</option>
                <option value="emergency">Emergency</option>
                <option value="follow_up">Follow-up</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Status">
              <select className={inputCls} value={encForm.status} onChange={e=>setEncForm(f=>({...f,status:e.target.value}))}>
                <option value="planned">planned</option>
                <option value="in_progress">in_progress</option>
                <option value="completed">completed</option>
                <option value="cancelled">cancelled</option>
              </select>
            </Field>
            <Field label="Date"><DatePicker value={encForm.encounter_date} onChange={v=>setEncForm(f=>({...f,encounter_date:v}))} /></Field>
            <Field label="Hospital / facility (required)">
              <select className={inputCls} value={encForm.facility_id} onChange={e=>setEncForm(f=>({...f,facility_id:e.target.value}))}>
                <option value="">Select hospital / facility</option>
                {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="Doctor (required)">
              <select className={inputCls} value={encForm.provider_id} onChange={e=>{
                const pid = e.target.value
                const doc = doctors.find(d => d.id === pid)
                setEncForm(f=>({...f, provider_id: pid, facility_id: f.facility_id || (doc?.facility_id || '')}))
              }}>
                <option value="">Select doctor</option>
                {doctors.map(d => <option key={d.id} value={d.id}>{d.name}{d.primary_speciality_name ? ` · ${d.primary_speciality_name}` : ''}</option>)}
              </select>
            </Field>
            <Field label="Case (link to timeline)"><select className={inputCls} value={encForm.case_id} onChange={e=>setEncForm(f=>({...f,case_id:e.target.value}))}><option value="">None</option>{cases.map(c=> <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          </div>

          <Field label={isDiagnostic ? 'Title / summary' : 'Reason'}>
            <input className={inputCls} value={encForm.reason} onChange={e=>setEncForm(f=>({...f,reason:e.target.value}))} placeholder={isDiagnostic ? 'e.g. HbA1c result, BP reading, prescription, immunisation' : 'Reason for visit'} />
          </Field>
          <Field label={isDiagnostic ? 'Notes / remarks (details)' : 'Notes'}>
            <textarea className={`${inputCls} min-h-[96px] py-2`} value={encForm.notes} onChange={e=>setEncForm(f=>({...f,notes:e.target.value}))} placeholder={isDiagnostic ? 'Add details here as notes/remarks (diagnosis, medications, investigation/observation values, procedure or immunisation details). No separate subcategories needed.' : 'Additional notes'} />
          </Field>
          {isDiagnostic && <p className={mutedText}>Diagnostic and clinical records (diagnosis/condition, medication order/statement, investigation, observation/lab result, procedure, immunisation) are recorded here as part of the encounter timeline—use notes/remarks for specifics instead of subcategories.</p>}

          <div className="rounded-xl border border-dashed border-border p-3">
            <Field label="Documents (optional)">
              <input className={inputCls} type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={e => { const files = Array.from(e.target.files || []); if (files.length) setEncFiles(prev => [...prev, ...files]); e.currentTarget.value = '' }} />
            </Field>
            <p className={`${mutedText} mt-1`}>Selected documents will be uploaded and linked to the encounter{encForm.case_id ? ' and case' : ''} when you save.</p>
            {encFiles.length > 0 && (
              <ul className="mt-2 space-y-1 text-sm">
                {encFiles.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-border px-2 py-1.5">
                    <span className="truncate">{f.name}</span>
                    <button type="button" className={btnSecondary} onClick={() => setEncFiles(files => files.filter((_, idx) => idx !== i))}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          {encUploading && <span className={`${mutedText} sm:mr-auto`}>Saving and linking {encFiles.length} document(s)…</span>}
          <button className={btnSecondary} onClick={() => setShowEncCreate(false)} disabled={encUploading}>Cancel</button>
          <button className={btnPrimary} disabled={encUploading || !encForm.facility_id || !encForm.provider_id || !s.canWriteClinical} onClick={() => s.run('create-enc', createEncounter)}>{encUploading ? 'Saving…' : (isDiagnostic ? 'Save record' : 'Save encounter')}</button>
        </div>
      </Modal>

      <Modal open={!!docViewId} title={docEditing ? 'Edit document' : 'Document'} onClose={() => { setDocViewId(''); setDocDetail(null); setDocEditing(false) }} wide>
        {!docDetail ? <p className={mutedText}>Loading…</p> : (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-semibold">{docDetail.title || 'Untitled'}</p>
                <p className={mutedText}>v{docDetail.current_version_number || 1}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a className={`${btnSecondary} inline-flex h-10 items-center px-3`} href={familyId ? api.documentPreviewUrl(familyId, docDetail.id, docDetail.current_version_id) : '#'} target="_blank" rel="noreferrer">Preview</a>
                <a className={`${btnSecondary} inline-flex h-10 items-center px-3`} href={familyId ? api.documentDownloadUrl(familyId, docDetail.id, docDetail.current_version_id) : '#'}>Download</a>
                {!docEditing ? (
                  <button className={`${btnPrimary} h-10 px-3`} disabled={!s.canWriteClinical} onClick={() => setDocEditing(true)}>Edit</button>
                ) : (
                  <button className={`${btnSecondary} h-10 px-3`} onClick={() => { setDocForm({ title: docDetail.title || '', category: docDetail.category || '', document_date: docDetail.document_date || '', notes: docDetail.notes || '', status: docDetail.status || 'active' }); setDocEditing(false) }}>Cancel</button>
                )}
                <button className={`${btnSecondary} h-10 px-3`} onClick={() => { setDocViewId(''); setDocDetail(null); setDocEditing(false) }}>Close</button>
              </div>
            </div>

            {!docEditing ? (
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div><dt className={mutedText}>Title</dt><dd className="font-medium">{docDetail.title || '—'}</dd></div>
                <div><dt className={mutedText}>Category</dt><dd>{docDetail.category || '—'}</dd></div>
                <div><dt className={mutedText}>Date</dt><dd>{docDetail.document_date || '—'}</dd></div>
                <div><dt className={mutedText}>Status</dt><dd className="capitalize">{docDetail.status || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className={mutedText}>Notes</dt><dd>{docDetail.notes || '—'}</dd></div>
              </dl>
            ) : (
              <div className="space-y-3">
                <Field label="Title"><input className={inputCls} value={docForm.title} onChange={e => setDocForm(m => ({ ...m, title: e.target.value }))} /></Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Category"><input className={inputCls} value={docForm.category} onChange={e => setDocForm(m => ({ ...m, category: e.target.value }))} /></Field>
                  <Field label="Date"><DatePicker value={docForm.document_date} onChange={v => setDocForm(m => ({ ...m, document_date: v }))} /></Field>
                </div>
                <Field label="Status"><select className={inputCls} value={docForm.status} onChange={e => setDocForm(m => ({ ...m, status: e.target.value }))}><option value="active">active</option><option value="unassigned">unassigned</option><option value="archived">archived</option></select></Field>
                <Field label="Notes"><input className={inputCls} value={docForm.notes} onChange={e => setDocForm(m => ({ ...m, notes: e.target.value }))} /></Field>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button className={btnPrimary} disabled={!s.canWriteClinical} onClick={() => s.run('save-doc', saveDoc)}>Save</button>
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50" disabled={!s.canWriteClinical} onClick={() => s.run('delete-doc', deleteDoc)}>Delete</button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border p-3">
              <p className="mb-2 text-sm font-medium">Preview</p>
              {(() => {
                const mime = docDetail.detected_mime_type || docDetail.mime_type || ''
                const purl = familyId ? api.documentPreviewUrl(familyId, docDetail.id, docDetail.current_version_id) : ''
                const durl = familyId ? api.documentDownloadUrl(familyId, docDetail.id, docDetail.current_version_id) : '#'
                if (mime.startsWith('image/')) return <img src={purl} alt={docDetail.title || 'document'} className="max-h-[420px] w-full rounded-lg border border-border object-contain bg-muted/20" />
                if (mime === 'application/pdf') return <iframe title="document-preview" src={purl} className="h-[420px] w-full rounded-lg border border-border bg-white" />
                return <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Preview not available. <a className="underline" href={purl} target="_blank" rel="noreferrer">Open</a> or <a className="underline" href={durl}>Download</a>.</div>
              })()}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
