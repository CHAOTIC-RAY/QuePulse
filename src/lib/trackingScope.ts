import type { Queue, SiteSource, UserTracking, TrackingScopeMode } from '../types';
import {
  getQueueCategory,
  type QueueCategory,
} from './categories';

export type TrackingCategory = Exclude<QueueCategory, 'All'>;

/** Migrate legacy tracking shapes and normalize fields. */
export function normalizeTracking(raw: UserTracking): UserTracking {
  const next: UserTracking = { ...raw };

  if (!next.scopeMode) {
    if (next.isGlobal) {
      next.scopeMode = 'all';
    } else if (next.queueId) {
      next.scopeMode = 'rooms';
      next.queueIds = next.queueIds?.length ? next.queueIds : [next.queueId];
    } else if (next.category) {
      next.scopeMode = 'category';
    } else {
      next.scopeMode = 'all';
      next.isGlobal = true;
    }
  }

  if (next.scopeMode === 'rooms') {
    const ids = new Set<string>(next.queueIds ?? []);
    if (next.queueId) ids.add(next.queueId);
    next.queueIds = Array.from(ids);
    next.queueId = next.queueIds[0];
    next.isGlobal = false;
    next.category = undefined;
  } else if (next.scopeMode === 'category') {
    next.isGlobal = false;
    next.queueIds = undefined;
    if (!next.category) next.scopeMode = 'all';
  } else {
    next.scopeMode = 'all';
    next.isGlobal = true;
    next.queueId = undefined;
    next.queueIds = undefined;
    next.category = undefined;
  }

  if (typeof next.notifyThreshold !== 'number' || Number.isNaN(next.notifyThreshold)) {
    next.notifyThreshold = 2;
  }

  return next;
}

export function getTrackingKeepIds(tracking: UserTracking | null | undefined): string[] | undefined {
  if (!tracking) return undefined;
  const n = normalizeTracking(tracking);
  if (n.scopeMode === 'rooms' && n.queueIds?.length) return n.queueIds;
  if (n.queueId) return [n.queueId];
  return undefined;
}

export function queueMatchesTrackingScope(
  tracking: UserTracking,
  queue: Queue,
  source?: SiteSource
): boolean {
  const n = normalizeTracking(tracking);
  const hospital = source ?? n.source;

  if (n.scopeMode === 'rooms') {
    const ids = n.queueIds ?? (n.queueId ? [n.queueId] : []);
    return ids.includes(queue.id);
  }

  if (n.scopeMode === 'category' && n.category) {
    return getQueueCategory(queue.name, queue.counterInfo, hospital) === n.category;
  }

  // Whole hospital
  return true;
}

export function filterQueuesForTracking(
  tracking: UserTracking,
  queues: Queue[],
  source?: SiteSource
): Queue[] {
  return queues.filter((q) => queueMatchesTrackingScope(tracking, q, source));
}

export function describeTrackingScope(tracking: UserTracking): string {
  const n = normalizeTracking(tracking);
  if (n.scopeMode === 'category' && n.category) {
    return `All ${n.category} rooms`;
  }
  if (n.scopeMode === 'rooms') {
    const count = n.queueIds?.length ?? (n.queueId ? 1 : 0);
    if (count <= 0) return 'No rooms selected';
    if (count === 1) return '1 room';
    return `${count} rooms`;
  }
  return 'Whole hospital';
}

export function buildTrackingPayload(input: {
  source: SiteSource;
  myToken: string;
  notifyThreshold: number;
  alwaysOnNotifications?: boolean;
  scopeMode: TrackingScopeMode;
  queueIds?: string[];
  category?: TrackingCategory;
}): UserTracking {
  return normalizeTracking({
    source: input.source,
    myToken: input.myToken.trim(),
    notifyThreshold: input.notifyThreshold,
    alwaysOnNotifications: input.alwaysOnNotifications,
    scopeMode: input.scopeMode,
    queueIds: input.queueIds,
    queueId: input.queueIds?.[0],
    category: input.category,
    isGlobal: input.scopeMode === 'all',
  });
}
