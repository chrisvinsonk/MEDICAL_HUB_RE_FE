import { api } from '@/lib/api'
import { Banner, Field, btnPrimary, btnSecondary, inputCls, useAppState } from '@/modules/AppState'
import { useState } from 'react'

export function DashboardModule() {
  const s = useAppState()
  const [newFamilyName, setNewFamilyName] = useState('')
  const activeMemberships = s.memberships.filter(m => m.status === 'active')

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">Workspace overview</h2>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Use the sidebar to navigate modules: families & members, patient profiles, and access/clinical background. Set an acting user ID to apply API-enforced scoping.</p>
          </div>
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-[520px]">
            <Field label="Acting user ID (optional)">
              <input className={inputCls} value={s.userId} onChange={e => s.setUserId(e.target.value)} placeholder="UUID for scoped access" />
            </Field>
            <Field label="Selected family">
              <select className={inputCls} value={s.familyId} onChange={e => s.setFamilyId(e.target.value)}>
                <option value="">Select family</option>
                {s.families.map(f => <option key={f.id} value={f.id}>{f.name} {f.membership_role ? `(${f.membership_role})` : ''}</option>)}
              </select>
            </Field>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={btnSecondary} onClick={() => s.run('families', s.refreshFamilies)} disabled={!!s.loading}>Refresh families</button>
          <button className={btnSecondary} onClick={() => s.run('family', () => s.refreshFamilyData())} disabled={!s.familyId || !!s.loading}>Refresh family data</button>
          {s.selectedFamily && <span className="rounded-full bg-muted px-3 py-2 text-xs font-medium text-foreground/80">Family: {s.selectedFamily.name} {s.isAdmin ? '· admin-capable' : s.selectedFamily.membership_role ? `· ${s.selectedFamily.membership_role}` : ''}</span>}
          {s.loading && <span className="text-sm text-muted-foreground">Loading {s.loading}…</span>}
        </div>
        <div className="mt-4"><Banner error={s.error} notice={s.notice} /></div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Families</p><p className="mt-1 text-2xl font-semibold text-foreground">{s.families.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Active members</p><p className="mt-1 text-2xl font-semibold text-foreground">{activeMemberships.length}</p></div>
          <div className="rounded-xl bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Visible patients</p><p className="mt-1 text-2xl font-semibold text-foreground">{s.patients.length}</p></div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-foreground">Create family workspace</h3>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input className={inputCls} value={newFamilyName} onChange={e => setNewFamilyName(e.target.value)} placeholder="Family name" />
          <button className={btnPrimary} onClick={() => s.run('create-family', async () => { if (!newFamilyName.trim()) throw new Error('Family name required'); await api.createFamily(newFamilyName.trim(), s.userId || undefined); setNewFamilyName(''); s.setNotice('Family created'); await s.refreshFamilies() })}>Create</button>
        </div>
      </section>
    </div>
  )
}
