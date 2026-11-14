import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

export function MedicationSchedulesModule() {
  const s = useAppState()
  const [schedules, setSchedules] = useState<any[]>([])
  const [selected, setSelected] = useState<any|null>(null)
  const [adherence, setAdherence] = useState<any[]>([])
  const [orders, setOrders] = useState<any[]>([])
  const [form, setForm] = useState({ medication_name:'', medication_order_id:'', schedule_source:'user_confirmed', is_user_confirmed_active:true, dose_text:'', route:'', frequency_text:'', schedule_times:'08:00', timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC', start_date:'', end_date:'', reminders_opt_in:false, reminder_note:'', notes:'' })
  const [adhForm, setAdhForm] = useState({ status:'taken', dose_text:'', notes:'' })

  async function load() {
    if (!s.familyId || !s.selectedPatientId) { setSchedules([]); setOrders([]); return }
    const [sch, ord] = await Promise.all([
      api.listMedicationSchedules(s.familyId, s.selectedPatientId, s.userId||undefined),
      api.listClinicalRecords(s.familyId, 'medication-orders', s.selectedPatientId, {}, s.userId||undefined),
    ])
    setSchedules(sch.data||[]); setOrders(ord.data||[])
  }
  async function loadAdherence(id: string) { if(!s.familyId) return; const r = await api.listMedicationAdherence(s.familyId, id, s.userId||undefined); setAdherence(r.data||[]) }
  useEffect(()=>{ setSelected(null); setAdherence([]); s.run('med-schedules', load) }, [s.familyId, s.selectedPatientId, s.userId])

  if (!s.familyId || !s.selectedPatientId) return <section className={cardCls}><h2 className="text-xl font-semibold">Medication schedules & reminders</h2><p className={`${mutedText} mt-2`}>Medication schedules are specific to a member and can’t be viewed untethered. Select a <strong>family</strong> and <strong>member</strong> from the sidebar or the member dashboard.</p><button className={`${btnSecondary} mt-3`} onClick={() => { window.location.hash = 'dashboard' }}>Back to member dashboard</button></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex flex-wrap items-center gap-2">
          <button className={`${btnSecondary} text-xs`} onClick={() => { window.location.hash = 'dashboard' }}>← Member dashboard</button>
          <span className={mutedText}>Member: <strong className="text-foreground/80">{s.selectedPatient?.preferred_name || s.selectedPatient?.legal_name || '—'}</strong></span>
        </div>
        <h2 className="mt-2 text-xl font-semibold tracking-tight">Medication schedule and reminders</h2>
        <p className={`${mutedText} mt-1`}>User-entered schedules with start/end, adherence notes, and reminder preferences for this member. <strong>Important:</strong> this does not infer active medication from old prescriptions. Clearly distinguish prescribed orders from user-confirmed active medication. Reminders are opt-in and notification permissions must be respected by delivery clients.</p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Field label="Medication name"><input className={inputCls} value={form.medication_name} onChange={e=>setForm(f=>({...f,medication_name:e.target.value}))} /></Field>
          <Field label="Link prescribed order (optional reference)"><select className={inputCls} value={form.medication_order_id} onChange={e=>{ const id=e.target.value; const o=orders.find(x=>x.id===id); setForm(f=>({...f, medication_order_id:id, medication_name: o?.medication_name || f.medication_name, schedule_source: id ? 'prescribed_reference' : f.schedule_source })) }}><option value="">None</option>{orders.map(o=><option key={o.id} value={o.id}>{o.medication_name} ({o.status})</option>)}</select></Field>
          <Field label="Schedule source / meaning"><select className={inputCls} value={form.schedule_source} onChange={e=>setForm(f=>({...f,schedule_source:e.target.value, is_user_confirmed_active: e.target.value==='user_confirmed'}))}><option value="user_confirmed">User-confirmed active medication (explicit)</option><option value="prescribed_reference">Prescribed order reference (not inferred active)</option><option value="other">Other</option></select></Field>
          <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={form.is_user_confirmed_active} onChange={e=>setForm(f=>({...f,is_user_confirmed_active:e.target.checked}))} /> User-confirmed active now</label>
          <Field label="Dose"><input className={inputCls} value={form.dose_text} onChange={e=>setForm(f=>({...f,dose_text:e.target.value}))} placeholder="e.g. 5mg" /></Field>
          <Field label="Route"><input className={inputCls} value={form.route} onChange={e=>setForm(f=>({...f,route:e.target.value}))} /></Field>
          <Field label="Frequency"><input className={inputCls} value={form.frequency_text} onChange={e=>setForm(f=>({...f,frequency_text:e.target.value}))} placeholder="e.g. once daily" /></Field>
          <Field label="Schedule times (comma-separated, HH:MM)"><input className={inputCls} value={form.schedule_times} onChange={e=>setForm(f=>({...f,schedule_times:e.target.value}))} /></Field>
          <Field label="Timezone"><input className={inputCls} value={form.timezone} onChange={e=>setForm(f=>({...f,timezone:e.target.value}))} /></Field>
          <Field label="Start date"><input type="date" className={inputCls} value={form.start_date} onChange={e=>setForm(f=>({...f,start_date:e.target.value}))} /></Field>
          <Field label="End date"><input type="date" className={inputCls} value={form.end_date} onChange={e=>setForm(f=>({...f,end_date:e.target.value}))} /></Field>
          <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={form.reminders_opt_in} onChange={e=>setForm(f=>({...f,reminders_opt_in:e.target.checked}))} /> Reminders opt-in (respects notification permissions)</label>
          <Field label="Reminder preferences note"><input className={inputCls} value={form.reminder_note} onChange={e=>setForm(f=>({...f,reminder_note:e.target.value}))} /></Field>
          <Field label="Notes"><input className={inputCls} value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} /></Field>
        </div>
        <div className="mt-3"><button className={btnPrimary} onClick={()=>s.run('sched-create', async()=>{
          if(!form.medication_name) throw new Error('Medication name required')
          const times = form.schedule_times.split(',').map(x=>x.trim()).filter(Boolean)
          await api.createMedicationSchedule(s.familyId, { patient_id: s.selectedPatientId, medication_name: form.medication_name, medication_order_id: form.medication_order_id||null, schedule_source: form.schedule_source, is_user_confirmed_active: !!form.is_user_confirmed_active, dose_text: form.dose_text||null, route: form.route||null, frequency_text: form.frequency_text||null, schedule_times: times, timezone: form.timezone, start_date: form.start_date||null, end_date: form.end_date||null, reminders_opt_in: !!form.reminders_opt_in, reminder_preferences: form.reminder_note ? { note: form.reminder_note } : {}, notes: form.notes||null }, s.userId||undefined)
          s.setNotice('Medication schedule saved (user-entered; not inferred from prescriptions)')
          await load()
        })}>Save schedule</button></div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section className={cardCls}>
          <h3 className="font-medium">Schedules</h3>
          {schedules.length===0 ? <p className={`${mutedText} mt-2`}>No schedules recorded.</p> : <div className="mt-3 space-y-2">{schedules.map(sc=> (
            <button key={sc.id} onClick={()=>{ setSelected(sc); s.run('adh',()=>loadAdherence(sc.id)) }} className={`w-full rounded-xl border p-3 text-left ${selected?.id===sc.id?'border-primary bg-primary/5':'border-border hover:bg-accent/40'}`}>
              <div className="flex items-center justify-between"><p className="font-medium">{sc.medication_name}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs">{sc.status}</span></div>
              <p className={mutedText}>Source: {sc.schedule_source === 'prescribed_reference' ? 'Prescribed order reference (not inferred active)' : 'User-confirmed/entered'} · Active now: {sc.is_user_confirmed_active ? 'yes (user-confirmed)' : 'no/not confirmed'} · Reminders: {sc.reminders_opt_in ? 'opt-in' : 'off'}</p>
              <p className={mutedText}>{sc.dose_text || ''} {sc.frequency_text || ''} · {sc.start_date || '—'} to {sc.end_date || '—'} · {sc.timezone}</p>
            </button>
          ))}</div>}
        </section>
        <section className={cardCls}>
          <h3 className="font-medium">Adherence notes</h3>
          {!selected ? <p className={`${mutedText} mt-2`}>Select a schedule to record/view adherence notes.</p> : (
            <div className="mt-2 space-y-3">
              <p className="text-sm">Schedule: <strong>{selected.medication_name}</strong></p>
              <div className="grid grid-cols-1 gap-2">
                <Field label="Status"><select className={inputCls} value={adhForm.status} onChange={e=>setAdhForm(f=>({...f,status:e.target.value}))}><option value="taken">taken</option><option value="missed">missed</option><option value="skipped">skipped</option><option value="delayed">delayed</option><option value="unknown">unknown</option></select></Field>
                <Field label="Dose/note"><input className={inputCls} value={adhForm.dose_text} onChange={e=>setAdhForm(f=>({...f,dose_text:e.target.value}))} /></Field>
                <Field label="Notes"><input className={inputCls} value={adhForm.notes} onChange={e=>setAdhForm(f=>({...f,notes:e.target.value}))} /></Field>
                <button className={btnPrimary} onClick={()=>s.run('adh-add', async()=>{ await api.addMedicationAdherence(s.familyId, selected.id, { status: adhForm.status, dose_text: adhForm.dose_text||null, notes: adhForm.notes||null }, s.userId||undefined); setAdhForm({status:'taken',dose_text:'',notes:''}); await loadAdherence(selected.id) })}>Add adherence entry</button>
              </div>
              <div className="space-y-2 max-h-72 overflow-auto">{adherence.length===0 ? <p className={mutedText}>No adherence entries.</p> : adherence.map(a=> <div key={a.id} className="rounded-lg border border-border p-2 text-sm"><p className="font-medium capitalize">{a.status} <span className={mutedText}>· {a.entry_at ? new Date(a.entry_at).toLocaleString() : ''}</span></p><p className={mutedText}>{a.dose_text || ''} {a.notes || ''}</p></div>)}</div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
