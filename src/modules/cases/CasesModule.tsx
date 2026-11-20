import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, ArrowLeft } from 'lucide-react'
import { api } from '@/lib/api'
import { Banner, PlusButton, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

export function CasesModule() {
  const s = useAppState()
  const [cases, setCases] = useState<any[]>([])
  const [openCaseId, setOpenCaseId] = useState<string>('')
  const [openCase, setOpenCase] = useState<any | null>(null)
  const [timeline, setTimeline] = useState<any[]>([])
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')

  async function loadCases() {
    if (!s.familyId || !s.selectedPatientId) { setCases([]); return }
    const res = await api.listCases(s.familyId, { patient_id: s.selectedPatientId }, s.userId || undefined)
    setCases(res.data || [])
  }

  async function openCaseTimeline(id: string) {
    if (!s.familyId) return
    setOpenCaseId(id)
    setExpanded({})
    s.setSelectedCaseId(id)
    const [detailRes, tlRes] = await Promise.all([
      api.getCase(s.familyId, id, s.userId || undefined).catch(() => ({ data: null })),
      api.getCaseTimeline(s.familyId, id, s.userId || undefined).catch(() => ({ data: [] })),
    ])
    setOpenCase(detailRes.data || cases.find(c => c.id === id) || null)
    setTimeline(tlRes.data || [])
  }

  useEffect(() => { s.run('cases', loadCases) }, [s.familyId, s.selectedPatientId, s.userId])
  useEffect(() => { if (!openCaseId && s.selectedCaseId && cases.some(c => c.id === s.selectedCaseId)) openCaseTimeline(s.selectedCaseId) }, [cases, s.selectedCaseId])

  async function createCase() {
    if (!s.familyId || !s.selectedPatientId || !title.trim()) return
    const r = await api.createCase(s.familyId, { patient_id: s.selectedPatientId, title: title.trim(), status: 'active' }, s.userId || undefined)
    setTitle(''); setShowCreate(false)
    await loadCases(); await s.refreshCases(s.selectedPatientId)
    if (r?.data?.id) await openCaseTimeline(r.data.id)
  }

  if (!s.familyId || !s.selectedPatientId) {
    return <div className="space-y-6"><Banner error={s.error} notice={s.notice} /><section className={cardCls} /></div>
  }

  // Case timeline view (drill-in)
  if (openCaseId) {
    const c = openCase || cases.find(x => x.id === openCaseId)
    return (
      <div className="space-y-4">
        <Banner error={s.error} notice={s.notice} />
        <section className={cardCls}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <button className={`${btnSecondary} mb-3 h-9 px-3`} onClick={() => { setOpenCaseId(''); setOpenCase(null); setTimeline([]); setExpanded({}); s.setSelectedCaseId('') }}>
                <ArrowLeft className="h-4 w-4" /> Cases
              </button>
              <h2 className="text-xl font-semibold tracking-tight">{c?.title || 'Case'}</h2>
              <p className={`${mutedText} mt-1 capitalize`}>{c?.status || '—'}{c?.start_date ? ` · ${String(c.start_date).slice(0,10)}` : ''}</p>
            </div>
          </div>

          {timeline.length === 0 ? (
            <p className={`${mutedText} mt-6`}>No encounters.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {timeline.map((item: any) => {
                const e = item.encounter
                const docs = item.documents || []
                const key = `${item.kind}-${item.id}`
                const isOpen = !!expanded[key]
                const date = item.event_date || (e?.start_at ? String(e.start_at).slice(0, 10) : '—')
                const label = e ? (String(e.encounter_type) === 'diagnostic' ? 'Diagnostic / clinical record' : String(e.encounter_type || 'encounter').replace(/_/g, ' ')) : 'Document'
                return (
                  <div key={key} className="rounded-2xl border border-border bg-card overflow-hidden">
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-accent/30"
                      onClick={() => setExpanded(prev => ({ ...prev, [key]: !prev[key] }))}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{date}</span>
                          <span className="font-medium capitalize">{label}</span>
                          {e?.status && <span className={`${mutedText} text-xs capitalize`}>{e.status}</span>}
                          {docs.length > 0 && <span className={`${mutedText} text-xs`}>{docs.length}</span>}
                        </div>
                        {!isOpen && (e?.reason || e?.notes) && <p className={`${mutedText} mt-1 truncate`}>{e.reason || e.notes}</p>}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-border p-4 sm:p-5 space-y-4">
                        {(e?.facility_name || e?.provider_name || e?.reason || e?.notes) && (
                          <div className="text-sm space-y-1">
                            {(e?.facility_name || e?.provider_name) && <p><span className={mutedText}>Hospital/Doctor: </span>{[e.facility_name, e.provider_name].filter(Boolean).join(' · ')}</p>}
                            {e?.reason && <p><span className={mutedText}>Reason: </span>{e.reason}</p>}
                            {e?.notes && <p><span className={mutedText}>Notes: </span>{e.notes}</p>}
                          </div>
                        )}
                        {docs.length === 0 ? (
                          <p className={`${mutedText} text-sm`}>No attachments</p>
                        ) : (
                          <div className="space-y-4">
                            {docs.map((d: any) => {
                              const mime = d.detected_mime_type || d.mime_type || ''
                              const purl = s.familyId ? api.documentPreviewUrl(s.familyId, d.id, d.current_version_id) : '#'
                              const durl = s.familyId ? api.documentDownloadUrl(s.familyId, d.id, d.current_version_id) : '#'
                              return (
                                <div key={d.id} className="space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="font-medium truncate">{d.title || 'Untitled'}</span>
                                    <a className={`${btnSecondary} inline-flex h-9 items-center px-3 text-xs`} href={durl}>Download</a>
                                  </div>
                                  {mime.startsWith('image/') ? (
                                    <a href={purl} target="_blank" rel="noreferrer" className="block">
                                      <img src={purl} alt={d.title || 'document'} className="w-full max-h-[80vh] rounded-xl border border-border bg-muted/20 object-contain" loading="lazy" />
                                    </a>
                                  ) : mime === 'application/pdf' ? (
                                    <iframe title={d.title || d.id} src={purl} className="h-[75vh] min-h-[420px] w-full rounded-xl border border-border bg-white" />
                                  ) : (
                                    <div className="rounded-xl border border-dashed border-border p-6 text-center">
                                      <a className="text-sm underline" href={purl} target="_blank" rel="noreferrer">Open attachment</a>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    )
  }

  // Cases list view
  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-semibold tracking-tight">Cases</h2>
          <PlusButton label="Create case" onClick={() => setShowCreate(true)} disabled={!s.canWriteClinical} />
        </div>

        {showCreate && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input className={inputCls} placeholder="Case title" value={title} onChange={e => setTitle(e.target.value)} />
            <div className="flex gap-2">
              <button className={btnSecondary} onClick={() => { setShowCreate(false); setTitle('') }}>Cancel</button>
              <button className={btnPrimary} disabled={!title.trim() || !s.canWriteClinical} onClick={() => s.run('create-case', createCase)}>Create</button>
            </div>
          </div>
        )}

        {cases.length === 0 ? (
          <p className={`${mutedText} mt-4`}>No cases.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cases.map(c => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => openCaseTimeline(c.id)}
                  className="w-full rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/40 hover:bg-accent/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-snug">{c.title}</p>
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{c.status || '—'}</span>
                  </div>
                  <p className={`${mutedText} mt-2`}>{c.start_date ? String(c.start_date).slice(0,10) : '—'}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
