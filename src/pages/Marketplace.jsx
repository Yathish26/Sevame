import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/app-context.js'
import { api } from '../lib/api.js'
import { AREA_GROUPS } from '../data/demo.js'
import { LISTING_CATEGORIES } from '../data/marketplace.js'
import ListingCard, { ListingDetailModal } from '../components/ListingCard.jsx'
import Masonry from '../components/Masonry.jsx'

const labelCls = 'block text-xs font-bold text-slate-700 mb-1'
const fieldCls = 'field px-3.5 py-2.5 rounded-xl'
const DEFAULTS = { search: '', area: 'All', category: 'All', sort: 'recent' }

// Debounced value, so typing in search doesn't fire a request per key.
function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

// Opens the listing from a shared link (/marketplace?listing=…).
function SharedListing({ code, onClose }) {
  const { user, showToast } = useApp()
  const [listing, setListing] = useState(null)

  useEffect(() => {
    let alive = true
    api(`/listings/${encodeURIComponent(code)}`)
      .then((data) => alive && setListing(data.listing))
      .catch(() => {
        if (!alive) return
        showToast('This listing is no longer available.', 'warn')
        onClose()
      })
    return () => {
      alive = false
    }
  }, [code, showToast, onClose])

  if (!listing) return null
  return <ListingDetailModal listing={listing} isMine={!!user && listing.sellerUsername === user.username} onClose={onClose} />
}

function Marketplace() {
  const [params, setParams] = useSearchParams()
  const sharedCode = params.get('listing')
  const closeShared = useCallback(() => {
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.delete('listing')
        return next
      },
      { replace: true },
    )
  }, [setParams])
  const [filters, setFilters] = useState(DEFAULTS)
  const search = useDebounced(filters.search)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const latest = useRef(0)

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))
  const clear = () => setFilters(DEFAULTS)

  const load = useCallback(
    async (nextPage) => {
      const requestId = ++latest.current
      setStatus('loading')
      const q = new URLSearchParams({ category: filters.category, area: filters.area, search, sort: filters.sort, page: String(nextPage) })
      try {
        const data = await api(`/listings?${q}`)
        if (requestId !== latest.current) return // a newer filter superseded this one
        setItems((list) => (nextPage === 1 ? data.listings : [...list, ...data.listings]))
        setTotal(data.total)
        setHasMore(data.hasMore)
        setPage(nextPage)
        setStatus('ready')
      } catch {
        if (requestId === latest.current) setStatus('error')
      }
    },
    [filters.category, filters.area, filters.sort, search],
  )

  useEffect(() => {
    load(1)
  }, [load])

  return (
    <section className="app-view space-y-6">
      {sharedCode && <SharedListing key={sharedCode} code={sharedCode} onClose={closeShared} />}
      <div className="bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 p-5 sm:p-7 shadow-lg shadow-slate-200/40 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F5257]">Buy &amp; sell locally</span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">Marketplace</h1>
            <p className="text-xs sm:text-sm text-slate-600">Land &amp; property, vehicles and second-hand goods from people across Mangaluru &amp; nearby.</p>
          </div>
          <Link
            to="/post?type=sell"
            className="self-start sm:self-center px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-lg shadow-amber-500/25 transition-all hover:scale-105 active:scale-95 whitespace-nowrap"
          >
            + Sell something
          </Link>
        </div>

        {/* Category chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {[{ name: 'All', emoji: '🛍️' }, ...LISTING_CATEGORIES].map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, category: c.name }))}
              aria-pressed={filters.category === c.name}
              className={
                filters.category === c.name
                  ? 'px-3.5 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-[#0F5257] to-teal-800 text-white shrink-0 shadow-md shadow-teal-900/20'
                  : 'px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/90 text-slate-700 border border-slate-200 hover:bg-slate-100 hover:border-slate-300 shrink-0 transition-all'
              }
            >
              {c.emoji} {c.name === 'All' ? 'All' : c.name}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2">
            <label htmlFor="mpSearch" className={labelCls}>
              Search
            </label>
            <input id="mpSearch" type="text" value={filters.search} onChange={set('search')} placeholder="Plot, Activa, laptop, sofa…" className={fieldCls} />
          </div>
          <div>
            <label htmlFor="mpArea" className={labelCls}>
              Location / Area
            </label>
            <select id="mpArea" value={filters.area} onChange={set('area')} className={fieldCls}>
              <option value="All">All areas</option>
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
            <label htmlFor="mpSort" className={labelCls}>
              Sort by
            </label>
            <select id="mpSort" value={filters.sort} onChange={set('sort')} className={fieldCls}>
              <option value="recent">Newest first</option>
              <option value="priceLow">Price: low to high</option>
              <option value="priceHigh">Price: high to low</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <button type="button" onClick={clear} className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline transition-colors">
            Clear all filters
          </button>
          <p className="text-xs sm:text-sm font-bold text-slate-600 bg-slate-100/80 px-3 py-1 rounded-full">
            {total} listing{total === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {status === 'error' && items.length === 0 ? (
        <div className="bg-white/90 rounded-[1.75rem] border border-slate-200/80 p-8 text-center text-sm text-rose-700 shadow-lg">
          Couldn&apos;t load the marketplace.{' '}
          <button type="button" onClick={() => load(1)} className="font-bold underline">
            Try again
          </button>
        </div>
      ) : status === 'loading' && items.length === 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-[1.75rem] bg-white/70 border border-slate-200/80 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white/90 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/80 p-10 text-center space-y-3 shadow-lg">
          <p className="text-lg font-extrabold text-slate-900">Nothing listed here yet</p>
          <p className="text-sm text-slate-600">Try another category or area — or be the first to list something.</p>
          <Link to="/post?type=sell" className="inline-block font-bold text-sm text-[#0F5257] hover:underline">
            Sell something →
          </Link>
        </div>
      ) : (
        <>
          <Masonry items={items} getKey={(l) => l.id} renderItem={(l) => <ListingCard listing={l} />} />
          {hasMore && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => load(page + 1)}
                disabled={status === 'loading'}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-60"
              >
                {status === 'loading' ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default Marketplace
