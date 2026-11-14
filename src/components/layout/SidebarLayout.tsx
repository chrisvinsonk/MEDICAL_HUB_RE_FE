import React from 'react'
import {
  Activity,
  BriefcaseMedical,
  Clock3,
  FileStack,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Tags,
  Users,
  UserRound,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export type NavKey =
  | 'dashboard'
  | 'families'
  | 'patients'
  | 'clinical'
  | 'taxonomy'
  | 'cases'
  | 'records'
  | 'appointments'
  | 'medschedules'
  | 'labtrends'
  | 'insurance'
  | 'interoperability'
  | 'documents'
  | 'timeline'

const navItems: Array<{ key: NavKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'families', label: 'Family & Members', icon: Users },
  { key: 'patients', label: 'Patients', icon: UserRound },
  { key: 'clinical', label: 'Access & Clinical', icon: HeartPulse },
  { key: 'taxonomy', label: 'Taxonomy & Providers', icon: Tags },
  { key: 'cases', label: 'Cases', icon: BriefcaseMedical },
  { key: 'records', label: 'Clinical Records', icon: FileText },
  { key: 'appointments', label: 'Appointments', icon: Clock3 },
  { key: 'medschedules', label: 'Med Schedules', icon: Activity },
  { key: 'labtrends', label: 'Lab Trends', icon: Activity },
  { key: 'insurance', label: 'Insurance & Claims', icon: FileStack },
  { key: 'interoperability', label: 'FHIR / Export', icon: FileText },
  { key: 'timeline', label: 'Timeline', icon: Clock3 },
  { key: 'documents', label: 'Documents', icon: FileStack },
]

function NavButton({
  item,
  active,
  collapsed,
  onClick,
}: {
  item: (typeof navItems)[number]
  active: boolean
  collapsed: boolean
  onClick: () => void
}) {
  const Icon = item.icon
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex h-11 w-full items-center rounded-xl text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60',
        collapsed ? 'justify-center px-0' : 'gap-3 px-3',
        active
          ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm'
          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
      )}
    >
      <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'opacity-100' : 'opacity-90')} />
      {!collapsed && <span className="truncate text-left">{item.label}</span>}
      {collapsed && (
        <span className="pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-md transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100">
          {item.label}
          <span
            aria-hidden
            className="absolute right-full top-1/2 h-0 w-0 -translate-y-1/2 border-y-[5px] border-r-[6px] border-y-transparent border-r-popover"
          />
        </span>
      )}
    </button>
  )
}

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
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem('mh-sidebar-collapsed') === '1'
    } catch {
      return false
    }
  })

  React.useEffect(() => {
    try {
      window.localStorage.setItem('mh-sidebar-collapsed', collapsed ? '1' : '0')
    } catch {
      // ignore
    }
  }, [collapsed])

  const activeLabel = navItems.find((i) => i.key === active)?.label

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <>
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-sidebar-border',
          collapsed && !mobile ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <div className={cn('flex min-w-0 items-center', collapsed && !mobile ? 'justify-center' : 'gap-3')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-semibold text-primary-foreground shadow-sm">
            MH
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <p className="truncate font-semibold tracking-tight text-sidebar-foreground">{title}</p>
              <p className="truncate text-xs text-muted-foreground">Clinical workspace</p>
            </div>
          )}
        </div>
        {mobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-sidebar-accent hover:text-sidebar-foreground"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {collapsed && !mobile && (
        <div className="flex justify-center border-b border-sidebar-border px-2 py-2">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-sidebar-accent hover:text-sidebar-foreground"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className={cn('flex-1 space-y-1 overflow-y-auto py-3', collapsed && !mobile ? 'overflow-x-visible px-2' : 'px-3')}>
        {navItems.map((item) => (
          <NavButton
            key={item.key}
            item={item}
            active={active === item.key}
            collapsed={collapsed && !mobile}
            onClick={() => {
              onNavigate(item.key)
              if (mobile) setMobileOpen(false)
            }}
          />
        ))}
      </nav>

      <div className={cn('shrink-0 border-t border-sidebar-border p-3 text-xs text-muted-foreground', collapsed && !mobile && 'px-2 text-center')}>
        {!collapsed || mobile ? (
          <>
            <div>
              Backend: <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground/80">/v1</code>
              <span className="mx-1">·</span>
              Docs: <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground/80">/docs</code>
            </div>
            <div className="mt-2 text-[11px] leading-relaxed text-muted-foreground/90">Application by Kunnankada Tech Group</div>
          </>
        ) : (
          <span title="Application by Kunnankada Tech Group" className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-muted/60 text-[10px] font-semibold text-foreground/70">
            KT
          </span>
        )}
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-sm transition hover:bg-accent"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <p className="text-sm font-semibold tracking-tight">{title}</p>
            {activeLabel && <p className="text-xs text-muted-foreground">{activeLabel}</p>}
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-foreground/20 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-3 left-3 flex w-[18.5rem] max-w-[86vw] flex-col overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl">
            <SidebarContent mobile />
          </aside>
        </div>
      )}

      {/* Desktop floating sidebar */}
      <aside
        className={cn(
          'fixed inset-y-4 left-4 z-40 hidden flex-col overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-lg transition-[width] duration-200 ease-out lg:flex',
          collapsed ? 'w-[4.75rem]' : 'w-72'
        )}
      >
        <SidebarContent />
      </aside>

      {/* Main content */}
      <div
        className={cn(
          'min-h-screen transition-[padding] duration-200 ease-out',
          collapsed ? 'lg:pl-[calc(4.75rem+2rem)]' : 'lg:pl-[calc(18rem+2rem)]'
        )}
      >
        <header className="hidden border-b border-border/70 bg-background/90 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 lg:block xl:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{activeLabel}</p>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          <div className="space-y-6">{children}</div>
        </main>
        <footer className="mx-auto w-full max-w-7xl px-4 pb-6 pt-2 text-center text-xs text-muted-foreground sm:px-6 lg:px-8">
          Application by Kunnankada Tech Group
        </footer>
      </div>
    </div>
  )
}
