export const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-base text-slate-100 ' +
  'placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none'

export function netClass(net: number | null | undefined): string {
  if (net == null || net === 0) return 'text-slate-300'
  return net > 0 ? 'text-emerald-400' : 'text-red-400'
}

export const chipSelect =
  'shrink-0 appearance-none rounded-full border border-slate-700 bg-slate-900 py-2 pr-7 pl-3.5 text-sm font-medium text-slate-200 ' +
  'bg-[length:10px] bg-[right_0.7rem_center] bg-no-repeat focus:border-slate-500 focus:outline-none'
export const caret = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%2394a3b8' stroke-width='1.5'/%3E%3C/svg%3E\")" }

