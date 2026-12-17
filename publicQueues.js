// Only public room labels and currently called tokens leave this adapter.
const validToken = (value) => /^(?=.{1,18}$)(?=.*\d)[A-Z0-9]+(?:[- ][A-Z0-9]+)*$/i.test(String(value ?? '').trim());
const clean = (value) => String(value ?? '').replace(/&amp;/g, '&').replace(/&#(?:x27|39);/gi, "'").trim().slice(0, 120);

function room(id, name, token) {
  return { id: clean(id), name: clean(name), token: validToken(token) ? clean(token) : null };
}

export function parseCareTrust(body, now = Date.now()) {
  if (body?.live !== true || !Array.isArray(body.rooms)) throw new Error('Care Trust queue unavailable');
  const synced = Date.parse(body.lastSyncAt);
  if (!Number.isFinite(synced) || now - synced > 120_000 || synced - now > 60_000) {
    throw new Error('Care Trust queue is stale');
  }
  return body.rooms.filter(r => r && r.id != null && r.roomTitle)
    .map(r => room(r.id, r.roomTitle, r.currentToken));
}

export function parseAlifAlif(body) {
  if (!Array.isArray(body?.rooms)) throw new Error('Unrecognized Alif Alif queue');
  return body.rooms.filter(r => r && r.id != null && r.name)
    .map(r => room(r.id, r.name, r.now));
}

export function parseKulhudhuffushi(body) {
  if (!body?.success || !Array.isArray(body.data?.rooms)) throw new Error('Unrecognized KRH queue');
  if (body.data.config?.enabled === false) return [];
  return body.data.rooms.filter(r => r?.isPublic === true && r.roomId != null && r.roomName)
    .map(r => room(r.roomId, r.roomName, r.nowConsultingToken));
}

export const PUBLIC_QUEUE_SOURCES = {
  caretrust: ['https://caretrust.mv/api/queue', parseCareTrust, 'application/json'],
  aaah: ['https://aaah.gov.mv/queue.php?json=1', parseAlifAlif, 'application/json'],
  krh: ['https://siteapi.krh.gov.mv/api/v1/consultations/live', parseKulhudhuffushi, 'application/json'],
};

export async function readPublicQueue(id, fetcher = fetch) {
  if (!Object.hasOwn(PUBLIC_QUEUE_SOURCES, id)) throw new Error('Unknown queue');
  const [url, parse, type] = PUBLIC_QUEUE_SOURCES[id];
  const response = await fetcher(url, {
    headers: { Accept: type, 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Upstream queue unavailable');
  const age = Number(response.headers.get('age'));
  if (age > 90) throw new Error('Upstream queue is stale');
  return parse(await response.json());
}
