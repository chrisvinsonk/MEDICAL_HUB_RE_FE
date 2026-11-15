import { cardCls, btnSecondary } from '@/modules/AppState'

export function PatientsModule() {
  return (
    <section className={cardCls}>
      <h2 className="text-xl font-semibold tracking-tight">Members</h2>
      <button className={`${btnSecondary} mt-4`} onClick={() => { window.location.hash = 'masterdata' }}>Master Data</button>
    </section>
  )
}
