import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import { loadRazorpay } from '../lib/razorpay.js'
import { NON_RESPONSE_CLAIM_DAYS, NON_RESPONSE_CREDIT_PERCENT, NON_RESPONSE_HOST_HOURS, rupees } from '../data/gig.js'

// Gig contact unlock (Sevame SOP v2): a worker pays to see a poster's number, then calls / WhatsApps them.
// No in-app chat; the work price and payment are agreed directly between them.

const primaryBtn =
  'px-4 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-md shadow-teal-900/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-60 disabled:hover:scale-100'
const plainBtn = 'px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-60'
const warnBtn = 'px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 transition-colors disabled:opacity-60'
const dangerBtn = 'px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100 transition-colors disabled:opacity-60'

const fmtTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '')

// Indian numbers without a country code get +91 for WhatsApp links.
const waNumber = (phone) => {
  const digits = String(phone).replace(/\D/g, '')
  return digits.length === 10 ? `91${digits}` : digits
}

const contactPath = (code) => `/tasks/${encodeURIComponent(code)}/contact`

function ComplaintStatus({ complaint }) {
  if (!complaint) return null
  const view = {
    awaiting_host: ['bg-amber-50 border-amber-200 text-amber-900', `Complaint raised. The poster has until ${fmtTime(complaint.hostDeadline)} to confirm they're available; if they don't, you get credit automatically.`],
    host_responded: ['bg-sky-50 border-sky-200 text-sky-900', `The poster says they're available${complaint.hostNote ? `: "${complaint.hostNote}"` : ''}. Seva Mein is reviewing your complaint.`],
    verified: ['bg-emerald-50 border-emerald-200 text-emerald-900', `Complaint verified — ${rupees(complaint.creditAmount)} platform credit added.`],
    rejected: ['bg-rose-50 border-rose-200 text-rose-900', `Complaint not upheld${complaint.decisionReason ? `: ${complaint.decisionReason}` : '.'}`],
  }[complaint.status]
  if (!view) return null
  return <p className={`p-2.5 rounded-xl border text-[11px] leading-relaxed ${view[0]}`}>{view[1]}</p>
}

// Call / WhatsApp, plus "Host not responding" and "Report timepass" for one unlock.
export function UnlockActions({ unlock, onChange }) {
  const { showToast } = useApp()
  const [complaining, setComplaining] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const post = async (path, body, after) => {
    setBusy(true)
    try {
      const data = await api(`${contactPath(unlock.taskCode)}/${path}`, { method: 'POST', body })
      showToast(data.message, 'success')
      if (data.unlock) onChange?.(data.unlock)
      after?.()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const complain = () => {
    if (note.trim().length < 5) return showToast('Tell us when and how you tried to reach the poster.', 'warn')
    post('not-responding', { note: note.trim() }, () => {
      setComplaining(false)
      setNote('')
    })
  }

  const timepass = () => {
    if (!window.confirm('Report this poster for "timepass" (collecting contacts without really hiring)? If 2 workers report the same request, it is suspended and the poster loses Trust points.')) return
    post('timepass', {})
  }

  return (
    <div className="space-y-2.5">
      {unlock.phone && (
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${unlock.phone}`} className={primaryBtn}>
            📞 {unlock.phone}
          </a>
          <a
            href={`https://wa.me/${waNumber(unlock.phone)}?text=${encodeURIComponent(`Hi, I saw your request "${unlock.taskTitle}" (${unlock.taskCode}) on Seva Mein.`)}`}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-colors"
          >
            WhatsApp
          </a>
        </div>
      )}

      <ComplaintStatus complaint={unlock.complaint} />
      {unlock.timepassReported && <p className="text-[11px] text-slate-500">You reported this request as timepass.</p>}

      {complaining ? (
        <div className="p-3 rounded-xl bg-[#F6F5F2] border border-slate-200 space-y-2">
          <label htmlFor={`nr-${unlock.id}`} className="block text-[11px] font-bold text-slate-700">
            When and how did you try to reach the poster?
          </label>
          <textarea
            id={`nr-${unlock.id}`}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Called 3 times on 20 Dec (10am, 2pm, 6pm) and sent a WhatsApp — no reply."
            className="field w-full px-3 py-2 rounded-xl text-xs"
          />
          <p className="text-[11px] text-slate-500">
            The poster gets {NON_RESPONSE_HOST_HOURS} hours to confirm. If they don&apos;t, close the request without hiring, or another worker reports them too, you get{' '}
            {NON_RESPONSE_CREDIT_PERCENT}% of your fee back as platform credit (not cash).
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setComplaining(false)} disabled={busy} className={plainBtn}>
              Cancel
            </button>
            <button type="button" onClick={complain} disabled={busy} className={warnBtn}>
              {busy ? 'Sending…' : 'Submit complaint'}
            </button>
          </div>
        </div>
      ) : (
        (unlock.canComplain || unlock.canReportTimepass) && (
          <div className="flex flex-wrap gap-2">
            {unlock.canComplain && (
              <button type="button" onClick={() => setComplaining(true)} disabled={busy} className={warnBtn}>
                Host not responding
              </button>
            )}
            {unlock.canReportTimepass && (
              <button type="button" onClick={timepass} disabled={busy} className={dangerBtn}>
                Report timepass
              </button>
            )}
          </div>
        )
      )}
    </div>
  )
}

// "Unlock contact" on a task's detail view. Shows the payment step (Razorpay or platform credit) with the
// SOP's disclosure, then the number and the complaint actions.
export function UnlockContact({ job }) {
  const { user, requireLogin, showToast, refreshUser } = useApp()
  const [unlock, setUnlock] = useState(null)
  const [quote, setQuote] = useState(null) // 402 payload: { fee, credits, batchLeft, lifetimeLeft, blocked }
  const [busy, setBusy] = useState(false)
  const path = contactPath(job.id)

  const unlocked = (data) => {
    setUnlock(data.unlock)
    setQuote(null)
    if (data.message) showToast(data.message, 'success')
    refreshUser().catch(() => {})
  }

  // Already unlocked? Then the number comes straight back; otherwise show the payment step.
  const open = async () => {
    if (!requireLogin('Sign in to unlock the poster’s contact.')) return
    setBusy(true)
    try {
      const data = await api(path)
      if (data.unlock) setUnlock(data.unlock)
    } catch (err) {
      if (err.status === 402) setQuote(err.data)
      else showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const payWithCredits = async () => {
    setBusy(true)
    try {
      unlocked(await api(`${path}/order`, { method: 'POST', body: { useCredits: true } }))
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  // 1. server creates a Razorpay order  2. Checkout takes the payment  3. server verifies it and returns the number.
  const pay = async () => {
    setBusy(true)
    try {
      const [Razorpay, order] = await Promise.all([loadRazorpay(), api(`${path}/order`, { method: 'POST', body: {} })])
      if (order.phone) {
        unlocked(order)
        setBusy(false)
        return
      }
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'Seva Mein',
        description: `Poster contact · ${job.id}`,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        notes: { task: job.id },
        theme: { color: '#0F5257' },
        handler: async (response) => {
          try {
            unlocked(await api(`${path}/verify`, { method: 'POST', body: response }))
          } catch (err) {
            showToast(err.message, 'error')
          } finally {
            setBusy(false)
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      })
      checkout.on('payment.failed', (resp) => showToast(resp?.error?.description || 'Payment failed. Please try again.', 'error'))
      checkout.open()
    } catch (err) {
      showToast(err.message, 'error')
      setBusy(false)
    }
  }

  if (unlock) {
    return (
      <div className="w-full p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
        <p className="text-xs font-extrabold text-slate-900">Poster&apos;s contact</p>
        <UnlockActions unlock={unlock} onChange={setUnlock} />
      </div>
    )
  }

  if (quote) {
    const fee = quote.fee
    const enoughCredit = (quote.credits || 0) >= fee
    return (
      <div className="w-full p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-slate-900">Unlock the poster&apos;s contact</p>
            <p className="text-[11px] text-slate-600">One-time fee for this request. After paying, the number stays visible to you.</p>
          </div>
          <p className="text-xl font-extrabold text-[#0F5257] shrink-0">₹{fee}</p>
        </div>
        <p className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 leading-relaxed">
          You are paying ₹{fee} to unlock this poster&apos;s contact details. This fee does not guarantee a reply, interview, selection or job. The actual work price
          and payment are agreed directly between you and the poster. If the poster does not respond, you can raise a &quot;Host not responding&quot; complaint within{' '}
          {NON_RESPONSE_CLAIM_DAYS} days.
        </p>
        {quote.blocked ? (
          <p className="text-xs font-bold text-rose-700">{quote.blocked}</p>
        ) : (
          <p className="text-[11px] text-slate-500">
            {quote.batchLeft} unlock{quote.batchLeft === 1 ? '' : 's'} left before this request is paused · 🔒 Razorpay: UPI, cards, net banking, wallets.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => setQuote(null)} disabled={busy} className={plainBtn}>
            Cancel
          </button>
          {!quote.blocked && enoughCredit && (
            <button type="button" onClick={payWithCredits} disabled={busy} className={plainBtn}>
              Use credit ({rupees(quote.credits)})
            </button>
          )}
          {!quote.blocked && (
            <button type="button" onClick={pay} disabled={busy} className={primaryBtn}>
              {busy ? 'Opening payment…' : `Pay ₹${fee}`}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!job.hasContact) return null
  return (
    <button type="button" onClick={open} disabled={busy} className={primaryBtn}>
      {busy ? 'Loading…' : job.canUnlock ? `📞 Unlock contact · ₹${job.unlockFee}` : '📞 Contact'}
    </button>
  )
}

// Profile: every contact I unlocked, with complaint status and my credit balance.
export function MyUnlocks() {
  const { user } = useApp()
  const [unlocks, setUnlocks] = useState(null)
  const [credits, setCredits] = useState(user?.credits || 0)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const data = await api('/tasks/unlocks/mine')
      setUnlocks(data.unlocks)
      setCredits(data.credits)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const replace = (next) => setUnlocks((list) => list.map((u) => (u.id === next.id ? next : u)))
  const cardCls = 'bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 shadow-lg'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-display">Contacts You Unlocked</h2>
        <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800" title="Platform credit is not cash. Use it to unlock other requests.">
          Credit balance: {rupees(credits)}
        </span>
      </div>

      {error ? (
        <div className={`${cardCls} p-6 text-center text-sm text-rose-700`}>
          {error}{' '}
          <button type="button" onClick={load} className="font-bold underline">
            Retry
          </button>
        </div>
      ) : unlocks === null ? (
        <div className="h-32 rounded-[1.75rem] bg-white/70 border border-slate-200/80 animate-pulse" aria-label="Loading your unlocked contacts" />
      ) : unlocks.length === 0 ? (
        <div className={`${cardCls} p-8 text-center text-sm text-slate-600`}>
          You haven&apos;t unlocked any poster&apos;s contact yet.{' '}
          <Link to="/browse" className="font-bold text-[#0F5257] hover:underline">
            Browse open requests →
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {unlocks.map((u) => (
            <article key={u.id} className={`${cardCls} p-5 space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold text-[#0F5257]">{u.taskCode}</p>
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug font-display">{u.taskTitle}</h3>
                  <p className="text-xs text-slate-600">
                    {u.posterName} {u.posterUsername} · {u.area ? `📍 ${u.area} · ` : ''}
                    {u.reward != null ? `₹${u.reward}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-bold text-slate-500 text-right">
                  Paid {rupees(u.amount)}
                  {u.method === 'credits' ? ' (credit)' : ''}
                  <br />
                  {fmtTime(u.paidAt)}
                </span>
              </div>
              {u.hired && <p className="text-[11px] font-bold text-emerald-700">You were hired for this request.</p>}
              <UnlockActions unlock={u} onChange={replace} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
