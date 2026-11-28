import { useEffect, useMemo, useState } from 'react'
import { Check, ClipboardCheck, Clock, ExternalLink, FileText, Info, Pencil, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { api, type AiClassificationProposal, type AiCitation, type AiExtractionProposal, type AiExtractedField, type AiReviewQueueItem } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'
import { shortId } from '@/lib/utils'
import { AiBadge, AiEmptyState, AiPanelHeader, ConfidenceBar } from '@/modules/ai/AiUi'

const TARGETS = [
  { value: 'observation', label: 'Lab observation' },
  { value: 'investigation', label: 'Investigation' },
  { value: 'diagnosis', label: 'Diagnosis' },
  { value: 'medication_order', label: 'Medication order' },
]

// Same session-only payload contract used by the assistant citation links; DocumentsModule
// checks it against the active family/patient before showing a source page.
const CITATION_DEEPLINK_KEY = 'medical-hub.ai.citation-deeplink'

function label(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

export function AiVerificationModule() {
  const s = useAppState()
  const [queue, setQueue] = useState<AiReviewQueueItem[]>([])
  const [filter, setFilter] = useState<'all' | 'low'>('all')
  const [queueLoading, setQueueLoading] = useState(false)
  const [selected, setSelected] = useState('')
  const [proposal, setProposal] = useState<AiExtractionProposal | null>(null)
  const [classification, setClassification] = useState<AiClassificationProposal | null>(null)
  const [pages, setPages] = useState<Array<{ page_number: number; text: string }>>([])
  const [activePage, setActivePage] = useState(1)
  const [history, setHistory] = useState<Array<{ decision: string; reason?: string | null; created_at: string }>>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [reason, setReason] = useState('')
  const [patientId, setPatientId] = useState('')
  const [caseId, setCaseId] = useState('')
  const [targetType, setTargetType] = useState('observation')

  async function loadQueue() {
    if (!s.familyId || !s.canReadClinical) { setQueue([]); return }
    setQueueLoading(true)
    try {
      const items = await api.getAiReviewQueue(s.familyId, s.userId || undefined)
      setQueue(items)
    } catch { setQueue([]) } finally { setQueueLoading(false) }
  }

  useEffect(() => { void loadQueue() }, [s.familyId, s.userId, s.canReadClinical]) // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPatientId(prev => prev || s.selectedPatientId || '')
    setCaseId(prev => prev || s.selectedCaseId || '')
  }, [s.selectedPatientId, s.selectedCaseId])

  const sortedQueue = useMemo(() => [...queue].sort((a, b) => a.confidence - b.confidence), [queue])
  const visibleQueue = filter === 'low' ? sortedQueue.filter(item => item.confidence < 0.8) : sortedQueue
  const extractionCount = queue.filter(item => item.kind === 'extraction').length
  const lowConfidenceCount = queue.filter(item => item.confidence < 0.8).length
  const selectedItem = queue.find(item => item.proposal_id === selected)
  const pageText = pages.find(page => page.page_number === activePage)?.text || ''

  function openSource(page: number, quote: string, spanStart: number, spanEnd: number) {
    const citation: AiCitation = {
      document_version_id: selectedItem?.document_version_id || proposal?.document_version_id || classification?.document_version_id || '',
      page,
      span_start: spanStart,
      span_end: spanEnd,
      quote,
    }
    if (!citation.document_version_id) return
    try {
      sessionStorage.setItem(CITATION_DEEPLINK_KEY, JSON.stringify({ citation, familyId: s.familyId, patientId: s.selectedPatientId }))
    } catch { /* optional */ }
    window.history.pushState(null, '', `#documents?doc=${encodeURIComponent(citation.document_version_id)}&page=${page}`)
    window.dispatchEvent(new Event('hashchange'))
  }

  async function open(item: AiReviewQueueItem) {
    setSelected(item.proposal_id)
    setEdits({})
    setReason('')
    setProposal(null)
    setClassification(null)
    setPages([])
    setHistory([])
    if (item.kind === 'extraction') {
      await s.run('load-ai-proposal', async () => {
        const [nextProposal, nextPages, nextHistory] = await Promise.all([
          api.getAiExtractionProposal(s.familyId, item.document_version_id, s.userId || undefined),
          api.getAiOcr(s.familyId, item.document_version_id, s.userId || undefined).catch(() => ({ pages: [] as Array<{ page_number: number; text: string }> })),
          api.getAiExtractionReviews(s.familyId, item.document_version_id, item.proposal_id, s.userId || undefined).catch(() => []),
        ])
        setProposal(nextProposal)
        setPages(nextPages.pages || [])
        setActivePage(nextPages.pages?.[0]?.page_number || nextProposal.fields?.[0]?.provenance.page || 1)
        setHistory(nextHistory)
      })
    } else {
      await s.run('load-ai-classification', async () => {
        const next = await api.getAiClassificationProposal(s.familyId, item.document_version_id, s.userId || undefined).catch(() => null)
        setClassification(next)
      })
    }
  }

  async function submit(decision: 'approve' | 'edit' | 'reject') {
    if (!proposal) return
    const edited = Object.fromEntries(Object.entries(edits).filter(([, value]) => value.trim()))
    const decisionToSend = decision === 'edit' && Object.keys(edited).length ? 'edit' : decision === 'edit' ? 'approve' : decision
    await s.run(`ai-review-${decisionToSend}`, async () => {
      await api.reviewAiProposal(
        s.familyId,
        proposal.document_version_id,
        proposal.proposal_id,
        {
          decision: decisionToSend,
          edited_fields: edited,
          reason: reason || null,
          patient_id: patientId || undefined,
          case_id: caseId || undefined,
          target_type: targetType,
        },
        s.userId || undefined
      )
      s.setNotice(decisionToSend === 'reject' ? 'Proposal rejected and retained in audit history.' : 'Approved value submitted to the Clinical API.')
      setSelected('')
      setProposal(null)
      setEdits({})
      setReason('')
      await loadQueue()
    })
  }

  const tabCls = (active: boolean) => `rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ${active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ClipboardCheck className="h-5 w-5" /></div>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">AI verification</h2>
            <p className={mutedText}>Compare extracted fields with the source page before any value becomes a verified clinical record.</p>
          </div>
        </div>
        <button className={btnSecondary} onClick={() => void loadQueue()} disabled={queueLoading} title="Refresh review queue">
          <RefreshCw className={`h-4 w-4 ${queueLoading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </header>
      <Banner error={s.error} notice={s.notice} />
      {!s.canWriteClinical && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
          <Info className="h-4 w-4 shrink-0" /> You have read-only access; approval and rejection actions are disabled.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className={cardCls}>
          <AiPanelHeader
            icon={<ClipboardCheck className="h-4 w-4" />}
            title="Review queue"
            description={`${extractionCount} extraction · ${queue.length - extractionCount} classification`}
          />
          <div className="mt-4 flex items-center gap-1 rounded-xl bg-muted/50 p-1" role="tablist" aria-label="Queue filter">
            <button type="button" role="tab" aria-selected={filter === 'all'} className={tabCls(filter === 'all')} onClick={() => setFilter('all')}>All ({queue.length})</button>
            <button type="button" role="tab" aria-selected={filter === 'low'} className={tabCls(filter === 'low')} onClick={() => setFilter('low')}>Low confidence ({lowConfidenceCount})</button>
          </div>
          <div className="mt-3 max-h-[620px] space-y-2 overflow-auto pr-1">
            {visibleQueue.length === 0 ? (
              <AiEmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="Nothing to review" description={filter === 'low' ? 'No proposals fall below the 80% confidence threshold.' : 'Extraction and classification proposals will appear here after document processing.'} />
            ) : visibleQueue.map(item => (
              <button
                key={`${item.kind}-${item.proposal_id}`}
                type="button"
                onClick={() => void open(item)}
                className={`w-full rounded-xl border p-3 text-left text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${selected === item.proposal_id ? 'border-primary bg-primary/5 shadow-sm' : 'border-border bg-card hover:border-primary/40 hover:bg-accent/40'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">Document {shortId(item.document_version_id)}</p>
                    <p className={`${mutedText} truncate`}>{item.document_type ? label(item.document_type) : item.kind === 'extraction' ? 'Structured extraction' : 'Document classification'}</p>
                  </div>
                  <AiBadge tone={item.kind === 'extraction' ? 'primary' : 'neutral'}>{item.kind}</AiBadge>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <ConfidenceBar value={item.confidence} />
                  <span className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString()}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{item.reason}</p>
              </button>
            ))}
          </div>
        </section>

        <div className="space-y-5">
          {selected && (s.loading === 'load-ai-proposal' || s.loading === 'load-ai-classification') && (
            <div className={cardCls}>
              <AiEmptyState icon={<RefreshCw className="h-5 w-5 animate-spin" />} title="Loading proposal" description="Reading the scoped OCR text, proposal fields and decision history." />
            </div>
          )}
          {!selected && (
            <div className={cardCls}>
              <AiEmptyState
                icon={<FileText className="h-5 w-5" />}
                title="Select a proposal"
                description="Open a queue item to see its source text, field-level provenance and decision history side by side."
              />
            </div>
          )}

          {selectedItem?.kind === 'classification' && (
            <div className={cardCls}>
              <AiPanelHeader
                icon={<FileText className="h-4 w-4" />}
                title="Classification proposal"
                description={`Document ${shortId(selectedItem.document_version_id)} · ${new Date(selectedItem.created_at).toLocaleString()}`}
                actions={classification?.needs_review ? <AiBadge tone="warning">Needs review</AiBadge> : <AiBadge tone="neutral">Informational</AiBadge>}
              />
              {!classification ? (
                <div className="mt-4"><p className={mutedText}>Classification details are unavailable for this version.</p></div>
              ) : (
                <>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border p-3">
                      <p className={mutedText}>Document type</p>
                      <p className="mt-1 font-medium capitalize">{label(classification.document_type)}</p>
                    </div>
                    <div className="rounded-xl border border-border p-3">
                      <p className={mutedText}>Confidence</p>
                      <div className="mt-2"><ConfidenceBar value={classification.confidence} /></div>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed">{classification.rationale}</p>
                  <p className={`${mutedText} mt-3 text-xs`}>
                    Page {classification.provenance.page} · chars {classification.provenance.span_start}–{classification.provenance.span_end} · pipeline {shortId(classification.provenance.pipeline_version, 14)}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button className={btnSecondary} onClick={() => openSource(classification.provenance.page, classification.rationale, classification.provenance.span_start, classification.provenance.span_end)}>
                      <ExternalLink className="h-4 w-4" /> Open source page
                    </button>
                  </div>
                  <p className={`${mutedText} mt-4 text-xs`}>Classification is advisory. Only a reviewed extraction approved below can create a clinical record.</p>
                </>
              )}
            </div>
          )}

          {selectedItem?.kind === 'extraction' && proposal && (
            <>
              <div className={cardCls}>
                <AiPanelHeader
                  icon={<FileText className="h-4 w-4" />}
                  title="Extraction proposal"
                  description={`Document ${shortId(proposal.document_version_id)} · ${new Date(proposal.created_at).toLocaleString()}`}
                  actions={
                    <div className="flex flex-wrap items-center gap-2">
                      {proposal.needs_review && <AiBadge tone="warning">Needs review</AiBadge>}
                      <AiBadge tone="neutral">{proposal.fields.length} field(s)</AiBadge>
                    </div>
                  }
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className={cardCls}>
                  <AiPanelHeader icon={<FileText className="h-4 w-4" />} title="Source pages" description="Local OCR text for the selected document version" />
                  {pages.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {pages.map(page => (
                        <button
                          key={page.page_number}
                          type="button"
                          onClick={() => setActivePage(page.page_number)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${activePage === page.page_number ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}
                        >
                          Page {page.page_number}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-border/60 bg-muted/20 p-3">
                    {pageText ? <pre className="whitespace-pre-wrap text-xs leading-relaxed">{pageText}</pre> : <p className={mutedText}>OCR text is unavailable for this version.</p>}
                  </div>
                </div>

                <div className={cardCls}>
                  <AiPanelHeader icon={<Pencil className="h-4 w-4" />} title="Extracted fields" description="Edit a value only after checking its source page" />
                  <div className="mt-4 max-h-[460px] space-y-3 overflow-auto pr-1">
                    {proposal.fields.map((field: AiExtractedField, i) => (
                      <div key={`${field.field_name}-${field.provenance.span_start}-${i}`} className="rounded-xl border border-border/60 bg-muted/20 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium">{label(field.field_name)}</p>
                          <div className="flex items-center gap-2">
                            <AiBadge tone={field.confidence >= 0.8 ? 'primary' : 'warning'}>{Math.round(field.confidence * 100)}%</AiBadge>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                              title="Open source page"
                              onClick={() => { setActivePage(field.provenance.page); openSource(field.provenance.page, field.raw_value, field.provenance.span_start, field.provenance.span_end) }}
                            >
                              <ExternalLink className="h-3.5 w-3.5" /> Source
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <Field label="Value to write">
                            <input
                              className={inputCls}
                              value={edits[field.field_name] ?? field.normalized_value ?? field.raw_value}
                              disabled={!s.canWriteClinical}
                              onChange={e => setEdits(prev => ({ ...prev, [field.field_name]: e.target.value }))}
                            />
                          </Field>
                          <div>
                            <p className="text-xs font-medium text-foreground/90">OCR value</p>
                            <p className="mt-1.5 text-sm text-muted-foreground">{field.raw_value}</p>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {field.unit && <AiBadge tone="neutral">Unit: {field.unit}</AiBadge>}
                          {field.reference_range && <AiBadge tone="neutral">Range: {field.reference_range}</AiBadge>}
                          {field.observed_date && <AiBadge tone="neutral">Observed: {field.observed_date}</AiBadge>}
                          {edits[field.field_name] && <AiBadge tone="warning">Edited</AiBadge>}
                        </div>
                        <p className={`${mutedText} mt-2 text-xs`}>
                          Page {field.provenance.page} · chars {field.provenance.span_start}–{field.provenance.span_end} · pipeline {shortId(field.provenance.pipeline_version, 14)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className={cardCls}>
                <AiPanelHeader icon={<ShieldCheck className="h-4 w-4" />} title="Human decision" description="The Clinical API writes approved values with document-version/page/span provenance." />
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <Field label="Patient (resolve ambiguity)">
                    <select className={inputCls} value={patientId} onChange={e => { setPatientId(e.target.value); setCaseId('') }} disabled={!s.canWriteClinical}>
                      <option value="">Select patient</option>
                      {s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
                    </select>
                  </Field>
                  <Field label="Case (optional)">
                    <select className={inputCls} value={caseId} onChange={e => setCaseId(e.target.value)} disabled={!s.canWriteClinical}>
                      <option value="">No case</option>
                      {s.cases.filter(c => !patientId || c.patient_id === patientId).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                  </Field>
                  <Field label="Record type">
                    <select className={inputCls} value={targetType} onChange={e => setTargetType(e.target.value)} disabled={!s.canWriteClinical}>
                      {TARGETS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </Field>
                </div>
                <div className="mt-3">
                  <Field label="Reason (required to reject)">
                    <input className={inputCls} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. patient identity is ambiguous" disabled={!s.canWriteClinical} />
                  </Field>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button className={btnPrimary} disabled={!s.canWriteClinical || !patientId || !!s.loading} onClick={() => void submit('approve')}><Check className="h-4 w-4" /> Approve as verified</button>
                  <button className={btnSecondary} disabled={!s.canWriteClinical || !patientId || !!s.loading} onClick={() => void submit('edit')}><Pencil className="h-4 w-4" /> Approve edited values</button>
                  <button className={btnSecondary} disabled={!s.canWriteClinical || !reason.trim() || !!s.loading} onClick={() => void submit('reject')}><X className="h-4 w-4" /> Reject</button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!patientId && <AiBadge tone="warning">Select a patient before approving</AiBadge>}
                  {!reason.trim() && <AiBadge tone="neutral">A reason is required to reject</AiBadge>}
                </div>
                <p className={`${mutedText} mt-3 text-xs`}>Approvals are written by the Clinical API; rejections are retained as audit history and never create a record.</p>
              </div>

              {history.length > 0 && (
                <div className={cardCls}>
                  <AiPanelHeader icon={<Clock className="h-4 w-4" />} title="Decision history" description={`${history.length} recorded decision(s)`} />
                  <ul className="mt-4 space-y-2">
                    {[...history].reverse().map((entry, i) => (
                      <li key={`${entry.created_at}-${i}`} className="flex flex-wrap items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-sm">
                        <AiBadge tone={entry.decision === 'reject' ? 'danger' : 'primary'}>{label(entry.decision)}</AiBadge>
                        <div className="min-w-0 flex-1">
                          <p>{entry.reason || 'No reason recorded'}</p>
                          <p className={`${mutedText} text-xs`}>{new Date(entry.created_at).toLocaleString()}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
