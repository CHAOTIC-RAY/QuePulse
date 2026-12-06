import type { SiteSource } from '../types';

export type HospitalRegion = 'malé' | 'greater-malé' | 'north' | 'south' | 'atoll';

export interface HospitalConfig {
  id: SiteSource;
  name: string;
  shortName: string;
  location: string;
  region: HospitalRegion;
  logo: string;
  accent: string;
  accentMuted: string;
  live: boolean;
  tagline?: string;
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
    logo: '/hospitals/adk.svg',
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
    logo: '/hospitals/vitalcare.svg',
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
    logo: '/hospitals/igmh.svg',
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
    logo: '/hospitals/dharumavantha.svg',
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
    logo: '/hospitals/urh.svg',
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
    logo: '/hospitals/fah.svg',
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
    logo: '/hospitals/shah.svg',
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
    accent: '#7EBDB8',
    accentMuted: 'rgba(126,189,184,0.22)',
    live: true,
    tagline: 'Southern atolls',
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
