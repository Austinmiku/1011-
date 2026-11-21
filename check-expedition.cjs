const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The question bank is a browser script that assigns window.GUARDIAN_QUESTION_BANK.
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'question-bank.js'), 'utf8'), sandbox);
const bank = sandbox.window.GUARDIAN_QUESTION_BANK;

const map = require('./concept-map.js');
const exp = require('./expedition.js');

const DIRECTIONS = ['geo', 'history', 'society'];
const RANGES = ['upper', 'lower', 'all'];

function memoryStore(initial) {
  const data = new Map(initial ? [[exp.STORAGE_KEY, initial]] : []);
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function check(name, fn) {
  fn();
  console.log(`ok - ${name}`);
}

check('direction partition covers all 32 concepts and 120 questions as 40 / 50 / 30', () => {
  assert.equal(map.concepts.length, 32);
  const seen = new Map();
  for (const concept of map.concepts) {
    assert.ok(DIRECTIONS.includes(concept.direction), `${concept.id} needs a direction`);
    seen.set(concept.id, concept.direction);
  }
  assert.equal(seen.size, 32);

  const counts = { geo: 0, history: 0, society: 0 };
  let questions = 0;
  for (const [id, info] of Object.entries(map.questions)) {
    counts[seen.get(info.concept)] += 1;
    questions += 1;
    assert.ok(id.length > 0);
  }
  assert.equal(questions, 120);
  assert.deepEqual(counts, { geo: 40, history: 50, society: 30 });

  // Each direction's concepts over the full range must cover all of its questions.
  for (const direction of DIRECTIONS) {
    const ids = exp.conceptIdsFor(direction, exp.RANGES.all, map);
    const pooled = exp.poolFor(direction, exp.RANGES.all, map, bank);
    assert.equal(pooled.length, counts[direction], `${direction} pool must hold its questions`);
    assert.ok(ids.length > 0);
  }
});

check('every direction and range pool holds at least 12 questions', () => {
  for (const direction of DIRECTIONS) {
    for (const range of RANGES) {
      const pool = exp.poolFor(direction, exp.RANGES[range], map, bank);
      assert.ok(pool.length >= 12, `${direction}/${range} has only ${pool.length} questions`);
      assert.equal(new Set(pool.map((q) => q.id)).size, pool.length, `${direction}/${range} must not repeat questions`);
    }
  }
});

check('length goes 9, 10, 11, 12 and stays at 12', () => {
  const lengths = [];
  let state = exp.readState(memoryStore(null));
  for (let win = 0; win < 6; win += 1) {
    lengths.push(exp.questionCount(state.streak));
    state = exp.afterVoyage(state, true);
  }
  assert.deepEqual(lengths, [9, 10, 11, 12, 12, 12]);
  assert.equal(exp.questionCount(100), 12);
});

check('defeat resets the streak and the next voyage goes back to 9 questions', () => {
  let state = exp.readState(memoryStore(null));
  state = exp.afterVoyage(state, true);
  state = exp.afterVoyage(state, true);
  assert.equal(exp.questionCount(state.streak), 11);
  state = exp.afterVoyage(state, false);
  assert.equal(state.streak, 0);
  assert.equal(exp.questionCount(state.streak), 9);
  assert.equal(state.best, 2, 'best keeps the longest streak');
});

check('recommendation picks the direction with the lowest practiced mastery', () => {
  const stats = {
    geo: { total: 11, practiced: 3, mastery: 35 },
    history: { total: 13, practiced: 4, mastery: 62 },
    society: { total: 8, practiced: 2, mastery: 48 },
  };
  assert.equal(exp.recommend(stats), 'geo');
  assert.equal(exp.resolveDirection('recommend', stats), 'geo');
  assert.equal(exp.resolveDirection('society', stats), 'society', 'an explicit choice is never overridden');

  // Ignore unpracticed directions when others are practiced.
  const partial = {
    geo: { total: 11, practiced: 0, mastery: null },
    history: { total: 13, practiced: 4, mastery: 70 },
    society: { total: 8, practiced: 2, mastery: 40 },
  };
  assert.equal(exp.recommend(partial), 'society');
});

check('with nothing practiced, recommendation picks the direction with the most unpracticed concepts', () => {
  const none = {
    geo: { total: 7, practiced: 0, mastery: null },
    history: { total: 5, practiced: 0, mastery: null },
    society: { total: 4, practiced: 0, mastery: null },
  };
  assert.equal(exp.recommend(none), 'geo');
  const allRange = {
    geo: { total: 11, practiced: 0, mastery: null },
    history: { total: 13, practiced: 0, mastery: null },
    society: { total: 8, practiced: 0, mastery: null },
  };
  assert.equal(exp.recommend(allRange), 'history');
});

check('corrupt storage recovers to a fresh state and stays writable', () => {
  for (const raw of ['{not json', '[1,2,3]', 'null', '{"streak":-4,"best":"x","direction":"moon","range":"mars"}']) {
    const state = exp.readState(memoryStore(raw));
    assert.equal(state.streak, 0);
    assert.equal(state.best, 0);
    assert.equal(state.direction, 'recommend');
    assert.equal(state.range, null);
  }
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('blocked'); } };
  assert.equal(exp.readState(broken).streak, 0, 'a throwing store falls back to defaults');
  assert.doesNotThrow(() => exp.writeState(broken, { streak: 1 }));

  const store = memoryStore(null);
  exp.writeState(store, { streak: 2, best: 3, direction: 'history', range: 'lower' });
  assert.deepEqual(exp.readState(store), { streak: 2, best: 3, direction: 'history', range: 'lower' });
});

check('default range is upper while unlocked <= 4, otherwise all', () => {
  assert.equal(exp.defaultRange(1), 'upper');
  assert.equal(exp.defaultRange(4), 'upper');
  assert.equal(exp.defaultRange(5), 'all');
});

check('art level stays inside the chosen range', () => {
  for (let streak = 0; streak < 10; streak += 1) {
    assert.ok([1, 2, 3, 4].includes(exp.artLevel(exp.RANGES.upper, streak)));
    assert.ok([5, 6, 7, 8].includes(exp.artLevel(exp.RANGES.lower, streak)));
  }
});

console.log('Free voyage rules passed');
