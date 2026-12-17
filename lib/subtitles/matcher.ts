import { tokenize } from './normalize.ts';
import type { SubtitleLine } from './parse.ts';

export const MIN_SCORE = 10;
const MAX_QUERY = 60;
const GROUP_SEC = 20;
export type Confidence = 'high' | 'low' | 'none';
export interface SubtitleIndex {
    ids: Int32Array;
    tokEnd: Float64Array;
    tokLine: Int32Array;
    vocab: Map<string, number>;
}
export interface Located {
    sec: number | null;
    lineIndex: number;
    score: number;
    confidence: Confidence;
    /** Índice (en las palabras oídas) del último token alineado. */
    queryEnd: number;
}

export function buildIndex(lines: SubtitleLine[]): SubtitleIndex {
    const vocab = new Map<string, number>();
    const ids: number[] = [];
    const ends: number[] = [];
    const tl: number[] = [];
    lines.forEach((l, li) => {
        const toks = tokenize(l.text);
        toks.forEach((w, k) => {
            let id = vocab.get(w);
            if (id === undefined) {
                id = vocab.size;
                vocab.set(w, id);
            }
            ids.push(id);
            ends.push(l.start + ((l.end - l.start) * (k + 1)) / toks.length);
            tl.push(li);
        });
    });
    return { ids: Int32Array.from(ids), tokEnd: Float64Array.from(ends), tokLine: Int32Array.from(tl), vocab };
}

const NONE: Located = { sec: null, lineIndex: -1, score: 0, confidence: 'none', queryEnd: -1 };

/** Alineación local (Smith-Waterman, igual +2 / distinto −1 / hueco −1) de lo oído contra todo el archivo. */
export function locate(index: SubtitleIndex, heard: string, opts: { prevSec?: number | null } = {}): Located {
    const all = tokenize(heard);
    const cut = Math.max(0, all.length - MAX_QUERY);
    const q = all.slice(cut).map((w) => index.vocab.get(w) ?? -1);
    const m = index.ids.length;
    if (q.length === 0 || m === 0) return NONE;
    let prev = new Int32Array(m + 1);
    let cur = new Int32Array(m + 1);
    const colBest = new Int32Array(m + 1);
    const colRow = new Int32Array(m + 1);
    for (let i = 1; i <= q.length; i++) {
        cur[0] = 0;
        for (let j = 1; j <= m; j++) {
            const d = prev[j - 1] + (q[i - 1] >= 0 && q[i - 1] === index.ids[j - 1] ? 2 : -1);
            const v = Math.max(0, d, prev[j] - 1, cur[j - 1] - 1);
            cur[j] = v;
            if (v > colBest[j]) {
                colBest[j] = v;
                colRow[j] = i;
            }
        }
        const t = prev;
        prev = cur;
        cur = t;
    }
    // Candidatos: mejor puntaje por columna, agrupados a < GROUP_SEC entre sí.
    const cands: { score: number; j: number }[] = [];
    for (let j = 1; j <= m; j++) if (colBest[j] >= MIN_SCORE) cands.push({ score: colBest[j], j });
    if (cands.length === 0) {
        let bj = 1;
        for (let j = 2; j <= m; j++) if (colBest[j] > colBest[bj]) bj = j;
        return { ...NONE, score: colBest[bj] };
    }
    const groups: { score: number; j: number }[] = [];
    for (const c of cands) {
        const t = index.tokEnd[c.j - 1];
        const g = groups.find((x) => Math.abs(index.tokEnd[x.j - 1] - t) < GROUP_SEC);
        if (!g) groups.push({ ...c });
        else if (c.score > g.score) {
            g.score = c.score;
            g.j = c.j;
        }
    }
    groups.sort((a, b) => b.score - a.score);
    const best = groups[0];
    const rivals = groups.filter((g) => g.score >= Math.max(MIN_SCORE, 0.8 * best.score));
    let pick = best;
    let confidence: Confidence = 'high';
    if (rivals.length > 1) {
        const prevSec = opts.prevSec;
        if (prevSec == null) confidence = 'low';
        else {
            const ahead = rivals.filter((g) => index.tokEnd[g.j - 1] >= prevSec - 10);
            if (ahead.length === 0) confidence = 'low';
            else pick = ahead.reduce((a, b) => (index.tokEnd[a.j - 1] <= index.tokEnd[b.j - 1] ? a : b));
        }
    }
    return { sec: index.tokEnd[pick.j - 1], lineIndex: index.tokLine[pick.j - 1], score: pick.score, confidence, queryEnd: cut + colRow[pick.j] - 1 };
}

/** Última línea con start ≤ sec + 0,2; −1 antes de la primera. */
export function lineAt(lines: SubtitleLine[], sec: number): number {
    let lo = 0;
    let hi = lines.length - 1;
    let ans = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lines[mid].start <= sec + 0.2) {
            ans = mid;
            lo = mid + 1;
        } else hi = mid - 1;
    }
    return ans;
}
