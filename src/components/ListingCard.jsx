import { useCallback, useState } from 'react'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import { loadRazorpay } from '../lib/razorpay.js'
import { ModalShell } from './Modals.jsx'
import PhotoViewer from './PhotoViewer.jsx'
import ShareButton from './ShareButton.jsx'
import { emojiFor, formatPrice, hasCondition, LISTING_STATUS_LABEL } from '../data/marketplace.js'

const primaryBtn =
  'px-4 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[#0F5257] to-teal-800 hover:from-teal-900 hover:to-teal-700 text-white shadow-md shadow-teal-900/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-60 disabled:hover:scale-100'
const viewBtn = 'px-4 py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors'

const STATUS_TONE = {
  pending: 'bg-violet-50 text-violet-800 border-violet-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  sold: 'bg-amber-50 text-amber-900 border-amber-200',
  removed: 'bg-slate-100 text-slate-600 border-slate-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
}

export function ListingStatus({ status }) {
  return <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${STATUS_TONE[status] || STATUS_TONE.removed}`}>{LISTING_STATUS_LABEL[status] || status}</span>
}

// Indian numbers without a country code get +91 for WhatsApp links.
const waNumber = (phone) => {
  const digits = String(phone).replace(/\D/g, '')
  return digits.length === 10 ? `91${digits}` : digits
}

// ₹ to see a seller's number, once per listing. Keep in sync with CONTACT_FEE in habackend/sevamein/data/constants.js.
const CONTACT_FEE = 50

// Shows the seller's phone to signed-in users after a one-time ₹50 Razorpay payment for that listing.
function ContactSeller({ listing }) {
  const { user, requireLogin, showToast } = useApp()
  const [phone, setPhone] = useState(listing.contactPhone || '')
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState(false) // payment step open
  const fee = CONTACT_FEE
  const contactPath = `/listings/${encodeURIComponent(listing.id)}/contact`

  // Already paid for this listing? Then the number comes straight back; otherwise open the payment step.
  const reveal = async () => {
    if (!requireLogin('Sign in to see the seller’s contact number.')) return
    setBusy(true)
    try {
      const data = await api(contactPath)
      setPhone(data.phone)
    } catch (err) {
      if (err.status === 402) setPaying(true)
      else showToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const unlocked = (data) => {
    setPhone(data.phone)
    setPaying(false)
    if (data.message) showToast(data.message, 'success')
  }

  // 1. server creates a Razorpay order  2. Razorpay Checkout takes the payment  3. server verifies it and returns the phone.
  const pay = async () => {
    setBusy(true)
    try {
      const [Razorpay, order] = await Promise.all([loadRazorpay(), api(`${contactPath}/order`, { method: 'POST' })])
      if (order.phone) {
        unlocked(order) // already paid (or an earlier payment was found)
        setBusy(false)
        return
      }
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'Seva Mein',
        description: `Seller contact · ${listing.id}`,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        notes: { listing: listing.id },
        theme: { color: '#0F5257' },
        handler: async (response) => {
          try {
            unlocked(await api(`${contactPath}/verify`, { method: 'POST', body: response }))
          } catch (err) {
            showToast(err.message, 'error')
          } finally {
            setBusy(false)
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      })
      checkout.on('payment.failed', (resp) => {
        showToast(resp?.error?.description || 'Payment failed. Please try again.', 'error')
      })
      checkout.open()
    } catch (err) {
      showToast(err.message, 'error')
      setBusy(false)
    }
  }

  if (!phone && paying) {
    return (
      <div className="w-full p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-slate-900">Unlock seller&apos;s contact</p>
            <p className="text-[11px] text-slate-600">One-time fee for this listing. After paying, the number stays visible to you.</p>
          </div>
          <p className="text-xl font-extrabold text-[#0F5257] shrink-0">₹{fee}</p>
        </div>
        <p className="text-[11px] text-slate-500">🔒 Secure payment by Razorpay — UPI, cards, net banking and wallets.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => setPaying(false)} disabled={busy} className={viewBtn}>
            Cancel
          </button>
          <button type="button" onClick={pay} disabled={busy} className={primaryBtn}>
            {busy ? 'Opening payment…' : `Pay ₹${fee}`}
          </button>
        </div>
      </div>
    )
  }

  if (!phone) {
    return (
      <button type="button" onClick={reveal} disabled={busy} className={primaryBtn}>
        {busy ? 'Loading…' : `📞 Show contact · ₹${CONTACT_FEE}`}
      </button>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      <a href={`tel:${phone}`} className={primaryBtn}>
        📞 {phone}
      </a>
      <a
        href={`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(`Hi, I saw your listing "${listing.title}" (${listing.id}) on Seva Mein.`)}`}
        target="_blank"
        rel="noreferrer"
        className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-colors"
      >
        WhatsApp
      </a>
    </div>
  )
}

// Full details of a listing with a photo gallery; tap a photo to enlarge it.
export function ListingDetailModal({ listing, isMine, onClose }) {
  const photos = listing.photos || []
  const [active, setActive] = useState(0)
  const [viewerAt, setViewerAt] = useState(null)
  const closeViewer = useCallback(() => setViewerAt(null), [])
  const current = photos[active]

  return (
    <ModalShell title={listing.title} onClose={onClose} size="max-w-2xl">
      {current ? (
        <div className="space-y-2">
          <button type="button" onClick={() => setViewerAt(active)} className="relative block w-full group" aria-label="Enlarge photo">
            <img src={current.mediumUrl} alt={`${listing.title} photo ${active + 1}`} className="w-full h-64 sm:h-80 object-cover rounded-2xl border border-slate-200/80 bg-slate-100" />
            <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900/70 text-white group-hover:bg-slate-900/85 transition-colors">
              🔍 Tap to enlarge{photos.length > 1 ? ` · ${active + 1}/${photos.length}` : ''}
            </span>
          </button>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {photos.map((p, i) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === active}
                  className={`shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-colors ${i === active ? 'border-[#0F5257]' : 'border-transparent opacity-70 hover:opacity-100'}`}
                >
                  <img src={p.mediumUrl} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="h-40 rounded-2xl bg-gradient-to-br from-[#F6F5F2] to-slate-100 border border-slate-200 flex items-center justify-center text-5xl">{emojiFor(listing.category)}</div>
      )}
      {viewerAt != null && <PhotoViewer photos={photos.map((p) => p.url)} startIndex={viewerAt} alt={listing.title} onClose={closeViewer} />}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-extrabold text-slate-900">{formatPrice(listing.price)}</p>
          {listing.negotiable && <p className="text-[11px] font-bold text-emerald-700">Price negotiable</p>}
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-teal-50 to-emerald-50 text-[#0F5257] border border-teal-200/80">
            {emojiFor(listing.category)} {listing.category}
          </span>
          {hasCondition(listing.category) && listing.condition && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">{listing.condition}</span>
          )}
          {listing.status !== 'active' && <ListingStatus status={listing.status} />}
        </div>
      </div>

      {listing.status === 'rejected' && listing.rejectionReason && (
        <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          <strong>Not approved:</strong> {listing.rejectionReason}
        </p>
      )}

      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">{listing.description}</p>

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F6F5F2] border border-slate-200/80">📍 {listing.area}</span>
        <span className="text-slate-500">
          {listing.id} · Listed {new Date(listing.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      </div>

      <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F6F5F2] to-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-slate-900 truncate">
            {listing.sellerName} <span className="font-semibold text-slate-500">{listing.sellerUsername}</span>
          </p>
          <p className="text-[11px] font-bold text-slate-700">
            Trust: <span className="text-[#0F5257]">{listing.sellerTrust}/30</span>
            {listing.sellerKyc ? ' · ✓ KYC' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {listing.status === 'active' && <ShareButton kind="listing" item={listing} />}
          {isMine ? (
            <span className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">Your listing</span>
          ) : listing.status === 'active' ? (
            <ContactSeller listing={listing} />
          ) : null}
        </div>
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        Seva Mein only connects buyers and sellers. Meet in a public place, check documents (RC, title deed, invoices) in person, and never pay in advance before seeing
        the item or property.
      </p>
    </ModalShell>
  )
}

// Marketplace card. `actions` (optional) replaces the default buttons, e.g. the seller's own controls on Profile.
function ListingCard({ listing, actions, showStatus = false }) {
  const { user } = useApp()
  const [viewing, setViewing] = useState(false)
  const closeView = useCallback(() => setViewing(false), [])
  const isMine = !!user && listing.sellerUsername === user.username
  const cover = listing.photos?.[0]

  return (
    <article className="bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 p-4 shadow-lg shadow-slate-200/40 card-lift flex flex-col gap-3 animate-fade-up">
      <div className="relative">
        {cover ? (
          // Natural height (capped), so tall and wide photos give the Pinterest-style mix of card sizes.
          <img src={cover.mediumUrl} alt={listing.title} loading="lazy" className="w-full h-auto min-h-32 max-h-96 object-cover rounded-2xl border border-slate-200/80 bg-slate-100" />
        ) : (
          <div className="w-full h-44 rounded-2xl bg-gradient-to-br from-[#F6F5F2] to-slate-100 border border-slate-200 flex items-center justify-center text-5xl">{emojiFor(listing.category)}</div>
        )}
        {listing.photos?.length > 1 && (
          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-900/70 text-white">📷 {listing.photos.length}</span>
        )}
        {showStatus && (
          <span className="absolute top-2 left-2">
            <ListingStatus status={listing.status} />
          </span>
        )}
      </div>

      <div className="space-y-1.5 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#0F5257] truncate">
            {emojiFor(listing.category)} {listing.category}
          </span>
          {hasCondition(listing.category) && listing.condition && <span className="text-[11px] font-semibold text-slate-500 shrink-0">{listing.condition}</span>}
        </div>
        <h3 className="text-base font-extrabold text-slate-900 leading-snug font-display line-clamp-2">{listing.title}</h3>
        <p className="text-xs text-slate-600 line-clamp-2">{listing.description}</p>
        <p className="text-xs font-semibold text-slate-600">📍 {listing.area}</p>
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-lg font-extrabold text-slate-900">{formatPrice(listing.price)}</p>
          {listing.negotiable && <p className="text-[10px] font-bold text-emerald-700 -mt-0.5">Negotiable</p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {listing.status === 'active' && <ShareButton kind="listing" item={listing} />}
          <button type="button" onClick={() => setViewing(true)} className={viewBtn}>
            View
          </button>
          {actions}
        </div>
      </div>

      {viewing && <ListingDetailModal listing={listing} isMine={isMine} onClose={closeView} />}
    </article>
  )
}

export default ListingCard
