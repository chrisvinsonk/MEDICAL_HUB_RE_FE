import { useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, inputCls, useAppState } from '@/modules/AppState'

export function ClinicalBackgroundModule() {
  const s = useAppState()
  const [grantForm, setGrantForm] = useState({ user_id: '', access_level: 'read', can_edit_clinical: false, can_manage_access: false })
  const [allergyForm, setAllergyForm] = useState({ state: 'known', substance: '', verification_status: 'unverified', source_type: 'manual', source_note: '' })
  const [conditionForm, setConditionForm] = useState({ state: 'known', condition_name: '', verification_status: 'unverified', source_type: 'manual', source_note: '' })

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold text-medical-900">Access grants</h2>
          <p className="mt-1 text-sm text-medical-500">Manage explicit patient access for the selected patient.</p>
          {!s.selectedPatient ? <p className="mt-4 text-sm text-medical-500">Select a patient in the Patients module.</p> : (
            <>
              <p className="mt-3 text-sm text-medical-700">Selected: <span className="font-medium">{s.selectedPatient.preferred_name || s.selectedPatient.legal_name}</span></p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="User ID"><input className={inputCls} value={grantForm.user_id} onChange={e => setGrantForm(st => ({ ...st, user_id: e.target.value }))} /></Field>
                <Field label="Access level"><select className={inputCls} value={grantForm.access_level} onChange={e => setGrantForm(st => ({ ...st, access_level: e.target.value }))}><option>read</option><option>write</option><option>manage</option></select></Field>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-medical-700">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={grantForm.can_edit_clinical} onChange={e => setGrantForm(st => ({ ...st, can_edit_clinical: e.target.checked }))} /> Can edit clinical</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={grantForm.can_manage_access} onChange={e => setGrantForm(st => ({ ...st, can_manage_access: e.target.checked }))} /> Can manage access</label>
              </div>
              <div className="mt-3"><button className={btnPrimary} onClick={() => s.run('grant', async () => { await api.upsertAccessGrant(s.familyId, s.selectedPatientId, grantForm, s.userId || undefined); setGrantForm({ user_id: '', access_level: 'read', can_edit_clinical: false, can_manage_access: false }); s.setNotice('Access grant saved'); await s.refreshPatientDetails() })}>Grant / update access</button></div>
              <div className="mt-4 space-y-2">
                {s.grants.length === 0 ? <p className="text-sm text-medical-500">No grants.</p> : s.grants.map(g => (
                  <div key={g.id} className="flex flex-col gap-2 rounded-xl border border-medical-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div><p className="text-sm font-medium text-medical-900">{g.username || g.email || g.user_id}</p><p className="text-xs text-medical-500">{g.access_level} {g.can_edit_clinical ? '· edit' : ''} {g.can_manage_access ? '· manage' : ''} {g.revoked_at ? '· revoked' : '· active'}</p></div>
                    {!g.revoked_at && <button className={btnSecondary} onClick={() => s.run('revoke', async () => { await api.revokeAccessGrant(s.familyId, s.selectedPatientId, g.id, s.userId || undefined); await s.refreshPatientDetails() })}>Revoke</button>}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold text-medical-900">Allergies & medical background</h2>
          {!s.selectedPatient ? <p className="mt-3 text-sm text-medical-500">Select a patient in the Patients module to view/add records.</p> : (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-medical-200 p-4">
                <p className="font-medium text-medical-900">Add allergy</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="State"><select className={inputCls} value={allergyForm.state} onChange={e => setAllergyForm(st => ({ ...st, state: e.target.value }))}><option value="known">known</option><option value="no_known_allergies">no_known_allergies</option><option value="unknown">unknown</option><option value="not_recorded">not_recorded</option></select></Field>
                  <Field label="Substance"><input className={inputCls} value={allergyForm.substance} onChange={e => setAllergyForm(st => ({ ...st, substance: e.target.value }))} placeholder="Required if known" /></Field>
                  <Field label="Verification"><select className={inputCls} value={allergyForm.verification_status} onChange={e => setAllergyForm(st => ({ ...st, verification_status: e.target.value }))}><option>unverified</option><option>patient_reported</option><option>clinician_documented</option><option>verified</option></select></Field>
                  <Field label="Source"><select className={inputCls} value={allergyForm.source_type} onChange={e => setAllergyForm(st => ({ ...st, source_type: e.target.value }))}><option>manual</option><option>patient_reported</option><option>clinician_document</option><option>imported</option></select></Field>
                </div>
                <Field label="Source note"><input className={`${inputCls} mt-3`} value={allergyForm.source_note} onChange={e => setAllergyForm(st => ({ ...st, source_note: e.target.value }))} /></Field>
                <div className="mt-3"><button className={btnPrimary} onClick={() => s.run('allergy', async () => { await api.addAllergy(s.familyId, s.selectedPatientId, allergyForm, s.userId || undefined); setAllergyForm({ state: 'known', substance: '', verification_status: 'unverified', source_type: 'manual', source_note: '' }); await s.refreshPatientDetails() })}>Add allergy record</button></div>
                <ul className="mt-3 space-y-2 text-sm">{s.allergies.map((a: any) => <li key={a.id} className="rounded-lg bg-medical-50 p-2"><strong>{a.state}</strong>{a.substance ? `: ${a.substance}` : ''} · {a.verification_status} · {a.source_type}</li>)}</ul>
              </div>
              <div className="rounded-xl border border-medical-200 p-4">
                <p className="font-medium text-medical-900">Add condition/background</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="State"><select className={inputCls} value={conditionForm.state} onChange={e => setConditionForm(st => ({ ...st, state: e.target.value }))}><option value="known">known</option><option value="none">none</option><option value="unknown">unknown</option><option value="not_recorded">not_recorded</option></select></Field>
                  <Field label="Condition name"><input className={inputCls} value={conditionForm.condition_name} onChange={e => setConditionForm(st => ({ ...st, condition_name: e.target.value }))} placeholder="Required if known" /></Field>
                  <Field label="Verification"><select className={inputCls} value={conditionForm.verification_status} onChange={e => setConditionForm(st => ({ ...st, verification_status: e.target.value }))}><option>unverified</option><option>patient_reported</option><option>clinician_documented</option><option>verified</option></select></Field>
                  <Field label="Source"><select className={inputCls} value={conditionForm.source_type} onChange={e => setConditionForm(st => ({ ...st, source_type: e.target.value }))}><option>manual</option><option>patient_reported</option><option>clinician_document</option><option>imported</option></select></Field>
                </div>
                <Field label="Source note"><input className={`${inputCls} mt-3`} value={conditionForm.source_note} onChange={e => setConditionForm(st => ({ ...st, source_note: e.target.value }))} /></Field>
                <div className="mt-3"><button className={btnPrimary} onClick={() => s.run('condition', async () => { await api.addCondition(s.familyId, s.selectedPatientId, conditionForm, s.userId || undefined); setConditionForm({ state: 'known', condition_name: '', verification_status: 'unverified', source_type: 'manual', source_note: '' }); await s.refreshPatientDetails() })}>Add condition record</button></div>
                <ul className="mt-3 space-y-2 text-sm">{s.conditions.map((c: any) => <li key={c.id} className="rounded-lg bg-medical-50 p-2"><strong>{c.state}</strong>{c.condition_name ? `: ${c.condition_name}` : ''} · {c.verification_status} · {c.source_type}</li>)}</ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
