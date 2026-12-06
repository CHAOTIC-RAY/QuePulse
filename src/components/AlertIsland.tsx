import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, X } from 'lucide-react';
import type { UserTracking } from '../types';
import { HOSPITAL_MAP } from '../data/hospitals';
import { useQueuePolling } from '../hooks/useQueuePolling';
import { prepareQueuesForDisplay, getWaitEtaText, parseTokenNumber } from '../lib/queueTiming';
import { extractRoomLabel } from '../lib/queueDisplay';
import {
  describeTrackingScope,
  filterQueuesForTracking,
  getTrackingKeepIds,
  normalizeTracking,
} from '../lib/trackingScope';

interface AlertIslandProps {
  tracking: UserTracking;
  enabled: boolean;
  /** Hide while alert settings sheet is open */
  hidden?: boolean;
  onOpenAlerts?: () => void;
}

export function AlertIsland({ tracking, enabled, hidden, onOpenAlerts }: AlertIslandProps) {
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const normalized = useMemo(() => normalizeTracking(tracking), [tracking]);
  const hospital = HOSPITAL_MAP[normalized.source];
  const keepIds = useMemo(() => getTrackingKeepIds(normalized), [normalized]);
  const { queues: rawQueues } = useQueuePolling(normalized.source, 8_000);

  const scopedRooms = useMemo(() => {
    const { queues } = prepareQueuesForDisplay(rawQueues, { keepIds });
    const scoped = filterQueuesForTracking(normalized, queues);
    const target = parseTokenNumber(normalized.myToken);

    return scoped
      .map((q) => {
        const current = parseTokenNumber(q.currentNumber);
        const left =
          target !== null && current !== null ? Math.max(0, target - current) : null;
        return {
          id: q.id,
          name: q.name,
          room: extractRoomLabel(q),
          currentNumber: q.currentNumber,
          left,
          eta: getWaitEtaText(q.id, normalized.myToken, q.currentNumber),
        };
      })
      .sort((a, b) => {
        if (a.left === null && b.left === null) return 0;
        if (a.left === null) return 1;
        if (b.left === null) return -1;
        return a.left - b.left;
      });
  }, [rawQueues, keepIds, normalized]);

  const lead = scopedRooms[0] ?? null;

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
      style={{ paddingTop: 'max(0.55rem, env(safe-area-inset-top))' }}
    >
      <AnimatePresence mode="wait">
        {!expanded ? (
          <motion.button
            key="collapsed"
            type="button"
            initial={{ opacity: 0, scale: 0.86, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={() => setExpanded(true)}
            className="alert-island-pill pointer-events-auto"
            aria-label="Expand alert island"
          >
            <span className="alert-island-live" aria-hidden />
            <span className="alert-island-token tabular-nums">{normalized.myToken}</span>
            <span className="alert-island-sep" aria-hidden />
            <span className="alert-island-meta truncate">
              {hospital?.shortName ?? normalized.source.toUpperCase()}
              {lead ? ` · ${lead.currentNumber}` : ''}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
          </motion.button>
        ) : (
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.92, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="alert-island-card pointer-events-auto"
            role="dialog"
            aria-label="Tracked rooms"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="alert-island-live" aria-hidden />
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/65">
                    Alert island
                  </p>
                </div>
                <p className="text-sm font-black text-white truncate">
                  {hospital?.name ?? normalized.source}
                </p>
                <p className="text-[11px] text-white/70 mt-0.5">
                  Token{' '}
                  <span className="font-bold text-[var(--accent)] tabular-nums">
                    {normalized.myToken}
                  </span>
                  {' · '}
                  {describeTrackingScope(normalized)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0"
                aria-label="Collapse alert island"
              >
                <X className="w-3.5 h-3.5 text-white" />
              </button>
            </div>

            <div className="alert-island-rooms">
              {scopedRooms.length === 0 ? (
                <p className="text-xs text-white/60 py-2">Waiting for live rooms…</p>
              ) : (
                scopedRooms.slice(0, 8).map((room) => (
                  <div key={room.id} className="alert-island-room-row">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{room.room}</p>
                      <p className="text-[10px] text-white/55 truncate">{room.name}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-black tabular-nums text-white">
                        {room.currentNumber}
                      </p>
                      <p className="text-[10px] text-white/60">
                        {room.left === null
                          ? room.eta
                          : room.left === 0
                            ? 'Your turn'
                            : `${room.left} ahead`}
                      </p>
                    </div>
                  </div>
                ))
              )}
              {scopedRooms.length > 8 && (
                <p className="text-[10px] text-white/50 pt-1">
                  +{scopedRooms.length - 8} more in scope
                </p>
              )}
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="flex-1 py-2 rounded-xl bg-white/10 text-white text-[11px] font-bold"
              >
                Minimize
              </button>
              {onOpenAlerts && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenAlerts();
                  }}
                  className="flex-1 py-2 rounded-xl bg-white text-[#1A1028] text-[11px] font-bold"
                >
                  Edit alerts
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
