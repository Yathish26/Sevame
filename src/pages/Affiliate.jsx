import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import SignInCard from '../components/SignInCard.jsx'

// Affiliate dashboard — data from GET /affiliate on the Sevamein API.

// joined -> kyc (DigiLocker verified) -> earned (first task completed, reward due)
const STAGES = {
  joined: { label: 'Joined', cls: 'from-slate-100 to-slate-200 text-slate-700' },
  kyc: { label: 'KYC Verified', cls: 'from-sky-100 to-blue-100 text-sky-800' },
  earned: { label: 'Reward Earned', cls: 'from-emerald-100 to-teal-100 text-emerald-800' },
}

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'joined', label: 'Joined' },
  { key: 'kyc', label: 'KYC Verified' },
  { key: 'earned', label: 'Reward Earned' },
]

const inr = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

const cardCls = 'bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 shadow-lg shadow-slate-200/40'

function Affiliate() {
  const { user, showToast } = useApp()
  const [data, setData] = useState(null) // null while loading
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  const load = useCallback(async () => {
    setError('')
    try {
      setData(await api('/affiliate'))
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  if (!user) {
    return (
      <section className="app-view max-w-xl mx-auto">
        <div className={`${cardCls} p-6 sm:p-8`}>
          <SignInCard
            title="Your affiliate dashboard"
            text="Sign in to get your referral link, see who joined Seva Mein with it, and track your 5% rewards."
          />
        </div>
      </section>
    )
  }

  if (error && !data) {
    return (
      <section className="app-view max-w-xl mx-auto">
        <div className={`${cardCls} p-6 sm:p-8 space-y-3`}>
          <h1 className="text-lg font-extrabold text-slate-900 font-display">Couldn&apos;t load your affiliate dashboard</h1>
          <p className="text-sm text-rose-700">{error}</p>
          <button
            type="button"
            onClick={load}
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 text-white shadow-md"
          >
            Try again
          </button>
        </div>
      </section>
    )
  }

  if (!data) {
    return (
      <section className="app-view space-y-6" aria-label="Loading affiliate dashboard">
        <div className="h-48 rounded-[1.75rem] bg-slate-100/80 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-[1.5rem] bg-slate-100/80 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-[1.75rem] bg-slate-100/80 animate-pulse" />
      </section>
    )
  }

  const { affiliate: me, stats, referrals, leaderboard, rewardPercent } = data
  const rows = filter === 'all' ? referrals : referrals.filter((r) => r.stage === filter)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(me.affiliateLink)
      showToast('Affiliate link copied! Share it with friends in Mangaluru.', 'success')
    } catch {
      showToast('Could not copy automatically — select the link and press Ctrl+C / Cmd+C.', 'warn')
    }
  }

  const share = () => {
    const text = `Join me on Seva Mein — get help nearby or earn by helping neighbours in Mangaluru! ${me.affiliateLink}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  }

  const statCards = [
    { label: 'People Joined', value: stats.joined, sub: 'via your link', cls: 'from-[#0F5257] to-teal-800 text-white', subCls: 'text-teal-100' },
    {
      label: 'KYC Verified',
      value: stats.kycVerified,
      sub: `${stats.joined - stats.kycVerified} yet to verify`,
      cls: 'from-sky-50 to-blue-50 text-sky-950 border border-sky-200',
      subCls: 'text-sky-700',
    },
    {
      label: 'First Task Done',
      value: stats.firstTaskDone,
      sub: 'referrals that earned you a reward',
      cls: 'from-amber-50 to-orange-50 text-amber-950 border border-amber-200',
      subCls: 'text-amber-700',
    },
    {
      label: 'Total Earned',
      value: inr(stats.totalEarned),
      sub: 'transferred after OTP & dispute clearance',
      cls: 'from-emerald-50 to-teal-50 text-emerald-950 border border-emerald-200',
      subCls: 'text-emerald-700',
    },
  ]

  return (
    <section className="app-view space-y-6">
      {/* Header + link */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-7 ${cardCls} p-6 sm:p-8 space-y-5`}>
          <div className="flex items-center gap-4">
            <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0F5257] to-teal-800 text-amber-400 flex items-center justify-center text-lg font-extrabold shadow-md shrink-0">
              {me.initials}
            </span>
            <div className="min-w-0">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">Affiliate Dashboard</span>
              <h1 className="text-2xl font-extrabold text-slate-900 font-display truncate">Hi, {me.name} 👋</h1>
              <p className="text-xs sm:text-sm text-slate-600">
                {me.username} • Code <strong className="text-[#0F5257]">{me.referralCode}</strong>
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700">
            {stats.joined === 0 ? (
              'Nobody has joined with your link yet — share it to get started.'
            ) : (
              <>
                <strong className="text-2xl font-extrabold text-[#0F5257] align-middle">{stats.joined}</strong>{' '}
                {stats.joined === 1 ? 'person has' : 'people have'} joined Seva Mein with your link so far.
              </>
            )}
          </p>

          <div className="space-y-2">
            <label htmlFor="affLink" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Your Unique Affiliate Link
            </label>
            <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border-2 border-amber-300/80 shadow-sm">
              <input
                id="affLink"
                type="text"
                readOnly
                value={me.affiliateLink}
                onFocus={(e) => e.target.select()}
                className="w-full min-w-0 bg-transparent px-2.5 py-1.5 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={copy}
                className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-md transition-all hover:scale-105 active:scale-95"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={share}
                className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white shadow-md transition-all hover:scale-105 active:scale-95"
              >
                WhatsApp
              </button>
            </div>
          </div>
        </div>

        {/* How it works */}
        <div className="lg:col-span-5 bg-gradient-to-br from-amber-100/95 via-orange-50 to-rose-50/80 rounded-[1.75rem] border border-amber-300/80 p-6 shadow-lg shadow-amber-200/40 space-y-3">
          <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-md">
            🔥 Refer &amp; Earn {rewardPercent}%
          </span>
          <h2 className="text-lg font-extrabold text-slate-900 font-display">How you earn</h2>
          <ol className="space-y-2.5 text-xs sm:text-sm text-slate-700">
            {[
              ['Share', 'Send your link to friends, classmates and neighbours.'],
              ['They join', 'Your friend signs up and completes DigiLocker KYC.'],
              ['First task', 'They finish their first paid task with OTP confirmation.'],
              ['You earn', `${rewardPercent}% of that task value is transferred to you — once per referral.`],
            ].map(([head, body], i) => (
              <li key={head} className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-white/90 border border-amber-300 text-amber-800 flex items-center justify-center text-xs font-extrabold shrink-0">
                  {i + 1}
                </span>
                <span>
                  <strong>{head}:</strong> {body}
                </span>
              </li>
            ))}
          </ol>
          <Link to="/policies" className="inline-block text-xs font-bold text-[#0F5257] hover:underline">
            Read the affiliate policy →
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((s) => (
          <div key={s.label} className={`rounded-[1.5rem] p-4 sm:p-5 bg-gradient-to-br shadow-md ${s.cls}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">{s.label}</p>
            <p className="text-2xl sm:text-3xl font-extrabold font-display mt-1">{s.value}</p>
            <p className={`text-[11px] mt-0.5 ${s.subCls}`}>{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Referrals list */}
        <div className={`lg:col-span-8 ${cardCls} p-5 sm:p-6 space-y-4`}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 font-display">People who joined with your link</h2>
              <p className="text-xs text-slate-500">
                Showing {rows.length} of {stats.joined}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                    filter === f.key ? 'bg-[#0F5257] text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {rows.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center">
                {referrals.length === 0 ? 'No one has joined with your link yet.' : 'No referrals at this stage yet.'}
              </p>
            )}
            {rows.map((r) => {
              const st = STAGES[r.stage] || STAGES.joined
              return (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-gradient-to-r from-[#F6F5F2] to-slate-50 border border-slate-200 flex items-center gap-3 text-xs hover:border-slate-300 transition-colors"
                >
                  <span className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-[#0F5257] flex items-center justify-center font-extrabold shrink-0">
                    {r.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 truncate">{r.name}</p>
                    <p className="text-slate-500 truncate">
                      {r.username}
                      {r.area && ` • ${r.area}`} • Joined {fmtDate(r.joinedAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <span className={`inline-block px-2.5 py-1 rounded-full font-bold bg-gradient-to-r ${st.cls}`}>{st.label}</span>
                    <p className="font-bold text-slate-700">{r.reward != null ? inr(r.reward) : '—'}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Leaderboard */}
        <div className={`lg:col-span-4 ${cardCls} p-5 sm:p-6 space-y-4 h-fit`}>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 font-display">Top Affiliates</h2>
            <p className="text-xs text-slate-500">People who joined this month</p>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-xs text-slate-500">No referrals this month yet — be the first on the board!</p>
          ) : (
            <ol className="space-y-2">
              {leaderboard.map((a, i) => (
                <li
                  key={`${a.name}-${i}`}
                  className={`flex items-center gap-3 p-3 rounded-2xl border text-xs ${a.me ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`}
                >
                  <span className="w-6 text-center font-extrabold text-slate-500">{['🥇', '🥈', '🥉'][i] || i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 truncate">{a.me ? `${a.name} (You)` : a.name}</p>
                    {a.area && <p className="text-slate-500">{a.area}</p>}
                  </div>
                  <span className="font-extrabold text-[#0F5257] shrink-0">{a.joined} joined</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  )
}

export default Affiliate
