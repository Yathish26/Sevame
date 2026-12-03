import { useEffect, useState } from 'react'
import { useApp } from '../context/app-context.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 6

const fieldCls = 'field px-3.5 py-2.5 rounded-xl'
const labelCls = 'block text-xs font-bold text-slate-700 mb-1'
const errorCls = 'text-[11px] font-semibold text-rose-600 mt-1'
const primaryBtn =
  'w-full py-3 rounded-xl text-sm font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-lg shadow-teal-900/20 transition-all disabled:opacity-60'

// Seconds left before a code can be re-sent. start(n) begins a new countdown.
export function useCountdown() {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return undefined
    const id = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [left])
  return [left, (seconds) => setLeft(Math.max(0, Number(seconds) || 0))]
}

// 6-digit code box, digits only.
export function CodeInput({ id, value, onChange, invalid }) {
  return (
    <input
      id={id}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="••••••"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      aria-invalid={invalid}
      className={`${fieldCls} text-center text-lg font-bold tracking-[0.5em]`}
    />
  )
}

// Forgot password: email → 6-digit code by email → new password. Signs the user in on success.
function ForgotPassword({ initialEmail = '', onBack, onDone }) {
  const { forgotPassword, resetPassword, showToast } = useApp()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState(EMAIL_PATTERN.test(initialEmail.trim()) ? initialEmail.trim() : '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState({})
  const [info, setInfo] = useState('')
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resendLeft, startResend] = useCountdown()

  const sendCode = async (e) => {
    e?.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrors({ email: 'Enter the email you signed up with.' })
      return
    }
    setBusy(true)
    setErrors({})
    setServerError('')
    try {
      const data = await forgotPassword(email.trim())
      setInfo(data.message)
      startResend(data.resendAfter || 60)
      setStep('reset')
    } catch (err) {
      setServerError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const reset = async (e) => {
    e.preventDefault()
    const found = {}
    if (code.length !== 6) found.code = 'Enter the 6-digit code from the email.'
    if (password.length < MIN_PASSWORD) found.password = `At least ${MIN_PASSWORD} characters.`
    if (confirm !== password) found.confirm = 'Passwords do not match.'
    setErrors(found)
    if (Object.keys(found).length) return

    setBusy(true)
    setServerError('')
    try {
      await resetPassword(email.trim(), code, password)
      showToast('Password reset — you are signed in.', 'success')
      onDone?.()
    } catch (err) {
      setServerError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3.5 text-sm">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 font-display">Reset your password</h2>
        <p className="text-xs text-slate-600">
          {step === 'email'
            ? "Enter your account's email. We'll send a 6-digit code from sevameinofficial@gmail.com."
            : 'Enter the code from the email and choose a new password.'}
        </p>
      </div>

      {step === 'email' ? (
        <form onSubmit={sendCode} noValidate className="space-y-3.5">
          <div>
            <label htmlFor="forgot-email" className={labelCls}>
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setErrors({})
                setServerError('')
              }}
              aria-invalid={!!errors.email}
              placeholder="you@example.com"
              className={fieldCls}
            />
            {errors.email && <p className={errorCls}>{errors.email}</p>}
          </div>
          {serverError && (
            <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {serverError}
            </p>
          )}
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? 'Sending…' : 'Send code'}
          </button>
        </form>
      ) : (
        <form onSubmit={reset} noValidate className="space-y-3.5">
          {info && <p className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">{info}</p>}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="forgot-code" className="block text-xs font-bold text-slate-700">
                6-digit code
              </label>
              <button
                type="button"
                onClick={() => sendCode()}
                disabled={busy || resendLeft > 0}
                className="text-[11px] font-bold text-[#0F5257] hover:underline disabled:text-slate-400 disabled:no-underline"
              >
                {resendLeft > 0 ? `Resend in ${resendLeft}s` : 'Resend code'}
              </button>
            </div>
            <CodeInput
              id="forgot-code"
              value={code}
              onChange={(v) => {
                setCode(v)
                setErrors((er) => ({ ...er, code: undefined }))
              }}
              invalid={!!errors.code}
            />
            {errors.code && <p className={errorCls}>{errors.code}</p>}
          </div>
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="forgot-password" className={labelCls}>
                New password
              </label>
              <input
                id="forgot-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setErrors((er) => ({ ...er, password: undefined }))
                }}
                aria-invalid={!!errors.password}
                className={fieldCls}
              />
              {errors.password && <p className={errorCls}>{errors.password}</p>}
            </div>
            <div>
              <label htmlFor="forgot-confirm" className={labelCls}>
                Confirm new password
              </label>
              <input
                id="forgot-confirm"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value)
                  setErrors((er) => ({ ...er, confirm: undefined }))
                }}
                aria-invalid={!!errors.confirm}
                className={fieldCls}
              />
              {errors.confirm && <p className={errorCls}>{errors.confirm}</p>}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-[#0F5257]" />
            Show password
          </label>
          {serverError && (
            <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {serverError}
            </p>
          )}
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? 'Please wait…' : 'Reset password & sign in'}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('email')
              setCode('')
              setServerError('')
              setInfo('')
            }}
            className="block mx-auto text-xs font-bold text-slate-600 hover:underline"
          >
            Use a different email
          </button>
        </form>
      )}

      <p className="text-center text-xs text-slate-600">
        Remembered it?{' '}
        <button type="button" onClick={onBack} className="font-bold text-[#0F5257] hover:underline">
          Back to sign in
        </button>
      </p>
    </div>
  )
}

export default ForgotPassword
