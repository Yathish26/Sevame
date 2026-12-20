import { useState } from 'react'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import { NON_RESPONSE_HOST_HOURS } from '../data/gig.js'
import ShareButton from './ShareButton.jsx'

const STATUS = {
  pending: { label: 'Awaiting approval', cls: 'from-violet-100 to-purple-100 text-violet-800' },
  rejected: { label: 'Not approved', cls: 'from-rose-100 to-pink-100 text-rose-800' },
  open: { label: 'Live', cls: 'from-sky-100 to-blue-100 text-sky-800' },
  hidden: { label: 'Temporarily hidden', cls: 'from-amber-100 to-yellow-100 text-amber-900' },
  suspended: { label: 'Suspended', cls: 'from-rose-100 to-pink-100 text-rose-800' },
  accepted: { label: 'In progress', cls: 'from-amber-100 to-orange-100 text-amber-900' },
  completed: { label: 'Completed', cls: 'from-emerald-100 to-teal-100 text-emerald-800' },
  cancelled: { label: 'Cancelled', cls: 'from-slate-100 to-slate-200 text-slate-600' },
}

const btn = 'px-3 py-2 rounded-xl text-xs font-extrabold transition-all disabled:opacity-60'

// e.g. 4 -> ★★★★☆ (4/5), so a low rating can't be mistaken for 5 stars.
function Stars({ rating }) {
  return (
    <span className="whitespace-nowrap" aria-label={`${rating} out of 5 stars`}>
      <strong className="text-amber-500">{'★'.repeat(rating)}</strong>
      <span className="text-slate-300">{'★'.repeat(5 - rating)}</span>
      <span className="ml-1 font-bold text-slate-700">({rating}/5)</span>
    </span>
  )
}

const fmtTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '')

// Poster's view of contact unlocks: progress through the 2 + 2 + 1 batches, reactivation,
// and "Host Not Responding" complaints to answer within 12 hours.
function PosterUnlocks({ task, busy, run }) {
  const { refreshMine, refreshJobs } = useApp()
  const u = task.unlock
  if (!u || !task.contactPhone) return null
  const awaiting = (task.complaints || []).filter((c) => c.status === 'awaiting_host')
  const others = (task.complaints || []).filter((c) => c.status !== 'awaiting_host')

  const reactivate = () =>
    run(async () => {
      const data = await api(`/tasks/${encodeURIComponent(task.id)}/reactivate`, { method: 'POST' })
      await Promise.all([refreshMine(), refreshJobs()])
      return data
    })

  const respond = (c) =>
    run(async () => {
      const note = window.prompt(`Confirm you're available for @${c.workerUsername.replace('@', '')}. Optional note (e.g. "Called back at 5pm"):`, '')
      if (note === null) return { message: 'Not sent.' }
      const data = await api(`/tasks/${encodeURIComponent(task.id)}/complaints/${c.id}/respond`, { method: 'POST', body: { note } })
      await refreshMine()
      return data
    })

  return (
    <div className="space-y-2">
      <p className="text-slate-600">
        📞 Your number: <strong>{task.contactPhone}</strong> · {u.unlockCount}/{u.lifetimeMax} workers unlocked it (₹{u.fee} each)
      </p>

      {task.status === 'hidden' && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
          {u.canReactivate ? (
            <>
              <p>
                <strong>Temporarily hidden:</strong> {u.unlockCount} workers have your number. Please reply to them. If none suits you, reactivate to let{' '}
                {u.nextBatchSize} more unlock it.
              </p>
              <button type="button" onClick={reactivate} disabled={busy} className={`${btn} bg-[#0F5257] text-white hover:bg-teal-900`}>
                Reactivate ({u.nextBatchSize} more)
              </button>
            </>
          ) : (
            <p>
              <strong>Contact limit reached:</strong> {u.lifetimeMax} workers unlocked this request. Reply to them, or post a new request to reach more workers.
            </p>
          )}
        </div>
      )}

      {task.status === 'suspended' && (
        <p className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900">
          Suspended: workers reported this request for collecting contacts without hiring. Raise a support ticket to appeal.
        </p>
      )}

      {awaiting.map((c) => (
        <div key={c.id} className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 space-y-1.5">
          <p>
            <strong>
              {c.workerName} {c.workerUsername}
            </strong>{' '}
            says you&apos;re not responding{c.note ? `: "${c.note}"` : '.'}
          </p>
          <p className="text-rose-800">
            Contact them, then confirm by <strong>{fmtTime(c.hostDeadline)}</strong> ({NON_RESPONSE_HOST_HOURS} h). Otherwise the complaint is verified and they get credit.
          </p>
          <button type="button" onClick={() => respond(c)} disabled={busy} className={`${btn} bg-white border border-rose-300 text-rose-800 hover:bg-rose-100`}>
            I&apos;m available
          </button>
        </div>
      ))}
      {others.length > 0 && (
        <p className="text-[11px] text-slate-500">
          Past complaints: {others.map((c) => `${c.workerUsername} (${c.status.replace('_', ' ')})`).join(', ')}
        </p>
      )}
    </div>
  )
}

// A task in the signed-in user's own lists. role = 'poster' (I posted it) or 'helper' (I accepted it).
function MyTaskCard({ task, role }) {
  const { cancelTask, deleteTask, completeTask, rateTask, withdrawTask, showToast } = useApp()
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const status = STATUS[task.status] || STATUS.open

  const run = async (fn, success) => {
    setBusy(true)
    try {
      const data = await fn()
      showToast(data?.message || success, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const cancel = () => {
    if (window.confirm(`Cancel "${task.title}"?`)) run(() => cancelTask(task.id), 'Request cancelled.')
  }
  const remove = () => {
    const live = ['pending', 'open', 'hidden'].includes(task.status) ? ' It will also be taken off the feed.' : ''
    if (window.confirm(`Delete "${task.title}" from your profile?${live} This can't be undone.`)) run(() => deleteTask(task.id), 'Request deleted.')
  }
  const withdraw = () => {
    if (window.confirm(`Withdraw from "${task.title}"? It goes back on the feed and the poster is told you backed out.`)) {
      run(() => withdrawTask(task.id), 'You withdrew from this task.')
    }
  }
  const complete = () => {
    if (!/^\d{4}$/.test(otp)) return showToast('Enter the 4-digit OTP from the poster.', 'warn')
    run(() => completeTask(task.id, otp))
  }

  return (
    <article className="bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 p-5 shadow-lg shadow-slate-200/40 flex flex-col gap-3 animate-fade-up">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold text-[#0F5257]">
          {task.id} • {task.category}
        </span>
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r ${status.cls}`}>{status.label}</span>
      </div>
      <div className="flex items-start gap-3">
        {task.photoMediumUrl && (
          <a href={task.photoUrl || task.photoMediumUrl} target="_blank" rel="noreferrer" className="shrink-0" aria-label="Open the reference photo">
            <img src={task.photoMediumUrl} alt="" loading="lazy" className="w-16 h-16 object-cover rounded-xl border border-slate-200 bg-slate-100" />
          </a>
        )}
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-extrabold text-slate-900 leading-snug font-display">{task.title}</h3>
          <p className="text-xs text-slate-600">
            📍 {task.area} • ₹{task.reward} • ⏰ {task.deadline || 'No deadline'}
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
        {role === 'poster' && task.status === 'pending' && (
          <p className="p-3 rounded-2xl bg-violet-50 border border-violet-200 text-violet-900">
            Our team is reviewing this request. It appears on the public feed once approved.
          </p>
        )}

        {role === 'poster' && task.status === 'rejected' && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
            <p className="font-bold">This request was not approved.</p>
            {task.rejectionReason && <p>Reason: {task.rejectionReason}</p>}
            <p className="text-rose-800/80">You can post a corrected request, or raise a support ticket if you think this is a mistake.</p>
          </div>
        )}

        {role === 'poster' && <PosterUnlocks task={task} busy={busy} run={run} />}

        {role === 'poster' && task.status === 'accepted' && (
          <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200/80 space-y-1">
            <p className="text-slate-700">
              Helper: <strong>{task.helperName}</strong> {task.helperUsername}
            </p>
            <p className="text-slate-600">Share this OTP only after the task is done:</p>
            <p className="text-xl font-extrabold tracking-widest font-mono text-slate-900">{task.completionOtp}</p>
          </div>
        )}

        {role === 'poster' && task.status === 'completed' &&
          (task.rating ? (
            <p className="text-slate-700">
              You rated {task.helperName || 'the helper'} <Stars rating={task.rating} />
            </p>
          ) : (
            <div className="space-y-1.5">
              <p className="text-slate-700">Rate {task.helperName || 'your helper'} (5★ gives them +10 pts):</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => rateTask(task.id, n))}
                    className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 font-extrabold hover:bg-amber-100 transition-colors disabled:opacity-60"
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  >
                    {n}★
                  </button>
                ))}
              </div>
            </div>
          ))}

        {role === 'poster' && (
          <div className="flex flex-wrap gap-2">
            {task.status === 'open' && <ShareButton kind="task" item={task} />}
            {['pending', 'open', 'hidden', 'accepted'].includes(task.status) && (
              <button type="button" onClick={cancel} disabled={busy} className={`${btn} bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100`}>
                Cancel request
              </button>
            )}
            {/* In-progress requests must be cancelled first, so a helper is never left on a hidden task. */}
            {task.status !== 'accepted' && (
              <button type="button" onClick={remove} disabled={busy} className={`${btn} bg-white text-rose-700 border border-rose-200 hover:bg-rose-50`}>
                🗑 Delete
              </button>
            )}
          </div>
        )}

        {role === 'helper' && (
          <p className="text-slate-700">
            Poster: <strong>{task.posterName}</strong> {task.posterUsername}
          </p>
        )}

        {role === 'helper' && task.status === 'completed' && (
          <p className="text-slate-700">
            {task.rating ? (
              <>
                Poster&apos;s rating: <Stars rating={task.rating} />
              </>
            ) : (
              <span className="text-slate-500">Completed (+5 pts) · not rated yet</span>
            )}
          </p>
        )}

        {role === 'helper' && task.status === 'accepted' && (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor={`otp-${task.id}`} className="block text-slate-500 mb-1">
                Completion OTP from poster
              </label>
              <input
                id={`otp-${task.id}`}
                inputMode="numeric"
                maxLength={4}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className="field w-24 px-3 py-2 rounded-xl font-extrabold tracking-widest font-mono"
              />
            </div>
            <button
              type="button"
              onClick={complete}
              disabled={busy}
              className={`${btn} bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md hover:scale-105 active:scale-95`}
            >
              Verify &amp; Complete
            </button>
            <button type="button" onClick={withdraw} disabled={busy} className={`${btn} bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100`}>
              Withdraw
            </button>
          </div>
        )}
      </div>
    </article>
  )
}

export default MyTaskCard
