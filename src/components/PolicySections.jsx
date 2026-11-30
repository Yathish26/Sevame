// Layout pieces for the legal pages. The text itself is edited in Admin → Policies
// (built-in defaults: src/data/policyDefaults.js) and rendered by PolicyContent.jsx.

export function PolicyCard({ id, tint, title, children }) {
  return (
    <div
      id={id}
      className={`scroll-mt-24 p-5 rounded-2xl bg-gradient-to-br from-[#F6F5F2] border border-slate-200/80 space-y-2.5 transition-colors ${tint}`}
    >
      <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
      {children}
    </div>
  )
}

export function PolicyPage({ kicker, title, subtitle, children, aside }) {
  return (
    <section className="app-view space-y-6">
      <div className="bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 p-6 sm:p-8 shadow-lg shadow-slate-200/40 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F5257]">{kicker}</span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 font-display">{title}</h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">{subtitle}</p>
          </div>
          {aside}
        </div>
        {children}
      </div>
    </section>
  )
}

export function LastUpdated({ date }) {
  if (!date) return null
  return (
    <p className="text-[11px] text-slate-500">
      Last updated {new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long' })}
    </p>
  )
}
