import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform';
import type { AlertIslandPayload } from './islandPayload';

export interface AlertIslandStatus {
  accessibilityEnabled: boolean;
  serviceRunning: boolean;
  canDrawOverlays: boolean;
}

export interface QueueTrackingPlugin {
  startForeground(options: { title: string; body: string }): Promise<void>;
  updateNotification(options: { title: string; body: string }): Promise<void>;
  stopForeground(): Promise<void>;
  getAlertIslandStatus(): Promise<AlertIslandStatus>;
  openAccessibilitySettings(): Promise<void>;
  openOverlaySettings(): Promise<void>;
  openAppSettings(): Promise<void>;
  updateAlertIsland(options: {
    payload?: string;
    title?: string;
    body?: string;
    visible?: boolean;
  }): Promise<{ accessibilityEnabled: boolean; serviceRunning: boolean }>;
  hideAlertIsland(): Promise<void>;
}

const QueueTracking = registerPlugin<QueueTrackingPlugin>('QueueTracking');

export async function startBackgroundTracking(title: string, body: string): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await QueueTracking.startForeground({ title, body });
  } catch {
    // Plugin unavailable in web builds
  }
}

export async function updateBackgroundTracking(title: string, body: string): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await QueueTracking.updateNotification({ title, body });
  } catch {
    // ignore
  }
}

export async function stopBackgroundTracking(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await QueueTracking.stopForeground();
  } catch {
    // ignore
  }
}

export async function getAlertIslandStatus(): Promise<AlertIslandStatus | null> {
  if (!isNativeApp()) return null;
  try {
    return await QueueTracking.getAlertIslandStatus();
  } catch {
    return null;
  }
}

export async function openAccessibilitySettings(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    await QueueTracking.openAccessibilitySettings();
    return true;
  } catch {
    return false;
  }
}

export async function openOverlaySettings(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    await QueueTracking.openOverlaySettings();
    return true;
  } catch {
    return false;
  }
}

export async function openAppSettings(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    await QueueTracking.openAppSettings();
    return true;
  } catch {
    return false;
  }
}

export async function updateNativeAlertIsland(
  payload: AlertIslandPayload,
  visible = true
): Promise<AlertIslandStatus | null> {
  if (!isNativeApp()) return null;
  try {
    const result = await QueueTracking.updateAlertIsland({
      payload: JSON.stringify(payload),
      visible,
    });
    return {
      accessibilityEnabled: result.accessibilityEnabled,
      serviceRunning: result.serviceRunning,
      canDrawOverlays: true,
    };
  } catch {
    return null;
  }
}

export async function hideNativeAlertIsland(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await QueueTracking.hideAlertIsland();
  } catch {
    // ignore
  }
}
