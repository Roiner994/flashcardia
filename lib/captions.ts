/* eslint-disable */
// @ts-nocheck
// Subtítulos de YouTube -> líneas { i, start, end, en, es }. Port de flashcardia-extension/src/lib/tracks.js
// (buildLines, alignEs, isSilentLine, estimateOffset). La API ya trae las pistas como cues { start, end, text }.

var MAX_WORDS = 10; // una línea de pista automática se cierra al llegar a 10 palabras
var MAX_GAP = 0.6; // segundos: hueco máximo para unir dos cues automáticos
var OFFSET_TOL = 0.25; // segundos: tolerancia al estimar el desfase entre dos pistas

function collapse(s) {
  return String(s == null ? "" : s).replace(/\s+/g, " ").trim();
}

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function hasLetters(s) {
  return /\p{L}/u.test(s);
}

function wordCount(s) {
  return collapse(s).split(" ").filter(Boolean).length;
}

/** Línea sin nada que escuchar: "[Music]", "♪", "(Laughter)" o sin letras. */
function isSilentLine(en) {
  var t = collapse(en);
  if (!hasLetters(t)) return true;
  return /^[\[(♪\s]*(music|applause|laughter|laughs|cheering|silence|inaudible|música|aplausos|risas)[\])♪\s.]*$/i.test(t);
}

/** json3 de YouTube -> [{ start, end, text }] en segundos, ordenado. Descarta eventos sin letras. */
function parseJson3(json) {
  if (typeof json === "string") {
    try { json = JSON.parse(json); } catch (e) { return []; }
  }
  var events = json && Array.isArray(json.events) ? json.events : [];
  var cues = [];
  for (var k = 0; k < events.length; k++) {
    var ev = events[k];
    if (!ev || !Array.isArray(ev.segs)) continue;
    var text = collapse(decode(ev.segs.map(function (s) { return (s && s.utf8) || ""; }).join("")));
    if (!hasLetters(text)) continue;
    var start = (Number(ev.tStartMs) || 0) / 1000;
    var dur = (Number(ev.dDurationMs) || 0) / 1000;
    cues.push({ start: start, end: start + dur, text: text });
  }
  cues.sort(function (a, b) { return a.start - b.start; });
  return cues;
}

/**
 * cues -> líneas. end = min(start + dur, siguiente.start) (las automáticas se solapan).
 * Con { asr:true } une cues consecutivos mientras la línea tenga < 10 palabras y el hueco sea < 0,6 s;
 * corta antes si la línea ya termina en . ? !
 */
function buildLines(cues, opts) {
  var asr = !!(opts && opts.asr);
  var items = [];
  for (var k = 0; k < cues.length; k++) {
    var c = cues[k];
    var next = cues[k + 1];
    var end = c.end;
    if (next && next.start < end) end = next.start;
    if (!(end > c.start)) end = c.start + 0.5; // cue sin duración
    items.push({ start: c.start, end: end, text: c.text });
  }
  var merged = items;
  if (asr) {
    merged = [];
    var cur = null;
    items.forEach(function (it) {
      if (cur && !isSilentLine(cur.text) && !isSilentLine(it.text) && wordCount(cur.text) < MAX_WORDS && it.start - cur.end < MAX_GAP && !/[.?!]["')\]]*$/.test(cur.text)) {
        cur.text = collapse(cur.text + " " + it.text);
        cur.end = Math.max(cur.end, it.end);
      } else {
        cur = { start: it.start, end: it.end, text: it.text };
        merged.push(cur);
      }
    });
  }
  return merged.map(function (m, i) {
    return { i: i, start: m.start, end: m.end, en: m.text, silent: isSilentLine(m.text) };
  });
}

function overlapOf(aStart, aEnd, bStart, bEnd) {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

/**
 * Desfase constante (segundos) entre la pista es y las líneas: algunas traducciones llegan desplazadas
 * (p. ej. TED). Se busca el desfase más repetido entre cues de igual duración. 0 si no hay evidencia clara.
 */
function estimateOffset(lines, esCues) {
  var votes = [];
  lines.forEach(function (l) {
    var d = l.end - l.start;
    if (d < 0.8) return;
    esCues.forEach(function (c) {
      var cd = c.end - c.start;
      if (Math.abs(cd - d) <= 0.06) votes.push(c.start - l.start);
    });
  });
  if (votes.length < 3) return 0;
  var best = 0;
  var bestCount = 0;
  var zeroCount = 0;
  votes.forEach(function (v) {
    var n = 0;
    for (var k = 0; k < votes.length; k++) if (Math.abs(votes[k] - v) <= OFFSET_TOL) n++;
    if (n > bestCount) { bestCount = n; best = v; }
    if (Math.abs(v) <= OFFSET_TOL) zeroCount = n;
  });
  var min = Math.max(3, Math.round(lines.length * 0.2));
  if (bestCount < min || zeroCount * 2 >= bestCount) return 0;
  var sum = 0;
  var cnt = 0;
  votes.forEach(function (v) { if (Math.abs(v - best) <= OFFSET_TOL) { sum += v; cnt++; } });
  return sum / cnt;
}

/**
 * Agrega .es a cada línea (devuelve copias, no muta). Para cada línea concatena los cues es cuyo punto medio
 * cae en [start, end); si ninguno, el cue es con más solapamiento (aunque ya lo use otra línea: la traducción
 * cubre las dos); si tampoco, "". Un cue solo se concatena en la línea donde cae su punto medio.
 */
function alignEs(lines, esCues) {
  esCues = esCues || [];
  var off = estimateOffset(lines, esCues);
  var cues = esCues.map(function (c) {
    return { start: c.start - off, end: c.end - off, text: c.text, mid: (c.start + c.end) / 2 - off, used: false };
  });
  return lines.map(function (l) {
    var parts = [];
    cues.forEach(function (c) {
      if (!c.used && c.mid >= l.start && c.mid < l.end) {
        c.used = true;
        parts.push(c.text);
      }
    });
    if (!parts.length) {
      var best = null;
      var bestOv = 0;
      cues.forEach(function (c) {
        var ov = overlapOf(l.start, l.end, c.start, c.end);
        if (ov > bestOv) { bestOv = ov; best = c; }
      });
      if (best) parts.push(best.text);
    }
    var copy = {};
    Object.keys(l).forEach(function (k) { copy[k] = l[k]; });
    copy.es = collapse(parts.join(" "));
    return copy;
  });
}


export interface Cue { start: number; end: number; text: string }
export interface CaptionLine { i: number; start: number; end: number; en: string; es?: string; silent: boolean }
export { buildLines, alignEs, isSilentLine, estimateOffset };
