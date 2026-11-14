import React from 'react'
import { LayoutDashboard, Users, UserRound, ShieldCheck, Menu, X } from 'lucide-react'

export type NavKey = 'dashboard' | 'families' | 'patients' | 'clinical'

const items: Array<{ key: NavKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'families', label: 'Family & Members', icon: Users },
  { key: 'patients', label: 'Patients', icon: UserRound },
  { key: 'clinical', label: 'Access & Clinical', icon: ShieldCheck },
]

export function SidebarLayout({
  active,
  onNavigate,
  title = 'Medical Hub',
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

  const Nav = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {items.map((item) => {
        const Icon = item.icon
        const selected = active === item.key
        return (
          <button
            key={item.key}
            onClick={() => { onNavigate(item.key); if (mobile) setOpen(false) }}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
              selected ? 'bg-medical-800 text-white shadow-sm' : 'text-medical-700 hover:bg-medical-100 hover:text-medical-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen bg-medical-50 text-medical-900">
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-medical-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <button onClick={() => setOpen(true)} className="rounded-lg border border-medical-300 p-2 text-medical-700" aria-label="Open navigation"><Menu className="h-4 w-4" /></button>
          <div><p className="text-sm font-semibold">{title}</p>{subtitle && <p className="text-xs text-medical-500">{subtitle}</p>}</div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-medical-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-medical-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-medical-200 px-4 py-4">
              <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-medical-800 text-xs font-semibold text-white">MH</div><div><p className="font-semibold">{title}</p><p className="text-xs text-medical-500">Workspace</p></div></div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-medical-600 hover:bg-medical-100" aria-label="Close navigation"><X className="h-4 w-4" /></button>
            </div>
            <Nav mobile />
          </aside>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[1600px]">
        <aside className="hidden w-72 shrink-0 border-r border-medical-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
          <div className="border-b border-medical-200 px-5 py-5">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-medical-800 text-sm font-semibold text-white shadow-sm">MH</div><div><h1 className="text-lg font-semibold leading-tight">{title}</h1><p className="text-sm text-medical-500">Clinical operations</p></div></div>
          </div>
          <Nav />
          <div className="border-t border-medical-200 p-4 text-xs text-medical-500">Backend: <code className="rounded bg-medical-100 px-1 py-0.5">/v1</code> · Docs: <code className="rounded bg-medical-100 px-1 py-0.5">/docs</code></div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="hidden border-b border-medical-200 bg-white/95 px-6 py-4 backdrop-blur lg:block">
            <p className="text-sm font-medium uppercase tracking-wide text-medical-500">{items.find(i => i.key === active)?.label}</p>
            {subtitle && <p className="mt-1 text-sm text-medical-600">{subtitle}</p>}
          </header>
          <main className="px-4 py-5 sm:px-6 lg:px-8 lg:py-6">{children}</main>
        </div>
      </div>
    </div>
  )
}
