import { useState } from 'react'
import { useApp } from '../context/app-context.js'
import { getReferral } from '../lib/api.js'
import ForgotPassword, { CodeInput, useCountdown } from './ForgotPassword.jsx'

// Same rules as habackend/sevamein/routes/auth.routes.js, checked here first for instant feedback.
const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[6-9]\d{9}$/ // Indian mobile number; the form shows a fixed +91 in front
const MIN_PASSWORD = 6

// Keeps only the 10-digit number, also when a pasted or autofilled one includes +91, 91 or a leading 0.
const phoneDigits = (value) => {
  const digits = value.replace(/^\s*\+91/, '').replace(/\D/g, '').replace(/^0+/, '')
  return (digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits).slice(0, 10)
}

const EMPTY = { name: '', username: '', phone: '', email: '', emailCode: '', ref: '', login: '', password: '', confirm: '', agree: false }
const REF_PATTERN = /^[A-Za-z0-9]{4,16}$/

const fieldCls = 'field px-3.5 py-2.5 rounded-xl'
const labelCls = 'block text-xs font-bold text-slate-700 mb-1'
const errorCls = 'text-[11px] font-semibold text-rose-600 mt-1'

function validate(mode, form, codeSentTo, testMode) {
  const errors = {}
  if (mode === 'login') {
    if (!form.login.trim()) errors.login = 'Enter your email or username.'
    if (!form.password) errors.password = 'Enter your password.'
    return errors
  }
  if (!form.name.trim()) errors.name = 'Enter your full name.'
  if (!USERNAME_PATTERN.test(form.username.replace(/^@/, '').trim().toLowerCase())) {
    errors.username = '3–30 characters: letters, numbers or underscores.'
  }
  if (!PHONE_PATTERN.test(form.phone)) errors.phone = 'Enter a valid 10-digit mobile number.'
  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address.'
  else if (testMode) {
    /* Admin → Panel test mode: no email code needed */
  } else if (codeSentTo !== form.email.trim().toLowerCase()) errors.email = 'Press "Send code" to verify this email.'
  else if (!/^\d{6}$/.test(form.emailCode)) errors.emailCode = 'Enter the 6-digit code we emailed you.'
  if (form.ref.trim() && !REF_PATTERN.test(form.ref.trim())) errors.ref = 'Referral codes are 4–16 letters or numbers.'
  if (form.password.length < MIN_PASSWORD) errors.password = `At least ${MIN_PASSWORD} characters.`
  if (form.confirm !== form.password) errors.confirm = 'Passwords do not match.'
  if (!form.agree) errors.agree = 'Please accept the Terms and Privacy Policy.'
  return errors
}

// Login / register form used by the /login and /register pages and by the sign-in modal.
// `onSwitch(mode)` swaps between the two; `onDone()` runs after a successful sign-in.
function AuthForm({ mode, onSwitch, onDone }) {
  const { login, register, sendSignupCode, showToast, site } = useApp()
  const testMode = mode !== 'login' && site.signupTestMode === true
  // Referral code from a /ref/ link is prefilled; people can also type one in or clear it.
  const [form, setForm] = useState(() => ({ ...EMPTY, ref: getReferral() || '' }))
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)
  // Signup email verification: which address the last code went to, and the resend timer.
  const [codeSentTo, setCodeSentTo] = useState('')
  const [codeInfo, setCodeInfo] = useState('')
  const [sendingCode, setSendingCode] = useState(false)
  const [resendLeft, startResend] = useCountdown()
  const isLogin = mode === 'login'

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((errs) => (errs[key] ? { ...errs, [key]: undefined } : errs))
    setServerError('')
  }

  const emailVerifiedStep = !isLogin && !testMode && codeSentTo && codeSentTo === form.email.trim().toLowerCase()

  const sendCode = async () => {
    const email = form.email.trim().toLowerCase()
    if (!EMAIL_PATTERN.test(email)) {
      setErrors((errs) => ({ ...errs, email: 'Enter a valid email address.' }))
      return
    }
    setSendingCode(true)
    setServerError('')
    try {
      const data = await sendSignupCode(email)
      setCodeSentTo(email)
      setCodeInfo(data.message)
      setForm((f) => ({ ...f, emailCode: '' }))
      setErrors((errs) => ({ ...errs, email: undefined, emailCode: undefined }))
      startResend(data.resendAfter || 60)
    } catch (err) {
      if (err.status === 429 && /wait (\d+)s/.test(err.message)) startResend(Number(err.message.match(/wait (\d+)s/)[1]))
      setErrors((errs) => ({ ...errs, email: err.message }))
    } finally {
      setSendingCode(false)
    }
  }

  if (forgot) {
    return (
      <ForgotPassword
        initialEmail={form.login.includes('@') ? form.login : ''}
        onBack={() => setForgot(false)}
        onDone={onDone}
      />
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(mode, form, codeSentTo, testMode)
    setErrors(found)
    if (Object.values(found).some(Boolean)) return

    setBusy(true)
    setServerError('')
    try {
      if (isLogin) {
        await login(form.login.trim(), form.password)
        showToast('Welcome back!', 'success')
      } else {
        await register({
          name: form.name.trim(),
          username: form.username.replace(/^@/, '').trim().toLowerCase(),
          phone: `+91${form.phone}`,
          email: form.email.trim(),
          emailCode: testMode ? undefined : form.emailCode,
          ref: form.ref.trim().toUpperCase(),
          password: form.password,
        })
        showToast('Account created! Welcome to Seva Mein.', 'success')
      }
      setForm(EMPTY)
      onDone?.()
    } catch (err) {
      if (!isLogin && /referral/i.test(err.message) && err.status === 400) setErrors((errs) => ({ ...errs, ref: err.message }))
      else if (!isLogin && /code/i.test(err.message) && err.status === 400) setErrors((errs) => ({ ...errs, emailCode: err.message }))
      else setServerError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const passwordInput = (id, key, autoComplete, label) => (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <input
        id={id}
        type={showPassword ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={form[key]}
        onChange={set(key)}
        aria-invalid={!!errors[key]}
        className={fieldCls}
      />
      {errors[key] && <p className={errorCls}>{errors[key]}</p>}
    </div>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-3.5 text-sm">
      {isLogin ? (
        <div>
          <label htmlFor={`${mode}-login`} className={labelCls}>
            Email or username
          </label>
          <input
            id={`${mode}-login`}
            autoComplete="username"
            value={form.login}
            onChange={set('login')}
            aria-invalid={!!errors.login}
            placeholder="Email or @username"
            className={fieldCls}
          />
          {errors.login && <p className={errorCls}>{errors.login}</p>}
        </div>
      ) : (
        <>
          <div>
            <label htmlFor="register-name" className={labelCls}>
              Full name
            </label>
            <input id="register-name" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} className={fieldCls} />
            {errors.name && <p className={errorCls}>{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="register-username" className={labelCls}>
              Username
            </label>
            <input
              id="register-username"
              autoComplete="username"
              value={form.username}
              onChange={set('username')}
              aria-invalid={!!errors.username}
              placeholder="rohan_mangalore"
              className={fieldCls}
            />
            {errors.username && <p className={errorCls}>{errors.username}</p>}
          </div>
          <div>
            <label htmlFor="register-phone" className={labelCls}>
              Phone number
            </label>
            <div className="flex gap-2">
              <span className="shrink-0 flex items-center px-3.5 rounded-xl border border-slate-200 bg-slate-100 font-bold text-slate-600 select-none">+91</span>
              {/* No maxLength: it would cut a pasted "+91 98765 43210" before phoneDigits can clean it */}
              <input
                id="register-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => {
                  setForm((f) => ({ ...f, phone: phoneDigits(e.target.value) }))
                  setErrors((errs) => ({ ...errs, phone: undefined }))
                  setServerError('')
                }}
                aria-invalid={!!errors.phone}
                placeholder="9876543210"
                className={fieldCls}
              />
            </div>
            {errors.phone && <p className={errorCls}>{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="register-email" className={labelCls}>
              Email
            </label>
            <div className="flex gap-2">
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set('email')}
                aria-invalid={!!errors.email}
                placeholder="Email"
                className={fieldCls}
              />
              {!testMode && (
              <button
                type="button"
                onClick={sendCode}
                disabled={sendingCode || (emailVerifiedStep && resendLeft > 0)}
                className="shrink-0 px-3.5 rounded-xl text-xs font-bold bg-[#0F5257] text-white hover:bg-teal-900 transition-colors disabled:opacity-60"
              >
                {sendingCode ? 'Sending…' : emailVerifiedStep ? (resendLeft > 0 ? `Resend ${resendLeft}s` : 'Resend code') : 'Send code'}
              </button>
              )}
            </div>
            {errors.email ? (
              <p className={errorCls}>{errors.email}</p>
            ) : testMode ? (
              <p className="text-[11px] font-semibold text-amber-700 mt-1">Test mode is on — no verification code needed.</p>
            ) : (
              !emailVerifiedStep && <p className="text-[11px] text-slate-500 mt-1">We&apos;ll email you a 6-digit code to verify it.</p>
            )}
          </div>
          {emailVerifiedStep && (
            <div>
              {codeInfo && <p className="mb-2 p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-900">{codeInfo}</p>}
              <label htmlFor="register-code" className={labelCls}>
                Email verification code
              </label>
              <CodeInput
                id="register-code"
                value={form.emailCode}
                onChange={(v) => {
                  setForm((f) => ({ ...f, emailCode: v }))
                  setErrors((errs) => ({ ...errs, emailCode: undefined }))
                  setServerError('')
                }}
                invalid={!!errors.emailCode}
              />
              {errors.emailCode && <p className={errorCls}>{errors.emailCode}</p>}
            </div>
          )}
          <div>
            <label htmlFor="register-ref" className={labelCls}>
              Referral code <span className="font-medium text-slate-400">(optional)</span>
            </label>
            <input
              id="register-ref"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={16}
              value={form.ref}
              onChange={(e) => {
                setForm((f) => ({ ...f, ref: e.target.value.replace(/\s+/g, '').toUpperCase() }))
                setErrors((errs) => ({ ...errs, ref: undefined }))
                setServerError('')
              }}
              aria-invalid={!!errors.ref}
              placeholder="e.g. 3FA9C21B"
              className={`${fieldCls} uppercase tracking-wider`}
            />
            {errors.ref ? (
              <p className={errorCls}>{errors.ref}</p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1">
                {form.ref ? '🎁 Your friend who invited you will be credited.' : 'Got a code from a friend? Enter it here.'}
              </p>
            )}
          </div>
        </>
      )}

      {isLogin ? (
        <div>
          {passwordInput('login-password', 'password', 'current-password', 'Password')}
          <div className="text-right mt-1">
            <button type="button" onClick={() => setForgot(true)} className="text-xs font-bold text-[#0F5257] hover:underline">
              Forgot password?
            </button>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3.5">
          {passwordInput('register-password', 'password', 'new-password', 'Password')}
          {passwordInput('register-confirm', 'confirm', 'new-password', 'Confirm password')}
        </div>
      )}

      <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
        <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} className="accent-[#0F5257]" />
        Show password
      </label>

      {!isLogin && (
        <div>
          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.agree} onChange={set('agree')} className="mt-0.5 accent-[#0F5257]" />
            <span>
              I agree to Seva Mein&apos;s{' '}
              <a href="/terms-and-conditions" target="_blank" rel="noreferrer" className="font-bold text-[#0F5257] hover:underline">
                Terms &amp; Conditions
              </a>{' '}
              and{' '}
              <a href="/privacy-policy" target="_blank" rel="noreferrer" className="font-bold text-[#0F5257] hover:underline">
                Privacy Policy
              </a>
              .
            </span>
          </label>
          {errors.agree && <p className={errorCls}>{errors.agree}</p>}
        </div>
      )}

      {serverError && (
        <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full py-3 rounded-xl text-sm font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-lg shadow-teal-900/20 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 disabled:hover:scale-100"
      >
        {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
      </button>

      {onSwitch && (
        <p className="text-center text-xs text-slate-600">
          {isLogin ? "Don't have an account? " : 'Already have an account? '}
          <button type="button" onClick={() => onSwitch(isLogin ? 'register' : 'login')} className="font-bold text-[#0F5257] hover:underline">
            {isLogin ? 'Create one' : 'Sign in'}
          </button>
        </p>
      )}
    </form>
  )
}

export default AuthForm
