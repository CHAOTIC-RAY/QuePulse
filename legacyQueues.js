import { load } from 'cheerio/slim';

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const token = (value) => {
  const text = clean(value);
  return /\d/.test(text) && !/^0+$/.test(text) ? text : '';
};
const key = (...parts) => parts.map(part => encodeURIComponent(clean(part).toLowerCase())).join(':');
const queue = (id, name, currentNumber, counterInfo, extra = {}) => ({
  id, name, currentNumber, counterInfo, prefix: '', lastUpdated: new Date().toISOString(), ...extra,
});

// Identity is tied to a public station, never the token, response order, or its open state.
export function parseQueueBeeService(data, source) {
  if (!Array.isArray(data)) throw new Error('QueueBee feed unavailable');
  return data.flatMap(dept => (dept.dept_service_data ?? []).flatMap(svc => {
    const current = token(svc.serv_current_serving);
    if (!current) return [];
    const name = clean(svc.serv_label || svc.serv_name) || 'Counter';
    const group = clean(dept.dept_label || dept.dept_name) || 'Live';
    const id = `${source}-dept:${key(dept.dept_id ?? group, svc.serv_id, svc.serv_index ?? name)}`;
    return [queue(id, name, current, /room/i.test(name) ? `Room · ${group}` : group)];
  })).sort((a, b) => a.name.localeCompare(b.name));
}

export function parseHmhLab(rooms) {
  if (!Array.isArray(rooms)) throw new Error('HMH lab feed unavailable');
  return rooms.flatMap(item => {
    const current = token(item.currentToken ?? item.TokenNo);
    const room = clean(item.roomNumber ?? item.RoomID ?? item.id ?? item.RoomLabel);
    if (!current || !room) return [];
    const label = /^room\b/i.test(room) ? room : `Room ${room}`;
    return [queue(`hmh-lab-room:${key(room)}`, clean(item.RoomLabel || item.name) || `Lab · ${label}`, current, `Diagnostics · Lab · ${label}`, {
      isPriority: item.isPriority === true || item.isPriority === 1 || item.isPriority === '1',
    })];
  });
}

export function parseUrhBoard(html) {
  const $ = load(html);
  if (!$('.queue-card,.doctor-card').length && !/URH Q Status|Service Queue Status/i.test($('title, h1, h2, h3').text())) {
    throw new Error('Ungoofaaru queue board unavailable');
  }
  const service = $('.queue-card').toArray().flatMap(el => {
    const part = $(el);
    const name = clean(part.find('.queue-service').first().text());
    const current = token(part.find('.queue-token').first().text());
    return name && current ? [queue(`urh-service:${key(name)}`, name, current, 'Service')] : [];
  });
  const doctors = $('.doctor-card').toArray().flatMap(el => {
    const part = $(el);
    const name = clean(part.find('.doctor-name').first().text());
    const designation = clean(part.find('.doctor-designation').first().text()) || 'Doctor';
    const roomLabel = part.find('[style]').toArray().map(v => clean($(v).text())).find(v => /^(?:room|counter)\s+[\w-]+$/i.test(v)) ?? '';
    const current = token(part.find('.serving-pill').first().text().replace(/^\s*Serving\s*:\s*/i, ''));
    return name && current ? [queue(`urh-doctor:${key(name, designation, roomLabel)}`, name, current, `${designation} · ${roomLabel || 'Consultation'}`)] : [];
  });
  return [...service, ...doctors];
}

export function parseVitalCare(body) {
  if (!Array.isArray(body?.d)) throw new Error('VitalCare queue feed unavailable');
  return body.d.flatMap(item => {
    const current = token(item.TokenNumber);
    const name = clean(item.DocName);
    const room = clean(item.RoomNumber);
    const floor = clean(item.RoomFloor);
    if (!current || !room || name.toUpperCase() === 'CLOSED') return [];
    return [queue(`vc-room:${key(floor, room)}`, name || 'Consultation', current, `Room ${room}${floor ? ` (${floor})` : ''}`)];
  });
}

// Exact duplicates can safely collapse; conflicting tokens for the same physical station must not trigger alerts.
export function uniqueStableQueues(rows) {
  const byId = new Map();
  for (const row of rows) {
    if (!byId.has(row.id)) byId.set(row.id, row);
    else if (byId.get(row.id)?.currentNumber !== row.currentNumber) byId.set(row.id, null);
  }
  return [...byId.values()].filter(Boolean);
}
