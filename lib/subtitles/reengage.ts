/** Cuándo pedir un tramo del modo preciso para reengancharse con un archivo (S-13). Puro, para probarlo sin pantalla. */
export const LOST_MS = 30_000;
export const BURST_GAP_MS = 60_000;
export type ReengageAction = 'wait' | 'burst' | 'no_session' | 'limit';

export function decideReengage(s: { now: number; lastSyncAt: number; startedAt: number; lastBurstAt: number; loggedIn: boolean | null; limitHit: boolean; listening: boolean }): ReengageAction {
    const since = s.now - Math.max(s.lastSyncAt, s.startedAt);
    if (since < LOST_MS || s.now - s.lastBurstAt < BURST_GAP_MS) return 'wait';
    if (s.loggedIn === false) return 'no_session';
    if (s.limitHit) return 'limit';
    return s.listening ? 'burst' : 'wait';
}
