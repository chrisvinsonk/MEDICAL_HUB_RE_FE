import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type AiTone = 'primary' | 'neutral' | 'warning' | 'danger' | 'success'

const badgeTones: Record<AiTone, string> = {
  primary: 'bg-primary/10 text-primary ring-primary/20',
  neutral: 'bg-muted text-muted-foreground ring-border/60',
  warning: 'bg-amber-100 text-amber-900 ring-amber-300/50 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20',
  danger: 'bg-destructive/10 text-destructive ring-destructive/20',
  success: 'bg-emerald-100 text-emerald-800 ring-emerald-300/50 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20',
}

export function AiBadge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: AiTone; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', badgeTones[tone], className)}>{children}</span>
}

export function ConfidenceBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  const tone = pct >= 80 ? 'bg-primary' : pct >= 60 ? 'bg-amber-500' : 'bg-destructive'
  return (
    <div className="flex items-center gap-2" title={`Confidence ${pct}%`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all duration-300', tone)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">{label ?? `${pct}%`}</span>
    </div>
  )
}

export function AiPanelHeader({ icon, title, description, actions }: { icon?: ReactNode; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>}
        <div className="min-w-0">
          <h3 className="font-medium text-foreground">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function AiEmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
      {icon && <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>}
      <p className="font-medium text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
