import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

export function AppointmentsModule() {
  const s = useAppState()
  const [items, setItems] = useState<any[]>([])
  const [cases, setCases] = useState<any[]>([])
  const [form, setForm] = useState({ title: '', appointment_type: 'consultation', start_at: '', end_at: '', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', case_id: '', reason: '', notes: '', status: 'scheduled', reminders_opt_in: false, reminder_preferences: '' })

  async function load() {
    if (!s.familyId || !s.selectedPatientId) { setItems([]); setCases([]); return }
    const [a, c] = await Promise.all([
      api.listAppointments(s.familyId, s.selectedPatientId, undefined, s.userId || undefined),
      api.listCases(s.familyId, { patient_id: s.selectedPatientId }, s.userId || undefined),
    ])
    setItems(a.data || []); setCases(c.data || [])
  }
  useEffect(() => { s.run('appointments', load) }, [s.familyId, s.selectedPatientId, s.userId])

  if (!s.familyId || !s.selectedPatientId) return <section className={cardCls}><h2 className="text-xl font-semibold">Appointments</h2><p className={`${mutedText} mt-2`}>Select a family and patient to schedule and manage appointments.</p></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <h2 className="text-xl font-semibold tracking-tight">Appointment management</h2>
        <p className={`${mutedText} mt-1`}>Schedule appointments with date/time and timezone, link to provider/facility/case, track status and cancellations. Reminders are opt-in only (metadata/preferences stored; delivery handled by future notification service).</p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Field label="Title"><input className={inputCls} value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} /></Field>
          <Field label="Type"><select className={inputCls} value={form.appointment_type} onChange={e=>setForm(f=>({...f,appointment_type:e.target.value}))}><option value="consultation">Consultation</option><option value="follow_up">Follow-up</option><option value="procedure">Procedure</option><option value="investigation">Investigation</option><option value="other">Other</option></select></Field>
          <Field label="Case (optional)"><select className={inputCls} value={form.case_id} onChange={e=>setForm(f=>({...f,case_id:e.target.value}))}><option value="">None</option>{cases.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          <Field label="Start (local, ISO/date-time)"><input type="datetime-local" className={inputCls} value={form.start_at} onChange={e=>setForm(f=>({...f,start_at:e.target.value}))} /></Field>
          <Field label="End (optional)"><input type="datetime-local" className={inputCls} value={form.end_at} onChange={e=>setForm(f=>({...f,end_at:e.target.value}))} /></Field>
          <Field label="Timezone"><input className={inputCls} value={form.timezone} onChange={e=>setForm(f=>({...f,timezone:e.target.value}))} /></Field>
          <Field label="Status"><select className={inputCls} value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option value="scheduled">scheduled</option><option value="confirmed">confirmed</option><option value="completed">completed</option><option value="cancelled">cancelled</option><option value="no_show">no_show</option><option value="rescheduled">rescheduled</option></select></Field>
          <Field label="Reason"><input className={inputCls} value={form.reason} onChange={e=>setForm(f=>({...f,reason:e.target.value}))} /></Field>
          <Field label="Notes"><input className={inputCls} value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} /></Field>
          <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={form.reminders_opt_in} onChange={e=>setForm(f=>({...f,reminders_opt_in:e.target.checked}))} /> Reminders opt-in (explicit)</label>
          <Field label="Reminder preferences (notes/JSON text)"><input className={inputCls} value={form.reminder_preferences} onChange={e=>setForm(f=>({...f,reminder_preferences:e.target.value}))} placeholder="e.g. 24h before, SMS/email preference" /></Field>
        </div>
        <div className="mt-3"><button className={btnPrimary} onClick={()=>s.run('appt-create', async()=>{
          if(!form.title || !form.start_at) throw new Error('Title and start time are required')
          let prefs: any = {}
          if (form.reminder_preferences.trim()) { try { prefs = JSON.parse(form.reminder_preferences) } catch { prefs = { note: form.reminder_preferences } } }
          await api.createAppointment(s.familyId, { patient_id: s.selectedPatientId, case_id: form.case_id||null, title: form.title, appointment_type: form.appointment_type, start_at: new Date(form.start_at).toISOString(), end_at: form.end_at ? new Date(form.end_at).toISOString() : null, timezone: form.timezone, reason: form.reason||null, notes: form.notes||null, status: form.status, reminders_opt_in: !!form.reminders_opt_in, reminder_preferences: prefs }, s.userId||undefined)
          setForm(f=>({ ...f, title:'', start_at:'', end_at:'', reason:'', notes:'', reminder_preferences:'' }))
          s.setNotice('Appointment scheduled'); await load()
        })}>Schedule appointment</button></div>
      </section>

      <section className={cardCls}>
        <h3 className="font-medium">Appointments</h3>
        {items.length===0 ? <p className={`${mutedText} mt-2`}>No appointments recorded.</p> : (
          <div className="mt-3 space-y-2">{items.map(a=> (
            <div key={a.id} className="rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{a.title} <span className="text-xs text-muted-foreground">({a.appointment_type||'appointment'})</span></p><p className={mutedText}>{a.start_at ? new Date(a.start_at).toLocaleString() : '—'} {a.end_at ? `→ ${new Date(a.end_at).toLocaleString()}` : ''} · TZ: {a.timezone||'—'}</p></div><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{a.status}</span></div>
              <p className={`${mutedText} mt-1`}>{a.reason || a.notes || 'No reason/notes'} {a.case_id ? `· Case linked` : ''} · Reminders: {a.reminders_opt_in ? 'opt-in' : 'off'}</p>
              {a.status==='cancelled' && <p className="mt-1 text-sm text-amber-700">Cancelled: {a.cancellation_reason || 'No reason recorded'} {a.cancelled_at ? `(${new Date(a.cancelled_at).toLocaleString()})` : ''}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button className={btnSecondary} onClick={()=>s.run('appt-confirm-'+a.id, async()=>{ await api.updateAppointment(s.familyId, a.id, { status:'confirmed' }, s.userId||undefined); await load() })}>Confirm</button>
                <button className={btnSecondary} onClick={()=>s.run('appt-complete-'+a.id, async()=>{ await api.updateAppointment(s.familyId, a.id, { status:'completed' }, s.userId||undefined); await load() })}>Complete</button>
                <button className={btnSecondary} onClick={()=>s.run('appt-cancel-'+a.id, async()=>{ const reason = window.prompt('Cancellation reason (optional)') || ''; await api.cancelAppointment(s.familyId, a.id, reason, s.userId||undefined); await load() })}>Cancel</button>
              </div>
            </div>
          ))}</div>
        )}
      </section>
    </div>
  )
}
