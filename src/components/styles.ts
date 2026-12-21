export const inputClass =
  'w-full rounded border border-line bg-surface px-4 py-3 text-base text-ink ' +
  'placeholder:text-muted/70 focus:border-ink focus:outline-none'

export function netClass(net: number | null | undefined): string {
  if (net == null || net === 0) return 'text-ink'
  return net > 0 ? 'text-sage' : 'text-loss'
}
