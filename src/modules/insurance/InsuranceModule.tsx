import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { DatePicker } from '@/components/ui/date-picker'
import { Banner, Field, Modal, PlusButton, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

function mask(val?: string | null) {
  if (!val) return '—'
  const s = String(val)
  if (s.length <= 4) return '••••'
  return `${'•'.repeat(Math.min(6, s.length-4))}${s.slice(-4)}`
}

export function InsuranceModule() {
  const s = useAppState()
  const [policies, setPolicies] = useState<any[]>([])
  const [claims, setClaims] = useState<any[]>([])
  const [cases, setCases] = useState<any[]>([])
  const [showSensitive, setShowSensitive] = useState(false)
  const emptyPolicy = { insurer_name:'', plan_name:'', policy_number:'', member_id:'', group_number:'', policy_holder_name:'', coverage_start_date:'', coverage_end_date:'', status:'active', notes:'' }
  const emptyClaim = { policy_id:'', case_id:'', claim_type:'claim', claim_number:'', status:'submitted', filed_date:'', service_date:'', amount_claimed:'', amount_approved:'', currency:'USD', insurer_reference:'', notes:'' }
  const [pForm, setPForm] = useState(emptyPolicy)
  const [cForm, setCForm] = useState(emptyClaim)
  const [showPolicy, setShowPolicy] = useState(false)
  const [showClaim, setShowClaim] = useState(false)

  async function load() {
    if (!s.familyId || !s.selectedPatientId) { setPolicies([]); setClaims([]); setCases([]); return }
    const [p,c,cs] = await Promise.all([
      api.listInsurancePolicies(s.familyId, s.selectedPatientId, s.userId||undefined),
      api.listInsuranceClaims(s.familyId, s.selectedPatientId, undefined, s.userId||undefined),
      api.listCases(s.familyId, { patient_id: s.selectedPatientId }, s.userId||undefined),
    ])
    setPolicies(p.data||[]); setClaims(c.data||[]); setCases(cs.data||[])
  }
  useEffect(()=>{ s.run('insurance', load) }, [s.familyId, s.selectedPatientId, s.userId])

  if (!s.familyId || !s.selectedPatientId) return <section className={cardCls}><h2 className="text-xl font-semibold tracking-tight">Insurance &amp; Claims</h2></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className={cardCls}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Insurance &amp; Claims</h2>
            <div className="flex flex-wrap gap-2">
              <button className={btnSecondary} onClick={()=>setShowSensitive(v=>!v)}>{showSensitive?'Mask sensitive IDs':'Reveal sensitive IDs'}</button>
              <PlusButton label="Add policy" disabled={!s.canWriteClinical} onClick={()=>{ setPForm(emptyPolicy); setShowPolicy(true) }} />
            </div>
          </div>
          <h3 className="mt-4 font-medium">Policies / coverage</h3>
          <div className="mt-3 space-y-2">{policies.length===0 ? <p className={mutedText}>No policies.</p> : policies.map(p=> (
            <div key={p.id} className="rounded-xl border border-border p-3 text-sm"><p className="font-medium">{p.insurer_name} {p.plan_name?`· ${p.plan_name}`:''} <span className={mutedText}>({p.status})</span></p><p className={mutedText}>Policy: {showSensitive? (p.policy_number||'—') : mask(p.policy_number)} · Member: {showSensitive?(p.member_id||'—'):mask(p.member_id)} · Group: {showSensitive?(p.group_number||'—'):mask(p.group_number)}</p><p className={mutedText}>Coverage: {p.coverage_start_date||'—'} to {p.coverage_end_date||'—'}</p></div>
          ))}</div>
        </section>

        <section className={cardCls}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-medium">Claims / preauth / bills / correspondence</h3>
              <p className={`${mutedText} mt-1`}>Track claims and related records for the selected member.</p>
            </div>
            <PlusButton label="Add claim/record" disabled={!s.canWriteClinical} onClick={()=>{ setCForm({ ...emptyClaim, case_id: s.selectedCaseId || '' }); setShowClaim(true) }} />
          </div>
          <div className="mt-3 space-y-2">{claims.length===0 ? <p className={mutedText}>No claims.</p> : claims.map(c=> (
            <div key={c.id} className="rounded-xl border border-border p-3 text-sm"><p className="font-medium capitalize">{c.claim_type}: {c.claim_number || '—'} <span className={mutedText}>({c.status})</span></p><p className={mutedText}>Filed: {c.filed_date||'—'} · Case: {c.case_id||'—'} · Docs: {(c.linked_documents||[]).length}</p>{(c.linked_documents||[]).length>0 && <div className="mt-1 flex flex-wrap gap-2">{(c.linked_documents||[]).map((d:any)=><a key={d.id} className="underline" href={api.documentDownloadUrl(s.familyId, d.document_id)} target="_blank" rel="noreferrer">Document {String(d.document_id).slice(0,8)}</a>)}</div>}</div>
          ))}</div>
        </section>
      </div>

      <Modal open={showPolicy} title="Add policy / coverage" onClose={()=>setShowPolicy(false)} wide>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <Field label="Insurer"><input className={inputCls} value={pForm.insurer_name} onChange={e=>setPForm(f=>({...f,insurer_name:e.target.value}))} /></Field>
          <Field label="Plan"><input className={inputCls} value={pForm.plan_name} onChange={e=>setPForm(f=>({...f,plan_name:e.target.value}))} /></Field>
          <Field label="Policy number (sensitive)"><input className={inputCls} value={pForm.policy_number} onChange={e=>setPForm(f=>({...f,policy_number:e.target.value}))} /></Field>
          <Field label="Member ID (sensitive)"><input className={inputCls} value={pForm.member_id} onChange={e=>setPForm(f=>({...f,member_id:e.target.value}))} /></Field>
          <Field label="Group number (sensitive)"><input className={inputCls} value={pForm.group_number} onChange={e=>setPForm(f=>({...f,group_number:e.target.value}))} /></Field>
          <Field label="Policy holder"><input className={inputCls} value={pForm.policy_holder_name} onChange={e=>setPForm(f=>({...f,policy_holder_name:e.target.value}))} /></Field>
          <Field label="Coverage start"><DatePicker value={pForm.coverage_start_date} onChange={v=>setPForm(f=>({...f,coverage_start_date:v}))} /></Field>
          <Field label="Coverage end"><DatePicker value={pForm.coverage_end_date} onChange={v=>setPForm(f=>({...f,coverage_end_date:v}))} /></Field>
          <Field label="Status"><select className={inputCls} value={pForm.status} onChange={e=>setPForm(f=>({...f,status:e.target.value}))}><option value="active">active</option><option value="inactive">inactive</option><option value="expired">expired</option><option value="cancelled">cancelled</option><option value="unknown">unknown</option></select></Field>
          <Field label="Notes"><input className={inputCls} value={pForm.notes} onChange={e=>setPForm(f=>({...f,notes:e.target.value}))} /></Field>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button className={btnSecondary} onClick={()=>setShowPolicy(false)}>Cancel</button>
          <button className={btnPrimary} disabled={!s.canWriteClinical} onClick={()=>s.run('policy-create', async()=>{ if(!pForm.insurer_name) throw new Error('Insurer required'); await api.createInsurancePolicy(s.familyId, { patient_id: s.selectedPatientId, ...pForm, coverage_start_date:pForm.coverage_start_date||null, coverage_end_date:pForm.coverage_end_date||null }, s.userId||undefined); s.setNotice('Policy saved'); setShowPolicy(false); await load() })}>Save policy</button>
        </div>
      </Modal>

      <Modal open={showClaim} title="Add claim / preauth / bill / correspondence" onClose={()=>setShowClaim(false)} wide>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <Field label="Policy"><select className={inputCls} value={cForm.policy_id} onChange={e=>setCForm(f=>({...f,policy_id:e.target.value}))}><option value="">None</option>{policies.map(p=><option key={p.id} value={p.id}>{p.insurer_name}</option>)}</select></Field>
          <Field label="Case"><select className={inputCls} value={cForm.case_id} onChange={e=>setCForm(f=>({...f,case_id:e.target.value}))}><option value="">None</option>{cases.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          <Field label="Type"><select className={inputCls} value={cForm.claim_type} onChange={e=>setCForm(f=>({...f,claim_type:e.target.value}))}><option value="claim">claim</option><option value="preauthorisation">preauthorisation</option><option value="bill">bill</option><option value="correspondence">correspondence</option><option value="other">other</option></select></Field>
          <Field label="Status"><select className={inputCls} value={cForm.status} onChange={e=>setCForm(f=>({...f,status:e.target.value}))}><option value="submitted">submitted</option><option value="in_review">in_review</option><option value="approved">approved</option><option value="denied">denied</option><option value="paid">paid</option><option value="draft">draft</option></select></Field>
          <Field label="Claim/reference number"><input className={inputCls} value={cForm.claim_number} onChange={e=>setCForm(f=>({...f,claim_number:e.target.value}))} /></Field>
          <Field label="Filed date"><DatePicker value={cForm.filed_date} onChange={v=>setCForm(f=>({...f,filed_date:v}))} /></Field>
          <Field label="Amount claimed"><input type="number" className={inputCls} value={cForm.amount_claimed} onChange={e=>setCForm(f=>({...f,amount_claimed:e.target.value}))} /></Field>
          <Field label="Notes"><input className={inputCls} value={cForm.notes} onChange={e=>setCForm(f=>({...f,notes:e.target.value}))} /></Field>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button className={btnSecondary} onClick={()=>setShowClaim(false)}>Cancel</button>
          <button className={btnPrimary} disabled={!s.canWriteClinical} onClick={()=>s.run('claim-create', async()=>{ await api.createInsuranceClaim(s.familyId, { patient_id: s.selectedPatientId, policy_id: cForm.policy_id||null, case_id: cForm.case_id||null, claim_type: cForm.claim_type, claim_number: cForm.claim_number||null, status: cForm.status, filed_date: cForm.filed_date||null, service_date: cForm.service_date||null, amount_claimed: cForm.amount_claimed||null, amount_approved: cForm.amount_approved||null, currency: cForm.currency||'USD', insurer_reference: cForm.insurer_reference||null, notes: cForm.notes||null }, s.userId||undefined); s.setNotice('Record saved'); setShowClaim(false); await load() })}>Save claim/record</button>
        </div>
      </Modal>
    </div>
  )
}
