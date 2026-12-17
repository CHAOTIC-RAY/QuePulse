/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { apiUrl } from './lib/apiBase';
import { isExactCallSource, isExactTokenMatch } from './lib/tokenMatch';

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
};

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Activate the Lagoon Mist build immediately so clients leave the old purple shell.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

type TrackingPayload = {
  source: string;
  queueId?: string;
  queueIds?: string[];
  isGlobal?: boolean;
  scopeMode?: 'all' | 'rooms' | 'category';
  category?: string;
  myToken: string;
  notifyThreshold: number;
};

const API_PATHS: Record<string, string> = {
  hmh: '/api/hmh/queues',
  adk: '/api/adk/queues',
  vitalcare: '/api/vitalcare/tokens',
  igmh: '/api/igmh/queues',
  vilimale: '/api/vilimale/queues',
  dharumavantha: '/api/dharumavantha/queues',
  urh: '/api/urh/queues',
  fah: '/api/fah/queues',
  shah: '/api/shah/queues',
  asmh: '/api/asmh/queues',
  caretrust: '/api/public-queue/caretrust',
  aaah: '/api/public-queue/aaah',
  krh: '/api/public-queue/krh',
  noonu: '/api/public-queue/noonu',
};

const TRACKING_CACHE = 'quepulse-tracking-v1';
const TRACKING_URL = '/__quepulse_tracking__';

let tracking: TrackingPayload | null = null;
let lastAlertId: string | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

function parseToken(value: string): number | null {
  const digits = value.replace(/\D/g, '');
  if (!digits) return null;
  const n = parseInt(digits, 10);
  return Number.isNaN(n) ? null : n;
}

function getQueueCategory(name: string, counterInfo: string): string {
  const text = `${name} ${counterInfo}`.toUpperCase();
  if (/\bGOPD\b|\bGP\b|\bOPD\b|CONSULTATION|PHYSICIAN|DOCTOR/.test(text)) return 'OPD';
  if (/\bROOM\b/.test(text)) return 'Rooms';
  if (/\bER\b|EMERGENCY|TRIAGE/.test(text)) return 'Emergency';
  if (/\bLAB\b|SAMPLE|X-?RAY|ULTRASOUND|RADIOLOGY|SCAN|DIAGNOSTICS/.test(text)) {
    return 'Diagnostics';
  }
  if (/\bMEMO\b|REGISTRATION|PAYMENT|BILLING/.test(text)) return 'Registration';
  if (/\bSERVICE\b/.test(text) && !/\bROOM\b/.test(text)) return 'Services';
  return 'Services';
}

function normalizeScope(t: TrackingPayload): TrackingPayload {
  if (t.scopeMode) return t;
  if (t.isGlobal) return { ...t, scopeMode: 'all' };
  if (t.queueId || t.queueIds?.length) {
    const ids = Array.from(new Set([...(t.queueIds ?? []), ...(t.queueId ? [t.queueId] : [])]));
    return { ...t, scopeMode: 'rooms', queueIds: ids, queueId: ids[0] };
  }
  if (t.category) return { ...t, scopeMode: 'category' };
  return { ...t, scopeMode: 'all', isGlobal: true };
}

function queueInScope(
  t: TrackingPayload,
  q: { id: string; name: string; counterInfo: string }
): boolean {
  const n = normalizeScope(t);
  if (n.scopeMode === 'rooms') {
    const ids = n.queueIds ?? (n.queueId ? [n.queueId] : []);
    return ids.includes(q.id);
  }
  if (n.scopeMode === 'category' && n.category) {
    return getQueueCategory(q.name, q.counterInfo) === n.category;
  }
  return true;
}

function buildAlertBody(
  myToken: string,
  q: { id: string; currentNumber: string; counterInfo: string; name: string }
): string {
  const target = parseToken(myToken);
  const current = parseToken(q.currentNumber);
  const roomMatch =
    q.counterInfo.match(/Room\s+([A-Za-z0-9]+)/i) || q.name.match(/ROOM\s+([A-Za-z0-9]+)/i);
  const room = roomMatch ? `Room ${roomMatch[1]}` : q.name;
  const tokensLeft = target !== null && current !== null ? Math.max(0, target - current) : null;
  if (tokensLeft === 0) return `Your turn! Now serving ${q.currentNumber} · ${room}`;
  if (tokensLeft !== null) {
    const ahead = tokensLeft === 1 ? '1 ahead' : `${tokensLeft} ahead`;
    return `Now ${q.currentNumber} · ${room} · ${ahead}`;
  }
  return `Now serving ${q.currentNumber} · ${room}. Your token: ${myToken}.`;
}

async function persistTracking(payload: TrackingPayload | null) {
  try {
    const cache = await caches.open(TRACKING_CACHE);
    if (!payload) {
      await cache.delete(TRACKING_URL);
      return;
    }
    await cache.put(
      TRACKING_URL,
      new Response(JSON.stringify(payload), {
        headers: { 'Content-Type': 'application/json' },
      })
    );
  } catch {
    // ignore persistence failures
  }
}

async function restoreTracking(): Promise<TrackingPayload | null> {
  try {
    const cache = await caches.open(TRACKING_CACHE);
    const res = await cache.match(TRACKING_URL);
    if (!res) return null;
    return (await res.json()) as TrackingPayload;
  } catch {
    return null;
  }
}

async function pollQueues() {
  if (!tracking) return;
  const n = normalizeScope(tracking);
  if (isExactCallSource(n.source) && (n.scopeMode !== 'rooms' || !n.queueIds?.length)) return;
  const path = API_PATHS[n.source];
  if (!path) return;

  try {
    const res = await fetch(apiUrl(path), { cache: 'no-store' });
    const queues = await res.json();
    if (!Array.isArray(queues)) return;

    const target = parseToken(n.myToken);
    if (target === null) return;

    const scopeKey =
      n.scopeMode === 'category'
        ? `cat:${n.category}`
        : n.scopeMode === 'rooms'
          ? `rooms:${(n.queueIds ?? []).join(',')}`
          : 'all';

    for (const q of queues) {
      if (!queueInScope(n, q)) continue;
      const exact = isExactCallSource(n.source);
      const current = parseToken(q.currentNumber);
      if (exact ? !isExactTokenMatch(n.myToken, q.currentNumber)
        : current === null || target - current < 0 || target - current > n.notifyThreshold) continue;

      const alertId = `${scopeKey}-${q.id}-${q.currentNumber}`;
      if (alertId === lastAlertId) continue;
      lastAlertId = alertId;

      const multiRoom = n.scopeMode !== 'rooms' || (n.queueIds?.length ?? 0) !== 1;
      await self.registration.showNotification(
        exact ? 'Your token is being called' : multiRoom ? `Token near — ${q.name}` : 'Your turn is near!',
        {
          body: buildAlertBody(n.myToken, q),
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: alertId,
          renotify: true,
          requireInteraction: true,
          data: { url: `/?hospital=${n.source}` },
        } as NotificationOptions
      );
      break;
    }
  } catch {
    // retry on next interval
  }
}

function startPolling() {
  stopPolling(false);
  pollTimer = setInterval(pollQueues, 5000);
  pollQueues();
}

function stopPolling(resetAlert = true) {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  if (resetAlert) lastAlertId = null;
}

async function applyTracking(next: TrackingPayload | null) {
  tracking = next ? normalizeScope(next) : null;
  await persistTracking(tracking);
  if (tracking) startPolling();
  else stopPolling(true);
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (data?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
    return;
  }
  if (data?.type === 'SYNC_TRACKING') {
    event.waitUntil(applyTracking(data.tracking ?? null));
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const saved = await restoreTracking();
      if (saved) await applyTracking(saved);
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data as { url?: string })?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
