// Dev-only identity seam for synthetic local data. The production bundle keeps the
// Clerk gate: import.meta.env.DEV is false after `vite build`.
export const DEV_AUTH_USER_ID = '00000000-0000-4000-8000-000000000001'

export function isDevAuthDisabled(): boolean {
  return import.meta.env.DEV && String(import.meta.env.VITE_AUTH_DISABLED || '').toLowerCase() === 'true'
}
