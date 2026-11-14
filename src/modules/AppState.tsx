import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'

export type Family = { id: string; name: string; status?: string; membership_role?: string }
export type Membership = { id: string; user_id: string; role: string; status: string; email?: string; username?: string }
export type Patient = { id: string; legal_name: string; preferred_name?: string; date_of_birth?: string; blood_group?: string; status: string; linked_user_id?: string }
export type CaseItem = { id: string; title: string; status: string; patient_id?: string }

type Ctx = {
  userId: string; setUserId: (v: string) => void
  familyId: string; setFamilyId: (v: string) => void
  families: Family[]; memberships: Membership[]; patients: Patient[]; selectedPatientId: string; setSelectedPatientId: (v: string) => void
  selectedCaseId: string; setSelectedCaseId: (v: string) => void
  cases: CaseItem[]; selectedCase?: CaseItem
  loading: string; error: string; notice: string; setNotice: (v: string) => void
  selectedFamily?: Family; selectedPatient?: Patient; isAdmin: boolean
  run: (label: string, fn: () => Promise<void>) => Promise<void>
  refreshFamilies: () => Promise<void>
  refreshFamilyData: (fid?: string) => Promise<void>
  refreshPatientDetails: (pid?: string) => Promise<void>
  refreshCases: (pid?: string) => Promise<void>
}

const AppStateContext = createContext<Ctx | null>(null)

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

  const selectedFamily = useMemo(() => families.find(f => f.id === familyId), [families, familyId])
  const selectedPatient = useMemo(() => patients.find(p => p.id === selectedPatientId), [patients, selectedPatientId])
  const selectedCase = useMemo(() => cases.find(c => c.id === selectedCaseId), [cases, selectedCaseId])
  const isAdmin = !!selectedFamily?.membership_role && ['owner', 'admin'].includes(selectedFamily.membership_role)

  async function run(label: string, fn: () => Promise<void>) {
    setLoading(label); setError(''); setNotice('')
    try { await fn() } catch (e: any) { setError(e.message || 'Request failed') } finally { setLoading('') }
  }
  async function refreshFamilies() { const res = await api.listFamilies(userId || undefined); setFamilies(res.data || []); if (!familyId && res.data?.[0]) setFamilyId(res.data[0].id) }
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

  useEffect(() => { run('families', refreshFamilies) }, [])
  useEffect(() => { if (familyId) run('family', () => refreshFamilyData(familyId)) }, [familyId, userId])
  useEffect(() => { if (selectedPatientId) { run('details', () => refreshPatientDetails(selectedPatientId)); run('cases', () => refreshCases(selectedPatientId)) } else { setCases([]); setSelectedCaseId('') } }, [selectedPatientId, familyId])

  const value: Ctx = {
    userId, setUserId, familyId, setFamilyId, families, memberships, patients, selectedPatientId, setSelectedPatientId,
    selectedCaseId, setSelectedCaseId, cases, selectedCase,
    loading, error, notice, setNotice, selectedFamily, selectedPatient, isAdmin,
    run, refreshFamilies, refreshFamilyData, refreshPatientDetails, refreshCases,
  }
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider')
  return ctx
}

export const inputCls = 'h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50'
export const btn = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50'
export const btnPrimary = `${btn} bg-primary text-primary-foreground shadow-sm hover:opacity-90`
export const btnSecondary = `${btn} border border-border bg-card text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground`
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5 text-sm"><span className="block font-medium text-foreground/90">{label}</span>{children}</label> }
export function Banner({ error, notice }: { error?: string; notice?: string }) { if (!error && !notice) return null; return <div className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-destructive/20 bg-destructive/10 text-destructive' : 'border-primary/20 bg-primary/10 text-foreground'}`}>{error || notice}</div> }

export const cardCls = 'rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6'
export const mutedText = 'text-sm text-muted-foreground'
