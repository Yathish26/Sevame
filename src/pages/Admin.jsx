import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/app-context.js'
import { ADMIN_LOGOUT_EVENT, adminApi, getAdminToken, setAdminToken } from '../lib/api.js'
import DailyBarChart from '../components/admin/DailyBarChart.jsx'
import { ModalShell } from '../components/Modals.jsx'
import { ListingDetailModal, ListingStatus } from '../components/ListingCard.jsx'
import { formatPrice, hasCondition } from '../data/marketplace.js'
import { PolicyDocument, setCachedPolicy } from '../components/PolicyContent.jsx'
import { POLICY_DEFAULTS, POLICY_PLACEHOLDERS } from '../data/policyDefaults.js'
import { TRUST_PENALTIES, NON_RESPONSE_CREDIT_PERCENT, rupees } from '../data/gig.js'

const TABS = [
  { key: 'overview', label: 'Overview', icon: '📊', hint: 'Key numbers at a glance' },
  { key: 'approvals', label: 'Approvals', icon: '✅', hint: 'Requests & listings waiting for review' },
  { key: 'users', label: 'Users', icon: '👥', hint: 'Accounts, KYC, trust and bans' },
  { key: 'tasks', label: 'Tasks', icon: '🧰', hint: 'Every posted request' },
  { key: 'marketplace', label: 'Marketplace', icon: '🛒', hint: 'Items people are selling' },
  { key: 'complaints', label: 'Complaints', icon: '📵', hint: '"Host not responding" reviews & credits' },
  { key: 'tickets', label: 'Tickets', icon: '🎫', hint: 'Support tickets & complaints' },
  { key: 'sos', label: 'SOS Alerts', icon: '🚨', hint: 'Emergency alerts with GPS' },
  { key: 'policies', label: 'Policies', icon: '📜', hint: 'Privacy Policy & Terms text' },
  { key: 'panel', label: 'Panel', icon: '⚙️', hint: 'Site settings' },
]

const card = 'bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 shadow-lg shadow-slate-200/40'
const fieldCls = 'field px-3.5 py-2.5 rounded-xl'
const smallBtn = 'px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50'

const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '—')
const fmtNum = (n) => (n ?? 0).toLocaleString('en-IN')

// Status chips always carry a text label, never colour alone.
const CHIP = {
  pending: 'bg-violet-50 text-violet-800 border-violet-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  open: 'bg-sky-50 text-sky-800 border-sky-200',
  accepted: 'bg-amber-50 text-amber-900 border-amber-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  hidden: 'bg-amber-50 text-amber-900 border-amber-200',
  suspended: 'bg-rose-50 text-rose-800 border-rose-200',
  awaiting_host: 'bg-amber-50 text-amber-900 border-amber-200',
  host_responded: 'bg-sky-50 text-sky-800 border-sky-200',
  verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Open: 'bg-amber-50 text-amber-900 border-amber-200',
  'In Progress': 'bg-sky-50 text-sky-800 border-sky-200',
  Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
}
function Chip({ children, tone }) {
  return <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${CHIP[tone] || CHIP.cancelled}`}>{children}</span>
}

// Loads a paged admin list; `query` is the filter string, reload when it changes.
function usePagedList(path, key, query) {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading')
  const latest = useRef(0)

  const load = useCallback(
    async (nextPage) => {
      const requestId = ++latest.current
      setStatus('loading')
      try {
        const data = await adminApi(`${path}?${query}${query ? '&' : ''}page=${nextPage}`)
        if (requestId !== latest.current) return // a newer search/filter superseded this one
        setItems((list) => (nextPage === 1 ? data[key] : [...list, ...data[key]]))
        setTotal(data.total)
        setHasMore(data.hasMore)
        setPage(nextPage)
        setStatus('ready')
      } catch {
        if (requestId === latest.current) setStatus('error')
      }
    },
    [path, key, query],
  )

  useEffect(() => {
    load(1)
  }, [load])

  return { items, setItems, total, setTotal, hasMore, status, reload: () => load(1), more: () => load(page + 1) }
}

function ListFooter({ list }) {
  if (list.status === 'error') {
    return (
      <p className="text-center text-sm text-rose-700">
        Couldn&apos;t load.{' '}
        <button type="button" onClick={list.reload} className="font-bold underline">
          Try again
        </button>
      </p>
    )
  }
  if (list.status === 'loading') return <p className="text-center text-xs text-slate-500">Loading…</p>
  if (list.items.length === 0) return <p className="text-center text-sm text-slate-500 py-6">Nothing here.</p>
  if (!list.hasMore) return null
  return (
    <div className="text-center">
      <button type="button" onClick={list.more} className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors">
        Load more
      </button>
    </div>
  )
}

// Debounced search box value.
function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/* ---------------- Overview ---------------- */

function Stat({ label, value, hint, tone = 'text-slate-900' }) {
  return (
    <div className="p-4 rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`text-2xl sm:text-3xl font-extrabold mt-1 ${tone}`}>{value}</p>
      {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
    </div>
  )
}

function Group({ title, children }) {
  return (
    <div className="space-y-2.5">
      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{children}</div>
    </div>
  )
}

function Overview({ goTo }) {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setStats(await adminApi('/admin/stats'))
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <div className={`${card} p-6 text-sm text-rose-700`}>
        {error}{' '}
        <button type="button" onClick={load} className="font-bold underline">
          Retry
        </button>
      </div>
    )
  }
  if (!stats) return <div className="h-96 rounded-[1.75rem] bg-white/70 border border-slate-200/80 animate-pulse" aria-label="Loading stats" />

  const { users, tasks, rewards, tickets, sos, series } = stats
  const listingsPending = stats.listings?.pending || 0
  const complaintsToReview = stats.complaints?.toReview || 0

  return (
    <div className="space-y-6">
      {(sos.open > 0 || tickets.Open > 0 || tasks.pending > 0 || listingsPending > 0 || complaintsToReview > 0) && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center gap-3 text-sm text-rose-900">
          <span className="font-extrabold">⚠ Needs attention:</span>
          {complaintsToReview > 0 && (
            <button type="button" onClick={() => goTo('complaints')} className="font-bold underline">
              {complaintsToReview} non-response complaint{complaintsToReview > 1 ? 's' : ''} to review
            </button>
          )}
          {listingsPending > 0 && (
            <button type="button" onClick={() => goTo('marketplace')} className="font-bold underline">
              {listingsPending} marketplace listing{listingsPending > 1 ? 's' : ''} awaiting approval
            </button>
          )}
          {tasks.pending > 0 && (
            <button type="button" onClick={() => goTo('approvals')} className="font-bold underline">
              {tasks.pending} request{tasks.pending > 1 ? 's' : ''} awaiting approval
            </button>
          )}
          {sos.open > 0 && (
            <button type="button" onClick={() => goTo('sos')} className="font-bold underline">
              {sos.open} unhandled SOS alert{sos.open > 1 ? 's' : ''}
            </button>
          )}
          {tickets.Open > 0 && (
            <button type="button" onClick={() => goTo('tickets')} className="font-bold underline">
              {tickets.Open} open ticket{tickets.Open > 1 ? 's' : ''}
            </button>
          )}
        </div>
      )}

      <Group title="Users">
        <Stat label="Total users" value={fmtNum(users.total)} hint={`+${fmtNum(users.new7d)} in last 7 days`} tone="text-[#0F5257]" />
        <Stat label="KYC verified" value={fmtNum(users.kycVerified)} hint={users.total ? `${Math.round((users.kycVerified / users.total) * 100)}% of users` : '—'} />
        <Stat label="Low trust (<10)" value={fmtNum(users.lowTrust)} />
        <Stat label="Suspended / Banned" value={`${fmtNum(users.suspended)} / ${fmtNum(users.banned)}`} hint={`${users.admins} admin${users.admins === 1 ? '' : 's'}`} />
      </Group>

      <Group title="Tasks">
        <Stat
          label="Total tasks"
          value={fmtNum(tasks.total)}
          hint={`+${fmtNum(tasks.new7d)} in last 7 days · ${fmtNum(tasks.pending)} awaiting approval · ${fmtNum(tasks.rejected)} rejected`}
          tone="text-[#0F5257]"
        />
        <Stat label="Open" value={fmtNum(tasks.open)} hint={`₹${fmtNum(rewards.open)} in rewards`} />
        <Stat label="In progress" value={fmtNum(tasks.accepted)} hint={`₹${fmtNum(rewards.accepted)} in rewards`} />
        <Stat label="Completed" value={fmtNum(tasks.completed)} hint={`₹${fmtNum(rewards.completed)} paid out · ${fmtNum(tasks.cancelled)} cancelled`} />
      </Group>

      <Group title="Support & Safety">
        <Stat label="Open tickets" value={fmtNum(tickets.Open)} tone={tickets.Open ? 'text-amber-700' : 'text-slate-900'} />
        <Stat label="In progress" value={fmtNum(tickets['In Progress'])} />
        <Stat label="Resolved" value={fmtNum(tickets.Resolved)} />
        <Stat label="Unhandled SOS" value={fmtNum(sos.open)} hint={`${fmtNum(sos.total)} total alerts`} tone={sos.open ? 'text-rose-700' : 'text-slate-900'} />
      </Group>

      <div className="grid lg:grid-cols-2 gap-4">
        <DailyBarChart title="New sign-ups per day" series={series.signups} unit="sign-ups" />
        <DailyBarChart title="New tasks per day" series={series.tasks} unit="tasks" />
      </div>
    </div>
  )
}

/* ---------------- Users ---------------- */

const USER_FILTERS = [
  ['all', 'All'],
  ['kyc', 'KYC verified'],
  ['unverified', 'Not verified'],
  ['lowTrust', 'Low trust'],
  ['suspended', 'Suspended'],
  ['banned', 'Banned'],
  ['admins', 'Admins'],
]

function UsersTab() {
  const { showToast, user: me } = useApp()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const q = useDebounced(search)
  const list = usePagedList('/admin/users', 'users', `filter=${filter}&search=${encodeURIComponent(q)}`)
  const [busyId, setBusyId] = useState(null)

  const act = async (u, action, confirmText, extra = {}) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusyId(u.id)
    try {
      const data = await adminApi(`/admin/users/${u.id}`, { method: 'PATCH', body: { action, ...extra } })
      list.setItems((items) => items.map((x) => (x.id === u.id ? data.user : x)))
      showToast(`${u.username}: updated`, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div className="flex flex-col sm:flex-row gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, @username, email or phone…" className={fieldCls} aria-label="Search users" />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className={`${fieldCls} sm:w-48`} aria-label="Filter users">
          {USER_FILTERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} users</p>

      <div className="space-y-2.5">
        {list.items.map((u) => {
          const busy = busyId === u.id
          const isMe = me?.id === u.id
          return (
            <div key={u.id} className="p-3.5 rounded-2xl border border-slate-200 bg-[#F6F5F2]/60 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900 text-sm">
                    {u.name} <span className="font-semibold text-slate-500">{u.username}</span>
                    {u.role === 'admin' && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold align-middle">ADMIN</span>}
                  </p>
                  <p className="text-xs text-slate-600 break-all">
                    {u.email}
                    {u.phone ? ` · ${u.phone}` : ''}
                    {u.area ? ` · ${u.area}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Joined {fmtDate(u.createdAt)}
                    {' · '}
                    {u.referredBy ? (
                      <>
                        Referred by{' '}
                        <span className="font-bold text-amber-800">
                          {u.referredBy.name} {u.referredBy.username}
                        </span>{' '}
                        <span className="text-slate-400">({u.referredBy.referralCode})</span>
                      </>
                    ) : (
                      'No referrer'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">Trust {u.trustScore}/30</span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">
                    {fmtNum(u.totalPoints)} pts · {u.badge}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md border ${u.kycVerified ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                    {u.kycVerified ? '✓ KYC' : 'KYC pending'}
                  </span>
                  {u.strikes > 0 && <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">Strikes {u.strikes}</span>}
                  {u.suspendedUntil && <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900">Suspended till {new Date(u.suspendedUntil).toLocaleDateString('en-IN')}</span>}
                  {u.banned && <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800">Banned</span>}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {u.kycVerified ? (
                  <button type="button" disabled={busy} onClick={() => act(u, 'revokeKyc', `Revoke KYC for ${u.username}?`)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                    Revoke KYC
                  </button>
                ) : (
                  <button type="button" disabled={busy} onClick={() => act(u, 'verifyKyc', `Mark ${u.username} as KYC verified?`)} className={`${smallBtn} bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100`}>
                    Verify KYC
                  </button>
                )}
                {!isMe && (
                  // One reviewed reason per interaction; the deduction depends on the reason.
                  <select
                    value=""
                    disabled={busy}
                    aria-label={`Deduct trust from ${u.username}`}
                    onChange={(e) => {
                      const p = TRUST_PENALTIES.find((x) => x.key === e.target.value)
                      if (p) {
                        act(u, 'deductTrust', `Deduct ${p.points} trust points from ${u.username} (${p.side}: ${p.label})? Reaching 0 suspends (1st) or bans (2nd).`, {
                          reason: p.key,
                        })
                      }
                    }}
                    className={`${smallBtn} bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 cursor-pointer`}
                  >
                    <option value="">− Deduct trust…</option>
                    {['Worker', 'Host'].map((side) => (
                      <optgroup key={side} label={side}>
                        {TRUST_PENALTIES.filter((p) => p.side === side).map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label} (−{p.points})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                )}
                {u.credits > 0 && <span className="px-2 py-1.5 text-[11px] font-bold text-emerald-800">Credit {rupees(u.credits)}</span>}
                {u.trustScore < 30 && (
                  <button type="button" disabled={busy} onClick={() => act(u, 'resetTrust', `Reset ${u.username}'s trust to 30?`)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                    Reset trust
                  </button>
                )}
                {u.suspendedUntil && (
                  <button type="button" disabled={busy} onClick={() => act(u, 'liftSuspension')} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                    Lift suspension
                  </button>
                )}
                {!isMe &&
                  (u.banned ? (
                    <button type="button" disabled={busy} onClick={() => act(u, 'unban', `Unban ${u.username}?`)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                      Unban
                    </button>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => act(u, 'ban', `Permanently ban ${u.username}?`)} className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}>
                      Ban
                    </button>
                  ))}
              </div>
            </div>
          )
        })}
      </div>
      <ListFooter list={list} />
    </div>
  )
}

/* ---------------- Tasks ---------------- */

const statusLabel = (s) => (s === 'accepted' ? 'in progress' : s === 'pending' ? 'awaiting approval' : s === 'hidden' ? 'temporarily hidden' : s)
const canTakeDown = (t) => ['pending', 'open', 'hidden', 'accepted'].includes(t.status)

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-3 py-2 border-b border-slate-100 last:border-0">
      <dt className="sm:w-32 shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-800 break-words min-w-0">{children}</dd>
    </div>
  )
}

// Full details of one task; opens from the "View" button (desktop table and phone cards).
function TaskDetailModal({ task: t, onClose, onTakeDown, onDelete }) {
  return (
    <ModalShell title={t.title} onClose={onClose} size="max-w-lg">
      {(t.photoMediumUrl || t.photoUrl) && (
        <a href={t.photoUrl || t.photoMediumUrl} target="_blank" rel="noreferrer" aria-label="Open the full-size photo">
          <img src={t.photoMediumUrl || t.photoUrl} alt="" className="w-full max-h-64 object-cover rounded-xl border border-slate-200 bg-slate-100" />
        </a>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={t.status}>{statusLabel(t.status)}</Chip>
        <span className="text-xs text-slate-500">{t.id}</span>
        {t.rating && <span className="text-xs text-amber-600 font-bold">{t.rating}★</span>}
      </div>

      {t.status === 'rejected' && t.rejectionReason && (
        <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          <strong>Rejection reason:</strong> {t.rejectionReason}
        </p>
      )}

      {t.description && <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">{t.description}</p>}

      <dl>
        <DetailRow label="Category">
          {t.category}
          {t.urgency ? ` · ${t.urgency} urgency` : ''}
        </DetailRow>
        <DetailRow label="Area">
          {t.area}
          {t.coverageKm != null ? ` · ${t.coverageKm} km` : ''}
        </DetailRow>
        <DetailRow label="Reward">
          ₹{fmtNum(t.reward)}
          {t.maxBudget != null && t.maxBudget !== t.reward ? ` (max ₹${fmtNum(t.maxBudget)})` : ''}
        </DetailRow>
        {t.deadline && <DetailRow label="Deadline">{t.deadline}</DetailRow>}
        <DetailRow label="Poster">
          {t.poster}
          {t.posterTrust != null && ` · Trust ${t.posterTrust}/30`}
          {t.posterKyc != null && (t.posterKyc ? ' · ✓ KYC' : ' · KYC pending')}
        </DetailRow>
        {t.helper && <DetailRow label="Helper">{t.helper}</DetailRow>}
        <DetailRow label="Contact">
          {t.contactPhone ? `${t.contactPhone} · ${t.unlockCount}/5 unlocks · batch ${t.unlockBatch}` : 'No contact number (older request)'}
        </DetailRow>
        <DetailRow label="Posted">{fmtDate(t.createdAt)}</DetailRow>
      </dl>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {canTakeDown(t) && (
          <button type="button" onClick={() => onTakeDown(t)} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100 transition-colors">
            Take down
          </button>
        )}
        <button type="button" onClick={() => onDelete(t)} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-700 text-white hover:bg-rose-800 transition-colors">
          Delete
        </button>
        <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors">
          Close
        </button>
      </div>
    </ModalShell>
  )
}

function TasksTab() {
  const { showToast, refreshJobs } = useApp()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const q = useDebounced(search)
  const list = usePagedList('/admin/tasks', 'tasks', `status=${status}&search=${encodeURIComponent(q)}`)
  const [viewingId, setViewingId] = useState(null)
  const viewing = list.items.find((x) => x.id === viewingId) // stays in sync after a take-down
  const closeView = useCallback(() => setViewingId(null), [])

  const cancel = async (t) => {
    if (!window.confirm(`Take down ${t.id} "${t.title}"? It will be cancelled for everyone.`)) return
    try {
      const data = await adminApi(`/admin/tasks/${encodeURIComponent(t.id)}/cancel`, { method: 'POST' })
      list.setItems((items) => items.map((x) => (x.id === t.id ? { ...x, status: 'cancelled' } : x)))
      refreshJobs()
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  // Removes the task from the database for good (any status).
  const remove = async (t) => {
    if (!window.confirm(`Delete ${t.id} "${t.title}" permanently?\n\nIt will be removed from the database for everyone. This cannot be undone.`)) return
    try {
      const data = await adminApi(`/admin/tasks/${encodeURIComponent(t.id)}`, { method: 'DELETE' })
      list.setItems((items) => items.filter((x) => x.id !== t.id))
      list.setTotal((n) => Math.max(0, n - 1))
      if (viewingId === t.id) setViewingId(null)
      refreshJobs()
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const viewBtn = (t) => (
    <button type="button" onClick={() => setViewingId(t.id)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
      View
    </button>
  )
  const takeDownBtn = (t) =>
    canTakeDown(t) && (
      <button type="button" onClick={() => cancel(t)} className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}>
        Take down
      </button>
    )
  const deleteBtn = (t) => (
    <button type="button" onClick={() => remove(t)} className={`${smallBtn} bg-rose-700 text-white hover:bg-rose-800`}>
      Delete
    </button>
  )

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div className="flex flex-col sm:flex-row gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, title, area or category…" className={fieldCls} aria-label="Search tasks" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${fieldCls} sm:w-44`} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="pending">Awaiting approval</option>
          <option value="rejected">Rejected</option>
          <option value="open">Open</option>
          <option value="hidden">Temporarily hidden</option>
          <option value="accepted">In progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="suspended">Suspended (timepass)</option>
        </select>
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} tasks</p>

      {/* Phone: cards instead of the wide table */}
      <div className="space-y-2.5 sm:hidden">
        {list.items.map((t) => (
          <div key={t.id} className="p-3.5 rounded-2xl border border-slate-200 bg-[#F6F5F2]/60 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-sm break-words">{t.title}</p>
                <p className="text-slate-500">
                  {t.id} · {t.category}
                </p>
              </div>
              <p className="font-extrabold text-slate-900 shrink-0">₹{fmtNum(t.reward)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip tone={t.status}>{statusLabel(t.status)}</Chip>
              <span className="text-slate-600">📍 {t.area}</span>
            </div>
            <p className="text-slate-600">
              {t.poster}
              {t.helper ? ` → ${t.helper}` : ''} · {fmtDate(t.createdAt)}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {viewBtn(t)}
              {takeDownBtn(t)}
              {deleteBtn(t)}
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full min-w-[720px] text-xs">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="py-2 px-2">Task</th>
              <th className="py-2 px-2">Area</th>
              <th className="py-2 px-2 text-right">Reward</th>
              <th className="py-2 px-2">Status</th>
              <th className="py-2 px-2">Poster → Helper</th>
              <th className="py-2 px-2">Posted</th>
              <th className="py-2 px-2" />
            </tr>
          </thead>
          <tbody>
            {list.items.map((t) => (
              <tr key={t.id} className="border-t border-slate-100 align-top">
                <td className="py-2.5 px-2">
                  <p className="font-bold text-slate-900">{t.title}</p>
                  <p className="text-slate-500">
                    {t.id} · {t.category} · {t.urgency}
                  </p>
                  {t.photoUrl && (
                    <a href={t.photoUrl} target="_blank" rel="noreferrer" className="font-bold text-[#0F5257] hover:underline">
                      📷 View photo
                    </a>
                  )}
                </td>
                <td className="py-2.5 px-2">{t.area}</td>
                <td className="py-2.5 px-2 text-right font-bold">₹{fmtNum(t.reward)}</td>
                <td className="py-2.5 px-2">
                  <Chip tone={t.status}>{statusLabel(t.status)}</Chip>
                  {t.status === 'rejected' && t.rejectionReason && <p className="mt-1 text-rose-700">{t.rejectionReason}</p>}
                  {t.rating && <p className="mt-1 text-amber-600 font-bold">{t.rating}★</p>}
                </td>
                <td className="py-2.5 px-2">
                  <p>{t.poster}</p>
                  {t.helper && <p className="text-slate-500">→ {t.helper}</p>}
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">{fmtDate(t.createdAt)}</td>
                <td className="py-2.5 px-2 text-right">
                  <div className="flex justify-end gap-1.5">
                    {viewBtn(t)}
                    {takeDownBtn(t)}
                    {deleteBtn(t)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ListFooter list={list} />

      {viewing && <TaskDetailModal task={viewing} onClose={closeView} onTakeDown={cancel} onDelete={remove} />}
    </div>
  )
}

/* ---------------- Approvals ---------------- */

// New requests wait here (status "pending") until an admin approves them onto the public feed.
function ApprovalsTab() {
  const { showToast, refreshJobs } = useApp()
  const list = usePagedList('/admin/tasks', 'tasks', 'status=pending')
  const [busyId, setBusyId] = useState(null)
  const [rejecting, setRejecting] = useState(null) // task id whose reject form is open
  const [reason, setReason] = useState('')

  const drop = (id) => list.setItems((items) => items.filter((x) => x.id !== id))

  const approve = async (t) => {
    setBusyId(t.id)
    try {
      const data = await adminApi(`/admin/tasks/${encodeURIComponent(t.id)}/approve`, { method: 'POST' })
      drop(t.id)
      refreshJobs() // show it on the public feed straight away
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
      if (err.status === 409) drop(t.id) // already handled elsewhere
    } finally {
      setBusyId(null)
    }
  }

  const reject = async (t) => {
    setBusyId(t.id)
    try {
      const data = await adminApi(`/admin/tasks/${encodeURIComponent(t.id)}/reject`, { method: 'POST', body: { reason: reason.trim() } })
      drop(t.id)
      setRejecting(null)
      setReason('')
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
      if (err.status === 409) drop(t.id)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 font-display">Requests awaiting approval</h2>
          <p className="text-xs text-slate-600">Approved requests go live on the public feed. Rejected ones stay private, and the poster sees your reason.</p>
        </div>
        <button type="button" onClick={list.reload} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
          Refresh
        </button>
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} pending</p>

      <div className="space-y-3">
        {list.items.map((t) => {
          const busy = busyId === t.id
          return (
            <div key={t.id} className="p-4 rounded-2xl border border-violet-200 bg-violet-50/40 space-y-3">
              <div className="flex flex-col sm:flex-row gap-4">
                {t.photoMediumUrl && (
                  <a href={t.photoUrl || t.photoMediumUrl} target="_blank" rel="noreferrer" className="shrink-0" aria-label="Open the reference photo">
                    <img src={t.photoMediumUrl} alt="" loading="lazy" className="w-full sm:w-40 h-40 object-cover rounded-xl border border-slate-200 bg-slate-100" />
                  </a>
                )}
                <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                  <p className="font-extrabold text-slate-900 text-sm">{t.title}</p>
                  <p className="text-slate-500">
                    {t.id} · {t.category} · {t.urgency} urgency · submitted {fmtDate(t.createdAt)}
                  </p>
                  <p className="text-slate-800 whitespace-pre-wrap break-words">{t.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1 font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">📍 {t.area} · {t.coverageKm} km</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">
                      ₹{fmtNum(t.reward)} (max ₹{fmtNum(t.maxBudget ?? t.reward)})
                    </span>
                    {t.deadline && <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">⏰ {t.deadline}</span>}
                  </div>
                  <p className="text-slate-700 pt-1">
                    Posted by <strong>{t.poster}</strong>
                    {t.posterTrust != null && ` · Trust ${t.posterTrust}/30`}
                    {t.posterKyc ? ' · ✓ KYC' : ' · KYC pending'}
                  </p>
                </div>
              </div>

              {rejecting === t.id ? (
                <div className="space-y-2">
                  <label htmlFor={`reject-${t.id}`} className="block text-xs font-bold text-slate-700">
                    Reason (shown to the poster, optional)
                  </label>
                  <textarea
                    id={`reject-${t.id}`}
                    rows={2}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Prohibited item, missing details, unsafe venue…"
                    className={`${fieldCls} w-full text-xs`}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" disabled={busy} onClick={() => reject(t)} className={`${smallBtn} bg-rose-700 text-white hover:bg-rose-800`}>
                      {busy ? 'Rejecting…' : 'Confirm reject'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejecting(null)
                        setReason('')
                      }}
                      className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={busy} onClick={() => approve(t)} className={`${smallBtn} bg-emerald-600 text-white hover:bg-emerald-700`}>
                    {busy ? 'Approving…' : '✓ Approve & publish'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setRejecting(t.id)
                      setReason('')
                    }}
                    className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}
                  >
                    ✕ Reject
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {list.status === 'ready' && list.items.length === 0 ? (
        <p className="text-center text-sm text-slate-500 py-6">🎉 No requests waiting for approval.</p>
      ) : (
        <ListFooter list={list} />
      )}
    </div>
  )
}

/* ---------------- Marketplace ---------------- */

// Admin rows -> the shape ListingDetailModal expects.
const asListingCard = (l) => ({ ...l, sellerName: l.seller, sellerUsername: '', sellerTrust: l.sellerTrust ?? '—' })

// Sale listings: approve new ones onto /marketplace, reject with a reason, or take down live ones.
function MarketplaceTab() {
  const { showToast } = useApp()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('pending')
  const q = useDebounced(search)
  const list = usePagedList('/admin/listings', 'listings', `status=${status}&search=${encodeURIComponent(q)}`)
  const [busyId, setBusyId] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [viewingId, setViewingId] = useState(null)
  const viewing = list.items.find((x) => x.id === viewingId)
  const closeView = useCallback(() => setViewingId(null), [])

  const setRowStatus = (id, next) => {
    // In a filtered view, a listing that changed status no longer belongs there.
    list.setItems((items) => (status ? items.filter((x) => x.id !== id) : items.map((x) => (x.id === id ? { ...x, status: next } : x))))
  }

  const act = async (l, action) => {
    if (action === 'remove' && !window.confirm(`Take down ${l.id} "${l.title}"?`)) return
    setBusyId(l.id)
    try {
      const data = await adminApi(`/admin/listings/${encodeURIComponent(l.id)}/${action}`, {
        method: 'POST',
        body: action === 'reject' ? { reason: reason.trim() } : undefined,
      })
      setRowStatus(l.id, data.status || (action === 'remove' ? 'removed' : l.status))
      if (action === 'reject') {
        setRejecting(null)
        setReason('')
      }
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
      if (err.status === 409) list.reload()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 font-display">Marketplace listings</h2>
        <p className="text-xs text-slate-600">Approved listings go live on /marketplace. Rejected ones stay private and the seller sees your reason.</p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, title, area or category…" className={fieldCls} aria-label="Search listings" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${fieldCls} sm:w-48`} aria-label="Filter by status">
          <option value="pending">Awaiting approval</option>
          <option value="active">Live</option>
          <option value="sold">Sold</option>
          <option value="rejected">Rejected</option>
          <option value="removed">Removed</option>
          <option value="">All statuses</option>
        </select>
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} listings</p>

      <div className="space-y-3">
        {list.items.map((l) => {
          const busy = busyId === l.id
          return (
            <div key={l.id} className="p-4 rounded-2xl border border-slate-200 bg-[#F6F5F2]/60 space-y-3">
              <div className="flex flex-col sm:flex-row gap-4">
                {l.photos[0] ? (
                  <button type="button" onClick={() => setViewingId(l.id)} className="shrink-0 relative" aria-label="View listing photos">
                    <img src={l.photos[0].mediumUrl} alt="" loading="lazy" className="w-full sm:w-36 h-36 object-cover rounded-xl border border-slate-200 bg-slate-100" />
                    {l.photos.length > 1 && <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[10px] font-bold">📷 {l.photos.length}</span>}
                  </button>
                ) : (
                  <div className="shrink-0 w-full sm:w-36 h-24 sm:h-36 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-[11px] text-slate-500">No photos</div>
                )}
                <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold text-slate-900 text-sm">{l.title}</p>
                    <ListingStatus status={l.status} />
                  </div>
                  <p className="text-slate-500">
                    {l.id} · {l.category}
                    {hasCondition(l.category) && l.condition ? ` · ${l.condition}` : ''} · {fmtDate(l.createdAt)}
                  </p>
                  <p className="text-slate-800 whitespace-pre-wrap break-words line-clamp-4">{l.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1 font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">
                      {formatPrice(l.price)}
                      {l.negotiable ? ' · negotiable' : ''}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">📍 {l.area}</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">📞 {l.contactPhone}</span>
                  </div>
                  <p className="text-slate-700 pt-1">
                    Seller <strong>{l.seller}</strong>
                    {l.sellerTrust != null && ` · Trust ${l.sellerTrust}/30`}
                    {l.sellerKyc ? ' · ✓ KYC' : ' · KYC pending'}
                  </p>
                  {l.status === 'rejected' && l.rejectionReason && <p className="text-rose-700">Reason: {l.rejectionReason}</p>}
                </div>
              </div>

              {rejecting === l.id ? (
                <div className="space-y-2">
                  <label htmlFor={`lreject-${l.id}`} className="block text-xs font-bold text-slate-700">
                    Reason (shown to the seller, optional)
                  </label>
                  <textarea
                    id={`lreject-${l.id}`}
                    rows={2}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Missing ownership details, prohibited item, misleading photos…"
                    className={`${fieldCls} w-full text-xs`}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" disabled={busy} onClick={() => act(l, 'reject')} className={`${smallBtn} bg-rose-700 text-white hover:bg-rose-800`}>
                      {busy ? 'Rejecting…' : 'Confirm reject'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejecting(null)
                        setReason('')
                      }}
                      className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setViewingId(l.id)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                    View
                  </button>
                  {l.status === 'pending' && (
                    <>
                      <button type="button" disabled={busy} onClick={() => act(l, 'approve')} className={`${smallBtn} bg-emerald-600 text-white hover:bg-emerald-700`}>
                        {busy ? 'Approving…' : '✓ Approve & publish'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejecting(l.id)
                          setReason('')
                        }}
                        className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}
                      >
                        ✕ Reject
                      </button>
                    </>
                  )}
                  {l.status === 'active' && (
                    <button type="button" disabled={busy} onClick={() => act(l, 'remove')} className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}>
                      Take down
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {list.status === 'ready' && list.items.length === 0 && status === 'pending' ? (
        <p className="text-center text-sm text-slate-500 py-6">🎉 No listings waiting for approval.</p>
      ) : (
        <ListFooter list={list} />
      )}

      {viewing && <ListingDetailModal listing={asListingCard(viewing)} isMine={false} onClose={closeView} />}
    </div>
  )
}

/* ---------------- Complaints ("Host Not Responding") ---------------- */

const COMPLAINT_FILTERS = [
  ['host_responded', 'Needs review (host responded)'],
  ['awaiting_host', 'Waiting for host (12 h)'],
  ['verified', 'Verified (credited)'],
  ['rejected', 'Rejected'],
  ['all', 'All'],
]
const complaintLabel = (s) => ({ awaiting_host: 'waiting for host', host_responded: 'host responded', verified: 'verified', rejected: 'rejected' })[s] || s
const decidedByLabel = (by) =>
  ({ 'auto:timeout': 'auto — host missed the 12 h window', 'auto:closed': 'auto — host closed without hiring', 'auto:reports': 'auto — reported by 2 workers' })[by] || by

function ComplaintsTab() {
  const { showToast } = useApp()
  const [status, setStatus] = useState('host_responded')
  const list = usePagedList('/admin/complaints', 'complaints', `status=${status}`)
  const [busyId, setBusyId] = useState(null)

  const decide = async (c, action) => {
    let body = {}
    if (action === 'verify') {
      const credit = Math.round(c.amount * NON_RESPONSE_CREDIT_PERCENT) / 100
      if (!window.confirm(`Verify this complaint and credit ${rupees(credit)} (${NON_RESPONSE_CREDIT_PERCENT}% of ${rupees(c.amount)}) to ${c.worker}?`)) return
    } else {
      const reason = window.prompt('Why is this complaint rejected? The worker will see this.', 'The host responded to the worker.')
      if (!reason?.trim()) return
      body = { reason: reason.trim() }
    }
    setBusyId(c.id)
    try {
      const data = await adminApi(`/admin/complaints/${c.id}/${action}`, { method: 'POST', body })
      list.setItems((items) => (status === 'all' ? items.map((x) => (x.id === c.id ? { ...x, status: data.status } : x)) : items.filter((x) => x.id !== c.id)))
      if (status !== 'all') list.setTotal((n) => Math.max(0, n - 1))
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${fieldCls} sm:w-72`} aria-label="Filter complaints">
          {COMPLAINT_FILTERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-slate-500">
          Verified automatically when the host misses the 12-hour window, closes the request without hiring, or 2 workers report the same request. You decide the ones
          where the host responded. Verifying credits {NON_RESPONSE_CREDIT_PERCENT}% of the fee as platform credit.
        </p>
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} complaints</p>

      <div className="space-y-2.5">
        {list.items.map((c) => {
          const open = ['awaiting_host', 'host_responded'].includes(c.status)
          return (
            <div key={c.id} className="p-3.5 rounded-2xl border border-slate-200 bg-[#F6F5F2]/60 space-y-2 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-sm break-words">
                    {c.taskCode} · {c.taskTitle}
                  </p>
                  <p className="text-slate-600">
                    Worker {c.worker} → Host {c.poster}
                  </p>
                  <p className="text-slate-500">
                    Paid {rupees(c.amount)} ({c.method}) on {fmtDate(c.paidAt)} · request is {statusLabel(c.taskStatus)}
                  </p>
                </div>
                <Chip tone={c.status}>{complaintLabel(c.status)}</Chip>
              </div>
              <dl>
                <DetailRow label="Worker says">
                  {c.note || '—'} <span className="text-slate-400">({fmtDate(c.raisedAt)})</span>
                </DetailRow>
                <DetailRow label="Host">
                  {c.hostRespondedAt ? (
                    <>
                      Responded {fmtDate(c.hostRespondedAt)}
                      {c.hostNote ? `: "${c.hostNote}"` : ''}
                    </>
                  ) : (
                    `No response · deadline ${fmtDate(c.hostDeadline)}`
                  )}
                </DetailRow>
                {c.decidedAt && (
                  <DetailRow label="Decision">
                    {complaintLabel(c.status)} by {decidedByLabel(c.decidedBy)} · {fmtDate(c.decidedAt)}
                    {c.decisionReason ? ` — ${c.decisionReason}` : ''}
                    {c.creditAmount ? ` · ${rupees(c.creditAmount)} credited` : ''}
                  </DetailRow>
                )}
              </dl>
              {open && (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={busyId === c.id} onClick={() => decide(c, 'verify')} className={`${smallBtn} bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100`}>
                    Verify &amp; credit
                  </button>
                  <button type="button" disabled={busyId === c.id} onClick={() => decide(c, 'reject')} className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}>
                    Reject
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <ListFooter list={list} />
    </div>
  )
}

/* ---------------- Tickets ---------------- */

const TICKET_STATUSES = ['Open', 'In Progress', 'Resolved']

function TicketsTab() {
  const { showToast } = useApp()
  const [status, setStatus] = useState('Open')
  const list = usePagedList('/admin/tickets', 'tickets', `status=${encodeURIComponent(status)}`)

  const setTicketStatus = async (t, next) => {
    try {
      const data = await adminApi(`/admin/tickets/${encodeURIComponent(t.id)}`, { method: 'PATCH', body: { status: next } })
      list.setItems((items) => items.map((x) => (x.id === t.id ? { ...x, status: data.status } : x)))
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div className="flex flex-wrap gap-2">
        {['', ...TICKET_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${status === s ? 'bg-[#0F5257] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'}`}
          >
            {s || 'All'}
          </button>
        ))}
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} tickets</p>

      <div className="space-y-2.5">
        {list.items.map((t) => (
          <div key={t.id} className="p-3.5 rounded-2xl border border-slate-200 bg-[#F6F5F2]/60 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-extrabold text-slate-900 text-sm">
                  {t.id} · {t.title}
                </p>
                <p className="text-xs text-slate-600">
                  {t.user}
                  {t.email ? ` · ${t.email}` : ''} · {fmtDate(t.createdAt)}
                </p>
              </div>
              <Chip tone={t.status}>{t.status}</Chip>
            </div>
            {t.reference && <p className="text-xs font-semibold text-slate-700">Ref: {t.reference}</p>}
            <p className="text-xs text-slate-800 whitespace-pre-wrap break-words">{t.summary}</p>
            <div className="flex flex-wrap gap-1.5">
              {TICKET_STATUSES.filter((s) => s !== t.status).map((s) => (
                <button key={s} type="button" onClick={() => setTicketStatus(t, s)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                  Mark {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <ListFooter list={list} />
    </div>
  )
}

/* ---------------- SOS ---------------- */

function SosTab() {
  const { showToast } = useApp()
  const [handled, setHandled] = useState('false')
  const list = usePagedList('/admin/sos', 'alerts', `handled=${handled}`)

  const toggle = async (a) => {
    try {
      const data = await adminApi(`/admin/sos/${a.id}`, { method: 'PATCH', body: { handled: !a.handled } })
      list.setItems((items) => items.map((x) => (x.id === a.id ? { ...x, handled: data.handled } : x)))
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-4`}>
      <div className="flex flex-wrap gap-2">
        {[
          ['false', 'Unhandled'],
          ['true', 'Handled'],
          ['', 'All'],
        ].map(([v, l]) => (
          <button
            key={l}
            type="button"
            onClick={() => setHandled(v)}
            aria-pressed={handled === v}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${handled === v ? 'bg-rose-700 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'}`}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="text-xs font-semibold text-slate-500">{fmtNum(list.total)} alerts</p>

      <div className="space-y-2.5">
        {list.items.map((a) => (
          <div
            key={a.id}
            className={`p-3.5 rounded-2xl border flex flex-wrap items-start justify-between gap-3 ${a.handled ? 'border-slate-200 bg-white/60' : 'border-rose-200 bg-rose-50/70'}`}
          >
            <div className="min-w-0 text-xs space-y-0.5">
              <p className="font-extrabold text-slate-900 text-sm">
                {a.handled ? '✓ Handled' : '🚨 Unhandled'} · {a.user}
              </p>
              <p className="text-slate-600">
                {fmtDate(a.createdAt)}
                {a.phone ? ` · 📞 ${a.phone}` : ''} · IP {a.ip || '—'}
              </p>
              {a.lat != null ? (
                <a
                  href={`https://www.google.com/maps?q=${a.lat},${a.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-bold text-[#0F5257] hover:underline"
                >
                  📍 {a.lat.toFixed(5)}, {a.lng.toFixed(5)}
                  {a.accuracyM ? ` (±${Math.round(a.accuracyM)} m)` : ''} — open map
                </a>
              ) : (
                <p className="text-slate-500">No GPS shared</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggle(a)}
              className={`${smallBtn} ${a.handled ? 'bg-white border border-slate-200 hover:bg-slate-100' : 'bg-rose-700 text-white hover:bg-rose-800'}`}
            >
              {a.handled ? 'Reopen' : 'Mark handled'}
            </button>
          </div>
        ))}
      </div>
      <ListFooter list={list} />
    </div>
  )
}

/* ---------------- Panel (site settings) ---------------- */

const PANEL_FIELDS = [
  {
    key: 'siteDomain',
    label: 'Site domain',
    hint: 'Without https:// — used for referral links, canonical URLs and the footer.',
    placeholder: 'sevamein.com',
  },
  { key: 'grievanceOfficerName', label: 'Grievance officer name', hint: 'Shown on Support and Privacy Policy (IT Rules 2021 & DPDP Act 2023).' },
  { key: 'grievanceEmail', label: 'Grievance email', type: 'email', hint: 'Shown on Support, Privacy Policy and Google structured data.' },
  { key: 'jurisdiction', label: 'Jurisdiction', hint: 'Legal jurisdiction shown on Support and Privacy Policy.' },
  { key: 'emergencyNumber', label: 'Emergency number', inputMode: 'tel', hint: 'Used by every SOS button and “Call” link.' },
  {
    key: 'referralPercent',
    label: 'Affiliate reward (%)',
    type: 'number',
    inputMode: 'decimal',
    min: 0,
    max: 100,
    step: 0.5,
    placeholder: '10',
    hint: 'One-time reward a referrer earns: this % of their referred friend’s first completed task. Applies to tasks completed after saving.',
    section: 'affiliate', // drawn in the Affiliate fieldset, not the main grid
  },
]
// Affiliate distribution slabs: completed-task range [from, to] → reward (% of GMV).
const SLAB_COUNT = 3
const SLAB_FIELDS = ['from', 'to', 'percent']
const slabsChanged = (a, b) =>
  Array.from({ length: SLAB_COUNT }).some((_, i) => SLAB_FIELDS.some((k) => panelValue(a?.[i]?.[k]) !== panelValue(b?.[i]?.[k])))
// Loyalty: every X completed orders → min–max points, valid for N days.
const LOYALTY_FIELDS = [
  { key: 'milestoneOrders', label: 'Order Milestone (Every X Orders)', unit: 'orders', min: 1 },
  { key: 'minPoints', label: 'Min Points', unit: 'points', min: 0 },
  { key: 'maxPoints', label: 'Max Points', unit: 'points', min: 0 },
  { key: 'validityDays', label: 'Time Validity', unit: 'Days', min: 1 },
]
// Types of service on Post a request ("Other" is always added by the page, never listed here).
const SERVICE_FIELDS = ['icon', 'name', 'hint', 'taxPercent', 'priceLimit']
// Row layout shared by the column labels and each service row (sm and up).
const SERVICE_GRID = 'sm:grid-cols-[4rem_1fr_1.3fr_6.5rem_7.5rem_auto]'
// Per-box label, shown only on phones (wider screens use the column labels row).
const svcLabel = 'sm:hidden block mb-1 text-[11px] font-bold text-slate-600'
const servicesChanged = (a, b) =>
  (a || []).length !== (b || []).length || (a || []).some((s, i) => SERVICE_FIELDS.some((k) => panelValue(s?.[k]) !== panelValue(b?.[i]?.[k])))
const loyaltyChanged = (a, b) => LOYALTY_FIELDS.some(({ key }) => panelValue(a?.[key]) !== panelValue(b?.[key]))
const isWhole = (raw, min) => /^\d+$/.test(raw) && Number(raw) >= min && Number(raw) <= 1000000
const panelValue = (v) => String(v ?? '').trim()

// Task urgencies as stored ("Normal") and as shown here ("Medium").
const URGENCY_LEVELS = [
  { key: 'High', label: 'High', tone: 'bg-rose-50 border-rose-200 text-rose-800' },
  { key: 'Normal', label: 'Medium', tone: 'bg-sky-50 border-sky-200 text-sky-800' },
  { key: 'Low', label: 'Low', tone: 'bg-slate-50 border-slate-200 text-slate-700' },
]
const urgencyChanged = (a, b) => URGENCY_LEVELS.some(({ key }) => panelValue(a?.[key]) !== panelValue(b?.[key]))
// Client / candidate % under each urgency level.
const SPLIT_SIDES = [
  { key: 'client', label: 'Client' },
  { key: 'candidate', label: 'Candidate' },
]
const splitChanged = (a, b) =>
  URGENCY_LEVELS.some(({ key }) => SPLIT_SIDES.some(({ key: side }) => panelValue(a?.[key]?.[side]) !== panelValue(b?.[key]?.[side])))
// Night Mode: only High urgency, with its own % and client / candidate share.
const NIGHT_PCT_FIELDS = [
  { key: 'percent', label: 'High' },
  { key: 'client', label: 'client' },
  { key: 'candidate', label: 'candidate' },
]
const nightChanged = (a, b) =>
  !!a?.enabled !== !!b?.enabled ||
  ['startTime', ...NIGHT_PCT_FIELDS.map(({ key }) => key)].some((key) => panelValue(a?.[key]) !== panelValue(b?.[key]))

function PanelTab() {
  const { showToast, setSite } = useApp()
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState({})
  const [busy, setBusy] = useState(false)
  // The mail app password is never sent back by the server, so this field always starts empty.
  const [mailPassword, setMailPassword] = useState('')
  const [clearMailPassword, setClearMailPassword] = useState(false)
  const [showMailPassword, setShowMailPassword] = useState(false)
  const [newAdminEmail, setNewAdminEmail] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const { settings } = await adminApi('/admin/settings')
      setForm(settings)
      setSaved(settings)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error && !form) {
    return (
      <div className={`${card} p-6 text-sm text-rose-700`}>
        {error}{' '}
        <button type="button" onClick={load} className="font-bold underline">
          Retry
        </button>
      </div>
    )
  }
  if (!form) return <div className="h-96 rounded-[1.75rem] bg-white/70 border border-slate-200/80 animate-pulse" aria-label="Loading panel" />

  const adminEmails = form.adminEmails || []
  const dirty =
    PANEL_FIELDS.some(({ key }) => panelValue(form[key]) !== panelValue(saved[key])) ||
    urgencyChanged(form.urgencyPercent, saved.urgencyPercent) ||
    splitChanged(form.urgencySplit, saved.urgencySplit) ||
    nightChanged(form.nightMode, saved.nightMode) ||
    slabsChanged(form.affiliateSlabs, saved.affiliateSlabs) ||
    loyaltyChanged(form.loyalty, saved.loyalty) ||
    servicesChanged(form.serviceTypes, saved.serviceTypes) ||
    !!form.signupTestMode !== !!saved.signupTestMode ||
    !!mailPassword.trim() ||
    clearMailPassword ||
    !!newAdminEmail.trim() ||
    adminEmails.join('\n') !== (saved.adminEmails || []).join('\n')

  const addAdminEmail = () => {
    const email = newAdminEmail.trim().toLowerCase()
    if (!email) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError((fe) => ({ ...fe, adminEmails: 'Enter a valid email address.' }))
      return
    }
    if (adminEmails.includes(email)) {
      setFieldError((fe) => ({ ...fe, adminEmails: 'That email is already in the list.' }))
      return
    }
    setForm((f) => ({ ...f, adminEmails: [...(f.adminEmails || []), email] }))
    setNewAdminEmail('')
    setFieldError((fe) => ({ ...fe, adminEmails: undefined }))
  }

  const removeAdminEmail = (email) => setForm((f) => ({ ...f, adminEmails: (f.adminEmails || []).filter((e) => e !== email) }))
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setFieldError((fe) => ({ ...fe, [key]: undefined }))
  }

  const setNight = (key, value) => {
    setForm((f) => ({ ...f, nightMode: { ...f.nightMode, [key]: value } }))
    setFieldError((fe) => ({ ...fe, nightMode: undefined }))
  }

  const setSlab = (i, key, value) => {
    setForm((f) => {
      const slabs = Array.from({ length: SLAB_COUNT }, (_, j) => ({ ...(f.affiliateSlabs?.[j] || {}) }))
      slabs[i][key] = value
      return { ...f, affiliateSlabs: slabs }
    })
    setFieldError((fe) => ({ ...fe, affiliateSlabs: undefined }))
  }
  const setServices = (fn) => {
    setForm((f) => ({ ...f, serviceTypes: fn([...(f.serviceTypes || [])]) }))
    setFieldError((fe) => ({ ...fe, serviceTypes: undefined }))
  }
  const setService = (i, key, value) => setServices((list) => list.map((s, j) => (j === i ? { ...s, [key]: value } : s)))
  const moveService = (i, dir) =>
    setServices((list) => {
      const j = i + dir
      if (j < 0 || j >= list.length) return list
      ;[list[i], list[j]] = [list[j], list[i]]
      return list
    })
  const setLoyalty = (key, value) => {
    setForm((f) => ({ ...f, loyalty: { ...f.loyalty, [key]: value } }))
    setFieldError((fe) => ({ ...fe, loyalty: undefined }))
  }

  const save = async (e) => {
    e.preventDefault()
    const missing = PANEL_FIELDS.find(({ key }) => !panelValue(form[key]))
    if (missing) {
      setFieldError({ [missing.key]: 'Required.' })
      return
    }
    const pct = Number(form.referralPercent)
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setFieldError({ referralPercent: 'Enter a number from 0 to 100.' })
      return
    }
    const badUrgency = URGENCY_LEVELS.find(({ key }) => {
      const raw = panelValue(form.urgencyPercent?.[key])
      const n = Number(raw)
      return !raw || !Number.isFinite(n) || n < 0 || n > 100
    })
    if (badUrgency) {
      setFieldError({ urgencyPercent: `${badUrgency.label}: enter a number from 0 to 100.` })
      return
    }
    for (const u of URGENCY_LEVELS) {
      const badSide = SPLIT_SIDES.find(({ key: side }) => {
        const raw = panelValue(form.urgencySplit?.[u.key]?.[side])
        const n = Number(raw)
        return !raw || !Number.isFinite(n) || n < 0 || n > 100
      })
      if (badSide) {
        setFieldError({ urgencyPercent: `${u.label} ${badSide.label.toLowerCase()}: enter a number from 0 to 100.` })
        return
      }
    }
    const badNight = NIGHT_PCT_FIELDS.find(({ key }) => {
      const raw = panelValue(form.nightMode?.[key])
      const n = Number(raw)
      return !raw || !Number.isFinite(n) || n < 0 || n > 100
    })
    if (badNight) {
      setFieldError({ nightMode: `Night Mode ${badNight.label}: enter a number from 0 to 100.` })
      return
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(panelValue(form.nightMode?.startTime))) {
      setFieldError({ nightMode: 'Night Mode: pick a start time.' })
      return
    }
    for (let i = 0; i < SLAB_COUNT; i++) {
      const s = form.affiliateSlabs?.[i] || {}
      const from = panelValue(s.from)
      const to = panelValue(s.to)
      const pctRaw = panelValue(s.percent)
      const pctNum = Number(pctRaw)
      if (!isWhole(from, 0) || !isWhole(to, 0)) {
        setFieldError({ affiliateSlabs: `Slab ${i + 1}: From and To must be whole numbers.` })
        return
      }
      if (Number(to) < Number(from)) {
        setFieldError({ affiliateSlabs: `Slab ${i + 1}: To must be at least From.` })
        return
      }
      if (!pctRaw || !Number.isFinite(pctNum) || pctNum < 0 || pctNum > 100) {
        setFieldError({ affiliateSlabs: `Slab ${i + 1}: reward must be a number from 0 to 100.` })
        return
      }
    }
    const badLoyalty = LOYALTY_FIELDS.find(({ key, min }) => !isWhole(panelValue(form.loyalty?.[key]), min))
    if (badLoyalty) {
      setFieldError({ loyalty: `${badLoyalty.label}: enter a whole number${badLoyalty.min ? ` of at least ${badLoyalty.min}` : ''}.` })
      return
    }
    if (Number(form.loyalty.maxPoints) < Number(form.loyalty.minPoints)) {
      setFieldError({ loyalty: 'Max Points must be at least Min Points.' })
      return
    }
    const services = form.serviceTypes || []
    if (!services.length) {
      setFieldError({ serviceTypes: 'Add at least one type of service.' })
      return
    }
    const seenServices = new Set()
    for (let i = 0; i < services.length; i++) {
      const name = panelValue(services[i].name)
      if (!name) {
        setFieldError({ serviceTypes: `Service ${i + 1}: enter a name.` })
        return
      }
      if (name.toLowerCase() === 'other') {
        setFieldError({ serviceTypes: '"Other" is always added automatically — remove it from the list.' })
        return
      }
      if (seenServices.has(name.toLowerCase())) {
        setFieldError({ serviceTypes: `"${name}" is listed twice.` })
        return
      }
      seenServices.add(name.toLowerCase())
      const taxRaw = panelValue(services[i].taxPercent)
      const tax = Number(taxRaw)
      if (!taxRaw || !Number.isFinite(tax) || tax < 0 || tax > 100) {
        setFieldError({ serviceTypes: `${name}: tax must be a number from 0 to 100.` })
        return
      }
      if (!isWhole(panelValue(services[i].priceLimit), 0)) {
        setFieldError({ serviceTypes: `${name}: price limit must be a whole number of rupees (0 = no limit).` })
        return
      }
    }
    setBusy(true)
    setFieldError({})
    try {
      const body = Object.fromEntries(PANEL_FIELDS.map(({ key, type }) => [key, type === 'number' ? Number(form[key]) : form[key]]))
      body.urgencyPercent = Object.fromEntries(URGENCY_LEVELS.map(({ key }) => [key, Number(form.urgencyPercent[key])]))
      body.urgencySplit = Object.fromEntries(
        URGENCY_LEVELS.map(({ key }) => [
          key,
          Object.fromEntries(SPLIT_SIDES.map(({ key: side }) => [side, Number(form.urgencySplit[key][side])])),
        ]),
      )
      body.nightMode = {
        enabled: !!form.nightMode.enabled,
        startTime: form.nightMode.startTime,
        ...Object.fromEntries(NIGHT_PCT_FIELDS.map(({ key }) => [key, Number(form.nightMode[key])])),
      }
      body.affiliateSlabs = Array.from({ length: SLAB_COUNT }, (_, i) =>
        Object.fromEntries(SLAB_FIELDS.map((k) => [k, Number(form.affiliateSlabs[i][k])])),
      )
      body.serviceTypes = services.map((s) => ({
        icon: panelValue(s.icon),
        name: panelValue(s.name),
        hint: panelValue(s.hint),
        taxPercent: Number(s.taxPercent),
        priceLimit: Number(s.priceLimit),
      }))
      body.loyalty = Object.fromEntries(LOYALTY_FIELDS.map(({ key }) => [key, Number(form.loyalty[key])]))
      body.signupTestMode = !!form.signupTestMode
      if (mailPassword.trim()) body.mailAppPassword = mailPassword
      else if (clearMailPassword) body.clearMailAppPassword = true
      // An address typed but not yet "Add"ed is saved too (the server checks and de-duplicates it).
      body.adminEmails = newAdminEmail.trim() ? [...adminEmails, newAdminEmail.trim().toLowerCase()] : adminEmails
      const data = await adminApi('/admin/settings', { method: 'PUT', body })
      setForm(data.settings)
      setSaved(data.settings)
      setMailPassword('')
      setClearMailPassword(false)
      setShowMailPassword(false)
      setNewAdminEmail('')
      // Admin-only values stay out of the public site context.
      const { mailAppPasswordSet: _pw, adminEmails: _emails, ...publicSettings } = data.settings
      setSite((s) => ({ ...s, ...publicSettings })) // update the live site straight away
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className={`${card} p-5 sm:p-7 space-y-5`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 font-display">Site Panel</h2>
          <p className="text-xs text-slate-600">Contact and legal details used across the Seva Mein site. Saved in the database.</p>
        </div>
        <p className="text-[11px] text-slate-500">
          Last saved: {saved.updatedAt ? fmtDate(saved.updatedAt) : 'never (showing defaults)'}
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {PANEL_FIELDS.filter((f) => !f.section).map((f) => (
          <div key={f.key} className={f.key === 'jurisdiction' ? 'md:col-span-2' : ''}>
            <label htmlFor={`panel-${f.key}`} className="block text-xs font-bold text-slate-700 mb-1">
              {f.label}
            </label>
            <input
              id={`panel-${f.key}`}
              type={f.type || 'text'}
              inputMode={f.inputMode}
              min={f.min}
              max={f.max}
              step={f.step}
              placeholder={f.placeholder}
              value={form[f.key] ?? ''}
              onChange={set(f.key)}
              aria-invalid={!!fieldError[f.key]}
              className={fieldCls}
            />
            {fieldError[f.key] ? (
              <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldError[f.key]}</p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1">{f.hint}</p>
            )}
          </div>
        ))}

        <fieldset className="md:col-span-2 p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
          <legend className="px-1 text-xs font-bold text-slate-700">Urgency (%)</legend>
          <div className="grid grid-cols-3 gap-3">
            {URGENCY_LEVELS.map((u) => (
              <div key={u.key}>
                <label htmlFor={`panel-urgency-${u.key}`} className={`inline-block mb-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${u.tone}`}>
                  {u.label}
                </label>
                <div className="relative">
                  <input
                    id={`panel-urgency-${u.key}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.5}
                    placeholder="0"
                    value={form.urgencyPercent?.[u.key] ?? ''}
                    onChange={(e) => {
                      const value = e.target.value
                      setForm((f) => ({ ...f, urgencyPercent: { ...f.urgencyPercent, [u.key]: value } }))
                      setFieldError((fe) => ({ ...fe, urgencyPercent: undefined }))
                    }}
                    aria-invalid={!!fieldError.urgencyPercent}
                    className={`${fieldCls} pr-8`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {SPLIT_SIDES.map((s) => (
                    <div key={s.key}>
                      <label htmlFor={`panel-split-${u.key}-${s.key}`} className="block mb-1 text-[11px] font-semibold text-slate-500">
                        {s.label}
                      </label>
                      <div className="relative">
                        <input
                          id={`panel-split-${u.key}-${s.key}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step={0.5}
                          placeholder="0"
                          value={form.urgencySplit?.[u.key]?.[s.key] ?? ''}
                          onChange={(e) => {
                            const value = e.target.value
                            setForm((f) => ({
                              ...f,
                              urgencySplit: { ...f.urgencySplit, [u.key]: { ...f.urgencySplit?.[u.key], [s.key]: value } },
                            }))
                            setFieldError((fe) => ({ ...fe, urgencyPercent: undefined }))
                          }}
                          aria-invalid={!!fieldError.urgencyPercent}
                          aria-label={`${u.label} urgency ${s.label.toLowerCase()} percentage`}
                          className={`${fieldCls} pr-8`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {fieldError.urgencyPercent ? (
            <p className="text-[11px] font-semibold text-rose-600">{fieldError.urgencyPercent}</p>
          ) : (
            <p className="text-[11px] text-slate-500">
              Percentage for each task urgency level (High, Medium, Low), with its client and candidate share below. Applies from the moment you save.
            </p>
          )}

          <div className="pt-4 mt-1 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-slate-800">
                  Night Mode{' '}
                  {form.nightMode?.enabled && (
                    <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white align-middle">ON</span>
                  )}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">When Night Mode is on, only High urgency is available.</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={!!form.nightMode?.enabled}
                  aria-label="Night Mode"
                  onClick={() => setNight('enabled', !form.nightMode?.enabled)}
                  className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${form.nightMode?.enabled ? 'bg-amber-500' : 'bg-slate-300'}`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.nightMode?.enabled ? 'translate-x-5' : ''}`}
                  />
                </button>
                <input
                  type="time"
                  aria-label="Night Mode start time"
                  value={form.nightMode?.startTime ?? ''}
                  onChange={(e) => setNight('startTime', e.target.value)}
                  aria-invalid={!!fieldError.nightMode}
                  className={`${fieldCls} w-36`}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="panel-night-percent" className={`inline-block mb-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${URGENCY_LEVELS[0].tone}`}>
                  High
                </label>
                <div className="relative">
                  <input
                    id="panel-night-percent"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.5}
                    placeholder="0"
                    value={form.nightMode?.percent ?? ''}
                    onChange={(e) => setNight('percent', e.target.value)}
                    aria-invalid={!!fieldError.nightMode}
                    className={`${fieldCls} pr-8`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {SPLIT_SIDES.map((s) => (
                    <div key={s.key}>
                      <label htmlFor={`panel-night-${s.key}`} className="block mb-1 text-[11px] font-semibold text-slate-500">
                        {s.label}
                      </label>
                      <div className="relative">
                        <input
                          id={`panel-night-${s.key}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step={0.5}
                          placeholder="0"
                          value={form.nightMode?.[s.key] ?? ''}
                          onChange={(e) => setNight(s.key, e.target.value)}
                          aria-invalid={!!fieldError.nightMode}
                          aria-label={`Night Mode ${s.label.toLowerCase()} percentage`}
                          className={`${fieldCls} pr-8`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {fieldError.nightMode ? (
              <p className="text-[11px] font-semibold text-rose-600">{fieldError.nightMode}</p>
            ) : (
              <p className="text-[11px] text-slate-500">Medium &amp; Low unavailable during Night Mode.</p>
            )}
          </div>
        </fieldset>

        <fieldset className="md:col-span-2 p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
          <legend className="px-1 text-xs font-bold text-slate-700">⚙ Affiliate Options &amp; Settings</legend>
          <div>
            <p className="text-sm font-extrabold text-slate-800">Affiliate Reward</p>
            <label htmlFor="panel-referralPercent" className="block text-xs font-bold text-slate-700 mt-2 mb-1">
              One-time reward a referrer earns (% of referred task)
            </label>
            <div className="relative sm:w-1/2">
              <input
                id="panel-referralPercent"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step={0.5}
                placeholder="10"
                value={form.referralPercent ?? ''}
                onChange={set('referralPercent')}
                aria-invalid={!!fieldError.referralPercent}
                className={`${fieldCls} pr-8`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
            </div>
            {fieldError.referralPercent ? (
              <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldError.referralPercent}</p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1">One-time reward a referrer earns: this % of their referred friend&apos;s first completed task.</p>
            )}
          </div>

          <div className="pt-4 mt-1 border-t border-slate-200 space-y-3">
            <div>
              <p className="text-sm font-extrabold text-slate-800">Distribution Slabs</p>
              <p className="text-[11px] text-slate-600 mt-0.5">Define tier slabs based on completed tasks and reward percentage (% of GMV).</p>
            </div>
            {Array.from({ length: SLAB_COUNT }, (_, i) => {
              const slab = form.affiliateSlabs?.[i] || {}
              return (
                <div key={i} className="grid grid-cols-[auto_1fr_1fr_1fr] items-end gap-3">
                  <span
                    className={`mb-2.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                      i === 0 ? 'bg-sky-50 border-sky-200 text-sky-800' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    Slab {i + 1}
                  </span>
                  <div>
                    <label htmlFor={`panel-slab-${i}-from`} className="block mb-1 text-[11px] font-semibold text-slate-600">
                      From
                    </label>
                    <input
                      id={`panel-slab-${i}-from`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={slab.from ?? ''}
                      onChange={(e) => setSlab(i, 'from', e.target.value)}
                      aria-invalid={!!fieldError.affiliateSlabs}
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between gap-2 mb-1">
                      <label htmlFor={`panel-slab-${i}-to`} className="text-[11px] font-semibold text-slate-600">
                        To
                      </label>
                      {panelValue(slab.from) && panelValue(slab.to) && (
                        <span className="text-[11px] text-slate-500">
                          Tasks: {slab.from} to {slab.to}
                        </span>
                      )}
                    </div>
                    <input
                      id={`panel-slab-${i}-to`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={slab.to ?? ''}
                      onChange={(e) => setSlab(i, 'to', e.target.value)}
                      aria-invalid={!!fieldError.affiliateSlabs}
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label htmlFor={`panel-slab-${i}-percent`} className="block mb-1 text-[11px] font-semibold text-slate-600">
                      Reward (% of GMV)
                    </label>
                    <div className="relative">
                      <input
                        id={`panel-slab-${i}-percent`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={100}
                        step={0.5}
                        value={slab.percent ?? ''}
                        onChange={(e) => setSlab(i, 'percent', e.target.value)}
                        aria-invalid={!!fieldError.affiliateSlabs}
                        className={`${fieldCls} pr-8`}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                    </div>
                  </div>
                </div>
              )
            })}
            {fieldError.affiliateSlabs ? (
              <p className="text-[11px] font-semibold text-rose-600">{fieldError.affiliateSlabs}</p>
            ) : (
              <p className="text-[11px] text-slate-500">Percentage for each tier slab (Slab 1, Slab 2, Slab 3). Applies from the moment you save.</p>
            )}
          </div>
        </fieldset>

        <fieldset className="md:col-span-2 p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
          <legend className="px-1 text-xs font-bold text-slate-700">⚙ Types of Service</legend>
          <p className="text-[11px] text-slate-600">
            Options in the &ldquo;Type of Service&rdquo; dropdown on Post a request, each with its tax slab (%) and price limit (₹).
            &ldquo;Other&rdquo; (with a text box) is always shown last automatically.
          </p>
          <div className="space-y-3 sm:space-y-2">
            {/* Column labels (on phones each box has its own label instead) */}
            <div className={`hidden sm:grid ${SERVICE_GRID} gap-2 px-1 text-[11px] font-bold text-slate-600`}>
              <span>Icon</span>
              <span>Service name</span>
              <span>Examples (optional)</span>
              <span>Tax slab (%)</span>
              <span>Price limit (₹)</span>
              <span className="text-right">Order / remove</span>
            </div>
            {(form.serviceTypes || []).map((s, i, list) => (
              <div
                key={i}
                className={`grid grid-cols-[4rem_1fr] ${SERVICE_GRID} gap-2 items-end sm:items-center p-3 sm:p-0 rounded-xl sm:rounded-none border sm:border-0 border-slate-200 bg-white sm:bg-transparent`}
              >
                <div>
                  <label htmlFor={`svc-${i}-icon`} className={svcLabel}>
                    Icon
                  </label>
                  <input
                    id={`svc-${i}-icon`}
                    type="text"
                    maxLength={16}
                    placeholder="🔧"
                    value={s.icon ?? ''}
                    onChange={(e) => setService(i, 'icon', e.target.value)}
                    className={`${fieldCls} text-center`}
                  />
                </div>
                <div>
                  <label htmlFor={`svc-${i}-name`} className={svcLabel}>
                    Service name
                  </label>
                  <input
                    id={`svc-${i}-name`}
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Home Services & Care"
                    value={s.name ?? ''}
                    onChange={(e) => setService(i, 'name', e.target.value)}
                    aria-invalid={!!fieldError.serviceTypes}
                    className={fieldCls}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={`svc-${i}-hint`} className={svcLabel}>
                    Examples (optional)
                  </label>
                  <input
                    id={`svc-${i}-hint`}
                    type="text"
                    maxLength={120}
                    placeholder="e.g. Cleaning, Cooking"
                    value={s.hint ?? ''}
                    onChange={(e) => setService(i, 'hint', e.target.value)}
                    className={fieldCls}
                  />
                </div>
                <div className="col-span-1">
                  <label htmlFor={`svc-${i}-tax`} className={svcLabel}>
                    Tax slab (%)
                  </label>
                  <div className="relative">
                    <input
                      id={`svc-${i}-tax`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step={0.5}
                      placeholder="0"
                      value={s.taxPercent ?? ''}
                      onChange={(e) => setService(i, 'taxPercent', e.target.value)}
                      aria-invalid={!!fieldError.serviceTypes}
                      className={`${fieldCls} pr-8`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">%</span>
                  </div>
                </div>
                <div className="col-span-1">
                  <label htmlFor={`svc-${i}-limit`} className={svcLabel}>
                    Price limit (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">₹</span>
                    <input
                      id={`svc-${i}-limit`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      placeholder="0"
                      title="0 = no limit"
                      value={s.priceLimit ?? ''}
                      onChange={(e) => setService(i, 'priceLimit', e.target.value)}
                      aria-invalid={!!fieldError.serviceTypes}
                      className={`${fieldCls} pl-7`}
                    />
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 flex gap-1 justify-end">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => moveService(i, -1)}
                    aria-label={`Move service ${i + 1} up`}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={i === list.length - 1}
                    onClick={() => moveService(i, 1)}
                    aria-label={`Move service ${i + 1} down`}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setServices((l) => l.filter((_, j) => j !== i))}
                    aria-label={`Remove service ${i + 1}`}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-white border border-slate-200 text-rose-700 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setServices((l) => [...l, { icon: '', name: '', hint: '', taxPercent: 0, priceLimit: 0 }])}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
          >
            + Add type of service
          </button>
          {fieldError.serviceTypes ? (
            <p className="text-[11px] font-semibold text-rose-600">{fieldError.serviceTypes}</p>
          ) : (
            <p className="text-[11px] text-slate-500">
              Price limit 0 = no limit. Applies from the moment you save. Removing or renaming a type doesn&apos;t change tasks already posted
              with it.
            </p>
          )}
        </fieldset>

        <fieldset className="md:col-span-2 p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
          <legend className="px-1 text-xs font-bold text-slate-700">⚙ Loyalty Options &amp; Settings</legend>
          {(() => {
            const loyaltyInput = ({ key, unit, min }) => (
              <div className="relative">
                <input
                  id={`panel-loyalty-${key}`}
                  type="number"
                  inputMode="numeric"
                  min={min}
                  step={1}
                  value={form.loyalty?.[key] ?? ''}
                  onChange={(e) => setLoyalty(key, e.target.value)}
                  aria-invalid={!!fieldError.loyalty}
                  className={`${fieldCls} pr-16`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">{unit}</span>
              </div>
            )
            const [milestone, minPts, maxPts, validity] = LOYALTY_FIELDS
            const l = form.loyalty || {}
            return (
              <>
                <div>
                  <p className="text-sm font-extrabold text-slate-800">Order Milestone</p>
                  <label htmlFor="panel-loyalty-milestoneOrders" className="block text-xs font-bold text-slate-700 mt-2 mb-1">
                    {milestone.label}
                  </label>
                  <div className="sm:w-1/2">{loyaltyInput(milestone)}</div>
                  <p className="text-[11px] text-slate-500 mt-1">Frequency of completed orders required to trigger loyalty rewards.</p>
                </div>
                <div className="pt-4 mt-1 border-t border-slate-200 space-y-3">
                  <div>
                    <p className="text-sm font-extrabold text-slate-800">Points Generated</p>
                    <p className="text-[11px] text-slate-600 mt-0.5">Specify the reward range of loyalty points generated upon milestone completion.</p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {[minPts, maxPts].map((f) => (
                      <div key={f.key}>
                        <label htmlFor={`panel-loyalty-${f.key}`} className="block text-xs font-bold text-slate-700 mb-1">
                          {f.label}
                        </label>
                        {loyaltyInput(f)}
                      </div>
                    ))}
                  </div>
                  <div>
                    <label htmlFor="panel-loyalty-validityDays" className="block text-xs font-bold text-slate-700 mb-1">
                      {validity.label}
                    </label>
                    <div className="sm:w-1/2">{loyaltyInput(validity)}</div>
                    <p className="text-[11px] text-slate-500 mt-1">Validity period for earned loyalty points before expiration.</p>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-200">
                  {fieldError.loyalty ? (
                    <p className="text-[11px] font-semibold text-rose-600">{fieldError.loyalty}</p>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Users earn {l.minPoints ?? '–'}–{l.maxPoints ?? '–'} loyalty points upon completing every {l.milestoneOrders ?? '–'} orders, valid for{' '}
                      {l.validityDays ?? '–'} days. Applies from the moment you save.
                    </p>
                  )}
                </div>
              </>
            )
          })()}
        </fieldset>

        <div
          className={`md:col-span-2 p-4 rounded-2xl border flex items-start justify-between gap-4 ${
            form.signupTestMode ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-slate-800">
              Test mode{' '}
              {form.signupTestMode && (
                <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white align-middle">ON</span>
              )}
            </p>
            <p className="text-[11px] text-slate-600 mt-1">
              When on, new accounts are created <strong>without</strong> the emailed 6-digit verification code. Use it for testing only — anyone can
              then sign up with an email they don&apos;t own. Those accounts are saved as email-not-verified.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!form.signupTestMode}
            aria-label="Test mode"
            onClick={() => setForm((f) => ({ ...f, signupTestMode: !f.signupTestMode }))}
            className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${form.signupTestMode ? 'bg-amber-500' : 'bg-slate-300'}`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.signupTestMode ? 'translate-x-5' : ''}`}
            />
          </button>
        </div>

        <div className="md:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="panel-mailAppPassword" className="block text-xs font-bold text-slate-700">
              Official mail app password
            </label>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                saved.mailAppPasswordSet && !clearMailPassword
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}
            >
              {clearMailPassword ? 'Will be removed on save' : saved.mailAppPasswordSet ? 'Saved' : 'Not set'}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              id="panel-mailAppPassword"
              type={showMailPassword ? 'text' : 'password'}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={saved.mailAppPasswordSet ? '•••••••• (saved — type a new one to replace it)' : 'e.g. abcd efgh ijkl mnop'}
              value={mailPassword}
              onChange={(e) => {
                setMailPassword(e.target.value)
                setClearMailPassword(false)
                setFieldError((fe) => ({ ...fe, mailAppPassword: undefined }))
              }}
              aria-invalid={!!fieldError.mailAppPassword}
              className={fieldCls}
            />
            <button
              type="button"
              onClick={() => setShowMailPassword((v) => !v)}
              className="shrink-0 px-3 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
            >
              {showMailPassword ? 'Hide' : 'Show'}
            </button>
            {saved.mailAppPasswordSet && (
              <button
                type="button"
                onClick={() => {
                  setMailPassword('')
                  setClearMailPassword((v) => !v)
                }}
                className="shrink-0 px-3 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors"
              >
                {clearMailPassword ? 'Keep' : 'Remove'}
              </button>
            )}
          </div>
          {fieldError.mailAppPassword ? (
            <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldError.mailAppPassword}</p>
          ) : (
            <p className="text-[11px] text-slate-500 mt-1">
              App password for <strong>sevameinofficial@gmail.com</strong> (Google Account → Security → App passwords). Used to email SOS alerts to the
              admin mails below. Stored on the server and never shown again — leave empty to keep the current one.
            </p>
          )}
        </div>

        <div className="md:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="panel-adminEmail" className="block text-xs font-bold text-slate-700">
              Admin mails
            </label>
            <span className="text-[11px] font-bold text-slate-500">{adminEmails.length} added</span>
          </div>
          {adminEmails.length > 0 && (
            <ul className="flex flex-wrap gap-2 mb-2">
              {adminEmails.map((email) => (
                <li
                  key={email}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900"
                >
                  {email}
                  <button
                    type="button"
                    onClick={() => removeAdminEmail(email)}
                    aria-label={`Remove ${email}`}
                    className="w-5 h-5 flex items-center justify-center rounded-full text-teal-700 hover:bg-rose-100 hover:text-rose-700 transition-colors"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              id="panel-adminEmail"
              type="email"
              placeholder="admin@sevamein.com"
              value={newAdminEmail}
              onChange={(e) => {
                setNewAdminEmail(e.target.value)
                setFieldError((fe) => ({ ...fe, adminEmails: undefined }))
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addAdminEmail()
                }
              }}
              aria-invalid={!!fieldError.adminEmails}
              className={fieldCls}
            />
            <button
              type="button"
              onClick={addAdminEmail}
              className="shrink-0 px-4 rounded-xl text-xs font-bold bg-[#0F5257] text-white hover:bg-teal-900 transition-colors"
            >
              Add
            </button>
          </div>
          {fieldError.adminEmails ? (
            <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldError.adminEmails}</p>
          ) : (
            <p className="text-[11px] text-slate-500 mt-1">
              Every SOS alert is emailed to all of these addresses. Press Save to store the list. Only visible here, not on the public site.
            </p>
          )}
        </div>
      </div>

      <p className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
        Changes go live as soon as you save — pages, SOS buttons, referral links, SEO tags and Google structured data all read these values from the
        backend. No rebuild or redeploy needed.
      </p>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={!dirty || busy}
          onClick={() => {
            setForm(saved)
            setFieldError({})
            setMailPassword('')
            setClearMailPassword(false)
            setNewAdminEmail('')
          }}
          className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors disabled:opacity-50"
        >
          Discard changes
        </button>
        <button
          type="submit"
          disabled={!dirty || busy}
          className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-md transition-all disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save Panel'}
        </button>
      </div>
    </form>
  )
}

/* ---------------- Policies (Privacy Policy / Terms) ---------------- */

const POLICY_TABS = [
  { type: 'privacy', label: 'Privacy Policy', path: '/privacy-policy' },
  { type: 'terms', label: 'Terms & Conditions', path: '/terms-and-conditions' },
]
const POLICY_MAX_LENGTH = 100000 // same limit as the backend

function PoliciesTab() {
  const { showToast } = useApp()
  const [type, setType] = useState('privacy')
  const [policy, setPolicy] = useState(null) // { content, updatedAt, updatedBy } from the server
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState('edit') // small screens only: 'edit' | 'preview'
  const [confirmReset, setConfirmReset] = useState(false)
  const textareaRef = useRef(null)
  const meta = POLICY_TABS.find((p) => p.type === type)

  const load = useCallback(async (nextType) => {
    setError('')
    setPolicy(null)
    try {
      const data = await adminApi(`/admin/policies/${nextType}`)
      setPolicy(data.policy)
      setText(data.policy.content || POLICY_DEFAULTS[nextType])
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load(type)
  }, [load, type])

  const savedText = policy ? policy.content || POLICY_DEFAULTS[type] : ''
  const dirty = !!policy && text !== savedText

  const switchType = (next) => {
    if (next === type) return
    if (dirty && !window.confirm('You have unsaved changes. Discard them?')) return
    setConfirmReset(false)
    setType(next)
  }

  const applySaved = (saved, message) => {
    setPolicy(saved)
    setText(saved.content || POLICY_DEFAULTS[type])
    setCachedPolicy(type, saved) // update the live pages straight away
    showToast(message, 'success')
  }

  const save = async () => {
    if (!text.trim()) {
      showToast('The policy text cannot be empty.', 'error')
      return
    }
    setBusy(true)
    try {
      const data = await adminApi(`/admin/policies/${type}`, { method: 'PUT', body: { content: text } })
      applySaved(data.policy, data.message)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const resetToDefault = async () => {
    setBusy(true)
    try {
      const data = await adminApi(`/admin/policies/${type}`, { method: 'DELETE' })
      applySaved(data.policy, data.message)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
      setConfirmReset(false)
    }
  }

  // Inserts a {{placeholder}} at the cursor.
  const insert = (snippet) => {
    const el = textareaRef.current
    const start = el ? el.selectionStart : text.length
    const end = el ? el.selectionEnd : text.length
    setText((t) => t.slice(0, start) + snippet + t.slice(end))
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.setSelectionRange(start + snippet.length, start + snippet.length)
    })
  }

  return (
    <div className={`${card} p-4 sm:p-6 space-y-5`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 font-display">Legal Policies</h2>
          <p className="text-xs text-slate-600">Edit the text shown on the public Privacy Policy and Terms &amp; Conditions pages. Saved in the database.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Policy">
          {POLICY_TABS.map((p) => (
            <button
              key={p.type}
              type="button"
              role="tab"
              aria-selected={type === p.type}
              onClick={() => switchType(p.type)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                type === p.type ? 'bg-[#0F5257] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-rose-700">
          {error}{' '}
          <button type="button" onClick={() => load(type)} className="font-bold underline">
            Retry
          </button>
        </p>
      ) : !policy ? (
        <div className="h-96 rounded-2xl bg-slate-100/80 animate-pulse" aria-label="Loading policy" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <p className="text-slate-500">
              {policy.content ? (
                <>
                  Custom text · last saved {fmtDate(policy.updatedAt)}
                  {policy.updatedBy ? ` by ${policy.updatedBy}` : ''}
                </>
              ) : (
                'Showing the built-in default text — edit and save to replace it.'
              )}
              {dirty && <span className="ml-2 font-bold text-amber-700">● Unsaved changes</span>}
            </p>
            <Link to={meta.path} target="_blank" className="font-bold text-[#0F5257] hover:underline">
              View live page ↗
            </Link>
          </div>

          {/* On small screens one pane at a time; side by side from lg up. */}
          <div className="flex gap-1 p-1 rounded-full bg-slate-100/80 w-fit lg:hidden">
            {['edit', 'preview'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`px-4 py-1 rounded-full text-xs font-bold capitalize transition-all ${mode === m ? 'bg-white text-[#0F5257] shadow-sm' : 'text-slate-600'}`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className={`space-y-2 ${mode === 'preview' ? 'hidden lg:block' : ''}`}>
              <label htmlFor="policy-text" className="block text-xs font-bold text-slate-700">
                {meta.label} text
              </label>
              <textarea
                id="policy-text"
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={POLICY_MAX_LENGTH}
                spellCheck
                className={`${fieldCls} w-full min-h-[28rem] font-mono text-xs leading-relaxed resize-y`}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">Insert:</span>
                {POLICY_PLACEHOLDERS.map(([token, label]) => (
                  <button key={token} type="button" onClick={() => insert(token)} title={token} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                <strong>Formatting:</strong> <code>## Heading</code> starts a new section card · <code>### Sub-heading</code> · <code>- item</code> or{' '}
                <code>1. item</code> for lists · <code>**bold**</code> · <code>*italic*</code> · <code>[link text](https://…)</code> · blank line = new paragraph.
                Placeholders like <code>{'{{grievanceEmail}}'}</code> are filled from the Panel tab. {text.length.toLocaleString('en-IN')} /{' '}
                {POLICY_MAX_LENGTH.toLocaleString('en-IN')} characters.
              </p>
            </div>

            <div className={`space-y-2 ${mode === 'edit' ? 'hidden lg:block' : ''}`}>
              <p className="text-xs font-bold text-slate-700">Preview</p>
              <div className="max-h-[36rem] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 grid gap-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                {text.trim() ? <PolicyDocument text={text} idPrefix={`preview-${type}`} tintOffset={type === 'privacy' ? 1 : 0} /> : <p className="text-slate-500">Nothing to preview.</p>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {policy.content &&
                (confirmReset ? (
                  <span className="flex flex-wrap items-center gap-2 text-xs text-rose-800">
                    Delete the saved text and go back to the default?
                    <button type="button" disabled={busy} onClick={resetToDefault} className={`${smallBtn} bg-rose-700 text-white hover:bg-rose-800`}>
                      Yes, reset
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirmReset(false)} className={`${smallBtn} bg-white border border-slate-200 hover:bg-slate-100`}>
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setConfirmReset(true)} className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}>
                    Reset to default
                  </button>
                ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!dirty || busy}
                onClick={() => setText(savedText)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                Discard changes
              </button>
              <button
                type="button"
                disabled={(!dirty && !!policy.content) || busy || !text.trim()}
                onClick={save}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-md transition-all disabled:opacity-50"
              >
                {busy ? 'Saving…' : `Save ${meta.label}`}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/* ---------------- Page ---------------- */

// Checks the stored admin token with the server; 'checking' | 'ok' | 'out'.
function useAdminSession() {
  const [state, setState] = useState(() => (getAdminToken() ? 'checking' : 'out'))
  const [admin, setAdmin] = useState(null)

  useEffect(() => {
    if (!getAdminToken()) return
    adminApi('/admin/me')
      .then((data) => {
        setAdmin(data.admin)
        setState('ok')
      })
      .catch(() => {
        setAdminToken(null)
        setState('out')
      })
  }, [])

  useEffect(() => {
    const onLogout = () => setState('out')
    window.addEventListener(ADMIN_LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(ADMIN_LOGOUT_EVENT, onLogout)
  }, [])

  const signOut = () => {
    setAdminToken(null)
    setState('out')
  }

  return { state, admin, signOut }
}

function Admin() {
  const { showToast } = useApp()
  const navigate = useNavigate()
  const session = useAdminSession()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'overview'
  const goTo = (key) => setParams(key === 'overview' ? {} : { tab: key }, { replace: true })

  if (session.state === 'out') return <Navigate to="/admin/login" replace />
  if (session.state === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center" aria-label="Loading">
        <img src="/logo.png" alt="Seva Mein" className="h-14 w-auto animate-pulse" />
      </div>
    )
  }

  const signOut = () => {
    session.signOut()
    showToast('Signed out of the admin dashboard.', 'success')
    navigate('/admin/login', { replace: true })
  }

  const current = TABS.find((t) => t.key === tab)

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar (top bar on small screens) */}
      <aside className="lg:w-64 lg:shrink-0 lg:h-screen lg:sticky lg:top-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col z-20">
        <div className="flex items-center justify-between gap-3 px-4 lg:px-5 h-16 lg:h-20 border-b border-slate-100">
          <Link to="/" className="flex items-center gap-2 group" aria-label="Go to the Seva Mein home page" title="Go to home page">
            <img src="/logo.png" alt="Seva Mein" className="h-10 lg:h-12 w-auto group-hover:scale-[1.03] transition-transform" />
          </Link>
          <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold tracking-wider">ADMIN</span>
        </div>

        <nav
          className="flex lg:flex-col gap-1 p-2 lg:p-3 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto no-scrollbar lg:flex-1"
          role="tablist"
          aria-label="Admin sections"
          aria-orientation="vertical"
        >
          {TABS.map((t) => {
            const active = tab === t.key
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => goTo(t.key)}
                className={`flex items-center gap-3 px-3 py-2 lg:py-2.5 rounded-xl text-sm font-bold whitespace-nowrap text-left transition-all shrink-0 ${
                  active ? 'bg-[#0F5257] text-white shadow-md shadow-teal-900/20' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="text-base leading-none" aria-hidden="true">
                  {t.icon}
                </span>
                {t.label}
              </button>
            )
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-100 space-y-2">
          <p className="text-xs text-slate-500 truncate">
            Signed in as <strong className="text-slate-800">{session.admin?.username}</strong>
          </p>
          <button
            type="button"
            onClick={signOut}
            className="w-full px-3 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Details */}
      <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-8 py-5 lg:py-7 space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display flex items-center gap-2">
              <span aria-hidden="true">{current.icon}</span>
              {current.label}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">{current.hint}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="lg:hidden shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors"
          >
            Sign out
          </button>
        </div>

      {tab === 'overview' && <Overview goTo={goTo} />}
      {tab === 'approvals' && <ApprovalsTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'tasks' && <TasksTab />}
      {tab === 'marketplace' && <MarketplaceTab />}
      {tab === 'complaints' && <ComplaintsTab />}
      {tab === 'tickets' && <TicketsTab />}
      {tab === 'sos' && <SosTab />}
      {tab === 'policies' && <PoliciesTab />}
      {tab === 'panel' && <PanelTab />}
      </main>
    </div>
  )
}

export default Admin
