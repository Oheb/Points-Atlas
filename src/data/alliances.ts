import type { Alliance } from '../types';

export interface AllianceTier {
  name: string;
  badgeColor: string;
  perks: string[];
}

export interface AirlineAllianceNote {
  code: string;
  headline: string;
  keyPartners: string;
  perks: string[];
}

export interface AllianceInfo {
  id: Alliance;
  name: string;
  tagline: string;
  memberSummary: string;
  officialUrl: string;
  accent: string;
  bgTint: string;
  borderTint: string;
  notableNonAmexMembers: string[];
  tiers: AllianceTier[];
  airlineNotes: AirlineAllianceNote[];
  tip: string;
}

export const ALLIANCE_INFO: Record<Alliance, AllianceInfo> = {
  'Star Alliance': {
    id: 'Star Alliance',
    name: 'Star Alliance',
    tagline: 'Largest global airline network — strongest reach across North America, Europe & Asia.',
    memberSummary: '25 member airlines',
    officialUrl: 'https://www.staralliance.com/en/benefits-and-privileges',
    accent: '#1E293B',
    bgTint: '#F8FAFC',
    borderTint: '#CBD5E1',
    notableNonAmexMembers: [
      'United Airlines',
      'Lufthansa',
      'SWISS',
      'EVA Air',
      'Turkish Airlines',
      'ITA Airways',
      'TAP Air Portugal',
      'Austrian Airlines',
      'Ethiopian Airlines',
      'Thai Airways',
    ],
    tiers: [
      {
        name: 'Star Alliance Silver',
        badgeColor: '#64748B',
        perks: [
          'Priority reservation waitlisting across all 25 member airlines',
          'Priority airport standby when permitted by fare and route',
        ],
      },
      {
        name: 'Star Alliance Gold',
        badgeColor: '#B45309',
        perks: [
          'Access to 1,000+ lounges worldwide (+1 guest) on Star Alliance flights',
          'Gold Track priority security & immigration lanes at select hubs',
          'Priority check-in, priority boarding & priority baggage handling',
          'Extra baggage allowance: +20 kg (44 lbs) or 1 additional checked bag',
        ],
      },
    ],
    airlineNotes: [
      {
        code: 'AC',
        headline: 'Best all-around Star Alliance booking program',
        keyPartners: '45+ partners incl. United, Lufthansa, EVA Air, Emirates, Etihad & Virgin Australia',
        perks: [
          'No carrier-imposed fuel surcharges on partner award flights',
          'Optional stopovers for a small extra mileage add-on on one-way awards',
          'Family Sharing pools Aeroplan points across up to 8 household members',
        ],
      },
      {
        code: 'NH',
        headline: 'Premium cabin sweet-spot charts (plan ahead)',
        keyPartners: 'All 25 Star Alliance carriers + Virgin Atlantic, Etihad & Philippine Airlines',
        perks: [
          'Generous round-trip business & first class award charts to Japan, Asia & Europe',
          'Allow 48–72 hrs for Amex point transfers (not instant)',
          'Passes through carrier surcharges on select partners (e.g. Lufthansa)',
        ],
      },
      {
        code: 'AV',
        headline: 'Low-surcharge awards with frequent transfer bonuses',
        keyPartners: 'All 25 Star Alliance carriers (strong United & Lufthansa access)',
        perks: [
          'Never charges carrier-imposed fuel surcharges on Star Alliance awards',
          'Allows mixed-cabin pricing to lower mileage cost on connecting itineraries',
          'Instant transfers & periodic 10–15% Amex transfer bonuses',
        ],
      },
      {
        code: 'SQ',
        headline: 'Best access to Singapore Airlines flagship cabins',
        keyPartners: 'All 25 Star Alliance carriers + Alaska Airlines & Virgin Australia',
        perks: [
          'Unlocks Singapore Airlines long-haul Business & First Suites (rarely released to partners)',
          'Low-cost waitlist option when Saver award space is full',
          'Monthly Spontaneous Escapes promo discounts on select SQ routes',
        ],
      },
    ],
    tip: 'Award flights booked with miles do not usually convey elite lounge/baggage perks by themselves — check cabin class rules (Business/First include lounge & priority benefits on all Star Alliance carriers).',
  },
  oneworld: {
    id: 'oneworld',
    name: 'oneworld',
    tagline: 'Standout First & Business lounge recognition and seamless Avios 1:1 pooling.',
    memberSummary: '15+ member airlines',
    officialUrl: 'https://www.oneworld.com/travel-benefits',
    accent: '#075AAA',
    bgTint: '#F2F7FC',
    borderTint: '#BFD6EE',
    notableNonAmexMembers: [
      'American Airlines',
      'Alaska Airlines',
      'Hawaiian Airlines',
      'Japan Airlines (JAL)',
      'Finnair',
      'Malaysia Airlines',
      'Fiji Airways',
      'Royal Air Maroc',
      'Royal Jordanian',
      'SriLankan Airlines',
    ],
    tiers: [
      {
        name: 'oneworld Ruby',
        badgeColor: '#991B1B',
        perks: [
          'Priority Business Class check-in counters across all member airlines',
          'Access to preferred or pre-reserved seating (where offered)',
          'Priority waitlist and airport standby clearance',
        ],
      },
      {
        name: 'oneworld Sapphire',
        badgeColor: '#075AAA',
        perks: [
          'Business Class lounge access worldwide (+1 guest) on oneworld itineraries',
          'Priority boarding & fast-track security lanes at select airports',
          'Extra baggage allowance (+15–20 kg or 1 extra checked bag)',
          'Priority check-in and priority baggage handling',
        ],
      },
      {
        name: 'oneworld Emerald',
        badgeColor: '#0A7B5C',
        perks: [
          'First Class & Business Class lounge access globally (+1 guest)',
          'First Class priority check-in desks',
          'Global fast-track security lanes where available',
          'Extra checked bag/weight allowance including bulky sports equipment',
        ],
      },
    ],
    airlineNotes: [
      {
        code: 'BA',
        headline: 'Central hub for Avios pooling & short-haul hops',
        keyPartners: 'All oneworld carriers + Aer Lingus, Vueling & Loganair',
        perks: [
          'Instant 1:1 Avios transfers between BA, Iberia, Aer Lingus & Qatar (plus Finnair)',
          'Household Account lets up to 7 family members pool Avios',
          'Watch carrier surcharges on long-haul BA-operated flights via London',
        ],
      },
      {
        code: 'IB',
        headline: 'Lowest-surcharge transatlantic Avios gateway',
        keyPartners: 'All oneworld carriers + Avianca, Level & Vueling',
        perks: [
          'Significantly lower taxes & surcharges on Iberia flights via Madrid (MAD) than BA',
          'Free 1:1 Avios pooling with BA, Aer Lingus & Qatar Airways',
          'Strong award reach across Spain, Europe & Latin America',
        ],
      },
      {
        code: 'QR',
        headline: 'Premier Qsuite & global Doha hub redemptions',
        keyPartners: 'All oneworld carriers + JetBlue, Virgin Australia, Oman Air & Bangkok Airways',
        perks: [
          'Instant 1:1 Avios pooling with BA, Iberia & Aer Lingus',
          'Access to standard-priced Qatar Airways Qsuite Business Class space',
          'Strong connectivity across Middle East, Africa, India & Southeast Asia',
        ],
      },
      {
        code: 'CX',
        headline: 'Top-tier Asia, Pacific & multi-carrier awards',
        keyPartners: 'All oneworld carriers + Air New Zealand, Lufthansa & Swiss',
        perks: [
          'Best award availability on Cathay Pacific Business & First via Hong Kong (HKG)',
          'Allows stopovers and multi-carrier oneworld round-the-world awards',
          'Note: Amex MR ratio changed from 1:1 → 5:4 on March 1, 2026',
        ],
      },
      {
        code: 'QF',
        headline: 'Essential for Australia, New Zealand & Pacific islands',
        keyPartners: 'All oneworld carriers + Emirates, Fiji Airways, Air France & KLM',
        perks: [
          'Instant 1:1 transfers in smaller 500-point increments',
          'Deep domestic Australia, NZ & South Pacific Classic Flight Rewards',
          'Notable bilateral access to Emirates & non-alliance partners',
        ],
      },
    ],
    tip: 'Four of the five oneworld Amex partners (BA, Iberia, Qatar — plus Aer Lingus outside oneworld) share the Avios currency. Link accounts to compare taxes and availability before booking.',
  },
  SkyTeam: {
    id: 'SkyTeam',
    name: 'SkyTeam',
    tagline: 'Coordinated transatlantic & Asia reach anchored by SkyPriority airport perks.',
    memberSummary: '18 active member airlines',
    officialUrl: 'https://www.skyteam.com/en/about/benefits',
    accent: '#002157',
    bgTint: '#F4F6FB',
    borderTint: '#C8D3E8',
    notableNonAmexMembers: [
      'Korean Air',
      'SAS (Scandinavian)',
      'China Airlines',
      'China Eastern',
      'Vietnam Airlines',
      'Garuda Indonesia',
      'Aerolíneas Argentinas',
      'Air Europa',
      'Kenya Airways',
      'XiamenAir',
    ],
    tiers: [
      {
        name: 'SkyTeam Elite',
        badgeColor: '#64748B',
        perks: [
          'Priority airport check-in across all active SkyTeam carriers',
          'Preferred seating options (where available)',
          'Priority boarding plus priority airport standby & waitlisting',
        ],
      },
      {
        name: 'SkyTeam Elite Plus',
        badgeColor: '#002157',
        perks: [
          'Worldwide lounge access (+1 guest) on same-day international SkyTeam flights',
          'SkyPriority fast-track security & immigration lanes at select airports',
          'Guaranteed seat on sold-out full-fare economy flights (24+ hrs ahead)',
          'Extra baggage allowance (+20 kg / 44 lbs or 1 extra checked bag) + priority tags',
        ],
      },
    ],
    airlineNotes: [
      {
        code: 'AF',
        headline: 'Dynamic Promo Rewards & broad Flying Blue network',
        keyPartners: 'Shared balance with KLM + all SkyTeam carriers, WestJet, Japan Airlines & Copa',
        perks: [
          'Monthly Flying Blue Promo Rewards cut select Europe routes by up to 25–50%',
          'Free stopovers on eligible Flying Blue one-way award bookings',
          'Shares one combined mile balance across Air France & KLM',
        ],
      },
      {
        code: 'KL',
        headline: 'Same Flying Blue balance, hubbed in Amsterdam',
        keyPartners: 'Shared balance with Air France + all SkyTeam carriers & select non-alliance partners',
        perks: [
          'Identical Flying Blue balance, Promo Rewards & free stopover perk as Air France',
          'Smooth single-terminal European & African connections via AMS',
          '25% mileage discount on children (ages 2–11) on select Flying Blue awards',
        ],
      },
      {
        code: 'DL',
        headline: 'Largest U.S. domestic route map (dynamic pricing)',
        keyPartners: 'All SkyTeam carriers + LATAM & WestJet',
        perks: [
          'Broadest direct U.S. network in the Amex portfolio (2,000+ routes)',
          'SkyMiles never expire; frequent Flash Sales for economy domestic/international trips',
          'U.S. excise tax offset fee applies ($0.0006/pt, max $99)',
        ],
      },
      {
        code: 'VS',
        headline: 'High-value partner charts & transatlantic reach',
        keyPartners: 'SkyTeam (joined 2023) + ANA, Air New Zealand & IndiGo',
        perks: [
          'Sweet-spot redemptions on ANA, Delta & SkyTeam partners',
          'Instant 1:1 transfers with periodic Amex transfer bonuses',
          'Watch carrier surcharges on Virgin-operated flights departing the UK',
        ],
      },
      {
        code: 'AM',
        headline: 'Highest Amex MR transfer ratio (1:1.6)',
        keyPartners: 'All SkyTeam carriers (especially strong U.S.–Mexico & Latin America links)',
        perks: [
          'Every 1,000 Amex points convert to 1,600 Aeroméxico Rewards points',
          'Competitive awards on Mexico domestic routes & Delta/Air France/KLM',
          'Allows Round-the-World SkyTeam award redemptions via phone',
        ],
      },
    ],
    tip: 'Air France and KLM share one Flying Blue account — check both websites for Promo Rewards, and compare Delta vs. Flying Blue/Virgin Atlantic for the same transatlantic flight.',
  },
  Independent: {
    id: 'Independent',
    name: 'Independent',
    tagline: 'Outside the big 3 alliances — rely on bilateral partnerships & Avios pooling.',
    memberSummary: '3 non-alliance Amex partners',
    officialUrl: 'https://global.americanexpress.com/rewards/transfer',
    accent: '#006272',
    bgTint: '#F2F8F9',
    borderTint: '#BBDADF',
    notableNonAmexMembers: [
      'United Airlines (via EK, B6, EI)',
      'Japan Airlines (via EK, B6)',
      'Alaska Airlines (via EI)',
      'flydubai (via EK)',
      'Icelandair (via B6)',
      'Condor (via EK, B6)',
    ],
    tiers: [
      {
        name: 'No single alliance tier',
        badgeColor: '#006272',
        perks: [
          'Elite status perks do not carry uniformly across oneworld, Star Alliance, or SkyTeam',
          'Partner earn/redeem rules vary individually by each bilateral airline agreement',
          'Compare partner award availability directly in each program before transferring',
        ],
      },
    ],
    airlineNotes: [
      {
        code: 'EI',
        headline: 'Avios ecosystem member with lower transatlantic fees',
        keyPartners: 'Avios family (BA, Iberia, Qatar, Finnair, Vueling) + American, United & Alaska',
        perks: [
          'Instant 1:1 Avios transfers into BA, Iberia, Qatar & onward to Finnair Plus',
          'U.S. Preclearance in Dublin (DUB) & Shannon (SNN) saves arrival time in the U.S.',
          'Solid value on transatlantic off-peak economy & business flights',
        ],
      },
      {
        code: 'EK',
        headline: 'Curated luxury bilateral network & fifth-freedom routes',
        keyPartners: 'Qantas, United, Air Canada, Japan Airlines, Korean Air, flydubai, Copa, Azul & Condor',
        perks: [
          'Access to Emirates flagship Business/First cabins & unique fifth-freedom routes (JFK–MXP, EWR–ATH)',
          'Redeem Skywards miles on Qantas, United, Air Canada & JAL outside Dubai',
          'Transfers at 5:4 ratio (1,000 MR → 800 Skywards miles)',
        ],
      },
      {
        code: 'B6',
        headline: 'East Coast & Caribbean powerhouse + growing global ties',
        keyPartners: 'United ("Blue Sky"), Qatar Airways, Etihad, Singapore Airlines, JAL, Icelandair & Condor',
        perks: [
          'Low transfer minimum (250 MR → 200 TrueBlue pts) with instant posting',
          'Points follow revenue-based pricing on JetBlue flights; Mint transatlantic lie-flat product',
          'U.S. excise tax offset fee applies ($0.0006/pt, max $99)',
        ],
      },
    ],
    tip: 'Even without a global alliance label, Aer Lingus Avios move freely into oneworld Avios programs, while Emirates and JetBlue both unlock major carriers like United and JAL bilaterally.',
  },
};

export const ALLIANCE_ORDER: Alliance[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Independent'];
