import { formatNet } from '../../lib/format'
import type { MonthPoint } from '../../lib/stats'
import { netClass } from '../styles'
import { monthCount, monthShort } from './theme'

/** Table view of the monthly and cumulative charts (newest first). */
export default function MonthTable({ months, currency }: { months: MonthPoint[]; currency: string }) {
  const rows = months
    .reduce<(MonthPoint & { cum: number })[]>((acc, m) => [...acc, { ...m, cum: Math.round(((acc.at(-1)?.cum ?? 0) + m.net) * 100) / 100 }], [])
    .reverse()
  return (
    <div className="max-h-80 overflow-y-auto">
      <table className="w-full text-sm tabular-nums">
        <thead className="sticky top-0 bg-slate-900 text-xs text-slate-400">
          <tr>
            <th className="py-1.5 text-left font-medium">Month</th>
            <th className="py-1.5 text-right font-medium">Net</th>
            <th className="py-1.5 text-right font-medium">Running</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {rows.map((m) => (
            <tr key={m.key}>
              <td className="py-1.5">
                {monthShort(m.key)}
                <span className="block text-xs text-slate-500">{monthCount(m)}</span>
              </td>
              <td className={`py-1.5 text-right ${netClass(m.net)}`}>{formatNet(m.net, currency)}</td>
              <td className="py-1.5 text-right text-slate-300">{formatNet(m.cum, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
