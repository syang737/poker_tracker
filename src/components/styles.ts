export const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-base text-slate-100 ' +
  'placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none'

export function netClass(net: number | null | undefined): string {
  if (net == null || net === 0) return 'text-slate-300'
  return net > 0 ? 'text-emerald-400' : 'text-red-400'
}
