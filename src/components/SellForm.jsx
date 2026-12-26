import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import { AREA_GROUPS } from '../data/demo.js'
import { hasCondition, LISTING_CATEGORIES, LISTING_CONDITIONS, LISTING_MAX_PHOTOS } from '../data/marketplace.js'
import { compressPhoto, PHOTO_MAX_INPUT_BYTES } from '../lib/photos.js'

const labelCls = 'block text-xs font-bold text-slate-700 mb-1'
const fieldCls = 'field px-4 py-3 rounded-2xl'

const makeInitial = (phone = '') => ({
  category: 'Vehicles',
  title: '',
  description: '',
  condition: 'Good',
  price: '',
  negotiable: true,
  area: 'Bejai',
  contactPhone: phone,
  photos: [], // [{ data: JPEG data URL, name }]
  consent: false,
})

// "Sell an item" on the Post page: a Marketplace listing (land, vehicles, second-hand goods).
// Shows on /marketplace straight away.
function SellForm() {
  const { user, showToast, requireLogin } = useApp()
  const navigate = useNavigate()
  const [form, setForm] = useState(() => makeInitial(user?.phone))
  const [photoBusy, setPhotoBusy] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  // Fill the phone from the profile once the user is known (e.g. after signing in mid-form).
  const userPhone = user?.phone
  useEffect(() => {
    if (userPhone) setForm((f) => (f.contactPhone ? f : { ...f, contactPhone: userPhone }))
  }, [userPhone])

  const pickPhotos = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) return

    const room = LISTING_MAX_PHOTOS - form.photos.length
    if (files.length > room) showToast(`Only ${LISTING_MAX_PHOTOS} photos allowed — added the first ${room}.`, 'warn')

    setPhotoBusy(true)
    try {
      const added = []
      for (const file of files.slice(0, room)) {
        if (!file.type.startsWith('image/')) {
          showToast(`${file.name} isn't an image — skipped.`, 'warn')
          continue
        }
        if (file.size > PHOTO_MAX_INPUT_BYTES) {
          showToast(`${file.name} is too large (max 15 MB) — skipped.`, 'warn')
          continue
        }
        // Smaller than task photos so 5 of them fit comfortably in one request.
        added.push({ data: await compressPhoto(file, 1280, 0.8), name: file.name })
      }
      setForm((f) => ({ ...f, photos: [...f.photos, ...added].slice(0, LISTING_MAX_PHOTOS) }))
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setPhotoBusy(false)
    }
  }

  const removePhoto = (index) => setForm((f) => ({ ...f, photos: f.photos.filter((_, i) => i !== index) }))
  const makeCover = (index) =>
    setForm((f) => ({ ...f, photos: [f.photos[index], ...f.photos.filter((_, i) => i !== index)] }))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.description.trim()) {
      showToast('Please enter a title and description.', 'warn')
      return
    }
    if (!(Number(form.price) >= 1)) {
      showToast('Please enter a price in ₹.', 'warn')
      return
    }
    if (!/^\+?\d{10,13}$/.test(form.contactPhone.replace(/[\s-]/g, ''))) {
      showToast('Please enter a valid contact phone number.', 'warn')
      return
    }
    if (!form.consent) {
      showToast('Please check "I Accept & Proceed" to confirm the seller terms.', 'error')
      return
    }
    if (!requireLogin('Sign in to list your item — your draft is kept.')) return

    setPublishing(true)
    try {
      const data = await api('/listings', {
        method: 'POST',
        body: {
          category: form.category,
          title: form.title.trim(),
          description: form.description.trim(),
          condition: hasCondition(form.category) ? form.condition : undefined,
          price: Math.round(Number(form.price)),
          negotiable: form.negotiable,
          area: form.area,
          contactPhone: form.contactPhone.trim(),
          photos: form.photos.map((p) => p.data),
          consent: true,
        },
      })
      setForm(makeInitial(userPhone))
      showToast(
        data.listing.status === 'pending'
          ? `"${data.listing.title}" submitted! It goes live on the Marketplace once our team approves it.`
          : `"${data.listing.title}" is now live on the Marketplace!`,
        'success',
      )
      navigate('/profile#my-listings')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 animate-fade-up">
      <div>
        <p className="text-sm text-slate-600 mb-3">What are you selling?</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {LISTING_CATEGORIES.map((c) => {
            const selected = form.category === c.name
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => update('category', c.name)}
                aria-pressed={selected}
                className={`p-3.5 rounded-2xl text-left space-y-1 transition-all ${
                  selected ? 'border-2 border-[#0F5257] bg-gradient-to-br from-teal-50 to-emerald-50/50 shadow-md' : 'border border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <span className="text-2xl">{c.emoji}</span>
                <p className="text-sm font-extrabold text-slate-900">{c.name}</p>
                <p className="text-[11px] text-slate-600">{c.hint}</p>
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label htmlFor="sellTitle" className={labelCls}>
          Title *
        </label>
        <input
          id="sellTitle"
          type="text"
          maxLength={120}
          value={form.title}
          onChange={(e) => update('title', e.target.value)}
          placeholder={form.category === 'Land & Property' ? 'e.g., 10 cents residential plot near Kottara Chowki' : 'e.g., Honda Activa 6G, 2022, 12,000 km'}
          className={fieldCls}
        />
      </div>

      <div>
        <label htmlFor="sellDesc" className={labelCls}>
          Description *
        </label>
        <textarea
          id="sellDesc"
          rows={5}
          maxLength={3000}
          value={form.description}
          onChange={(e) => update('description', e.target.value)}
          placeholder={
            form.category === 'Land & Property'
              ? 'Size, road access, documents (RTC / title deed), water & power, nearby landmarks…'
              : form.category === 'Vehicles'
                ? 'Year, km driven, owners, insurance, service history, any repairs…'
                : 'Age, brand / model, what’s included, any defects, reason for selling…'
          }
          className={fieldCls}
        />
      </div>

      {/* Photos */}
      <div className="p-4 rounded-2xl bg-[#F6F5F2]/80 border border-dashed border-slate-300 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sellPhotos" className="block text-xs font-bold text-slate-800">
            Photos ({form.photos.length}/{LISTING_MAX_PHOTOS})
          </label>
          {form.photos.length > 1 && <span className="text-[11px] text-slate-500">The first photo is the cover.</span>}
        </div>

        {form.photos.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {form.photos.map((p, i) => (
              <div key={`${p.name}-${i}`} className="relative">
                <img src={p.data} alt={`Photo ${i + 1}`} className={`w-full aspect-square object-cover rounded-xl border-2 ${i === 0 ? 'border-[#0F5257]' : 'border-slate-200'}`} />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-900/75 text-white text-xs font-bold hover:bg-rose-600 transition-colors"
                >
                  ✕
                </button>
                {i === 0 ? (
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#0F5257] text-white text-[10px] font-bold">Cover</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeCover(i)}
                    className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-white/90 text-slate-800 text-[10px] font-bold hover:bg-white transition-colors"
                  >
                    Make cover
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {form.photos.length < LISTING_MAX_PHOTOS && (
          <>
            <input
              id="sellPhotos"
              type="file"
              accept="image/*"
              multiple
              disabled={photoBusy}
              onChange={pickPhotos}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0F5257] file:text-white hover:file:bg-teal-900 file:transition-colors file:cursor-pointer cursor-pointer disabled:opacity-60"
            />
            <p className="text-[11px] text-slate-500">
              {photoBusy ? 'Preparing photos…' : 'Add up to 5 clear photos. Don’t include ID cards or documents with personal details.'}
            </p>
          </>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="sellPrice" className={labelCls}>
            Price (₹) *
          </label>
          <input
            id="sellPrice"
            type="number"
            min="1"
            inputMode="numeric"
            value={form.price}
            onChange={(e) => update('price', e.target.value)}
            placeholder="e.g., 55000"
            className={`${fieldCls} font-bold`}
          />
          <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.negotiable} onChange={(e) => update('negotiable', e.target.checked)} className="accent-[#0F5257] cursor-pointer" />
            Price is negotiable
          </label>
        </div>

        {hasCondition(form.category) && (
          <div>
            <label htmlFor="sellCondition" className={labelCls}>
              Condition
            </label>
            <select id="sellCondition" value={form.condition} onChange={(e) => update('condition', e.target.value)} className={fieldCls}>
              {LISTING_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="sellArea" className={labelCls}>
            Area / Locality *
          </label>
          <select id="sellArea" value={form.area} onChange={(e) => update('area', e.target.value)} className={fieldCls}>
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

        <div>
          <label htmlFor="sellPhone" className={labelCls}>
            Contact phone *
          </label>
          <input
            id="sellPhone"
            type="tel"
            inputMode="tel"
            value={form.contactPhone}
            onChange={(e) => update('contactPhone', e.target.value)}
            placeholder="10-digit mobile number"
            className={fieldCls}
          />
          <p className="text-[11px] text-slate-500 mt-1">Shown only to signed-in buyers who tap “Show contact”.</p>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200/80 space-y-2.5 shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-950">Seller Terms</p>
        <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer group">
          <input type="checkbox" checked={form.consent} onChange={(e) => update('consent', e.target.checked)} className="mt-0.5 accent-[#0F5257] cursor-pointer" />
          <span className="group-hover:text-slate-900 transition-colors">
            <strong>I Accept &amp; Proceed:</strong> I own this item / property or am authorised to sell it, the details and photos are genuine, and it is not a
            prohibited or stolen item. Seva Mein only connects buyers and sellers (Section 79 intermediary) and is not a party to the sale.
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={publishing || photoBusy}
        className="w-full py-3 rounded-full text-sm font-extrabold bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
      >
        {publishing ? (form.photos.length ? 'Uploading photos…' : 'Publishing…') : 'Publish Listing'}
      </button>
    </form>
  )
}

export default SellForm
