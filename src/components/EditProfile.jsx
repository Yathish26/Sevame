import { useState } from 'react'
import { useApp } from '../context/app-context.js'
import { AREA_GROUPS } from '../data/demo.js'

const cardCls = 'bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 shadow-lg shadow-slate-200/50'
const labelCls = 'block text-xs font-bold text-slate-700 mb-1'
const fieldCls = 'field px-4 py-3 rounded-2xl'
const saveBtn =
  'px-5 py-2.5 rounded-full text-sm font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-md transition-all disabled:opacity-60'

const detailsOf = (user) => ({
  name: user.name || '',
  phone: user.phone || '',
  area: user.area || '',
  address: user.address || '',
})

function DetailsForm() {
  const { user, updateProfile, showToast } = useApp()
  const [form, setForm] = useState(() => detailsOf(user))
  const [busy, setBusy] = useState(false)

  const saved = detailsOf(user)
  const dirty = Object.keys(form).some((k) => form[k] !== saved[k])
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) {
      showToast('Name cannot be empty.', 'warn')
      return
    }
    if (form.phone.trim() && !/^\+?[0-9 -]{7,20}$/.test(form.phone.trim())) {
      showToast('Enter a valid phone number (digits, spaces, + or -).', 'warn')
      return
    }
    setBusy(true)
    try {
      await updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        area: form.area,
        address: form.address.trim(),
      })
      showToast('Profile updated.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <h3 className="text-base font-extrabold text-slate-900 font-display">Personal details</h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="epName" className={labelCls}>
            Full name *
          </label>
          <input id="epName" type="text" maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} className={fieldCls} />
        </div>
        <div>
          <label htmlFor="epEmail" className={labelCls}>
            Email
          </label>
          <input id="epEmail" type="email" value={user.email || ''} disabled className={`${fieldCls} opacity-70 cursor-not-allowed`} />
        </div>
        <div>
          <label htmlFor="epPhone" className={labelCls}>
            Phone number
          </label>
          <input
            id="epPhone"
            type="tel"
            inputMode="tel"
            maxLength={20}
            autoComplete="tel"
            placeholder="+91 98765 43210"
            value={form.phone}
            onChange={set('phone')}
            className={fieldCls}
          />
        </div>
        <div>
          <label htmlFor="epArea" className={labelCls}>
            Area / Locality
          </label>
          <select id="epArea" value={form.area} onChange={set('area')} className={fieldCls}>
            <option value="">Select your area</option>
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
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="epAddress" className={labelCls}>
            Address
          </label>
          <textarea
            id="epAddress"
            rows={3}
            maxLength={200}
            autoComplete="street-address"
            placeholder="House / flat, street, landmark, PIN code"
            value={form.address}
            onChange={set('address')}
            className={fieldCls}
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Private — never shown on task cards. {form.address.length}/200
          </p>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={!dirty || busy}
          onClick={() => setForm(detailsOf(user))}
          className="px-4 py-2.5 rounded-full text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors disabled:opacity-50"
        >
          Discard
        </button>
        <button type="submit" disabled={!dirty || busy} className={saveBtn}>
          {busy ? 'Saving…' : 'Save details'}
        </button>
      </div>
    </form>
  )
}

const EMPTY_PW = { current: '', next: '', confirm: '' }

function PasswordForm() {
  const { changePassword, showToast } = useApp()
  const [pw, setPw] = useState(EMPTY_PW)
  const [show, setShow] = useState(false)
  const [error, setError] = useState({})
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => {
    setPw((p) => ({ ...p, [key]: e.target.value }))
    setError((er) => ({ ...er, [key]: undefined }))
  }

  const save = async (e) => {
    e.preventDefault()
    if (!pw.current) return setError({ current: 'Enter your current password.' })
    if (pw.next.length < 6) return setError({ next: 'At least 6 characters.' })
    if (pw.next !== pw.confirm) return setError({ confirm: 'Passwords do not match.' })
    setBusy(true)
    try {
      const data = await changePassword(pw.current, pw.next)
      setPw(EMPTY_PW)
      setShow(false)
      showToast(data.message || 'Password changed.', 'success')
    } catch (err) {
      if (err.status === 400 && /current/i.test(err.message)) setError({ current: err.message })
      else if (err.status === 400) setError({ next: err.message })
      else showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const fields = [
    { key: 'current', label: 'Current password', autoComplete: 'current-password' },
    { key: 'next', label: 'New password', autoComplete: 'new-password' },
    { key: 'confirm', label: 'Confirm new password', autoComplete: 'new-password' },
  ]

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-slate-900 font-display">Change password</h3>
        <button type="button" onClick={() => setShow((v) => !v)} className="text-xs font-bold text-[#0F5257] hover:underline">
          {show ? 'Hide passwords' : 'Show passwords'}
        </button>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label htmlFor={`epPw-${f.key}`} className={labelCls}>
              {f.label}
            </label>
            <input
              id={`epPw-${f.key}`}
              type={show ? 'text' : 'password'}
              autoComplete={f.autoComplete}
              value={pw[f.key]}
              onChange={set(f.key)}
              aria-invalid={!!error[f.key]}
              className={fieldCls}
            />
            {error[f.key] && <p className="text-[11px] font-semibold text-rose-600 mt-1">{error[f.key]}</p>}
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={busy || !pw.current || !pw.next || !pw.confirm} className={saveBtn}>
          {busy ? 'Changing…' : 'Change password'}
        </button>
      </div>
    </form>
  )
}

// "Edit Profile" card on the Profile page: personal details + address, and password change.
function EditProfile({ onClose }) {
  return (
    <div id="edit-profile" className={`${cardCls} p-5 sm:p-7 space-y-6 scroll-mt-24 animate-fade-up`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-display">Edit Profile</h2>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
        >
          Close
        </button>
      </div>
      <DetailsForm />
      <hr className="border-slate-200" />
      <PasswordForm />
    </div>
  )
}

export default EditProfile
