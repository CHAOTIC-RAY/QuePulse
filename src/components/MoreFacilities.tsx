import { ArrowUpRight } from 'lucide-react';
import type { HospitalRegion } from '../data/hospitals';

const facilities: { name: string; location: string; region: HospitalRegion; url: string }[] = [
  { name: 'Tree Top Hospital', location: 'Hulhumalé', region: 'greater-malé', url: 'https://www.treetophospital.com/contact-us' },
  { name: 'Tree Top Clinic', location: 'Malé', region: 'malé', url: 'https://www.treetophospital.com/clinic' },
  { name: 'Medica Hospital', location: 'Malé', region: 'malé', url: 'https://medica.com.mv/contact-us/' },
  { name: 'Addu Equatorial Hospital', location: 'Hithadhoo, Addu', region: 'south', url: 'https://aeh.gov.mv/for-patients-and-visitors/make-or-change-appointment' },
  { name: 'IMDC Multi Speciality Hospital', location: 'Hithadhoo, Addu', region: 'south', url: 'https://imdc.com.mv/contact.html' },
];

export function MoreFacilities({ region = 'all' }: { region?: HospitalRegion | 'all' }) {
  const shown = facilities.filter(item => region === 'all' || item.region === region || (region === 'atoll' && item.region === 'south'));
  if (!shown.length) return null;
  return (
    <section className="dash-section space-y-2" aria-label="Appointments">
      <h2 className="dash-section-title">Appointments</h2>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {shown.map(item => (
          <article key={item.name} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <p className="text-xs text-[var(--muted)]">{item.location}</p>
            <h3 className="font-bold">{item.name}</h3>
            <a href={item.url} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--primary)]">
              Book appointment <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
