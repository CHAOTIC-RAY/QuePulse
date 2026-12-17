import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
import type { HospitalRegion } from '../data/hospitals';
import type { PublicRoom } from '../../publicQueues';

type Facility = {
  name: string;
  location: string;
  region: HospitalRegion;
  url: string;
  queue?: 'caretrust' | 'aaah' | 'krh';
  officialQueue?: boolean;
};

const facilities: Facility[] = [
  { name: 'Care Trust', location: 'Hulhumalé', region: 'greater-malé', url: 'https://caretrust.mv/queue', queue: 'caretrust' },
  { name: 'Alif Alif Atoll Hospital', location: 'Rasdhoo', region: 'atoll', url: 'https://aaah.gov.mv/queue', queue: 'aaah' },
  { name: 'Kulhudhuffushi Regional Hospital', location: 'Kulhudhuffushi', region: 'north', url: 'https://krh.gov.mv/live-queue', queue: 'krh' },
  { name: 'Noonu Atoll Hospital', location: 'Manadhoo', region: 'north', url: 'https://nah.gov.mv/queue', officialQueue: true },
  { name: 'Tree Top Hospital', location: 'Hulhumalé', region: 'greater-malé', url: 'https://www.treetophospital.com/contact-us' },
  { name: 'Tree Top Clinic', location: 'Malé', region: 'malé', url: 'https://www.treetophospital.com/clinic' },
  { name: 'Medica Hospital', location: 'Malé', region: 'malé', url: 'https://medica.com.mv/contact-us/' },
  { name: 'Addu Equatorial Hospital', location: 'Hithadhoo, Addu', region: 'south', url: 'https://aeh.gov.mv/for-patients-and-visitors/make-or-change-appointment' },
  { name: 'IMDC Multi Speciality Hospital', location: 'Hithadhoo, Addu', region: 'south', url: 'https://imdc.com.mv/contact.html' },
];

function NowServing({ id }: { id: NonNullable<Facility['queue']> }) {
  const [result, setResult] = useState<{ rooms: PublicRoom[]; checkedAt: Date } | 'error' | null>(null);
  useEffect(() => {
    const view = new AbortController();
    let timer: number | undefined;
    const refresh = async () => {
      try {
        const response = await fetch(apiUrl(`/api/public-queue/${id}`), {
          cache: 'no-store', signal: AbortSignal.any([view.signal, AbortSignal.timeout(12_000)]),
        });
        if (!response.ok) throw new Error('Unavailable');
        const rooms: PublicRoom[] = await response.json();
        if (!Array.isArray(rooms)) throw new Error('Invalid queue');
        if (!view.signal.aborted) setResult({ rooms, checkedAt: new Date() });
      } catch {
        if (!view.signal.aborted) setResult('error');
      } finally {
        if (!view.signal.aborted) timer = window.setTimeout(refresh, 30_000);
      }
    };
    void refresh();
    return () => {
      view.abort();
      window.clearTimeout(timer);
    };
  }, [id]);

  const active = result && result !== 'error' ? result.rooms.filter(room => room.token) : [];
  return <div className="pt-3">
    {active.length === 0 && <p role="status" className="text-sm text-[var(--muted)]">
      {!result ? 'Checking the official queue…' : result === 'error'
        ? 'Queue temporarily unavailable. Check the official board.'
        : 'The official board is not showing any active tokens.'}
    </p>}
    {active.length > 0 && <ul className="space-y-1.5" aria-label="Now serving by room">
      {active.map(room => <li key={room.id} className="flex items-baseline justify-between gap-3 text-sm">
        <span>{room.name}</span><strong className="tabular-nums">{room.token}</strong>
      </li>)}
    </ul>}
    {result && result !== 'error' && <p className="mt-2 text-xs text-[var(--muted)]">
      Checked {result.checkedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · Refreshes every 30s · No turn alerts
    </p>}
  </div>;
}

export function MoreFacilities({ region = 'all' }: { region?: HospitalRegion | 'all' }) {
  const [open, setOpen] = useState<Facility['queue']>();
  const shown = facilities.filter(item => region === 'all' || item.region === region || (region === 'atoll' && ['north', 'south'].includes(item.region)));
  if (!shown.length) return null;
  return (
    <section className="dash-section space-y-2" aria-label="More hospitals and clinics">
      <h2 className="dash-section-title">More hospitals &amp; clinics</h2>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {shown.map(item => (
          <article key={item.name} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <p className="text-xs text-[var(--muted)]">{item.location}</p>
            <h3 className="font-bold">{item.name}</h3>
            <div className="flex flex-wrap items-center gap-x-4">
              {item.queue && <button
                type="button" aria-expanded={open === item.queue}
                onClick={() => setOpen(open === item.queue ? undefined : item.queue)}
                className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--primary)]"
              >Now serving <ChevronDown className="h-4 w-4" aria-hidden="true" /></button>}
              <a href={item.url} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--primary)]">
                {item.queue || item.officialQueue ? 'Official queue' : 'Book appointment'}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
            {item.queue && item.queue === open && <NowServing id={item.queue} />}
          </article>
        ))}
      </div>
    </section>
  );
}
