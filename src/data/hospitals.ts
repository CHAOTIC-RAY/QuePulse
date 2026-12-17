import type { SiteSource } from '../types';

export type HospitalRegion = 'malé' | 'greater-malé' | 'north' | 'south' | 'atoll';

export interface HospitalConfig {
  id: SiteSource;
  name: string;
  shortName: string;
  location: string;
  region: HospitalRegion;
  /** Preferred asset for small square slots (mark when available). */
  logo: string;
  /** Full wordmark for wider headers / featured cards. */
  logoWide?: string;
  /** Light/white wordmark for dark surfaces when available. */
  logoDark?: string;
  accent: string;
  accentMuted: string;
  live: boolean;
  tagline?: string;
}

export type HospitalLogoSlot = 'mark' | 'wide';

/** Resolve mark vs wordmark for a UI slot. */
export function hospitalLogoSrc(
  hospital: HospitalConfig,
  slot: HospitalLogoSlot = 'mark'
): string {
  if (slot === 'wide') return hospital.logoWide ?? hospital.logo;
  return hospital.logo;
}

/** Pastel accents aligned with Lagoon Mist brand (no neon purple). */
export const HOSPITALS: HospitalConfig[] = [
  {
    id: 'hmh',
    name: 'Hulhumalé Hospital',
    shortName: 'HMH',
    location: 'Hulhumalé',
    region: 'greater-malé',
    logo: '/hospitals/hmh.svg',
    accent: '#7EB8D4',
    accentMuted: 'rgba(126,184,212,0.22)',
    live: true,
    tagline: 'Greater Malé region',
  },
  {
    id: 'adk',
    name: 'ADK Hospital',
    shortName: 'ADK',
    location: 'Malé',
    region: 'malé',
    logo: '/hospitals/adk-mark.svg',
    logoWide: '/hospitals/adk.svg',
    logoDark: '/hospitals/adk-logo-white.svg',
    accent: '#E8959A',
    accentMuted: 'rgba(232,149,154,0.2)',
    live: true,
  },
  {
    id: 'vitalcare',
    name: 'Vital Care',
    shortName: 'VitalCare',
    location: 'Malé',
    region: 'malé',
    logo: '/hospitals/vitalcare-mark.png',
    logoWide: '/hospitals/vitalcare.png',
    accent: '#8FD4C8',
    accentMuted: 'rgba(143,212,200,0.22)',
    live: true,
  },
  {
    id: 'igmh',
    name: 'Indira Gandhi Memorial Hospital',
    shortName: 'IGMH',
    location: 'Malé',
    region: 'malé',
    // Prefer full wordmark even in squares so IGMH is not confused with the shared diamond.
    logo: '/hospitals/igmh.png',
    logoWide: '/hospitals/igmh.png',
    logoDark: '/hospitals/igmh-wordmark-light.svg',
    accent: '#8BBFBA',
    accentMuted: 'rgba(139,191,186,0.22)',
    live: true,
  },
  {
    id: 'vilimale',
    name: 'Vilimale Hospital',
    shortName: 'Vilimale',
    location: 'Vilimale',
    region: 'greater-malé',
    logo: '/hospitals/vilimale.svg',
    accent: '#E8B896',
    accentMuted: 'rgba(232,184,150,0.22)',
    live: true,
  },
  {
    id: 'dharumavantha',
    name: 'Dharumavantha Hospital',
    shortName: 'Dharumavantha',
    location: 'Malé',
    region: 'malé',
    logo: '/hospitals/dharumavantha.png',
    logoWide: '/hospitals/dharumavantha.png',
    accent: '#8FCFB0',
    accentMuted: 'rgba(143,207,176,0.22)',
    live: true,
  },
  {
    id: 'urh',
    name: 'Ungoofaaru Regional Hospital',
    shortName: 'URH',
    location: 'Raa Atoll',
    region: 'north',
    logo: '/hospitals/urh.png',
    accent: '#8BB8E0',
    accentMuted: 'rgba(139,184,224,0.22)',
    live: true,
    tagline: 'Northern atolls',
  },
  {
    id: 'fah',
    name: 'Faafu Atoll Hospital',
    shortName: 'FAH',
    location: 'Faafu Atoll',
    region: 'atoll',
    logo: '/hospitals/fah.png',
    accent: '#7ECFCF',
    accentMuted: 'rgba(126,207,207,0.22)',
    live: true,
  },
  {
    id: 'shah',
    name: 'Shaviyani Atoll Hospital',
    shortName: 'Sh. Hospital',
    location: 'Sh. Funadhoo',
    region: 'north',
    logo: '/hospitals/shah.jpg',
    accent: '#A8C9B0',
    accentMuted: 'rgba(168,201,176,0.22)',
    live: true,
    tagline: 'May be intermittent',
  },
  {
    id: 'asmh',
    name: 'Dr. Abdul Samad Memorial Hospital',
    shortName: 'ASMH',
    location: 'Thinadhoo, GDh Atoll',
    region: 'south',
    logo: '/hospitals/asmh.svg',
    logoWide: '/hospitals/asmh-horizontal.svg',
    accent: '#7EBDB8',
    accentMuted: 'rgba(126,189,184,0.22)',
    live: true,
    tagline: 'Southern atolls',
  },
  {
    id: 'caretrust', name: 'Care Trust', shortName: 'Care Trust', location: 'Hulhumalé',
    region: 'greater-malé', logo: '/hospitals/network-mark.svg',
    accent: '#7EBDB8', accentMuted: 'rgba(126,189,184,0.22)', live: true,
    tagline: 'Live board · exact-token alerts',
  },
  {
    id: 'aaah', name: 'Alif Alif Atoll Hospital', shortName: 'AAAH', location: 'Rasdhoo, Alif Alif',
    region: 'atoll', logo: '/hospitals/network-mark.svg',
    accent: '#7EBDB8', accentMuted: 'rgba(126,189,184,0.22)', live: true,
    tagline: 'Live board · exact-token alerts',
  },
  {
    id: 'krh', name: 'Kulhudhuffushi Regional Hospital', shortName: 'KRH', location: 'Kulhudhuffushi',
    region: 'north', logo: '/hospitals/network-mark.svg',
    accent: '#7EBDB8', accentMuted: 'rgba(126,189,184,0.22)', live: true,
    tagline: 'Live board · exact-token alerts',
  },
  {
    id: 'noonu', name: 'Noonu Atoll Hospital', shortName: 'Noonu Hospital', location: 'Manadhoo, Noonu',
    region: 'north', logo: '/hospitals/network-mark.svg',
    accent: '#7EBDB8', accentMuted: 'rgba(126,189,184,0.22)', live: true,
    tagline: 'Live board · exact-token alerts',
  },
];

export const HOSPITAL_MAP = Object.fromEntries(HOSPITALS.map((h) => [h.id, h])) as Record<
  SiteSource,
  HospitalConfig
>;

export const LIVE_HOSPITAL_IDS = HOSPITALS.filter((h) => h.live).map((h) => h.id);

export const REGIONS: { id: HospitalRegion | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'malé', label: 'Malé' },
  { id: 'greater-malé', label: 'Greater Malé' },
  { id: 'north', label: 'North' },
  { id: 'south', label: 'South' },
  { id: 'atoll', label: 'Atolls' },
];
