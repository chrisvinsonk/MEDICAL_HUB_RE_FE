import { useState } from 'react'
import type { PatientStatus } from './PatientCard'

export interface PatientDraft {
  legalName: string
  preferredName: string
  dateOfBirth: string
  bloodGroup: string
  status: PatientStatus
}

const initialDraft: PatientDraft = {
  legalName: '',
  preferredName: '',
  dateOfBirth: '',
  bloodGroup: '',
  status: 'active',
}

export function ClinicalForm({ onSubmit }: { onSubmit: (data: PatientDraft) => void }) {
  const [draft, setDraft] = useState<PatientDraft>(initialDraft)
  const [error, setError] = useState('')

  const update = <K extends keyof PatientDraft>(key: K, value: PatientDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.legalName.trim()) {
      setError('Legal name is required.')
      return
    }
    setError('')
    onSubmit({
      ...draft,
      legalName: draft.legalName.trim(),
      preferredName: draft.preferredName.trim(),
    })
    setDraft(initialDraft)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-medical-200 bg-white p-5 shadow-sm">
      <div>
        <label htmlFor="legalName" className="mb-1 block text-sm font-medium text-medical-700">Full legal name</label>
        <input
          id="legalName"
          type="text"
          value={draft.legalName}
          onChange={(e) => update('legalName', e.target.value)}
          placeholder="Enter legal name"
          className="w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none ring-medical-info placeholder:text-medical-400 focus:border-medical-info focus:ring-2"
          required
        />
      </div>

      <div>
        <label htmlFor="preferredName" className="mb-1 block text-sm font-medium text-medical-700">Preferred name</label>
        <input
          id="preferredName"
          type="text"
          value={draft.preferredName}
          onChange={(e) => update('preferredName', e.target.value)}
          placeholder="Optional"
          className="w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none ring-medical-info placeholder:text-medical-400 focus:border-medical-info focus:ring-2"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dateOfBirth" className="mb-1 block text-sm font-medium text-medical-700">Date of birth</label>
          <input
            id="dateOfBirth"
            type="date"
            value={draft.dateOfBirth}
            onChange={(e) => update('dateOfBirth', e.target.value)}
            className="w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none ring-medical-info focus:border-medical-info focus:ring-2"
          />
        </div>
        <div>
          <label htmlFor="bloodGroup" className="mb-1 block text-sm font-medium text-medical-700">Blood group</label>
          <select
            id="bloodGroup"
            value={draft.bloodGroup}
            onChange={(e) => update('bloodGroup', e.target.value)}
            className="w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none ring-medical-info focus:border-medical-info focus:ring-2"
          >
            <option value="">Select blood group</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="AB+">AB+</option>
            <option value="AB-">AB-</option>
            <option value="O+">O+</option>
            <option value="O-">O-</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="status" className="mb-1 block text-sm font-medium text-medical-700">Status</label>
        <select
          id="status"
          value={draft.status}
          onChange={(e) => update('status', e.target.value as PatientStatus)}
          className="w-full rounded-lg border border-medical-300 bg-white px-3 py-2 text-sm text-medical-900 outline-none ring-medical-info focus:border-medical-info focus:ring-2"
        >
          <option value="active">Active</option>
          <option value="monitoring">Monitoring</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={() => { setDraft(initialDraft); setError('') }}
          className="inline-flex items-center justify-center rounded-lg border border-medical-300 px-4 py-2 text-sm font-medium text-medical-700 transition hover:bg-medical-50"
        >
          Clear
        </button>
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-lg bg-medical-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-medical-700"
        >
          Create patient
        </button>
      </div>
    </form>
  )
}
