import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronUp, Pencil } from 'lucide-react';
import type { UserTracking } from '../types';
import { useQueuePolling } from '../hooks/useQueuePolling';
import { prepareQueuesForDisplay } from '../lib/queueTiming';
import { getTrackingKeepIds, normalizeTracking } from '../lib/trackingScope';
import { buildAlertIslandPayload } from '../lib/islandPayload';

interface AlertIslandProps {
  tracking: UserTracking;
  enabled: boolean;
  /** Hide while alert settings sheet is open, or when app is backgrounded (native overlay takes over). */
  hidden?: boolean;
  onOpenAlerts?: () => void;
}

export function AlertIsland({ tracking, enabled, hidden, onOpenAlerts }: AlertIslandProps) {
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const normalized = useMemo(() => normalizeTracking(tracking), [tracking]);
  const keepIds = useMemo(() => getTrackingKeepIds(normalized), [normalized]);
  const { queues: rawQueues } = useQueuePolling(normalized.source, 8_000);

  const payload = useMemo(() => {
    const { queues } = prepareQueuesForDisplay(rawQueues, { keepIds });
    return buildAlertIslandPayload(normalized, queues);
  }, [rawQueues, keepIds, normalized]);

  useEffect(() => {
    if (hidden) setExpanded(false);
  }, [hidden]);

  useEffect(() => {
    if (!expanded) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setExpanded(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('touchstart', onPointer);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('touchstart', onPointer);
    };
  }, [expanded]);

  if (!enabled || hidden) return null;

  return (
    <div
      ref={rootRef}
      className="alert-island-root pointer-events-none fixed inset-x-0 top-0 z-[120] flex justify-center px-3"
      style={{ paddingTop: 'max(0.45rem, env(safe-area-inset-top))' }}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {!expanded ? (
          <motion.button
            key="collapsed"
            layout
            type="button"
            initial={{ opacity: 0, scaleX: 0.72, scaleY: 0.85, y: -10 }}
            animate={{ opacity: 1, scaleX: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: -8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onClick={() => setExpanded(true)}
            className="alert-island-pill pointer-events-auto"
            aria-expanded={false}
            aria-label={`Alert island: your token ${payload.myToken}, closest now ${payload.closestServing}. Tap to expand.`}
          >
            <span
              className={`alert-island-live ${payload.rooms.some((r) => r.near) ? 'alert-island-live--hot' : ''}`}
              aria-hidden
            />
            <span className="alert-island-collapsed-grid">
              <span className="alert-island-stat">
                <span className="alert-island-stat-label">You</span>
                <span className="alert-island-stat-value tabular-nums">{payload.myToken}</span>
              </span>
              <span className="alert-island-stat-divider" aria-hidden />
              <span className="alert-island-stat alert-island-stat--end">
                <span className="alert-island-stat-label">Closest now</span>
                <span className="alert-island-stat-value alert-island-stat-value--accent tabular-nums">
                  {payload.closestServing}
                </span>
              </span>
            </span>
            <ChevronDown className="w-4 h-4 opacity-55 shrink-0" />
          </motion.button>
        ) : (
          <motion.div
            key="expanded"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="alert-island-card pointer-events-auto"
            role="dialog"
            aria-label="Tracked rooms"
          >
            <div className="alert-island-card-head">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                  Tracking · {payload.hospital}
                </p>
                <p className="text-sm font-black text-white truncate leading-tight mt-0.5">
                  Token {payload.myToken}
                  <span className="text-white/55 font-bold"> · {payload.scope}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center shrink-0"
                aria-label="Collapse alert island"
              >
                <ChevronUp className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="alert-island-rooms" role="list">
              {payload.rooms.length === 0 ? (
                <p className="text-xs text-white/55 py-3 text-center">Waiting for live rooms…</p>
              ) : (
                payload.rooms.map((room) => (
                  <div
                    key={room.id}
                    role="listitem"
                    className={`alert-island-room-row ${room.near ? 'alert-island-room-row--near' : ''}`}
                  >
                    <div className="alert-island-room-serving">
                      <span className="alert-island-stat-label">Now</span>
                      <span className="tabular-nums text-base font-black text-white leading-none">
                        {room.serving}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{room.name}</p>
                      <p
                        className={`text-[11px] font-semibold truncate ${
                          room.left === 0
                            ? 'text-emerald-300'
                            : room.near
                              ? 'text-[var(--accent)]'
                              : 'text-white/60'
                        }`}
                      >
                        {room.left === null
                          ? 'Tracking'
                          : room.left === 0
                            ? 'Your turn'
                            : `${room.left} ahead`}
                        {room.eta ? ` · ETA ${room.eta}` : ''}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="alert-island-btn alert-island-btn--ghost"
              >
                Collapse
              </button>
              {onOpenAlerts && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenAlerts();
                  }}
                  className="alert-island-btn alert-island-btn--solid inline-flex items-center justify-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
