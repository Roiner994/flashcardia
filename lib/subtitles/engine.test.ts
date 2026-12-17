// Casos de las grabaciones de la medición (docs/informes/acompanante/d1-datos). Subtítulos: «Tears of Steel»,
// © Blender Foundation, CC BY 3.0 (https://mango.blender.org).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildIndex, createClock, decideReengage, lineAt, locate, MAX_SUBTITLE_BYTES, parseSubtitles, titleFromName } from './index.ts';
import { decodeText } from './decode.ts';
import { cleanCueText } from './normalize.ts';

const FX = path.join(process.cwd(), 'lib/subtitles/__fixtures__');
const bytes = new Uint8Array(readFileSync(path.join(FX, 'TOS-en.srt')));
const heardFx = JSON.parse(readFileSync(path.join(FX, 'heard.json'), 'utf8')) as { segments: { id: string; start: number; dur: number }[]; heard: Record<string, string> };
const parsed = parseSubtitles({ name: 'TOS-en.srt', bytes });
assert.ok(parsed.ok);
const file = parsed.ok ? parsed.file : (null as never);
const index = buildIndex(file.lines);
const enc = (s: string) => new TextEncoder().encode(s);

// ---- S-1
test('S-1 srt de la película', () => {
    assert.equal(file.format, 'srt');
    assert.ok(file.lines.length > 60);
    assert.deepEqual(file.lines[0], { start: 23, end: 24.5, text: "You're a jerk, Thom." });
});
test('S-1 limpieza', () => {
    assert.equal(cleanCueText('<i>Hello</i> {\\an8}there'), 'Hello there');
    assert.equal(cleanCueText('[music] Hi (laughs) you'), 'Hi you');
    assert.equal(cleanCueText('JOHN: Hello there'), 'Hello there');
    assert.equal(cleanCueText('- Hi\n- Hello'), 'Hi Hello');
    assert.equal(cleanCueText('Mr. Smith: hi'), 'Mr. Smith: hi');
    assert.equal(cleanCueText('Tom &amp; Jerry'), 'Tom & Jerry');
});
test('S-1 vtt', () => {
    const r = parseSubtitles({ name: 'a.vtt', bytes: enc('WEBVTT\n\nNOTE comentario\n\n00:01.000 --> 00:02.500 align:start\n<v John>I think so, you know.\n\n00:03.000 --> 00:04.000\nThat is what it is and we are not sure.\n') });
    assert.ok(r.ok);
    if (r.ok) {
        assert.equal(r.file.format, 'vtt');
        assert.equal(r.file.lines.length, 2);
        assert.equal(r.file.lines[0].end, 2.5);
        assert.equal(r.file.lines[0].text, 'I think so, you know.');
    }
});
test('S-1 rechazos', () => {
    assert.deepEqual(parseSubtitles({ name: 'a.srt', bytes: enc('  \n ') }), { ok: false, reason: 'empty' });
    assert.deepEqual(parseSubtitles({ name: 'a.srt', bytes: enc('hola\nsin tiempos') }), { ok: false, reason: 'no_timing' });
    assert.deepEqual(parseSubtitles({ name: 'a.srt', bytes: new Uint8Array(MAX_SUBTITLE_BYTES + 1) }), { ok: false, reason: 'too_large' });
    const es = Array.from({ length: 12 }, (_, i) => `${i + 1}\n00:00:${String(i * 2).padStart(2, '0')},000 --> 00:00:${String(i * 2 + 1).padStart(2, '0')},500\nMañana voy a la playa con mis amigos y después comemos juntos`).join('\n\n');
    assert.deepEqual(parseSubtitles({ name: 'a.srt', bytes: enc(es) }), { ok: false, reason: 'not_english' });
});
test('S-1 codificaciones', () => {
    assert.equal(decodeText(enc('café')), 'café');
    assert.equal(decodeText(Uint8Array.from([0x63, 0x61, 0x66, 0xe9])), 'café');
    assert.equal(decodeText(Uint8Array.from([0x92])), '’');
    assert.equal(decodeText(Uint8Array.from([0xef, 0xbb, 0xbf, 0x61])), 'a');
    assert.equal(titleFromName('Friends.S01E03_x.srt'), 'Friends S01E03 x');
});

// ---- S-2 / S-3 / S-4
const hit = (sec: number | null, s: { start: number; dur: number }) => sec !== null && sec >= s.start - 2 && sec <= s.start + s.dur + 3;
const COND: [string, number][] = [['0clean', 8], ['1quiet', 8], ['4fan', 7], ['2convm10', 6], ['3conv0', 5]];
for (const [cond, min] of COND) {
    test(`S-2 ubica ${cond} ≥ ${min}/8`, () => {
        let ok = 0;
        for (const s of heardFx.segments) {
            const r = locate(index, heardFx.heard[`${s.id}_${cond}`]);
            if (r.confidence !== 'none' && hit(r.sec, s)) ok++;
        }
        assert.ok(ok >= min, `${cond}: ${ok}`);
    });
    test(`S-3 nunca confiado y equivocado en ${cond}`, () => {
        heardFx.segments.forEach((s, i) => {
            for (const prevSec of [undefined, s.start - 5, i === 0 ? 0 : heardFx.segments[i - 1].start + heardFx.segments[i - 1].dur]) {
                const r = locate(index, heardFx.heard[`${s.id}_${cond}`], { prevSec });
                assert.ok(!(r.confidence === 'high' && !hit(r.sec, s)), `${s.id}_${cond} prev=${prevSec} -> ${r.sec}`);
            }
        });
    });
}
test('S-3 con posición previa la línea repetida se resuelve', () => {
    const E = heardFx.segments.find((s) => s.id === 'E') as { start: number; dur: number };
    const r = locate(index, heardFx.heard['E_1quiet'], { prevSec: E.start - 5 });
    assert.ok(hit(r.sec, E), String(r.sec));
});
test('S-4 texto ajeno → sin confianza', () => {
    const alien = ["I don't know what you want me to say. I told you I was going to be late, and you still decided to wait for me at the station anyway."];
    for (const t of [heardFx.heard['D_3conv0'], heardFx.heard['H_3conv0'], ...alien, 'Mañana voy a la playa con mis amigos y después comemos juntos']) {
        for (const prevSec of [undefined, 200]) assert.equal(locate(index, t, { prevSec }).confidence, 'none', t);
    }
});
test('lineAt', () => {
    assert.equal(lineAt(file.lines, 1), -1);
    assert.equal(lineAt(file.lines, 23.1), 0);
    assert.equal(lineAt(file.lines, 1e6), file.lines.length - 1);
});

// ---- S-5 reloj
const noise = [0.8, -0.8, 0.5, -0.3, 0.7, -0.6, 0.2, -0.8, 0.4, -0.5];
for (const off of [7, -5]) {
    test(`S-5 desfase constante ${off}`, () => {
        const c = createClock({ durationSec: 600 });
        c.anchor(100, 0);
        for (let k = 1; k <= 8; k++) c.anchor(100 + k * 20 + off + noise[k], k * 20_000);
        const w = 8 * 20_000 + 10_000;
        assert.ok(Math.abs((c.now(w) as number) - (100 + 170 + off)) < 1.5);
    });
}
for (const r of [1.0427, 0.959]) {
    test(`S-5 velocidad ${r}`, () => {
        const c = createClock({ durationSec: 2000 });
        for (let k = 0; k <= 5; k++) c.anchor(100 + k * 20 * r, k * 20_000);
        const truth = 100 + (160 * r) ;
        assert.ok(Math.abs((c.now(160_000) as number) - truth) < 1.5, String(c.now(160_000)));
        assert.ok(Math.abs(c.rate() - r) < 0.01);
    });
}
test('S-5 ancla falsa, salto, pausa, nudge', () => {
    const c = createClock({ durationSec: 1000 });
    assert.equal(c.now(0), null);
    c.anchor(100, 0);
    assert.equal(c.anchor(100 + 20, 20_000), 'applied');
    assert.equal(c.anchor(420, 25_000), 'pending');
    assert.ok(Math.abs((c.now(25_000) as number) - 125) < 1);
    assert.equal(c.anchor(430, 35_000), 'jumped');
    assert.ok(Math.abs((c.now(35_000) as number) - 430) < 0.5);
    c.pause(40_000);
    const frozen = c.now(40_000);
    assert.equal(c.now(90_000), frozen);
    assert.equal(c.anchor(500, 95_000), 'resumed');
    assert.equal(c.isPaused(), false);
    c.nudge(2, 100_000);
    assert.ok(Math.abs((c.now(100_000) as number) - (500 + 5 + 2)) < 0.5);
    c.jumpTo(50, 100_000);
    assert.equal(c.now(101_000), 51);
});

// ---- S-13 (lógica): reenganche tras 30 s perdido
test('S-13 reenganche con tramo preciso', () => {
    const base = { now: 100_000, lastSyncAt: 60_000, startedAt: 0, lastBurstAt: 0, loggedIn: true, limitHit: false, listening: true };
    assert.equal(decideReengage({ ...base, now: 85_000 }), 'wait'); // 25 s perdido: todavía no
    assert.equal(decideReengage(base), 'burst'); // 40 s perdido con sesión: pide un tramo
    assert.equal(decideReengage({ ...base, lastBurstAt: 70_000 }), 'wait'); // hubo una ráfaga hace < 60 s
    assert.equal(decideReengage({ ...base, loggedIn: false }), 'no_session'); // sin sesión: sigue por reloj y lo dice
    assert.equal(decideReengage({ ...base, limitHit: true }), 'limit'); // tope agotado: sigue por reloj y lo dice
    assert.equal(decideReengage({ ...base, listening: false }), 'wait');
    assert.equal(decideReengage({ ...base, lastSyncAt: 0, startedAt: 70_000, now: 95_000 }), 'wait'); // cuenta desde el inicio
});

// ---- «voy aquí» en una línea repetida
test('«voy aquí» sobre la línea correcta mantiene el enganche con la frase repetida', () => {
    const rep = file.lines.filter((l) => l.text.startsWith("Why don't you just admit"));
    assert.equal(rep.length, 2); // se dice dos veces en la película
    const [first, second] = rep;
    for (const target of [first, second]) {
        const c = createClock({ durationSec: 700 });
        c.jumpTo(target.start, 0); // el usuario toca la línea en la lista
        const prevSec = c.now(5_000) as number;
        const r = locate(index, "Why don't you just admit that you're freaked out by my robot hand", { prevSec });
        assert.equal(r.confidence, 'high');
        assert.ok(Math.abs((r.sec as number) - target.end) < 4, `${r.sec} vs ${target.end}`);
        assert.equal(c.anchor(r.sec as number, 5_000), 'applied'); // firme: el ancla concuerda
    }
});
