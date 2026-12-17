import { isExactCallSource, isExactTokenMatch } from './tokenMatch';
import type { Queue, UserTracking } from '../types';
import { extractRoomLabel } from './queueDisplay';
import { getWaitEtaText, parseTokenNumber } from './queueTiming';
import { filterQueuesForTracking, normalizeTracking } from './trackingScope';

export type TrackingStatus = {
  title: string;
  body: string;
  tokensLeft: number | null;
  eta: string;
  room: string;
  currentNumber: string;
};

export function findTrackedQueue(tracking: UserTracking, queues: Queue[]): Queue | null {
  const n = normalizeTracking(tracking);
  const scoped = filterQueuesForTracking(n, queues);

  if (n.scopeMode === 'rooms' && n.queueIds?.length === 1) {
    return scoped.find((q) => q.id === n.queueIds![0]) ?? null;
  }

  if (isExactCallSource(n.source)) return scoped.find(q => isExactTokenMatch(n.myToken, q.currentNumber)) ?? scoped[0] ?? null;
  const target = parseTokenNumber(n.myToken);
  if (target === null) return scoped[0] ?? null;

  let best: Queue | null = null;
  let bestDiff = Infinity;

  for (const q of scoped) {
    const current = parseTokenNumber(q.currentNumber);
    if (current === null) continue;
    const diff = target - current;
    if (diff >= 0 && diff < bestDiff) {
      bestDiff = diff;
      best = q;
    }
  }

  return best ?? scoped[0] ?? null;
}

export function buildTrackingStatus(tracking: UserTracking, queue: Queue): TrackingStatus {
  const n = normalizeTracking(tracking);
  const target = parseTokenNumber(n.myToken);
  const current = parseTokenNumber(queue.currentNumber);
  const exact = isExactCallSource(n.source);
  const tokensLeft = exact ? (isExactTokenMatch(n.myToken, queue.currentNumber) ? 0 : null) :
    target !== null && current !== null ? Math.max(0, target - current) : null;
  const eta = exact ? 'Unavailable' : getWaitEtaText(queue.id, n.myToken, queue.currentNumber);
  const room = extractRoomLabel(queue);

  const title = `QuePulse · Token ${n.myToken}`;
  let body: string;

  if (tokensLeft === 0) {
    body = `Your turn! Now serving ${queue.currentNumber} · ${room}`;
  } else if (tokensLeft !== null) {
    const ahead = tokensLeft === 1 ? '1 ahead' : `${tokensLeft} ahead`;
    body = `Now ${queue.currentNumber} · ${room} · ${ahead} · ETA ${eta}`;
  } else {
    body = exact ? `Now serving ${queue.currentNumber} · ${room}` : `Now ${queue.currentNumber} · ${room} · ETA ${eta}`;
  }

  return {
    title,
    body,
    tokensLeft,
    eta,
    room,
    currentNumber: queue.currentNumber,
  };
}

export function buildAlertBody(tracking: UserTracking, queue: Queue): string {
  return buildTrackingStatus(tracking, queue).body;
}

export function getServingKey(queue: Queue): string {
  return `${queue.id}:${queue.currentNumber}`;
}
