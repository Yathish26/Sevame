// Loads Razorpay Checkout (https://checkout.razorpay.com/v1/checkout.js) once, on first use.
const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'
let loading = null

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = CHECKOUT_SRC
      script.async = true
      script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Payment window failed to load.')))
      script.onerror = () => {
        loading = null // let the next tap try again
        script.remove()
        reject(new Error('Could not load the payment window. Check your connection and try again.'))
      }
      document.body.appendChild(script)
    })
  }
  return loading
}
