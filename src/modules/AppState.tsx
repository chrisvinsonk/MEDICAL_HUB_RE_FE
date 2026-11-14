import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'

export type Family = { id: string; name: string; status?: string; membership_role?: string }
export type Membership = { id: string; user_id: string; role: string; status: string; email?: string; username?: string }
export type Patient = { id: string; legal_name: string; preferred_name?: string; date_of_birth?: string; blood_group?: string; status: string; linked_user_id?: string }
export type Grant = { id: string; user_id: string; access_level: string; can_edit_clinical: boolean; can_manage_access: boolean; revoked_at?: string; email?: string; username?: string }

type Ctx = {
  userId: string; setUserId: (v: string) => void
  familyId: string; setFamilyId: (v: string) => void
  families: Family[]; memberships: Membership[]; patients: Patient[]; selectedPatientId: string; setSelectedPatientId: (v: string) => void
  grants: Grant[]; allergies: any[]; conditions: any[]
  loading: string; error: string; notice: string; setNotice: (v: string) => void
  selectedFamily?: Family; selectedPatient?: Patient; isAdmin: boolean
  run: (label: string, fn: () => Promise<void>) => Promise<void>
  refreshFamilies: () => Promise<void>
  refreshFamilyData: (fid?: string) => Promise<void>
  refreshPatientDetails: (pid?: string) => Promise<void>
}

const AppStateContext = createContext<Ctx | null>(null)

export function AppStateProvider({ children }: { children: React.ReactNode }) {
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

  const selectedFamily = useMemo(() => families.find(f => f.id === familyId), [families, familyId])
  const selectedPatient = useMemo(() => patients.find(p => p.id === selectedPatientId), [patients, selectedPatientId])
  const isAdmin = !!selectedFamily?.membership_role && ['owner', 'admin'].includes(selectedFamily.membership_role)

  async function run(label: string, fn: () => Promise<void>) {
    setLoading(label); setError(''); setNotice('')
    try { await fn() } catch (e: any) { setError(e.message || 'Request failed') } finally { setLoading('') }
  }
  async function refreshFamilies() { const res = await api.listFamilies(userId || undefined); setFamilies(res.data || []); if (!familyId && res.data?.[0]) setFamilyId(res.data[0].id) }
  async function refreshFamilyData(fid = familyId) {
    if (!fid) { setMemberships([]); setPatients([]); return }
    const [m, p] = await Promise.all([api.listMemberships(fid, userId || undefined), api.listPatients(fid, userId || undefined)])
    setMemberships(m.data || []); setPatients(p.data || [])
    if (selectedPatientId && !(p.data || []).some((x: any) => x.id === selectedPatientId)) setSelectedPatientId('')
  }
  async function refreshPatientDetails(pid = selectedPatientId) {
    if (!familyId || !pid) { setGrants([]); setAllergies([]); setConditions([]); return }
    const [g, a, c] = await Promise.all([
      api.listAccessGrants(familyId, pid, userId || undefined),
      api.listAllergies(familyId, pid, userId || undefined),
      api.listConditions(familyId, pid, userId || undefined),
    ])
    setGrants(g.data || []); setAllergies(a.data || []); setConditions(c.data || [])
  }

  useEffect(() => { run('families', refreshFamilies) }, [])
  useEffect(() => { if (familyId) run('family', () => refreshFamilyData(familyId)) }, [familyId, userId])
  useEffect(() => { if (selectedPatientId) run('details', () => refreshPatientDetails(selectedPatientId)) }, [selectedPatientId])

  const value: Ctx = {
    userId, setUserId, familyId, setFamilyId, families, memberships, patients, selectedPatientId, setSelectedPatientId,
    grants, allergies, conditions, loading, error, notice, setNotice, selectedFamily, selectedPatient, isAdmin,
    run, refreshFamilies, refreshFamilyData, refreshPatientDetails,
  }
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider')
  return ctx
}

export const inputCls = 'w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none focus:border-medical-info focus:ring-2 ring-medical-info'
export const btn = 'inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50'
export const btnPrimary = `${btn} bg-medical-800 text-white hover:bg-medical-700`
export const btnSecondary = `${btn} border border-medical-300 text-medical-700 hover:bg-medical-50`
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm"><span className="mb-1 block font-medium text-medical-700">{label}</span>{children}</label> }
export function Banner({ error, notice }: { error?: string; notice?: string }) { if (!error && !notice) return null; return <div className={`rounded-lg px-4 py-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{error || notice}</div> }
