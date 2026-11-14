import React from 'react'
import { Menu, X } from 'lucide-react'
import LineSidebar from './LineSidebar'

export type NavKey = 'dashboard' | 'families' | 'patients' | 'clinical' | 'taxonomy' | 'cases' | 'records' | 'documents' | 'timeline'

const navItems: Array<{ key: NavKey; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'families', label: 'Family & Members' },
  { key: 'patients', label: 'Patients' },
  { key: 'clinical', label: 'Access & Clinical' },
  { key: 'taxonomy', label: 'Taxonomy & Providers' },
  { key: 'cases', label: 'Cases' },
  { key: 'records', label: 'Clinical Records' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'documents', label: 'Documents' },
]

export function SidebarLayout({
  active,
  onNavigate,
  title = 'MEDICAL HUB',
  subtitle,
  children,
}: {
  active: NavKey
  onNavigate: (key: NavKey) => void
  title?: string
  subtitle?: string
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  const activeIndex = Math.max(0, navItems.findIndex((i) => i.key === active))

  const Nav = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="flex-1 overflow-auto px-2 py-2">
      <LineSidebar
        key={active}
        items={navItems.map((i) => i.label)}
        accentColor="var(--primary)"
        textColor="var(--muted-foreground)"
        markerColor="var(--border)"
        showIndex
        showMarker
        proximityRadius={90}
        maxShift={18}
        falloff="smooth"
        markerLength={36}
        markerGap={8}
        tickScale={0.45}
        scaleTick
        itemGap={18}
        fontSize={1}
        smoothing={120}
        defaultActive={activeIndex}
        onItemClick={(index: number) => {
          const item = navItems[index]
          if (item) {
            onNavigate(item.key)
            if (mobile) setOpen(false)
          }
        }}
      />
    </div>
  )

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden">
        <div className="flex items-center gap-3">
          <button onClick={() => setOpen(true)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-xs transition hover:bg-accent" aria-label="Open navigation"><Menu className="h-4 w-4" /></button>
          <div><p className="text-sm font-semibold tracking-tight">{title}</p>{subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}</div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-foreground/20 backdrop-blur-[1px]" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-80 max-w-[88vw] flex-col border-r border-border bg-sidebar shadow-2xl">
            <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-4">
              <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-xs font-semibold text-primary-foreground shadow-sm">MH</div><div><p className="font-semibold tracking-tight">{title}</p><p className="text-xs text-muted-foreground">Workspace</p></div></div>
              <button onClick={() => setOpen(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground" aria-label="Close navigation"><X className="h-4 w-4" /></button>
            </div>
            <Nav mobile />
          </aside>
        </div>
      )}

      <div className="mx-auto flex min-h-screen w-full max-w-[1600px]">
        <aside className="hidden w-80 shrink-0 border-r border-sidebar-border bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
          <div className="border-b border-sidebar-border px-5 py-5">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm">MH</div><div><h1 className="text-lg font-semibold leading-tight tracking-tight">{title}</h1><p className="text-sm text-muted-foreground">Clinical operations</p></div></div>
          </div>
          <Nav />
          <div className="border-t border-sidebar-border p-4 text-xs text-muted-foreground">Backend: <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground/80">/v1</code> · Docs: <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground/80">/docs</code></div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="hidden border-b border-border/80 bg-background/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:block xl:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{navItems.find(i => i.key === active)?.label}</p>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </header>
          <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <div className="space-y-6">{children}</div>
          </main>
        </div>
      </div>
    </div>
  )
}
