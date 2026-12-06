import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, ChevronDown, Hash, Pencil } from 'lucide-react';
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
  /** Hide while alert settings sheet is open, or when app is backgrounded (native overlay takes over). */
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
          near:
            left !== null && left <= Math.max(normalized.notifyThreshold, 0),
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
  const nearCount = scopedRooms.filter((r) => r.near).length;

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
            aria-label={`Alert island: token ${normalized.myToken}. Tap to see tracked rooms.`}
          >
            <span className={`alert-island-live ${nearCount ? 'alert-island-live--hot' : ''}`} aria-hidden />
            <span className="alert-island-pill-copy">
              <span className="alert-island-token tabular-nums">{normalized.myToken}</span>
              <span className="alert-island-meta truncate">
                {hospital?.shortName ?? normalized.source.toUpperCase()}
                {lead ? ` · now ${lead.currentNumber}` : ''}
              </span>
            </span>
            {nearCount > 0 && (
              <span className="alert-island-badge tabular-nums">{nearCount}</span>
            )}
            <ChevronDown className="w-3.5 h-3.5 opacity-55 shrink-0" />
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
              <div className="flex items-center gap-2 min-w-0">
                {hospital?.logo ? (
                  <img src={hospital.logo} alt="" className="w-8 h-8 rounded-xl object-contain bg-white/10" />
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                    <Bell className="w-4 h-4 text-white/80" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                    Tracking
                  </p>
                  <p className="text-sm font-black text-white truncate leading-tight">
                    {hospital?.shortName ?? normalized.source.toUpperCase()}
                  </p>
                </div>
              </div>
              <div className="alert-island-you">
                <span className="text-[9px] font-bold uppercase tracking-wider text-white/55">You</span>
                <span className="text-lg font-black tabular-nums text-[var(--accent)] leading-none">
                  {normalized.myToken}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-white/60 mb-3">
              {describeTrackingScope(normalized)}
              {lead?.left != null && (
                <>
                  {' · '}
                  <span className={lead.left === 0 ? 'text-emerald-300 font-bold' : 'text-white/80'}>
                    {lead.left === 0 ? 'Your turn' : `${lead.left} ahead`}
                  </span>
                </>
              )}
            </p>

            <div className="alert-island-rooms" role="list">
              {scopedRooms.length === 0 ? (
                <p className="text-xs text-white/55 py-3 text-center">Waiting for live rooms…</p>
              ) : (
                scopedRooms.slice(0, 6).map((room) => (
                  <div
                    key={room.id}
                    role="listitem"
                    className={`alert-island-room-row ${room.near ? 'alert-island-room-row--near' : ''}`}
                  >
                    <div className="alert-island-room-serving tabular-nums">
                      {room.currentNumber}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{room.room}</p>
                      <p className="text-[10px] text-white/50 truncate flex items-center gap-1">
                        <Hash className="w-3 h-3 shrink-0 opacity-70" />
                        Your token {normalized.myToken}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-[11px] font-bold ${
                          room.left === 0
                            ? 'text-emerald-300'
                            : room.near
                              ? 'text-[var(--accent)]'
                              : 'text-white/70'
                        }`}
                      >
                        {room.left === null
                          ? room.eta
                          : room.left === 0
                            ? 'Now'
                            : `${room.left} left`}
                      </p>
                      {room.left !== null && room.left > 0 && (
                        <p className="text-[10px] text-white/45">{room.eta}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
              {scopedRooms.length > 6 && (
                <p className="text-[10px] text-white/45 text-center pt-1">
                  +{scopedRooms.length - 6} more rooms in scope
                </p>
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
