import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { DatePicker } from '@/components/ui/date-picker'
import { Banner, Field, Modal, PlusButton, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

type RecType = 'diagnoses' | 'medication-orders' | 'medication-statements' | 'investigations' | 'observations' | 'procedures' | 'immunisations'

const TYPE_LABELS: Record<RecType, string> = {
  diagnoses: 'Diagnosis/Condition',
  'medication-orders': 'Medication Order',
  'medication-statements': 'Medication Statement',
  investigations: 'Investigation',
  observations: 'Observation/Lab Result',
  procedures: 'Procedure',
  immunisations: 'Immunisation',
}

const emptyByType: Record<RecType, any> = {
  diagnoses: { display_text: '', clinical_status: 'active', certainty: 'suspected', onset_date: '', resolution_date: '', source_type: 'manual', verification_status: 'unverified', is_patient_reported: false, notes: '' },
  'medication-orders': { medication_name: '', brand_name: '', strength_value: '', strength_unit: '', form: '', dose_value: '', dose_unit: '', route: '', frequency: '', duration: '', start_date: '', end_date: '', status: 'active', raw_instruction_text: '', source_type: 'clinician_document', verification_status: 'unverified', notes: '' },
  'medication-statements': { medication_name: '', status: 'active', dose_text: '', dose_value: '', dose_unit: '', route: '', frequency: '', period_start: '', period_end: '', reported_by: 'patient', source_type: 'patient_reported', verification_status: 'unverified', notes: '' },
  investigations: { test_name: '', investigation_type: 'lab', panel_name: '', ordered_date: '', performed_date: '', observed_date: '', specimen: '', status: 'recorded', source_type: 'clinician_document', verification_status: 'unverified', original_text_result: '', notes: '' },
  observations: { test_name: '', analyte_code: '', value_type: 'numeric', value_numeric: '', value_text: '', unit: '', reference_range_text: '', specimen: '', observed_date: '', abnormal_flag: '', source_type: 'clinician_document', verification_status: 'unverified', original_text_result: '', notes: '' },
  procedures: { procedure_name: '', procedure_date: '', outcome: '', status: 'completed', source_type: 'clinician_document', verification_status: 'unverified', notes: '' },
  immunisations: { vaccine_name: '', dose_number: '', dose_date: '', lot_number: '', status: 'completed', source_type: 'clinician_document', verification_status: 'unverified', notes: '' },
}

function StatusBadge({ status }: { status?: string }) {
  if (!status) return null
  const tone = status === 'verified' ? 'bg-emerald-100 text-emerald-800' : status === 'corrected' ? 'bg-amber-100 text-amber-800' : status === 'entered_in_error' ? 'bg-rose-100 text-rose-800' : 'bg-muted text-muted-foreground'
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{status}</span>
}

export function ClinicalRecordsModule() {
  const s = useAppState()
  const [encounters, setEncounters] = useState<any[]>([])
  const [cases, setCases] = useState<any[]>([])
  const [records, setRecords] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [activeType, setActiveType] = useState<RecType>('diagnoses')
  const [form, setForm] = useState<any>({ ...emptyByType.diagnoses, case_id: '', encounter_id: '' })
  const [encForm, setEncForm] = useState({ encounter_type: 'consultation', status: 'planned', encounter_date: '', start_at: '', end_at: '', timezone: '', case_id: '', reason: '', notes: '' })
  const [encFiles, setEncFiles] = useState<File[]>([])
  const [encUploading, setEncUploading] = useState(false)
  const [showEncCreate, setShowEncCreate] = useState(false)
  const [showRecCreate, setShowRecCreate] = useState(false)
  const [encDocs, setEncDocs] = useState<Record<string, any[]>>({})
  const [docViewId, setDocViewId] = useState('')
  const [docDetail, setDocDetail] = useState<any | null>(null)
  const [docEditing, setDocEditing] = useState(false)
  const [docForm, setDocForm] = useState({ title: '', category: '', document_date: '', notes: '', status: 'active' })

  const patientId = s.selectedPatientId
  const familyId = s.familyId

  async function loadContext() {
    if (!familyId || !patientId) { setEncounters([]); setCases([]); setRecords([]); setHistory([]); setEncDocs({}); return }
    const [enc, cs, rec, hist, docsRes] = await Promise.all([
      api.listEncounters(familyId, patientId, undefined, s.userId || undefined),
      api.listCases(familyId, { patient_id: patientId }, s.userId || undefined),
      api.listClinicalRecords(familyId, activeType, patientId, {}, s.userId || undefined),
      api.listClinicalHistory(familyId, patientId, {}, s.userId || undefined).catch(() => ({ data: [] })),
      api.listDocuments(familyId, { patient_id: patientId }, s.userId || undefined).catch(() => ({ data: [] })),
    ])
    const docsList = docsRes.data || []
    const detailed = await Promise.all(docsList.slice(0, 60).map(async (d: any) => {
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
    setEncounters(enc.data || []); setCases(cs.data || []); setRecords(rec.data || []); setHistory(hist.data || [])
  }

  useEffect(() => { s.run('m4-context', loadContext) }, [familyId, patientId])
  useEffect(() => { if (familyId && patientId) s.run('m4-records', async () => { const rec = await api.listClinicalRecords(familyId, activeType, patientId, {}, s.userId || undefined); setRecords(rec.data || []) }) }, [activeType])

  useEffect(() => { setForm({ ...emptyByType[activeType], case_id: s.selectedCaseId || '', encounter_id: '' }) }, [activeType, s.selectedCaseId])
  useEffect(() => { setEncForm(f => ({ ...f, case_id: s.selectedCaseId || f.case_id || '' })) }, [s.selectedCaseId])

  const caseOptions = cases
  const encounterOptions = encounters

  function setF(key: string, value: any) { setForm((f: any) => ({ ...f, [key]: value })) }
  function numOrNull(v: any) { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null }
  function cleanPayload(type: RecType, raw: any) {
    const p: any = { ...raw, patient_id: patientId }
    if (!p.case_id) delete p.case_id; else p.case_id = p.case_id
    if (!p.encounter_id) delete p.encounter_id; else p.encounter_id = p.encounter_id
    if (type === 'medication-orders') { p.strength_value = numOrNull(p.strength_value); p.dose_value = numOrNull(p.dose_value); }
    if (type === 'medication-statements') { p.dose_value = numOrNull(p.dose_value); }
    if (type === 'observations') {
      p.value_numeric = p.value_type === 'numeric' ? numOrNull(p.value_numeric) : null
      p.value_text = p.value_type === 'text' ? (p.value_text || null) : null
      p.value_boolean = p.value_type === 'boolean' ? (p.value_text === 'true' || p.value_text === true) : null
      if (!p.analyte_code) delete p.analyte_code
    }
    for (const k of Object.keys(p)) { if (p[k] === '') p[k] = null }
    return p
  }

  async function createRecord() {
    if (!familyId || !patientId) return
    await api.createClinicalRecord(familyId, activeType, cleanPayload(activeType, form), s.userId || undefined)
    s.setNotice(`${TYPE_LABELS[activeType]} saved`)
    setForm({ ...emptyByType[activeType], case_id: s.selectedCaseId || '', encounter_id: '' })
    setShowRecCreate(false)
    await loadContext()
  }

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
    setEncUploading(true)
    try {
      const body: any = { ...encForm, patient_id: patientId }
      for (const k of Object.keys(body)) if (body[k] === '') body[k] = null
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
      const parts = ['Encounter saved']
      if (uploaded) parts.push(`${uploaded} document${uploaded > 1 ? 's' : ''} uploaded & linked`)
      if (failed) parts.push(`${failed} document${failed > 1 ? 's' : ''} failed to upload`)
      s.setNotice(parts.join(' · '))
      setEncForm({ encounter_type: 'consultation', status: 'planned', encounter_date: '', start_at: '', end_at: '', timezone: '', case_id: s.selectedCaseId || '', reason: '', notes: '' })
      setEncFiles([])
      setShowEncCreate(false)
      await loadContext()
    } finally {
      setEncUploading(false)
    }
  }

  async function setVerification(type: RecType, id: string, verification_status: string) {
    if (!familyId) return
    const correction_reason = verification_status === 'corrected' ? window.prompt('Correction reason (kept in history):') || 'corrected' : undefined
    await api.verifyClinicalRecord(familyId, type, id, { verification_status, ...(correction_reason ? { correction_reason } : {}) }, s.userId || undefined)
    s.setNotice('Verification/provenance updated')
    await loadContext()
  }

  const recentHistory = useMemo(() => history.slice(0, 12), [history])

  if (!familyId) return <section className={cardCls}><Banner error={s.error} notice={s.notice} /></section>
  if (!patientId) return <section className={cardCls}><Banner error={s.error} notice={s.notice} /></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">Encounters &amp; Lab Tests</h2>
            {s.selectedCase && <p className="mt-2 text-sm"><span className={mutedText}>Case:</span> <strong>{s.selectedCase.title}</strong></p>}
          </div>
          <PlusButton label="Create encounter" onClick={() => { setEncForm({ encounter_type: 'consultation', status: 'planned', encounter_date: '', start_at: '', end_at: '', timezone: '', case_id: s.selectedCaseId || '', reason: '', notes: '' }); setEncFiles([]); setShowEncCreate(true) }} />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {encounters.map(e => (
            <div key={e.id} className="rounded-xl border border-border p-3 text-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="font-medium capitalize">{String(e.encounter_type).replace('_',' ')}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{e.status}</span></div>
              <p className={mutedText}>{e.encounter_date || (e.start_at ? new Date(e.start_at).toLocaleString() : '—')} {e.case_id ? '· linked to case' : '· no case linked'}</p>
              {e.reason && <p className="mt-1">{e.reason}</p>}
              {(encDocs[e.id] || []).length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Documents</p>
                  <ul className="space-y-2">
                    {(encDocs[e.id] || []).map((d: any) => (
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
          ))}
          {encounters.length === 0 && <p className={mutedText}>No encounters.</p>}
        </div>
      </section>

      <Modal open={showEncCreate} title="Create encounter (with documents)" onClose={() => setShowEncCreate(false)} wide>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <Field label="Type"><select className={inputCls} value={encForm.encounter_type} onChange={e=>setEncForm(f=>({...f,encounter_type:e.target.value}))}><option>consultation</option><option>admission</option><option>investigation</option><option>procedure</option><option>emergency</option><option value="follow_up">follow_up</option><option>other</option></select></Field>
          <Field label="Status"><select className={inputCls} value={encForm.status} onChange={e=>setEncForm(f=>({...f,status:e.target.value}))}><option>planned</option><option>in_progress</option><option>completed</option><option>cancelled</option></select></Field>
          <Field label="Case"><select className={inputCls} value={encForm.case_id} onChange={e=>setEncForm(f=>({...f,case_id:e.target.value}))}><option value="">None</option>{caseOptions.map(c=> <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          <Field label="Encounter date"><DatePicker value={encForm.encounter_date} onChange={v=>setEncForm(f=>({...f,encounter_date:v}))} /></Field>
          <Field label="Start (timestamp, optional)"><input type="datetime-local" className={inputCls} value={encForm.start_at} onChange={e=>setEncForm(f=>({...f,start_at:e.target.value}))} /></Field>
          <Field label="Timezone (if timed)"><input className={inputCls} value={encForm.timezone} onChange={e=>setEncForm(f=>({...f,timezone:e.target.value}))} placeholder="e.g. Asia/Kolkata" /></Field>
          <div className="lg:col-span-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Reason"><input className={inputCls} value={encForm.reason} onChange={e=>setEncForm(f=>({...f,reason:e.target.value}))} /></Field>
            <Field label="Notes"><input className={inputCls} value={encForm.notes} onChange={e=>setEncForm(f=>({...f,notes:e.target.value}))} /></Field>
          </div>
          <div className="lg:col-span-3 rounded-xl border border-dashed border-border p-3">
            <Field label="Documents for this encounter (optional)">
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
          {encUploading && <span className={`${mutedText} sm:mr-auto`}>Creating encounter and linking {encFiles.length} document(s)…</span>}
          <button className={btnSecondary} onClick={() => setShowEncCreate(false)} disabled={encUploading}>Cancel</button>
          <button className={btnPrimary} disabled={encUploading} onClick={() => s.run('create-enc', createEncounter)}>{encUploading ? 'Saving…' : 'Save encounter (and upload documents)'}</button>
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
                  <button className={`${btnPrimary} h-10 px-3`} onClick={() => setDocEditing(true)}>Edit</button>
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
                  <button className={btnPrimary} onClick={() => s.run('save-doc', saveDoc)}>Save</button>
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-doc', deleteDoc)}>Delete</button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border p-3">
              <p className="mb-2 text-sm font-medium">Preview</p>
              {(() => {
                const mime = docDetail.detected_mime_type || docDetail.mime_type || ''
                const purl = familyId ? api.documentPreviewUrl(familyId, docDetail.id, docDetail.current_version_id) : ''
                const durl = familyId ? api.documentDownloadUrl(familyId, docDetail.id, docDetail.current_version_id) : ''
                if (mime.startsWith('image/')) return <img src={purl} alt={docDetail.title || 'document'} className="max-h-[420px] w-full rounded-lg border border-border object-contain bg-muted/20" />
                if (mime === 'application/pdf') return <iframe title="document-preview" src={purl} className="h-[420px] w-full rounded-lg border border-border bg-white" />
                return <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Preview not available. <a className="underline" href={purl} target="_blank" rel="noreferrer">Open</a> or <a className="underline" href={durl}>Download</a>.</div>
              })()}
            </div>
          </div>
        )}
      </Modal>

      <section className={cardCls}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">Lab tests &amp; structured clinical records</h2>
            <p className={`${mutedText} mt-1`}>Add lab tests/results and other structured records. Link to encounter/case when applicable.</p>
          </div>
          <PlusButton label={`Add ${TYPE_LABELS[activeType]}`} onClick={() => { setForm({ ...emptyByType[activeType], case_id: s.selectedCaseId || '', encounter_id: '' }); setShowRecCreate(true) }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(TYPE_LABELS) as RecType[]).map(t => (
            <button key={t} className={t === activeType ? btnPrimary : btnSecondary} onClick={() => setActiveType(t)}>{TYPE_LABELS[t]}</button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-4">
            <div className="rounded-xl border border-border p-4">
              <h3 className="font-medium">Records ({TYPE_LABELS[activeType]})</h3>
              <div className="mt-3 space-y-2">
                {records.length === 0 ? <p className={mutedText}>No records yet. Use + to add one.</p> : records.map(r => (
                  <div key={r.id} className="rounded-lg border border-border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">{r.display_text || r.medication_name || r.test_name || r.procedure_name || r.vaccine_name || r.id}</p>
                      <div className="flex items-center gap-2"><StatusBadge status={r.verification_status} />{r.status && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{r.status}</span>}</div>
                    </div>
                    <p className={mutedText}>
                      {r.encounter_id ? 'linked encounter · ' : ''}{r.case_id ? 'linked case · ' : ''}
                      source: {r.source_type || '—'} {r.observed_date ? `· observed ${r.observed_date}` : ''} {r.unit ? `· ${r.value_numeric ?? ''} ${r.unit}` : ''} {r.reference_range_text ? `(ref ${r.reference_range_text})` : ''}
                    </p>
                    {r.original_text_result && <p className="mt-1 text-xs text-muted-foreground">Original: {r.original_text_result}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button className={btnSecondary} onClick={() => s.run('verify', () => setVerification(activeType, r.id, 'verified'))}>Verify</button>
                      <button className={btnSecondary} onClick={() => s.run('correct', () => setVerification(activeType, r.id, 'corrected'))}>Correct</button>
                      <button className={btnSecondary} onClick={() => s.run('eie', () => setVerification(activeType, r.id, 'entered_in_error'))}>Entered in error</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-border p-4">
              <h3 className="font-medium">Provenance & correction history (FHR-044)</h3>
              <p className={`${mutedText} mt-1`}>Corrections are recorded; original values preserved in history snapshots.</p>
              <ul className="mt-3 space-y-2 text-sm max-h-[520px] overflow-auto pr-1">
                {recentHistory.length === 0 ? <li className={mutedText}>No history yet.</li> : recentHistory.map((h: any) => (
                  <li key={h.id} className="rounded-lg bg-muted/40 p-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><span className="font-medium">{h.resource_type} · {h.action}</span><span className={mutedText}>{new Date(h.created_at).toLocaleString()}</span></div>
                    {(h.from_verification_status || h.to_verification_status) && <p className={mutedText}>verification: {h.from_verification_status || '—'} → {h.to_verification_status || '—'}</p>}
                    {h.correction_reason && <p className="text-xs">Reason: {h.correction_reason}</p>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-border p-4">
              <h3 className="font-medium">Entry guidance</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Use structured fields (units, dates, status, source, verification) where available.</li>
                <li>Keep original textual results for investigations/observations when document-derived.</li>
                <li>Do not treat unverified/suspected entries as confirmed diagnoses.</li>
                <li>Medication orders and patient-reported medication statements are captured separately.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <Modal open={showRecCreate} title={`Add ${TYPE_LABELS[activeType]}`} onClose={() => setShowRecCreate(false)} wide>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Case (optional)"><select className={inputCls} value={form.case_id || ''} onChange={e=>setF('case_id', e.target.value)}><option value="">None</option>{caseOptions.map(c=> <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          <Field label="Encounter (optional)"><select className={inputCls} value={form.encounter_id || ''} onChange={e=>setF('encounter_id', e.target.value)}><option value="">None</option>{encounterOptions.map(e=> <option key={e.id} value={e.id}>{String(e.encounter_type).replace('_',' ')} · {e.encounter_date || 'dated'}</option>)}</select></Field>
          {activeType === 'diagnoses' && <>
            <Field label="Display text (required)"><input className={inputCls} value={form.display_text} onChange={e=>setF('display_text', e.target.value)} /></Field>
            <Field label="Clinical status"><select className={inputCls} value={form.clinical_status} onChange={e=>setF('clinical_status', e.target.value)}><option>active</option><option>inactive</option><option>resolved</option><option>historical</option><option>suspected</option><option>unknown</option></select></Field>
            <Field label="Certainty"><select className={inputCls} value={form.certainty} onChange={e=>setF('certainty', e.target.value)}><option value="suspected">suspected</option><option value="probable">probable</option><option value="confirmed">confirmed</option><option value="ruled_out">ruled_out</option><option value="unknown">unknown</option></select></Field>
            <Field label="Onset date"><DatePicker value={form.onset_date || ''} onChange={v=>setF('onset_date', v)} /></Field>
          </>}
          {activeType === 'medication-orders' && <>
            <Field label="Medication name (required)"><input className={inputCls} value={form.medication_name} onChange={e=>setF('medication_name', e.target.value)} /></Field>
            <Field label="Status"><select className={inputCls} value={form.status} onChange={e=>setF('status', e.target.value)}><option>active</option><option>completed</option><option>stopped</option><option>on_hold</option><option>cancelled</option><option>unknown</option></select></Field>
            <Field label="Strength value"><input type="number" step="any" className={inputCls} value={form.strength_value} onChange={e=>setF('strength_value', e.target.value)} /></Field>
            <Field label="Strength unit"><input className={inputCls} value={form.strength_unit} onChange={e=>setF('strength_unit', e.target.value)} placeholder="mg" /></Field>
            <Field label="Dose value"><input type="number" step="any" className={inputCls} value={form.dose_value} onChange={e=>setF('dose_value', e.target.value)} /></Field>
            <Field label="Dose unit"><input className={inputCls} value={form.dose_unit} onChange={e=>setF('dose_unit', e.target.value)} placeholder="tablet/ml" /></Field>
            <Field label="Route"><input className={inputCls} value={form.route} onChange={e=>setF('route', e.target.value)} placeholder="oral/IV" /></Field>
            <Field label="Frequency"><input className={inputCls} value={form.frequency} onChange={e=>setF('frequency', e.target.value)} placeholder="once daily" /></Field>
            <Field label="Duration"><input className={inputCls} value={form.duration} onChange={e=>setF('duration', e.target.value)} /></Field>
            <Field label="Start date"><DatePicker value={form.start_date || ''} onChange={v=>setF('start_date', v)} /></Field>
            <div className="sm:col-span-2"><Field label="Raw instruction text"><input className={inputCls} value={form.raw_instruction_text || ''} onChange={e=>setF('raw_instruction_text', e.target.value)} /></Field></div>
          </>}
          {activeType === 'medication-statements' && <>
            <Field label="Medication name (required)"><input className={inputCls} value={form.medication_name} onChange={e=>setF('medication_name', e.target.value)} /></Field>
            <Field label="Status"><select className={inputCls} value={form.status} onChange={e=>setF('status', e.target.value)}><option>active</option><option>completed</option><option>stopped</option><option>not_taken</option><option>unknown</option></select></Field>
            <Field label="Dose text"><input className={inputCls} value={form.dose_text || ''} onChange={e=>setF('dose_text', e.target.value)} placeholder="e.g. 1 tablet daily" /></Field>
            <Field label="Reported by"><input className={inputCls} value={form.reported_by || ''} onChange={e=>setF('reported_by', e.target.value)} /></Field>
            <Field label="Period start"><DatePicker value={form.period_start || ''} onChange={v=>setF('period_start', v)} /></Field>
            <Field label="Period end"><DatePicker value={form.period_end || ''} onChange={v=>setF('period_end', v)} /></Field>
          </>}
          {activeType === 'investigations' && <>
            <Field label="Test name (required)"><input className={inputCls} value={form.test_name} onChange={e=>setF('test_name', e.target.value)} /></Field>
            <Field label="Type"><select className={inputCls} value={form.investigation_type} onChange={e=>setF('investigation_type', e.target.value)}><option>lab</option><option>imaging</option><option>other</option></select></Field>
            <Field label="Specimen"><input className={inputCls} value={form.specimen || ''} onChange={e=>setF('specimen', e.target.value)} /></Field>
            <Field label="Observed date"><DatePicker value={form.observed_date || ''} onChange={v=>setF('observed_date', v)} /></Field>
            <div className="sm:col-span-2"><Field label="Original textual result"><input className={inputCls} value={form.original_text_result || ''} onChange={e=>setF('original_text_result', e.target.value)} /></Field></div>
          </>}
          {activeType === 'observations' && <>
            <Field label="Test/analyte name (required)"><input className={inputCls} value={form.test_name} onChange={e=>setF('test_name', e.target.value)} /></Field>
            <Field label="Value type"><select className={inputCls} value={form.value_type} onChange={e=>setF('value_type', e.target.value)}><option value="numeric">numeric</option><option value="text">text</option><option value="boolean">boolean</option></select></Field>
            {form.value_type === 'numeric' && <Field label="Value (numeric)"><input type="number" step="any" className={inputCls} value={form.value_numeric} onChange={e=>setF('value_numeric', e.target.value)} /></Field>}
            {form.value_type !== 'numeric' && <Field label={form.value_type === 'boolean' ? 'Value (true/false)' : 'Value (text)'}><input className={inputCls} value={form.value_text || ''} onChange={e=>setF('value_text', e.target.value)} /></Field>}
            <Field label="Unit"><input className={inputCls} value={form.unit || ''} onChange={e=>setF('unit', e.target.value)} placeholder="g/dL, mg/L" /></Field>
            <Field label="Reference range"><input className={inputCls} value={form.reference_range_text || ''} onChange={e=>setF('reference_range_text', e.target.value)} placeholder="12-16" /></Field>
            <Field label="Observed date"><DatePicker value={form.observed_date || ''} onChange={v=>setF('observed_date', v)} /></Field>
            <div className="sm:col-span-2"><Field label="Original textual result"><input className={inputCls} value={form.original_text_result || ''} onChange={e=>setF('original_text_result', e.target.value)} /></Field></div>
          </>}
          {activeType === 'procedures' && <>
            <Field label="Procedure name (required)"><input className={inputCls} value={form.procedure_name} onChange={e=>setF('procedure_name', e.target.value)} /></Field>
            <Field label="Procedure date"><DatePicker value={form.procedure_date || ''} onChange={v=>setF('procedure_date', v)} /></Field>
            <Field label="Outcome"><input className={inputCls} value={form.outcome || ''} onChange={e=>setF('outcome', e.target.value)} /></Field>
            <Field label="Status"><select className={inputCls} value={form.status} onChange={e=>setF('status', e.target.value)}><option>planned</option><option>in_progress</option><option>completed</option><option>cancelled</option></select></Field>
          </>}
          {activeType === 'immunisations' && <>
            <Field label="Vaccine name (required)"><input className={inputCls} value={form.vaccine_name} onChange={e=>setF('vaccine_name', e.target.value)} /></Field>
            <Field label="Dose number"><input className={inputCls} value={form.dose_number || ''} onChange={e=>setF('dose_number', e.target.value)} /></Field>
            <Field label="Dose date"><DatePicker value={form.dose_date || ''} onChange={v=>setF('dose_date', v)} /></Field>
            <Field label="Lot number"><input className={inputCls} value={form.lot_number || ''} onChange={e=>setF('lot_number', e.target.value)} /></Field>
          </>}
          <Field label="Source type"><select className={inputCls} value={form.source_type || 'manual'} onChange={e=>setF('source_type', e.target.value)}><option>manual</option><option>patient_reported</option><option>clinician_document</option><option>imported</option><option>ai_proposed_approved</option></select></Field>
          <Field label="Verification status"><select className={inputCls} value={form.verification_status || 'unverified'} onChange={e=>setF('verification_status', e.target.value)}><option>unverified</option><option>verified</option><option>corrected</option><option>entered_in_error</option></select></Field>
          <div className="sm:col-span-2"><Field label="Notes"><input className={inputCls} value={form.notes || ''} onChange={e=>setF('notes', e.target.value)} /></Field></div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button className={btnSecondary} onClick={() => setShowRecCreate(false)}>Cancel</button>
          <button className={btnPrimary} onClick={() => s.run('create-rec', createRecord)}>Save {TYPE_LABELS[activeType]}</button>
        </div>
      </Modal>
    </div>
  )
}
