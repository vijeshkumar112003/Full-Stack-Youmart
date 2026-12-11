import { config } from '../config';
import { logger } from '../logger';
import { PRODUCTS_ALIAS } from './collection';
import { GROUPS, ONE_WAY } from './synonyms';

// Amazon-style query understanding, built from YouMart's own catalog:
//  1. Spelling correction - "samsng" -> "samsung", "moblie" -> "mobile", "hedphones" ->
//     "headphones". The dictionary is every word in product titles, brands and category names,
//     with how often it appears; a typed word that is rare (or unknown) is swapped for a much more
//     common word one or two letters away. Brand and category words count extra, so "wach" becomes
//     "watch" (a category) rather than "wash".
//  2. Category intent - "fridge" -> the Refrigerators category, "headphone" -> Headphones: those
//     products are ranked first, ahead of accessories that only mention the word ("Fridge
//     Organizer", "Headphone Case").
// The dictionary is built in the background (the catalog is exported once - about a minute for
// ~280k products) after start-up and refreshed every few hours; until it's ready, search works
// exactly as before.

interface Category {
  name: string;
  /** The category's words, singular ("Quartz Watches" -> quartz, watch). */
  words: Set<string>;
  /** Its head noun(s): the last word, and the hyphen-joined form ("T-Shirts" -> shirt, tshirt). */
  heads: Set<string>;
}

interface Vocabulary {
  /** word -> weighted count (titles 1 per product; brand and category words more). */
  freq: Map<string, number>;
  /** Brand and category words: preferred when correcting. */
  important: Set<string>;
  /** Category words (singular too): never "corrected" - they're what people shop for. */
  categoryWords: Set<string>;
  /** Words by length, for the candidate scan. */
  byLength: Map<number, string[]>;
  categories: Category[];
  builtAt: number;
}

let vocab: Vocabulary | null = null;
let building = false;
const REFRESH_MS = 6 * 60 * 60 * 1000;
const FIRST_BUILD_DELAY_MS = 45_000;

const STOP = new Set([
  'and',
  'for',
  'the',
  'with',
  'from',
  'pack',
  'set',
  'of',
  'in',
  'to',
  'by',
  'or',
  'a',
  'an',
  'men',
  'mens',
  'women',
  'womens',
  'kids',
  'boys',
  'girls',
  'under',
  'below',
  'above',
  'best',
]);

/** "watches" -> "watch", "batteries" -> "battery", "glass" stays "glass". */
export function singular(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us'))
    return w.slice(0, -1);
  return w;
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const hasDigit = (w: string) => /\d/.test(w);

function categoryOf(name: string): Category {
  const ws = words(name).map(singular);
  const joined = singular(
    name
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, '')
      .split(/\s+/)
      .pop() ?? '',
  );
  const heads = new Set<string>();
  if (ws.length) heads.add(ws[ws.length - 1]!);
  if (joined) heads.add(joined);
  // Short plurals: "TVs" -> tv, "ACs" -> ac.
  for (const h of [...heads]) if (h.length === 3 && h.endsWith('s')) heads.add(h.slice(0, -1));
  return { name, words: new Set(ws), heads };
}

async function* exportLines(): AsyncGenerator<string> {
  const url = `${config.typesenseProtocol}://${config.typesenseHost}:${config.typesensePort}/collections/${PRODUCTS_ALIAS}/documents/export?include_fields=title,brand,categoryName`;
  const res = await fetch(url, {
    headers: { 'X-TYPESENSE-API-KEY': config.typesenseApiKey },
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
  if (!res.ok || !res.body) throw new Error(`export failed: HTTP ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    rest += decoder.decode(value, { stream: true });
    let nl = rest.indexOf('\n');
    while (nl >= 0) {
      yield rest.slice(0, nl);
      rest = rest.slice(nl + 1);
      nl = rest.indexOf('\n');
    }
  }
  if (rest.trim()) yield rest;
}

export async function buildVocabulary(): Promise<void> {
  if (building) return;
  building = true;
  const started = Date.now();
  try {
    const freq = new Map<string, number>();
    const important = new Set<string>();
    const categoryWords = new Set<string>();
    const categoryNames = new Map<string, number>();
    const add = (w: string, n: number) => freq.set(w, (freq.get(w) ?? 0) + n);
    let docs = 0;
    for await (const line of exportLines()) {
      let doc: { title?: string; brand?: string; categoryName?: string };
      try {
        doc = JSON.parse(line) as typeof doc;
      } catch {
        continue;
      }
      docs++;
      const seen = new Set<string>();
      for (const w of words(doc.title ?? '')) {
        if (w.length < 3 || hasDigit(w) || seen.has(w)) continue;
        seen.add(w);
        add(w, 1);
      }
      for (const w of words(doc.brand ?? '')) {
        if (w.length < 3 || hasDigit(w)) continue;
        add(w, 2);
        important.add(w);
      }
      if (doc.categoryName) {
        categoryNames.set(doc.categoryName, (categoryNames.get(doc.categoryName) ?? 0) + 1);
        for (const w of words(doc.categoryName)) {
          if (w.length < 3 || hasDigit(w)) continue;
          add(w, 3);
          important.add(w);
          important.add(singular(w));
          categoryWords.add(w);
          categoryWords.add(singular(w));
        }
      }
    }
    // Drop one-off words (typos in titles themselves) unless they're brand / category words.
    for (const [w, n] of freq) if (n < 3 && !important.has(w)) freq.delete(w);
    const byLength = new Map<number, string[]>();
    for (const w of freq.keys()) {
      const list = byLength.get(w.length) ?? [];
      list.push(w);
      byLength.set(w.length, list);
    }
    vocab = {
      freq,
      important,
      categoryWords,
      byLength,
      categories: [...categoryNames.keys()].map(categoryOf),
      builtAt: Date.now(),
    };
    corrections.clear();
    logger.info(
      { docs, words: freq.size, categories: categoryNames.size, ms: Date.now() - started },
      'search vocabulary built',
    );
  } catch (err) {
    logger.warn({ err }, 'search vocabulary build failed (search works without corrections)');
  } finally {
    building = false;
  }
}

/** Builds the dictionary shortly after start-up, then refreshes it every few hours. */
export function startVocabulary(): void {
  setTimeout(() => void buildVocabulary(), FIRST_BUILD_DELAY_MS).unref();
  setInterval(() => void buildVocabulary(), REFRESH_MS).unref();
}

/** Damerau-Levenshtein (optimal string alignment), giving up once it passes `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prevPrev[j - 2]! + 1);
      }
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = cur;
  }
  return prev[b.length]!;
}

const corrections = new Map<string, string>();
const MAX_CACHE = 20_000;

/** The word the shopper most likely meant (or the word itself when it's fine). */
function correctWord(w: string, v: Vocabulary): string {
  if (w.length < 3 || hasDigit(w) || STOP.has(w) || KNOWN.has(w)) return w;
  const cached = corrections.get(w);
  if (cached !== undefined) return cached;
  const own = (v.freq.get(w) ?? 0) + (v.freq.get(singular(w)) ?? 0);
  let best = w;
  // Category words are never "corrected", nor big brands; anything else only when a near word is
  // far more common (so a real but rare word stays as typed).
  const protectedWord =
    own >= 50 ||
    v.categoryWords.has(w) ||
    v.categoryWords.has(singular(w)) ||
    (v.important.has(w) && own >= 40);
  if (!protectedWord) {
    const max = w.length <= 4 ? 1 : 2;
    let bestScore = 0;
    for (let len = w.length - max; len <= w.length + max; len++) {
      for (const cand of v.byLength.get(len) ?? []) {
        // Short words: the first letter must match (keeps "car" from becoming "bar").
        if (w.length <= 5 && cand[0] !== w[0]) continue;
        const d = distance(w, cand, max);
        if (d > max) continue;
        // Singular and plural count together ("speaker" + "speakers").
        const f =
          (v.freq.get(cand) ?? 0) +
          (v.freq.get(`${cand}s`) ?? 0) +
          (v.freq.get(singular(cand)) ?? 0);
        const weight = v.categoryWords.has(cand) ? 6 : v.important.has(cand) ? 2 : 1;
        // One letter away beats two; finishing what was typed ("iphon" -> iphone) counts most.
        const score =
          ((f * weight) / (d === 1 ? 1 : 25)) *
          (cand[0] === w[0] ? 1 : 0.3) *
          (cand.startsWith(w) ? 8 : 1);
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
    }
    // Only when the alternative is clearly what people search for.
    if (best !== w && bestScore < Math.max(20, own * 25)) best = w;
  }
  if (corrections.size > MAX_CACHE) corrections.clear();
  corrections.set(w, best);
  return best;
}

/** "samsng moblie" -> "samsung mobile"; the query unchanged when nothing needs fixing. */
export function correctQuery(q: string): string {
  const v = vocab;
  if (!v) return q;
  const tokens = q.trim().split(/\s+/);
  let changed = false;
  const out = tokens.map((t) => {
    const lower = t.toLowerCase();
    if (!/^[a-z]+$/.test(lower)) return t;
    const fixed = correctWord(lower, v);
    if (fixed !== lower) changed = true;
    return fixed === lower ? t : fixed;
  });
  return changed ? out.join(' ') : q;
}

/** Word -> its synonyms (from the synonym groups), singular. */
const SYN = (() => {
  const m = new Map<string, Set<string>>();
  for (const group of GROUPS) {
    // Each name joined ("mobile phone" -> mobilephone) and its last word (its head noun).
    const forms = group.flatMap((g) => [
      singular(g.replace(/[^a-z0-9]+/g, '')),
      singular(words(g).pop() ?? ''),
    ]);
    for (const g of group) {
      const key = singular(g.replace(/[^a-z0-9]+/g, ''));
      const set = m.get(key) ?? new Set<string>();
      for (const f of forms) set.add(f);
      m.set(key, set);
    }
  }
  return m;
})();

/**
 * The categories the shopper means: those whose head noun is the query's head noun (or a synonym)
 * and that contain the query's other words - "smart watch" -> Smart Watches; "fridge" ->
 * Refrigerators; never "Watch Straps" for "watch". Empty when nothing clearly matches.
 */
export function intentCategories(q: string): string[][] {
  const v = vocab;
  if (!v) return [];
  const ws = words(q)
    .filter((w) => !STOP.has(w) && !hasDigit(w))
    .map(singular);
  if (!ws.length || ws.length > 4) return [];
  const last = ws[ws.length - 1]!;
  const joined = singular(ws.join(''));
  const own = new Set<string>([last, joined]);
  if (last.length === 3 && last.endsWith('s')) own.add(last.slice(0, -1));
  const near = new Set<string>([...(SYN.get(last) ?? []), ...(SYN.get(joined) ?? [])]);
  const others = ws.slice(0, -1);
  const pick = (heads: Set<string>) => {
    const matchHead = v.categories.filter((c) => [...c.heads].some((h) => heads.has(h)));
    // "smart watch": only Smart Watches - if there's no such category, no ranking push at all.
    const strict = matchHead.filter((c) => others.every((o) => c.words.has(o)));
    return strict.slice(0, 25).map((c) => c.name);
  };
  // Tier 1: the word itself ("headphone" -> Over-Ear Headphones); tier 2: its synonyms (Headsets).
  const first = pick(own);
  const second = pick(near).filter((n) => !first.includes(n));
  return [first, second].filter((t) => t.length > 0);
}

/** Words the synonym lists already understand ("frij", "mixie") - never "corrected". */
const KNOWN = new Set<string>(
  [...GROUPS.flat(), ...ONE_WAY.flatMap((o) => [o.root, ...o.synonyms])].flatMap((g) => [
    g.toLowerCase(),
    ...words(g),
  ]),
);

export const vocabularyReady = () => vocab !== null;
