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

export function parseNoonu(config, locations) {
  if (config?.success !== true || !Array.isArray(config.visibleQueues) || !Array.isArray(locations)) {
    throw new Error('Unrecognized Noonu queue');
  }
  const byId = new Map(locations.map(location => [String(location?.id), location]));
  return config.visibleQueues.filter(r => r?.id != null && r.label).map(r => {
    const location = byId.get(String(r.id));
    return room(r.id, r.label, location?.currentToken);
  });
}

let noonuCache;
let noonuPending;
async function fetchNoonuQueue() {
  const origin = 'https://nah.gov.mv';
  const signal = AbortSignal.timeout(12_000);
  const relay = new URL('/api/socket/', origin);
  relay.searchParams.set('EIO', '4');
  relay.searchParams.set('transport', 'polling');
  const request = async (method, body) => {
    relay.searchParams.set('t', crypto.randomUUID());
    const response = await fetch(relay, {
      method, body, signal,
      headers: { Origin: origin, 'Content-Type': 'text/plain;charset=UTF-8', 'Cache-Control': 'no-cache' },
    });
    if (!response.ok) throw new Error('Noonu queue relay unavailable');
    return response.text();
  };
  const configRequest = fetch(origin + '/api/queue/display-config', { signal }).then(res => res.ok ? res.json() : null);
  // Attach a handler immediately while the socket handshake runs.
  configRequest.catch(() => {});
  const handshake = await request('GET');
  if (!handshake.startsWith('0')) throw new Error('Noonu queue handshake failed');
  const { sid } = JSON.parse(handshake.slice(1));
  if (typeof sid !== 'string' || !sid) throw new Error('Noonu queue handshake invalid');
  relay.searchParams.set('sid', sid);
  try {
    await request('POST', '40');
    const connected = await request('GET');
    if (!connected.startsWith('40')) throw new Error('Noonu queue connection failed');
    await request('POST', '42["join:queue-display"]');
    let locations;
    let online;
    // One relay snapshot, with at most one extra poll if the events arrive separately.
    for (let i = 0; i < 2 && (!locations || online === undefined); i++) {
      const packets = (await request('GET')).split(String.fromCharCode(30));
      for (const packet of packets) {
        if (!packet.startsWith('42')) continue;
        const [event, data] = JSON.parse(packet.slice(2));
        if (event === 'queue:relay:status') online = data?.connected === true;
        if (event === 'queue:relay:receive-locations' && Array.isArray(data)) locations = data;
      }
      if (online === false) throw new Error('Noonu queue relay offline');
    }
    if (online !== true || !locations) throw new Error('Noonu queue snapshot unavailable');
    return parseNoonu(await configRequest, locations);
  } finally {
    // Closing the anonymous public display subscription releases the upstream session.
    if (!signal.aborted) await request('POST', '1').catch(() => {});
  }
}

async function readNoonuQueue() {
  if (noonuCache && Date.now() - noonuCache.checked < 25_000) return noonuCache.rooms;
  if (!noonuPending) {
    noonuPending = fetchNoonuQueue().then(rooms => {
      noonuCache = { rooms, checked: Date.now() };
      return rooms;
    }).finally(() => { noonuPending = undefined; });
  }
  return noonuPending;
}

export const PUBLIC_QUEUE_SOURCES = {
  noonu: null,
  caretrust: ['https://caretrust.mv/api/queue', parseCareTrust, 'application/json'],
  aaah: ['https://aaah.gov.mv/queue.php?json=1', parseAlifAlif, 'application/json'],
  krh: ['https://siteapi.krh.gov.mv/api/v1/consultations/live', parseKulhudhuffushi, 'application/json'],
};

export async function readPublicQueue(id, fetcher = fetch) {
  if (id === 'noonu') return readNoonuQueue();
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

export async function readIntegratedQueue(id) {
  return (await readPublicQueue(id)).map(room => ({
    id: `${id}-${room.id}`,
    name: room.name,
    counterInfo: room.name,
    prefix: '',
    currentNumber: room.token ?? '—',
    exactTokenMatch: true,
  }));
}
