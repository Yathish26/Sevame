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

**Trust Score (0–30 Hard Cap):** Every KYC-verified user starts at 30/30. Rule breaches deduct 5 points. Below 10 points, matching priority drops to the lowest tier and recovery points earn at **50% value** until restored to 10+.

**Escalation:** First drop to 0 triggers a **30-day suspension**. A second drop to 0 (or any severe illegal/harassment violation) triggers an irreversible **permanent ban** tied to KYC identity.

**Total Points (Uncapped):** Earned via completed tasks (+5) and verified peer reviews (+10 for 5★), unlocking badges (New Member, Verified Regular, Trusted Pro, Elite Pillar).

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
