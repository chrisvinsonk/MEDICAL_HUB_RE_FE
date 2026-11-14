import { useEffect, useMemo, useState } from 'react'
import { BaseLayout } from '@/components/layout/BaseLayout'
import { api } from '@/lib/api'

type Family = { id: string; name: string; status?: string; membership_role?: string }
type Membership = { id: string; user_id: string; role: string; status: string; email?: string; username?: string }
type Patient = { id: string; legal_name: string; preferred_name?: string; date_of_birth?: string; blood_group?: string; status: string; linked_user_id?: string }
type Grant = { id: string; user_id: string; access_level: string; can_edit_clinical: boolean; can_manage_access: boolean; revoked_at?: string; email?: string; username?: string }

function Field({ label, children }: { label: string; children: any }) {
  return <label className="block text-sm"><span className="mb-1 block font-medium text-medical-700">{label}</span>{children}</label>
}
const inputCls = 'w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none focus:border-medical-info focus:ring-2 ring-medical-info'
const btn = 'inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50'
const btnPrimary = `${btn} bg-medical-800 text-white hover:bg-medical-700`
const btnSecondary = `${btn} border border-medical-300 text-medical-700 hover:bg-medical-50`

export default function App() {
  const [userId, setUserId] = useState('')
  const [families, setFamilies] = useState<Family[]>([])
  const [familyId, setFamilyId] = useState('')
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [grants, setGrants] = useState<Grant[]>([])
  const [allergies, setAllergies] = useState<any[]>([])
  const [conditions, setConditions] = useState<any[]>([])
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [newFamilyName, setNewFamilyName] = useState('')
  const [membershipForm, setMembershipForm] = useState({ user_id: '', role: 'member', status: 'active' })
  const [patientForm, setPatientForm] = useState({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' })
  const [grantForm, setGrantForm] = useState({ user_id: '', access_level: 'read', can_edit_clinical: false, can_manage_access: false })
  const [allergyForm, setAllergyForm] = useState({ state: 'known', substance: '', verification_status: 'unverified', source_type: 'manual', source_note: '' })
  const [conditionForm, setConditionForm] = useState({ state: 'known', condition_name: '', verification_status: 'unverified', source_type: 'manual', source_note: '' })

  const navItems = [
    { href: '#overview', label: 'Overview' },
    { href: '#members', label: 'Members' },
    { href: '#patients', label: 'Patients' },
    { href: '#access', label: 'Access' },
  ]

  const selectedFamily = useMemo(() => families.find(f => f.id === familyId), [families, familyId])
  const selectedPatient = useMemo(() => patients.find(p => p.id === selectedPatientId), [patients, selectedPatientId])
  const activeMemberships = memberships.filter(m => m.status === 'active')
  const isAdmin = !!selectedFamily?.membership_role && ['owner', 'admin'].includes(selectedFamily.membership_role)

  async function run(label: string, fn: () => Promise<void>) {
    setLoading(label); setError(''); setNotice('')
    try { await fn() } catch (e: any) { setError(e.message || 'Request failed') } finally { setLoading('') }
  }

  async function loadFamilies() { const res = await api.listFamilies(userId || undefined); setFamilies(res.data || []); if (!familyId && res.data?.[0]) setFamilyId(res.data[0].id) }
  async function loadFamilyData(fid = familyId) {
    if (!fid) { setMemberships([]); setPatients([]); return }
    const [m, p] = await Promise.all([api.listMemberships(fid, userId || undefined), api.listPatients(fid, userId || undefined)])
    setMemberships(m.data || []); setPatients(p.data || [])
    if (selectedPatientId && !(p.data || []).some((x: any) => x.id === selectedPatientId)) setSelectedPatientId('')
  }
  async function loadPatientDetails(pid = selectedPatientId) {
    if (!familyId || !pid) { setGrants([]); setAllergies([]); setConditions([]); return }
    const [g, a, c] = await Promise.all([
      api.listAccessGrants(familyId, pid, userId || undefined),
      api.listAllergies(familyId, pid, userId || undefined),
      api.listConditions(familyId, pid, userId || undefined),
    ])
    setGrants(g.data || []); setAllergies(a.data || []); setConditions(c.data || [])
  }

  useEffect(() => { run('families', loadFamilies) }, [])
  useEffect(() => { if (familyId) run('family', () => loadFamilyData(familyId)) }, [familyId, userId])
  useEffect(() => { if (selectedPatientId) run('details', () => loadPatientDetails(selectedPatientId)) }, [selectedPatientId])

  return (
    <BaseLayout title="Medical Hub" navItems={navItems}>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section id="overview" className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-medium uppercase tracking-wide text-medical-500">M2 Family & Patient Registry</p>
              <h2 className="mt-1 text-2xl font-semibold text-medical-900">Family member management</h2>
              <p className="mt-2 max-w-3xl text-sm text-medical-600">Manage families, memberships, patient profiles, and access grants. Set an acting user ID to apply membership/patient-access scoping as enforced by the API.</p>
            </div>
            <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-[520px]">
              <Field label="Acting user ID (optional)">
                <input className={inputCls} value={userId} onChange={e => setUserId(e.target.value)} placeholder="UUID for scoped access" />
              </Field>
              <Field label="Selected family">
                <select className={inputCls} value={familyId} onChange={e => setFamilyId(e.target.value)}>
                  <option value="">Select family</option>
                  {families.map(f => <option key={f.id} value={f.id}>{f.name} {f.membership_role ? `(${f.membership_role})` : ''}</option>)}
                </select>
              </Field>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={btnSecondary} onClick={() => run('families', loadFamilies)} disabled={!!loading}>Refresh families</button>
            <button className={btnSecondary} onClick={() => run('family', () => loadFamilyData())} disabled={!familyId || !!loading}>Refresh family data</button>
            {selectedFamily && <span className="rounded-full bg-medical-100 px-3 py-2 text-xs font-medium text-medical-700">Family: {selectedFamily.name} {isAdmin ? '· admin-capable' : selectedFamily.membership_role ? `· ${selectedFamily.membership_role}` : ''}</span>}
            {loading && <span className="text-sm text-medical-500">Loading {loading}…</span>}
          </div>
          {(error || notice) && (
            <div className={`mt-4 rounded-lg px-4 py-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{error || notice}</div>
          )}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-medical-50 p-4"><p className="text-sm text-medical-500">Families</p><p className="mt-1 text-2xl font-semibold text-medical-900">{families.length}</p></div>
            <div className="rounded-xl bg-medical-50 p-4"><p className="text-sm text-medical-500">Members (family)</p><p className="mt-1 text-2xl font-semibold text-medical-900">{activeMemberships.length}</p></div>
            <div className="rounded-xl bg-medical-50 p-4"><p className="text-sm text-medical-500">Visible patients</p><p className="mt-1 text-2xl font-semibold text-medical-900">{patients.length}</p></div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
            <h3 className="text-lg font-semibold text-medical-900">Create family workspace</h3>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input className={inputCls} value={newFamilyName} onChange={e => setNewFamilyName(e.target.value)} placeholder="Family name" />
              <button className={btnPrimary} onClick={() => run('create-family', async () => { if (!newFamilyName.trim()) throw new Error('Family name required'); await api.createFamily(newFamilyName.trim(), userId || undefined); setNewFamilyName(''); setNotice('Family created'); await loadFamilies() })}>Create</button>
            </div>
            <p className="mt-3 text-sm text-medical-500">If an acting user ID is provided, they are bootstrapped as owner on create (API behavior).</p>
          </div>

          <div id="members" className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between"><h3 className="text-lg font-semibold text-medical-900">Memberships & invitations</h3><span className="text-sm text-medical-500">Admin-only changes enforced with user context</span></div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="User ID"><input className={inputCls} value={membershipForm.user_id} onChange={e => setMembershipForm(s => ({ ...s, user_id: e.target.value }))} placeholder="User UUID" /></Field>
              <Field label="Role"><select className={inputCls} value={membershipForm.role} onChange={e => setMembershipForm(s => ({ ...s, role: e.target.value }))}><option>owner</option><option>admin</option><option>member</option><option>viewer</option><option>caregiver</option></select></Field>
              <Field label="Status"><select className={inputCls} value={membershipForm.status} onChange={e => setMembershipForm(s => ({ ...s, status: e.target.value }))}><option>active</option><option>invited</option><option>revoked</option><option>suspended</option></select></Field>
            </div>
            <div className="mt-3"><button className={btnPrimary} disabled={!familyId} onClick={() => run('membership', async () => { await api.addMembership(familyId, membershipForm, userId || undefined); setMembershipForm({ user_id: '', role: 'member', status: 'active' }); setNotice('Membership saved'); await loadFamilyData() })}>Add / invite member</button></div>
            <div className="mt-4 space-y-2">
              {memberships.length === 0 ? <p className="text-sm text-medical-500">No memberships loaded.</p> : memberships.map(m => (
                <div key={m.id} className="flex flex-col gap-2 rounded-xl border border-medical-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-medical-900">{m.username || m.email || m.user_id}</p><p className="truncate text-xs text-medical-500">{m.user_id}</p></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select className={`${inputCls} !w-auto`} value={m.role} onChange={e => run('role', async () => { await api.updateMembership(familyId, m.id, { role: e.target.value }, userId || undefined); await loadFamilyData() })}><option>owner</option><option>admin</option><option>member</option><option>viewer</option><option>caregiver</option></select>
                    <select className={`${inputCls} !w-auto`} value={m.status} onChange={e => run('role', async () => { await api.updateMembership(familyId, m.id, { status: e.target.value }, userId || undefined); await loadFamilyData() })}><option>active</option><option>invited</option><option>revoked</option><option>suspended</option></select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="patients" className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div><h3 className="text-lg font-semibold text-medical-900">Patient profiles</h3><p className="text-sm text-medical-500">Visible patients are scoped by API (authorized only when acting user context requires grants).</p></div>
              <Field label="Patient selector"><select className={`${inputCls} min-w-[220px]`} value={selectedPatientId} onChange={e => setSelectedPatientId(e.target.value)}><option value="">Select patient</option>{patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}</select></Field>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-medical-200 p-4">
                <h4 className="font-medium text-medical-900">Add / edit profile</h4>
                <Field label="Legal name"><input className={inputCls} value={patientForm.legal_name} onChange={e => setPatientForm(s => ({ ...s, legal_name: e.target.value }))} /></Field>
                <Field label="Preferred name"><input className={inputCls} value={patientForm.preferred_name} onChange={e => setPatientForm(s => ({ ...s, preferred_name: e.target.value }))} /></Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Date of birth"><input type="date" className={inputCls} value={patientForm.date_of_birth} onChange={e => setPatientForm(s => ({ ...s, date_of_birth: e.target.value }))} /></Field>
                  <Field label="Blood group"><select className={inputCls} value={patientForm.blood_group} onChange={e => setPatientForm(s => ({ ...s, blood_group: e.target.value }))}><option value="">Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => <option key={v}>{v}</option>)}</select></Field>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Status"><select className={inputCls} value={patientForm.status} onChange={e => setPatientForm(s => ({ ...s, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option><option>inactive</option></select></Field>
                  <Field label="Linked user ID (account association)"><input className={inputCls} value={patientForm.linked_user_id} onChange={e => setPatientForm(s => ({ ...s, linked_user_id: e.target.value }))} placeholder="Optional UUID" /></Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className={btnPrimary} disabled={!familyId} onClick={() => run('create-patient', async () => { if (!patientForm.legal_name.trim()) throw new Error('Legal name required'); await api.createPatient(familyId, patientForm, userId || undefined); setNotice('Patient created'); setPatientForm({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' }); await loadFamilyData() })}>Create patient</button>
                  <button className={btnSecondary} disabled={!familyId || !selectedPatientId} onClick={() => run('update-patient', async () => { await api.updatePatient(familyId, selectedPatientId, patientForm, userId || undefined); setNotice('Patient updated'); await loadFamilyData(); await loadPatientDetails() })}>Update selected</button>
                </div>
              </div>
              <div className="space-y-3">
                {patients.length === 0 ? <div className="rounded-xl border border-dashed border-medical-300 p-6 text-sm text-medical-500">No authorized/visible patients for this context.</div> : patients.map(p => (
                  <button key={p.id} onClick={() => { setSelectedPatientId(p.id); setPatientForm({ legal_name: p.legal_name || '', preferred_name: p.preferred_name || '', date_of_birth: (p.date_of_birth || '').slice(0,10), blood_group: p.blood_group || '', status: p.status || 'active', linked_user_id: p.linked_user_id || '' }) }} className={`w-full rounded-xl border p-4 text-left transition ${selectedPatientId === p.id ? 'border-medical-600 bg-medical-50' : 'border-medical-200 bg-white hover:bg-medical-50'}`}>
                    <div className="flex items-center justify-between gap-2"><p className="font-medium text-medical-900">{p.preferred_name || p.legal_name}</p><span className="rounded-full bg-medical-100 px-2 py-0.5 text-xs capitalize text-medical-700">{p.status}</span></div>
                    <p className="mt-1 text-xs text-medical-500">ID: {p.id} {p.linked_user_id ? `· linked user: ${p.linked_user_id}` : ''}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div id="access" className="space-y-6">
            <div className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-semibold text-medical-900">Access grants</h3>
              <p className="mt-1 text-sm text-medical-500">Manage explicit patient access for selected patient (admin-only when user context enforced).</p>
              {!selectedPatient ? <p className="mt-4 text-sm text-medical-500">Select a patient to manage access grants.</p> : (
                <>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="User ID"><input className={inputCls} value={grantForm.user_id} onChange={e => setGrantForm(s => ({ ...s, user_id: e.target.value }))} /></Field>
                    <Field label="Access level"><select className={inputCls} value={grantForm.access_level} onChange={e => setGrantForm(s => ({ ...s, access_level: e.target.value }))}><option>read</option><option>write</option><option>manage</option></select></Field>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 text-sm text-medical-700">
                    <label className="inline-flex items-center gap-2"><input type="checkbox" checked={grantForm.can_edit_clinical} onChange={e => setGrantForm(s => ({ ...s, can_edit_clinical: e.target.checked }))} /> Can edit clinical</label>
                    <label className="inline-flex items-center gap-2"><input type="checkbox" checked={grantForm.can_manage_access} onChange={e => setGrantForm(s => ({ ...s, can_manage_access: e.target.checked }))} /> Can manage access</label>
                  </div>
                  <div className="mt-3"><button className={btnPrimary} onClick={() => run('grant', async () => { await api.upsertAccessGrant(familyId, selectedPatientId, grantForm, userId || undefined); setGrantForm({ user_id: '', access_level: 'read', can_edit_clinical: false, can_manage_access: false }); setNotice('Access grant saved'); await loadPatientDetails() })}>Grant / update access</button></div>
                  <div className="mt-4 space-y-2">
                    {grants.length === 0 ? <p className="text-sm text-medical-500">No grants.</p> : grants.map(g => (
                      <div key={g.id} className="flex flex-col gap-2 rounded-xl border border-medical-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div><p className="text-sm font-medium text-medical-900">{g.username || g.email || g.user_id}</p><p className="text-xs text-medical-500">{g.access_level} {g.can_edit_clinical ? '· edit' : ''} {g.can_manage_access ? '· manage' : ''} {g.revoked_at ? '· revoked' : '· active'}</p></div>
                        {!g.revoked_at && <button className={btnSecondary} onClick={() => run('revoke', async () => { await api.revokeAccessGrant(familyId, selectedPatientId, g.id, userId || undefined); await loadPatientDetails() })}>Revoke</button>}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-semibold text-medical-900">Allergies & medical background</h3>
              {!selectedPatient ? <p className="mt-3 text-sm text-medical-500">Select a patient to view/add records.</p> : (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-medical-200 p-4">
                    <p className="font-medium text-medical-900">Add allergy</p>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="State"><select className={inputCls} value={allergyForm.state} onChange={e => setAllergyForm(s => ({ ...s, state: e.target.value }))}><option value="known">known</option><option value="no_known_allergies">no_known_allergies</option><option value="unknown">unknown</option><option value="not_recorded">not_recorded</option></select></Field>
                      <Field label="Substance"><input className={inputCls} value={allergyForm.substance} onChange={e => setAllergyForm(s => ({ ...s, substance: e.target.value }))} placeholder="Required if known" /></Field>
                      <Field label="Verification"><select className={inputCls} value={allergyForm.verification_status} onChange={e => setAllergyForm(s => ({ ...s, verification_status: e.target.value }))}><option>unverified</option><option>patient_reported</option><option>clinician_documented</option><option>verified</option></select></Field>
                      <Field label="Source"><select className={inputCls} value={allergyForm.source_type} onChange={e => setAllergyForm(s => ({ ...s, source_type: e.target.value }))}><option>manual</option><option>patient_reported</option><option>clinician_document</option><option>imported</option></select></Field>
                    </div>
                    <Field label="Source note"><input className={`${inputCls} mt-3`} value={allergyForm.source_note} onChange={e => setAllergyForm(s => ({ ...s, source_note: e.target.value }))} /></Field>
                    <div className="mt-3"><button className={btnPrimary} onClick={() => run('allergy', async () => { await api.addAllergy(familyId, selectedPatientId, allergyForm, userId || undefined); setAllergyForm({ state: 'known', substance: '', verification_status: 'unverified', source_type: 'manual', source_note: '' }); await loadPatientDetails() })}>Add allergy record</button></div>
                    <ul className="mt-3 space-y-2 text-sm">{allergies.map(a => <li key={a.id} className="rounded-lg bg-medical-50 p-2"><strong>{a.state}</strong>{a.substance ? `: ${a.substance}` : ''} · {a.verification_status} · {a.source_type}</li>)}</ul>
                  </div>
                  <div className="rounded-xl border border-medical-200 p-4">
                    <p className="font-medium text-medical-900">Add condition/background</p>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="State"><select className={inputCls} value={conditionForm.state} onChange={e => setConditionForm(s => ({ ...s, state: e.target.value }))}><option value="known">known</option><option value="none">none</option><option value="unknown">unknown</option><option value="not_recorded">not_recorded</option></select></Field>
                      <Field label="Condition name"><input className={inputCls} value={conditionForm.condition_name} onChange={e => setConditionForm(s => ({ ...s, condition_name: e.target.value }))} placeholder="Required if known" /></Field>
                      <Field label="Verification"><select className={inputCls} value={conditionForm.verification_status} onChange={e => setConditionForm(s => ({ ...s, verification_status: e.target.value }))}><option>unverified</option><option>patient_reported</option><option>clinician_documented</option><option>verified</option></select></Field>
                      <Field label="Source"><select className={inputCls} value={conditionForm.source_type} onChange={e => setConditionForm(s => ({ ...s, source_type: e.target.value }))}><option>manual</option><option>patient_reported</option><option>clinician_document</option><option>imported</option></select></Field>
                    </div>
                    <Field label="Source note"><input className={`${inputCls} mt-3`} value={conditionForm.source_note} onChange={e => setConditionForm(s => ({ ...s, source_note: e.target.value }))} /></Field>
                    <div className="mt-3"><button className={btnPrimary} onClick={() => run('condition', async () => { await api.addCondition(familyId, selectedPatientId, conditionForm, userId || undefined); setConditionForm({ state: 'known', condition_name: '', verification_status: 'unverified', source_type: 'manual', source_note: '' }); await loadPatientDetails() })}>Add condition record</button></div>
                    <ul className="mt-3 space-y-2 text-sm">{conditions.map(c => <li key={c.id} className="rounded-lg bg-medical-50 p-2"><strong>{c.state}</strong>{c.condition_name ? `: ${c.condition_name}` : ''} · {c.verification_status} · {c.source_type}</li>)}</ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </BaseLayout>
  )
}
