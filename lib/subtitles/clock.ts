/** Reloj de la posición dentro del archivo. Puro: recibe el tiempo real (`wallMs`), nunca llama a Date.now. */
export type AnchorOutcome = 'applied' | 'pending' | 'jumped' | 'resumed';
export interface SyncClock {
    anchor(fileSec: number, wallMs: number): AnchorOutcome;
    now(wallMs: number): number | null;
    jumpTo(fileSec: number, wallMs: number): void;
    nudge(deltaSec: number, wallMs: number): void;
    pause(wallMs: number): void;
    resume(wallMs: number): void;
    isPaused(): boolean;
    rate(): number;
    lastAnchorWall(): number | null;
}

interface Point {
    file: number;
    wall: number;
}
const MAX_RESIDUAL = 8;
const MAX_ANCHORS = 8;
const WINDOW_MS = 300_000;
const MIN_SPAN_MS = 60_000;
const PENDING_MS = 60_000;
const RATE_MIN = 0.94;
const RATE_MAX = 1.06;

export function createClock(opts: { durationSec: number }): SyncClock {
    let base: Point | null = null;
    let rate = 1;
    let anchors: Point[] = [];
    let pending: Point | null = null;
    let frozen: number | null = null;
    let lastAnchor: number | null = null;

    const clamp = (v: number) => Math.min(opts.durationSec, Math.max(0, v));
    const nowAt = (w: number): number | null => (frozen !== null ? frozen : base ? clamp(base.file + (rate * (w - base.wall)) / 1000) : null);

    const refit = () => {
        const last = anchors[anchors.length - 1];
        base = { file: last.file, wall: last.wall };
        if (anchors.length < 3 || last.wall - anchors[0].wall < MIN_SPAN_MS) return;
        const n = anchors.length;
        const t0 = anchors[0].wall;
        const xs = anchors.map((a) => (a.wall - t0) / 1000);
        const ys = anchors.map((a) => a.file);
        const mx = xs.reduce((s, v) => s + v, 0) / n;
        const my = ys.reduce((s, v) => s + v, 0) / n;
        let num = 0;
        let den = 0;
        for (let i = 0; i < n; i++) {
            num += (xs[i] - mx) * (ys[i] - my);
            den += (xs[i] - mx) ** 2;
        }
        if (den === 0) return;
        rate = Math.min(RATE_MAX, Math.max(RATE_MIN, num / den));
        // punto de la recta en la última ancla
        base = { file: my + rate * (xs[n - 1] - mx), wall: last.wall };
    };

    return {
        anchor(fileSec, w) {
            lastAnchor = w;
            const p = { file: fileSec, wall: w };
            if (frozen !== null) {
                frozen = null;
                base = p;
                anchors = [p];
                pending = null;
                return 'resumed';
            }
            if (!base) {
                base = p;
                anchors = [p];
                return 'applied';
            }
            const residual = fileSec - (nowAt(w) as number);
            if (Math.abs(residual) <= MAX_RESIDUAL) {
                anchors = [...anchors, p].filter((a) => w - a.wall <= WINDOW_MS).slice(-MAX_ANCHORS);
                pending = null;
                refit();
                return 'applied';
            }
            if (pending && w - pending.wall <= PENDING_MS && Math.abs(fileSec - pending.file - (rate * (w - pending.wall)) / 1000) < 4) {
                base = p;
                anchors = [pending, p];
                pending = null;
                return 'jumped';
            }
            pending = p;
            return 'pending';
        },
        now: nowAt,
        jumpTo(fileSec, w) {
            base = { file: clamp(fileSec), wall: w };
            anchors = [];
            pending = null;
            if (frozen !== null) frozen = base.file;
        },
        nudge(delta, w) {
            const cur = nowAt(w);
            if (cur === null) return;
            base = { file: clamp(cur + delta), wall: w };
            anchors = [];
            pending = null;
            if (frozen !== null) frozen = base.file;
        },
        pause(w) {
            if (frozen === null) frozen = nowAt(w);
        },
        resume(w) {
            if (frozen === null) return;
            base = { file: frozen, wall: w };
            frozen = null;
            anchors = [];
        },
        isPaused: () => frozen !== null,
        rate: () => rate,
        lastAnchorWall: () => lastAnchor,
    };
}
