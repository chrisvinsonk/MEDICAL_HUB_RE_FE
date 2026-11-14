import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, btnPrimary, btnSecondary, cardCls, mutedText, useAppState } from '@/modules/AppState'

export function InteroperabilityModule() {
  const s = useAppState()
  const [evaluation, setEvaluation] = useState<any>(null)
  const [exportResult, setExportResult] = useState<any>(null)

  async function loadEval() {
    if (!s.familyId) return
    const r = await api.getFhirEvaluation(s.familyId, s.userId||undefined)
    setEvaluation(r.data || r)
  }
  useEffect(()=>{ s.run('fhir-eval', loadEval) }, [s.familyId, s.userId])

  if (!s.familyId) return <section className={cardCls}><h2 className="text-xl font-semibold">FHIR export/import evaluation</h2><p className={`${mutedText} mt-2`}>Select a family to view evaluation and export.</p></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <h2 className="text-xl font-semibold tracking-tight">FHIR export/import evaluation (FHR-086)</h2>
        <p className={`${mutedText} mt-1`}>Mapped selected concepts: Patient, Condition, AllergyIntolerance, MedicationRequest, Observation, Encounter, DocumentReference. Best-effort evaluation export only. <strong>No claim of full FHIR compliance.</strong> Import not implemented.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={btnSecondary} onClick={()=>s.run('fhir-eval-refresh', loadEval)}>Refresh evaluation</button>
          <button className={btnPrimary} disabled={!s.selectedPatientId} onClick={()=>s.run('fhir-export', async()=>{
            if(!s.selectedPatientId) throw new Error('Select a patient first')
            const r = await api.exportFhirPatient(s.familyId, s.selectedPatientId, s.userId||undefined)
            setExportResult(r)
            const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/fhir+json' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a'); a.href = url; a.download = `fhir-export-${s.selectedPatientId}.json`; a.click(); URL.revokeObjectURL(url)
            s.setNotice('FHIR evaluation export generated (no full compliance claim)')
          })}>Export selected patient (FHIR-like JSON)</button>
        </div>
        {!s.selectedPatientId && <p className={`${mutedText} mt-2`}>Select a patient to run export.</p>}
      </section>

      {evaluation && (
        <section className={cardCls}>
          <h3 className="font-medium">Mapping & limitations</h3>
          <p className="mt-2 text-sm"><strong>Status:</strong> {evaluation.status} · <strong>Import supported:</strong> {String(evaluation.import_supported)}</p>
          <p className="mt-1 text-sm"><strong>Mapped:</strong> {(evaluation.mapped_concepts||[]).join(', ')}</p>
          <p className="mt-1 text-sm"><strong>Compliance:</strong> {evaluation.compliance_claim}</p>
          <p className="mt-1 text-sm"><strong>Profile validation:</strong> {evaluation.profile_validation}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{(evaluation.unsupported_fields_and_mapping_limitations||[]).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul>
        </section>
      )}

      {exportResult && (
        <section className={cardCls}>
          <h3 className="font-medium">Last export summary</h3>
          <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-muted/40 p-3 text-xs">{JSON.stringify(exportResult.meta||{}, null, 2)}</pre>
        </section>
      )}
    </div>
  )
}
