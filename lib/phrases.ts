/* eslint-disable */
// @ts-nocheck
// Frases y phrasal verbs (puro). Port de flashcardia-extension/src/lib/phrases.js: misma lógica, misma lista
// (assets/data/phrases.json, Wiktionary CC BY-SA 4.0, ver PHRASES-LICENSE.txt). Sin IA.

// Irregulares: forma -> lema (~90).
var IRR = {
  am: "be", is: "be", are: "be", was: "be", were: "be", been: "be", being: "be",
  got: "get", gotten: "get", gave: "give", given: "give", took: "take", taken: "take",
  ran: "run", went: "go", gone: "go", goes: "go", came: "come", made: "make", put: "put", set: "set",
  did: "do", done: "do", does: "do", had: "have", has: "have", saw: "see", seen: "see",
  knew: "know", known: "know", thought: "think", brought: "bring", bought: "buy", caught: "catch",
  taught: "teach", told: "tell", said: "say", found: "find", felt: "feel", kept: "keep", left: "leave",
  lost: "lose", paid: "pay", sold: "sell", sent: "send", spent: "spend", stood: "stand", understood: "understand",
  held: "hold", heard: "hear", hung: "hang", led: "lead", let: "let", lay: "lie", laid: "lay", meant: "mean",
  met: "meet", read: "read", rode: "ride", ridden: "ride", rang: "ring", rung: "ring", rose: "rise", risen: "rise",
  sat: "sit", slept: "sleep", spoke: "speak", spoken: "speak", swept: "sweep", swam: "swim", swum: "swim",
  threw: "throw", thrown: "throw", woke: "wake", woken: "wake", wore: "wear", worn: "wear", won: "win",
  wrote: "write", written: "write", broke: "break", broken: "break", chose: "choose", chosen: "choose",
  drew: "draw", drawn: "draw", drank: "drink", drunk: "drink", drove: "drive", driven: "drive",
  ate: "eat", eaten: "eat", fell: "fall", fallen: "fall", flew: "fly", flown: "fly", forgot: "forget",
  forgotten: "forget", grew: "grow", grown: "grow", hid: "hide", hidden: "hide", hit: "hit", hurt: "hurt",
  lit: "light", shook: "shake", shaken: "shake", shot: "shoot", shut: "shut", sang: "sing", sung: "sing",
  sank: "sink", sunk: "sink", stole: "steal", stolen: "steal", stuck: "stick", struck: "strike", swore: "swear",
  tore: "tear", torn: "tear", withdrew: "withdraw", bit: "bite", bitten: "bite", blew: "blow", blown: "blow",
  began: "begin", begun: "begin", built: "build", burnt: "burn", cut: "cut", dealt: "deal", dug: "dig",
  fed: "feed", fought: "fight", froze: "freeze", frozen: "freeze", forgave: "forgive", ground: "grind",
  lent: "lend", rid: "rid", sought: "seek", shone: "shine", slid: "slide", spun: "spin", split: "split",
  spread: "spread", stung: "sting", strode: "stride", swung: "swing", wept: "weep", wound: "wind",
  men: "man", children: "child", people: "person",
};

var NO_ES = /(?:ss|us|is)$/; // glass, bus, this: no son plural en -es/-s

function lemma(w: any): string {
  w = String(w == null ? "" : w).toLowerCase().replace(/’/g, "'");
  if (Object.prototype.hasOwnProperty.call(IRR, w)) return IRR[w];
  var n = w.length;
  if (n > 4 && w.slice(-3) === "ies") return w.slice(0, -3) + "y";
  if (n > 4 && w.slice(-3) === "ied") return w.slice(0, -3) + "y";
  if (n > 4 && /(?:ch|sh|ss|x|z|o)es$/.test(w)) return w.slice(0, -2);
  if (n > 4 && w.slice(-3) === "ing") return stem(w.slice(0, -3));
  if (n > 3 && w.slice(-2) === "ed") return stem(w.slice(0, -2));
  if (n > 3 && w.slice(-1) === "s" && !NO_ES.test(w)) return w.slice(0, -1);
  return w;
}

// Quita -ing/-ed: doble consonante (getting -> get), e final (making -> make).
function stem(b: string): string {
  var n = b.length;
  if (n > 2 && b.charAt(n - 1) === b.charAt(n - 2) && /[bgmnprt]/.test(b.charAt(n - 1))) return b.slice(0, -1);
  if (n === 2 && /^[aeiou][a-z]$/.test(b)) return b + "e"; // using -> use
  if (/[^aeiou][aeiou][kvczgs]$/.test(b) && n <= 5) return b + "e"; // making, moved, closed
  if (n <= 4 && /[^aeiou][aeiou][dlmnprt]$/.test(b) && (b.match(/[aeiou]+/g) || []).length === 1) return b + "e"; // hoped, shaped
  return b;
}

var POSS = { my: 1, your: 1, his: 1, her: 1, its: 1, our: 1, their: 1, "one's": 1, "someone's": 1 };
var HOLE = { someone: 1, something: 1 };
var BLOCK_MID = { left: 1, right: 1, back: 1, home: 1, there: 1, here: 1 };

function tok(w) {
  return String(w).toLowerCase().replace(/’/g, "'");
}

function build(entries) {
  var index = new Map();
  (entries || []).forEach(function (e) {
    var words = String(e.p).toLowerCase().split(" ");
    var item = { p: e.p, words: words, sep: !!e.sep, src: e.src };
    var key = lemma(words[0]);
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(item);
  });
  index.forEach(function (list) {
    list.sort(function (a, b) {
      return b.words.length - a.words.length;
    });
  });
  return index;
}

function isVerbWord(w) {
  return Object.prototype.hasOwnProperty.call(IRR, w) && IRR[w] !== w || lemmaIsListedVerb(w);
}
function lemmaIsListedVerb(w) {
  return /^(?:turn|pick|put|take|give|get|look|go|come|run|make|keep|bring|set|let|call|cut|hold|pull|push|throw|switch)(?:s|ed|ing)?$/.test(w);
}

var PRON_RE = /^(?:it|them|him|her|me|us|you|this|that|these|those)$/;
var QUANT = { all: 1, both: 1, each: 1, half: 1 };
// Palabras que no pueden ir entre verbo y partícula: delatan otra estructura («put it to the test»).
var STOP_MID = { to: 1, and: 1, or: 1, but: 1, of: 1, in: 1, on: 1, at: 1, for: 1, with: 1, from: 1, by: 1, that: 1, who: 1, which: 1, when: 1, if: 1, because: 1, so: 1, then: 1 };

var DET = { the: 1, a: 1, an: 1, this: 1, that: 1, these: 1, those: 1, my: 1, your: 1, his: 1, her: 1, our: 1, their: 1, some: 1, any: 1, no: 1, every: 1, each: 1 };

// Intenta casar la entrada en words a partir de i. Devuelve índices o null.
function tryMatch(item, words, i, stops) {
  var ew = item.words;
  var idx = [i];
  var pos = i + 1;
  for (var k = 1; k < ew.length; k++) {
    var e = ew[k];
    if (HOLE[e]) {
      // hueco: 1-3 palabras hasta la siguiente palabra de la entrada
      var next = ew[k + 1];
      var found = -1;
      for (var g = 1; g <= 3 && pos + g - 1 < words.length; g++) {
        if (next === undefined) { found = g; break; }
        if (wordEq(next, tok(words[pos + g]))) { found = g; break; }
      }
      if (found < 0) return null;
      for (var h = 0; h < found; h++) idx.push(pos + h);
      pos += found;
      continue;
    }
    if (pos >= words.length) return null;
    var w = tok(words[pos]);
    if (wordEq(e, w)) {
      idx.push(pos);
      pos++;
      continue;
    }
    // Separable: 1-3 palabras entre el verbo y la partícula (solo para la partícula, k === 1).
    if (item.sep && k === 1 && ew.length === 2) {
      for (var gap = 1; gap <= 3; gap++) {
        var pi = pos + gap - 1;
        if (pi + 1 >= words.length) break;
        // La puntuación (coma, punto...) corta: no se cruza entre el verbo y la partícula.
        var cut = false;
        if (stops) for (var sx = i; sx < pos + gap; sx++) if (stops[sx]) cut = true;
        if (cut) break;
        var mid = [];
        var okMid = true;
        for (var m = 0; m < gap; m++) {
          var mw = tok(words[pos + m]);
          if (BLOCK_MID[mw] || STOP_MID[mw] || (isVerbWord(mw) && !DET[mw])) okMid = false;
          mid.push(mw);
        }
        if (!okMid) break;
        if (!wordEq(e, tok(words[pos + gap]))) continue;
        // «put the keys on the table»: partícula seguida de determinante = preposición.
        var after = words[pos + gap + 1] != null ? tok(words[pos + gap + 1]) : null;
        if (after && DET[after] && !(gap === 1 && PRON_RE.test(mid[0]))) break;
        if (gap === 1 && !PRON_RE.test(mid[0])) break;
        // 2 palabras: «the keys», «my keys» o «it all» / «them both».
        if (gap === 2 && !DET[mid[0]] && !POSS[mid[0]] && !(PRON_RE.test(mid[0]) && QUANT[mid[1]])) break;
        // 3 palabras: determinante/posesivo/«all» + dos palabras («the old keys», «all the keys»).
        if (gap === 3 && !DET[mid[0]] && !POSS[mid[0]] && !QUANT[mid[0]]) break;
        var out = [i];
        for (var q = 0; q < gap; q++) out.push(pos + q);
        out.push(pos + gap);
        return out;
      }
    }
    return null;
  }
  return idx;
}

function wordEq(e, w) {
  if (e === w) return true;
  if (POSS[e] && (POSS[w] || w === "one's")) return true;
  return false;
}

/** words = solo palabras de splitCaption; stops (opcional) = stops[i] true si tras la palabra i hay puntuación que corta la frase. -> [{ from, to, idx, entry }] sin solapes, de izquierda a derecha. */
function find(index, words, stops) {
  var found = [];
  for (var i = 0; i < words.length; i++) {
    var cands = index.get(lemma(words[i]));
    if (!cands) continue;
    var best = null;
    for (var c = 0; c < cands.length; c++) {
      var idx = tryMatch(cands[c], words, i, stops);
      if (!idx) continue;
      if (!best || idx.length > best.idx.length || (idx.length === best.idx.length && cands[c].words.length > best.entry.words.length)) {
        best = { from: idx[0], to: idx[idx.length - 1], idx: idx, entry: cands[c] };
      }
    }
    if (best) found.push(best);
  }
  // Más larga gana, sin solapes (los índices usados no se repiten).
  var order = found.slice().sort(function (a, b) {
    return b.idx.length - a.idx.length || a.from - b.from;
  });
  var used = {};
  var kept = [];
  order.forEach(function (f) {
    for (var x = f.from; x <= f.to; x++) if (used[x]) return;
    for (var y = 0; y < f.idx.length; y++) used[f.idx[y]] = 1;
    kept.push(f);
  });
  kept.sort(function (a, b) { return a.from - b.from; });
  return kept;
}

var WORD_RE = /\p{L}+(?:['’\-]\p{L}+)*/gu;
var BREAK_RE = /[.,;:!?…()\u2014\u2013\n]/;

/** Como find, pero a partir del texto: marca la puntuación entre palabras para no cruzarla. */
function findInText(index, text) {
  text = String(text == null ? "" : text);
  var words = [];
  var stops = [];
  var m;
  var last = -1;
  WORD_RE.lastIndex = 0;
  while ((m = WORD_RE.exec(text)) !== null) {
    if (last >= 0) stops[words.length - 1] = BREAK_RE.test(text.slice(last, m.index));
    words.push(m[0]);
    last = m.index + m[0].length;
  }
  if (words.length) stops[words.length - 1] = true;
  return find(index, words, stops);
}


export interface PhraseEntry { p: string; sep?: boolean; src?: string }
export interface PhraseMatch { from: number; to: number; idx: number[]; entry: { p: string; words: string[]; sep: boolean; src?: string } }

let cached: Map<string, any[]> | null = null;

/** Índice de la lista local, armado una sola vez y a pedido (el JSON pesa ~240 KB). */
export function getPhraseIndex(): Map<string, any[]> {
  if (!cached) {
    const data = require('../assets/data/phrases.json') as { entries: PhraseEntry[] };
    cached = build(data.entries);
  }
  return cached;
}

/** Frases y phrasal verbs que hay dentro de un texto, de izquierda a derecha y sin solapes. */
export function phrasesIn(text: string): PhraseMatch[] {
  return findInText(getPhraseIndex(), text);
}

export { lemma, build, find, findInText };
