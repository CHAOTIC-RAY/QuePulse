import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Home, Bell, Hospital, Settings2 } from 'lucide-react';

export type BottomTab = 'home' | 'hospitals' | 'alerts' | 'settings';

interface BottomNavProps {
  activeTab: BottomTab;
  hasTracking: boolean;
  onHome: () => void;
  onHospitals: () => void;
  onAlerts: () => void;
  onSettings: () => void;
}

function NavButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ios-nav-item ${active ? 'ios-nav-item-active' : ''}`}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
    >
      {active && (
        <motion.span
          layoutId="nav-glow"
          className="ios-nav-glow"
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        />
      )}
      <span className="relative z-10 flex flex-col items-center gap-0.5">{children}</span>
    </button>
  );
}

export function BottomNav({
  activeTab,
  hasTracking,
  onHome,
  onHospitals,
  onAlerts,
  onSettings,
}: BottomNavProps) {
  return (
    <nav className="ios-nav lg:hidden safe-bottom" aria-label="Main navigation">
      <div className="ios-nav-pill ios-nav-pill--4">
        <NavButton label="Home" active={activeTab === 'home'} onClick={onHome}>
          <Home className="w-[18px] h-[18px]" strokeWidth={activeTab === 'home' ? 2.5 : 2} />
          <span className="text-[9px] font-bold tracking-wide">Home</span>
        </NavButton>

        <NavButton label="Hospitals" active={activeTab === 'hospitals'} onClick={onHospitals}>
          <Hospital className="w-[18px] h-[18px]" strokeWidth={activeTab === 'hospitals' ? 2.5 : 2} />
          <span className="text-[9px] font-bold tracking-wide">Hospitals</span>
        </NavButton>

        <NavButton label="Alerts" active={activeTab === 'alerts'} onClick={onAlerts}>
          <span className="relative">
            <Bell className="w-[18px] h-[18px]" strokeWidth={activeTab === 'alerts' ? 2.5 : 2} />
            {hasTracking && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--nav-glass-bg)]" />
            )}
          </span>
          <span className="text-[9px] font-bold tracking-wide">Alerts</span>
        </NavButton>

        <NavButton label="Settings" active={activeTab === 'settings'} onClick={onSettings}>
          <Settings2 className="w-[18px] h-[18px]" strokeWidth={activeTab === 'settings' ? 2.5 : 2} />
          <span className="text-[9px] font-bold tracking-wide">Settings</span>
        </NavButton>
      </div>
    </nav>
  );
}
