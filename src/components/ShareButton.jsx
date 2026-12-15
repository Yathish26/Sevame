import { useCallback, useState } from 'react'
import { useApp } from '../context/app-context.js'
import { ModalShell } from './Modals.jsx'
import { formatPrice } from '../data/marketplace.js'

// Link that opens this exact post: Browse / Marketplace read the query param and open its details.
export function shareUrl(kind, id) {
  const path = kind === 'listing' ? '/marketplace?listing=' : '/browse?task='
  return `${window.location.origin}${path}${encodeURIComponent(id)}`
}

function shareText(kind, item) {
  return kind === 'listing'
    ? `${item.title} – ${formatPrice(item.price)} in ${item.area}. See it on Seva Mein:`
    : `Help needed: ${item.title} in ${item.area} – reward ₹${item.reward}. See it on Seva Mein:`
}

const btnCls = 'px-4 py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors'
const optionCls = 'flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold border transition-colors'

// "Share" button for a task or listing: WhatsApp, Facebook, Telegram, X, copy link, or the phone's own share sheet.
function ShareButton({ kind, item, className = btnCls }) {
  const { showToast } = useApp()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  const url = shareUrl(kind, item.id)
  const text = shareText(kind, item)
  const enc = encodeURIComponent

  const targets = [
    { label: 'WhatsApp', icon: '💬', href: `https://wa.me/?text=${enc(`${text} ${url}`)}`, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100' },
    { label: 'Facebook', icon: '📘', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, cls: 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100' },
    { label: 'Telegram', icon: '✈️', href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`, cls: 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100' },
    { label: 'X (Twitter)', icon: '𝕏', href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`, cls: 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100' },
  ]

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      showToast('Link copied.', 'success')
    } catch {
      window.prompt('Copy this link:', url)
    }
  }

  const nativeShare = async () => {
    try {
      await navigator.share({ title: item.title, text, url })
      close()
    } catch {
      /* user dismissed the share sheet */
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
        className={className}
        aria-label={`Share ${item.title}`}
      >
        🔗 Share
      </button>

      {open && (
        <ModalShell title="Share" onClose={close} size="max-w-sm">
          <p className="text-sm font-bold text-slate-900 line-clamp-2">{item.title}</p>
          <div className="grid grid-cols-2 gap-2">
            {targets.map((t) => (
              <a key={t.label} href={t.href} target="_blank" rel="noreferrer" onClick={close} className={`${optionCls} ${t.cls}`}>
                <span aria-hidden="true">{t.icon}</span> {t.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} className="field flex-1 min-w-0 px-3 py-2 rounded-xl text-xs" aria-label="Post link" />
            <button type="button" onClick={copy} className="px-3 py-2 rounded-xl text-xs font-extrabold bg-[#0F5257] hover:bg-teal-900 text-white transition-colors shrink-0">
              Copy link
            </button>
          </div>

          {typeof navigator !== 'undefined' && navigator.share && (
            <button type="button" onClick={nativeShare} className={`${btnCls} w-full`}>
              More apps…
            </button>
          )}
        </ModalShell>
      )}
    </>
  )
}

export default ShareButton
