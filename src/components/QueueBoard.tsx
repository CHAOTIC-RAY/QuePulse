import { isExactCallSource } from '../lib/tokenMatch';
import { useState, useEffect, useRef } from 'react';
import {
  Bell,
  BellOff,
  Search,
  ChevronRight,
  History,
  X,
  RefreshCw,
  AlertTriangle,
  ArrowLeft,
  Clock,
  Zap,
  CheckSquare,
  Square,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SiteSource, Queue, UserTracking } from '../types';
import { HOSPITAL_MAP } from '../data/hospitals';
import { HospitalLogo } from './HospitalLogo';
import { CategoryChips } from './CategoryChips';
import { getQueueCategory, sortCategories, QueueCategory } from '../lib/categories';
import {
  prepareQueuesForDisplay,
  getRoomEtaText,
  getWaitEtaText,
} from '../lib/queueTiming';
import {
  requestNotificationPermission,
  syncTrackingToServiceWorker,
} from '../lib/notifications';
import { getAlwaysOnNotifications } from '../lib/alwaysOn';
import { useQueuePolling } from '../hooks/useQueuePolling';
import {
  buildTrackingPayload,
  describeTrackingScope,
  getTrackingKeepIds,
  normalizeTracking,
  queueMatchesTrackingScope,
} from '../lib/trackingScope';
import { findTrackedQueue } from '../lib/trackingStatus';

const LONG_PRESS_MS = 420;

interface QueueBoardProps {
  source: SiteSource;
  tracking: UserTracking | null;
  onUpdateTracking: (t: UserTracking | null) => void;
  onBack?: () => void;
}

export function QueueBoard({ source, tracking, onUpdateTracking, onBack }: QueueBoardProps) {
  const hospital = HOSPITAL_MAP[source];
  const exactCall = isExactCallSource(source);
  const { queues: rawQueues, loading, error, refresh } = useQueuePolling(source);
  const [queues, setQueues] = useState<Queue[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<QueueCategory>('All');
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null);
  const [setupTrackMode, setSetupTrackMode] = useState(false);
  const [setupToken, setSetupToken] = useState('');
  const [setupThreshold, setSetupThreshold] = useState(() => {
    const saved = localStorage.getItem('mv_queue_notify_threshold');
    return saved ? parseInt(saved, 10) : 2;
  });
  const [historyMap, setHistoryMap] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem('mv_queue_history') || '{}');
    } catch {
      return {};
    }
  });
  const [multiSelectIds, setMultiSelectIds] = useState<string[]>([]);
  const [multiToken, setMultiToken] = useState('');
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const multiSelectMode = multiSelectIds.length > 0;

  useEffect(() => {
    setCategory('All');
    setSearchTerm('');
    setSelectedQueueId(null);
    setMultiSelectIds([]);
    setMultiToken('');
  }, [source]);

  useEffect(() => {
    return () => {
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    };
  }, []);

  useEffect(() => {
    const keepIds =
      tracking?.source === source ? getTrackingKeepIds(tracking) : undefined;
    const { queues: enriched, historyMap: history } = prepareQueuesForDisplay(rawQueues, {
      keepIds,
    });
    setHistoryMap(history);
    setQueues(enriched);

    if (tracking && tracking.source === source) {
      syncTrackingToServiceWorker(normalizeTracking(tracking));
    }
  }, [rawQueues, tracking, source]);

  const handleSaveTracking = async () => {
    if (!setupToken || !activeSelectedQueue) return;
    const perm = await requestNotificationPermission();
    if (perm !== 'granted') {
      // Soft-fail: still save tracking; Alerts tab can re-request permission.
      console.warn('Notification permission not granted:', perm);
    }

    // If already tracking rooms in this hospital, add this room to the multi-select.
    let queueIds = [activeSelectedQueue.id];
    if (
      tracking &&
      tracking.source === source &&
      normalizeTracking(tracking).scopeMode === 'rooms' &&
      tracking.myToken === setupToken
    ) {
      const existing = new Set(getTrackingKeepIds(tracking) ?? []);
      existing.add(activeSelectedQueue.id);
      queueIds = Array.from(existing);
    }

    const next = buildTrackingPayload({
      source,
      myToken: setupToken,
      notifyThreshold: setupThreshold,
      alwaysOnNotifications: getAlwaysOnNotifications(),
      scopeMode: 'rooms',
      queueIds,
    });
    onUpdateTracking(next);
    syncTrackingToServiceWorker(next);
    localStorage.setItem('mv_queue_notify_threshold', setupThreshold.toString());
    setSetupTrackMode(false);
    setSelectedQueueId(null);
    setSetupToken('');
  };

  const clearTracking = () => {
    onUpdateTracking(null);
    syncTrackingToServiceWorker(null);
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const toggleMultiSelect = (queueId: string) => {
    setMultiSelectIds((prev) =>
      prev.includes(queueId) ? prev.filter((id) => id !== queueId) : [...prev, queueId]
    );
  };

  const startMultiSelect = (queueId: string) => {
    longPressTriggered.current = true;
    setSelectedQueueId(null);
    setSetupTrackMode(false);
    setMultiSelectIds((prev) => (prev.includes(queueId) ? prev : [...prev, queueId]));
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(18);
    }
  };

  const handleSaveMultiTracking = async () => {
    if (!multiToken.trim() || multiSelectIds.length === 0) return;
    const perm = await requestNotificationPermission();
    if (perm !== 'granted') {
      console.warn('Notification permission not granted:', perm);
    }
    const next = buildTrackingPayload({
      source,
      myToken: multiToken.trim(),
      notifyThreshold: setupThreshold,
      alwaysOnNotifications: getAlwaysOnNotifications(),
      scopeMode: 'rooms',
      queueIds: multiSelectIds,
    });
    onUpdateTracking(next);
    syncTrackingToServiceWorker(next);
    localStorage.setItem('mv_queue_notify_threshold', setupThreshold.toString());
    setMultiSelectIds([]);
    setMultiToken('');
  };

  const filteredQueues = queues.filter((q) => {
    const matchesSearch =
      q.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.counterInfo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.currentNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const cat = getQueueCategory(q.name, q.counterInfo, source);
    const matchesCategory = category === 'All' || cat === category;
    return matchesSearch && matchesCategory;
  });

  const availableCategories = sortCategories(
    Array.from(
      new Set(queues.map((q) => getQueueCategory(q.name, q.counterInfo, source)))
    ) as Exclude<QueueCategory, 'All'>[]
  );

  const grouped = availableCategories
    .filter((cat) => category === 'All' || cat === category)
    .map((cat) => ({
      cat,
      items: filteredQueues.filter((q) => getQueueCategory(q.name, q.counterInfo, source) === cat),
    }))
    .filter((g) => g.items.length > 0);

  const normalizedTracking =
    tracking && tracking.source === source ? normalizeTracking(tracking) : null;
  const priorRoomSelection = normalizedTracking?.scopeMode === 'rooms' && normalizedTracking.queueIds?.some(id =>
    (/^(igmh|vilimale|dharumavantha)-[^:]+$/.test(id) || id === 'hmh-lab-undefined' ||
      /^urh-[sd]-\d+$/.test(id) || /^vc-\d+$/.test(id))
  );
  const activeTrackedQueue = normalizedTracking
    ? findTrackedQueue(normalizedTracking, queues)
    : null;
  const activeSelectedQueue = selectedQueueId
    ? queues.find((q) => q.id === selectedQueueId) ?? null
    : null;
  const isQueueTracked = (queue: Queue) =>
    !!normalizedTracking && queueMatchesTrackingScope(normalizedTracking, queue, source);

  if (loading && queues.length === 0) {
    return (
      <div className="space-y-3 px-1">
        <div className="h-8 bg-[var(--surface)] rounded-lg w-40 animate-pulse" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-16 bg-[var(--surface)] rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-32 md:pb-8">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-bold text-[var(--primary)] min-h-11 -ml-1 px-1 safe-top focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      )}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <HospitalLogo hospital={hospital} slot="wide" size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Live</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight truncate">{hospital.name}</h2>
            <p className="text-xs text-[var(--muted)]">{hospital.location}</p>
          </div>
        </div>
        <button
          onClick={() => void refresh()}
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-[var(--border)]"
          style={{ background: 'var(--surface)' }}
          aria-label="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </motion.div>

      {priorRoomSelection && (
        <p className="rounded-xl border border-amber-500/20 p-3 text-sm">
          Counter IDs changed. Select your room again to resume alerts.
        </p>
      )}

      {error && (
        <div className="flex items-start gap-3 p-3 rounded-xl border border-amber-500/20 text-amber-700 dark:text-amber-400"
          style={{ background: 'rgba(249,168,37,0.1)' }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="text-xs font-medium">{error}</p>
        </div>
      )}

      <div className="sticky top-0 lg:top-[4.25rem] z-20 space-y-2.5 -mx-1 pt-1">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted)]" />
          <input
            type="search"
            inputMode="search"
            placeholder="Search counter, room, token..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl py-3 pl-10 pr-4 text-sm font-medium outline-none border border-[var(--border)] focus:border-[var(--primary)]"
            style={{ background: 'var(--surface-elevated)' }}
          />
        </div>
        {availableCategories.length > 1 && (
          <CategoryChips
            categories={availableCategories}
            selected={category}
            onSelect={setCategory}
          />
        )}
        <p className="text-[10px] text-[var(--muted)] px-1">
          {multiSelectMode
            ? 'Tap rooms to add or remove them from tracking.'
            : 'Tip: long-press a room to select several rooms at once.'}
        </p>
      </div>

      {error ? null : filteredQueues.length === 0 ? (
        <div className="text-center py-16 px-4">
          <p className="text-[var(--muted)] text-sm">No active queues right now.</p>
          <p className="text-[var(--muted)] text-xs mt-1 opacity-70">
            Counters appear when tokens are being served.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ cat, items }) => (
            <section key={cat}>
              <h3 className="text-[10px] font-black uppercase tracking-widest text-[var(--muted)] mb-2 px-1">
                {cat}
              </h3>
              <div className="space-y-2">
                {items.map((queue, i) => {
                  const isTracked = isQueueTracked(queue);
                  const isMultiSelected = multiSelectIds.includes(queue.id);
                  const roomEta = getRoomEtaText(queue.id);
                  return (
                    <motion.button
                      key={queue.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      type="button"
                      onPointerDown={() => {
                        longPressTriggered.current = false;
                        clearLongPress();
                        longPressTimer.current = window.setTimeout(() => {
                          startMultiSelect(queue.id);
                        }, LONG_PRESS_MS);
                      }}
                      onPointerUp={clearLongPress}
                      onPointerLeave={clearLongPress}
                      onPointerCancel={clearLongPress}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        startMultiSelect(queue.id);
                      }}
                      onClick={() => {
                        if (longPressTriggered.current) {
                          longPressTriggered.current = false;
                          return;
                        }
                        if (multiSelectMode) {
                          toggleMultiSelect(queue.id);
                          return;
                        }
                        setSelectedQueueId(queue.id);
                        setSetupTrackMode(false);
                        setSetupToken('');
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-all active:scale-[0.98] border select-none ${
                        isMultiSelected
                          ? 'queue-row-selected border-[var(--primary)]/40'
                          : isTracked
                            ? 'queue-row-tracked border-transparent'
                            : 'border-[var(--border)]'
                      }`}
                      style={
                        isMultiSelected || isTracked
                          ? undefined
                          : { background: 'var(--surface-elevated)' }
                      }
                    >
                      {multiSelectMode && (
                        <span className="shrink-0">
                          {isMultiSelected ? (
                            <CheckSquare className="w-5 h-5 text-[var(--primary)]" />
                          ) : (
                            <Square className="w-5 h-5 text-[var(--muted)]" />
                          )}
                        </span>
                      )}
                      <div
                        className={`min-w-[3.5rem] px-2 py-2 rounded-xl text-center font-black text-lg tabular-nums ${
                          isTracked && !isMultiSelected ? 'bg-white/20 text-white' : 'queue-token-pill'
                        }`}
                      >
                        {queue.currentNumber}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <p className="font-bold text-sm truncate">{queue.name}</p>
                          {queue.isPriority && (
                            <span className="priority-chip shrink-0">
                              <Zap className="w-2.5 h-2.5" />
                              Priority number
                            </span>
                          )}
                        </div>
                        <p className={`text-[10px] truncate ${isTracked && !isMultiSelected ? 'opacity-80' : 'text-[var(--muted)]'}`}>
                          {queue.counterInfo}
                        </p>
                        <p className={`text-[10px] mt-0.5 flex items-center gap-1 ${isTracked && !isMultiSelected ? 'opacity-75' : 'text-[var(--primary)]'}`}>
                          <Clock className="w-3 h-3 shrink-0" />
                          {roomEta}
                        </p>
                      </div>
                      {!multiSelectMode &&
                        (isTracked ? (
                          <Bell className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
                        ))}
                    </motion.button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <AnimatePresence>
        {multiSelectMode && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            className="queue-multi-bar"
          >
            <div
              className="rounded-2xl border border-[var(--border)] p-3 shadow-xl space-y-2.5"
              style={{ background: 'var(--surface-elevated)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold">
                  {multiSelectIds.length} room{multiSelectIds.length === 1 ? '' : 's'} selected
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMultiSelectIds([]);
                    setMultiToken('');
                  }}
                  className="text-[10px] font-bold text-red-500"
                >
                  Cancel
                </button>
              </div>
              <p className="text-[10px] text-[var(--muted)]">
                Long-press a room to multi-select. Tap more rooms, then enter your token.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode={exactCall ? "text" : "numeric"}
                  value={multiToken}
                  onChange={(e) => setMultiToken(e.target.value)}
                  placeholder="Your token #"
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-transparent font-bold text-sm tabular-nums"
                />
                <button
                  type="button"
                  disabled={!multiToken.trim() || multiSelectIds.length === 0}
                  onClick={() => void handleSaveMultiTracking()}
                  className="px-4 py-2.5 rounded-xl brand-gradient text-white text-xs font-bold disabled:opacity-40"
                >
                  Track
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!multiSelectMode && normalizedTracking && activeTrackedQueue && (
          <motion.div
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 80 }}
            className="fixed bottom-[6.5rem] md:bottom-6 left-3 right-3 z-[90] max-w-lg md:left-auto md:right-6"
          >
            <div className="brand-gradient text-white p-4 rounded-2xl shadow-2xl flex items-center gap-3">
              <div className="text-center px-2">
                <p className="text-[9px] uppercase opacity-70 font-bold">You</p>
                <p className="text-xl font-black tabular-nums">{normalizedTracking.myToken}</p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] uppercase opacity-70 font-bold">
                  Tracking · {describeTrackingScope(normalizedTracking)}
                </p>
                <p className="font-bold text-sm truncate">{activeTrackedQueue.name}</p>
                <p className="text-xs">
                  Now: <span className="font-black tabular-nums">{activeTrackedQueue.currentNumber}</span>
                  {!exactCall && normalizedTracking.myToken && (
                    <span className="opacity-80">
                      {' '}
                      · ETA{' '}
                      {getWaitEtaText(
                        activeTrackedQueue.id,
                        normalizedTracking.myToken,
                        activeTrackedQueue.currentNumber
                      )}
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={clearTracking}
                className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center"
              >
                <BellOff className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!multiSelectMode && activeSelectedQueue && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-[150] backdrop-blur-sm"
              onClick={() => setSelectedQueueId(null)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed bottom-0 left-0 right-0 z-[160] rounded-t-3xl px-5 pt-3 pb-8 safe-bottom max-h-[85vh] overflow-y-auto sheet-surface"
            >
              <div className="w-10 h-1 bg-[var(--border)] rounded-full mx-auto mb-5" />
              <div className="flex justify-between items-start mb-5">
                <div className="min-w-0 pr-4">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="text-xl font-black leading-tight">{activeSelectedQueue.name}</h3>
                    {activeSelectedQueue.isPriority && (
                      <span className="priority-chip">
                        <Zap className="w-2.5 h-2.5" />
                        Priority number
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--muted)] mt-1">{activeSelectedQueue.counterInfo}</p>
                </div>
                <button
                  onClick={() => setSelectedQueueId(null)}
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border border-[var(--border)]"
                  style={{ background: 'var(--surface)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="p-4 rounded-2xl brand-gradient text-white text-center">
                  <p className="text-[10px] uppercase opacity-70 font-bold mb-1">Serving</p>
                  <p className="text-3xl font-black tabular-nums">{activeSelectedQueue.currentNumber}</p>
                </div>
                <div className="p-4 rounded-2xl text-center border border-[var(--border)]" style={{ background: 'var(--surface)' }}>
                  <Clock className="w-4 h-4 mx-auto text-[var(--primary)] mb-1" />
                  <p className="text-[10px] uppercase text-[var(--muted)] font-bold mb-1">Room pace</p>
                  <p className="text-sm font-black text-[var(--primary)]">{getRoomEtaText(activeSelectedQueue.id)}</p>
                </div>
              </div>

              {normalizedTracking &&
                isQueueTracked(activeSelectedQueue) &&
                normalizedTracking.myToken && (
                <div className="mb-5 p-3 rounded-xl border border-[var(--border)] flex items-center gap-2" style={{ background: 'var(--surface)' }}>
                  <Clock className="w-4 h-4 text-[var(--primary)] shrink-0" />
                  <p className="text-sm">
                    <span className="font-bold">Your wait: </span>
                    {getWaitEtaText(
                      activeSelectedQueue.id,
                      normalizedTracking.myToken,
                      activeSelectedQueue.currentNumber
                    )}
                  </p>
                </div>
              )}

              <div className="mb-5 p-3 rounded-xl border border-[var(--border)]" style={{ background: 'var(--surface)' }}>
                <History className="w-4 h-4 text-[var(--muted)] mb-1" />
                <p className="text-[10px] uppercase text-[var(--muted)] font-bold mb-1">Recent tokens</p>
                <div className="flex flex-wrap gap-1.5">
                  {(historyMap[activeSelectedQueue.id] || []).slice(1, 5).map((h, i) => (
                    <span key={i} className="text-xs font-bold text-[var(--muted)] tabular-nums px-2 py-0.5 rounded-lg border border-[var(--border)]">
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              {normalizedTracking && isQueueTracked(activeSelectedQueue) ? (
                <button
                  onClick={() => {
                    clearTracking();
                    setSelectedQueueId(null);
                  }}
                  className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border border-[var(--border)]"
                  style={{ background: 'var(--surface)' }}
                >
                  <BellOff className="w-4 h-4" /> Stop Alerts
                </button>
              ) : setupTrackMode ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-[var(--muted)] uppercase tracking-wide">Your token</label>
                    <input
                      type="text"
                      inputMode={exactCall ? "text" : "numeric"}
                      value={setupToken}
                      onChange={(e) => setSetupToken(e.target.value)}
                      placeholder="e.g. 142"
                      autoFocus
                      className="w-full mt-1.5 px-4 py-3 rounded-xl border border-[var(--border)] bg-transparent font-bold text-lg tabular-nums"
                    />
                  </div>
                  {exactCall ? <p className="text-sm text-[var(--muted)]">An alert appears when your full token is called. Enter any letters and leading zeros.</p> : <div>
                    <label className="text-xs font-bold text-[var(--muted)] uppercase tracking-wide">Alert when</label>
                    <div className="grid grid-cols-4 gap-2 mt-1.5">
                      {[1, 2, 3, 5].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSetupThreshold(val)}
                          className={`py-2.5 rounded-xl text-xs font-bold ${
                            setupThreshold === val
                              ? 'brand-gradient text-white'
                              : 'border border-[var(--border)] text-[var(--muted)]'
                          }`}
                          style={setupThreshold === val ? undefined : { background: 'var(--surface)' }}
                        >
                          {val} away
                        </button>
                      ))}
                    </div>
                  </div>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSetupTrackMode(false)}
                      className="flex-1 py-3 rounded-xl font-bold text-sm border border-[var(--border)]"
                      style={{ background: 'var(--surface)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveTracking}
                      disabled={!setupToken}
                      className="flex-[2] py-3 rounded-xl brand-gradient text-white font-bold text-sm disabled:opacity-40"
                    >
                      Enable Alerts
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setSetupTrackMode(true)}
                  className="w-full py-3.5 rounded-xl brand-gradient text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Bell className="w-4 h-4" /> Track My Token
                </button>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
