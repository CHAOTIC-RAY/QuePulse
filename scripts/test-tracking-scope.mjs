/**
 * Lightweight regression checks for alert scope matching.
 * Run: node scripts/test-tracking-scope.mjs
 */
import assert from 'node:assert/strict';

function getQueueCategory(name, counterInfo) {
  const text = `${name} ${counterInfo}`.toUpperCase();
  if (/\bGOPD\b|\bGP\b|\bOPD\b|CONSULTATION|PHYSICIAN|DOCTOR/.test(text)) return 'OPD';
  if (/\bROOM\b/.test(text)) return 'Rooms';
  if (/\bER\b|EMERGENCY|TRIAGE/.test(text)) return 'Emergency';
  if (/\bLAB\b|SAMPLE|X-?RAY|ULTRASOUND|RADIOLOGY|SCAN|DIAGNOSTICS/.test(text)) {
    return 'Diagnostics';
  }
  if (/\bMEMO\b|REGISTRATION|PAYMENT|BILLING/.test(text)) return 'Registration';
  return 'Services';
}

function normalizeTracking(raw) {
  const next = { ...raw };
  if (!next.scopeMode) {
    if (next.isGlobal) next.scopeMode = 'all';
    else if (next.queueId) {
      next.scopeMode = 'rooms';
      next.queueIds = next.queueIds?.length ? next.queueIds : [next.queueId];
    } else if (next.category) next.scopeMode = 'category';
    else {
      next.scopeMode = 'all';
      next.isGlobal = true;
    }
  }
  if (next.scopeMode === 'rooms') {
    const ids = new Set(next.queueIds ?? []);
    if (next.queueId) ids.add(next.queueId);
    next.queueIds = [...ids];
    next.queueId = next.queueIds[0];
    next.isGlobal = false;
    next.category = undefined;
  } else if (next.scopeMode === 'category') {
    next.isGlobal = false;
    next.queueIds = undefined;
  } else {
    next.scopeMode = 'all';
    next.isGlobal = true;
    next.queueId = undefined;
    next.queueIds = undefined;
    next.category = undefined;
  }
  return next;
}

function queueMatches(tracking, queue) {
  const n = normalizeTracking(tracking);
  if (n.scopeMode === 'rooms') {
    const ids = n.queueIds ?? (n.queueId ? [n.queueId] : []);
    return ids.includes(queue.id);
  }
  if (n.scopeMode === 'category' && n.category) {
    return getQueueCategory(queue.name, queue.counterInfo) === n.category;
  }
  return true;
}

function checkAlert(tracking, queues, lastAlertId) {
  const n = normalizeTracking(tracking);
  const target = parseInt(n.myToken.replace(/\D/g, ''), 10);
  for (const q of queues) {
    if (!queueMatches(n, q)) continue;
    const current = parseInt(q.currentNumber.replace(/\D/g, ''), 10);
    const diff = target - current;
    if (diff < 0 || diff > n.notifyThreshold) continue;
    const alertId = `${n.scopeMode}-${q.id}-${q.currentNumber}`;
    if (alertId === lastAlertId) continue;
    return { alertId, queue: q.id };
  }
  return null;
}

const rooms = [
  { id: 'r1', name: 'GOPD Room A', counterInfo: 'Room A', currentNumber: '10' },
  { id: 'r2', name: 'Lab', counterInfo: 'Diagnostics · Lab', currentNumber: '10' },
  { id: 'r3', name: 'ER Triage', counterInfo: 'Emergency', currentNumber: '10' },
  { id: 'r4', name: 'GOPD Room B', counterInfo: 'Room B', currentNumber: '50' },
];

// Legacy single-room migrates
{
  const n = normalizeTracking({
    source: 'hmh',
    queueId: 'r1',
    myToken: '12',
    notifyThreshold: 3,
  });
  assert.equal(n.scopeMode, 'rooms');
  assert.deepEqual(n.queueIds, ['r1']);
  assert.equal(queueMatches(n, rooms[0]), true);
  assert.equal(queueMatches(n, rooms[1]), false);
}

// Multi-room only alerts inside selection
{
  const t = {
    source: 'hmh',
    scopeMode: 'rooms',
    queueIds: ['r1', 'r3'],
    myToken: '12',
    notifyThreshold: 3,
  };
  const hit = checkAlert(t, rooms, null);
  assert.ok(hit);
  assert.equal(hit.queue, 'r1');
  assert.equal(queueMatches(t, rooms[1]), false);
}

// Category scope
{
  const t = {
    source: 'hmh',
    scopeMode: 'category',
    category: 'OPD',
    myToken: '12',
    notifyThreshold: 3,
  };
  assert.equal(queueMatches(t, rooms[0]), true);
  assert.equal(queueMatches(t, rooms[3]), true);
  assert.equal(queueMatches(t, rooms[1]), false);
  const hit = checkAlert(t, rooms, null);
  assert.equal(hit.queue, 'r1'); // r4 is far (50)
}

// Whole hospital
{
  const t = {
    source: 'hmh',
    isGlobal: true,
    myToken: '12',
    notifyThreshold: 3,
  };
  assert.equal(normalizeTracking(t).scopeMode, 'all');
  assert.equal(queueMatches(t, rooms[1]), true);
}

// Threshold / dedupe
{
  const t = {
    source: 'hmh',
    scopeMode: 'rooms',
    queueIds: ['r1'],
    myToken: '20',
    notifyThreshold: 2,
  };
  assert.equal(checkAlert(t, rooms, null), null); // 20-10=10 > 2
  const near = { ...rooms[0], currentNumber: '19' };
  const hit = checkAlert(t, [near], null);
  assert.ok(hit);
  assert.equal(checkAlert(t, [near], hit.alertId), null);
}

console.log('tracking-scope tests: ok');
