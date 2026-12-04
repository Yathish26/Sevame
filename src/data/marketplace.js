// Marketplace lists. Keep in sync with LISTING_* in habackend/sevamein/data/constants.js.

export const LISTING_CATEGORIES = [
  { name: 'Land & Property', emoji: '🏡', hint: 'Plots, houses, flats, shops' },
  { name: 'Vehicles', emoji: '🚗', hint: 'Cars, bikes, scooters, cycles' },
  { name: 'Electronics', emoji: '📱', hint: 'Phones, laptops, appliances' },
  { name: 'Furniture & Home', emoji: '🛋️', hint: 'Furniture, kitchen, decor' },
  { name: 'Books & Study', emoji: '📚', hint: 'Textbooks, lab kits, instruments' },
  { name: 'Other second-hand', emoji: '♻️', hint: 'Anything else pre-owned' },
]

export const LISTING_CONDITIONS = ['New', 'Like new', 'Good', 'Fair']

export const LISTING_MAX_PHOTOS = 5

// Land & property has no "condition".
export const hasCondition = (category) => category !== 'Land & Property'

export const emojiFor = (category) => LISTING_CATEGORIES.find((c) => c.name === category)?.emoji || '🛍️'

export const formatPrice = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

export const LISTING_STATUS_LABEL = {
  pending: 'Awaiting approval',
  active: 'Live',
  sold: 'Sold',
  removed: 'Removed',
  rejected: 'Not approved',
}
