import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '@/lib/api'

export type Family = { id: string; name: string; status?: string; membership_role?: string }
export type Membership = { id: string; user_id: string; role: string; status: string; email?: string; username?: string }
export type Patient = { id: string; legal_name: string; preferred_name?: string; date_of_birth?: string; blood_group?: string; status: string; linked_user_id?: string }
export type CaseItem = { id: string; title: string; status: string; patient_id?: string }

export type MeData = {
  authenticated: boolean
  auth_mode: string
  user: { id: string; email?: string; username?: string; status?: string; clerk_user_id?: string } | null
  memberships: Array<{ membership_id: string; family_id: string; family_name: string; role: string; status: string; permissions: string[] }>
  has_family_access: boolean
  enforcement?: { active: boolean }
}

type Ctx = {
  userId: string; setUserId: (v: string) => void
  familyId: string; setFamilyId: (v: string) => void
  families: Family[]; memberships: Membership[]; patients: Patient[]; selectedPatientId: string; setSelectedPatientId: (v: string) => void
  selectedCaseId: string; setSelectedCaseId: (v: string) => void
  cases: CaseItem[]; selectedCase?: CaseItem
  loading: string; error: string; notice: string; setNotice: (v: string) => void
  selectedFamily?: Family; selectedPatient?: Patient; isAdmin: boolean
  me: MeData | null; myMemberships: MeData['memberships']
  currentRole: string | null; permissions: string[]
  can: (perm: string) => boolean
  canReadClinical: boolean; canWriteClinical: boolean
  canManageFamily: boolean; canManageMembers: boolean; canManageMasterData: boolean; canWritePatient: boolean
  needsFamilyAccess: boolean
  run: (label: string, fn: () => Promise<void>) => Promise<void>
  refreshFamilies: () => Promise<void>
  refreshFamilyData: (fid?: string) => Promise<void>
  refreshPatientDetails: (pid?: string) => Promise<void>
  refreshCases: (pid?: string) => Promise<void>
  refreshMe: () => Promise<void>
}

const AppStateContext = createContext<Ctx | null>(null)

function rolePerms(role?: string | null): string[] {
  if (!role) return []
  if (role === 'owner' || role === 'admin') return ['*']
  if (role === 'member' || role === 'caregiver') return ['family:read','membership:read','patient:read','patient:write','clinical:read','clinical:write','master:read','export:read']
  if (role === 'viewer') return ['family:read','membership:read','patient:read','clinical:read','master:read','export:read']
  return []
}
function hasPerm(perms: string[], perm: string) {
  if (!perms || perms.length === 0) return false
  return perms.includes('*') || perms.includes(perm)
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState('')
  const [families, setFamilies] = useState<Family[]>([])
  const [familyId, setFamilyId] = useState('')
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState('')
  const [cases, setCases] = useState<CaseItem[]>([])
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [me, setMe] = useState<MeData | null>(null)

  const selectedFamily = useMemo(() => families.find(f => f.id === familyId), [families, familyId])
  const selectedPatient = useMemo(() => patients.find(p => p.id === selectedPatientId), [patients, selectedPatientId])
  const selectedCase = useMemo(() => cases.find(c => c.id === selectedCaseId), [cases, selectedCaseId])

  const myMemberships = me?.memberships || []
  const currentRole = useMemo(() => {
    if (familyId) {
      const m = myMemberships.find(x => x.family_id === familyId)
      if (m?.role) return m.role
    }
    return selectedFamily?.membership_role || null
  }, [familyId, myMemberships, selectedFamily])
  const permissions = useMemo(() => {
    if (familyId) {
      const m = myMemberships.find(x => x.family_id === familyId)
      if (m?.permissions?.length) return m.permissions
    }
    return rolePerms(currentRole)
  }, [familyId, myMemberships, currentRole])
  const enforcementActive = !!me?.enforcement?.active
  const can = (perm: string) => {
    // if no enforcement info or dev-open-like, default permissive for UX but backend remains source of truth
    if (!me) return true
    if (!enforcementActive) return true
    if (!currentRole) return false
    return hasPerm(permissions, perm)
  }
  const isAdmin = can('family:manage') || !!currentRole && ['owner','admin'].includes(currentRole)
  const canReadClinical = can('clinical:read')
  const canWriteClinical = can('clinical:write')
  const canWritePatient = can('patient:write')
  const canManageFamily = can('family:manage')
  const canManageMembers = can('membership:manage')
  const canManageMasterData = can('master:write') || can('family:manage')
  const needsFamilyAccess = !!me && me.authenticated && !me.has_family_access && enforcementActive

  async function run(label: string, fn: () => Promise<void>) {
    setLoading(label); setError(''); setNotice('')
    try { await fn() } catch (e: any) { setError(e.message || 'Request failed') } finally { setLoading('') }
  }
  async function refreshMe() {
    try {
      const res = await api.getMe()
      setMe(res.data || null)
      const uid = res.data?.user?.id || ''
      if (uid) setUserId(uid)
      return res.data
    } catch {
      setMe(null)
      return null
    }
  }
  async function refreshFamilies() {
    const res = await api.listFamilies(userId || undefined)
    setFamilies(res.data || [])
  }
  async function refreshFamilyData(fid = familyId) {
    if (!fid) { setMemberships([]); setPatients([]); setCases([]); setSelectedCaseId(''); return }
    const [m, p] = await Promise.all([api.listMemberships(fid, userId || undefined), api.listPatients(fid, userId || undefined)])
    setMemberships(m.data || []); setPatients(p.data || [])
    if (selectedPatientId && !(p.data || []).some((x: any) => x.id === selectedPatientId)) { setSelectedPatientId(''); setSelectedCaseId('') }
  }
  async function refreshPatientDetails(pid = selectedPatientId) {
    if (!familyId || !pid) { setCases([]); setSelectedCaseId(''); return }
    // no patient-level clinical background/access details maintained in-app
  }
  async function refreshCases(pid = selectedPatientId) {
    if (!familyId || !pid) { setCases([]); setSelectedCaseId(''); return }
    try {
      const res = await api.listCases(familyId, { patient_id: pid }, userId || undefined)
      const list = (res.data || []) as CaseItem[]
      setCases(list)
      if (selectedCaseId && !list.some(c => c.id === selectedCaseId)) setSelectedCaseId('')
    } catch { setCases([]) }
  }

  useEffect(() => { run('init', async () => { await refreshMe(); await refreshFamilies() }) }, [])
  useEffect(() => { if (familyId) run('family', () => refreshFamilyData(familyId)) }, [familyId, userId])
  useEffect(() => { if (selectedPatientId) { run('details', () => refreshPatientDetails(selectedPatientId)); run('cases', () => refreshCases(selectedPatientId)) } else { setCases([]); setSelectedCaseId('') } }, [selectedPatientId, familyId])

  const value: Ctx = {
    userId, setUserId, familyId, setFamilyId, families, memberships, patients, selectedPatientId, setSelectedPatientId,
    selectedCaseId, setSelectedCaseId, cases, selectedCase,
    loading, error, notice, setNotice, selectedFamily, selectedPatient, isAdmin,
    me, myMemberships, currentRole, permissions,
    can, canReadClinical, canWriteClinical, canManageFamily, canManageMembers, canManageMasterData, canWritePatient, needsFamilyAccess,
    run, refreshFamilies, refreshFamilyData, refreshPatientDetails, refreshCases, refreshMe,
  }
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider')
  return ctx
}

export const inputCls = 'h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none transition-all duration-200 placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50'
export const btn = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50'
export const btnPrimary = `${btn} bg-primary text-primary-foreground shadow-sm hover:opacity-90 hover:shadow-md`
export const btnSecondary = `${btn} border border-border bg-card text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground hover:shadow-sm`
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5 text-sm"><span className="block font-medium text-foreground/90">{label}</span>{children}</label> }
export function Banner({ error, notice }: { error?: string; notice?: string }) {
  return (
    <AnimatePresence>
      {(error || notice) && (
        <motion.div
          key={error ? `e-${error}` : `n-${notice}`}
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -6, height: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className={`overflow-hidden rounded-xl border px-4 py-3 text-sm ${error ? 'border-destructive/20 bg-destructive/10 text-destructive' : 'border-primary/20 bg-primary/10 text-foreground'}`}
        >
          {error || notice}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export const cardCls = 'motion-safe:animate-card-in rounded-[24px] border border-border/40 bg-neutral-50 p-5 shadow-sm transition-all duration-300 sm:p-6 dark:bg-card shadow-[rgba(17,24,28,0.08)_0_0_0_1px,rgba(17,24,28,0.08)_0_1px_2px_-1px,rgba(17,24,28,0.04)_0_2px_4px] dark:shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_0_0_1px_rgba(255,255,255,0.03)_inset,0_0_0_1px_rgba(0,0,0,0.1),0_2px_2px_0_rgba(0,0,0,0.1),0_4px_4px_0_rgba(0,0,0,0.1),0_8px_8px_0_rgba(0,0,0,0.1)]'
export const mutedText = 'text-sm text-muted-foreground'

export function Modal({ open, title, onClose, children, wide = false }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  if (typeof document === 'undefined') return null
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-border/60 bg-card p-4 shadow-2xl shadow-black/20 ring-1 ring-black/5 sm:rounded-2xl sm:p-5 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 32, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28, mass: 0.9 }}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">{title}</h3>
              <button className={`${btnSecondary} h-10 w-10 shrink-0 !px-0`} onClick={onClose} aria-label="Close" title="Close"><X className="h-5 w-5" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

export function PlusButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button className={`${btnPrimary} h-10 w-10 shrink-0 !px-0`} title={label} aria-label={label} onClick={onClick} disabled={disabled}>
      <Plus className="h-5 w-5" />
    </button>
  )
}
