import { useEffect, useRef } from 'react';
import { App } from '@capacitor/app';
import type { UserTracking } from '../types';
import { queueService } from '../services/queueService';
import {
  updateAlwaysOnNotification,
  ensureBackgroundWatching,
  showServingChangeAlert,
  clearTrackingNotification,
  syncTrackingToServiceWorker,
  checkTrackingAlert,
  showAlert,
} from '../lib/notifications';
import { isNativeApp } from '../lib/platform';
import { recordQueueTimestamps } from '../lib/queueTiming';
import { buildTrackingStatus, findTrackedQueue, getServingKey } from '../lib/trackingStatus';
import { normalizeTracking, describeTrackingScope } from '../lib/trackingScope';
import { getAlertIslandEnabled } from '../lib/alertIsland';
import { hideNativeAlertIsland, updateNativeAlertIsland } from '../lib/nativeTrackingService';

const POLL_MS = 5_000;

/** Poll queues and drive a single notification strategy on native. */
export function useTrackingAlerts(tracking: UserTracking | null) {
  const lastServingRef = useRef<string | null>(null);
  const lastAlertIdRef = useRef<string | null>(null);
  const trackingActiveRef = useRef(false);

  useEffect(() => {
    lastServingRef.current = null;
    lastAlertIdRef.current = null;
    trackingActiveRef.current = !!tracking;
  }, [
    tracking?.source,
    tracking?.queueId,
    tracking?.queueIds?.join(','),
    tracking?.category,
    tracking?.scopeMode,
    tracking?.myToken,
    tracking?.notifyThreshold,
    tracking?.alwaysOnNotifications,
  ]);

  useEffect(() => {
    const normalized = tracking ? normalizeTracking(tracking) : null;
    syncTrackingToServiceWorker(normalized);

    if (!isNativeApp()) return;

    if (!normalized) {
      clearTrackingNotification();
      void hideNativeAlertIsland();
      return;
    }

    let mounted = true;
    let intervalId: number | undefined;

    const poll = async () => {
      try {
        const queues = await queueService.getQueuesForSource(normalized.source);
        if (!mounted) return;

        recordQueueTimestamps(queues);
        const queue = findTrackedQueue(normalized, queues);
        if (!queue) return;

        const status = buildTrackingStatus(normalized, queue);
        const servingKey = getServingKey(queue);
        const alwaysOn = !!normalized.alwaysOnNotifications;

        // Keep a foreground service alive whenever tracking is active so
        // backgrounded WebView polling can continue on Android.
        if (alwaysOn) {
          await updateAlwaysOnNotification(status.title, status.body);
        } else {
          await ensureBackgroundWatching(
            `QuePulse · watching ${normalized.myToken}`,
            status.body
          );
        }

        if (getAlertIslandEnabled()) {
          await updateNativeAlertIsland(
            `Token ${normalized.myToken} · ${describeTrackingScope(normalized)}`,
            status.body,
            true
          );
        } else {
          await hideNativeAlertIsland();
        }

        const hit = checkTrackingAlert(normalized, queues, lastAlertIdRef.current);
        if (hit) {
          lastAlertIdRef.current = hit.alertId;
          await showAlert(hit.title, hit.body, {
            tag: hit.alertId,
            url: `/?hospital=${normalized.source}`,
          });
        } else if (!alwaysOn) {
          if (lastServingRef.current !== null && lastServingRef.current !== servingKey) {
            // Fallback pulse when serving changes inside scope but threshold not hit yet
            // (only if within a generous window of 15 numbers).
            const tokensLeft = status.tokensLeft;
            if (tokensLeft !== null && tokensLeft <= Math.max(normalized.notifyThreshold, 3)) {
              await showServingChangeAlert(status.title, status.body);
            }
          }
        }

        lastServingRef.current = servingKey;
      } catch {
        // retry on next interval
      }
    };

    const startPolling = () => {
      if (intervalId !== undefined) return;
      poll();
      intervalId = window.setInterval(poll, POLL_MS);
    };

    const stopPolling = () => {
      if (intervalId === undefined) return;
      window.clearInterval(intervalId);
      intervalId = undefined;
    };

    startPolling();
    const listener = App.addListener('appStateChange', ({ isActive }) => {
      // Keep polling while tracking — FGS keeps the process eligible.
      if (isActive || trackingActiveRef.current) startPolling();
      else stopPolling();
    });

    return () => {
      mounted = false;
      stopPolling();
      listener.then((handle) => handle.remove());
      void hideNativeAlertIsland();
    };
  }, [tracking]);
}
