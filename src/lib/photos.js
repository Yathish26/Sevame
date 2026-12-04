// Client-side photo prep for uploads (task reference photos, marketplace listings).

export const PHOTO_MAX_INPUT_BYTES = 15 * 1024 * 1024

// Shrinks a picked photo to at most `maxSide` px on its longest side as a JPEG data URL,
// so phone photos (often 5–10 MB) upload fast and stay under the server's 3 MB limit.
export function compressPhoto(file, maxSide = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff' // transparent PNGs get a white background instead of black
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('That file could not be read as an image. Try a JPG or PNG.'))
    }
    img.src = objectUrl
  })
}
