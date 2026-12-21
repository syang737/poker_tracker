export default function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
      {children}
    </div>
  )
}
