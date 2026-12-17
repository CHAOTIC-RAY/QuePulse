/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Queue, SiteSource } from '../types';
import { apiUrl } from '../lib/apiBase';
import { isNativeApp } from '../lib/platform';

async function fetchQueues(path: string): Promise<Queue[]> {
  const base = apiUrl(path);
  const url = isNativeApp()
    ? `${base}${base.includes('?') ? '&' : '?'}_=${Date.now()}`
    : base;
  const response = await fetch(url, { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || `Request failed: ${response.status}`);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.queues)) return data.queues;
  return [];
}

export const queueService = {
  getExternalHMHQueues: () => fetchQueues('/api/hmh/queues'),
  getExternalVitalCareQueues: () => fetchQueues('/api/vitalcare/tokens'),
  getExternalADKQueues: () => fetchQueues('/api/adk/queues'),
  getExternalIGMHQueues: () => fetchQueues('/api/igmh/queues'),
  getExternalVilimaleQueues: () => fetchQueues('/api/vilimale/queues'),
  getExternalDharumavanthaQueues: () => fetchQueues('/api/dharumavantha/queues'),
  getExternalURHQueues: () => fetchQueues('/api/urh/queues'),
  getExternalFAHQueues: () => fetchQueues('/api/fah/queues'),
  getExternalShahQueues: () => fetchQueues('/api/shah/queues'),
  getExternalASMHQueues: () => fetchQueues('/api/asmh/queues'),

  getQueuesForSource(source: SiteSource): Promise<Queue[]> {
    const map: Record<SiteSource, () => Promise<Queue[]>> = {
      hmh: this.getExternalHMHQueues,
      vitalcare: this.getExternalVitalCareQueues,
      adk: this.getExternalADKQueues,
      igmh: this.getExternalIGMHQueues,
      vilimale: this.getExternalVilimaleQueues,
      dharumavantha: this.getExternalDharumavanthaQueues,
      urh: this.getExternalURHQueues,
      fah: this.getExternalFAHQueues,
      shah: this.getExternalShahQueues,
      asmh: this.getExternalASMHQueues,
      caretrust: () => fetchQueues('/api/public-queue/caretrust'),
      aaah: () => fetchQueues('/api/public-queue/aaah'),
      krh: () => fetchQueues('/api/public-queue/krh'),
      noonu: () => fetchQueues('/api/public-queue/noonu'),
    };
    return map[source]();
  },
};
