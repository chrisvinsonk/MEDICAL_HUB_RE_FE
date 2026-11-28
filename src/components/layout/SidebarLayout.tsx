import React from 'react'
import {
  Banknote,
  BriefcaseMedical,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileStack,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { UserButton } from '@clerk/react'
import { cn } from '@/lib/utils'
import { useAppState } from '@/modules/AppState'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/base-ui/popover'
import { ThemeToggleButton } from '@/components/ui/skiper-ui/theme-toggle'
import { getStoredTheme, toggleTheme, type Theme } from '@/lib/theme'

export type NavKey =
  | 'dashboard'
  | 'cases'
  | 'records'
  | 'medschedules'
  | 'insurance'
  | 'timeline'
  | 'documents'
  | 'verification'
  | 'assistant'
  | 'masterdata'

const navItems: Array<{ key: NavKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { key: 'cases', label: 'Cases', icon: BriefcaseMedical },
  { key: 'records', label: 'Encounters & Lab Tests', icon: FileText },
  { key: 'documents', label: 'Documents', icon: FileStack },
  { key: 'verification', label: 'AI Review', icon: ClipboardCheck },
  { key: 'assistant', label: 'Record Assistant', icon: Sparkles },
  { key: 'insurance', label: 'Insurance & Claims', icon: Banknote },
  { key: 'masterdata', label: 'Master Data', icon: Database },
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

function SidebarSelectors({ collapsed, mobile }: { collapsed: boolean; mobile: boolean }) {
  const s = useAppState()
  const [pickerMode, setPickerMode] = React.useState<'family' | 'member'>('family')
  const show = mobile || !collapsed
  const sel = 'h-9 w-full appearance-none rounded-lg border border-sidebar-border bg-sidebar-accent/40 pl-2.5 pr-7 text-xs text-sidebar-foreground outline-none focus:border-sidebar-ring focus:ring-1 focus:ring-sidebar-ring/40'

  if (!show) {
    return (
      <div className="flex justify-center border-b border-sidebar-border px-2 py-2">
        <Popover>
          <PopoverTrigger
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-accent/60 text-sidebar-foreground/80 transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60"
            title={`${s.selectedFamily?.name || 'No family'} / ${s.selectedPatient ? (s.selectedPatient.preferred_name || s.selectedPatient.legal_name) : 'No member'}`}
            aria-label="Select family or member"
          >
            <UsersRound className="h-4 w-4" />
          </PopoverTrigger>
          <PopoverContent side="right" align="start" sideOffset={24} className="w-72 p-3">
            <div className="mb-3 flex gap-1 rounded-lg bg-muted/50 p-1">
              <button
                type="button"
                className={cn('flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-all duration-200', pickerMode === 'family' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                onClick={() => setPickerMode('family')}
              >
                Family
              </button>
              <button
                type="button"
                className={cn('flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-all duration-200', pickerMode === 'member' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                onClick={() => setPickerMode('member')}
              >
                Member
              </button>
            </div>
            {pickerMode === 'family' ? (
              <div className="relative">
                <label className="mb-1 block text-[11px] text-muted-foreground">Family</label>
                <select className={sel} value={s.familyId} onChange={e => { s.setFamilyId(e.target.value); s.setSelectedPatientId(''); s.setSelectedCaseId('') }}>
                  <option value="">Select family</option>
                  {s.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-[1.55rem] h-3.5 w-3.5 text-muted-foreground" />
              </div>
            ) : (
              <div className="relative">
                <label className="mb-1 block text-[11px] text-muted-foreground">Member</label>
                <select className={sel} value={s.selectedPatientId} onChange={e => { s.setSelectedPatientId(e.target.value); s.setSelectedCaseId('') }} disabled={!s.familyId}>
                  <option value="">{s.familyId ? 'Select member' : 'Select family first'}</option>
                  {s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-[1.55rem] h-3.5 w-3.5 text-muted-foreground" />
              </div>
            )}
            <p className="mt-3 truncate text-[11px] text-muted-foreground">
              {s.selectedFamily?.name || 'No family'} · {s.selectedPatient ? (s.selectedPatient.preferred_name || s.selectedPatient.legal_name) : 'No member'}
            </p>
          </PopoverContent>
        </Popover>
      </div>
    )
  }

  return (
    <div className="space-y-2 border-b border-sidebar-border px-3 py-3">
      <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Context</p>
      <div className="relative">
        <label className="mb-1 block text-[11px] text-muted-foreground">Family</label>
        <select className={sel} value={s.familyId} onChange={e => { s.setFamilyId(e.target.value); s.setSelectedPatientId(''); s.setSelectedCaseId('') }}>
          <option value="">Select family</option>
          {s.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-[1.55rem] h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className="relative">
        <label className="mb-1 block text-[11px] text-muted-foreground">Member</label>
        <select className={sel} value={s.selectedPatientId} onChange={e => { s.setSelectedPatientId(e.target.value); s.setSelectedCaseId('') }} disabled={!s.familyId}>
          <option value="">{s.familyId ? 'Select member' : 'Select family first'}</option>
          {s.patients.map(p => <option key={p.id} value={p.id}>{p.preferred_name || p.legal_name}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-[1.55rem] h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className="relative">
        <label className="mb-1 block text-[11px] text-muted-foreground">Case</label>
        <select className={sel} value={s.selectedCaseId} onChange={e => s.setSelectedCaseId(e.target.value)} disabled={!s.selectedPatientId}>
          <option value="">{!s.selectedPatientId ? 'Select member first' : s.cases.length ? 'Select case' : 'No cases yet'}</option>
          {s.cases.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-[1.55rem] h-3.5 w-3.5 text-muted-foreground" />
      </div>
    </div>
  )
}

export function SidebarLayout({
  active,
  onNavigate,
  title = 'MEDICAL HUB',
  onLogout,
  children,
}: {
  active: NavKey
  onNavigate: (key: NavKey) => void
  title?: string
  onLogout?: () => void
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [theme, setTheme] = React.useState<Theme>(() => (typeof window === 'undefined' ? 'light' : getStoredTheme()))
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

  const extraLabels: Partial<Record<NavKey, string>> = { timeline: 'Timeline', medschedules: 'Medication schedules' }
  const activeLabel = navItems.find((i) => i.key === active)?.label || extraLabels[active]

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

      <SidebarSelectors collapsed={collapsed} mobile={mobile} />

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

      <div className={cn('shrink-0 border-t border-sidebar-border p-3', collapsed && !mobile && 'px-2')}>
        <div className={cn('flex items-center', collapsed && !mobile ? 'justify-center' : 'justify-between gap-2')}>
          {(!collapsed || mobile) && <div className="text-[11px] leading-relaxed text-muted-foreground/90">Kunnankada Tech Inc. 2026</div>}
          <div className="flex items-center gap-1">
            <div className={cn('flex items-center justify-center', collapsed && !mobile ? 'size-8' : 'min-h-9')}>
              <UserButton appearance={{ elements: { avatarBox: collapsed && !mobile ? 'size-7' : 'size-8' } }} />
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Log out"
                aria-label="Log out"
                className={cn('inline-flex items-center justify-center rounded-lg text-muted-foreground transition hover:bg-sidebar-accent hover:text-sidebar-foreground', collapsed && !mobile ? 'size-8' : 'size-9')}
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
            <ThemeToggleButton isDark={theme === 'dark'} onToggle={() => setTheme(t => toggleTheme(t))} className={cn('shrink-0', collapsed && !mobile ? 'size-8 p-1.5' : 'size-9 p-1.5')} />
          </div>
        </div>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden [padding-top:max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-sm transition hover:bg-accent"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">{title}</p>
            {activeLabel && <p className="truncate text-xs text-muted-foreground">{activeLabel}</p>}
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-foreground/30"
              onClick={() => setMobileOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
            <motion.aside
              className="absolute inset-y-3 left-3 flex w-[18.5rem] max-w-[86vw] flex-col overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl"
              initial={{ x: -24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            >
              <SidebarContent mobile />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop floating sidebar */}
      <aside
        className={cn(
          'fixed inset-y-4 left-4 z-40 hidden flex-col rounded-2xl border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-lg transition-[width] duration-200 ease-out lg:flex',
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
        <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7 [padding-bottom:max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="space-y-6 min-w-0">
            {children}
          </div>
        </main>
        <footer className="mx-auto w-full max-w-7xl px-4 pb-6 pt-2 text-center text-xs text-muted-foreground sm:px-6 lg:px-8 [padding-bottom:max(1.5rem,env(safe-area-inset-bottom))]">
          Kunnankada Tech Inc. 2026
        </footer>
      </div>
    </div>
  )
}
