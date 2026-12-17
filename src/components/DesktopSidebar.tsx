import { Smartphone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function DesktopSidebar() {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-72 xl:w-80 shrink-0 sticky top-[3.5rem] h-[calc(100dvh-3.5rem)] p-5 border-r border-[var(--border)]">
      <div className="mb-8">
        <BrandLogo size="lg" />
        <p className="text-sm text-[var(--muted)] mt-3 leading-relaxed">
          Live hospital queue tracking for the Maldives. Pick a hospital to view counters and set token alerts.
        </p>
      </div>

      <div className="liquid-glass rounded-2xl p-5 mb-5">
        <div className="flex items-center gap-2 mb-3">
          <Smartphone className="w-4 h-4 text-[var(--primary)]" />
          <h2 className="text-sm font-bold">Android download paused</h2>
        </div>
        <p className="text-xs text-[var(--muted)] leading-relaxed">
          The current APK cannot update some existing installs. Keep your app installed to preserve saved
          alerts, or use QuePulse in your browser while a compatible update is prepared.
        </p>
      </div>

      <div className="mt-auto pt-4 border-t border-[var(--border)] text-[10px] text-[var(--muted)] space-y-1.5">
        <p>Open source · Not affiliated with hospitals</p>
        <p>
          <a href="mailto:chaos.studio.mv@gmail.com" className="text-[var(--primary)] hover:underline">
            chaos.studio.mv@gmail.com
          </a>
        </p>
        <p>
          <a href="https://portfolio.chaoticstudio.workers.dev/studio" target="_blank" rel="noopener noreferrer" className="hover:underline">
            chaos.studio
          </a>
          {' · '}
          <a href="https://t.me/+9609401011" className="hover:underline">+960 9401011</a>
        </p>
      </div>
    </aside>
  );
}
