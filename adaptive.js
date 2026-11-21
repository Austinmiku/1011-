'use strict';

// Adaptive practice engine for the personal training mode.
// Pure logic: no DOM, no localStorage. Time (`now`, epoch ms) and randomness
// (`random`, a function returning [0, 1)) are always injected by the caller.
// recordAnswer() and pickNext() update the profile / session objects they are
// given in place and return a result; everything else is side-effect free.

const DAY_MS = 24 * 60 * 60 * 1000;

const CONFIG = Object.freeze({
  initialRating: 1000,
  itemRatings: Object.freeze({ 1: 850, 2: 1000, 3: 1150 }), // 1 recall, 2 compare, 3 apply/infer
  kBase: 60,
  kFloor: 20,
  kDecayPerAttempt: 6,
  masteryMin: 70,
  masteryMinAttempts: 4,
  reviewDays: Object.freeze([1, 3, 7, 14]),
  targetExpected: 0.7,
  recentDays: 7,
  maxRun: 3,
  maxSessions: 30,
});

function newProfile() {
  return { version: 1, concepts: {}, seen: {}, sessions: [] };
}

function expected(rating, difficulty) {
  const itemRating = CONFIG.itemRatings[difficulty] || CONFIG.itemRatings[2];
  return 1 / (1 + Math.pow(10, (itemRating - rating) / 400));
}

function mastery(rating) {
  return Math.round(100 / (1 + Math.pow(10, (CONFIG.initialRating - rating) / 200)));
}

function defaultConcept() {
  return {
    rating: CONFIG.initialRating,
    attempts: 0,
    correct: 0,
    streak: 0,
    stage: 0,
    dueAt: null,
    priority: false,
    lastAt: null,
  };
}

// Read-only lookup: unknown concepts get a fresh default state without storing it.
function conceptOf(profile, id) {
  return (profile.concepts && profile.concepts[id]) || defaultConcept();
}

// Write lookup: creates the concept state in the profile when missing.
function ensureConcept(profile, id) {
  profile.concepts = profile.concepts || {};
  if (!profile.concepts[id]) profile.concepts[id] = defaultConcept();
  return profile.concepts[id];
}

function isMastered(c) {
  return mastery(c.rating) >= CONFIG.masteryMin && c.attempts >= CONFIG.masteryMinAttempts;
}

function isDue(c, now) {
  return c.dueAt != null && c.dueAt <= now;
}

function daysToMs(days) {
  return days * DAY_MS;
}

function snapshot(c) {
  return { rating: c.rating, mastery: mastery(c.rating) };
}

function recordAnswer(profile, { questionId, conceptId, difficulty, correct, now }) {
  const hit = Boolean(correct);
  const c = ensureConcept(profile, conceptId);
  const before = snapshot(c);
  const wasMastered = isMastered(c);

  const exp = expected(c.rating, difficulty);
  const k = Math.max(CONFIG.kFloor, CONFIG.kBase - CONFIG.kDecayPerAttempt * c.attempts);
  c.rating += k * ((hit ? 1 : 0) - exp);
  c.attempts += 1;
  if (hit) c.correct += 1;
  c.streak = hit ? c.streak + 1 : 0;
  c.lastAt = now;

  let masteredNow = false;
  let reviewed = false;
  const lastStage = CONFIG.reviewDays.length - 1;
  if (!wasMastered && isMastered(c)) {
    masteredNow = true;
    c.stage = 0;
    c.dueAt = now + daysToMs(CONFIG.reviewDays[0]);
    c.priority = false;
  } else if (isDue(c, now)) {
    reviewed = true;
    if (hit) {
      c.stage = Math.min(c.stage + 1, lastStage);
      c.dueAt = now + daysToMs(CONFIG.reviewDays[c.stage]);
    } else {
      c.stage = 0;
      c.dueAt = now + daysToMs(CONFIG.reviewDays[0]); // due again tomorrow
    }
  }

  profile.seen = profile.seen || {};
  const prev = profile.seen[questionId];
  profile.seen[questionId] = { at: now, count: prev ? prev.count + 1 : 1, lastCorrect: hit };

  return { before, after: snapshot(c), masteredNow, reviewed };
}

function dueConcepts(profile, conceptIds, now) {
  return conceptIds
    .filter((id) => isDue(conceptOf(profile, id), now))
    .sort((a, b) => conceptOf(profile, a).dueAt - conceptOf(profile, b).dueAt);
}

// Concept priority: priority flag, then due reviews, then the unpracticed and practiced-but-not-mastered
// concepts, then mastered-and-not-due (least recently practiced first).
// Default order ranks practiced-but-not-mastered (weakest first) before never practiced.
// With coverFirst, never practiced concepts rank before practiced-but-not-mastered ones.
function rankConcepts(profile, conceptIds, now, coverFirst) {
  const unpracticedBucket = coverFirst ? 2 : 3;
  const practicedBucket = coverFirst ? 3 : 2;
  return conceptIds
    .map((id, index) => {
      const c = conceptOf(profile, id);
      let bucket;
      let key = 0;
      if (c.priority) {
        bucket = 0;
      } else if (isDue(c, now)) {
        bucket = 1;
        key = c.dueAt;
      } else if (c.attempts === 0) {
        bucket = unpracticedBucket;
      } else if (!isMastered(c)) {
        bucket = practicedBucket;
        key = mastery(c.rating);
      } else {
        bucket = 4;
        key = c.lastAt == null ? 0 : c.lastAt;
      }
      return { id, index, bucket, key };
    })
    .sort((a, b) => a.bucket - b.bucket || a.key - b.key || a.index - b.index)
    .map((row) => row.id);
}

function isRecent(profile, questionId, now) {
  const seen = profile.seen && profile.seen[questionId];
  return Boolean(seen) && now - seen.at < daysToMs(CONFIG.recentDays);
}

function pickNext(profile, { questions, conceptIds, session, now, random }) {
  const sess = session || { askedIds: [], lastConcept: null, run: 0 };
  sess.askedIds = sess.askedIds || [];
  sess.run = sess.run || 0;
  sess.lastConcept = sess.lastConcept == null ? null : sess.lastConcept;

  const inScope = new Set(conceptIds || []);
  const asked = new Set(sess.askedIds);
  const byConcept = new Map();
  for (const q of questions || []) {
    if (asked.has(q.id) || !inScope.has(q.conceptId)) continue;
    if (!byConcept.has(q.conceptId)) byConcept.set(q.conceptId, []);
    byConcept.get(q.conceptId).push(q);
  }
  if (byConcept.size === 0) return null;

  const ranked = rankConcepts(profile, conceptIds.filter((id) => byConcept.has(id)), now, Boolean(sess.coverFirst));
  // Avoid more than maxRun questions in a row from one concept; if that concept is the
  // only one left, the ranking's first entry is used anyway.
  const concept = ranked.find((id) => !(id === sess.lastConcept && sess.run >= CONFIG.maxRun)) || ranked[0];

  const candidates = byConcept.get(concept);
  const fresh = candidates.filter((q) => !isRecent(profile, q.id, now));
  const options = fresh.length > 0 ? fresh : candidates;
  const c = conceptOf(profile, concept);
  const scored = options.map((q) => ({
    q,
    gap: Math.abs(expected(c.rating, q.difficulty) - CONFIG.targetExpected),
  }));
  const best = Math.min(...scored.map((s) => s.gap));
  const tied = scored.filter((s) => s.gap - best < 1e-9).map((s) => s.q);
  const roll = typeof random === 'function' ? random() : 0;
  const chosen = tied[Math.min(tied.length - 1, Math.floor(roll * tied.length))];

  sess.askedIds.push(chosen.id);
  sess.run = concept === sess.lastConcept ? sess.run + 1 : 1;
  sess.lastConcept = concept;
  return chosen;
}

function summary(profile, { concepts, now }) {
  const ids = (concepts || []).map((c) => (typeof c === 'string' ? c : c.id));
  const rows = ids.map((id) => {
    const c = conceptOf(profile, id);
    return { id, dueAt: c.dueAt, mastery: mastery(c.rating), practiced: c.attempts > 0, mastered: isMastered(c) };
  });
  const practiced = rows.filter((r) => r.practiced);
  const score = practiced.length === 0
    ? 0
    : Math.round(practiced.reduce((sum, r) => sum + r.mastery, 0) / practiced.length);
  const weak = practiced
    .filter((r) => !r.mastered)
    .sort((a, b) => a.mastery - b.mastery)
    .map((r) => ({ id: r.id, mastery: r.mastery }));
  const strong = rows
    .filter((r) => r.mastered)
    .sort((a, b) => b.mastery - a.mastery)
    .map((r) => ({ id: r.id, mastery: r.mastery }));
  const upcoming = rows.map((r) => r.dueAt).filter((d) => d != null && d > now);
  return {
    score,
    practiced: practiced.length,
    total: ids.length,
    mastered: strong.length,
    weak,
    strong,
    due: dueConcepts(profile, ids, now),
    nextReviewAt: upcoming.length > 0 ? Math.min(...upcoming) : null,
  };
}

function importWeakConcepts(profile, conceptIds) {
  for (const id of conceptIds || []) ensureConcept(profile, id).priority = true;
  return profile;
}

const api = {
  CONFIG,
  newProfile,
  expected,
  mastery,
  recordAnswer,
  dueConcepts,
  pickNext,
  summary,
  importWeakConcepts,
};

if (typeof window !== 'undefined') window.GuardianAdaptive = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
