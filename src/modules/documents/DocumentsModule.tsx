import { useEffect, useMemo, useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ClipboardCheck, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react'
import { api, type AiCitation, type AiJob } from '@/lib/api'
import { DatePicker } from '@/components/ui/date-picker'
import { Banner, Field, Modal, PlusButton, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'
import { shortId } from '@/lib/utils'
import { AiBadge, AiPanelHeader } from '@/modules/ai/AiUi'

type QueueItem = {
  id: string
  file: File
  status: 'queued' | 'uploading' | 'done' | 'error'
  progress: number
  error?: string
  resultId?: string
  duplicateWarning?: boolean
}

type CitationDeepLink = {
  citation: AiCitation
  familyId: string
  patientId: string
}

const CITATION_DEEPLINK_KEY = 'medical-hub.ai.citation-deeplink'

function readCitationDeepLink(): CitationDeepLink | null {
  try {
    const raw = sessionStorage.getItem(CITATION_DEEPLINK_KEY)
    return raw ? JSON.parse(raw) as CitationDeepLink : null
  } catch { return null }
}

export function DocumentsModule() {
  const s = useAppState()
  const { setNotice } = s
  const [looseDocs, setLooseDocs] = useState<any[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<any | null>(null)
  const [uploading, setUploading] = useState(false)
  const [metaForm, setMetaForm] = useState({ title: '', category: '', document_date: '', notes: '', status: 'active' })
  const [uploadForm, setUploadForm] = useState({ title: '', category: '', document_date: '' })
  const [stagedFiles, setStagedFiles] = useState<File[]>([])
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [pages, setPages] = useState<{ id: string; file: File; url: string }[]>([])
  const [assembling, setAssembling] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [editing, setEditing] = useState(false)
  const [aiCitation, setAiCitation] = useState<CitationDeepLink | null>(null)
  const [aiJobs, setAiJobs] = useState<AiJob[]>([])
  const [aiJobsLoading, setAiJobsLoading] = useState(false)
  const appliedCitationRef = useRef('')

  const familyId = s.familyId
  const patientId = s.selectedPatientId

  function isLoose(d: any) {
    const links = d?.links || []
    return !links.some((l: any) => l.target_type === 'case' || l.target_type === 'encounter')
  }

  async function loadList() {
    if (!familyId) { setLooseDocs([]); return }
    setLoading(true)
    try {
      const params: any = {}
      if (patientId) params.patient_id = patientId
      const res = await api.listDocuments(familyId, params, s.userId || undefined)
      const list = res.data || []
      // fetch details to determine if linked to case/encounter (loose docs only here)
      const detailed = await Promise.all(list.slice(0, 60).map(async (d: any) => {
        try { const r = await api.getDocument(familyId, d.id, s.userId || undefined); return r.data || d } catch { return d }
      }))
      const byId = new Map(detailed.map((d: any) => [d.id, d]))
      const merged = list.map((d: any) => byId.get(d.id) || d)
      setLooseDocs(merged.filter(isLoose))
      if (selectedId && !merged.some((d: any) => d.id === selectedId)) { setSelectedId(''); setDetail(null) }
    } finally { setLoading(false) }
  }

  async function loadDetail(id = selectedId) {
    if (!familyId || !id) { setDetail(null); return }
    const res = await api.getDocument(familyId, id, s.userId || undefined)
    setDetail(res.data || null)
    const d = res.data
    if (d) setMetaForm({ title: d.title || '', category: d.category || '', document_date: d.document_date || '', notes: d.notes || '', status: d.status || 'active' })
    setEditing(false)
  }

  useEffect(() => { s.run('docs-list', loadList) }, [familyId, patientId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setEditing(false); if (selectedId) s.run('doc-detail', () => loadDetail(selectedId)) }, [selectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Citation deep links use #documents?doc=<version-id>&page=<n>. The payload comes from
  // session storage and is only honoured for the active family and patient.
  useEffect(() => {
    function applyCitationHash() {
      const hash = window.location.hash.replace(/^#/, '')
      const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : ''
      const params = new URLSearchParams(query)
      const versionId = params.get('doc')
      if (!versionId) { appliedCitationRef.current = ''; return }
      const page = Number(params.get('page') || '0')
      const key = `${versionId}:${page}`
      if (appliedCitationRef.current === key) return

      const link = readCitationDeepLink()
      if (!link?.citation || link.citation.document_version_id !== versionId || link.citation.page !== page ||
          link.familyId !== familyId || (link.patientId && link.patientId !== patientId)) {
        setAiCitation(null)
        setNotice('Citation is outside the selected workspace.')
        appliedCitationRef.current = key
        return
      }
      setAiCitation(link)
      const doc = looseDocs.find(d => ((d.versions || []) as Array<{ id: string }>).some(v => v.id === versionId))
      if (doc) {
        setSelectedId(doc.id)
        appliedCitationRef.current = key
      } else if (looseDocs.length > 0) {
        // Only mark as applied once the list has loaded; otherwise wait for it and retry.
        setNotice('Evidence opened; this version is not in the selected member’s loose documents.')
        appliedCitationRef.current = key
      }
    }
    applyCitationHash()
    window.addEventListener('hashchange', applyCitationHash)
    return () => window.removeEventListener('hashchange', applyCitationHash)
  }, [familyId, patientId, looseDocs, setNotice])

  function clearCitation() {
    try { sessionStorage.removeItem(CITATION_DEEPLINK_KEY) } catch { /* optional */ }
    setAiCitation(null)
    appliedCitationRef.current = ''
    window.history.pushState(null, '', '#documents')
    window.dispatchEvent(new Event('hashchange'))
  }

  function stageFiles(files: FileList | File[]) {
    const arr = Array.from(files || [])
    if (!arr.length) return
    setStagedFiles(prev => [...prev, ...arr])
  }

  async function uploadOne(item: QueueItem, versionTarget: string, meta?: { title?: string; category?: string; document_date?: string }) {
    if (!familyId) throw new Error('No family selected')
    setQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'uploading', progress: 10, error: undefined } : i))
    const form = new FormData()
    form.append('file', item.file)
    if (!versionTarget) {
      const m = meta || uploadForm
      const title = (m.title || '').trim() || item.file.name
      if (title) form.append('title', title)
      if (m.category) form.append('category', m.category)
      if (m.document_date) form.append('document_date', m.document_date)
      if (patientId) form.append('patient_id', patientId)
    }
    setQueue(q => q.map(i => i.id === item.id ? { ...i, progress: 55 } : i))
    let res: any
    if (versionTarget) res = await api.addDocumentVersion(familyId, versionTarget, form, s.userId || undefined)
    else res = await api.uploadDocument(familyId, form, s.userId || undefined)
    setQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'done', progress: 100, resultId: res?.data?.id || res?.data?.document_id, duplicateWarning: !!res?.meta?.duplicate_warning } : i))
    return res
  }

  async function processQueue(items: QueueItem[], versionTarget = '', meta?: { title?: string; category?: string; document_date?: string }) {
    setUploading(true)
    try {
      let anyDup = false
      for (const item of items) {
        try {
          const res = await uploadOne(item, versionTarget, meta)
          if (res?.meta?.duplicate_warning) anyDup = true
          if (!versionTarget && res?.data?.id) setSelectedId(res.data.id)
        } catch (e: any) {
          setQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'error', progress: 100, error: e?.message || 'Upload failed' } : i))
        }
      }
      await loadList()
      const target = versionTarget || selectedId
      if (target) await loadDetail(target)
      s.setNotice(anyDup ? 'Upload complete (duplicate content warning on one or more files; originals kept)' : 'Upload complete')
    } finally { setUploading(false) }
  }

  function submitUpload() {
    if (!stagedFiles.length) { s.setNotice('Select at least one file'); return }
    const meta = { ...uploadForm }
    const items: QueueItem[] = stagedFiles.map(f => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2,8)}`, file: f, status: 'queued', progress: 0 }))
    setQueue(q => [...items, ...q])
    setStagedFiles([])
    void processQueue(items, '', meta)
  }

  function retryItem(id: string) {
    const item = queue.find(i => i.id === id)
    if (!item) return
    setQueue(q => q.map(i => i.id === id ? { ...i, status: 'queued', progress: 0, error: undefined } : i))
    setTimeout(() => processQueue([{ ...item, status: 'queued', progress: 0, error: undefined }], '', { title: item.file.name, category: '', document_date: '' }), 0)
  }

  function enqueueNow(files: FileList | File[], versionTarget = '', meta?: { title?: string; category?: string; document_date?: string }) {
    const arr = Array.from(files || [])
    if (!arr.length) return
    const items: QueueItem[] = arr.map(f => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2,8)}`, file: f, status: 'queued', progress: 0 }))
    setQueue(q => [...items, ...q])
    setTimeout(() => processQueue(items, versionTarget, meta), 0)
  }

  async function saveMeta() {
    if (!familyId || !selectedId) return
    await api.updateDocument(familyId, selectedId, { ...metaForm, document_date: metaForm.document_date || null, patient_id: detail?.patient_id || patientId || null }, s.userId || undefined)
    s.setNotice('Document updated')
    setEditing(false)
    await loadList(); await loadDetail(selectedId)
  }

  async function deleteDoc() {
    if (!familyId || !selectedId) return
    if (!window.confirm('Delete this document?')) return
    await api.deleteDocument(familyId, selectedId, s.userId || undefined)
    s.setNotice('Document deleted')
    setSelectedId('')
    setDetail(null)
    setEditing(false)
    await loadList()
  }

  // multipage capture -> PDF
  async function assessImageQuality(file: File): Promise<{ ok: boolean; warnings: string[] }> {
    const warnings: string[] = []
    if (file.size < 8 * 1024) warnings.push(`${file.name}: very small file, may be low quality`)
    if (file.size > 15 * 1024 * 1024) warnings.push(`${file.name}: very large image, upload may be slow`)
    try {
      const bmp = await createImageBitmap(file)
      if (bmp.width < 600 || bmp.height < 600) warnings.push(`${file.name}: low resolution (${bmp.width}x${bmp.height})`)
      const w = 64, h = 64
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (ctx) {
        ctx.drawImage(bmp, 0, 0, w, h)
        const d = ctx.getImageData(0, 0, w, h).data
        let sum = 0, sum2 = 0, n = w * h
        for (let i = 0; i < d.length; i += 4) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += y; sum2 += y * y }
        const mean = sum / n; const variance = (sum2 / n) - mean * mean
        if (variance < 120) warnings.push(`${file.name}: may be blurry/low-contrast`)
        if (mean < 35) warnings.push(`${file.name}: image appears very dark`)
        if (mean > 230) warnings.push(`${file.name}: image appears overexposed`)
      }
      bmp.close()
    } catch { warnings.push(`${file.name}: could not analyze image quality`) }
    return { ok: true, warnings }
  }

  async function addPages(files: FileList | File[]) {
    const arr = Array.from(files || []).filter(f => /^image\/(jpeg|png)$/i.test(f.type))
    if (!arr.length) { s.setNotice('Select JPG/PNG images for multipage capture'); return }
    const notes: string[] = []
    for (const f of arr) { const q = await assessImageQuality(f); notes.push(...q.warnings) }
    if (notes.length) s.setNotice(`Image quality checks: ${notes.slice(0, 3).join(' | ')}${notes.length > 3 ? ` (+${notes.length - 3} more)` : ''}`)
    setPages(p => [...p, ...arr.map(f => ({ id: `${Date.now()}-${Math.random()}`, file: f, url: URL.createObjectURL(f) }))])
  }
  function movePage(idx: number, dir: -1 | 1) { setPages(p => { const n = [...p]; const j = idx + dir; if (j < 0 || j >= n.length) return p;[n[idx], n[j]] = [n[j], n[idx]]; return n }) }
  function removePage(id: string) { setPages(p => { const it = p.find(x => x.id === id); if (it) URL.revokeObjectURL(it.url); return p.filter(x => x.id !== id) }) }
  async function assembleAndUpload() {
    if (!pages.length) return
    setAssembling(true)
    try {
      const pdf = await PDFDocument.create()
      for (const pg of pages) {
        const bytes = await pg.file.arrayBuffer()
        const img = pg.file.type === 'image/png' ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)
        const page = pdf.addPage([img.width, img.height])
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
      }
      const out = await pdf.save()
      const ab = out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer
      const file = new File([ab], `${(uploadForm.title || 'scan').replace(/[^a-z0-9_-]+/gi, '-') || 'scan'}.pdf`, { type: 'application/pdf' })
      enqueueNow([file], '', { title: uploadForm.title || file.name, category: uploadForm.category, document_date: uploadForm.document_date })
      pages.forEach(p => URL.revokeObjectURL(p.url))
      setPages([])
      setShowUpload(false)
    } catch (e: any) { s.setNotice(e?.message || 'Failed to assemble PDF') } finally { setAssembling(false) }
  }

  const selected = detail || looseDocs.find(d => d.id === selectedId)
  const versionId = detail?.current_version_id
  const previewUrl = useMemo(() => familyId && selectedId ? api.documentPreviewUrl(familyId, selectedId, versionId) : '', [familyId, selectedId, versionId])
  const downloadUrl = useMemo(() => familyId && selectedId ? api.documentDownloadUrl(familyId, selectedId, versionId) : '', [familyId, selectedId, versionId])

  async function loadAiJobs() {
    if (!familyId || !versionId) { setAiJobs([]); return }
    setAiJobsLoading(true)
    try {
      setAiJobs(await api.listAiJobs(familyId, versionId, s.userId || undefined))
    } catch { setAiJobs([]) } finally { setAiJobsLoading(false) }
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!familyId || !versionId) { setAiJobs([]); return }
      setAiJobsLoading(true)
      try {
        const jobs = await api.listAiJobs(familyId, versionId, s.userId || undefined)
        if (!cancelled) setAiJobs(jobs)
      } catch { if (!cancelled) setAiJobs([]) } finally { if (!cancelled) setAiJobsLoading(false) }
    }
    void load()
    return () => { cancelled = true }
  }, [familyId, versionId, s.userId])

  async function enqueueAiJob(jobType: AiJob['job_type']) {
    if (!familyId || !versionId) return
    // Stable per day: repeated clicks return the same job instead of duplicating work.
    const idempotencyKey = `mh-${versionId}-${jobType}-${new Date().toISOString().slice(0, 10)}`
    await s.run('ai-enqueue-job', async () => {
      await api.createAiJob(
        familyId,
        { job_type: jobType, document_version_id: versionId, idempotency_key: idempotencyKey, case_id: s.selectedCaseId || undefined },
        s.userId || undefined
      )
      s.setNotice(`${jobType} job queued. AI artifacts are derived evidence, not clinical records.`)
      setAiJobs(await api.listAiJobs(familyId, versionId, s.userId || undefined))
    })
  }

  async function changeAiJob(jobId: string, action: 'retry' | 'cancel') {
    if (!familyId || !versionId) return
    await s.run(`ai-job-${action}`, async () => {
      if (action === 'retry') await api.retryAiJob(familyId, jobId, s.userId || undefined)
      else await api.cancelAiJob(familyId, jobId, s.userId || undefined)
      s.setNotice(action === 'retry' ? 'AI job queued for retry.' : 'Cancellation requested for the AI job.')
      setAiJobs(await api.listAiJobs(familyId, versionId, s.userId || undefined))
    })
  }

  const jobTone = (status: AiJob['status']) => status === 'succeeded' ? 'success' as const : status === 'failed' || status === 'dead_letter' ? 'danger' as const : status === 'running' ? 'primary' as const : status === 'cancelled' ? 'warning' as const : 'neutral' as const

  if (!familyId) return <section className={cardCls}><Banner error={s.error} notice={s.notice} /></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />

      {aiCitation && (
        <section className={`${cardCls} border-primary/40`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-medium">Assistant evidence</h2>
              <p className={`${mutedText} text-xs`}>
                Version {aiCitation.citation.document_version_id} · page {aiCitation.citation.page} · chars {aiCitation.citation.span_start}–{aiCitation.citation.span_end}
              </p>
            </div>
            <button className={btnSecondary} onClick={clearCitation}>Close evidence</button>
          </div>
          <blockquote className="mt-3 whitespace-pre-wrap rounded-lg border-l-2 border-primary/50 bg-muted/30 p-3 text-sm">{aiCitation.citation.quote}</blockquote>
          <p className={`${mutedText} mt-2 text-xs`}>Source bytes are shown only from this family&apos;s document store; AI-derived text is evidence for review, not an authoritative record.</p>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[440px_minmax(0,1fr)]">
        <section className={cardCls}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Documents</h2>
            <div className="flex gap-2">
              <button className={`${btnSecondary} h-10 w-10 !px-0`} title="Refresh" aria-label="Refresh" onClick={() => s.run('docs-list', loadList)} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button>
              <PlusButton label="Upload document" onClick={() => { if (!s.selectedPatientId) { s.setNotice('Select a member first.'); return } setUploadForm({ title: '', category: '', document_date: '' }); setStagedFiles([]); setShowUpload(true) }} disabled={!s.selectedPatientId || !s.canWriteClinical} />
            </div>
          </div>
          {uploading && <p className={`${mutedText} mt-2`}>Processing upload queue…</p>}

          <div className="mt-4 space-y-2 max-h-[560px] overflow-auto pr-1">
            {looseDocs.length === 0 ? <p className={mutedText}>{loading ? 'Loading…' : 'No documents.'}</p> : looseDocs.map(d => (
              <button key={d.id} onClick={() => { if (selectedId === d.id) { setSelectedId(''); setDetail(null); setEditing(false) } else { setSelectedId(d.id) } }} className={`w-full rounded-xl border p-3 text-left transition-all duration-200 ${selectedId === d.id ? 'border-primary bg-primary/5 shadow-sm' : 'border-border bg-card hover:bg-accent/40'}`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="font-medium truncate">{d.title || 'Untitled'}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs">{d.status || 'active'}</span></div>
                <p className={`${mutedText} mt-1 truncate`}>{d.category || 'uncategorized'} · v{d.current_version_number || 1}</p>
              </button>
            ))}
          </div>
        </section>

        <section className={cardCls}>
          {!selected ? <p className={mutedText}>Select a document.</p> : (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">{detail?.title || selected.title || 'Document'}</h2>
                  <p className={mutedText}>v{detail?.current_version_number || selected.current_version_number || 1}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a className={`${btnSecondary} inline-flex h-10 items-center px-3`} href={previewUrl} target="_blank" rel="noreferrer">Preview</a>
                  <a className={`${btnSecondary} inline-flex h-10 items-center px-3`} href={downloadUrl}>Download</a>
                  {!editing ? (
                    <button className={`${btnPrimary} h-10 px-3`} onClick={() => setEditing(true)}>Edit</button>
                  ) : (
                    <button className={`${btnSecondary} h-10 px-3`} onClick={() => { if (detail) setMetaForm({ title: detail.title || '', category: detail.category || '', document_date: detail.document_date || '', notes: detail.notes || '', status: detail.status || 'active' }); setEditing(false) }}>Cancel</button>
                  )}
                  <button className={`${btnSecondary} h-10 px-3`} onClick={() => { setSelectedId(''); setDetail(null); setEditing(false) }}>Close</button>
                </div>
              </div>

              {!editing ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-medium">Details</h3>
                    <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                      <div><dt className={mutedText}>Title</dt><dd className="font-medium">{detail?.title || selected.title || '—'}</dd></div>
                      <div><dt className={mutedText}>Category</dt><dd>{detail?.category || '—'}</dd></div>
                      <div><dt className={mutedText}>Date</dt><dd>{detail?.document_date || '—'}</dd></div>
                      <div><dt className={mutedText}>Status</dt><dd className="capitalize">{detail?.status || selected.status || '—'}</dd></div>
                      <div className="sm:col-span-2"><dt className={mutedText}>Notes</dt><dd>{detail?.notes || '—'}</dd></div>
                    </dl>
                  </div>
                  <div className="rounded-xl border border-border p-4 space-y-3">
                    <h3 className="font-medium">Versions</h3>
                    <ul className="space-y-1 text-sm max-h-56 overflow-auto">{(detail?.versions || []).map((v: any) => <li key={v.id} className="rounded-lg bg-muted/40 p-2">v{v.version_number} · {new Date(v.uploaded_at || v.created_at).toLocaleString()}</li>)}</ul>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-border p-4 space-y-3">
                    <h3 className="font-medium">Edit document</h3>
                    <Field label="Title"><input className={inputCls} value={metaForm.title} onChange={e => setMetaForm(m => ({ ...m, title: e.target.value }))} /></Field>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Field label="Category"><input className={inputCls} value={metaForm.category} onChange={e => setMetaForm(m => ({ ...m, category: e.target.value }))} /></Field>
                      <Field label="Date"><DatePicker value={metaForm.document_date} onChange={v => setMetaForm(m => ({ ...m, document_date: v }))} /></Field>
                    </div>
                    <Field label="Status"><select className={inputCls} value={metaForm.status} onChange={e => setMetaForm(m => ({ ...m, status: e.target.value }))}><option value="active">active</option><option value="unassigned">unassigned</option><option value="archived">archived</option></select></Field>
                    <Field label="Notes"><input className={inputCls} value={metaForm.notes} onChange={e => setMetaForm(m => ({ ...m, notes: e.target.value }))} /></Field>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button className={btnPrimary} disabled={!s.canWriteClinical} onClick={() => s.run('save-doc-meta', saveMeta)}>Save</button>
                      <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50" disabled={!s.canWriteClinical} onClick={() => s.run('delete-doc', deleteDoc)}>Delete</button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4 space-y-3">
                    <h3 className="font-medium">Versions</h3>
                    <Field label="Upload new version"><input className={inputCls} type="file" accept="application/pdf,image/jpeg,image/png" disabled={!s.canWriteClinical} onChange={e => { const f = e.target.files?.[0]; if (f) enqueueNow([f], selectedId); e.currentTarget.value = '' }} /></Field>
                    <ul className="space-y-1 text-sm max-h-56 overflow-auto">{(detail?.versions || []).map((v: any) => <li key={v.id} className="rounded-lg bg-muted/40 p-2">v{v.version_number} · {new Date(v.uploaded_at || v.created_at).toLocaleString()}</li>)}</ul>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-border p-4">
                <h3 className="font-medium">Preview</h3>
                {(() => {
                  const mime = detail?.detected_mime_type || detail?.mime_type || ''
                  if (mime.startsWith('image/')) return <img src={previewUrl} alt={detail?.title || 'document'} className="mt-3 max-h-[480px] w-full rounded-lg border border-border object-contain bg-muted/20" />
                  if (mime === 'application/pdf') return <iframe title="document-preview" src={previewUrl} className="mt-3 h-[520px] w-full rounded-lg border border-border bg-white" />
                  return <div className="mt-3 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">Preview not available. <a className="underline" href={previewUrl} target="_blank" rel="noreferrer">Open</a> or <a className="underline" href={downloadUrl}>Download</a>.</div>
                })()}
              </div>
            </div>
          )}
        </section>
      </div>

      {selected && versionId && !editing && (
        <section className={cardCls}>
          <AiPanelHeader
            icon={<Sparkles className="h-4 w-4" />}
            title="AI processing"
            description={`Version ${shortId(versionId)} · local OCR, proposals and retrieval artifacts`}
            actions={
              <>
                <button className={btnSecondary} onClick={() => s.run('ai-jobs-refresh', loadAiJobs)} disabled={aiJobsLoading} title="Refresh AI jobs">
                  <RefreshCw className={`h-4 w-4 ${aiJobsLoading ? 'animate-spin' : ''}`} /> Refresh
                </button>
                <button className={btnSecondary} onClick={() => { window.location.hash = 'verification' }} disabled={!s.canReadClinical} title="Open AI review queue">
                  <ClipboardCheck className="h-4 w-4" /> Review queue
                </button>
              </>
            }
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={btnSecondary} disabled={!!s.loading || !s.canWriteClinical} onClick={() => void enqueueAiJob('ocr')}>Run OCR</button>
            <button className={btnSecondary} disabled={!!s.loading || !s.canWriteClinical} onClick={() => void enqueueAiJob('classify')}>Classify</button>
            <button className={btnSecondary} disabled={!!s.loading || !s.canWriteClinical} onClick={() => void enqueueAiJob('extract')}>Extract fields</button>
            <button className={btnSecondary} disabled={!!s.loading || !s.canWriteClinical} onClick={() => void enqueueAiJob('embed')}>Prepare search</button>
          </div>
          <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Jobs for this version</p>
            {aiJobs.length === 0 ? (
              <p className={`${mutedText} mt-2 text-sm`}>{aiJobsLoading ? 'Loading…' : 'No AI jobs have been queued for this version.'}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {aiJobs.map(job => (
                  <li key={job.job_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 p-2.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium capitalize">{job.job_type}</span>
                      <AiBadge tone={jobTone(job.status)}>{job.status}</AiBadge>
                      <span className={`${mutedText} text-xs`}>attempt {job.attempts} · {new Date(job.updated_at).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {job.failure_code && <span className="text-xs text-destructive">{job.failure_code}</span>}
                      {(job.status === 'failed' || job.status === 'dead_letter') && (
                        <button className={`${btnSecondary} h-8 px-2 text-xs`} disabled={!!s.loading} onClick={() => void changeAiJob(job.job_id, 'retry')}><RotateCcw className="h-3.5 w-3.5" /> Retry</button>
                      )}
                      {(job.status === 'queued' || job.status === 'running') && !job.cancel_requested && (
                        <button className={`${btnSecondary} h-8 px-2 text-xs`} disabled={!!s.loading} onClick={() => void changeAiJob(job.job_id, 'cancel')}><X className="h-3.5 w-3.5" /> Cancel</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className={`${mutedText} mt-3 text-xs`}>OCR and derived chunks/vectors are rebuildable evidence only. A clinical record is created solely through the human approval flow in the Clinical API.</p>
        </section>
      )}

      <Modal open={showUpload} title="Upload document" onClose={() => setShowUpload(false)} wide>
        <div className="space-y-4">
          <div
            className={`rounded-xl border-2 border-dashed p-4 ${dragOver ? 'border-primary bg-primary/5' : 'border-border'}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files?.length) stageFiles(e.dataTransfer.files) }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Title"><input className={inputCls} value={uploadForm.title} onChange={e => setUploadForm(m => ({ ...m, title: e.target.value }))} placeholder="Optional" /></Field>
              <Field label="Category"><input className={inputCls} value={uploadForm.category} onChange={e => setUploadForm(m => ({ ...m, category: e.target.value }))} placeholder="Optional" /></Field>
              <Field label="Date"><DatePicker value={uploadForm.document_date} onChange={v => setUploadForm(m => ({ ...m, document_date: v }))} /></Field>
            </div>
            <div className="mt-3">
              <Field label="Files">
                <input className={inputCls} type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={e => { if (e.target.files?.length) stageFiles(e.target.files); e.currentTarget.value = '' }} />
              </Field>
            </div>
            {stagedFiles.length > 0 && (
              <ul className="mt-3 space-y-2">
                {stagedFiles.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-border p-2 text-sm">
                    <span className="truncate">{f.name}</span>
                    <button className={`${btnSecondary} h-8 w-8 !px-0`} title="Remove" aria-label="Remove" onClick={() => setStagedFiles(s => s.filter((_, idx) => idx !== i))}><X className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex justify-end">
              <button className={btnPrimary} onClick={() => s.run('upload-docs', async () => { submitUpload() })} disabled={uploading || stagedFiles.length === 0 || !s.canWriteClinical}>
                {uploading ? 'Uploading…' : `Upload${stagedFiles.length ? ` (${stagedFiles.length})` : ''}`}
              </button>
            </div>
            {queue.length > 0 && (
              <ul className="mt-3 space-y-2 max-h-40 overflow-auto">
                {queue.map(it => (
                  <li key={it.id} className="rounded-lg border border-border p-2 text-sm">
                    <div className="flex items-center justify-between gap-2"><span className="truncate font-medium">{it.file.name}</span><span className={mutedText}>{it.status} {it.progress}%</span></div>
                    <div className="mt-1 h-1.5 w-full rounded bg-muted"><div className="h-1.5 rounded bg-primary transition-all" style={{ width: `${it.progress}%` }} /></div>
                    {it.duplicateWarning && <p className="mt-1 text-amber-700 text-xs">Duplicate content (kept)</p>}
                    {it.error && <div className="mt-1 flex items-center justify-between gap-2"><p className="text-destructive text-xs">{it.error}</p><button className={btnSecondary} onClick={() => retryItem(it.id)}>Retry</button></div>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <details className="group rounded-xl border border-border p-4">
            <summary className="cursor-pointer font-medium list-none flex items-center justify-between">Scan pages to PDF <span className="text-muted-foreground transition-transform duration-200 group-open:rotate-180">▾</span></summary>
            <div className="mt-3 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
              <input className={inputCls} type="file" multiple accept="image/jpeg,image/png" capture="environment" onChange={e => { if (e.target.files?.length) addPages(e.target.files); e.currentTarget.value = '' }} />
              {pages.length > 0 && (
                <div className="space-y-2">
                  {pages.map((p, idx) => (
                    <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border p-2 transition-all duration-200">
                      <img src={p.url} alt={`page ${idx + 1}`} className="h-12 w-12 rounded object-cover" />
                      <span className="flex-1 text-sm">Page {idx + 1}</span>
                      <button className={`${btnSecondary} h-8 px-2`} onClick={() => movePage(idx, -1)}>↑</button>
                      <button className={`${btnSecondary} h-8 px-2`} onClick={() => movePage(idx, 1)}>↓</button>
                      <button className={`${btnSecondary} h-8 px-2`} onClick={() => removePage(p.id)}>×</button>
                    </div>
                  ))}
                  <button className={btnPrimary} disabled={assembling} onClick={() => s.run('assemble-pdf', assembleAndUpload)}>{assembling ? 'Assembling…' : `Create & upload PDF (${pages.length})`}</button>
                </div>
              )}
            </div>
          </details>
        </div>
      </Modal>
    </div>
  )
}
