import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Field, btnPrimary, btnSecondary, inputCls, mutedText, useAppState } from '@/modules/AppState'

export function ContextBar() {
  const s = useAppState()
  const [newFamily, setNewFamily] = useState('')
  const [newMember, setNewMember] = useState({ legal_name: '', preferred_name: '', date_of_birth: '' })
  const [showQuick, setShowQuick] = useState(false)

  useEffect(() => { if (!s.families.length && !s.loading) s.run('families', s.refreshFamilies) }, [])

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_auto] xl:items-end">
        <Field label="Family">
          <select className={inputCls} value={s.familyId} onChange={e => { s.setFamilyId(e.target.value); s.setSelectedPatientId('') }}>
            <option value="">Select family</option>
            {s.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </Field>
        <Field label="Member (patient)">
          <select className={inputCls} value={s.selectedPatientId} onChange={e => s.setSelectedPatientId(e.target.value)} disabled={!s.familyId}>
            <option value="">{s.familyId ? 'Select member' : 'Select family first'}</option>
            {s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
          </select>
        </Field>
        <div className="flex flex-wrap gap-2">
          <button className={btnSecondary} onClick={() => s.run('families', s.refreshFamilies)}>Refresh</button>
          <button className={btnPrimary} onClick={() => setShowQuick(v => !v)}>{showQuick ? 'Close' : 'Quick add'}</button>
        </div>
      </div>
      <p className={`${mutedText} mt-2`}>Every family member is treated as a patient record. Select a family and member to work across modules.</p>
      {showQuick && (
        <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-3 lg:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-medium">New family</p>
            <div className="flex gap-2"><input className={inputCls} value={newFamily} onChange={e => setNewFamily(e.target.value)} placeholder="Family name" /><button className={btnPrimary} onClick={() => s.run('create-family', async () => { if (!newFamily.trim()) throw new Error('Family name required'); const r = await api.createFamily(newFamily.trim(), s.userId || undefined); setNewFamily(''); await s.refreshFamilies(); if (r?.data?.id) s.setFamilyId(r.data.id); s.setNotice('Family created') })}>Create</button></div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">New member (patient)</p>
            {!s.familyId ? <p className={mutedText}>Select a family first.</p> : (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input className={inputCls} value={newMember.legal_name} onChange={e => setNewMember(v => ({ ...v, legal_name: e.target.value }))} placeholder="Legal name *" />
                  <input className={inputCls} value={newMember.preferred_name} onChange={e => setNewMember(v => ({ ...v, preferred_name: e.target.value }))} placeholder="Preferred name" />
                  <input type="date" className={inputCls} value={newMember.date_of_birth} onChange={e => setNewMember(v => ({ ...v, date_of_birth: e.target.value }))} />
                </div>
                <button className={btnPrimary} onClick={() => s.run('create-member', async () => { if (!newMember.legal_name.trim()) throw new Error('Legal name required'); const r = await api.createPatient(s.familyId, { legal_name: newMember.legal_name, preferred_name: newMember.preferred_name || null, date_of_birth: newMember.date_of_birth || null, status: 'active' }, s.userId || undefined); setNewMember({ legal_name: '', preferred_name: '', date_of_birth: '' }); await s.refreshFamilyData(s.familyId); if (r?.data?.id) s.setSelectedPatientId(r.data.id); s.setNotice('Member added') })}>Add member</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
