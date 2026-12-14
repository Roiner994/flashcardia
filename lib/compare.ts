/* eslint-disable */
// @ts-nocheck
// Comparación de lo escrito contra la línea objetivo (modo dictado). Port de flashcardia-extension/src/lib/compare.js
// (mismo algoritmo que la evaluación de pronunciación de la API; «casi» = una letra de diferencia en palabras de 5+).

var NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

var CONTRACTIONS = [
  [/\bi am\b/g, "i'm"], [/\bdo not\b/g, "don't"], [/\bdoes not\b/g, "doesn't"], [/\bdid not\b/g, "didn't"],
  [/\bit is\b/g, "it's"], [/\bthat is\b/g, "that's"], [/\bwhat is\b/g, "what's"], [/\bthere is\b/g, "there's"],
  [/\byou are\b/g, "you're"], [/\bwe are\b/g, "we're"], [/\bthey are\b/g, "they're"],
  [/\bcan not\b|\bcannot\b/g, "can't"], [/\bwill not\b/g, "won't"], [/\bwould not\b/g, "wouldn't"],
  [/\bcould not\b/g, "couldn't"], [/\bshould not\b/g, "shouldn't"], [/\bis not\b/g, "isn't"],
  [/\bare not\b/g, "aren't"], [/\bwas not\b/g, "wasn't"], [/\bhave not\b/g, "haven't"],
  [/\bi will\b/g, "i'll"], [/\bi have\b/g, "i've"], [/\blet us\b/g, "let's"]
];

function clean(s) {
  return String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9'\s-]/g, " ").replace(/-/g, " ");
}

function normToken(t) {
  var w = clean(t).replace(/^'+|'+$/g, "").trim();
  return /^\d+$/.test(w) && Number(w) <= 20 ? NUMBERS[Number(w)] : w;
}

// Contrae el texto para que "I am" y "I'm" sean el mismo token (se aplica a ambos lados).
function tokenize(text) {
  var s = clean(text == null ? "" : text).replace(/\s+/g, " ").trim();
  for (var i = 0; i < CONTRACTIONS.length; i++) s = s.replace(CONTRACTIONS[i][0], CONTRACTIONS[i][1]);
  return s.split(" ").map(normToken).filter(Boolean);
}

function charDistance(a, b) {
  var dp = [];
  for (var i = 0; i <= a.length; i++) { dp.push([i]); }
  for (var j = 0; j <= b.length; j++) dp[0][j] = j;
  for (i = 1; i <= a.length; i++) {
    for (j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

function close(a, b) {
  return a === b || (Math.max(a.length, b.length) >= 5 && charDistance(a, b) <= 1);
}

// Alineación por distancia de edición sobre tokens. Devuelve, por token objetivo,
// { st: "ok"|"almost"|"wrong"|"missing", j } (j = índice del token escrito, o -1).
// Lo escrito de más no resta.
function align(target, spoken) {
  var n = target.length, m = spoken.length;
  function cost(i, j) { return close(target[i], spoken[j]) ? 0 : 1; }
  var dp = [];
  for (var i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); dp[i][0] = i; }
  for (var j = 0; j <= m; j++) dp[0][j] = j;
  for (i = 1; i <= n; i++) {
    for (j = 1; j <= m; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost(i - 1, j - 1));
    }
  }
  var res = [];
  for (i = 0; i < n; i++) res.push({ st: "missing", j: -1 });
  i = n; j = m;
  while (i > 0 && j > 0) {
    if (dp[i][j] === dp[i - 1][j - 1] + cost(i - 1, j - 1)) {
      var a = target[i - 1], b = spoken[j - 1];
      res[i - 1] = { st: a === b ? "ok" : close(a, b) ? "almost" : "wrong", j: j - 1 };
      i--; j--;
    } else if (dp[i][j] === dp[i - 1][j] + 1) i--;
    else j--;
  }
  return res;
}

var RANK = { ok: 0, almost: 1, wrong: 2, missing: 3 };

function compare(target, typed) {
  var display = String(target == null ? "" : target).split(/\s+/).filter(Boolean);
  var spoken = tokenize(typed || "");
  // Cada palabra mostrada puede contraerse en el objetivo; se contrae por pares cuando la
  // contracción fusiona palabras vecinas, para mantener la correspondencia con lo mostrado.
  var items = [];
  for (var k = 0; k < display.length; k++) {
    if (k + 1 < display.length) {
      var pair = display[k] + " " + display[k + 1];
      var pt = tokenize(pair);
      if (pt.length === 1) { items.push({ text: pair, tokens: pt }); k++; continue; }
    }
    items.push({ text: display[k], tokens: tokenize(display[k]) });
  }
  var flat = [];
  items.forEach(function (it, idx) { it.tokens.forEach(function (tok) { flat.push({ tok: tok, idx: idx }); }); });
  var res = align(flat.map(function (f) { return f.tok; }), spoken);
  var worst = items.map(function () { return "ok"; });
  var typedBy = items.map(function () { return []; });
  var has = items.map(function () { return false; });
  flat.forEach(function (f, p) {
    has[f.idx] = true;
    var st = res[p].st;
    if (RANK[st] > RANK[worst[f.idx]]) worst[f.idx] = st;
    if ((st === "wrong" || st === "almost") && res[p].j >= 0) typedBy[f.idx].push(spoken[res[p].j]);
  });
  var words = items.map(function (it, idx) {
    var w = { text: it.text, status: worst[idx] };
    if (worst[idx] === "wrong" || worst[idx] === "almost") w.typed = typedBy[idx].join(" ");
    return w;
  });
  var counted = 0, good = 0;
  words.forEach(function (w, idx) {
    if (!has[idx]) return;
    counted++;
    if (w.status === "ok" || w.status === "almost") good++;
  });
  var score = counted ? Math.round((good / counted) * 100) : 0;
  return { score: score, words: words };
}


export { compare, tokenize };
export interface CompareWord { text: string; status: "ok" | "almost" | "wrong" | "missing"; typed?: string }
export interface CompareResult { score: number; words: CompareWord[] }
