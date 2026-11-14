import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, cardCls, inputCls, mutedText, useAppState } from '@/modules/AppState'

type Tab = 'specialities' | 'categories' | 'tags' | 'facilities' | 'providers'

export function MasterDataModule() {
  const s = useAppState()
  const [tab, setTab] = useState<Tab>('specialities')
  const [specialities, setSpecialities] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [tags, setTags] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  const [facilities, setFacilities] = useState<any[]>([])

  const [specForm, setSpecForm] = useState({ name: '', code: '', aliases: '', description: '', display_order: '100' })
  const [catForm, setCatForm] = useState({ name: '', code: '', description: '' })
  const [tagForm, setTagForm] = useState({ name: '', tag_type: 'general', description: '' })
  const [facForm, setFacForm] = useState({ name: '', facility_type: 'hospital', address: '' })
  const [provForm, setProvForm] = useState({ name: '', provider_type: 'doctor', primary_speciality_id: '', facility_id: '', registration_identifier: '', phone: '', email: '' })
  const [provQuery, setProvQuery] = useState('')

  async function refreshAll() {
    const [sp, dc, tg, pr, fa] = await Promise.all([
      api.listSpecialities({}, s.familyId || undefined, s.userId || undefined),
      api.listDocumentCategories(s.familyId || undefined, s.userId || undefined),
      api.listTags(s.familyId || undefined, s.userId || undefined),
      api.listProviders(provQuery ? { q: provQuery } : {}, s.familyId || undefined, s.userId || undefined),
      api.listFacilities(s.familyId || undefined, s.userId || undefined),
    ])
    setSpecialities(sp.data || []); setCategories(dc.data || []); setTags(tg.data || []); setProviders(pr.data || []); setFacilities(fa.data || [])
  }

  useEffect(() => { s.run('master-data', refreshAll) }, [s.userId, s.familyId])

  const tabs: { key: Tab; label: string }[] = [
    { key: 'specialities', label: 'Specialities' },
    { key: 'categories', label: 'Document Categories' },
    { key: 'tags', label: 'Tags' },
    { key: 'facilities', label: 'Facilities / Hospitals' },
    { key: 'providers', label: 'Providers' },
  ]

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Master Data</h2>
            <p className={mutedText}>Maintain reference/master data in one place (specialities, document categories, tags, facilities/hospitals, providers). Deactivation preserves references.</p>
          </div>
          <button className={btnSecondary} onClick={() => s.run('refresh-master', refreshAll)}>Refresh</button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-b border-border pb-3">
          {tabs.map(t => (
            <button key={t.key} className={`rounded-xl px-3 py-2 text-sm font-medium transition ${tab===t.key ? 'bg-primary text-primary-foreground' : 'bg-muted/50 text-foreground hover:bg-muted'}`} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>

        {tab === 'specialities' && (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
            <div className="space-y-2 rounded-xl border border-border p-4">
              <h3 className="font-medium">Add speciality</h3>
              <Field label="Name"><input className={inputCls} value={specForm.name} onChange={e => setSpecForm(v => ({ ...v, name: e.target.value }))} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Code"><input className={inputCls} value={specForm.code} onChange={e => setSpecForm(v => ({ ...v, code: e.target.value }))} /></Field>
                <Field label="Order"><input className={inputCls} value={specForm.display_order} onChange={e => setSpecForm(v => ({ ...v, display_order: e.target.value }))} /></Field>
              </div>
              <Field label="Aliases (comma-separated)"><input className={inputCls} value={specForm.aliases} onChange={e => setSpecForm(v => ({ ...v, aliases: e.target.value }))} /></Field>
              <Field label="Description"><input className={inputCls} value={specForm.description} onChange={e => setSpecForm(v => ({ ...v, description: e.target.value }))} /></Field>
              <button className={btnPrimary} onClick={() => s.run('create-speciality', async () => { await api.createSpeciality({ ...specForm, display_order: Number(specForm.display_order || 100), aliases: specForm.aliases }, s.familyId || undefined, s.userId || undefined); setSpecForm({ name: '', code: '', aliases: '', description: '', display_order: '100' }); s.setNotice('Speciality saved'); await refreshAll() })}>Add speciality</button>
            </div>
            <ul className="space-y-2 text-sm">
              {specialities.map(sp => (
                <li key={sp.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-2"><div><p className="font-medium">{sp.name} {!sp.is_active && <span className="text-xs text-muted-foreground">(inactive)</span>}</p><p className={mutedText}>{sp.code || '—'} · order {sp.display_order} {sp.aliases?.length ? `· aliases: ${sp.aliases.join(', ')}` : ''}</p>{sp.description && <p className={mutedText}>{sp.description}</p>}</div>{sp.is_active && <button className={btnSecondary} onClick={() => s.run('deactivate-spec', async () => { await api.deactivateSpeciality(sp.id, s.familyId || undefined, s.userId || undefined); await refreshAll() })}>Deactivate</button>}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === 'categories' && (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
            <div className="space-y-2 rounded-xl border border-border p-4">
              <h3 className="font-medium">Add document category</h3>
              <Field label="Name"><input className={inputCls} value={catForm.name} onChange={e => setCatForm(v => ({ ...v, name: e.target.value }))} /></Field>
              <Field label="Code"><input className={inputCls} value={catForm.code} onChange={e => setCatForm(v => ({ ...v, code: e.target.value }))} /></Field>
              <Field label="Description"><input className={inputCls} value={catForm.description} onChange={e => setCatForm(v => ({ ...v, description: e.target.value }))} /></Field>
              <button className={btnPrimary} onClick={() => s.run('create-cat', async () => { await api.createDocumentCategory(catForm, s.familyId || undefined, s.userId || undefined); setCatForm({ name: '', code: '', description: '' }); await refreshAll() })}>Add category</button>
            </div>
            <ul className="space-y-2 text-sm">{categories.map(c => <li key={c.id} className="rounded-xl border border-border p-3 flex items-center justify-between"><span><span className="font-medium">{c.name}</span> <span className={mutedText}>({c.code || '—'}) {!c.is_active ? '· inactive' : ''}</span></span>{c.is_active && <button className={btnSecondary} onClick={() => s.run('upd-cat', async () => { await api.updateDocumentCategory(c.id, { is_active: false }, s.familyId || undefined, s.userId || undefined); await refreshAll() })}>Deactivate</button>}</li>)}</ul>
          </div>
        )}

        {tab === 'tags' && (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
            <div className="space-y-2 rounded-xl border border-border p-4">
              <h3 className="font-medium">Add tag</h3>
              <Field label="Name"><input className={inputCls} value={tagForm.name} onChange={e => setTagForm(v => ({ ...v, name: e.target.value }))} /></Field>
              <Field label="Type"><input className={inputCls} value={tagForm.tag_type} onChange={e => setTagForm(v => ({ ...v, tag_type: e.target.value }))} placeholder="general / priority / etc." /></Field>
              <Field label="Description"><input className={inputCls} value={tagForm.description} onChange={e => setTagForm(v => ({ ...v, description: e.target.value }))} /></Field>
              <button className={btnPrimary} onClick={() => s.run('create-tag', async () => { await api.createTag(tagForm, s.familyId || undefined, s.userId || undefined); setTagForm({ name: '', tag_type: 'general', description: '' }); await refreshAll() })}>Add tag</button>
            </div>
            <ul className="space-y-2 text-sm">{tags.map(t => <li key={t.id} className="rounded-xl border border-border p-3 flex items-center justify-between"><span><span className="font-medium">{t.name}</span> <span className={mutedText}>({t.tag_type}) {!t.is_active ? '· inactive' : ''}</span></span>{t.is_active && <button className={btnSecondary} onClick={() => s.run('upd-tag', async () => { await api.updateTag(t.id, { is_active: false }, s.familyId || undefined, s.userId || undefined); await refreshAll() })}>Deactivate</button>}</li>)}</ul>
          </div>
        )}

        {tab === 'facilities' && (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
            <div className="space-y-2 rounded-xl border border-border p-4">
              <h3 className="font-medium">Add facility / hospital</h3>
              <Field label="Name"><input className={inputCls} value={facForm.name} onChange={e => setFacForm(v => ({ ...v, name: e.target.value }))} /></Field>
              <Field label="Type"><select className={inputCls} value={facForm.facility_type} onChange={e => setFacForm(v => ({ ...v, facility_type: e.target.value }))}><option>hospital</option><option>clinic</option><option>laboratory</option><option>imaging_centre</option><option>pharmacy</option><option>other</option></select></Field>
              <Field label="Address"><input className={inputCls} value={facForm.address} onChange={e => setFacForm(v => ({ ...v, address: e.target.value }))} /></Field>
              <button className={btnPrimary} onClick={() => s.run('create-fac', async () => { await api.createFacility(facForm, s.familyId || undefined, s.userId || undefined); setFacForm({ name: '', facility_type: 'hospital', address: '' }); await refreshAll() })}>Add facility</button>
            </div>
            <ul className="space-y-2 text-sm">{facilities.map(f => <li key={f.id} className="rounded-xl border border-border p-3"><span className="font-medium">{f.name}</span> <span className={mutedText}>· {f.facility_type}</span>{f.address ? <div className={mutedText}>{f.address}</div> : null}</li>)}</ul>
          </div>
        )}

        {tab === 'providers' && (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
            <div className="space-y-3 rounded-xl border border-border p-4">
              <h3 className="font-medium">Add / search providers</h3>
              <Field label="Search providers"><input className={inputCls} value={provQuery} onChange={e => setProvQuery(e.target.value)} placeholder="Name or registration" /></Field>
              <div className="flex gap-2"><button className={btnSecondary} onClick={() => s.run('search-prov', refreshAll)}>Search</button></div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="Name"><input className={inputCls} value={provForm.name} onChange={e => setProvForm(v => ({ ...v, name: e.target.value }))} /></Field>
                <Field label="Type"><select className={inputCls} value={provForm.provider_type} onChange={e => setProvForm(v => ({ ...v, provider_type: e.target.value }))}><option>doctor</option><option>nurse</option><option>laboratory</option><option>imaging_centre</option><option>hospital</option><option>clinic</option><option>pharmacy</option><option>other</option></select></Field>
                <Field label="Primary speciality"><select className={inputCls} value={provForm.primary_speciality_id} onChange={e => setProvForm(v => ({ ...v, primary_speciality_id: e.target.value }))}><option value="">None</option>{specialities.filter(sp => sp.is_active !== false).map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select></Field>
                <Field label="Facility"><select className={inputCls} value={provForm.facility_id} onChange={e => setProvForm(v => ({ ...v, facility_id: e.target.value }))}><option value="">None</option>{facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
                <Field label="Registration ID"><input className={inputCls} value={provForm.registration_identifier} onChange={e => setProvForm(v => ({ ...v, registration_identifier: e.target.value }))} /></Field>
                <Field label="Phone"><input className={inputCls} value={provForm.phone} onChange={e => setProvForm(v => ({ ...v, phone: e.target.value }))} /></Field>
              </div>
              <button className={btnPrimary} onClick={() => s.run('create-prov', async () => { await api.createProvider({ ...provForm, speciality_ids: provForm.primary_speciality_id ? [provForm.primary_speciality_id] : [] }, s.familyId || undefined, s.userId || undefined); setProvForm({ name: '', provider_type: 'doctor', primary_speciality_id: '', facility_id: '', registration_identifier: '', phone: '', email: '' }); s.setNotice('Provider saved'); await refreshAll() })}>Add provider</button>
            </div>
            <ul className="space-y-2 text-sm max-h-[560px] overflow-auto pr-1">{providers.map(p => <li key={p.id} className="rounded-xl border border-border p-3"><div className="flex items-start justify-between gap-2"><div><p className="font-medium">{p.name} <span className={mutedText}>· {p.provider_type}</span></p><p className={mutedText}>{p.primary_speciality_name || 'No speciality'} {p.facility_name ? `· ${p.facility_name}` : ''}</p>{p.registration_identifier ? <p className={mutedText}>Reg: {p.registration_identifier}</p> : null}{p.possible_duplicate_count > 0 && <p className="text-xs text-amber-700">Possible duplicates detected ({p.possible_duplicate_count})</p>}</div><span className={`text-xs rounded-full px-2 py-0.5 ${p.is_active ? 'bg-primary/10 text-foreground' : 'bg-muted text-muted-foreground'}`}>{p.is_active ? 'active' : 'inactive'}</span></div></li>)}</ul>
          </div>
        )}
      </section>
    </div>
  )
}
