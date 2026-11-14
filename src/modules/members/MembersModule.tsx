import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

export function MembersModule() {
  const s = useAppState()
  const [newFamily, setNewFamily] = useState('')
  const [form, setForm] = useState({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' })

  useEffect(() => { if (s.selectedPatient) {
    setForm({
      legal_name: s.selectedPatient.legal_name || '',
      preferred_name: s.selectedPatient.preferred_name || '',
      date_of_birth: (s.selectedPatient.date_of_birth || '').slice(0,10),
      blood_group: s.selectedPatient.blood_group || '',
      status: s.selectedPatient.status || 'active',
      linked_user_id: s.selectedPatient.linked_user_id || '',
    })
  } }, [s.selectedPatient?.id])

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />

      <section className={cardCls}>
        <h2 className="text-xl font-semibold tracking-tight">Family workspace</h2>
        <p className={`${mutedText} mt-1`}>Create/select a family. Each family member is treated as a patient record for all clinical workflows.</p>
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <Field label="Create new family"><input className={inputCls} value={newFamily} onChange={e => setNewFamily(e.target.value)} placeholder="Family name" /></Field>
          <button className={btnPrimary} onClick={() => s.run('create-family', async () => {
            if (!newFamily.trim()) throw new Error('Family name required')
            const r = await api.createFamily(newFamily.trim(), s.userId || undefined)
            setNewFamily('')
            await s.refreshFamilies()
            if (r?.data?.id) s.setFamilyId(r.data.id)
            s.setNotice('Family created')
          })}>Create family</button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Families</p><p className="mt-1 text-2xl font-semibold">{s.families.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Members in selected family</p><p className="mt-1 text-2xl font-semibold">{s.patients.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Selected member</p><p className="mt-1 text-base font-semibold truncate">{s.selectedPatient ? (s.selectedPatient.preferred_name || s.selectedPatient.legal_name) : 'None'}</p></div>
        </div>
      </section>

      <section className={cardCls}>
        <h2 className="text-xl font-semibold tracking-tight">Members</h2>
        <p className={`${mutedText} mt-1`}>Every member is a patient. Add, select, and update members here; use the global family/member selector on every screen.</p>
        {!s.familyId ? <p className={`${mutedText} mt-4`}>Select or create a family to manage members.</p> : (
          <div className="mt-4 space-y-6">
            {s.selectedPatient && (
              <div className="rounded-xl border border-border bg-muted/20 p-4">
                <h3 className="text-lg font-semibold">Patient profile: {s.selectedPatient.preferred_name || s.selectedPatient.legal_name}</h3>
                <p className={`${mutedText} mt-1`}>Timeline and medication schedules are specific to this member. Open them from the patient profile.</p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button onClick={() => { window.location.hash = 'timeline' }} className="group rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/40 hover:bg-accent/30">
                    <p className="font-medium">Unified timeline</p>
                    <p className={`${mutedText} mt-1`}>Chronological encounters, clinical records, and documents for this member.</p>
                    <span className="mt-3 inline-flex text-sm font-medium text-primary">Open timeline →</span>
                  </button>
                  <button onClick={() => { window.location.hash = 'medschedules' }} className="group rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/40 hover:bg-accent/30">
                    <p className="font-medium">Medication schedules &amp; reminders</p>
                    <p className={`${mutedText} mt-1`}>User-entered schedules, opt-in reminders, and adherence notes for this member.</p>
                    <span className="mt-3 inline-flex text-sm font-medium text-primary">Open schedules →</span>
                  </button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
            <div className="space-y-3 rounded-xl border border-border p-4">
              <h3 className="font-medium">Add or edit member</h3>
              <Field label="Legal name"><input className={inputCls} value={form.legal_name} onChange={e => setForm(st => ({ ...st, legal_name: e.target.value }))} /></Field>
              <Field label="Preferred name"><input className={inputCls} value={form.preferred_name} onChange={e => setForm(st => ({ ...st, preferred_name: e.target.value }))} /></Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Date of birth"><input type="date" className={inputCls} value={form.date_of_birth} onChange={e => setForm(st => ({ ...st, date_of_birth: e.target.value }))} /></Field>
                <Field label="Blood group"><select className={inputCls} value={form.blood_group} onChange={e => setForm(st => ({ ...st, blood_group: e.target.value }))}><option value="">Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => <option key={v}>{v}</option>)}</select></Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Status"><select className={inputCls} value={form.status} onChange={e => setForm(st => ({ ...st, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option><option>inactive</option></select></Field>
                <Field label="Linked user ID (optional)"><input className={inputCls} value={form.linked_user_id} onChange={e => setForm(st => ({ ...st, linked_user_id: e.target.value }))} placeholder="Account association" /></Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className={btnPrimary} onClick={() => s.run('create-member', async () => {
                  if (!form.legal_name.trim()) throw new Error('Legal name required')
                  const r = await api.createPatient(s.familyId, { ...form, linked_user_id: form.linked_user_id || null }, s.userId || undefined)
                  s.setNotice('Member added')
                  await s.refreshFamilyData()
                  if (r?.data?.id) s.setSelectedPatientId(r.data.id)
                })}>Add member</button>
                <button className={btnSecondary} disabled={!s.selectedPatientId} onClick={() => s.run('update-member', async () => {
                  await api.updatePatient(s.familyId, s.selectedPatientId, { ...form, linked_user_id: form.linked_user_id || null }, s.userId || undefined)
                  s.setNotice('Member updated')
                  await s.refreshFamilyData()
                  await s.refreshPatientDetails()
                })}>Update selected</button>
              </div>
            </div>
            <div className="space-y-3">
              {s.patients.length === 0 ? <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">No members yet. Add a member (every member is a patient record).</div> : s.patients.map(p => (
                <button key={p.id} onClick={() => s.setSelectedPatientId(p.id)} className={`w-full rounded-xl border p-4 text-left transition ${s.selectedPatientId === p.id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-accent/40'}`}>
                  <div className="flex items-center justify-between gap-2"><p className="font-medium">{p.preferred_name || p.legal_name}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{p.status}</span></div>
                  <p className={`${mutedText} mt-1`}>DOB: {p.date_of_birth || 'Not recorded'} · Blood: {p.blood_group || 'Not recorded'}</p>
                  <p className={`${mutedText} mt-1 text-xs`}>ID: {p.id}</p>
                </button>
              ))}
            </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
