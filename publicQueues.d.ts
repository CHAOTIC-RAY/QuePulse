export type PublicRoom = { id: string; name: string; token: string | null };
export const PUBLIC_QUEUE_SOURCES: Record<string, unknown>;
export function readPublicQueue(id: string): Promise<PublicRoom[]>;
export function readIntegratedQueue(id: string): Promise<import('./src/types').Queue[]>;
