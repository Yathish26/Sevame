// Built-in Privacy Policy / Terms text, shown until an admin saves their own in Admin → Policies
// (or if the server can't be reached). Same lightweight Markdown the editor uses:
//   ## Heading      -> a new section card
//   ### Sub-heading
//   - item / 1. item -> lists
//   **bold**, *italic*, [link text](https://…)
//   {{grievanceEmail}} etc. -> values from Admin → Panel

export const POLICY_DEFAULTS = {
  terms: `## Terms & Conditions (Section 79 Intermediary)

**Platform Role:** Seva Mein operates strictly as an online digital intermediary under Section 79 of the Information Technology Act, 2000. We provide discovery, KYC onboarding, and accountability tools connecting independent Task Posters and Service Providers.

**No Employment or Agency:** Users are independent peers—not employees, agents, contractors, or delivery staff of Seva Mein. Each user is solely responsible for lawful conduct, personal safety, and tax compliance.

**Jurisdiction:** All disputes are governed by Indian law with exclusive jurisdiction of competent courts in **{{jurisdiction}}**.

## 30-Point Trust Score & Uncapped Total Points

**Trust Score (0–30 Hard Cap):** Every new user starts at 20/30 and earns +1 for each task completed as a helper, up to 30. Reviewed rule breaches deduct points (see below). Below 10 points, matching priority drops to the lowest tier and recovery points earn at **50% value** until restored to 10+.

**Deductions (one reason per interaction, after review):**
- Worker: cancellation without update −10, property damage −5, late arrival −4, bad behaviour −5.
- Host: cancellation without update −10, call ignoring / unreachable −5, extra work given −5, bad behaviour −5, timepass (reported by 2 workers) −5.

**Escalation:** First drop to 0 triggers a **30-day suspension**. A second drop to 0 (or any severe illegal/harassment violation) triggers an irreversible **permanent ban** tied to KYC identity.

**Total Points (Uncapped):** Earned via completed tasks (+5) and verified peer reviews (+10 for 5★), unlocking badges (New Member, Verified Regular, Trusted Pro, Elite Pillar).

## Consent to Share Your Contact Number

By posting a request or a Marketplace listing on Seva Mein, you agree that:

- The contact number you enter is your own, or you have permission to use it.
- Seva Mein may share this number with users who want to contact you about that post, **only after they have paid the contact-unlock fee** (by online payment or platform credit).
- Your number is **not shown publicly**. Users who have not paid can't see it.
- Users who unlock your number may call or message you, including on WhatsApp, about that post.
- You can stop new unlocks at any time by cancelling the request or removing the listing. Users who have already paid will still have your number.

Users who unlock a number must use it only to contact the person about that post. Sharing it with others, selling it, or using it for spam or harassment is not allowed.

## Contact Unlock Pricing

Posting a request is free. A worker pays a one-time fee to unlock the poster's contact number, based on the request's starting reward:

- Below ₹100: ₹25
- ₹100 to ₹249: ₹50
- ₹250 to ₹499: ₹75
- ₹500 to ₹999: ₹100
- ₹1,000 to ₹1,999: ₹150
- ₹2,000 and above: ₹250

The fee only reveals the contact number. It does not guarantee a reply, interview, selection or job. The work price and payment are agreed directly between the worker and the poster.

## Listing Visibility & Contact Limit

- A request can be unlocked by **at most 5 workers** in its lifetime, in batches: **2, then 2, then 1**.
- When a batch fills, the request is **temporarily hidden** and the poster is notified in their profile activity and by email.
- The poster can **reactivate** it for the next batch. Reactivating never resets the lifetime count; after 5 unlocks, post a new request.
- If **2 separate workers** report a request as **timepass** (collecting contacts without hiring), it is suspended and the poster loses 5 Trust points.

## Host Non-Response & Compensation

- If the poster doesn't respond after a worker unlocks their contact, the worker can tap **"Host not responding"** within 7 days, saying when and how they tried to reach them.
- The poster is notified and has **12 hours** to confirm they're available.
- The complaint is **verified automatically** if the poster doesn't confirm within 12 hours, closes the request without hiring, or is reported by **2 separate workers** on the same request. If the poster confirms, Seva Mein reviews the complaint before deciding.
- For a verified complaint, **70% of the unlock fee** is added to the worker's platform credit (₹25 → ₹17.50, ₹50 → ₹35). The remaining 30% is kept as the platform fee.
- Platform credit is not cash, can't be withdrawn or transferred, and can be used to unlock other requests.

## Platform Responsibilities

Seva Mein is responsible for:
- Processing and verifying contact-unlock payments, and revealing contact details only after a successful payment.
- Managing listing visibility and unlock limits.
- Maintaining payment and unlock records between the platform and its users (not between users).
- Handling verified non-response complaints and platform credits.
- Providing reporting and blocking tools, and preventing duplicate, fake and abusive listings.

Seva Mein is **not** responsible for financial losses or gains from work agreed between users, or for disputes between users.

## Limited-Time 10% One-Time Affiliate Policy

**How It Works:** Registered users receive a unique referral link. When a new user signs up via your link, completes DigiLocker KYC, and finishes their **first paid task**, you earn a **10% affiliate reward once**.

**Transfer Condition:** Affiliate earnings are transferred only after task completion, OTP verification, and dispute clearance. Self-referrals or duplicate accounts void rewards and deduct Trust Points.
`,

  privacy: `## Privacy Policy (DPDP Act 2023 Compliant)

**Consented KYC & Zero Raw Aadhaar Storage:** Identity verification uses authorized DigiLocker / KYC APIs with your explicit consent. Seva Mein stores masked verification status and reference tokens—never raw Aadhaar numbers.

**Location Privacy:** Public listings show only approximate neighborhood areas (e.g., Bejai, Surathkal) and radius. GPS coordinates are logged only during active safety/consent events or SOS triggers.

**Data Rights:** Users may request data correction or account deletion via the Grievance Officer, subject to statutory fraud-prevention retention logs.
`,
}

// Placeholders the admin can use in the text; filled from the site settings (Admin → Panel).
export const POLICY_PLACEHOLDERS = [
  ['{{grievanceOfficerName}}', 'Grievance officer name'],
  ['{{grievanceEmail}}', 'Grievance email'],
  ['{{jurisdiction}}', 'Jurisdiction'],
  ['{{siteDomain}}', 'Site domain'],
  ['{{emergencyNumber}}', 'Emergency number'],
]
