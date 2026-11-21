const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KEY = 'relicGuardian-personal-v1';
const store = new Map();
global.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

// The real question bank is a browser global; load it into a sandbox to read it.
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'question-bank.js'), 'utf8'), sandbox);
const bank = sandbox.window.GUARDIAN_QUESTION_BANK;

const modulePath = path.join(__dirname, 'story-adaptive.js');
const load = () => {
  delete require.cache[require.resolve(modulePath)];
  return require(modulePath);
};
const story = load();
const units = Object.keys(bank);
const fresh = () => { store.clear(); story.reset(); };

const checks = [];
function check(name, fn) { checks.push({ name, fn }); }

check('first question of every unit is difficulty 1', () => {
  for (const unit of units) {
    fresh();
    const id = story.begin(unit, bank[unit]);
    assert.ok(id, `${unit} must yield a first question`);
    assert.equal(story.difficulty(id), 1, `${unit} first question must be difficulty 1`);
  }
});

check('ten turns in one battle never repeat a question', () => {
  for (const unit of units) {
    fresh();
    let id = story.begin(unit, bank[unit]);
    const seen = [id];
    for (let turn = 1; turn < 10; turn++) {
      story.record(id, turn % 3 !== 0);
      id = story.next(seen);
      assert.ok(id, `${unit} must offer turn ${turn + 1}`);
      assert.ok(!seen.includes(id), `${unit} repeated ${id}`);
      seen.push(id);
    }
    assert.equal(new Set(seen).size, 10);
  }
});

check('answers persist across reload', () => {
  fresh();
  const unit = units[0];
  const id = story.begin(unit, bank[unit]);
  story.record(id, true);
  story.record(id, true);
  const before = story.overall();
  assert.ok(before.practiced > 0);
  const reloaded = load();
  const after = reloaded.overall();
  assert.deepEqual(after, before);
  assert.equal(reloaded.levelReport(unit).concepts.length, story.levelReport(unit).concepts.length);
});

check('corrupt storage recovers to a fresh profile', () => {
  fresh();
  store.set(KEY, '{not valid json');
  assert.equal(story.overall().practiced, 0);
  const unit = units[1];
  const id = story.begin(unit, bank[unit]);
  assert.ok(id, 'battle must still start with corrupt storage');
  story.record(id, false);
  const saved = JSON.parse(store.get(KEY));
  assert.equal(saved.version, 1);
  store.set(KEY, JSON.stringify({ version: 2, concepts: 'wrong' }));
  assert.equal(story.overall().practiced, 0);
});

check('reset clears the stored profile', () => {
  fresh();
  const unit = units[2];
  const id = story.begin(unit, bank[unit]);
  story.record(id, true);
  assert.ok(story.overall().practiced > 0);
  story.reset();
  assert.equal(store.has(KEY), false);
  assert.equal(story.overall().practiced, 0);
  assert.equal(story.overall().weakest, null);
});

check('a fresh battle on 5A-U1 covers four concepts, each at difficulty 1 where a difficulty 1 question exists', () => {
  fresh();
  const unit = '5A-U1';
  const map = require(path.join(__dirname, 'concept-map.js'));
  const unitQuestions = bank[unit];
  const hasEasyQuestion = (concept) => unitQuestions.some((q) => {
    const info = map.questions[q.id];
    return info && info.concept === concept && info.difficulty === 1;
  });

  const picked = [];
  let id = story.begin(unit, unitQuestions);
  for (let turn = 0; turn < 4; turn++) {
    assert.ok(id, `turn ${turn + 1} must offer a question`);
    picked.push(id);
    story.record(id, true);
    if (turn < 3) id = story.next(picked);
  }

  const concepts = picked.map((questionId) => map.questions[questionId].concept);
  assert.equal(new Set(concepts).size, 4, `expected 4 concepts, got ${concepts.join(', ')}`);
  for (const questionId of picked) {
    const concept = map.questions[questionId].concept;
    if (hasEasyQuestion(concept)) {
      assert.equal(story.difficulty(questionId), 1, `${questionId} should be difficulty 1`);
    }
  }
});

check('reports stay empty until a concept is practiced', () => {
  fresh();
  const report = story.levelReport(units[3]);
  assert.equal(report.score, 0);
  assert.deepEqual(report.concepts, []);
  assert.equal(report.weakest, null);
  assert.equal(story.difficulty('no-such-question'), null);
});

check('weakest concept is reported with its tip after misses', () => {
  fresh();
  const unit = units[4];
  let id = story.begin(unit, bank[unit]);
  for (let turn = 0; turn < 4; turn++) {
    story.record(id, false);
    id = story.next([]);
  }
  const report = story.levelReport(unit);
  assert.ok(report.weakest && report.weakest.tip, 'weakest concept needs a tip');
  assert.ok(report.concepts.every((concept) => concept.mastery >= 0 && concept.mastery <= 100));
  const summary = story.overall();
  assert.equal(summary.weakest.unitKey, unit);
  assert.equal(summary.total, require(path.join(__dirname, 'concept-map.js')).concepts.length);
});

let failed = 0;
for (const { name, fn } of checks) {
  try {
    fn();
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}\n${error.message}`);
  }
}
if (failed) {
  process.exitCode = 1;
} else {
  console.log(`story adaptive: ${checks.length} checks passed (real question bank, ${units.length} units)`);
}
