import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  CircleDot,
  ExternalLink,
  Info,
  Moon,
  RefreshCw,
  Settings2,
  Shield,
  Sun,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { isNativeApp } from '../lib/platform';
import { setAlertIslandEnabled } from '../lib/alertIsland';
import { getAlwaysOnNotifications, setAlwaysOnNotifications } from '../lib/alwaysOn';
import {
  getAlertIslandStatus,
  openAccessibilitySettings,
  openAppSettings,
  openOverlaySettings,
  type AlertIslandStatus,
} from '../lib/nativeTrackingService';
import {
  getNotificationState,
  refreshNotificationState,
  requestNotificationPermission,
  testNotification,
  type NotificationState,
} from '../lib/notifications';
import type { UserTracking } from '../types';
import { normalizeTracking } from '../lib/trackingScope';
import { HOSPITAL_MAP } from '../data/hospitals';

interface SettingsScreenProps {
  tracking: UserTracking | null;
  alertIslandEnabled: boolean;
  onAlertIslandChange: (enabled: boolean) => void;
  onOpenAlerts: () => void;
  onAlwaysOnChange?: (enabled: boolean) => void;
}

export function SettingsScreen({
  tracking,
  alertIslandEnabled,
  onAlertIslandChange,
  onOpenAlerts,
  onAlwaysOnChange,
}: SettingsScreenProps) {
  const { isDark, toggle } = useTheme();
  const [islandOn, setIslandOn] = useState(alertIslandEnabled);
  const [alwaysOn, setAlwaysOn] = useState(() => getAlwaysOnNotifications());
  const [permState, setPermState] = useState<NotificationState>(getNotificationState());
  const [islandStatus, setIslandStatus] = useState<AlertIslandStatus | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const normalized = tracking ? normalizeTracking(tracking) : null;

  useEffect(() => {
    setIslandOn(alertIslandEnabled);
  }, [alertIslandEnabled]);

  useEffect(() => {
    void refreshNotificationState().then(setPermState);
    if (isNativeApp()) {
      void getAlertIslandStatus().then(setIslandStatus);
    }
  }, []);

  const flash = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage(null), 3500);
  };

  const toggleIsland = async (enabled: boolean) => {
    setIslandOn(enabled);
    setAlertIslandEnabled(enabled);
    onAlertIslandChange(enabled);
    if (enabled && isNativeApp()) {
      const status = await getAlertIslandStatus();
      setIslandStatus(status);
      if (status && !status.accessibilityEnabled) {
        flash('Enable QuePulse Alert Island in Accessibility for the overlay when minimized.');
      }
    }
  };

  const toggleAlwaysOn = (enabled: boolean) => {
    setAlwaysOn(enabled);
    setAlwaysOnNotifications(enabled);
    onAlwaysOnChange?.(enabled);
  };

  return (
    <div className="mobile-dash pb-2">
      <header className="dash-top dash-header">
        <div className="flex items-center gap-3">
          <div className="bento-icon-tile">
            <Settings2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight">Settings</h1>
            <p className="text-xs text-[var(--muted)] mt-0.5">Appearance, alerts & island</p>
          </div>
        </div>
      </header>

      {message && (
        <motion.p
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bento-toast mb-4"
        >
          <Info className="w-3.5 h-3.5 shrink-0" />
          {message}
        </motion.p>
      )}

      <section className="bento-grid mb-5">
        <div className="bento-card bento-card--wide">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              {isDark ? <Moon className="w-4 h-4 text-[var(--primary)] mt-0.5" /> : <Sun className="w-4 h-4 text-[var(--primary)] mt-0.5" />}
              <div>
                <p className="text-sm font-bold">Appearance</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">
                  {isDark ? 'Dark glass theme' : 'Light glass theme'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isDark}
              onClick={toggle}
              className={`ios-switch ${isDark ? 'ios-switch-on' : ''}`}
            >
              <span className="ios-switch-knob" />
            </button>
          </div>
        </div>

        <div className="bento-card bento-card--wide">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <Bell className="w-4 h-4 text-[var(--primary)] mt-0.5" />
              <div>
                <p className="text-sm font-bold">Notifications</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">
                  {permState === 'granted'
                    ? 'Allowed'
                    : permState === 'denied'
                      ? 'Blocked in system settings'
                      : 'Not enabled yet'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (permState === 'denied') {
                  flash(
                    isNativeApp()
                      ? 'Open App settings to allow notifications.'
                      : 'Enable notifications in browser site settings.'
                  );
                  return;
                }
                const next = await requestNotificationPermission();
                setPermState(next);
                flash(next === 'granted' ? 'Notifications enabled' : 'Permission not granted');
              }}
              className="bento-chip-btn"
            >
              {permState === 'granted' ? 'Enabled' : 'Enable'}
            </button>
          </div>
          <button
            type="button"
            onClick={async () => {
              const result = await testNotification();
              setPermState(await refreshNotificationState());
              flash(result.message);
            }}
            className="mt-3 w-full bento-secondary-btn"
          >
            Send test notification
          </button>
        </div>
      </section>

      <section className="mb-5">
        <p className="bento-section-label">Alert Island</p>
        <div className="bento-card bento-card--stack">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <CircleDot className="w-4 h-4 text-[var(--primary)] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold">Show when minimized</p>
                <p className="text-[11px] text-[var(--muted)] leading-relaxed mt-0.5">
                  Floating island over other apps with your token and closest room. Hidden while QuePulse is open.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={islandOn}
              onClick={() => void toggleIsland(!islandOn)}
              className={`ios-switch ${islandOn ? 'ios-switch-on' : ''}`}
            >
              <span className="ios-switch-knob" />
            </button>
          </div>

          {islandOn && (
            <div className="bento-inset mt-3 space-y-2">
              <p className="text-[11px] text-[var(--muted)] leading-relaxed">
                {isNativeApp()
                  ? islandStatus?.accessibilityEnabled
                    ? 'Accessibility is on. Minimize the app to see the island.'
                    : 'Turn on Installed apps → QuePulse Alert Island in Accessibility.'
                  : 'Install the Android APK for the system overlay. On web/PWA, alerts use notifications instead.'}
              </p>

              {isNativeApp() && (
                <div className="grid gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await openAccessibilitySettings();
                      flash('Enable QuePulse Alert Island, then return here.');
                      setTimeout(() => void getAlertIslandStatus().then(setIslandStatus), 1200);
                    }}
                    className="bento-primary-btn inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Accessibility settings
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void openOverlaySettings()}
                      className="bento-secondary-btn text-[11px]"
                    >
                      Display over apps
                    </button>
                    <button
                      type="button"
                      onClick={() => void openAppSettings()}
                      className="bento-secondary-btn text-[11px]"
                    >
                      App settings
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void getAlertIslandStatus().then(setIslandStatus)}
                    className="text-[11px] font-bold text-[var(--primary)] inline-flex items-center justify-center gap-1.5 py-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Refresh status
                    {islandStatus
                      ? ` · A11y ${islandStatus.accessibilityEnabled ? 'on' : 'off'}`
                      : ''}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {isNativeApp() && (
        <section className="mb-5">
          <p className="bento-section-label">Android tracking</p>
          <div className="bento-card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <Shield className="w-4 h-4 text-[var(--primary)] mt-0.5" />
                <div>
                  <p className="text-sm font-bold">Always-on notification</p>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-relaxed">
                    Keep a live status notification while tracking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={alwaysOn}
                onClick={() => toggleAlwaysOn(!alwaysOn)}
                className={`ios-switch ${alwaysOn ? 'ios-switch-on' : ''}`}
              >
                <span className="ios-switch-knob" />
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="mb-5">
        <p className="bento-section-label">Tracking</p>
        <div className="bento-card">
          {normalized ? (
            <div className="space-y-3">
              <p className="text-sm font-bold">
                {HOSPITAL_MAP[normalized.source]?.name ?? normalized.source}
              </p>
              <p className="text-[11px] text-[var(--muted)]">
                Token {normalized.myToken} · active on this device
              </p>
              <button type="button" onClick={onOpenAlerts} className="w-full bento-primary-btn">
                Manage smart alerts
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-[var(--muted)]">No active token tracking.</p>
              <button type="button" onClick={onOpenAlerts} className="w-full bento-secondary-btn">
                Set up alerts
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
