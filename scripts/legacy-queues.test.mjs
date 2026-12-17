import assert from 'node:assert/strict';
import test from 'node:test';
import { parseQueueBeeService, parseHmhLab, parseUrhBoard, parseVitalCare, uniqueStableQueues } from '../legacyQueues.js';
import worker from '../_worker.js';

test('QueueBee IDs use the department and service, not token or row ordering', () => {
  const departments = [
    { dept_id: 3, dept_label: 'OPD', dept_service_data: [{ serv_id: 7, serv_index: 1, serv_label: 'Registration', serv_current_serving: 'OP017' }] },
    { dept_id: 4, dept_label: 'Imaging', dept_service_data: [{ serv_id: 7, serv_index: 1, serv_label: 'Registration', serv_current_serving: 'IM004' }] },
  ];
  const before = parseQueueBeeService(departments, 'igmh');
  assert.equal(new Set(before.map(q => q.id)).size, 2);
  departments.reverse()[0].dept_service_data[0].serv_current_serving = 'IM005';
  assert.deepEqual(parseQueueBeeService(departments, 'igmh').map(q => q.id).sort(), before.map(q => q.id).sort());
});

test('HMH lab uses the upstream roomNumber and does not discard priority', () => {
  const rows = parseHmhLab([{ roomNumber: 'K102', currentToken: 'A007', isPriority: true }, { roomNumber: 'K103', currentToken: '00' }, { roomNumber: 'K104', currentToken: 'A012' }]);
  assert.equal(new Set(rows.map(q => q.id)).size, 2);
  assert.equal(rows[0].isPriority, true);
  assert.equal(rows[0].name, 'Lab · Room K102');
});

test('Ungoofaaru parser reads tokens after nested markup and separates consultations', () => {
  const html = `<div class="queue-card"><div><div class="queue-service">X-Ray</div></div><div class="queue-token">XR017</div></div>
  <div class="doctor-card"><div class="doctor-image"></div><div><div class="doctor-name">Example clinician</div><span class="doctor-designation">GP</span><span class="serving-pill status">Serving: 5</span></div></div>`;
  const [service, consult] = parseUrhBoard(html);
  assert.deepEqual([service.name, service.currentNumber, service.counterInfo], ['X-Ray', 'XR017', 'Service']);
  assert.equal(consult.currentNumber, '5');
  assert.throws(() => parseUrhBoard('<title>Error 503</title>'), /unavailable/);
});

test('duplicate aliases do not override a distinct station and exact duplicates collapse', () => {
  const a={id:'lab-1',currentNumber:'2'};
  assert.deepEqual(uniqueStableQueues([a,a,{id:'lab-2',currentNumber:'7'}]),[a,{id:'lab-2',currentNumber:'7'}]);
  assert.deepEqual(uniqueStableQueues([a,{...a,currentNumber:'3'}]),[]);
});

test('VitalCare distinguishes real empty boards from feed errors', async () => {
  assert.deepEqual(parseVitalCare({d:[]}),[]);
  assert.throws(() => parseVitalCare({message:'failure'}), /unavailable/);
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({d:[]}, {status:500});
    assert.equal((await worker.fetch(new Request('https://quepulse.example/api/vitalcare/tokens'), {})).status, 502);
  } finally { globalThis.fetch = real; }
});
