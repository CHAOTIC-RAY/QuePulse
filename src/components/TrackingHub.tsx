import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  X,
  Info,
  Settings2,
  ShieldCheck,
  Hash,
  Trash2,
  Vibrate,
  BellRing,
  Pin,
  Building2,
  Layers,
  CheckSquare,
  Square,
  Pencil,
  Loader2,
  CircleDot,
} from 'lucide-react';
import { Queue, SiteSource, TrackingScopeMode, UserTracking } from '../types';
import { HOSPITALS } from '../data/hospitals';
import {
  getNotificationState,
  refreshNotificationState,
  requestNotificationPermission,
  testNotification,
  syncTrackingToServiceWorker,
  clearTrackingNotification,
} from '../lib/notifications';
import { getAlwaysOnNotifications, setAlwaysOnNotifications } from '../lib/alwaysOn';
import { getAlertIslandEnabled, setAlertIslandEnabled } from '../lib/alertIsland';
import { isNativeApp } from '../lib/platform';
import {
  getAlertIslandStatus,
  openAccessibilitySettings,
  openAppSettings,
  openOverlaySettings,
  type AlertIslandStatus,
} from '../lib/nativeTrackingService';
import { queueService } from '../services/queueService';
import {
  QUEUE_CATEGORIES,
  getQueueCategory,
  sortCategories,
} from '../lib/categories';
import {
  buildTrackingPayload,
  describeTrackingScope,
  normalizeTracking,
  type TrackingCategory,
} from '../lib/trackingScope';

interface TrackingHubProps {
  isOpen: boolean;
  onClose: () => void;
  currentSource: SiteSource | null;
  tracking: UserTracking | null;
  onUpdateTracking: (t: UserTracking | null) => void;
  alertIslandEnabled: boolean;
  onAlertIslandChange: (enabled: boolean) => void;
}

type ScopeTab = TrackingScopeMode;

export function TrackingHub({
  isOpen,
  onClose,
  currentSource,
  tracking,
  onUpdateTracking,
  alertIslandEnabled,
  onAlertIslandChange,
}: TrackingHubProps) {
  const [threshold, setThreshold] = useState(() => {
    const saved = localStorage.getItem('mv_queue_notify_threshold');
    return saved ? parseInt(saved, 10) : 2;
  });
  const [tokenInput, setTokenInput] = useState('');
  const [selectedSource, setSelectedSource] = useState<SiteSource>('hmh');
  const [scopeMode, setScopeMode] = useState<ScopeTab>('all');
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<TrackingCategory>('OPD');
  const [queues, setQueues] = useState<Queue[]>([]);
  const [queuesLoading, setQueuesLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [notifMessage, setNotifMessage] = useState<{ text: string; type: 'error' | 'success' } | null>(
    null
  );
  const [permState, setPermState] = useState(getNotificationState());
  const [alwaysOn, setAlwaysOn] = useState(() => getAlwaysOnNotifications());
  const [islandOn, setIslandOn] = useState(alertIslandEnabled);
  const [islandStatus, setIslandStatus] = useState<AlertIslandStatus | null>(null);

  const normalized = tracking ? normalizeTracking(tracking) : null;
  const showForm = !normalized || editing;

  const refreshIslandStatus = async () => {
    if (!isNativeApp()) {
      setIslandStatus(null);
      return;
    }
    setIslandStatus(await getAlertIslandStatus());
  };

  useEffect(() => {
    if (currentSource) setSelectedSource(currentSource);
  }, [currentSource]);

  useEffect(() => {
    if (!isOpen) return;
    refreshNotificationState().then(setPermState);
    setAlwaysOn(tracking?.alwaysOnNotifications ?? getAlwaysOnNotifications());
    setIslandOn(alertIslandEnabled);
    void refreshIslandStatus();
    setEditing(false);
    if (tracking) {
      const n = normalizeTracking(tracking);
      setSelectedSource(n.source);
      setTokenInput(n.myToken);
      setThreshold(n.notifyThreshold);
      setScopeMode(n.scopeMode ?? 'all');
      setSelectedQueueIds(n.queueIds ?? (n.queueId ? [n.queueId] : []));
      if (n.category) setSelectedCategory(n.category);
    } else {
      setTokenInput('');
      setScopeMode('all');
      setSelectedQueueIds([]);
    }
  }, [isOpen, tracking, alertIslandEnabled]);

  useEffect(() => {
    if (!isOpen) return;
    if (scopeMode !== 'rooms' && scopeMode !== 'category') return;

    let cancelled = false;
    setQueuesLoading(true);
    queueService
      .getQueuesForSource(selectedSource)
      .then((data) => {
        if (!cancelled) setQueues(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setQueues([]);
      })
      .finally(() => {
        if (!cancelled) setQueuesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedSource, scopeMode]);

  const availableCategories = useMemo(
    () =>
      sortCategories(
        Array.from(
          new Set(queues.map((q) => getQueueCategory(q.name, q.counterInfo, selectedSource)))
        ) as TrackingCategory[]
      ),
    [queues, selectedSource]
  );

  useEffect(() => {
    if (availableCategories.length && !availableCategories.includes(selectedCategory)) {
      setSelectedCategory(availableCategories[0]);
    }
  }, [availableCategories, selectedCategory]);

  const flash = (text: string, type: 'error' | 'success') => {
    setNotifMessage({ text, type });
    setTimeout(() => setNotifMessage(null), 4000);
  };

  const updateThreshold = (val: number) => {
    setThreshold(val);
    localStorage.setItem('mv_queue_notify_threshold', val.toString());
    if (tracking) {
      const next = normalizeTracking({ ...tracking, notifyThreshold: val });
      onUpdateTracking(next);
    }
  };

  const toggleAlwaysOn = async (enabled: boolean) => {
    setAlwaysOn(enabled);
    setAlwaysOnNotifications(enabled);
    if (tracking) {
      const next = normalizeTracking({ ...tracking, alwaysOnNotifications: enabled });
      onUpdateTracking(next);
      syncTrackingToServiceWorker(next);
    }
    if (!enabled) {
      await clearTrackingNotification();
    }
    if (enabled && permState !== 'granted') {
      await enableNotifications();
    }
  };

  const toggleAlertIsland = async (enabled: boolean) => {
    setIslandOn(enabled);
    setAlertIslandEnabled(enabled);
    onAlertIslandChange(enabled);
    if (enabled && isNativeApp()) {
      const status = await getAlertIslandStatus();
      setIslandStatus(status);
      if (status && !status.accessibilityEnabled) {
        flash(
          'Turn on QuePulse Alert Island in Android Accessibility settings for the system overlay.',
          'error'
        );
      }
    }
  };

  const enableNotifications = async () => {
    const perm = await requestNotificationPermission();
    setPermState(perm);
    if (perm !== 'granted') {
      flash(
        isNativeApp()
          ? 'Allow notifications in Android settings to get alerts.'
          : 'Allow notifications in your browser settings to get alerts.',
        'error'
      );
    } else {
      flash('Notifications enabled!', 'success');
    }
    return perm;
  };

  const toggleQueue = (id: string) => {
    setSelectedQueueIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!tokenInput.trim()) {
      flash('Enter your token number.', 'error');
      return;
    }
    if (scopeMode === 'rooms' && selectedQueueIds.length === 0) {
      flash('Select at least one room.', 'error');
      return;
    }
    if (scopeMode === 'category' && !selectedCategory) {
      flash('Pick a room category.', 'error');
      return;
    }

    let perm = permState;
    if (perm !== 'granted' && perm !== 'denied') {
      perm = await enableNotifications();
    }

    const next = buildTrackingPayload({
      source: selectedSource,
      myToken: tokenInput,
      notifyThreshold: threshold,
      alwaysOnNotifications: alwaysOn,
      scopeMode,
      queueIds: scopeMode === 'rooms' ? selectedQueueIds : undefined,
      category: scopeMode === 'category' ? selectedCategory : undefined,
    });

    onUpdateTracking(next);
    syncTrackingToServiceWorker(next);
    setEditing(false);

    if (perm === 'denied') {
      flash(
        `Saved tracking for ${next.myToken}, but notifications are blocked — enable them to get alerts.`,
        'error'
      );
    } else if (perm !== 'granted') {
      flash(
        `Tracking ${next.myToken} · ${describeTrackingScope(next)}. Allow notifications when prompted.`,
        'success'
      );
    } else {
      flash(`Tracking token ${next.myToken} · ${describeTrackingScope(next)}`, 'success');
    }
  };

  const clearTracking = async () => {
    onUpdateTracking(null);
    syncTrackingToServiceWorker(null);
    await clearTrackingNotification();
    setEditing(false);
    setTokenInput('');
    setSelectedQueueIds([]);
    setScopeMode('all');
    flash('Tracking cleared.', 'success');
  };

  const runTest = async () => {
    const result = await testNotification();
    flash(result.message, result.ok ? 'success' : 'error');
    setPermState(await refreshNotificationState());
  };

  const scopeTabs: { id: ScopeTab; label: string; icon: typeof Building2 }[] = [
    { id: 'all', label: 'Hospital', icon: Building2 },
    { id: 'rooms', label: 'Rooms', icon: CheckSquare },
    { id: 'category', label: 'Category', icon: Layers },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200]"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed bottom-0 left-0 right-0 z-[210] rounded-t-3xl p-5 pb-8 safe-bottom max-h-[92dvh] overflow-y-auto sheet-surface"
          >
            <div className="w-10 h-1 bg-[var(--border)] rounded-full mx-auto mb-5" />

            <div className="flex justify-between items-center mb-5">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl brand-gradient flex items-center justify-center">
                  <BellRing className="w-4 h-4 text-white" />
                </div>
                <h3 className="text-lg font-black">Smart Alerts</h3>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full border border-[var(--border)]"
                style={{ background: 'var(--surface)' }}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {permState === 'denied' && (
              <div
                className="w-full mb-4 p-3 rounded-xl text-left flex items-center gap-3 border border-red-500/20"
                style={{ background: 'rgba(239,68,68,0.08)' }}
              >
                <Bell className="w-5 h-5 text-red-500 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-red-600 dark:text-red-400">
                    Notifications blocked
                  </p>
                  <p className="text-xs text-red-600/80">
                    {isNativeApp()
                      ? 'Enable them in Android Settings → Apps → QuePulse → Notifications.'
                      : 'Enable them in your browser site settings, then tap Test.'}
                  </p>
                </div>
              </div>
            )}

            {permState !== 'granted' && permState !== 'denied' && (
              <button
                onClick={enableNotifications}
                className="w-full mb-4 p-3 rounded-xl text-left flex items-center gap-3 border border-amber-500/20"
                style={{ background: 'rgba(249,168,37,0.1)' }}
              >
                <Bell className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-400">
                    Enable notifications
                  </p>
                  <p className="text-xs text-amber-600/80">Required for mobile & desktop alerts</p>
                </div>
              </button>
            )}

            <AnimatePresence>
              {notifMessage && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className={`mb-4 p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                    notifMessage.type === 'error'
                      ? 'bg-red-500/10 text-red-600 border border-red-500/20'
                      : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                  }`}
                >
                  <Info className="w-4 h-4 shrink-0" />
                  {notifMessage.text}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-4">
              {normalized && !editing && (
                <div
                  className="p-4 rounded-2xl border border-[var(--primary)]/20"
                  style={{ background: 'rgba(123,67,151,0.08)' }}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      <span className="text-xs font-bold text-emerald-600 uppercase">Active</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditing(true)}
                        className="text-[10px] font-bold text-[var(--primary)] flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        onClick={clearTracking}
                        className="text-[10px] font-bold text-red-500 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Clear
                      </button>
                    </div>
                  </div>
                  <p className="text-lg font-black">
                    {HOSPITALS.find((h) => h.id === normalized.source)?.name}
                  </p>
                  <p className="text-sm text-[var(--muted)]">
                    Token{' '}
                    <span className="font-bold text-[var(--primary)] tabular-nums">
                      {normalized.myToken}
                    </span>
                    {' · '}
                    {describeTrackingScope(normalized)}
                    {' · '}
                    {normalized.notifyThreshold} away
                  </p>
                  <button
                    onClick={runTest}
                    className="mt-3 w-full py-2.5 rounded-xl brand-gradient text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Vibrate className="w-4 h-4" /> Send test notification
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold">Alert island</p>
                      <p className="text-[10px] text-[var(--muted)]">Top overlay for tracked rooms</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={islandOn}
                      onClick={() => void toggleAlertIsland(!islandOn)}
                      className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                        islandOn ? 'brand-gradient' : 'bg-[var(--border)]'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          islandOn ? 'translate-x-5' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {isNativeApp() && islandOn && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await openAccessibilitySettings();
                        if (!ok) flash('Could not open Accessibility settings.', 'error');
                        else flash('Enable QuePulse Alert Island, then return here.', 'success');
                        setTimeout(() => void refreshIslandStatus(), 1200);
                      }}
                      className="mt-2 w-full py-2.5 rounded-xl border border-[var(--border)] text-[11px] font-bold"
                      style={{ background: 'var(--surface)' }}
                    >
                      {islandStatus?.accessibilityEnabled
                        ? 'Accessibility on · Open settings'
                        : 'Open Android Accessibility settings'}
                    </button>
                  )}
                </div>
              )}

              {showForm && (
                <>
                  <div
                    className="p-4 rounded-2xl border border-[var(--border)]"
                    style={{ background: 'var(--surface)' }}
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <Building2 className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-xs font-bold text-[var(--primary)] uppercase">
                        Hospital
                      </span>
                    </div>
                    <div className="chip-scroll mb-3">
                      {HOSPITALS.map((h) => (
                        <button
                          key={h.id}
                          onClick={() => {
                            setSelectedSource(h.id);
                            setSelectedQueueIds([]);
                          }}
                          className={`region-chip ${selectedSource === h.id ? 'region-chip-active' : ''}`}
                        >
                          {selectedSource === h.id && (
                            <span className="region-chip-bg absolute inset-0 rounded-full" />
                          )}
                          <span className="relative z-10 flex items-center gap-1.5">
                            <img src={h.logo} alt="" className="w-4 h-4 rounded" />
                            {h.shortName}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 mb-2">
                      <Hash className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-xs font-bold text-[var(--primary)] uppercase">
                        Your token
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Your token #"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-transparent font-bold text-sm tabular-nums mb-3"
                    />

                    <div className="flex items-center gap-2 mb-2">
                      <Layers className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-xs font-bold text-[var(--primary)] uppercase">
                        Alert scope
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 mb-3">
                      {scopeTabs.map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setScopeMode(id)}
                          className={`py-2.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 ${
                            scopeMode === id
                              ? 'brand-gradient text-white'
                              : 'border border-[var(--border)] text-[var(--muted)]'
                          }`}
                          style={scopeMode === id ? undefined : { background: 'var(--surface-elevated)' }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      ))}
                    </div>

                    {scopeMode === 'all' && (
                      <p className="text-[10px] text-[var(--muted)]">
                        Alerts fire for any room in this hospital when your token is near.
                      </p>
                    )}

                    {scopeMode === 'category' && (
                      <div>
                        {queuesLoading ? (
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)] py-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading categories…
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {(availableCategories.length
                              ? availableCategories
                              : (QUEUE_CATEGORIES.filter((c) => c !== 'All') as TrackingCategory[])
                            ).map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-3 py-2 rounded-xl text-[11px] font-bold ${
                                  selectedCategory === cat
                                    ? 'brand-gradient text-white'
                                    : 'border border-[var(--border)] text-[var(--muted)]'
                                }`}
                                style={
                                  selectedCategory === cat
                                    ? undefined
                                    : { background: 'var(--surface-elevated)' }
                                }
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                        )}
                        <p className="text-[10px] text-[var(--muted)] mt-2">
                          Track every room in the {selectedCategory} category.
                        </p>
                      </div>
                    )}

                    {scopeMode === 'rooms' && (
                      <div>
                        {queuesLoading ? (
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)] py-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading rooms…
                          </div>
                        ) : queues.length === 0 ? (
                          <p className="text-[10px] text-[var(--muted)] py-2">
                            No live rooms right now. Try again in a moment.
                          </p>
                        ) : (
                          <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-xl border border-[var(--border)] p-2">
                            {queues.map((q) => {
                              const checked = selectedQueueIds.includes(q.id);
                              const cat = getQueueCategory(q.name, q.counterInfo, selectedSource);
                              return (
                                <button
                                  key={q.id}
                                  type="button"
                                  onClick={() => toggleQueue(q.id)}
                                  className={`w-full flex items-center gap-2 p-2 rounded-lg text-left text-xs ${
                                    checked ? 'bg-[var(--primary)]/10' : ''
                                  }`}
                                >
                                  {checked ? (
                                    <CheckSquare className="w-4 h-4 text-[var(--primary)] shrink-0" />
                                  ) : (
                                    <Square className="w-4 h-4 text-[var(--muted)] shrink-0" />
                                  )}
                                  <span className="flex-1 min-w-0">
                                    <span className="font-bold block truncate">{q.name}</span>
                                    <span className="text-[10px] text-[var(--muted)]">
                                      {cat} · now {q.currentNumber}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <p className="text-[10px] text-[var(--muted)] mt-2">
                          {selectedQueueIds.length === 0
                            ? 'Select one or more rooms.'
                            : `${selectedQueueIds.length} room${selectedQueueIds.length === 1 ? '' : 's'} selected.`}
                        </p>
                      </div>
                    )}
                  </div>

                  <div
                    className="p-4 rounded-2xl border border-[var(--border)]"
                    style={{ background: 'var(--surface)' }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Settings2 className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-xs font-bold uppercase text-[var(--muted)]">
                        Alert distance
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 5, 10].map((val) => (
                        <button
                          key={val}
                          onClick={() => updateThreshold(val)}
                          className={`py-2 rounded-lg text-[10px] font-bold ${
                            threshold === val
                              ? 'brand-gradient text-white'
                              : 'border border-[var(--border)] text-[var(--muted)]'
                          }`}
                          style={
                            threshold === val ? undefined : { background: 'var(--surface-elevated)' }
                          }
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-[var(--muted)] mt-2">
                      Notify when your token is this many numbers away
                    </p>
                  </div>

                  <div
                    className="p-4 rounded-2xl border border-[var(--border)] space-y-3"
                    style={{ background: 'var(--surface)' }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <CircleDot className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-bold">Alert island</p>
                          <p className="text-[10px] text-[var(--muted)] leading-relaxed mt-0.5">
                            In-app island while open. On Android, enable Accessibility so it stays on top when the app is minimized.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={islandOn}
                        onClick={() => void toggleAlertIsland(!islandOn)}
                        className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                          islandOn ? 'brand-gradient' : 'bg-[var(--border)]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            islandOn ? 'translate-x-5' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {isNativeApp() && islandOn && (
                      <div className="rounded-xl border border-[var(--border)] p-3 space-y-2" style={{ background: 'var(--surface-elevated)' }}>
                        <p className="text-[11px] font-bold text-[var(--foreground)]">
                          Android accessibility
                        </p>
                        <p className="text-[10px] text-[var(--muted)] leading-relaxed">
                          {islandStatus?.accessibilityEnabled
                            ? islandStatus.serviceRunning
                              ? 'Alert Island service is on — overlay can show above other apps.'
                              : 'QuePulse is enabled in Accessibility. Open QuePulse once if the island is not visible yet.'
                            : 'Enable Installed apps → QuePulse Alert Island in Accessibility so the overlay can appear over other apps.'}
                        </p>
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await openAccessibilitySettings();
                              if (!ok) flash('Could not open Accessibility settings.', 'error');
                              else flash('Enable QuePulse Alert Island, then return here.', 'success');
                              setTimeout(() => void refreshIslandStatus(), 1200);
                            }}
                            className="w-full py-2.5 rounded-xl brand-gradient text-white text-[11px] font-bold"
                          >
                            Open Accessibility settings
                          </button>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await openOverlaySettings();
                                setTimeout(() => void refreshIslandStatus(), 1200);
                              }}
                              className="py-2 rounded-xl border border-[var(--border)] text-[10px] font-bold text-[var(--muted)]"
                              style={{ background: 'var(--surface)' }}
                            >
                              Display over apps
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await openAppSettings();
                                setTimeout(() => void refreshIslandStatus(), 1200);
                              }}
                              className="py-2 rounded-xl border border-[var(--border)] text-[10px] font-bold text-[var(--muted)]"
                              style={{ background: 'var(--surface)' }}
                            >
                              App settings
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => void refreshIslandStatus()}
                            className="w-full py-2 text-[10px] font-bold text-[var(--primary)]"
                          >
                            Refresh status
                            {islandStatus
                              ? ` · A11y ${islandStatus.accessibilityEnabled ? 'on' : 'off'}`
                              : ''}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {isNativeApp() && (
                    <div
                      className="p-4 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-3"
                      style={{ background: 'var(--surface)' }}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Pin className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-bold">Always-on notification</p>
                          <p className="text-[10px] text-[var(--muted)] leading-relaxed mt-0.5">
                            Live token, queue position & ETA in your notification shade.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={alwaysOn}
                        onClick={() => toggleAlwaysOn(!alwaysOn)}
                        className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                          alwaysOn ? 'brand-gradient' : 'bg-[var(--border)]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            alwaysOn ? 'translate-x-5' : ''
                          }`}
                        />
                      </button>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {editing && (
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="flex-1 py-3 rounded-xl font-bold text-sm border border-[var(--border)]"
                        style={{ background: 'var(--surface)' }}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={!tokenInput.trim()}
                      className="flex-[2] py-3 rounded-xl brand-gradient text-white font-bold text-sm disabled:opacity-40"
                    >
                      {editing ? 'Save changes' : 'Start tracking'}
                    </button>
                  </div>
                </>
              )}

              {(!normalized || editing) && (
                <button
                  onClick={runTest}
                  className="w-full py-3 rounded-xl border border-dashed border-[var(--border)] text-xs font-bold text-[var(--muted)] flex items-center justify-center gap-2"
                >
                  <Vibrate className="w-4 h-4" /> Send test notification
                </button>
              )}

              <p className="text-[10px] text-[var(--muted)] leading-relaxed px-1">
                Selections are saved on this device. Alerts only fire for your chosen hospital scope.
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
