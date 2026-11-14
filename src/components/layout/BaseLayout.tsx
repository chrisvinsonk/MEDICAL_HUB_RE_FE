import React from 'react'

type NavItem = { href: string; label: string }

export function BaseLayout({
  children,
  title = 'MEDICAL HUB',
  navItems = [],
}: {
  children: React.ReactNode
  title?: string
  navItems?: NavItem[]
}) {
  return (
    <div className="min-h-screen bg-muted/50 text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-white shadow-sm">
              MH
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-foreground sm:text-xl">{title}</h1>
              <p className="text-sm text-muted-foreground">Care coordination workspace</p>
            </div>
          </div>
          {navItems.length > 0 && (
            <nav aria-label="Primary" className="flex flex-wrap gap-2">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>
      {children}
    </div>
  )
}
