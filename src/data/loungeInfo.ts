import type { AmexCardId, LoungeType } from '../types';

export interface AmexCardInfo {
  id: AmexCardId;
  name: string;
  shortName: string;
  badge: string;
  tagline: string;
  hasLoungeAccess: boolean;
  accent: string;
  bgTint: string;
  borderTint: string;
  keyNote: string;
}

export const AMEX_US_CARDS: AmexCardInfo[] = [
  {
    id: 'platinum',
    name: 'The Platinum Card® (U.S.)',
    shortName: 'Platinum',
    badge: 'PLT',
    tagline: 'Consumer & Business Platinum · Full Global Lounge Collection',
    hasLoungeAccess: true,
    accent: '#475569',
    bgTint: '#F8FAFC',
    borderTint: '#CBD5E1',
    keyNote:
      'Access to Centurion Lounges, Escape Lounges, Plaza Premium, Aspire, Priority Pass Select (enrollment required; traditional lounges only), and 10 Delta Sky Club visits/year (unlimited at $75k spend).',
  },
  {
    id: 'delta-reserve',
    name: 'The Delta SkyMiles® Reserve Card (U.S.)',
    shortName: 'Delta Reserve',
    badge: 'DLR',
    tagline: 'Delta Sky Club + Centurion & Escape on Delta flights',
    hasLoungeAccess: true,
    accent: '#1E293B',
    bgTint: '#F1F5F9',
    borderTint: '#CBD5E1',
    keyNote:
      '15 Delta Sky Club visits/Medallion year (unlimited at $75k spend; 4 guest passes/year), plus Centurion & Escape Lounge entry only on a same-day Delta-marketed/operated flight booked on an eligible U.S. Amex card. No Priority Pass or Plaza Premium.',
  },
  {
    id: 'centurion',
    name: 'The Centurion® Card (U.S.)',
    shortName: 'Centurion',
    badge: 'CNT',
    tagline: 'Centurion Login Required · Priority Global Lounge Collection',
    hasLoungeAccess: true,
    accent: '#0F172A',
    bgTint: '#F8FAFC',
    borderTint: '#94A3B8',
    keyNote:
      'Priority access to Centurion Lounges (with complimentary guest privileges per Centurion terms), Delta Sky Club, Escape, Plaza Premium, Aspire, and Priority Pass Select. Centurion login is required on AmericanExpress.com to view private member benefits.',
  },
  {
    id: 'gold',
    name: 'American Express® Gold Card (U.S.)',
    shortName: 'Gold',
    badge: 'GLD',
    tagline: 'No complimentary airport lounge access',
    hasLoungeAccess: false,
    accent: '#B45309',
    bgTint: '#FFFBEB',
    borderTint: '#FDE68A',
    keyNote:
      'The U.S. American Express® Gold Card does NOT include Centurion Lounge, Delta Sky Club, Escape, Plaza Premium, Aspire, or Priority Pass access (unlike select non-U.S. Gold variants).',
  },
];

export const AMEX_CARD_BY_ID: Record<AmexCardId, AmexCardInfo> = AMEX_US_CARDS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<AmexCardId, AmexCardInfo>
);

export interface LoungeTypeMeta {
  id: LoungeType;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  bgTint: string;
  borderTint: string;
  eligibleCards: AmexCardId[];
  arrivalWindow: string;
  guestPolicy: string;
  visitLimit: string;
  enrollmentOrBooking: string;
  entryTip: string;
  benefits: string[];
  eligibilitySummary: string;
  officialUrl: string;
}

export const LOUNGE_TYPE_ORDER: LoungeType[] = [
  'centurion',
  'escape',
  'delta-sky-club',
  'plaza-premium',
  'aspire',
  'priority-pass',
];

export const LOUNGE_TYPE_INFO: Record<LoungeType, LoungeTypeMeta> = {
  centurion: {
    id: 'centurion',
    name: 'The Centurion Lounge',
    shortName: 'Centurion',
    tagline: 'Amex’s flagship signature lounges with chef-curated dining and craft cocktails.',
    color: '#006FCF',
    bgTint: '#F0F7FF',
    borderTint: '#BFDBFE',
    eligibleCards: ['platinum', 'centurion', 'delta-reserve'],
    arrivalWindow: 'Up to 3 hrs before departure (5 hrs for layovers)',
    guestPolicy: 'Platinum: $50 adult / $30 child (2–17), or free up to 2 guests after $75k annual spend. Delta Reserve: $50 / $30 (no spend waiver). Centurion: complimentary per card terms.',
    visitLimit: 'Unlimited (same-day departing boarding pass required)',
    enrollmentOrBooking: 'No enrollment needed. Show your eligible U.S. Amex card, government ID, and same-day boarding pass — or join the digital waitlist inside the Amex App.',
    entryTip: 'Bring your physical eligible U.S. Amex card, matching photo ID, and a same-day boarding pass. Peak-hour entry uses the digital waitlist inside the Amex App.',
    benefits: [
      'Hot seasonal menus curated by award-winning chefs',
      'Signature craft cocktails, premium wine, beer & espresso bars',
      'High-speed Wi-Fi, quiet workspaces & power outlets at every seat',
      'Shower suites and wellness/spa services at select hubs (e.g. DFW, MIA, LAX, LHR)',
    ],
    eligibilitySummary:
      'U.S. Platinum & Business Platinum (any airline), U.S. Centurion (priority access), and U.S. Delta SkyMiles Reserve (only when flying a same-day Delta-marketed/operated flight booked on an eligible U.S. Amex card).',
    officialUrl: 'https://www.thecenturionlounge.com/',
  },
  escape: {
    id: 'escape',
    name: 'Escape Lounges',
    shortName: 'Escape',
    tagline: 'Centurion Studio Partner lounges at key U.S. regional hubs and select airports.',
    color: '#0F766E',
    bgTint: '#F0FDFA',
    borderTint: '#99F6E4',
    eligibleCards: ['platinum', 'centurion', 'delta-reserve'],
    arrivalWindow: 'Up to 3 hrs before departure',
    guestPolicy: 'U.S. Platinum & Centurion: up to 2 complimentary guests at U.S. Escape Lounges. Delta Reserve: up to 2 guests at $30 each on qualifying Delta flights.',
    visitLimit: 'Unlimited (same-day boarding pass required)',
    enrollmentOrBooking: 'No advance enrollment required. Walk in with your eligible physical U.S. Amex card (or Amex App QR code) and same-day boarding pass. Pre-booking is optional for paid day-pass guests only.',
    entryTip: 'Bring your eligible physical U.S. Amex card (or Amex App check-in QR code), photo ID, and same-day boarding pass. Pre-booking online is only needed for paid day passes.',
    benefits: [
      'Fresh locally inspired buffet food and barista-style coffee',
      'Complimentary beer, wine, spirits & soft drinks',
      'Fast Wi-Fi, ample charging ports & relaxed regional airport seating',
      'Typically far shorter queues than major hub lounges',
    ],
    eligibilitySummary:
      'Complimentary for U.S. Platinum & Centurion on any airline, and for U.S. Delta SkyMiles Reserve when flying same-day Delta-marketed/operated flights booked on an eligible U.S. Amex card. Verify non-U.S. Escape locations in the Amex Lounge Finder before departure.',
    officialUrl: 'https://escapelounges.com/us/',
  },
  'delta-sky-club': {
    id: 'delta-sky-club',
    name: 'Delta Sky Club',
    shortName: 'Delta Sky Club',
    tagline: 'Delta’s domestic & Tokyo hub lounges with reliable hot food and sky decks.',
    color: '#991B1B',
    bgTint: '#FEF2F2',
    borderTint: '#FECACA',
    eligibleCards: ['platinum', 'centurion', 'delta-reserve'],
    arrivalWindow: 'Up to 3 hrs before departure (no Basic Economy tickets)',
    guestPolicy: 'U.S. Platinum: $50/guest (up to 2). Delta Reserve: 4 complimentary one-time guest passes per year, then $50/guest. All guests must fly same-day Delta.',
    visitLimit: 'U.S. Platinum: 10 visits/year (Feb 1–Jan 31) · Delta Reserve: 15 visits/Medallion year · Both unlock Unlimited visits at $75k annual spend',
    enrollmentOrBooking: 'No enrollment needed. Scan your Delta boarding pass linked to your SkyMiles account with your eligible U.S. Amex card saved in your wallet (or present the physical card). No advance reservation needed.',
    entryTip: 'Link your eligible U.S. Amex card to your Delta SkyMiles profile for quick kiosk check-in, and carry your physical card and same-day Delta boarding pass as backup (no Basic Economy).',
    benefits: [
      'Rotating hot buffet meals, salad bars, soup & desserts',
      'Complimentary house bar with upgraded cocktails available for purchase',
      'High-speed Wi-Fi, work booths & showers at select hubs (e.g. JFK, ATL, DTW, HND)',
      'On-site Delta agents for quick rebooking during irregular operations',
    ],
    eligibilitySummary:
      'Requires a same-day Delta-marketed or Delta-operated flight (Basic Economy excluded). Each “visit” covers all Sky Club entries within a 24-hour period for the same itinerary (including layovers).',
    officialUrl: 'https://www.delta.com/us/en/delta-sky-club/overview',
  },
  'plaza-premium': {
    id: 'plaza-premium',
    name: 'Plaza Premium Lounges',
    shortName: 'Plaza Premium',
    tagline: 'Global independent lounges strong across London, Canada, Asia, Middle East & DFW.',
    color: '#6D28D9',
    bgTint: '#F5F3FF',
    borderTint: '#DDD6FE',
    eligibleCards: ['platinum', 'centurion'],
    arrivalWindow: 'Typically 2–3 hrs before departure (varies by airport)',
    guestPolicy: 'U.S. Platinum & Centurion: up to 1–2 complimentary guests depending on location (children under 2 free).',
    visitLimit: 'Unlimited (subject to lounge capacity)',
    enrollmentOrBooking: 'No enrollment needed. Present your eligible physical U.S. Platinum or Centurion card, ID, and same-day boarding pass at reception. Select locations allow walk-in waitlists during peak hours.',
    entryTip: 'Present your physical U.S. Platinum or Centurion card (not a virtual number), matching photo ID, and same-day boarding pass at the Plaza Premium desk.',
    benefits: [
      'Made-to-order hot dishes (signature noodle bars at major Asia/UK hubs)',
      'Comfortable lounge chairs, charging points & Wi-Fi',
      'Shower suites and private resting areas at Plaza Premium First locations',
      'Wide international footprint in LHR, YYZ, YVR, HKG, SIN, DXB, MCO & DFW',
    ],
    eligibilitySummary:
      'U.S. Platinum, Business Platinum, and Centurion cards ONLY. Delta SkyMiles Reserve and U.S. Amex Gold do NOT include Plaza Premium access.',
    officialUrl: 'https://www.plazapremiumlounge.com/',
  },
  aspire: {
    id: 'aspire',
    name: 'Aspire Lounges',
    shortName: 'Aspire',
    tagline: 'Swissport-operated lounges across Europe, the UK, Canada, South Africa & SAN.',
    color: '#0369A1',
    bgTint: '#F0F9FF',
    borderTint: '#BAE6FD',
    eligibleCards: ['platinum', 'centurion'],
    arrivalWindow: 'Up to 3 hrs before departure',
    guestPolicy: 'Up to 2 guests typically allowed via Priority Pass Select (extra guest fee may apply per Amex terms).',
    visitLimit: 'Unlimited via participating Priority Pass Select / GLC access',
    enrollmentOrBooking: 'Enroll in Priority Pass Select inside your Amex online account first. Present your digital Priority Pass QR code (or eligible Amex card where GLC-direct) plus your same-day boarding pass.',
    entryTip: 'Have your Priority Pass Select Digital Membership Card ready in the Priority Pass app alongside your boarding pass. Verify terminal participation in the Amex Lounge Finder before heading to the gate.',
    benefits: [
      'Self-serve hot & cold buffet snacks, coffee & tea',
      'Complimentary beer, wine & spirits (varies slightly by terminal)',
      'Wi-Fi, flight departure screens & calm seating zones',
      'Strong coverage across UK/European hubs (AMS, ZRH, MAN, EDI, JNB, SAN)',
    ],
    eligibilitySummary:
      'U.S. Platinum, Business Platinum, and Centurion via Global Lounge Collection / Priority Pass Select (participation varies by terminal — always confirm in the Amex Lounge Finder before departure). Not included with Delta Reserve or Gold.',
    officialUrl: 'https://www.executivelounges.com/',
  },
  'priority-pass': {
    id: 'priority-pass',
    name: 'Priority Pass Select',
    shortName: 'Priority Pass',
    tagline: '1,400+ partner lounges worldwide — enrollment required for U.S. Platinum/Centurion.',
    color: '#B45309',
    bgTint: '#FFFBEB',
    borderTint: '#FDE68A',
    eligibleCards: ['platinum', 'centurion'],
    arrivalWindow: 'Typically 2–3 hrs before departure (varies by partner lounge)',
    guestPolicy: 'U.S. Platinum Select: up to 2 complimentary guests at most traditional lounges; additional guests billed by Priority Pass.',
    visitLimit: 'Unlimited at standard lounges · Chase Sapphire Lounges allow 1 complimentary visit/calendar year (then $75/visit)',
    enrollmentOrBooking: 'ENROLLMENT REQUIRED: Log in to AmericanExpress.com → Benefits → Enroll in Priority Pass Select. Download the Priority Pass app to display your Digital Membership Card. Note: pre-booking is NOT free via Amex Select.',
    entryTip: 'Enter using your Priority Pass Select digital QR code (or physical PP card) and same-day boarding pass — do not rely on presenting your Amex card alone. Traditional lounges only; restaurants & spas are excluded.',
    benefits: [
      'Broadest worldwide network (The Club, Primeclass, Marhaba, Plaza & partner lounges)',
      'Includes 1 complimentary annual visit to Chase Sapphire Lounges by The Club (BOS, JFK, LGA, LAS, PHL, PHX, SAN, etc.)',
      'Snacks, drinks, Wi-Fi, seating & flight monitors at most airports',
      'EXCLUDES restaurants, cafes, bars & non-lounge spa/gaming credits for U.S. Amex cards',
    ],
    eligibilitySummary:
      'U.S. Platinum, Business Platinum, and Centurion cards ONLY (enrollment required). U.S. Amex Priority Pass Select covers traditional lounges ONLY — restaurant dining credits ($28), spas, sleep pods, and gaming lounges are excluded. Not included with Delta Reserve or Gold.',
    officialUrl: 'https://www.prioritypass.com/',
  },
};

export const AMEX_GLOBAL_LOUNGE_URL =
  'https://www.americanexpress.com/en-us/travel/lounges/the-platinum-card/';
