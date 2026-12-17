// FALLBACK ONLY — do not edit to change the site details.
// The real values live in the database and are edited in Admin → Panel.
// These are used only until the server answers (first paint) or if the server is unreachable.
// Keep in sync with SITE_DEFAULTS in habackend/sevamein/data/constants.js.

export const SITE_FALLBACK = {
  siteDomain: 'sevamein.com',
  siteUrl: 'https://sevamein.com',
  grievanceOfficerName: 'Justin',
  grievanceEmail: 'grievance@sevamein.com',
  jurisdiction: 'Mangaluru, Dakshina Kannada, Karnataka',
  emergencyNumber: '112',
  referralPercent: 10, // REFERRAL_PERCENT in constants.js
  urgencyPercent: { High: 0, Normal: 0, Low: 0 }, // URGENCY_PERCENT in constants.js
  urgencySplit: {
    High: { client: 0, candidate: 0 },
    Normal: { client: 0, candidate: 0 },
    Low: { client: 0, candidate: 0 },
  }, // URGENCY_SPLIT in constants.js
  nightMode: { enabled: false, startTime: '22:00', percent: 0, client: 0, candidate: 0 }, // NIGHT_MODE in constants.js
  affiliateSlabs: [
    { from: 1, to: 15, percent: 0 },
    { from: 16, to: 30, percent: 0 },
    { from: 31, to: 50, percent: 0 },
  ], // AFFILIATE_SLABS in constants.js
  loyalty: { milestoneOrders: 25, minPoints: 25, maxPoints: 50, validityDays: 7 }, // LOYALTY in constants.js
  // SERVICE_TYPES in constants.js. "Other" is added by the page, not listed here.
  serviceTypes: [
    { name: 'Construction & Manual Labor', icon: '🔨', hint: 'Repairs, Painting, Carpentry, Masonry', taxPercent: 0, priceLimit: 0 },
    { name: 'Home Services & Care', icon: '🏠', hint: 'Cleaning, Maid Service, Elderly Care, Cooking', taxPercent: 0, priceLimit: 0 },
    { name: 'Logistics & Errands', icon: '🚚', hint: 'Delivery, Courier, Driving, Moving', taxPercent: 0, priceLimit: 0 },
    { name: 'Technical & IT Tasks', icon: '🛠️', hint: 'Plumbing, Electrical, AC Tech, Appliance Repair', taxPercent: 0, priceLimit: 0 },
    { name: 'Professional & Specialized', icon: '💼', hint: 'Consulting, Photography, Legal, Architecture', taxPercent: 0, priceLimit: 0 },
    { name: 'E-Commerce Marketplace Deliveries & Sales', icon: '🛒', hint: '', taxPercent: 0, priceLimit: 0 },
  ],
  signupTestMode: false, // Admin → Panel test mode (signup without email code)
}
