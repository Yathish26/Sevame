// Static lists for the UI. Live users, tasks and tickets come from the API (src/lib/api.js).
// Keep CATEGORIES and the area values in sync with habackend/sevamein/data/constants.js.

export const CATEGORIES = [
  { name: 'Quick jobs', emoji: '⚡', tint: 'from-amber-50 to-amber-100', hint: 'Short 1–3 hr campus or city tasks' },
  { name: 'Local services', emoji: '🛠️', tint: 'from-teal-50 to-teal-100', hint: 'Tech setup, event help, tutoring' },
  { name: 'Deliveries & collections', emoji: '📦', tint: 'from-sky-50 to-sky-100', hint: 'Lawful notes, printouts, parcels' },
  { name: 'Urgent tasks', emoji: '🚨', tint: 'from-rose-50 to-rose-100', hint: 'Same-day queues or immediate help' },
  { name: 'Lost & found', emoji: '🔍', tint: 'from-indigo-50 to-indigo-100', hint: 'ID cards, keys, campus belongings' },
  { name: 'Reward requests', emoji: '🏆', tint: 'from-emerald-50 to-emerald-100', hint: 'Bounty for sourcing or special help' },
]

// "Other" type of service: always shown after the admin-edited list (site.serviceTypes), asks for free text.
export const SERVICE_TYPE_OTHER = { name: 'Other', icon: '✏️', hint: 'Something else — describe it' }

export const HOME_AREAS = ['All', 'Surathkal', 'Bejai', 'Kadri', 'Kottara', 'Hampankatta']

// Areas shown in the dropdowns, grouped by region (rendered as <optgroup>s).
// The value is what is stored on a task; the label is what people see.
const area = (value, label = value) => ({ value, label })

export const AREA_GROUPS = [
  {
    group: 'Mangaluru City',
    areas: [
      area('Adyar'), area('Alake'), area('Arkula'), area('Ashok Nagar'), area('Attavar'),
      area('Baikampady'), area('Bajal'), area('Bajpe'), area('Balmatta'), area('Bejai'),
      area('Bendoorwell'), area('Bikarnakatte'), area('Bolar'), area('Boloor'), area('Bondel'),
      area('Bunder'), area('Car Street'), area('Chilimbi'), area('Deralakatte', 'Deralakatte / Yenepoya'),
      area('Derebail'), area('Falnir'), area('Gurupura'), area('Hampankatta'), area('Hosabettu'),
      area('Jeppinamogaru'), area('Jeppu'), area('Kadri'), area('Kana'), area('Kankanady'),
      area('Kannur'), area('Kapikad'), area('Karangalpady'), area('Katipalla'), area('Kavoor'),
      area('Kenjar'), area('Kodialbail'), area('Kodical'), area('Konaje'), area('Kotekar'),
      area('Kottara'), area('Kudroli'), area('Kudupu'), area('Kulai'), area('Kulshekar'),
      area('Kuloor'), area('Kuthar'), area('Lady Hill'), area('Lalbagh'), area('Mangaladevi'),
      area('Mannagudda'), area('Marnamikatte'), area('Maryhill'), area('Mukka'), area('Nanthoor'),
      area('Neermarga'), area('Pacchanady'), area('Padavinangady'), area('Padil'), area('Panambur'),
      area('Pandeshwar'), area('Pumpwell'), area('Shakthinagar'),
      area('St. Aloysius / Light House Hill'), area('State Bank'), area('Surathkal', 'Surathkal (NITK)'),
      area('Talapady'), area('Thokkottu'), area('Ullal'), area('Urwa'), area('Valencia'),
      area('Vamanjoor'), area('Yeyyadi'),
    ],
  },
  {
    group: 'Dakshina Kannada',
    areas: [
      area('Bantwal'), area('B.C. Road'), area('Bellare'), area('Belthangady'), area('Dharmasthala'),
      area('Farangipete'), area('Guruvayanakere'), area('Haleyangadi'), area('Kadaba'), area('Kalladka'),
      area('Kateel'), area('Kinnigoli'), area('Mani'), area('Moodbidri'), area('Mudipu'),
      area('Mulki'), area('Puttur'), area('Subrahmanya'), area('Sullia'), area('Ujire'),
      area('Uppinangady'), area('Venur'), area('Vitla'),
    ],
  },
  {
    group: 'Udupi',
    areas: [
      area('Udupi City'), area('Ajjarkad'), area('Brahmavar'), area('Byndoor'), area('Gangolli'),
      area('Hebri'), area('Hiriyadka'), area('Karkala'), area('Katapady'), area('Kaup'),
      area('Kemmannu'), area('Kota'), area('Koteshwara'), area('Kundapura'), area('Malpe'),
      area('Manipal'), area('Nitte'), area('Padubidri'), area('Parkala'), area('Saligrama'),
      area('Santhekatte'), area('Shirva'),
    ],
  },
  {
    group: 'Kasaragod',
    areas: [
      area('Kasaragod Town'), area('Badiadka'), area('Bekal'), area('Chengala'), area('Cheruvathur'),
      area('Hosangadi'), area('Kanhangad'), area('Kumbla'), area('Manjeshwar'), area('Mulleria'),
      area('Nileshwar'), area('Perla'), area('Trikaripur'), area('Uduma'), area('Uppala'),
      area('Vidyanagar'), area('Vorkady'),
    ],
  },
]

export const POST_AREAS = AREA_GROUPS.flatMap((g) => g.areas)

export const BROWSE_AREAS = [{ value: 'All', label: 'All areas' }, ...POST_AREAS]

export const TRUST_RULES = [
  ['Start at 20, Hard Cap at 30:', 'Every new user starts at 20/30, earns +1 per task completed as a helper, and cannot exceed 30 points.'],
  [
    'Reviewed Deductions:',
    'One reason per interaction, after review. Worker: cancellation without update −10, property damage −5, late arrival −4, bad behaviour −5. Host: cancellation without update −10, call ignoring −5, extra work given −5, bad behaviour −5, timepass (2 worker reports) −5.',
  ],
  ['Below 10 Points (Low Trust):', 'Restricted to lowest matching priority and recovery points count at 50% value until back to 10+.'],
  ['Two-Strike Ban:', 'First 0/30 = 30-day suspension. Second 0/30 (or severe illegal breach) = permanent KYC-linked ban.'],
]
