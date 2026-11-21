const assert = require('node:assert/strict');
const path = require('node:path');

const engine = require(path.join(__dirname, 'adaptive.js'));
const { CONFIG, newProfile, expected, mastery, recordAnswer, dueConcepts, pickNext, summary, importWeakConcepts } = engine;

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 0, 1);
const HOUR = 60 * 60 * 1000;

// Seeded PRNG (mulberry32) so the simulation is reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const freshSession = () => ({ askedIds: [], lastConcept: null, run: 0 });

function answer(profile, q, correct, now) {
  return recordAnswer(profile, { questionId: q.id, conceptId: q.conceptId, difficulty: q.difficulty, correct, now });
}

const checks = [];
let simNote = '';
function check(name, fn) { checks.push({ name, fn }); }

check('new concept starts with difficulty 1', () => {
  const qs = [
    { id: 'A-1', conceptId: 'A', difficulty: 3 },
    { id: 'A-2', conceptId: 'A', difficulty: 2 },
    { id: 'A-3', conceptId: 'A', difficulty: 1 },
  ];
  const q = pickNext(newProfile(), { questions: qs, conceptIds: ['A'], session: freshSession(), now: T0, random: rng(1) });
  assert.equal(q.difficulty, 1);
});

check('difficulty rises after correct streak and falls after misses', () => {
  const pool = [];
  for (let i = 0; i < 60; i++) {
    pool.push({ id: `A-${i}`, conceptId: 'A', difficulty: (i % 3) + 1 });
  }
  const profile = newProfile();
  let now = T0;
  const pick = (remaining) => pickNext(profile, { questions: remaining, conceptIds: ['A'], session: freshSession(), now, random: rng(7) });

  let remaining = pool.slice();
  const upSeq = [];
  for (let i = 0; i < 10; i++) {
    const q = pick(remaining);
    upSeq.push(q.difficulty);
    answer(profile, q, true, now);
    remaining = remaining.filter((x) => x !== q);
    now += HOUR;
  }
  assert.equal(upSeq[0], 1);
  assert.ok(upSeq[upSeq.length - 1] > upSeq[0], `expected rising difficulty, got ${upSeq}`);

  const peak = upSeq[upSeq.length - 1];
  const downSeq = [];
  for (let i = 0; i < 10; i++) {
    const q = pick(remaining);
    downSeq.push(q.difficulty);
    answer(profile, q, false, now);
    remaining = remaining.filter((x) => x !== q);
    now += HOUR;
  }
  assert.ok(downSeq[downSeq.length - 1] < peak, `expected falling difficulty from ${peak}, got ${downSeq}`);
});

check('four correct answers reach mastery, all wrong never does', () => {
  const q = { id: 'A-1', conceptId: 'A', difficulty: 2 };
  const right = newProfile();
  const flags = [];
  for (let i = 0; i < 4; i++) flags.push(answer(right, q, true, T0 + i * HOUR).masteredNow);
  assert.deepEqual(flags, [false, false, false, true]);

  const wrong = newProfile();
  for (let i = 0; i < 20; i++) {
    const r = answer(wrong, q, false, T0 + i * HOUR);
    assert.equal(r.masteredNow, false);
  }
  assert.ok(mastery(wrong.concepts.A.rating) < CONFIG.masteryMin);
  assert.equal(summary(wrong, { concepts: ['A'], now: T0 }).mastered, 0);
});

check('one round never repeats a question', () => {
  const pool = [];
  for (const c of ['A', 'B', 'C']) for (let i = 0; i < 4; i++) pool.push({ id: `${c}-${i}`, conceptId: c, difficulty: (i % 3) + 1 });
  const session = freshSession();
  const ids = [];
  for (let i = 0; i < 8; i++) {
    const q = pickNext(newProfile(), { questions: pool, conceptIds: ['A', 'B', 'C'], session, now: T0, random: rng(3 + i) });
    ids.push(q.id);
  }
  assert.equal(new Set(ids).size, 8);
  assert.equal(session.askedIds.length, 8);
});

check('same concept never runs more than 3 in a row unless it is the only one left', () => {
  const pool = [];
  for (const c of ['A', 'B']) for (let i = 0; i < 10; i++) pool.push({ id: `${c}-${i}`, conceptId: c, difficulty: (i % 3) + 1 });
  const session = freshSession();
  const seq = [];
  for (let i = 0; i < 8; i++) {
    seq.push(pickNext(newProfile(), { questions: pool, conceptIds: ['A', 'B'], session, now: T0, random: rng(11 + i) }).conceptId);
  }
  let run = 1;
  for (let i = 1; i < seq.length; i++) {
    run = seq[i] === seq[i - 1] ? run + 1 : 1;
    assert.ok(run <= 3, `run of ${run} in ${seq.join('')}`);
  }

  const onlyA = [];
  for (let i = 0; i < 6; i++) onlyA.push({ id: `A-${i}`, conceptId: 'A', difficulty: 2 });
  const single = freshSession();
  const got = [];
  for (let i = 0; i < 6; i++) {
    const q = pickNext(newProfile(), { questions: onlyA, conceptIds: ['A', 'B'], session: single, now: T0, random: rng(5) });
    assert.ok(q, 'only one concept left should still yield questions');
    got.push(q.conceptId);
  }
  assert.deepEqual(got, ['A', 'A', 'A', 'A', 'A', 'A']);
});

check('concept order: priority > due > practiced-not-mastered > unpracticed > mastered-not-due', () => {
  const now = T0 + 30 * DAY;
  const profile = newProfile();
  profile.concepts = {
    M: { rating: 1200, attempts: 10, correct: 9, streak: 2, stage: 1, dueAt: now + 5 * DAY, priority: false, lastAt: now - DAY },
    W: { rating: 900, attempts: 5, correct: 1, streak: 0, stage: 0, dueAt: null, priority: false, lastAt: now - DAY },
    D: { rating: 1050, attempts: 6, correct: 4, streak: 0, stage: 0, dueAt: now - DAY, priority: false, lastAt: now - 2 * DAY },
    P: { rating: 1000, attempts: 0, correct: 0, streak: 0, stage: 0, dueAt: null, priority: true, lastAt: null },
  };
  const questions = ['M', 'D', 'W', 'U', 'P'].map((c) => ({ id: `${c}-1`, conceptId: c, difficulty: 2 }));
  const session = freshSession();
  const order = [];
  for (let i = 0; i < 5; i++) {
    order.push(pickNext(profile, { questions, conceptIds: ['M', 'U', 'W', 'D', 'P'], session, now, random: rng(2) }).conceptId);
  }
  assert.deepEqual(order, ['P', 'D', 'W', 'U', 'M']);
});

check('review intervals 1/3/7/14 days; wrong review resets to stage 0 and due tomorrow', () => {
  const q = { id: 'A-1', conceptId: 'A', difficulty: 2 };
  const profile = newProfile();
  const c = () => profile.concepts.A;
  const masteredAt = T0 + 3 * 60000;
  for (let i = 0; i < 4; i++) answer(profile, q, true, T0 + i * 60000);
  assert.equal(c().stage, 0);
  assert.equal(c().dueAt, masteredAt + DAY);

  // Not due yet: it is not a review and the schedule does not move.
  const early = answer(profile, q, true, c().dueAt - HOUR);
  assert.equal(early.reviewed, false);
  assert.equal(c().dueAt, masteredAt + DAY);

  let t = c().dueAt;
  for (const days of [3, 7, 14, 14]) {
    const r = answer(profile, q, true, t);
    assert.equal(r.reviewed, true);
    assert.equal(c().dueAt, t + days * DAY);
    t = c().dueAt;
  }
  assert.equal(c().stage, 3);

  const miss = answer(profile, q, false, t);
  assert.equal(miss.reviewed, true);
  assert.equal(c().stage, 0);
  assert.equal(c().dueAt, t + DAY);
  assert.deepEqual(dueConcepts(profile, ['A'], t + DAY), ['A']);
});

check('summary: score, weak and strong ordering, unpracticed counts as absent', () => {
  const now = T0;
  const profile = newProfile();
  profile.concepts = {
    A: { rating: 1200, attempts: 10, correct: 9, streak: 0, stage: 0, dueAt: now - DAY, priority: false, lastAt: now },
    B: { rating: 900, attempts: 5, correct: 1, streak: 0, stage: 0, dueAt: null, priority: false, lastAt: now },
    D: { rating: 1050, attempts: 6, correct: 4, streak: 0, stage: 0, dueAt: now + 3 * DAY, priority: false, lastAt: now },
  };
  const s = summary(profile, { concepts: ['A', 'B', 'C', 'D'], now });
  const expectedScore = Math.round((mastery(1200) + mastery(900) + mastery(1050)) / 3);
  assert.equal(s.score, expectedScore);
  assert.equal(s.practiced, 3);
  assert.equal(s.total, 4);
  assert.equal(s.mastered, 1);
  assert.deepEqual(s.weak.map((w) => w.id), ['B', 'D']);
  assert.ok(s.weak[0].mastery <= s.weak[1].mastery);
  assert.deepEqual(s.strong.map((x) => x.id), ['A']);
  assert.deepEqual(s.due, ['A']);
  assert.equal(s.nextReviewAt, now + 3 * DAY);

  const empty = summary(newProfile(), { concepts: ['A', 'B'], now });
  assert.equal(empty.score, 0);
  assert.equal(empty.practiced, 0);
  assert.deepEqual(empty.weak, []);
});

check('coverFirst: an unpracticed concept beats a practiced weak one; default order keeps the weak one first', () => {
  const now = T0 + 30 * DAY;
  const profile = newProfile();
  profile.concepts = {
    W: { rating: 900, attempts: 5, correct: 1, streak: 0, stage: 0, dueAt: null, priority: false, lastAt: now - DAY },
  };
  const questions = [{ id: 'W-1', conceptId: 'W', difficulty: 2 }, { id: 'U-1', conceptId: 'U', difficulty: 2 }];
  const pickFirst = (session) => pickNext(profile, { questions, conceptIds: ['W', 'U'], session, now, random: rng(2) }).conceptId;
  assert.equal(pickFirst(freshSession()), 'W');
  assert.equal(pickFirst({ ...freshSession(), coverFirst: true }), 'U');
});

check('pickNext returns null when questions run out or none are given', () => {
  const qs = [{ id: 'A-1', conceptId: 'A', difficulty: 1 }, { id: 'A-2', conceptId: 'A', difficulty: 2 }];
  const session = freshSession();
  const profile = newProfile();
  assert.ok(pickNext(profile, { questions: qs, conceptIds: ['A'], session, now: T0, random: rng(1) }));
  assert.ok(pickNext(profile, { questions: qs, conceptIds: ['A'], session, now: T0, random: rng(1) }));
  assert.equal(pickNext(profile, { questions: qs, conceptIds: ['A'], session, now: T0, random: rng(1) }), null);
  assert.equal(pickNext(profile, { questions: [], conceptIds: ['A'], session: freshSession(), now: T0, random: rng(1) }), null);
});

check('importWeakConcepts sets priority', () => {
  const profile = importWeakConcepts(newProfile(), ['X']);
  assert.equal(profile.concepts.X.priority, true);
});

check('simulation: higher-ability students end with higher mastery (200 students x 40 questions)', () => {
  const concepts = ['S1', 'S2', 'S3', 'S4'];
  const bank = [];
  for (const c of concepts) for (let d = 1; d <= 3; d++) for (let i = 0; i < 4; i++) bank.push({ id: `${c}-D${d}-${i}`, conceptId: c, difficulty: d });

  const students = [];
  for (let s = 0; s < 200; s++) {
    const r = rng(1000 + s);
    const ability = 700 + Math.floor(r() * 601);
    const profile = newProfile();
    for (let round = 0; round < 5; round++) {
      const session = freshSession();
      for (let k = 0; k < 8; k++) {
        const now = T0 + round * DAY + k * 60000;
        const q = pickNext(profile, { questions: bank, conceptIds: concepts, session, now, random: r });
        assert.ok(q, 'bank should supply 40 questions across 5 rounds');
        const correct = r() < expected(ability, q.difficulty);
        recordAnswer(profile, { questionId: q.id, conceptId: q.conceptId, difficulty: q.difficulty, correct, now });
      }
    }
    students.push({ ability, mastery: summary(profile, { concepts, now: T0 + 5 * DAY }).score });
  }
  students.sort((a, b) => a.ability - b.ability);
  const avg = (rows) => rows.reduce((sum, x) => sum + x.mastery, 0) / rows.length;
  const low = avg(students.slice(0, 50));
  const high = avg(students.slice(150));
  assert.ok(high > low, `high-ability mean ${high.toFixed(1)} should exceed low-ability mean ${low.toFixed(1)}`);
  simNote = `high=${high.toFixed(1)} low=${low.toFixed(1)}`;
});

let failed = 0;
for (const { name, fn } of checks) {
  try {
    fn();
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}\n${error.message}`);
  }
}
if (failed) {
  process.exit(1);
}
console.log(`adaptive engine: ${checks.length} checks passed (simulation ${simNote})`);
