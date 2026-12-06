const ALERT_ISLAND_KEY = 'mv_queue_alert_island';

export function getAlertIslandEnabled(): boolean {
  try {
    const saved = localStorage.getItem(ALERT_ISLAND_KEY);
    // Default on when tracking is used — first visit shows the island.
    if (saved === null) return true;
    return saved === 'true';
  } catch {
    return true;
  }
}

export function setAlertIslandEnabled(enabled: boolean): void {
  localStorage.setItem(ALERT_ISLAND_KEY, enabled ? 'true' : 'false');
}
