import { useState } from 'react'
import { AlertTriangle, Bot, ExternalLink, FileText, Info, RotateCcw, Search, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { api, type AiAssistantMessage, type AiCitation, type AiEvidenceResult } from '@/lib/api'
import { Banner, btnPrimary, btnSecondary, cardCls, mutedText, useAppState } from '@/modules/AppState'
import { shortId } from '@/lib/utils'
import { AiBadge, AiEmptyState, AiPanelHeader } from '@/modules/ai/AiUi'

// The browser never sends scope to the AI service directly; the API client derives it from
// the selected workspace. This session-only key exists solely to carry a clicked citation
// into the documents view, and is checked against the active family/patient before use.
const CITATION_DEEPLINK_KEY = 'medical-hub.ai.citation-deeplink'

type Turn = { id: string; question: string; reply: AiAssistantMessage }

const SUGGESTIONS = [
  'Summarise the recent lab results',
  'What medications are recorded?',
  'List the documented diagnoses',
]

export function AssistantModule() {
  const s = useAppState()
  const [tab, setTab] = useState<'ask' | 'evidence'>('ask')
  const [text, setText] = useState('')
  const [threadId, setThreadId] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [evidenceQuery, setEvidenceQuery] = useState('')
  const [evidence, setEvidence] = useState<AiEvidenceResult[]>([])
  const [retrievalVersion, setRetrievalVersion] = useState('')

  // Threads are patient-scoped server-side. AppShell remounts this module with a
  // family/patient key on workspace change, so no prior thread state can carry over.

  async function ask(question: string) {
    const trimmed = question.trim()
    if (!trimmed || !s.selectedPatientId) return
    await s.run('assistant-message', async () => {
      const reply = await api.sendAiMessage(
        s.familyId,
        s.selectedPatientId,
        { text: trimmed, thread_id: threadId || undefined, case_id: s.selectedCaseId || undefined },
        s.userId || undefined
      )
      setThreadId(reply.thread_id)
      setTurns(prev => [...prev, { id: `${reply.thread_id}-${prev.length}`, question: trimmed, reply }])
      setText('')
    })
  }

  async function searchEvidence() {
    if (!evidenceQuery.trim() || !s.selectedPatientId) return
    await s.run('ai-evidence-search', async () => {
      const res = await api.searchAiEvidence(
        s.familyId,
        {
          query: evidenceQuery.trim(),
          patient_id: s.selectedPatientId,
          case_id: s.selectedCaseId || undefined,
          top_k: 8,
        },
        s.userId || undefined
      )
      setEvidence(res.results || [])
      setRetrievalVersion(res.retrieval_version || '')
    })
  }

  function openCitation(citation: AiCitation) {
    try {
      sessionStorage.setItem(CITATION_DEEPLINK_KEY, JSON.stringify({
        citation,
        familyId: s.familyId,
        patientId: s.selectedPatientId,
      }))
    } catch { /* session storage is optional; the answer still shows the full citation */ }
    window.history.pushState(null, '', `#documents?doc=${encodeURIComponent(citation.document_version_id)}&page=${citation.page}`)
    window.dispatchEvent(new Event('hashchange'))
  }

  function openEvidence(result: AiEvidenceResult) {
    openCitation({
      document_version_id: result.document_version_id,
      page: result.page,
      span_start: result.span_start,
      span_end: result.span_end,
      quote: result.quote,
    })
  }

  function newThread() {
    setThreadId('')
    setTurns([])
    setText('')
    s.setNotice('Started a new assistant thread. Previous answers were cleared from this view.')
  }

  const memberName = s.selectedPatient ? (s.selectedPatient.preferred_name || s.selectedPatient.legal_name) : 'member'
  const caseName = s.selectedCase?.title
  const tabCls = (active: boolean) => `inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Sparkles className="h-5 w-5" /></div>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">Record assistant</h2>
            <p className={mutedText}>Ask about this member&apos;s records. Answers cite source documents or abstain when evidence is absent.</p>
          </div>
        </div>
        <button className={btnSecondary} onClick={newThread} disabled={!!s.loading || turns.length === 0} title="Start a new thread">
          <RotateCcw className="h-4 w-4" /> New thread
        </button>
      </header>
      <Banner error={s.error} notice={s.notice} />

      {!s.selectedPatientId ? (
        <div className={cardCls}>
          <AiEmptyState icon={<ShieldCheck className="h-5 w-5" />} title="Select a member first" description="The assistant is scoped to one member at a time. Choose a family and member in the sidebar before asking a question." />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <AiBadge tone="primary"><ShieldCheck className="h-3 w-3" /> {s.selectedFamily?.name || 'Family'} · {memberName}</AiBadge>
            {caseName && <AiBadge tone="neutral"><FileText className="h-3 w-3" /> {caseName}</AiBadge>}
            <AiBadge tone="neutral"><Sparkles className="h-3 w-3" /> Local model only</AiBadge>
          </div>

          <div className="inline-flex rounded-xl bg-muted/50 p-1" role="tablist" aria-label="Assistant views">
            <button type="button" role="tab" aria-selected={tab === 'ask'} className={tabCls(tab === 'ask')} onClick={() => setTab('ask')}><Bot className="h-4 w-4" /> Ask</button>
            <button type="button" role="tab" aria-selected={tab === 'evidence'} className={tabCls(tab === 'evidence')} onClick={() => setTab('evidence')}><Search className="h-4 w-4" /> Find evidence</button>
          </div>

          {tab === 'ask' ? (
            <div className="space-y-4">
              {turns.length === 0 && s.loading !== 'assistant-message' && (
                <div className={cardCls}>
                  <AiEmptyState
                    icon={<Bot className="h-5 w-5" />}
                    title="Ask about this member’s records"
                    description="Every factual answer is grounded in document evidence or explicitly reports that no evidence was found. Select a suggested question or write your own."
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        {SUGGESTIONS.map(q => (
                          <button key={q} type="button" className={btnSecondary} onClick={() => setText(q)}>{q}</button>
                        ))}
                      </div>
                    }
                  />
                </div>
              )}

              {turns.map(turn => (
                <div key={turn.id} className="space-y-3">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-primary-foreground shadow-sm sm:max-w-[70%]">{turn.question}</div>
                  </div>
                  <div className={cardCls}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <AiPanelHeader
                        icon={<Bot className="h-4 w-4" />}
                        title="Record assistant"
                        description={`Thread ${shortId(turn.reply.thread_id)}${turn.reply.case_id ? ` · case ${shortId(turn.reply.case_id)}` : ''}`}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {turn.reply.abstained && <AiBadge tone="warning"><AlertTriangle className="h-3 w-3" /> No evidence found</AiBadge>}
                        {turn.reply.conflicts.length > 0 && <AiBadge tone="warning">Conflicting evidence</AiBadge>}
                        {turn.reply.escalation && <AiBadge tone="danger">Clinician escalation advised</AiBadge>}
                      </div>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{turn.reply.answer}</p>
                    {turn.reply.conflicts.map((conflict, i) => (
                      <p key={`${turn.id}-conflict-${i}`} className="mt-3 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">{conflict}</p>
                    ))}
                    <details className="mt-4 rounded-xl border border-border/70 bg-muted/20 p-3" open={turn.reply.citations.length > 0 && !turn.reply.abstained}>
                      <summary className="cursor-pointer text-sm font-medium text-foreground">Evidence ({turn.reply.citations.length})</summary>
                      {turn.reply.citations.length === 0 ? (
                        <p className={`${mutedText} mt-2 text-xs`}>No document evidence was available for this answer.</p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {turn.reply.citations.map((citation, i) => (
                            <li key={`${citation.document_version_id}-${citation.page}-${citation.span_start}-${i}`} className="rounded-xl border border-border/60 bg-background/60 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium">Document {shortId(citation.document_version_id)} · page {citation.page} · chars {citation.span_start}–{citation.span_end}</span>
                                <button type="button" className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline" onClick={() => openCitation(citation)}>
                                  <ExternalLink className="h-3.5 w-3.5" /> Open source
                                </button>
                              </div>
                              <blockquote className="mt-2 whitespace-pre-wrap border-l-2 border-primary/40 pl-2 text-muted-foreground">{citation.quote}</blockquote>
                            </li>
                          ))}
                        </ul>
                      )}
                    </details>
                    <div className="mt-4 flex items-start gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{turn.reply.disclaimer}{turn.reply.escalation ? ' Escalate to a clinician.' : ''}</span>
                    </div>
                  </div>
                </div>
              ))}

              {s.loading === 'assistant-message' && (
                <div className={cardCls}>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="flex gap-1">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60 [animation-delay:120ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60 [animation-delay:240ms]" />
                    </span>
                    Reading scoped evidence and drafting a grounded answer…
                  </div>
                </div>
              )}

              <div className={cardCls}>
                <form onSubmit={(e) => { e.preventDefault(); void ask(text) }}>
                  <label className="block space-y-2 text-sm">
                    <span className="font-medium text-foreground/90">Question</span>
                    <textarea
                      className="w-full resize-y rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-xs outline-none transition-all duration-200 placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                      rows={3}
                      value={text}
                      onChange={e => setText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(text) } }}
                      placeholder="e.g. Which lab results were recorded in November?"
                      disabled={!!s.loading}
                    />
                  </label>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p className={`${mutedText} text-xs`}>Enter to ask · Shift+Enter for a new line</p>
                    <button className={btnPrimary} type="submit" disabled={!text.trim() || !!s.loading}><Send className="h-4 w-4" /> Ask</button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={cardCls}>
                <AiPanelHeader icon={<Search className="h-4 w-4" />} title="Evidence search" description="Ranked chunks from this member’s documents, filtered before retrieval." />
                <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void searchEvidence() }}>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none transition-all duration-200 placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:opacity-50"
                    value={evidenceQuery}
                    onChange={e => setEvidenceQuery(e.target.value)}
                    placeholder="Search document text, e.g. creatinine"
                    disabled={!!s.loading}
                  />
                  <button className={btnPrimary} type="submit" disabled={!evidenceQuery.trim() || !!s.loading}>Search</button>
                </form>
                {retrievalVersion && <p className={`${mutedText} mt-2 text-xs`}>Retrieval pipeline: {retrievalVersion}</p>}
              </div>

              {evidence.length === 0 ? (
                <div className={cardCls}>
                  <AiEmptyState icon={<FileText className="h-5 w-5" />} title="No evidence loaded" description="Run a search to inspect the underlying document chunks behind assistant answers." />
                </div>
              ) : (
                <ul className="space-y-3">
                  {evidence.map((result, i) => (
                    <li key={`${result.chunk_id}-${i}`} className={cardCls}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <AiBadge tone="primary">Document {shortId(result.document_version_id)}</AiBadge>
                          <AiBadge tone="neutral">Page {result.page}</AiBadge>
                          {typeof result.score === 'number' && <AiBadge tone="neutral">Score {result.score.toFixed(2)}</AiBadge>}
                          {result.reranked && <AiBadge tone="success">Reranked</AiBadge>}
                        </div>
                        <button type="button" className="inline-flex items-center gap-1 text-sm text-primary underline-offset-2 hover:underline" onClick={() => openEvidence(result)}>
                          <ExternalLink className="h-4 w-4" /> Open source
                        </button>
                      </div>
                      <blockquote className="mt-3 whitespace-pre-wrap border-l-2 border-primary/40 pl-3 text-sm text-muted-foreground">{result.quote}</blockquote>
                      <p className={`${mutedText} mt-2 text-xs`}>Chars {result.span_start}–{result.span_end} · chunk {shortId(result.chunk_id)}{result.case_id ? ` · case ${shortId(result.case_id)}` : ''}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className={`${mutedText} text-xs`}>Derived chunks and vectors are rebuildable evidence, not an authorisation boundary or an authoritative clinical record.</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
