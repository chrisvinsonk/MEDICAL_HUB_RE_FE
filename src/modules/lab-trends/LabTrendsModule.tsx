import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { Banner, btnSecondary, cardCls, mutedText, useAppState } from '@/modules/AppState'

function SimpleTrend({ points }: { points: any[] }) {
  const vals = points.map(p=>Number(p.value_numeric)).filter(v=>Number.isFinite(v))
  if (vals.length < 2) return <p className={mutedText}>Not enough numeric points to draw a trend line (values and dates shown below).</p>
  const w=520,h=140,pad=24
  const min=Math.min(...vals), max=Math.max(...vals)
  const span = max-min || 1
  const xs = points.map((_,i)=> pad + (i*(w-pad*2))/Math.max(points.length-1,1))
  const ys = points.map(p=> pad + (1 - (Number(p.value_numeric)-min)/span)*(h-pad*2))
  const d = xs.map((x,i)=>`${i===0?'M':'L'} ${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[620px] rounded-lg border border-border bg-background">
      <line x1={pad} y1={h-pad} x2={w-pad} y2={h-pad} stroke="currentColor" opacity="0.2" />
      <line x1={pad} y1={pad} x2={pad} y2={h-pad} stroke="currentColor" opacity="0.2" />
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" />
      {xs.map((x,i)=>(<g key={i}><circle cx={x} cy={ys[i]} r="3.5" fill="currentColor" /><title>{points[i].observed_date || points[i].recorded_at}: {points[i].value_numeric} {points[i].unit||''}</title></g>))}
      <text x={pad} y={12} fontSize="10" fill="currentColor">max {max}</text>
      <text x={pad} y={h-6} fontSize="10" fill="currentColor">min {min}</text>
    </svg>
  )
}

export function LabTrendsModule() {
  const s = useAppState()
  const [series, setSeries] = useState<any[]>([])
  const [meta, setMeta] = useState<any>(null)

  async function load() {
    if (!s.familyId || !s.selectedPatientId) { setSeries([]); setMeta(null); return }
    const r = await api.getLabTrends(s.familyId, s.selectedPatientId, s.userId||undefined)
    setSeries(r.data||[]); setMeta(r.meta||null)
  }
  useEffect(()=>{ s.run('lab-trends', load) }, [s.familyId, s.selectedPatientId, s.userId])

  const comparable = useMemo(()=> series.filter(x=>x.comparable && x.plotted_count>0), [series])

  if (!s.familyId || !s.selectedPatientId) return <section className={cardCls}><h2 className="text-xl font-semibold">Lab result trends</h2><p className={`${mutedText} mt-2`}>Select a family and patient to view comparable lab trends.</p></section>

  return (
    <div className="space-y-6">
      <Banner error={s.error} notice={s.notice} />
      <section className={cardCls}>
        <h2 className="text-xl font-semibold tracking-tight">Lab result trend visualisation</h2>
        <p className={`${mutedText} mt-1`}>Plots comparable analytes only (same test name and normalized unit, numeric). Units/reference ranges/dates shown; source reports accessible via linked document IDs when present. No diagnostic interpretation. Incompatible units/methods/types are not mixed into the same plotted series.</p>
        <div className="mt-2 flex items-center gap-2"><button className={btnSecondary} onClick={()=>s.run('lab-refresh', load)}>Refresh</button>{meta && <span className={mutedText}>No diagnostic interpretation provided.</span>}</div>
      </section>

      {series.length===0 ? <section className={cardCls}><p className={mutedText}>No observation/lab results recorded for this patient.</p></section> : (
        <div className="space-y-4">
          {comparable.length===0 && <section className={cardCls}><p className={mutedText}>No comparable numeric series available to plot. Individual results listed below by group.</p></section>}
          {series.map((g, idx)=> (
            <section key={idx} className={cardCls}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">{g.test_name} {g.unit ? <span className={mutedText}>({g.unit})</span> : <span className={mutedText}>(no unit)</span>}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs ${g.comparable && g.plotted_count>0 ? 'bg-emerald-100 text-emerald-900' : 'bg-muted'}`}>{g.comparable && g.plotted_count>0 ? 'Comparable / plotted' : 'Not plotted as comparable numeric trend'}</span>
              </div>
              <p className={`${mutedText} mt-1`}>Value type: {g.value_type} · points: {g.count} · plotted: {g.plotted_count} {g.excluded_non_numeric ? `· non-numeric/excluded: ${g.excluded_non_numeric}` : ''}</p>
              <p className={`${mutedText} mt-1`}>{g.method_mixing_note}</p>
              {g.comparable && g.plotted_count>0 && <div className="mt-3 text-foreground"><SimpleTrend points={g.points.filter((p:any)=>p.value_numeric!==null && p.value_numeric!==undefined)} /></div>}
              <div className="mt-3 overflow-auto">
                <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-2">Date</th><th className="py-1 pr-2">Value</th><th className="py-1 pr-2">Unit</th><th className="py-1 pr-2">Reference</th><th className="py-1 pr-2">Flag</th><th className="py-1 pr-2">Source</th></tr></thead><tbody>
                  {g.points.map((p:any,i:number)=>(<tr key={p.id||i} className="border-t border-border/60"><td className="py-1 pr-2">{p.observed_date || (p.recorded_at?String(p.recorded_at).slice(0,10):'—')}</td><td className="py-1 pr-2">{p.value_numeric ?? p.value_text ?? (p.value_boolean===null||p.value_boolean===undefined?'—':String(p.value_boolean))}</td><td className="py-1 pr-2">{p.unit||'—'}</td><td className="py-1 pr-2">{p.reference_range_text || (p.reference_low!=null||p.reference_high!=null?`${p.reference_low??''}-${p.reference_high??''}`:'—')}</td><td className="py-1 pr-2">{p.abnormal_flag||'—'}</td><td className="py-1 pr-2">{p.source_document_id ? <a className="underline" href={api.documentDownloadUrl(s.familyId, p.source_document_id)} target="_blank" rel="noreferrer">Source report</a> : '—'}</td></tr>))}
                </tbody></table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
