// Gig contact-unlock rules (Sevame SOP v2). Keep in sync with habackend/sevamein/data/constants.js.
// The server decides the real fee and limits; these are for showing them before posting.

// Fee by the task's published budget (starting reward). Upper bounds are exclusive:
// exactly ₹100 costs ₹50, exactly ₹250 costs ₹75. ₹2,000 and above (including over ₹5,000) costs ₹250.
export const UNLOCK_FEE_SLABS = [
  { below: 100, fee: 25, label: 'Below ₹100' },
  { below: 250, fee: 50, label: '₹100 – ₹249' },
  { below: 500, fee: 75, label: '₹250 – ₹499' },
  { below: 1000, fee: 100, label: '₹500 – ₹999' },
  { below: 2000, fee: 150, label: '₹1,000 – ₹1,999' },
  { below: Infinity, fee: 250, label: '₹2,000 and above' },
]

export const unlockFeeFor = (budget) => UNLOCK_FEE_SLABS.find((s) => (Number(budget) || 0) < s.below).fee

// 2 + 2 + 1 unlocks: the task hides after each batch; the poster reactivates it for the next.
export const UNLOCK_BATCHES = [2, 2, 1]
export const UNLOCK_LIFETIME_MAX = UNLOCK_BATCHES.reduce((a, b) => a + b, 0)

export const NON_RESPONSE_HOST_HOURS = 12
export const NON_RESPONSE_CLAIM_DAYS = 7
export const NON_RESPONSE_CREDIT_PERCENT = 70

// ₹ with paise only when needed: 17.5 -> ₹17.50, 25 -> ₹25.
export const rupees = (n) => (Number.isInteger(Number(n)) ? `₹${n}` : `₹${Number(n).toFixed(2)}`)

// Trust Score deductions an admin can apply after review (one reason per interaction).
export const TRUST_PENALTIES = [
  { key: 'workerCancellation', side: 'Worker', label: 'Cancellation without update', points: 10 },
  { key: 'workerDamage', side: 'Worker', label: 'Property damage', points: 5 },
  { key: 'workerLate', side: 'Worker', label: 'Late arrival', points: 4 },
  { key: 'workerBehaviour', side: 'Worker', label: 'Bad behaviour', points: 5 },
  { key: 'hostCancellation', side: 'Host', label: 'Cancellation without update', points: 10 },
  { key: 'hostUnreachable', side: 'Host', label: 'Call ignoring / unreachable', points: 5 },
  { key: 'hostExtraWork', side: 'Host', label: 'Extra work given', points: 5 },
  { key: 'hostBehaviour', side: 'Host', label: 'Bad behaviour', points: 5 },
  { key: 'hostTimepass', side: 'Host', label: 'Timepass (collecting contacts without hiring)', points: 5 },
]
