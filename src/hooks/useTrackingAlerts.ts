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
import { normalizeTracking } from '../lib/trackingScope';
import { getAlertIslandEnabled } from '../lib/alertIsland';
import { buildAlertIslandPayload } from '../lib/islandPayload';
import { hideNativeAlertIsland, updateNativeAlertIsland } from '../lib/nativeTrackingService';

const POLL_MS = 5_000;

/** Poll queues and drive a single notification strategy on native. */
export function useTrackingAlerts(
  tracking: UserTracking | null,
  options?: { onAppActiveChange?: (isActive: boolean) => void }
) {
  const lastServingRef = useRef<string | null>(null);
  const lastAlertIdRef = useRef<string | null>(null);
  const trackingActiveRef = useRef(false);
  const appActiveRef = useRef(true);
  const onAppActiveChangeRef = useRef(options?.onAppActiveChange);
  onAppActiveChangeRef.current = options?.onAppActiveChange;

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

    const syncNativeIsland = async (
      queues: Awaited<ReturnType<typeof queueService.getQueuesForSource>>
    ) => {
      if (!getAlertIslandEnabled()) {
        await hideNativeAlertIsland();
        return;
      }

      // System overlay is for minimized / background use.
      if (appActiveRef.current) {
        await hideNativeAlertIsland();
        return;
      }

      const payload = buildAlertIslandPayload(normalized, queues);
      await updateNativeAlertIsland(payload, true);
    };

    const poll = async () => {
      try {
        const queues = await queueService.getQueuesForSource(normalized.source);
        if (!mounted) return;

        recordQueueTimestamps(queues);
        const queue = findTrackedQueue(normalized, queues);
        if (!queue) {
          await syncNativeIsland(queues);
          return;
        }

        const status = buildTrackingStatus(normalized, queue);
        const servingKey = getServingKey(queue);
        const alwaysOn = !!normalized.alwaysOnNotifications;

        if (alwaysOn) {
          await updateAlwaysOnNotification(status.title, status.body);
        } else {
          await ensureBackgroundWatching(
            `QuePulse · watching ${normalized.myToken}`,
            status.body
          );
        }

        await syncNativeIsland(queues);

        const hit = checkTrackingAlert(normalized, queues, lastAlertIdRef.current);
        if (hit) {
          lastAlertIdRef.current = hit.alertId;
          await showAlert(hit.title, hit.body, {
            tag: hit.alertId,
            url: `/?hospital=${normalized.source}`,
          });
        } else if (!alwaysOn) {
          if (lastServingRef.current !== null && lastServingRef.current !== servingKey) {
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
      appActiveRef.current = isActive;
      onAppActiveChangeRef.current?.(isActive);
      if (isActive || trackingActiveRef.current) startPolling();
      else stopPolling();
      void poll();
    });

    return () => {
      mounted = false;
      stopPolling();
      listener.then((handle) => handle.remove());
    };
  }, [tracking]);
}
