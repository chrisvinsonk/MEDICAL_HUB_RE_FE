import { useEffect, useMemo, useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

type QueueItem = {
  id: string
  file: File
  status: 'queued' | 'uploading' | 'done' | 'error'
  progress: number
  error?: string
  resultId?: string
  duplicateWarning?: boolean
}

export function DocumentsModule() {
  const s = useAppState()
  const [docs, setDocs] = useState<any[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<any | null>(null)
  const [filter, setFilter] = useState<'all' | 'unassigned' | 'patient'>('patient')
  const [uploading, setUploading] = useState(false)
  const [metaForm, setMetaForm] = useState({ title: '', category: '', document_date: '', notes: '', status: 'active' })
  const [linkForm, setLinkForm] = useState({ target_type: 'case', target_id: '', link_role: 'supporting' })
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [pages, setPages] = useState<{ id: string; file: File; url: string }[]>([])
  const [assembling, setAssembling] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const familyId = s.familyId
  const patientId = s.selectedPatientId

  async function loadList() {
    if (!familyId) { setDocs([]); return }
    const params: any = {}
    if (filter === 'unassigned') params.unassigned = true
    if (filter === 'patient' && patientId) params.patient_id = patientId
    const res = await api.listDocuments(familyId, params, s.userId || undefined)
    setDocs(res.data || [])
  }
  async function loadDetail(id = selectedId) {
    if (!familyId || !id) { setDetail(null); return }
    const res = await api.getDocument(familyId, id, s.userId || undefined)
    setDetail(res.data || null)
    const d = res.data
    if (d) setMetaForm({ title: d.title || '', category: d.category || '', document_date: d.document_date || '', notes: d.notes || '', status: d.status || 'active' })
  }

  useEffect(() => { s.run('docs-list', loadList) }, [familyId, patientId, filter]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (selectedId) s.run('doc-detail', () => loadDetail(selectedId)) }, [selectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  function enqueue(files: FileList | File[], asVersion = false) {
    const arr = Array.from(files || [])
    if (!arr.length) return
    const vt = asVersion ? selectedId : ''
    const items: QueueItem[] = arr.map(f => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2,8)}`, file: f, status: 'queued', progress: 0 }))
    setQueue(q => [...items, ...q])
    setTimeout(() => processQueue(items, vt), 0)
  }

  async function uploadOne(item: QueueItem, versionTarget: string) {
    if (!familyId) throw new Error('No family selected')
    setQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'uploading', progress: 10, error: undefined } : i))
    const form = new FormData()
    form.append('file', item.file)
    if (!versionTarget) {
      const title = metaForm.title || item.file.name
      if (title) form.append('title', title)
      if (metaForm.category) form.append('category', metaForm.category)
      if (metaForm.document_date) form.append('document_date', metaForm.document_date)
      if (filter === 'patient' && patientId) form.append('patient_id', patientId)
    }
    setQueue(q => q.map(i => i.id === item.id ? { ...i, progress: 55 } : i))
    let res: any
    if (versionTarget) res = await api.addDocumentVersion(familyId, versionTarget, form, s.userId || undefined)
    else res = await api.uploadDocument(familyId, form, s.userId || undefined)
    setQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'done', progress: 100, resultId: res?.data?.id || res?.data?.document_id, duplicateWarning: !!res?.meta?.duplicate_warning } : i))
    return res
  }

  async function processQueue(items: QueueItem[], versionTarget = '') {
    setUploading(true)
    try {
      let anyDup = false
      for (const item of items) {
        try {
          const res = await uploadOne(item, versionTarget)
          if (res?.meta?.duplicate_warning) anyDup = true
          if (!versionTarget && res?.data?.id) setSelectedId(res.data.id)
        } catch (e: any) {
          setQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'error', progress: 100, error: e?.message || 'Upload failed' } : i))
        }
      }
      await loadList()
      if (selectedId || versionTarget) await loadDetail(versionTarget || selectedId)
      s.setNotice(anyDup ? 'Upload complete (duplicate content warning on one or more files; originals kept)' : 'Upload queue processed')
    } finally { setUploading(false) }
  }

  function retryItem(id: string) {
    const item = queue.find(i => i.id === id)
    if (!item) return
    setQueue(q => q.map(i => i.id === id ? { ...i, status: 'queued', progress: 0, error: undefined } : i))
    setTimeout(() => processQueue([{ ...item, status: 'queued', progress: 0, error: undefined }], ''), 0)
  }

  async function saveMeta() {
    if (!familyId || !selectedId) return
    await api.updateDocument(familyId, selectedId, { ...metaForm, document_date: metaForm.document_date || null, patient_id: metaForm.status === 'unassigned' ? null : (detail?.patient_id || patientId || null) }, s.userId || undefined)
    s.setNotice('Document metadata updated'); await loadList(); await loadDetail(selectedId)
  }
  async function addLink() {
    if (!familyId || !selectedId || !linkForm.target_id) return
    await api.addDocumentLink(familyId, selectedId, linkForm, s.userId || undefined)
    s.setNotice('Document linked'); setLinkForm(f => ({ ...f, target_id: '' })); await loadDetail(selectedId)
  }

  // multipage capture -> PDF
  async function assessImageQuality(file: File): Promise<{ ok: boolean; warnings: string[] }> {
    const warnings: string[] = []
    if (file.size < 8 * 1024) warnings.push(`${file.name}: very small file, may be low quality`)
    if (file.size > 15 * 1024 * 1024) warnings.push(`${file.name}: very large image, upload may be slow`)
    try {
      const bmp = await createImageBitmap(file)
      if (bmp.width < 600 || bmp.height < 600) warnings.push(`${file.name}: low resolution (${bmp.width}x${bmp.height})`)
      // simple sharpness/contrast/brightness heuristics via downscaled sample
      const w = 64, h = 64
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (ctx) {
        ctx.drawImage(bmp, 0, 0, w, h)
        const d = ctx.getImageData(0, 0, w, h).data
        let sum = 0, sum2 = 0, n = w*h
        for (let i=0;i<d.length;i+=4){ const y = 0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]; sum+=y; sum2+=y*y }
        const mean = sum/n; const variance = (sum2/n) - mean*mean
        if (variance < 120) warnings.push(`${file.name}: may be blurry/low-contrast (check readability)`)
        if (mean < 35) warnings.push(`${file.name}: image appears very dark`)
        if (mean > 230) warnings.push(`${file.name}: image appears overexposed/washed out`)
      }
      bmp.close()
    } catch { warnings.push(`${file.name}: could not analyze image quality`) }
    return { ok: true, warnings }
  }

  async function addPages(files: FileList | File[]) {
    const arr = Array.from(files || []).filter(f => /^image\/(jpeg|png)$/i.test(f.type))
    if (!arr.length) { s.setNotice('Select JPG/PNG images for multipage capture'); return }
    const notes: string[] = []
    for (const f of arr) {
      const q = await assessImageQuality(f)
      notes.push(...q.warnings)
    }
    if (notes.length) s.setNotice(`Image quality checks: ${notes.slice(0,3).join(' | ')}${notes.length>3 ? ` (+${notes.length-3} more)` : ''}`)
    setPages(p => [...p, ...arr.map(f => ({ id: `${Date.now()}-${Math.random()}`, file: f, url: URL.createObjectURL(f) }))])
  }
  function movePage(idx: number, dir: -1 | 1) {
    setPages(p => { const n=[...p]; const j=idx+dir; if (j<0||j>=n.length) return p; [n[idx],n[j]]=[n[j],n[idx]]; return n })
  }
  function removePage(id: string) { setPages(p => { const it=p.find(x=>x.id===id); if(it) URL.revokeObjectURL(it.url); return p.filter(x=>x.id!==id) }) }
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
      const file = new File([ab], `${(metaForm.title || 'scan').replace(/[^a-z0-9_-]+/gi,'-') || 'scan'}.pdf`, { type: 'application/pdf' })
      enqueue([file], false)
      pages.forEach(p => URL.revokeObjectURL(p.url))
      setPages([])
      s.setNotice('Multipage PDF assembled and queued for upload')
    } catch (e:any) { s.setNotice(e?.message || 'Failed to assemble PDF') } finally { setAssembling(false) }
  }

  const previewUrl = useMemo(() => familyId && selectedId ? api.documentDownloadUrl(familyId, selectedId) : '', [familyId, selectedId, detail?.current_version_id])
  const selected = detail || docs.find(d => d.id === selectedId)

  if (!familyId) return <section className={cardCls}><Banner error={s.error} notice={s.notice} /><p className={mutedText}>Select a family (Dashboard) to manage documents. No-auth build mode is enabled; auth will be integrated later.</p></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[440px_minmax(0,1fr)]">
        <section className={cardCls}>
          <h2 className="text-xl font-semibold tracking-tight">Documents</h2>
          <p className={`${mutedText} mt-1`}>Upload/manage documents (PDF/JPG/PNG), versions, metadata, links. Drag/drop + multi-file queue + retry supported. No-auth build mode enabled.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={filter==='patient'?btnPrimary:btnSecondary} onClick={() => setFilter('patient')}>Selected patient</button>
            <button className={filter==='unassigned'?btnPrimary:btnSecondary} onClick={() => setFilter('unassigned')}>Unassigned inbox</button>
            <button className={filter==='all'?btnPrimary:btnSecondary} onClick={() => setFilter('all')}>All family</button>
          </div>

          <div
            className={`mt-4 rounded-xl border-2 border-dashed p-4 ${dragOver ? 'border-primary bg-primary/5' : 'border-border'}`}
            onDragOver={(e)=>{e.preventDefault(); setDragOver(true)}}
            onDragLeave={()=>setDragOver(false)}
            onDrop={(e)=>{e.preventDefault(); setDragOver(false); if(e.dataTransfer.files?.length) enqueue(e.dataTransfer.files)}}
          >
            <h3 className="font-medium">Upload queue (drag & drop or pick)</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Field label="Title (optional)"><input className={inputCls} value={metaForm.title} onChange={e=>setMetaForm(m=>({...m,title:e.target.value}))} /></Field>
              <Field label="Category"><input className={inputCls} value={metaForm.category} onChange={e=>setMetaForm(m=>({...m,category:e.target.value}))} placeholder="e.g. lab_report" /></Field>
              <Field label="Document date"><input type="date" className={inputCls} value={metaForm.document_date} onChange={e=>setMetaForm(m=>({...m,document_date:e.target.value}))} /></Field>
              <Field label="Files"><input ref={inputRef} className={inputCls} type="file" multiple accept="application/pdf,image/jpeg,image/png" capture="environment" onChange={e=>{ if(e.target.files?.length) enqueue(e.target.files); e.currentTarget.value=''; }} /></Field>
            </div>
            <p className={`${mutedText} mt-2`}>Mobile camera capture: use file picker (secure context required — HTTPS or localhost — in a supported browser for camera prompt). Multipage scan: add pages below and assemble to one PDF before upload. Queue retries available per file.</p>
            {queue.length>0 && (
              <ul className="mt-3 space-y-2 max-h-48 overflow-auto">
                {queue.map(it => (
                  <li key={it.id} className="rounded-lg border border-border p-2 text-sm">
                    <div className="flex items-center justify-between gap-2"><span className="truncate font-medium">{it.file.name}</span><span className={mutedText}>{it.status} {it.progress}%</span></div>
                    <div className="mt-1 h-2 w-full rounded bg-muted"><div className="h-2 rounded bg-primary transition-all" style={{width:`${it.progress}%`}} /></div>
                    {it.duplicateWarning && <p className="mt-1 text-amber-700">Duplicate content warning (kept).</p>}
                    {it.error && <div className="mt-1 flex items-center justify-between gap-2"><p className="text-destructive">{it.error}</p><button className={btnSecondary} onClick={()=>retryItem(it.id)}>Retry</button></div>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-border p-4 space-y-3">
            <h3 className="font-medium">Multipage capture → PDF</h3>
            <p className={mutedText}>Add/reorder/retake image pages, then assemble into a single PDF and upload. Best on mobile in a secure context (HTTPS, or localhost for dev) in supported browsers (camera permission prompt required). Heuristic image quality checks run on added pages; retake/reorder before assembling to a single PDF.</p>
            <input className={inputCls} type="file" multiple accept="image/jpeg,image/png" capture="environment" onChange={e=>{ if(e.target.files?.length) addPages(e.target.files); e.currentTarget.value=''; }} />
            {pages.length>0 && (
              <div className="space-y-2">
                {pages.map((p, idx) => (
                  <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border p-2">
                    <img src={p.url} alt={`page ${idx+1}`} className="h-14 w-14 rounded object-cover" />
                    <span className="flex-1 text-sm">Page {idx+1} · {p.file.name}</span>
                    <button className={btnSecondary} onClick={()=>movePage(idx,-1)}>↑</button>
                    <button className={btnSecondary} onClick={()=>movePage(idx,1)}>↓</button>
                    <button className={btnSecondary} onClick={()=>removePage(p.id)}>Remove</button>
                  </div>
                ))}
                <button className={btnPrimary} disabled={assembling} onClick={()=>s.run('assemble-pdf', assembleAndUpload)}>{assembling ? 'Assembling…' : `Assemble ${pages.length} page(s) to PDF & upload`}</button>
              </div>
            )}
          </div>

          <div className="mt-4 space-y-2 max-h-[360px] overflow-auto pr-1">
            {docs.length===0 ? <p className={mutedText}>No documents found.</p> : docs.map(d => (
              <button key={d.id} onClick={()=>setSelectedId(d.id)} className={`w-full rounded-xl border p-3 text-left ${selectedId===d.id?'border-primary bg-primary/5':'border-border bg-card hover:bg-accent/40'}`}>
                <div className="flex items-center justify-between gap-2"><p className="font-medium truncate">{d.title || 'Untitled'}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs">{d.status}</span></div>
                <p className={`${mutedText} mt-1 truncate`}>{d.category || 'uncategorized'} · v{d.current_version_number || 1} · {d.mime_type || ''}</p>
              </button>
            ))}
          </div>
        </section>

        <section className={cardCls}>
          {!selected ? <p className={mutedText}>Select a document to view details, preview/download, update metadata, upload a new version, or manage links.</p> : (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div><h2 className="text-xl font-semibold tracking-tight">{selected.title || 'Document'}</h2><p className={mutedText}>Status: {selected.status} · Version: {detail?.current_version_number || selected.current_version_number || 1} · Checksum: <span className="font-mono text-xs">{(detail?.checksum_sha256 || selected.checksum_sha256 || '').slice(0,16)}…</span></p></div>
                <div className="flex flex-wrap gap-2"><a className={btnSecondary} href={previewUrl} target="_blank" rel="noreferrer">Preview/Download</a></div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-border p-4 space-y-3">
                  <h3 className="font-medium">Metadata & association</h3>
                  <Field label="Title"><input className={inputCls} value={metaForm.title} onChange={e=>setMetaForm(m=>({...m,title:e.target.value}))} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Category"><input className={inputCls} value={metaForm.category} onChange={e=>setMetaForm(m=>({...m,category:e.target.value}))} /></Field>
                    <Field label="Date"><input type="date" className={inputCls} value={metaForm.document_date} onChange={e=>setMetaForm(m=>({...m,document_date:e.target.value}))} /></Field>
                  </div>
                  <Field label="Status"><select className={inputCls} value={metaForm.status} onChange={e=>setMetaForm(m=>({...m,status:e.target.value}))}><option value="active">active</option><option value="unassigned">unassigned</option><option value="archived">archived</option></select></Field>
                  <Field label="Notes"><input className={inputCls} value={metaForm.notes} onChange={e=>setMetaForm(m=>({...m,notes:e.target.value}))} /></Field>
                  <button className={btnPrimary} onClick={() => s.run('save-doc-meta', saveMeta)}>Save metadata</button>
                </div>

                <div className="rounded-xl border border-border p-4 space-y-3">
                  <h3 className="font-medium">Versions & links</h3>
                  <Field label="Upload new version (immutable)"><input className={inputCls} type="file" accept="application/pdf,image/jpeg,image/png" onChange={e=>{ const f=e.target.files?.[0]; if(f) enqueue([f], true); e.currentTarget.value=''; }} /></Field>
                  <ul className="space-y-1 text-sm max-h-36 overflow-auto">{(detail?.versions||[]).map((v:any)=><li key={v.id} className="rounded-lg bg-muted/40 p-2">v{v.version_number} · {new Date(v.uploaded_at||v.created_at).toLocaleString()} · <span className="font-mono text-xs">{String(v.checksum_sha256||'').slice(0,12)}…</span></li>)}</ul>
                  <div className="border-t border-border pt-3">
                    <p className="text-sm font-medium mb-2">Add link</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select className={inputCls} value={linkForm.target_type} onChange={e=>setLinkForm(f=>({...f,target_type:e.target.value}))}><option value="case">case</option><option value="encounter">encounter</option><option value="patient">patient</option><option value="clinical_record">clinical_record</option></select>
                      <input className={inputCls} value={linkForm.target_id} onChange={e=>setLinkForm(f=>({...f,target_id:e.target.value}))} placeholder="Target UUID" />
                      <input className={inputCls} value={linkForm.link_role} onChange={e=>setLinkForm(f=>({...f,link_role:e.target.value}))} placeholder="role" />
                    </div>
                    <button className={`${btnSecondary} mt-2`} onClick={() => s.run('link-doc', addLink)}>Link</button>
                    <ul className="mt-2 space-y-1 text-sm">{(detail?.links||[]).map((l:any)=><li key={l.id} className="rounded-lg bg-muted/40 p-2">{l.target_type}: <span className="font-mono text-xs">{l.target_id}</span> {l.link_role?`(${l.link_role})`:''}</li>)}</ul>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border p-4">
                <h3 className="font-medium">Preview</h3>
                <p className={`${mutedText} mt-1`}>Preview/download uses authorised streaming (no public static path). PDF/images render in browser where supported.</p>
                {detail?.detected_mime_type?.startsWith('image/') ? (
                  <img src={previewUrl} alt={detail.title || 'document'} className="mt-3 max-h-[420px] rounded-lg border border-border object-contain" />
                ) : (
                  <iframe title="document-preview" src={previewUrl} className="mt-3 h-[420px] w-full rounded-lg border border-border bg-white" />
                )}
              </div>
            </div>
          )}
        </section>
      </div>
      {uploading && <p className="text-sm text-muted-foreground">Processing upload queue…</p>}
    </div>
  )
}
