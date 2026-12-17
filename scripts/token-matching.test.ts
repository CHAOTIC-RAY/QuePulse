import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTrackingAlert } from '../src/lib/notifications';
import { buildTrackingStatus } from '../src/lib/trackingStatus';
import type { Queue, UserTracking } from '../src/types';

const track: UserTracking = {
  source: 'noonu', myToken: 'N007', notifyThreshold: 3,
  scopeMode: 'rooms', queueIds: ['noonu-1'],
};
const queue = (currentNumber: string, id = 'noonu-1'): Queue => ({
  id, name: 'Room 1', counterInfo: 'Room 1', prefix: '', currentNumber,
});

test('new sources alert only for the full token in the selected room', () => {
  for (const token of ['A007', 'N7', 'N006', 'N009', '—']) {
    assert.equal(checkTrackingAlert(track, [queue(token)], null), null);
  }
  assert.equal(checkTrackingAlert(track, [queue('N007', 'noonu-2')], null), null);
  assert.equal(checkTrackingAlert({ ...track, scopeMode: 'all', queueIds: undefined }, [queue('N007')], null), null);
  const hit = checkTrackingAlert(track, [queue('n007')], null);
  assert.equal(hit?.shouldAlert, true);
  assert.match(hit?.body ?? '', /Your turn/);
  assert.equal(checkTrackingAlert(track, [queue('n007')], hit?.alertId ?? null), null);
  assert.equal(buildTrackingStatus(track, queue('N008')).tokensLeft, null);
});

test('existing distance-based alerts still work', () => {
  const old: UserTracking = { source: 'hmh', myToken: '43', notifyThreshold: 2 };
  assert.equal(checkTrackingAlert(old, [queue('40')], null), null);
  assert.equal(checkTrackingAlert(old, [queue('41')], null)?.shouldAlert, true);
});
