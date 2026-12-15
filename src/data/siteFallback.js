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
  signupTestMode: false, // Admin → Panel test mode (signup without email code)
}
