'use client'
import * as React from 'react'
import { Popover as Pop } from '@animate-ui/react/primitives/base-ui/popover'
import { cn } from '@/lib/utils'

export const Popover = ({ children, ...props }: React.ComponentProps<typeof Pop.Root>) => (
  <Pop.Root {...props}>{children}</Pop.Root>
)

export const PopoverTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }
>(({ className, children, ...props }, ref) => (
  <Pop.Trigger ref={ref as any} className={className} {...(props as any)}>
    {children}
  </Pop.Trigger>
))
PopoverTrigger.displayName = 'PopoverTrigger'

export const PopoverContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { align?: 'start' | 'center' | 'end'; side?: 'top' | 'bottom' | 'left' | 'right'; sideOffset?: number }
>(({ className, align = 'center', side = 'bottom', sideOffset = 4, children, ...props }, ref) => (
  <Pop.Portal>
    <Pop.Positioner side={side} sideOffset={sideOffset} align={align} className="z-[60]">
      <Pop.Popup
        ref={ref as any}
        className={cn(
          'origin-[var(--transform-origin)] rounded-md border border-border bg-popover p-4 text-popover-foreground shadow-md outline-none',
          className
        )}
        {...(props as any)}
      >
        {children}
      </Pop.Popup>
    </Pop.Positioner>
  </Pop.Portal>
))
PopoverContent.displayName = 'PopoverContent'
