import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import EditProfile from '../components/EditProfile.jsx'
import { TRUST_RULES } from '../data/demo.js'
import MyTaskCard from '../components/MyTaskCard.jsx'
import { MyUnlocks } from '../components/UnlockContact.jsx'
import ListingCard from '../components/ListingCard.jsx'
import Masonry from '../components/Masonry.jsx'
import SignInCard from '../components/SignInCard.jsx'
import { MetricCards, ProfileHeader } from '../components/ProfileCard.jsx'

const cardCls = 'bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 shadow-lg'
const smallBtn = 'px-3 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50'

// Support tickets (moved here from the main navigation; full form lives at /support).
function TicketsCard() {
  const { tickets, openModal } = useApp()
  const recent = tickets.slice(0, 3)

  return (
    <div className={`${cardCls} p-6 shadow-slate-200/40 space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-slate-900 font-display">🎫 Tickets &amp; Complaints</h2>
        {tickets.length > 0 && <span className="text-[11px] font-bold text-slate-500">{tickets.length} total</span>}
      </div>

      {recent.length === 0 ? (
        <p className="text-xs text-slate-500">No tickets yet. Raise one if something went wrong with a task, payment or user.</p>
      ) : (
        <div className="space-y-2">
          {recent.map((t) => (
            <div key={t.id} className="p-3 rounded-xl bg-gradient-to-r from-[#F6F5F2] to-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">
                  {t.id} • {t.title}
                </p>
                <p className="text-slate-600 truncate">{t.summary}</p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full font-bold shrink-0 bg-gradient-to-r ${
                  t.status === 'Resolved' ? 'from-emerald-100 to-teal-100 text-emerald-800' : 'from-amber-100 to-orange-100 text-amber-900'
                }`}
              >
                {t.status}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={() => openModal('ticket')} className={`${smallBtn} bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100`}>
          + Raise ticket
        </button>
        <Link to="/support" className={`${smallBtn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-100`}>
          Tickets center →
        </Link>
      </div>
    </div>
  )
}

// The signed-in user's Marketplace listings, with Mark sold / Remove.
function MyListings() {
  const { showToast } = useApp()
  const [listings, setListings] = useState(null) // null while loading
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const data = await api('/listings/mine')
      setListings(data.listings)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const act = async (l, kind) => {
    const confirmText = {
      sold: `Mark "${l.title}" as sold? It will be taken off the Marketplace.`,
      remove: `Remove "${l.title}" from the Marketplace?`,
      delete: `Delete "${l.title}" from your profile? This can't be undone.`,
    }[kind]
    if (!window.confirm(confirmText)) return
    setBusyId(l.id)
    try {
      const path = `/listings/${encodeURIComponent(l.id)}`
      const data =
        kind === 'sold'
          ? await api(`${path}/sold`, { method: 'POST' })
          : kind === 'delete'
            ? await api(`${path}/delete`, { method: 'POST' })
            : await api(path, { method: 'DELETE' })
      setListings((list) => (kind === 'delete' ? list.filter((x) => x.id !== l.id) : list.map((x) => (x.id === l.id ? data.listing : x))))
      showToast(data.message, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div id="my-listings" className="space-y-4 scroll-mt-24">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-display">Your Marketplace Listings</h2>
        <Link to="/post?type=sell" className="text-sm font-bold text-[#0F5257] hover:underline shrink-0">
          + Sell something
        </Link>
      </div>

      {error ? (
        <div className={`${cardCls} p-6 text-center text-sm text-rose-700`}>
          {error}{' '}
          <button type="button" onClick={load} className="font-bold underline">
            Retry
          </button>
        </div>
      ) : listings === null ? (
        <div className="h-40 rounded-[1.75rem] bg-white/70 border border-slate-200/80 animate-pulse" aria-label="Loading your listings" />
      ) : listings.length === 0 ? (
        <div className={`${cardCls} p-8 text-center text-sm text-slate-600`}>
          You haven&apos;t listed anything for sale.{' '}
          <Link to="/post?type=sell" className="font-bold text-[#0F5257] hover:underline">
            List land, a vehicle or second-hand item →
          </Link>
        </div>
      ) : (
        <Masonry
          items={listings}
          getKey={(l) => l.id}
          renderItem={(l) => (
            <div className="space-y-2">
              <ListingCard
                listing={l}
                showStatus
                actions={
                  <>
                    {l.status === 'active' && (
                      <button type="button" disabled={busyId === l.id} onClick={() => act(l, 'sold')} className={`${smallBtn} bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100`}>
                        Mark sold
                      </button>
                    )}
                    {['pending', 'active'].includes(l.status) && (
                      <button type="button" disabled={busyId === l.id} onClick={() => act(l, 'remove')} className={`${smallBtn} bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100`}>
                        Remove
                      </button>
                    )}
                    {['removed', 'sold', 'rejected'].includes(l.status) && (
                      <button type="button" disabled={busyId === l.id} onClick={() => act(l, 'delete')} className={`${smallBtn} bg-white border border-rose-200 text-rose-700 hover:bg-rose-50`}>
                        🗑 Delete
                      </button>
                    )}
                  </>
                }
              />
              {l.status === 'rejected' && (
                <p className="px-3 text-[11px] text-rose-700">
                  <strong>Not approved</strong>
                  {l.rejectionReason ? `: ${l.rejectionReason}` : '.'}
                </p>
              )}
            </div>
          )}
        />
      )}
    </div>
  )
}

function Profile() {
  const { user, myTasks, openModal, logout, site } = useApp()
  const [editing, setEditing] = useState(false)

  // Bring the edit card into view when it opens.
  useEffect(() => {
    if (editing) document.getElementById('edit-profile')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [editing])

  if (!user) {
    return (
      <section className="app-view max-w-xl mx-auto">
        <div className={`${cardCls} p-6 sm:p-8`}>
          <SignInCard title="Your Seva Mein profile" text="Sign in to see your Trust Score, points, posted requests and tasks you're helping with." />
        </div>
      </section>
    )
  }

  return (
    <section className="app-view space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className={`lg:col-span-8 ${cardCls} p-5 sm:p-6 shadow-slate-200/50 space-y-5`}>
          <ProfileHeader
            actions={
              <>
                {user.role === 'admin' && (
                  <Link to="/admin" className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors">
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  aria-expanded={editing}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#0F5257] hover:bg-teal-900 transition-colors"
                >
                  {editing ? 'Close Edit' : 'Edit Profile'}
                </button>
                <button
                  type="button"
                  onClick={() => openModal('kyc')}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  KYC Details
                </button>
                <button type="button" onClick={logout} className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors">
                  Sign out
                </button>
              </>
            }
          />
          <MetricCards />

          <div className="space-y-2 text-xs">
            <p className="font-extrabold uppercase tracking-wider text-slate-500">Recent Activity</p>
            {user.recentActivity.length === 0 && <p className="text-slate-500">Complete your first task to start earning points.</p>}
            {user.recentActivity.map((a, i) => (
              <div
                key={`${a.at}-${i}`}
                className="p-3 rounded-xl bg-gradient-to-r from-[#F6F5F2] to-slate-50 border border-slate-200 flex justify-between gap-3 hover:border-slate-300 transition-colors"
              >
                <span>{a.label}</span>
                {a.points > 0 && <span className="font-bold text-emerald-700 shrink-0">+{a.points} Total Pts</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-5">
          <TicketsCard />

          <div className={`${cardCls} p-6 shadow-slate-200/40 space-y-3`}>
            <h2 className="text-base font-extrabold text-slate-900 font-display">30-Point Trust Score Rules</h2>
            <ul className="space-y-2.5 text-xs text-slate-700">
              {TRUST_RULES.map(([head, body]) => (
                <li key={head} className="flex items-start gap-2">
                  <span className="text-[#0F5257] font-bold">•</span>
                  <span>
                    <strong>{head}</strong> {body}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-gradient-to-br from-amber-100/95 via-orange-50 to-rose-50/80 rounded-[1.75rem] border border-amber-300/80 p-6 shadow-lg shadow-amber-200/40 space-y-2">
            <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-md">
              🔥 Refer &amp; Earn {site.referralPercent ?? 10}%
            </span>
            <p className="text-xs text-slate-700 break-all">
              Your link: <strong>{user.affiliateLink}</strong>
            </p>
            <Link to="/affiliate" className="inline-block text-xs font-bold text-[#0F5257] hover:underline">
              Open affiliate dashboard →
            </Link>
          </div>
        </div>
      </div>

      {editing && <EditProfile onClose={() => setEditing(false)} />}

      <div className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-display">Your Posted Requests</h2>
          <Link to="/post" className="text-sm font-bold text-[#0F5257] hover:underline shrink-0">
            + Post new
          </Link>
        </div>
        {myTasks.posted.length > 0 ? (
          <Masonry items={myTasks.posted} getKey={(task) => task.id} renderItem={(task) => <MyTaskCard task={task} role="poster" />} />
        ) : (
          <div className={`${cardCls} p-8 text-center text-sm text-slate-600`}>
            You haven&apos;t posted any requests yet.{' '}
            <Link to="/post" className="font-bold text-[#0F5257] hover:underline">
              Post your first task →
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-display">Tasks You&apos;re Helping With</h2>
          <Link to="/browse" className="text-sm font-bold text-[#0F5257] hover:underline shrink-0">
            Find tasks →
          </Link>
        </div>
        {myTasks.helping.length > 0 ? (
          <Masonry items={myTasks.helping} getKey={(task) => task.id} renderItem={(task) => <MyTaskCard task={task} role="helper" />} />
        ) : (
          <div className={`${cardCls} p-8 text-center text-sm text-slate-600`}>
            You haven&apos;t accepted any tasks yet.{' '}
            <Link to="/browse" className="font-bold text-[#0F5257] hover:underline">
              Browse open tasks →
            </Link>
          </div>
        )}
      </div>

      <MyUnlocks />

      <MyListings />
    </section>
  )
}

export default Profile
