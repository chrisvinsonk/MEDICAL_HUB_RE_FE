import { useState } from 'react'
import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, inputCls, useAppState } from '@/modules/AppState'

export function FamiliesModule() {
  const s = useAppState()
  const [membershipForm, setMembershipForm] = useState({ user_id: '', role: 'member', status: 'active' })

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-xl font-semibold text-foreground">Family memberships</h2><p className="text-sm text-muted-foreground">Invite/add members and manage roles/status. Admin-only updates enforced with acting user context.</p></div>
          <div className="text-sm text-muted-foreground">Family: <span className="font-medium">{s.selectedFamily?.name || 'None selected'}</span></div>
        </div>
        {!s.familyId ? <p className="mt-4 text-sm text-muted-foreground">Select a family from Dashboard to manage memberships.</p> : (
          <>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="User ID"><input className={inputCls} value={membershipForm.user_id} onChange={e => setMembershipForm(st => ({ ...st, user_id: e.target.value }))} placeholder="User UUID" /></Field>
              <Field label="Role"><select className={inputCls} value={membershipForm.role} onChange={e => setMembershipForm(st => ({ ...st, role: e.target.value }))}><option>owner</option><option>admin</option><option>member</option><option>viewer</option><option>caregiver</option></select></Field>
              <Field label="Status"><select className={inputCls} value={membershipForm.status} onChange={e => setMembershipForm(st => ({ ...st, status: e.target.value }))}><option>active</option><option>invited</option><option>revoked</option><option>suspended</option></select></Field>
            </div>
            <div className="mt-3"><button className={btnPrimary} onClick={() => s.run('membership', async () => { await api.addMembership(s.familyId, membershipForm, s.userId || undefined); setMembershipForm({ user_id: '', role: 'member', status: 'active' }); s.setNotice('Membership saved'); await s.refreshFamilyData() })}>Add / invite member</button></div>
            <div className="mt-5 space-y-2">
              {s.memberships.length === 0 ? <p className="text-sm text-muted-foreground">No memberships loaded.</p> : s.memberships.map(m => (
                <div key={m.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-foreground">{m.username || m.email || m.user_id}</p><p className="truncate text-xs text-muted-foreground">{m.user_id}</p></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select className={`${inputCls} !w-auto`} value={m.role} onChange={e => s.run('role', async () => { await api.updateMembership(s.familyId, m.id, { role: e.target.value }, s.userId || undefined); await s.refreshFamilyData() })}><option>owner</option><option>admin</option><option>member</option><option>viewer</option><option>caregiver</option></select>
                    <select className={`${inputCls} !w-auto`} value={m.status} onChange={e => s.run('role', async () => { await api.updateMembership(s.familyId, m.id, { status: e.target.value }, s.userId || undefined); await s.refreshFamilyData() })}><option>active</option><option>invited</option><option>revoked</option><option>suspended</option></select>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
