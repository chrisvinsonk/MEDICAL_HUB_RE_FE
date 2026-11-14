import { useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, inputCls, useAppState } from '@/modules/AppState'

export function PatientsModule() {
  const s = useAppState()
  const [form, setForm] = useState({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' })

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 className="text-xl font-semibold text-medical-900">Patient profiles</h2><p className="text-sm text-medical-500">Create, select, and edit patient profiles. Visibility is API-scoped for authorized users.</p></div>
          <Field label="Patient selector"><select className={`${inputCls} min-w-[240px]`} value={s.selectedPatientId} onChange={e => { s.setSelectedPatientId(e.target.value); const p = s.patients.find(x => x.id === e.target.value); if (p) setForm({ legal_name: p.legal_name || '', preferred_name: p.preferred_name || '', date_of_birth: (p.date_of_birth || '').slice(0,10), blood_group: p.blood_group || '', status: p.status || 'active', linked_user_id: p.linked_user_id || '' }) }}><option value="">Select patient</option>{s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}</select></Field>
        </div>
        {!s.familyId ? <p className="mt-4 text-sm text-medical-500">Select a family from Dashboard first.</p> : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-medical-200 p-4">
              <h3 className="font-medium text-medical-900">Add / edit profile</h3>
              <Field label="Legal name"><input className={inputCls} value={form.legal_name} onChange={e => setForm(st => ({ ...st, legal_name: e.target.value }))} /></Field>
              <Field label="Preferred name"><input className={inputCls} value={form.preferred_name} onChange={e => setForm(st => ({ ...st, preferred_name: e.target.value }))} /></Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Date of birth"><input type="date" className={inputCls} value={form.date_of_birth} onChange={e => setForm(st => ({ ...st, date_of_birth: e.target.value }))} /></Field>
                <Field label="Blood group"><select className={inputCls} value={form.blood_group} onChange={e => setForm(st => ({ ...st, blood_group: e.target.value }))}><option value="">Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => <option key={v}>{v}</option>)}</select></Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Status"><select className={inputCls} value={form.status} onChange={e => setForm(st => ({ ...st, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option><option>inactive</option></select></Field>
                <Field label="Linked user ID (account association)"><input className={inputCls} value={form.linked_user_id} onChange={e => setForm(st => ({ ...st, linked_user_id: e.target.value }))} placeholder="Optional UUID" /></Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className={btnPrimary} onClick={() => s.run('create-patient', async () => { if (!form.legal_name.trim()) throw new Error('Legal name required'); await api.createPatient(s.familyId, form, s.userId || undefined); s.setNotice('Patient created'); setForm({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' }); await s.refreshFamilyData() })}>Create patient</button>
                <button className={btnSecondary} disabled={!s.selectedPatientId} onClick={() => s.run('update-patient', async () => { await api.updatePatient(s.familyId, s.selectedPatientId, form, s.userId || undefined); s.setNotice('Patient updated'); await s.refreshFamilyData(); await s.refreshPatientDetails() })}>Update selected</button>
              </div>
            </div>
            <div className="space-y-3">
              {s.patients.length === 0 ? <div className="rounded-xl border border-dashed border-medical-300 p-6 text-sm text-medical-500">No authorized/visible patients for this context.</div> : s.patients.map(p => (
                <button key={p.id} onClick={() => { s.setSelectedPatientId(p.id); setForm({ legal_name: p.legal_name || '', preferred_name: p.preferred_name || '', date_of_birth: (p.date_of_birth || '').slice(0,10), blood_group: p.blood_group || '', status: p.status || 'active', linked_user_id: p.linked_user_id || '' }) }} className={`w-full rounded-xl border p-4 text-left transition ${s.selectedPatientId === p.id ? 'border-medical-600 bg-medical-50' : 'border-medical-200 bg-white hover:bg-medical-50'}`}>
                  <div className="flex items-center justify-between gap-2"><p className="font-medium text-medical-900">{p.preferred_name || p.legal_name}</p><span className="rounded-full bg-medical-100 px-2 py-0.5 text-xs capitalize text-medical-700">{p.status}</span></div>
                  <p className="mt-1 text-xs text-medical-500">ID: {p.id} {p.linked_user_id ? `· linked user: ${p.linked_user_id}` : ''}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
