import { cardCls, btnSecondary } from '@/modules/AppState'

export function MembersModule() {
  return (
    <section className={cardCls}>
      <h2 className="text-xl font-semibold tracking-tight">Families &amp; members</h2>
      <button className={`${btnSecondary} mt-4`} onClick={() => { window.location.hash = 'masterdata' }}>Master Data</button>
    </section>
  )
}
