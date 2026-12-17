import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCareTrust, parseAlifAlif, parseKulhudhuffushi, parseNoonu, readPublicQueue } from '../publicQueues.js';
import worker from '../_worker.js';

const now = Date.parse('2026-12-17T11:54:00Z');
const care = { live: true, lastSyncAt: new Date(now).toISOString(), rooms: [
  { id: 1, roomTitle: 'Room 1', currentToken: 'CL-003', doctorName: 'Not needed' },
  { id: 2, roomTitle: 'Room 2', currentToken: 'CLOSED' },
] };

test('Care Trust shows current tokens only and drops unavailable or stale data', () => {
  assert.deepEqual(parseCareTrust(care, now), [
    { id: '1', name: 'Room 1', token: 'CL-003' },
    { id: '2', name: 'Room 2', token: null },
  ]);
  assert.throws(() => parseCareTrust(care, now + 121_000), /stale/);
  assert.throws(() => parseCareTrust({ ...care, live: false }, now), /unavailable/);
});

test('Alif Alif preserves full tokens and never leaks queued tokens', () => {
  assert.deepEqual(parseAlifAlif({ rooms: [{ id: 2, name: 'Room 2', now: '2002', queue: ['2003'] }] }),
    [{ id: '2', name: 'Room 2', token: '2002' }]);
  assert.throws(() => parseAlifAlif({ error: 'Unavailable' }), /Unrecognized/);
});

test('KRH excludes nonpublic rooms, next tokens and the last token called', () => {
  const rooms = [
    { roomId: 6, roomName: 'Dental', nowConsultingToken: '007', isPublic: true },
    { roomId: 1, roomName: 'Room 1', lastConsultedToken: '6', nextToken: '8', isPublic: true },
    { roomId: 9, roomName: 'Private room', nowConsultingToken: '99' },
  ];
  assert.deepEqual(parseKulhudhuffushi({ success: true, data: { rooms } }), [
    { id: '6', name: 'Dental', token: '007' },
    { id: '1', name: 'Room 1', token: null },
  ]);
  assert.deepEqual(parseKulhudhuffushi({ success: true, data: { rooms, config: { enabled: false } } }), []);
});

test('transport rejects stale upstream cache and unknown facilities', async () => {
  await assert.rejects(readPublicQueue('aaah', async () => Response.json({ rooms: [] }, { headers: { Age: '120' } })), /stale/);
  await assert.rejects(readPublicQueue('constructor'), /Unknown queue/);
});

test('worker serves public room data and reports failures without upstream details', async () => {
  const oldFetch = globalThis.fetch;
  try {
    const request = new Request('https://quepulse.example/api/public-queue/aaah');
    globalThis.fetch = async () => Response.json({ rooms: [{ id: 3, name: 'Room 3', now: 'A003' }] });
    const ok = await worker.fetch(request, {});
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await ok.json(), [{ id: 'aaah-3', name: 'Room 3', counterInfo: 'Room 3', currentNumber: 'A003', prefix: '', exactTokenMatch: true }]);
    globalThis.fetch = async () => { throw Error('upstream details'); };
    const fail = await worker.fetch(request, {});
    assert.equal(fail.status, 502);
    assert.deepEqual(await fail.json(), { error: 'Queue unavailable' });
    assert.equal((await worker.fetch(new Request('https://quepulse.example/api/public-queue/unknown'), {})).status, 404);
  } finally { globalThis.fetch = oldFetch; }
});

test('Noonu only returns public locations and never emits unconfigured tokens or patient fields', () => {
  const rooms = parseNoonu({ success: true, visibleQueues: [{ id: '1', label: 'Room 1' }, { id: '2', label: 'Room 2' }] }, [
    { id: '1', currentToken: 'N009', patientName: 'Do not include' },
    { id: '3', currentToken: 'N011' },
  ]);
  assert.deepEqual(rooms, [{ id: '1', name: 'Room 1', token: 'N009' }, { id: '2', name: 'Room 2', token: null }]);
  assert.throws(() => parseNoonu({}, []), /Unrecognized/);
});
