import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import SellForm from '../components/SellForm.jsx'
import { useApp } from '../context/app-context.js'
import { CATEGORIES, AREA_GROUPS, SERVICE_TYPE_OTHER } from '../data/demo.js'
import { compressPhoto, PHOTO_MAX_INPUT_BYTES } from '../lib/photos.js'
import { unlockFeeFor, UNLOCK_BATCHES, UNLOCK_LIFETIME_MAX } from '../data/gig.js'

// Running totals where a request pauses for the poster to reactivate it: [2, 4] for batches 2 + 2 + 1.
const UNLOCK_PAUSES = UNLOCK_BATCHES.slice(0, -1).map((_, i) => UNLOCK_BATCHES.slice(0, i + 1).reduce((a, b) => a + b, 0))

// "YYYY-MM-DDTHH:mm" in local time, the format a datetime-local input uses.
const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// Default deadline: tomorrow at 5:00 PM.
const defaultDeadline = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(17, 0, 0, 0)
  return toLocalInput(d)
}

// Readable text stored on the task, e.g. "Fri, 4 Dec 2026, 5:00 pm".
const formatDeadline = (value) =>
  new Date(value).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

const makeInitial = () => ({
  category: 'Quick jobs',
  title: '',
  serviceType: '',
  serviceTypeOther: '', // used when serviceType is "Other"
  description: '',
  photo: '', // compressed JPEG data URL, sent with the task and uploaded by the backend
  photoName: '',
  area: 'Bejai',
  radius: 5,
  deadline: defaultDeadline(),
  urgency: 'Normal',
  reward: 250,
  maxLimit: 400,
  contactPhone: null, // null = not edited yet, so the profile phone is shown; revealed only to workers who pay to unlock it
  contactConsent: false,
  consent: false,
})

const primaryBtn =
  'py-3 rounded-full text-sm font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white transition-all shadow-md'
const backBtn = 'py-3 rounded-full text-sm font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors'
const labelCls = 'block text-xs font-bold text-slate-700 mb-1'
const fieldCls = 'field px-4 py-3 rounded-2xl'

// Dropdown of service types, each with an icon and examples.
// The list comes from Admin → Panel (site.serviceTypes); "Other" is always last.
function ServiceTypePicker({ value, onChange }) {
  const { site } = useApp()
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const options = [...(site.serviceTypes || []), SERVICE_TYPE_OTHER]
  const current = options.find((s) => s.name === value)

  useEffect(() => {
    if (!open) return undefined
    const close = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={boxRef} className="relative">
      <button
        id="wizService"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${fieldCls} w-full flex items-center gap-3 text-left`}
      >
        {current ? (
          <>
            <span className="text-xl shrink-0" aria-hidden="true">
              {current.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-900">{current.name}</span>
              {current.hint && <span className="block text-xs text-slate-500 truncate">({current.hint})</span>}
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm text-slate-400">Select the type of service</span>
        )}
        <span className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-labelledby="wizService"
          className="absolute z-30 mt-2 w-full max-h-96 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100"
        >
          {options.map((s) => {
            const selected = s.name === value
            return (
              <li key={s.name} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(s.name)
                    setOpen(false)
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-teal-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xl shrink-0 w-7 text-center" aria-hidden="true">
                    {s.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-slate-900">{s.name}</span>
                    {s.hint && <span className="block text-xs text-slate-500">({s.hint})</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function PostRequest() {
  const { postTask, showToast, requireLogin, user } = useApp()
  const navigate = useNavigate()
  // ?type=sell opens the Marketplace "Sell an item" form instead of a help request.
  const [params, setParams] = useSearchParams()
  const selling = params.get('type') === 'sell'
  const setSelling = (on) => setParams(on ? { type: 'sell' } : {}, { replace: true })
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(makeInitial)
  const [publishing, setPublishing] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again after removing it
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showToast('Please choose an image file (JPG, PNG or WebP).', 'warn')
      return
    }
    if (file.size > PHOTO_MAX_INPUT_BYTES) {
      showToast('That photo is too large (max 15 MB).', 'warn')
      return
    }
    setPhotoBusy(true)
    try {
      const photo = await compressPhoto(file)
      setForm((f) => ({ ...f, photo, photoName: file.name }))
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setPhotoBusy(false)
    }
  }

  const removePhoto = () => setForm((f) => ({ ...f, photo: '', photoName: '' }))

  const goStep = (next) => {
    if (next === 3 && (!form.title.trim() || !form.description.trim())) {
      showToast('Please enter both a Task Title and Description before continuing.', 'warn')
      return
    }
    if (next === 3 && !form.serviceType) {
      showToast('Please select the Type of Service before continuing.', 'warn')
      return
    }
    if (next === 3 && form.serviceType === 'Other' && !form.serviceTypeOther.trim()) {
      showToast('Please describe the type of service you need.', 'warn')
      return
    }
    if (next === 4 && !form.deadline) {
      showToast('Please pick a deadline date and time.', 'warn')
      return
    }
    if (next === 4 && new Date(form.deadline) <= new Date()) {
      showToast('The deadline must be in the future.', 'warn')
      return
    }
    setStep(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const publish = async () => {
    const phone = (form.contactPhone ?? user?.phone ?? '').replace(/[\s-]/g, '')
    if (!/^\+?\d{10,13}$/.test(phone)) {
      showToast('Enter a valid contact phone number for workers to reach you.', 'error')
      return
    }
    if (!form.contactConsent) {
      showToast('Please agree to share your number with workers who unlock it.', 'error')
      return
    }
    if (!form.consent) {
      showToast('Please check "I Accept & Proceed" to confirm safety and intermediary terms.', 'error')
      return
    }
    if (!requireLogin('Sign in to publish your request — your draft is kept.')) return

    const reward = Number(form.reward) || 200
    setPublishing(true)
    try {
      const task = await postTask({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        serviceType: form.serviceType,
        serviceTypeOther: form.serviceType === 'Other' ? form.serviceTypeOther.trim() : undefined,
        area: form.area,
        coverageKm: Number(form.radius) || 5,
        reward,
        maxBudget: Math.max(reward, Number(form.maxLimit) || reward),
        urgency: form.urgency,
        deadline: form.deadline ? formatDeadline(form.deadline) : 'Tomorrow',
        consent: true,
        contactPhone: phone,
        contactConsent: true,
        photo: form.photo || undefined,
      })
      setForm(makeInitial())
      setStep(1)
      showToast(
        task.status === 'pending'
          ? `"${task.title}" submitted! It goes live on the feed once our team approves it.`
          : `Task "${task.title}" published live to Mangaluru feed!`,
        'success',
      )
      navigate(task.status === 'pending' ? '/profile' : '/')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <section className="app-view max-w-2xl mx-auto">
      <div className="bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 p-6 sm:p-8 shadow-xl shadow-slate-200/50 space-y-6">
        {/* Request help (task) vs. sell an item (Marketplace listing) */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-200/70" role="tablist" aria-label="What do you want to post?">
          {[
            [false, '🙋 Request help'],
            [true, '🏷️ Sell an item'],
          ].map(([value, label]) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={selling === value}
              onClick={() => setSelling(value)}
              className={`py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all ${
                selling === value ? 'bg-white text-[#0F5257] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {selling ? (
          <>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">Sell on the Marketplace</h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">Land &amp; property, vehicles or second-hand goods. Listings go live after a quick review.</p>
            </div>
            <SellForm />
          </>
        ) : (
          <>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">Post a request</h1>
            <span className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-full bg-gradient-to-r from-teal-50 to-emerald-50 text-[#0F5257] border border-teal-200/80 shadow-sm">
              Step {step} of 4
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${i <= step ? 'bg-gradient-to-r from-[#0F5257] to-teal-600 shadow-sm' : 'bg-slate-200'}`}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-5 animate-fade-up">
            <p className="text-sm text-slate-600">Choose the category that best fits your task in Mangaluru:</p>
            <div className="grid grid-cols-2 gap-3.5">
              {CATEGORIES.map((c) => {
                const selected = form.category === c.name
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => update('category', c.name)}
                    aria-pressed={selected}
                    className={`p-4 rounded-2xl text-left space-y-1.5 transition-all ${
                      selected
                        ? 'border-2 border-[#0F5257] bg-gradient-to-br from-teal-50 to-emerald-50/50 shadow-md'
                        : 'border border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
                    }`}
                  >
                    <span className="text-2xl">{c.emoji}</span>
                    <p className="text-sm font-extrabold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-600">{c.hint}</p>
                  </button>
                )
              })}
            </div>
            <button type="button" onClick={() => goStep(2)} className={`w-full ${primaryBtn} shadow-lg shadow-teal-900/20 hover:scale-[1.01] active:scale-[0.99]`}>
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 animate-fade-up">
            <div>
              <label htmlFor="wizTitle" className={labelCls}>
                Topic / Task Title *
              </label>
              <input
                id="wizTitle"
                type="text"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder="e.g., Collect bound lab manual from Surathkal print shop"
                className={fieldCls}
              />
            </div>
            <div>
              <label htmlFor="wizService" className={labelCls}>
                Type of Service *
              </label>
              <ServiceTypePicker value={form.serviceType} onChange={(v) => update('serviceType', v)} />
              {form.serviceType === 'Other' && (
                <input
                  type="text"
                  maxLength={80}
                  aria-label="Describe the type of service"
                  value={form.serviceTypeOther}
                  onChange={(e) => update('serviceTypeOther', e.target.value)}
                  placeholder="Describe the type of service you need"
                  className={`${fieldCls} mt-2`}
                />
              )}
            </div>
            <div>
              <label htmlFor="wizDesc" className={labelCls}>
                Description *
              </label>
              <textarea
                id="wizDesc"
                rows={4}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="What needs doing? Mention meeting point, timing, and any requirements helpers should know."
                className={fieldCls}
              />
            </div>
            <div className="p-4 rounded-2xl bg-[#F6F5F2]/80 border border-dashed border-slate-300 space-y-2">
              <label htmlFor="wizPhoto" className="block text-xs font-bold text-slate-800">
                Reference Photo (Optional)
              </label>
              {form.photo ? (
                <div className="flex items-start gap-3">
                  <img src={form.photo} alt="Selected reference" className="w-28 h-28 object-cover rounded-xl border border-slate-200 shadow-sm" />
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs font-semibold text-slate-700 break-all">{form.photoName}</p>
                    <p className="text-[11px] text-slate-500">Uploaded when you publish the task.</p>
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-rose-700 hover:bg-rose-50 transition-colors"
                    >
                      Remove photo
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <input
                    id="wizPhoto"
                    type="file"
                    accept="image/*"
                    disabled={photoBusy}
                    onChange={pickPhoto}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0F5257] file:text-white hover:file:bg-teal-900 file:transition-colors file:cursor-pointer cursor-pointer disabled:opacity-60"
                  />
                  <p className="text-[11px] text-slate-500">
                    {photoBusy ? 'Preparing photo…' : 'Upload an item or venue reference photo (no personal IDs).'}
                  </p>
                </>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button type="button" onClick={() => goStep(1)} className={backBtn}>
                Back
              </button>
              <button type="button" onClick={() => goStep(3)} className={primaryBtn}>
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 animate-fade-up">
            <div>
              <label htmlFor="wizArea" className={labelCls}>
                Area / Locality *
              </label>
              <select id="wizArea" value={form.area} onChange={(e) => update('area', e.target.value)} className={fieldCls}>
                {AREA_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.areas.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">Only an approximate area is shown publicly. Exact pin is shared only after task acceptance.</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="wizRadius" className="text-xs font-bold text-slate-700">
                  Search Coverage Radius
                </label>
                <span className="text-xs font-extrabold text-[#0F5257] bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">{form.radius} km</span>
              </div>
              <input
                id="wizRadius"
                type="range"
                min="1"
                max="15"
                value={form.radius}
                onChange={(e) => update('radius', Number(e.target.value))}
                className="range-brand w-full cursor-pointer"
              />
            </div>

            <div>
              <label htmlFor="wizDeadline" className={labelCls}>
                Deadline (date &amp; time) *
              </label>
              <input
                id="wizDeadline"
                type="datetime-local"
                value={form.deadline}
                min={toLocalInput(new Date())}
                onChange={(e) => update('deadline', e.target.value)}
                className={fieldCls}
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">Urgency</span>
              <div className="grid grid-cols-3 gap-2.5">
                {['Low', 'Normal', 'High'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => update('urgency', u)}
                    aria-pressed={form.urgency === u}
                    className={`py-2.5 rounded-full text-xs font-bold transition-all ${
                      form.urgency === u
                        ? 'border-2 border-[#0F5257] bg-gradient-to-r from-teal-50 to-emerald-50 text-[#0F5257] shadow-md'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button type="button" onClick={() => goStep(2)} className={backBtn}>
                Back
              </button>
              <button type="button" onClick={() => goStep(4)} className={primaryBtn}>
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 animate-fade-up">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="wizStartReward" className={labelCls}>
                  Starting reward (₹) *
                </label>
                <input
                  id="wizStartReward"
                  type="number"
                  min="50"
                  value={form.reward}
                  onChange={(e) => update('reward', e.target.value)}
                  className={`${fieldCls} font-bold`}
                />
              </div>
              <div>
                <label htmlFor="wizMaxLimit" className={labelCls}>
                  Maximum spending limit (₹)
                </label>
                <input
                  id="wizMaxLimit"
                  type="number"
                  min="50"
                  value={form.maxLimit}
                  onChange={(e) => update('maxLimit', e.target.value)}
                  className={`${fieldCls} font-bold`}
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">You can raise the reward later, but never above your maximum spending limit.</p>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50/70 to-emerald-50/40 border border-teal-200/80 space-y-2.5">
              <div>
                <label htmlFor="wizContactPhone" className={labelCls}>
                  Contact number for workers *
                </label>
                <input
                  id="wizContactPhone"
                  type="tel"
                  inputMode="tel"
                  maxLength={16}
                  value={form.contactPhone ?? user?.phone ?? ''}
                  onChange={(e) => update('contactPhone', e.target.value)}
                  placeholder="e.g. 98450 12345"
                  className={fieldCls}
                />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Posting is free. Workers pay Seva Mein <strong>₹{unlockFeeFor(Number(form.reward) || 0)}</strong> (based on your starting reward) to see this number, then
                call or WhatsApp you. Your request is hidden after {UNLOCK_PAUSES.join(' and again after ')} unlocks and you&apos;re notified each time; reactivate it if you
                need more workers (at most {UNLOCK_LIFETIME_MAX} in total). Please reply to everyone who contacts you: unanswered workers can complain, and
                requests reported as &quot;timepass&quot; are suspended with a Trust Score deduction.
              </p>
              <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.contactConsent}
                  onChange={(e) => update('contactConsent', e.target.checked)}
                  className="mt-0.5 accent-[#0F5257] cursor-pointer"
                />
                <span>I confirm this number is mine and agree to share it with workers who unlock it.</span>
              </label>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200/80 space-y-2.5 shadow-sm">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-950">Mandatory Safety &amp; Intermediary Consent</p>
              <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(e) => update('consent', e.target.checked)}
                  className="mt-0.5 accent-[#0F5257] cursor-pointer"
                />
                <span className="group-hover:text-slate-900 transition-colors">
                  <strong>I Accept &amp; Proceed:</strong> I confirm this request is lawful, involves no prohibited items or unsafe venues, and complies with
                  Seva Mein&apos;s Section 79 Intermediary Terms &amp; 30-Point Trust Score rules.
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button type="button" onClick={() => goStep(3)} className={backBtn}>
                Back
              </button>
              <button
                type="button"
                onClick={publish}
                disabled={publishing}
                className="py-3 rounded-full text-sm font-extrabold bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
              >
                {publishing ? (form.photo ? 'Uploading photo…' : 'Submitting…') : 'Submit for Approval'}
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </section>
  )
}

export default PostRequest
