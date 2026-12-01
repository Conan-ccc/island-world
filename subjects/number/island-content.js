// Builds activity parameters for any island and mechanic (pure; rng injected).
// unit = the curriculum unit that gets the credit ('7' or '2+1'), target = the numeral the child has to pick ('7' or '3').
import { sortGame } from '../../core/activities/sort.js';
import { ISLANDS, NAMES, LOOKALIKE, earlierKeys, unitLine, unitOf, homeIsland, nameOf, COUNT_WORDS, factQuestion } from './curriculum.js';
import { masteryCountOf, levelOf, hidesModel, shuffleChoices } from '../../core/level.js';
import { isMastered } from '../../core/mastery.js';
import { themeOf, MECH_TYPE, mechAt, mechsOf } from './themes.js';
import { strokesFor } from './strokes.js';
import { LINES, SUFFIXES } from './voice-keys.js';

const uniq = a => [...new Set(a)];
function shuffle(a, rng) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const noRecord = { mastery: {} };

export function islandUnits(n) { return ISLANDS[n] ? ISLANDS[n].units.map(u => u.key) : []; }

// Units this activity type would help most come first: missing this type, then too few successes, then the rest.
// With 4 or more questions, one in four is a review unit (oldest success first); the returned array carries .review.
export function pickFor(island, keys, n, rng, type, review = [], count = masteryCountOf()) {
  const m = k => island.mastery[k] || { count: 0, types: [] };
  const need = k => !isMastered(island, k, count) && (!m(k).types.includes(type) ? 2 : m(k).count < count ? 1 : 0.5);
  const r = n >= 4 ? Math.min(Math.floor(n / 4), review.length) : 0;
  const rev = review.slice(0, r);
  const groups = [2, 1, 0.5, false].map(g => shuffle(keys.filter(k => !rev.includes(k) && need(k) === g), rng));
  const out = uniq(groups.flat()).slice(0, n - rev.length);
  for (const k of rev) out.splice(Math.floor(rng() * (out.length + 1)), 0, k);
  out.review = rev;
  return out;
}

// Review candidates: earlier islands' units of the same kind + units already mastered here, oldest success first.
// The tens island keeps to its own numbers (its things come in boxes of ten).
export function reviewCandidates(n, islands = {}) {
  const isl = ISLANDS[n];
  const here = islands[String(n)] || noRecord;
  const own = isl.units.map(u => u.key).filter(k => isMastered(here, k, masteryCountOf('number', n)));
  const earlier = isl.tens ? [] : earlierKeys(n);
  const lastOf = k => islands[String(homeIsland(k, n))]?.mastery?.[k]?.lastAt || 0;
  return uniq([...earlier, ...own]).map((k, i) => ({ k, t: lastOf(k), i })).sort((a, b) => a.t - b.t || a.i - b.i).map(x => x.k);
}

// Wrong numerals for an answer: at most one look-alike (6/9, 12/21), then the numbers next to it
// (one, two, three away; on the tens island ten, twenty, thirty away). Only numbers the game can say.
export function decoysFor(value, rng, n, opts = {}) {
  const v = Number(value), step = opts.tens ? 10 : 1, min = opts.tens ? 10 : 0;
  const out = [];
  const look = opts.tens || opts.noLook ? [] : shuffle(LOOKALIKE[v] || [], rng).slice(0, 1);
  const near = [1, 2, 3, 4].flatMap(d => shuffle([v - d * step, v + d * step], rng));
  for (const x of [...look, ...near]) { if (out.length >= n) break; if (x >= min && x !== v && x in NAMES && !out.includes(x)) out.push(x); }
  return out.map(String);
}

// Which units a mechanic can give credit to on this island (map markers, tests, parent report)
export function creditable(n, mech) {
  const isl = ISLANDS[n];
  const keys = islandUnits(n);
  if (mech === 'sort' && isl.kind === 'fact') return [];
  if (mech === 'order' && isl.kind === 'fact') return [];
  if (mech === 'door') return keys.filter(k => isl.trace.includes(String(unitOf(k).value)) && strokesFor(String(unitOf(k).value)));
  if (mech === 'compare' || mech === 'next') return themeOf(n).places.some(p => mechsOf(p).includes(mech)) ? keys : [];
  return keys;
}

export function buildMechs(n, island, settings = {}, rng = Math.random, islands = {}) {
  const isl = ISLANDS[n];
  const kind = isl.kind;
  const keys = isl.units.map(u => u.key);
  const U = k => unitOf(k);
  const T = MECH_TYPE;
  const A = k => String(U(k).value);
  const review = () => reviewCandidates(n, islands);
  const level = levelOf(n);
  const count = masteryCountOf('number', n);
  const motion = level.speed === 1 ? {} : { speed: level.speed };
  const recOf = k => islands[String(homeIsland(k, n))] || (homeIsland(k, n) === n ? island : noRecord);
  const known = k => {
    const rec = recOf(k);
    return hidesModel(level, rec.mastery[k]?.count ?? 0, isMastered(rec, k, masteryCountOf('number', homeIsland(k, n))));
  };
  const dopts = { tens: !!isl.tens, noLook: kind === 'fact' };
  const decoys = (k, c) => decoysFor(A(k), rng, c, dopts);
  const options = (k, c, oldSize = c + 1) => shuffleChoices([A(k), ...decoys(k, c)], rng, oldSize, shuffle);
  const line = k => unitLine(U(k));
  const qty = k => ({ n: U(k).value, pic: isl.pic });
  // What the board shows. A number: the numeral with that many things. A sum: "2 + 1" with the things (without them once it is known).
  // A number that is already known is asked by ear only (no board).
  const show = k => { const u = U(k); return u.kind === 'fact' ? { fact: u, pic: isMastered(recOf(k), k, masteryCountOf('number', homeIsland(k, n))) ? null : isl.pic } : (known(k) ? null : { num: u.value, qty: qty(k) }); };
  const reveal = k => { const u = U(k); return u.kind === 'fact' ? { fact: u, pic: isl.pic, answer: u.value } : { num: u.value, qty: qty(k) }; };
  const ask = (k, suffix) => { const u = U(k); return u.kind === 'fact' ? [factQuestion(u.a, u.op, u.b)] : (known(k) ? [LINES.listen, nameOf(u.value)] : [nameOf(u.value), suffix]); };
  const choice = (k, suffix, c, oldSize) => ({ unit: k, target: A(k), show: show(k), reveal: reveal(k), line: line(k), prompt: ask(k, suffix), listenOnly: kind === 'fact' || !show(k), options: options(k, c, oldSize), decoys: decoys(k, c) });
  // the things to look at and count: a number of things, a + b things, or a things with b of them taken away
  const things = k => { const u = U(k); return u.kind === 'fact' ? { mode: u.op === '+' ? 'add' : 'sub', a: u.a, b: u.b, pic: isl.pic } : { mode: 'count', n: u.value, pic: isl.pic }; };
  const howMany = k => (U(k).op === '-' ? LINES.howManyLeft : LINES.howMany);
  // what is said for each tap while counting: one by one ("하나, 둘"); a box of ten is one tap ("열" / "십, 이십")
  const countSteps = k => {
    const u = U(k);
    const boxes = u.kind === 'num' && (isl.tens || u.value > 10) ? Math.floor(u.value / 10) : 0;
    const totals = [...Array.from({ length: boxes }, (_, i) => (i + 1) * 10),
      ...Array.from({ length: u.value - boxes * 10 }, (_, i) => boxes * 10 + i + 1)];
    return { totals, words: totals.map(n => isl.tens ? nameOf(n) : COUNT_WORDS[n]) };
  };

  // Alternate the instruction each round. Choose the most useful unused unit
  // that can answer that instruction within this island's ordered range.
  const alternating = (mech, eligible, makeRound) => {
    if (kind !== 'num') return { rounds: [] };
    const pool = pickFor(island, keys, keys.length, rng, T[mech], undefined, count);
    let variant = rng() < 0.5;
    const rounds = [];
    for (let i = 0; i < 3; i++) {
      const index = pool.findIndex(k => eligible(keys.indexOf(k), variant));
      const [k] = pool.splice(index, 1);
      rounds.push(makeRound(k, keys.indexOf(k), variant));
      variant = !variant;
    }
    return { rounds };
  };
  return {
    sort: () => {
      const groups = uniq(keys.map(A)).map(key => {
        const value = Number(key);
        let cards;
        if (kind === 'fact') {
          const op = isl.units[0].op;
          // Keep the island's operation and answers. Supply other decompositions
          // when the curriculum lists just one example for this answer.
          cards = [];
          const maxOperand = Math.max(...isl.units.flatMap(u => [u.a, u.b]));
          for (let a = 1; a <= maxOperand; a++) {
            const b = op === '+' ? value-a : a-value;
            if (b > 0 && b <= maxOperand) cards.push({id:a+op+b, fact:{a,op,b}});
          }
        } else {
          cards = [0,1,2].map(variant => ({id:key+'-'+variant,qty:value,pic:isl.pic,variant}));
        }
        return {key, say:nameOf(value), cards};
      });
      return sortGame(groups, kind === 'fact' ? [] : keys, level, rng, LINES.sortAsk);
    },
    order: () => ({prompt:LINES.orderAsk, rounds:Array.from({length:2}, () => {
      const cards = shuffle(keys,rng).slice(0,level.orderSize);
      const seq = [...cards].sort((a,b) => Number(a)-Number(b));
      if (cards.every((k,i) => k === seq[i])) cards.push(cards.shift());
      return {cards,seq};
    })}),
    fruit: () => ({ rounds: pickFor(island, keys, 4, rng, T.fruit, review(), count).map(k => choice(k, SUFFIXES.pickFruit, level.fruitOptions - 1, 4)) }),
    rise: () => ({ rounds: pickFor(island, keys, 2, rng, T.rise, undefined, count).map(k => ({ ...motion, ...choice(k, SUFFIXES.findAll, 3), need: 4 })) }),
    catch: () => ({ rounds: pickFor(island, keys, 2, rng, T.catch, undefined, count).map(k => ({ ...motion, ...choice(k, SUFFIXES.catchIt, 3), need: 3 })) }),
    hop: () => ({ rounds: pickFor(island, keys, 4, rng, T.hop, review(), count).map(k => choice(k, SUFFIXES.hop, level.options - 1, 3)) }),
    find: () => ({ ...choice(pickFor(island, keys, 1, rng, T.find, undefined, count)[0], SUFFIXES.findAll, 3), count: 5 }),
    // rub out the hidden things, count them, pick the numeral
    scratch: () => ({ rounds: pickFor(island, keys, 3, rng, T.scratch, undefined, count).map(k => ({ unit: k, target: A(k), things: things(k), tens: !!isl.tens, options: options(k, level.options - 1, 3), reveal: reveal(k), line: line(k), prompt: [howMany(k)] })) }),
    // tap the things one by one (each tap says the count), then pick the numeral
    count: () => ({ rounds: pickFor(island, keys, 2, rng, T.count, undefined, count).map(k => ({ unit: k, target: A(k), things: things(k), tens: !!isl.tens, ...countSteps(k), options: options(k, 2), reveal: reveal(k), line: line(k),
      prompt: [U(k).value === 0 ? LINES.nothing : LINES.countAll], ask: [howMany(k)] })) }),
    // a friend wants a number of things: give the card that has that many (sums: the bubble shows the sum, the cards are numerals)
    gift: () => ({ rounds: pickFor(island, keys, 3, rng, T.gift, undefined, count).map(k => {
      const u = U(k);
      const card = v => (kind === 'fact' ? String(v) : 'q:' + v);
      return { answer: card(u.value), credit: [k], bubble: kind === 'fact' ? { fact: u } : { num: u.value }, options: shuffle([String(u.value), ...decoysFor(u.value, rng, 2, { ...dopts, noLook: true })], rng).map(card),
        prompt: kind === 'fact' ? [factQuestion(u.a, u.op, u.b)] : [LINES.giftWant, (!isl.tens && COUNT_WORDS[u.value]) || nameOf(u.value)], line: line(k) };
    }) }),
    door: () => {
      const want = pickFor(island, keys, keys.length, rng, T.door, undefined, count);
      // a traced numeral gives credit to the unit with that value that needs tracing most
      const unitOfKey = {};
      for (const t of isl.trace) { const k = want.find(x => A(x) === t); if (k) unitOfKey[t] = k; }
      const rank = t => { const i = want.indexOf(unitOfKey[t]); return i < 0 ? 99 : i; };
      const ks = isl.trace.filter(t => strokesFor(t)).sort((a, b) => rank(a) - rank(b)).slice(0, 3);
      return { keys: ks, unitOf: unitOfKey, lines: Object.fromEntries(ks.map(t => [t, [nameOf(t)]])), guideOpacity: Math.max(0.25, 0.6 - (n - 1) * 0.05) };
    },
    // memory: a numeral and the card with that many things (sums: the sum and its answer; every pair has a different answer)
    pairs: () => {
      const picks = [];
      for (const k of pickFor(island, keys, keys.length, rng, T.pairs, undefined, count)) { if (picks.length < 4 && !picks.some(p => A(p) === A(k))) picks.push(k); }
      return { prompt: LINES.pairs, pairs: picks.map(k => { const u = U(k); return { key: k,
        a: kind === 'fact' ? { fact: u } : { qty: qty(k) }, b: { num: u.value },
        sayA: kind === 'fact' ? [factQuestion(u.a, u.op, u.b)] : [(!isl.tens && COUNT_WORDS[u.value]) || nameOf(u.value)], say: [nameOf(u.value)], line: line(k), credit: [k] }; }) };
    },
    compare: () => alternating('compare', (i, more) => more ? i > 0 : i < keys.length - 1, (k, i, more) => {
      const others = more ? keys.slice(0, i) : keys.slice(i + 1);
      const other = others[Math.floor(rng() * others.length)];
      return { unit: k, more, sides: shuffle([Number(k), Number(other)], rng), right: Number(k),
        pic: isl.pic, prompt: [more ? LINES.more : LINES.less], line: line(k) };
    }),
    next: () => alternating('next', (i, missing) => missing ? i < keys.length - 1 : i >= 2, (k, i, missing) => {
      // At the lower boundary use "? 7 8"; otherwise the missing number is in the middle.
      const hole = missing ? Math.min(1, i) : 2;
      const seq = keys.slice(i - hole, i - hole + 3).map(Number);
      seq[hole] = null;
      const others = shuffle(keys.filter(x => x !== k), rng).slice(0, 2);
      return { unit: k, target: k, seq, options: shuffle([k, ...others], rng),
        prompt: [missing ? LINES.missing : LINES.nextIs], line: line(k) };
    }),
  };
}

// Places of an island with their params builder (theme decides which mechanics take turns at each place)
export function buildPlaces(n, island, settings, rng = Math.random, islands = {}) {
  const mechs = buildMechs(n, island, settings, rng, islands);
  return Object.fromEntries(themeOf(n).places.map(p => [p.id, () => mechs[mechAt(p, island.plays?.[p.id])]()]));
}
export const placeIdsOf = n => themeOf(n).places.map(p => p.id);
