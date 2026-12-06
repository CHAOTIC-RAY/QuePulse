import type { Queue, UserTracking } from '../types';
import { HOSPITAL_MAP } from '../data/hospitals';
import { extractRoomLabel } from './queueDisplay';
import { getWaitEtaText, parseTokenNumber } from './queueTiming';
import {
  describeTrackingScope,
  filterQueuesForTracking,
  normalizeTracking,
} from './trackingScope';

export type IslandRoomPayload = {
  id: string;
  name: string;
  serving: string;
  left: number | null;
  eta: string;
  near: boolean;
};

export type AlertIslandPayload = {
  myToken: string;
  hospital: string;
  hospitalId: string;
  scope: string;
  roomCount: number;
  closestServing: string;
  closestRoom: string;
  closestLeft: number | null;
  closestEta: string;
  rooms: IslandRoomPayload[];
};

export function buildAlertIslandPayload(
  tracking: UserTracking,
  queues: Queue[]
): AlertIslandPayload {
  const n = normalizeTracking(tracking);
  const hospital = HOSPITAL_MAP[n.source];
  const target = parseTokenNumber(n.myToken);
  const threshold = n.notifyThreshold ?? 2;

  const rooms: IslandRoomPayload[] = filterQueuesForTracking(n, queues)
    .map((q) => {
      const current = parseTokenNumber(q.currentNumber);
      const left =
        target !== null && current !== null ? Math.max(0, target - current) : null;
      return {
        id: q.id,
        name: extractRoomLabel(q),
        serving: q.currentNumber || '—',
        left,
        eta: getWaitEtaText(q.id, n.myToken, q.currentNumber),
        near: left !== null && left <= threshold,
      };
    })
    .sort((a, b) => {
      if (a.left === null && b.left === null) return 0;
      if (a.left === null) return 1;
      if (b.left === null) return -1;
      return a.left - b.left;
    });

  const closest = rooms[0];

  return {
    myToken: n.myToken,
    hospital: hospital?.shortName ?? n.source.toUpperCase(),
    hospitalId: n.source,
    scope: describeTrackingScope(n),
    roomCount: rooms.length,
    closestServing: closest?.serving ?? '—',
    closestRoom: closest?.name ?? 'Waiting for rooms',
    closestLeft: closest?.left ?? null,
    closestEta: closest?.eta ?? '',
    rooms,
  };
}
