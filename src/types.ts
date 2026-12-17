/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Queue {
  id: string;
  name: string;
  prefix: string;
  currentNumber: string;
  counterInfo: string;
  lastUpdated?: Date;
  history?: string[];
  /** Set by scraper or detected when token jumps ahead */
  isPriority?: boolean;
}

export type SiteSource =
  | 'hmh'
  | 'vitalcare'
  | 'adk'
  | 'igmh'
  | 'vilimale'
  | 'dharumavantha'
  | 'urh'
  | 'fah'
  | 'shah'
  | 'asmh'
  | 'caretrust'
  | 'aaah'
  | 'krh'
  | 'noonu';

/** How narrowly alerts are scoped within the selected hospital. */
export type TrackingScopeMode = 'all' | 'rooms' | 'category';

export interface UserTracking {
  source: SiteSource;
  myToken: string;
  notifyThreshold: number;
  /**
   * Alert scope within the hospital:
   * - `all` — whole hospital (legacy `isGlobal`)
   * - `rooms` — one or more specific rooms (`queueIds`)
   * - `category` — every room in a category (e.g. OPD)
   */
  scopeMode?: TrackingScopeMode;
  /** Selected room ids when `scopeMode === 'rooms'`. */
  queueIds?: string[];
  /** Room category when `scopeMode === 'category'`. */
  category?: 'Rooms' | 'OPD' | 'Emergency' | 'Diagnostics' | 'Registration' | 'Services';
  /** @deprecated Prefer `queueIds` — kept for older saved state / single-room UX. */
  queueId?: string;
  /** @deprecated Prefer `scopeMode: 'all'`. */
  isGlobal?: boolean;
  roomNumber?: string;
  /** Keep live tracking notification + background polling when app is closed (Android) */
  alwaysOnNotifications?: boolean;
}
