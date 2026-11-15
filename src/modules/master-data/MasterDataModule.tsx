import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Search } from 'lucide-react'
import { api } from '@/lib/api'
import { DatePicker } from '@/components/ui/date-picker'
import { Banner, Field, Modal, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

type Tab = 'families' | 'members' | 'specialities' | 'categories' | 'facilities' | 'providers'

function TabHeader({ title, subtitle, search, onSearch, onAdd, addDisabled, meta }: { title: string; subtitle: string; search: string; onSearch: (v: string) => void; onAdd: () => void; addDisabled?: boolean; meta?: React.ReactNode }) {
  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex flex-wrap items-center gap-2">
        <h3 className="font-medium">{title}</h3>
        {meta}
        {subtitle ? <p className={mutedText}>{subtitle}</p> : null}
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto sm:min-w-[320px] sm:max-w-md">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input className={`${inputCls} h-10 pl-9`} value={search} onChange={e => onSearch(e.target.value)} placeholder={`Search`} aria-label={`Search ${title}`} />
        </div>
        <button className={`${btnPrimary} h-10 w-10 shrink-0 !px-0`} title="Add" aria-label={`Add ${title}`} onClick={onAdd} disabled={addDisabled}>
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}

function Row({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="w-full rounded-xl border border-border bg-card p-3 text-left text-sm transition-all duration-200 hover:border-primary/40 hover:bg-accent/30">
        {children}
      </button>
    </li>
  )
}

export function MasterDataModule() {
  const s = useAppState()
  const [tab, setTab] = useState<Tab>('families')
  const [specialities, setSpecialities] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  const [facilities, setFacilities] = useState<any[]>([])

  const [search, setSearch] = useState<Record<Tab, string>>({ families: '', members: '', specialities: '', categories: '', facilities: '', providers: '' })
  const setTabSearch = (v: string) => setSearch(st => ({ ...st, [tab]: v }))

  // add modals
  const [addFamily, setAddFamily] = useState(false)
  const [addMember, setAddMember] = useState(false)
  const [addSpec, setAddSpec] = useState(false)
  const [addCat, setAddCat] = useState(false)
  const [addFac, setAddFac] = useState(false)
  const [addProv, setAddProv] = useState(false)

  // detail/edit modals (item or null)
  const [editFamily, setEditFamily] = useState<any | null>(null)
  const [editMember, setEditMember] = useState<any | null>(null)
  const [editSpec, setEditSpec] = useState<any | null>(null)
  const [editCat, setEditCat] = useState<any | null>(null)
  const [editFac, setEditFac] = useState<any | null>(null)
  const [editProv, setEditProv] = useState<any | null>(null)

  // forms
  const [familyForm, setFamilyForm] = useState({ name: '' })
  const [memberForm, setMemberForm] = useState({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' })
  const [specForm, setSpecForm] = useState({ name: '', description: '', is_active: true })
  const [catForm, setCatForm] = useState({ name: '', code: '', description: '', is_active: true })
  const [facForm, setFacForm] = useState({ name: '', facility_type: 'hospital', address: '', is_active: true })
  const [provForm, setProvForm] = useState({ name: '', provider_type: 'doctor', primary_speciality_id: '', facility_id: '', registration_identifier: '', phone: '', email: '', is_active: true })

  async function refreshAll() {
    const [sp, dc, pr, fa] = await Promise.all([
      api.listSpecialities({}, s.familyId || undefined, s.userId || undefined),
      api.listDocumentCategories(s.familyId || undefined, s.userId || undefined),
      api.listProviders({}, s.familyId || undefined, s.userId || undefined),
      api.listFacilities(s.familyId || undefined, s.userId || undefined),
    ])
    setSpecialities(sp.data || []); setCategories(dc.data || []); setProviders(pr.data || []); setFacilities(fa.data || [])
  }

  useEffect(() => { s.run('master-data', refreshAll) }, [s.userId, s.familyId])

  const tabs: { key: Tab; label: string }[] = [
    { key: 'families', label: 'Families' },
    { key: 'members', label: 'Members' },
    { key: 'specialities', label: 'Specialities' },
    { key: 'categories', label: 'Document Categories' },
    { key: 'facilities', label: 'Facilities / Hospitals' },
    { key: 'providers', label: 'Doctors' },
  ]

  const q = (search[tab] || '').toLowerCase().trim()
  const match = (vals: any[]) => !q || vals.some(v => String(v ?? '').toLowerCase().includes(q))

  const filteredFamilies = useMemo(() => s.families.filter(f => match([f.name, f.id])), [s.families, search.families])
  const filteredMembers = useMemo(() => s.patients.filter(p => match([p.legal_name, p.preferred_name, p.id, p.status, p.blood_group])), [s.patients, search.members])
  const filteredSpecialities = useMemo(() => specialities.filter(sp => match([sp.name, sp.code, sp.description])), [specialities, search.specialities])
  const filteredCategories = useMemo(() => categories.filter(c => match([c.name, c.code, c.description])), [categories, search.categories])
  const filteredFacilities = useMemo(() => facilities.filter(f => match([f.name, f.facility_type, f.address])), [facilities, search.facilities])
  const filteredProviders = useMemo(() => providers.filter(p => match([p.name, p.provider_type, p.primary_speciality_name, p.facility_name, p.registration_identifier])), [providers, search.providers])

  function openAdd() {
    if (tab === 'families') { setFamilyForm({ name: '' }); setAddFamily(true) }
    if (tab === 'members') { setMemberForm({ legal_name: '', preferred_name: '', date_of_birth: '', blood_group: '', status: 'active', linked_user_id: '' }); setAddMember(true) }
    if (tab === 'specialities') { setSpecForm({ name: '', description: '', is_active: true }); setAddSpec(true) }
    if (tab === 'categories') { setCatForm({ name: '', code: '', description: '', is_active: true }); setAddCat(true) }
    if (tab === 'facilities') { setFacForm({ name: '', facility_type: 'hospital', address: '', is_active: true }); setAddFac(true) }
    if (tab === 'providers') { setProvForm({ name: '', provider_type: 'doctor', primary_speciality_id: '', facility_id: '', registration_identifier: '', phone: '', email: '', is_active: true }); setAddProv(true) }
  }

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Master Data</h2>
          <button className={`${btnSecondary} h-10 w-10 shrink-0 !px-0`} title="Refresh" aria-label="Refresh" onClick={() => s.run('refresh-master', async () => { await s.refreshFamilies(); if (s.familyId) await s.refreshFamilyData(s.familyId); await refreshAll() })}>
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch]">
          <div className="flex min-w-max gap-2 border-b border-border pb-3">
            {tabs.map(t => (
              <button key={t.key} className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${tab===t.key ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted/50 text-foreground hover:bg-muted'}`} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </div>
        </div>

        {tab === 'families' && (
          <>
            <TabHeader
              title="Families"
              subtitle=""
              search={search.families}
              onSearch={setTabSearch}
              onAdd={openAdd}
              meta={<>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{s.families.length} families</span>
                {s.selectedFamily && <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{s.selectedFamily.name}</span>}
              </>}
            />
            <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">{filteredFamilies.map(f => (
              <Row key={f.id} onClick={() => { setFamilyForm({ name: f.name || '' }); setEditFamily(f) }}>
                <div className="flex items-center justify-between gap-2"><p className="font-medium">{f.name}</p>{s.familyId === f.id && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs">Selected</span>}</div>
                <p className={`${mutedText} mt-1 text-xs`}>ID: {f.id}</p>
              </Row>
            ))}{filteredFamilies.length === 0 && <li className={`${mutedText} py-2`}>No families found.</li>}</ul>

            <Modal open={addFamily} title="Add family" onClose={() => setAddFamily(false)}>
              <div className="space-y-3">
                <Field label="Family name"><input className={inputCls} value={familyForm.name} onChange={e => setFamilyForm({ name: e.target.value })} /></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setAddFamily(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-family', async () => {
                    if (!familyForm.name.trim()) throw new Error('Family name is required')
                    const r = await api.createFamily(familyForm.name.trim(), s.userId || undefined)
                    setAddFamily(false); await s.refreshFamilies(); if (r?.data?.id) s.setFamilyId(r.data.id); s.setNotice('Family created')
                  })}>Save</button>
                </div>
              </div>
            </Modal>
            <Modal open={!!editFamily} title="Family details" onClose={() => setEditFamily(null)}>
              {editFamily && <div className="space-y-3">
                <Field label="Family name"><input className={inputCls} value={familyForm.name} onChange={e => setFamilyForm({ name: e.target.value })} /></Field>
                <p className={`${mutedText} text-xs`}>ID: {editFamily.id}</p>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button className={btnSecondary} onClick={() => { s.setFamilyId(editFamily.id); s.setSelectedPatientId(''); s.setSelectedCaseId(''); s.setNotice('Family selected') }}>Set as selected</button>
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-family', async () => {
                    if (!window.confirm('Delete this family? This will remove it from the app.')) return
                    await api.deleteFamily(editFamily.id, s.userId || undefined)
                    if (s.familyId === editFamily.id) { s.setFamilyId(''); s.setSelectedPatientId(''); s.setSelectedCaseId('') }
                    setEditFamily(null); s.setNotice('Family deleted'); await s.refreshFamilies(); await refreshAll()
                  })}>Delete</button>
                  <button className={btnPrimary} onClick={() => s.run('update-family', async () => {
                    if (!familyForm.name.trim()) throw new Error('Family name is required')
                    await api.updateFamily(editFamily.id, { name: familyForm.name.trim() }, s.userId || undefined)
                    await s.refreshFamilies(); s.setNotice('Family updated'); setEditFamily(null)
                  })}>Save changes</button>
                </div>
              </div>}
            </Modal>
          </>
        )}

        {tab === 'members' && (
          <>
            <TabHeader title="Members" subtitle="" search={search.members} onSearch={setTabSearch} onAdd={openAdd} addDisabled={!s.familyId} />
            {!s.familyId ? null : (
              <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">{filteredMembers.map(p => (
                <Row key={p.id} onClick={() => { s.setSelectedPatientId(p.id); setMemberForm({ legal_name: p.legal_name || '', preferred_name: p.preferred_name || '', date_of_birth: (p.date_of_birth || '').slice(0,10), blood_group: p.blood_group || '', status: p.status || 'active', linked_user_id: p.linked_user_id || '' }); setEditMember(p) }}>
                  <div className="flex items-center justify-between gap-2"><p className="font-medium">{p.preferred_name || p.legal_name}</p><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{p.status}</span></div>
                  <p className={`${mutedText} mt-1`}>DOB: {p.date_of_birth ? String(p.date_of_birth).slice(0,10) : '—'} · Blood: {p.blood_group || '—'}</p>
                  {s.selectedPatientId === p.id && <p className="mt-1 text-xs text-primary">Selected member</p>}
                </Row>
              ))}{filteredMembers.length === 0 && <li className={`${mutedText} py-2`}>No members found.</li>}</ul>
            )}

            <Modal open={addMember} title="Add member" onClose={() => setAddMember(false)}>
              <div className="space-y-3">
                <Field label="Legal name"><input className={inputCls} value={memberForm.legal_name} onChange={e => setMemberForm(st => ({ ...st, legal_name: e.target.value }))} /></Field>
                <Field label="Preferred name"><input className={inputCls} value={memberForm.preferred_name} onChange={e => setMemberForm(st => ({ ...st, preferred_name: e.target.value }))} /></Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Date of birth"><DatePicker value={memberForm.date_of_birth} onChange={v => setMemberForm(st => ({ ...st, date_of_birth: v }))} /></Field>
                  <Field label="Blood group"><select className={inputCls} value={memberForm.blood_group} onChange={e => setMemberForm(st => ({ ...st, blood_group: e.target.value }))}><option value="">Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => <option key={v}>{v}</option>)}</select></Field>
                </div>
                <Field label="Status"><select className={inputCls} value={memberForm.status} onChange={e => setMemberForm(st => ({ ...st, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option><option>inactive</option></select></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setAddMember(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-member', async () => {
                    if (!memberForm.legal_name.trim()) throw new Error('Legal name is required')
                    const r = await api.createPatient(s.familyId, { ...memberForm, linked_user_id: memberForm.linked_user_id || null }, s.userId || undefined)
                    setAddMember(false); s.setNotice('Member added'); await s.refreshFamilyData(); if (r?.data?.id) s.setSelectedPatientId(r.data.id)
                  })}>Save</button>
                </div>
              </div>
            </Modal>
            <Modal open={!!editMember} title="Member details" onClose={() => setEditMember(null)} wide>
              {editMember && <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Legal name"><input className={inputCls} value={memberForm.legal_name} onChange={e => setMemberForm(st => ({ ...st, legal_name: e.target.value }))} /></Field>
                  <Field label="Preferred name"><input className={inputCls} value={memberForm.preferred_name} onChange={e => setMemberForm(st => ({ ...st, preferred_name: e.target.value }))} /></Field>
                  <Field label="Date of birth"><DatePicker value={memberForm.date_of_birth} onChange={v => setMemberForm(st => ({ ...st, date_of_birth: v }))} /></Field>
                  <Field label="Blood group"><select className={inputCls} value={memberForm.blood_group} onChange={e => setMemberForm(st => ({ ...st, blood_group: e.target.value }))}><option value="">Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => <option key={v}>{v}</option>)}</select></Field>
                  <Field label="Status"><select className={inputCls} value={memberForm.status} onChange={e => setMemberForm(st => ({ ...st, status: e.target.value }))}><option>active</option><option>monitoring</option><option>resolved</option><option>closed</option><option>inactive</option></select></Field>
                  <Field label="Linked user ID (optional)"><input className={inputCls} value={memberForm.linked_user_id} onChange={e => setMemberForm(st => ({ ...st, linked_user_id: e.target.value }))} /></Field>
                </div>
                <p className={`${mutedText} text-xs`}>ID: {editMember.id}</p>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button className={btnSecondary} onClick={() => { s.setSelectedPatientId(editMember.id); s.setNotice('Member selected') }}>Set as selected</button>
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-member', async () => {
                    if (!window.confirm('Delete this member?')) return
                    await api.deletePatient(s.familyId, editMember.id, s.userId || undefined)
                    if (s.selectedPatientId === editMember.id) { s.setSelectedPatientId(''); s.setSelectedCaseId('') }
                    setEditMember(null); s.setNotice('Member deleted'); await s.refreshFamilyData(); await refreshAll()
                  })}>Delete</button>
                  <button className={btnPrimary} onClick={() => s.run('update-member', async () => {
                    if (!memberForm.legal_name.trim()) throw new Error('Legal name is required')
                    await api.updatePatient(s.familyId, editMember.id, { ...memberForm, linked_user_id: memberForm.linked_user_id || null }, s.userId || undefined)
                    s.setNotice('Member updated'); await s.refreshFamilyData(); await s.refreshPatientDetails(); setEditMember(null)
                  })}>Save changes</button>
                </div>
              </div>}
            </Modal>
          </>
        )}

        {tab === 'specialities' && (
          <>
            <TabHeader title="Specialities" subtitle="" search={search.specialities} onSearch={setTabSearch} onAdd={openAdd} />
            <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">{filteredSpecialities.map(sp => (
              <Row key={sp.id} onClick={() => { setSpecForm({ name: sp.name || '', description: sp.description || '', is_active: sp.is_active !== false }); setEditSpec(sp) }}>
                <div className="flex items-center justify-between gap-2"><p className="font-medium">{sp.name} {!sp.is_active && <span className="text-xs text-muted-foreground">(inactive)</span>}</p><span className={mutedText}>{sp.code || '—'}</span></div>
                {sp.description && <p className={`${mutedText} mt-1`}>{sp.description}</p>}
              </Row>
            ))}{filteredSpecialities.length === 0 && <li className={`${mutedText} py-2`}>No specialities found.</li>}</ul>

            <Modal open={addSpec} title="Add speciality" onClose={() => setAddSpec(false)}>
              <div className="space-y-3">
                <Field label="Name"><input className={inputCls} value={specForm.name} onChange={e => setSpecForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Description"><input className={inputCls} value={specForm.description} onChange={e => setSpecForm(v => ({ ...v, description: e.target.value }))} /></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setAddSpec(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-speciality', async () => {
                    if (!specForm.name.trim()) throw new Error('Name is required')
                    await api.createSpeciality({ name: specForm.name.trim(), description: specForm.description.trim() || undefined }, s.familyId || undefined, s.userId || undefined)
                    setAddSpec(false); s.setNotice('Speciality saved'); await refreshAll()
                  })}>Save</button>
                </div>
              </div>
            </Modal>
            <Modal open={!!editSpec} title="Speciality details" onClose={() => setEditSpec(null)}>
              {editSpec && <div className="space-y-3">
                <Field label="Name"><input className={inputCls} value={specForm.name} onChange={e => setSpecForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Description"><input className={inputCls} value={specForm.description} onChange={e => setSpecForm(v => ({ ...v, description: e.target.value }))} /></Field>
                <p className={mutedText}>Code: {editSpec.code || '—'} (auto-generated)</p>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
                  {editSpec.is_active ? (
                    <button className={btnSecondary} onClick={() => s.run('deactivate-spec', async () => { await api.deactivateSpeciality(editSpec.id, s.familyId || undefined, s.userId || undefined); s.setNotice('Speciality deactivated'); setEditSpec(null); await refreshAll() })}>Deactivate</button>
                  ) : (
                    <button className={btnSecondary} onClick={() => s.run('activate-spec', async () => { await api.updateSpeciality(editSpec.id, { is_active: true }, s.familyId || undefined, s.userId || undefined); s.setNotice('Speciality activated'); setEditSpec(null); await refreshAll() })}>Activate</button>
                  )}
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-spec', async () => {
                    if (!window.confirm('Delete this speciality?')) return
                    await api.deleteSpeciality(editSpec.id, s.familyId || undefined, s.userId || undefined)
                    setEditSpec(null); s.setNotice('Speciality deleted'); await refreshAll()
                  })}>Delete</button>
                  <button className={btnPrimary} onClick={() => s.run('update-spec', async () => {
                    if (!specForm.name.trim()) throw new Error('Name is required')
                    await api.updateSpeciality(editSpec.id, { name: specForm.name.trim(), description: specForm.description || null }, s.familyId || undefined, s.userId || undefined)
                    s.setNotice('Speciality updated'); setEditSpec(null); await refreshAll()
                  })}>Save changes</button>
                </div>
              </div>}
            </Modal>
          </>
        )}

        {tab === 'categories' && (
          <>
            <TabHeader title="Document Categories" subtitle="" search={search.categories} onSearch={setTabSearch} onAdd={openAdd} />
            <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">{filteredCategories.map(c => (
              <Row key={c.id} onClick={() => { setCatForm({ name: c.name || '', code: c.code || '', description: c.description || '', is_active: c.is_active !== false }); setEditCat(c) }}>
                <div className="flex items-center justify-between gap-2"><p className="font-medium">{c.name} {!c.is_active && <span className="text-xs text-muted-foreground">(inactive)</span>}</p><span className={mutedText}>{c.code || '—'}</span></div>
                {c.description && <p className={`${mutedText} mt-1`}>{c.description}</p>}
              </Row>
            ))}{filteredCategories.length === 0 && <li className={`${mutedText} py-2`}>No categories found.</li>}</ul>

            <Modal open={addCat} title="Add document category" onClose={() => setAddCat(false)}>
              <div className="space-y-3">
                <Field label="Name"><input className={inputCls} value={catForm.name} onChange={e => setCatForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Code"><input className={inputCls} value={catForm.code} onChange={e => setCatForm(v => ({ ...v, code: e.target.value }))} /></Field>
                <Field label="Description"><input className={inputCls} value={catForm.description} onChange={e => setCatForm(v => ({ ...v, description: e.target.value }))} /></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setAddCat(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-cat', async () => {
                    if (!catForm.name.trim()) throw new Error('Name is required')
                    await api.createDocumentCategory({ name: catForm.name, code: catForm.code, description: catForm.description }, s.familyId || undefined, s.userId || undefined)
                    setAddCat(false); s.setNotice('Category saved'); await refreshAll()
                  })}>Save</button>
                </div>
              </div>
            </Modal>
            <Modal open={!!editCat} title="Document category details" onClose={() => setEditCat(null)}>
              {editCat && <div className="space-y-3">
                <Field label="Name"><input className={inputCls} value={catForm.name} onChange={e => setCatForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Code"><input className={inputCls} value={catForm.code} onChange={e => setCatForm(v => ({ ...v, code: e.target.value }))} /></Field>
                <Field label="Description"><input className={inputCls} value={catForm.description} onChange={e => setCatForm(v => ({ ...v, description: e.target.value }))} /></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
                  {editCat.is_active ? (
                    <button className={btnSecondary} onClick={() => s.run('deactivate-cat', async () => { await api.updateDocumentCategory(editCat.id, { is_active: false }, s.familyId || undefined, s.userId || undefined); s.setNotice('Category deactivated'); setEditCat(null); await refreshAll() })}>Deactivate</button>
                  ) : (
                    <button className={btnSecondary} onClick={() => s.run('activate-cat', async () => { await api.updateDocumentCategory(editCat.id, { is_active: true }, s.familyId || undefined, s.userId || undefined); s.setNotice('Category activated'); setEditCat(null); await refreshAll() })}>Activate</button>
                  )}
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-cat', async () => {
                    if (!window.confirm('Delete this document category?')) return
                    await api.deleteDocumentCategory(editCat.id, s.familyId || undefined, s.userId || undefined)
                    setEditCat(null); s.setNotice('Category deleted'); await refreshAll()
                  })}>Delete</button>
                  <button className={btnPrimary} onClick={() => s.run('update-cat', async () => {
                    if (!catForm.name.trim()) throw new Error('Name is required')
                    await api.updateDocumentCategory(editCat.id, { name: catForm.name, code: catForm.code, description: catForm.description }, s.familyId || undefined, s.userId || undefined)
                    s.setNotice('Category updated'); setEditCat(null); await refreshAll()
                  })}>Save changes</button>
                </div>
              </div>}
            </Modal>
          </>
        )}

        {tab === 'facilities' && (
          <>
            <TabHeader title="Facilities / Hospitals" subtitle="" search={search.facilities} onSearch={setTabSearch} onAdd={openAdd} />
            <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">{filteredFacilities.map(f => (
              <Row key={f.id} onClick={() => { setFacForm({ name: f.name || '', facility_type: f.facility_type || 'hospital', address: f.address || '', is_active: f.is_active !== false }); setEditFac(f) }}>
                <div className="flex items-center justify-between gap-2"><p className="font-medium">{f.name} {f.is_active === false && <span className="text-xs text-muted-foreground">(inactive)</span>}</p><span className={mutedText}>{f.facility_type}</span></div>
                {f.address && <p className={`${mutedText} mt-1`}>{f.address}</p>}
              </Row>
            ))}{filteredFacilities.length === 0 && <li className={`${mutedText} py-2`}>No facilities found.</li>}</ul>

            <Modal open={addFac} title="Add facility / hospital" onClose={() => setAddFac(false)}>
              <div className="space-y-3">
                <Field label="Name"><input className={inputCls} value={facForm.name} onChange={e => setFacForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Type"><select className={inputCls} value={facForm.facility_type} onChange={e => setFacForm(v => ({ ...v, facility_type: e.target.value }))}><option>hospital</option><option>clinic</option><option>laboratory</option><option>imaging_centre</option><option>pharmacy</option><option>other</option></select></Field>
                <Field label="Address"><input className={inputCls} value={facForm.address} onChange={e => setFacForm(v => ({ ...v, address: e.target.value }))} /></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setAddFac(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-fac', async () => {
                    if (!facForm.name.trim()) throw new Error('Name is required')
                    await api.createFacility({ name: facForm.name, facility_type: facForm.facility_type, address: facForm.address }, s.familyId || undefined, s.userId || undefined)
                    setAddFac(false); s.setNotice('Facility saved'); await refreshAll()
                  })}>Save</button>
                </div>
              </div>
            </Modal>
            <Modal open={!!editFac} title="Facility details" onClose={() => setEditFac(null)}>
              {editFac && <div className="space-y-3">
                <Field label="Name"><input className={inputCls} value={facForm.name} onChange={e => setFacForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Type"><select className={inputCls} value={facForm.facility_type} onChange={e => setFacForm(v => ({ ...v, facility_type: e.target.value }))}><option>hospital</option><option>clinic</option><option>laboratory</option><option>imaging_centre</option><option>pharmacy</option><option>other</option></select></Field>
                <Field label="Address"><input className={inputCls} value={facForm.address} onChange={e => setFacForm(v => ({ ...v, address: e.target.value }))} /></Field>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button className={btnSecondary} onClick={() => s.run('toggle-fac', async () => { await api.updateFacility(editFac.id, { is_active: !editFac.is_active }, s.familyId || undefined, s.userId || undefined); s.setNotice(editFac.is_active ? 'Facility deactivated' : 'Facility activated'); setEditFac(null); await refreshAll() })}>{editFac.is_active === false ? 'Activate' : 'Deactivate'}</button>
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-fac', async () => {
                    if (!window.confirm('Delete this facility/hospital?')) return
                    await api.deleteFacility(editFac.id, s.familyId || undefined, s.userId || undefined)
                    setEditFac(null); s.setNotice('Facility deleted'); await refreshAll()
                  })}>Delete</button>
                  <button className={btnPrimary} onClick={() => s.run('update-fac', async () => {
                    if (!facForm.name.trim()) throw new Error('Name is required')
                    await api.updateFacility(editFac.id, { name: facForm.name, facility_type: facForm.facility_type, address: facForm.address }, s.familyId || undefined, s.userId || undefined)
                    s.setNotice('Facility updated'); setEditFac(null); await refreshAll()
                  })}>Save changes</button>
                </div>
              </div>}
            </Modal>
          </>
        )}

        {tab === 'providers' && (
          <>
            <TabHeader title="Doctors" subtitle="" search={search.providers} onSearch={setTabSearch} onAdd={openAdd} />
            <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2 xl:grid-cols-3">{filteredProviders.map(p => (
              <Row key={p.id} onClick={() => { setProvForm({ name: p.name || '', provider_type: p.provider_type || 'doctor', primary_speciality_id: p.primary_speciality_id || '', facility_id: p.facility_id || '', registration_identifier: p.registration_identifier || '', phone: p.phone || '', email: p.email || '', is_active: p.is_active !== false }); setEditProv(p) }}>
                <div className="flex items-center justify-between gap-2"><p className="font-medium">{p.name} {p.is_active === false && <span className="text-xs text-muted-foreground">(inactive)</span>}</p><span className={`text-xs rounded-full px-2 py-0.5 ${p.is_active ? 'bg-primary/10 text-foreground' : 'bg-muted text-muted-foreground'}`}>{p.is_active ? 'active' : 'inactive'}</span></div>
                <p className={`${mutedText} mt-1`}>{p.provider_type} · {p.primary_speciality_name || 'No speciality'}{p.facility_name ? ` · ${p.facility_name}` : ''}</p>
                {p.registration_identifier ? <p className={`${mutedText} mt-1`}>Reg: {p.registration_identifier}</p> : null}
              </Row>
            ))}{filteredProviders.length === 0 && <li className={`${mutedText} py-2`}>No doctors found.</li>}</ul>

            <Modal open={addProv} title="Add doctor" onClose={() => setAddProv(false)} wide>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Name"><input className={inputCls} value={provForm.name} onChange={e => setProvForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Type"><select className={inputCls} value={provForm.provider_type} onChange={e => setProvForm(v => ({ ...v, provider_type: e.target.value }))}><option>doctor</option><option>nurse</option><option>laboratory</option><option>imaging_centre</option><option>hospital</option><option>clinic</option><option>pharmacy</option><option>other</option></select></Field>
                <Field label="Primary speciality"><select className={inputCls} value={provForm.primary_speciality_id} onChange={e => setProvForm(v => ({ ...v, primary_speciality_id: e.target.value }))}><option value="">None</option>{specialities.filter(sp => sp.is_active !== false).map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select></Field>
                <Field label="Hospital / facility"><select className={inputCls} value={provForm.facility_id} onChange={e => setProvForm(v => ({ ...v, facility_id: e.target.value }))}><option value="">None</option>{facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
                <Field label="Registration ID"><input className={inputCls} value={provForm.registration_identifier} onChange={e => setProvForm(v => ({ ...v, registration_identifier: e.target.value }))} /></Field>
                <Field label="Phone"><input className={inputCls} value={provForm.phone} onChange={e => setProvForm(v => ({ ...v, phone: e.target.value }))} /></Field>
                <div className="sm:col-span-2 flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button className={btnSecondary} onClick={() => setAddProv(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={() => s.run('create-prov', async () => {
                    if (!provForm.name.trim()) throw new Error('Name is required')
                    await api.createProvider({ ...provForm, speciality_ids: provForm.primary_speciality_id ? [provForm.primary_speciality_id] : [] }, s.familyId || undefined, s.userId || undefined)
                    setAddProv(false); s.setNotice('Doctor saved'); await refreshAll()
                  })}>Save</button>
                </div>
              </div>
            </Modal>
            <Modal open={!!editProv} title="Doctor details" onClose={() => setEditProv(null)} wide>
              {editProv && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Name"><input className={inputCls} value={provForm.name} onChange={e => setProvForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Type"><select className={inputCls} value={provForm.provider_type} onChange={e => setProvForm(v => ({ ...v, provider_type: e.target.value }))}><option>doctor</option><option>nurse</option><option>laboratory</option><option>imaging_centre</option><option>hospital</option><option>clinic</option><option>pharmacy</option><option>other</option></select></Field>
                <Field label="Primary speciality"><select className={inputCls} value={provForm.primary_speciality_id} onChange={e => setProvForm(v => ({ ...v, primary_speciality_id: e.target.value }))}><option value="">None</option>{specialities.filter(sp => sp.is_active !== false).map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select></Field>
                <Field label="Hospital / facility"><select className={inputCls} value={provForm.facility_id} onChange={e => setProvForm(v => ({ ...v, facility_id: e.target.value }))}><option value="">None</option>{facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
                <Field label="Registration ID"><input className={inputCls} value={provForm.registration_identifier} onChange={e => setProvForm(v => ({ ...v, registration_identifier: e.target.value }))} /></Field>
                <Field label="Phone"><input className={inputCls} value={provForm.phone} onChange={e => setProvForm(v => ({ ...v, phone: e.target.value }))} /></Field>
                <div className="sm:col-span-2"><p className={mutedText}>Status: {editProv.is_active ? 'Active' : 'Inactive'}{editProv.possible_duplicate_count > 0 ? ` · Possible duplicates: ${editProv.possible_duplicate_count}` : ''}</p></div>
                <div className="sm:col-span-2 flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button className={btnSecondary} onClick={() => s.run('toggle-prov', async () => { await api.updateProvider(editProv.id, { is_active: !editProv.is_active }, s.familyId || undefined, s.userId || undefined); s.setNotice(editProv.is_active ? 'Doctor deactivated' : 'Doctor activated'); setEditProv(null); await refreshAll() })}>{editProv.is_active ? 'Deactivate' : 'Activate'}</button>
                  <button className="inline-flex h-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive hover:bg-destructive/20" onClick={() => s.run('delete-prov', async () => {
                    if (!window.confirm('Delete this doctor?')) return
                    await api.deleteProvider(editProv.id, s.familyId || undefined, s.userId || undefined)
                    setEditProv(null); s.setNotice('Doctor deleted'); await refreshAll()
                  })}>Delete</button>
                  <button className={btnPrimary} onClick={() => s.run('update-prov', async () => {
                    if (!provForm.name.trim()) throw new Error('Name is required')
                    await api.updateProvider(editProv.id, { ...provForm, speciality_ids: provForm.primary_speciality_id ? [provForm.primary_speciality_id] : [] }, s.familyId || undefined, s.userId || undefined)
                    s.setNotice('Doctor updated'); setEditProv(null); await refreshAll()
                  })}>Save changes</button>
                </div>
              </div>}
            </Modal>
          </>
        )}
      </section>
    </div>
  )
}
