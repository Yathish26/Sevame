import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

const ctrlBtn = 'px-3 py-2 rounded-xl text-xs font-bold bg-white/15 text-white hover:bg-white/25 backdrop-blur-sm transition-colors'

// Full-screen photo viewer, on the same page (no new tab).
// Tap the photo to switch between fit-to-screen and full size (scroll/drag to pan);
// tap the dark area, ✕ or Esc to close. With several photos: ‹ › buttons or arrow keys.
function PhotoViewer({ photos, startIndex = 0, alt = '', onClose }) {
  const [index, setIndex] = useState(startIndex)
  const [zoomed, setZoomed] = useState(false)
  const count = photos.length
  const many = count > 1

  const go = (step) => {
    setZoomed(false)
    setIndex((i) => (i + step + count) % count)
  }

  useEffect(() => {
    // Capture phase + stop, so Esc closes only the viewer, not a details modal under it.
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (many && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.stopPropagation()
        setZoomed(false)
        setIndex((i) => (i + (e.key === 'ArrowRight' ? 1 : -1) + count) % count)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose, many, count])

  const closeOnBackdrop = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] bg-slate-950/95 overflow-auto" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={closeOnBackdrop}>
      <div
        className={zoomed ? 'min-w-full min-h-full w-max h-max flex items-center justify-center' : 'w-full h-full flex items-center justify-center p-4 sm:px-16'}
        onClick={closeOnBackdrop}
      >
        <img
          key={photos[index]}
          src={photos[index]}
          alt={alt}
          onClick={() => setZoomed((z) => !z)}
          className={zoomed ? 'max-w-none cursor-zoom-out' : 'max-w-full max-h-full object-contain rounded-xl cursor-zoom-in'}
        />
      </div>

      <div className="fixed top-3 right-3 flex gap-2">
        <button type="button" onClick={() => setZoomed((z) => !z)} className={ctrlBtn}>
          {zoomed ? 'Fit to screen' : '🔍 Zoom'}
        </button>
        <button type="button" onClick={onClose} aria-label="Close photo" className={ctrlBtn}>
          ✕
        </button>
      </div>

      {many && (
        <>
          <span className="fixed top-3 left-3 px-3 py-2 rounded-xl text-xs font-bold bg-white/15 text-white">
            {index + 1} / {count}
          </span>
          <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`fixed left-2 top-1/2 -translate-y-1/2 text-lg ${ctrlBtn}`}>
            ‹
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`fixed right-2 top-1/2 -translate-y-1/2 text-lg ${ctrlBtn}`}>
            ›
          </button>
        </>
      )}
    </div>,
    document.body,
  )
}

export default PhotoViewer
