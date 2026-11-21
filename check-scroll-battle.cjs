const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = __dirname;
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const preview = require(path.join(root, 'scroll-battle.js'));

// Parameter parsing: only ?scrollPreview switches the preview on; unknown values use port.
assert.equal(preview.parsePreview('?x=1'), null, 'normal URLs are not previews');
assert.equal(preview.parsePreview(''), null, 'empty search is not a preview');
assert.deepEqual(preview.parsePreview('?scrollPreview=canal'), { group: 'canal', level: 5 });
assert.deepEqual(preview.parsePreview('?scrollPreview=port'), { group: 'port', level: 6 });
assert.deepEqual(preview.parsePreview('?scrollPreview=power'), { group: 'power', level: 7 });
assert.deepEqual(preview.parsePreview('?scrollPreview=nope'), { group: 'port', level: 6 }, 'unknown value falls back to port');
assert.deepEqual(preview.parsePreview('?scrollPreview='), { group: 'port', level: 6 }, 'empty value falls back to port');
assert.deepEqual(preview.parsePreview('?level=3&scrollPreview=power'), { group: 'power', level: 7 });

// Reading group data must match the three preview groups.
const demoContext = vm.createContext({ window: {} });
vm.runInContext(read('scroll-groups-demo.js'), demoContext);
const groups = JSON.parse(JSON.stringify(demoContext.window.SCROLL_DEMO));
assert.deepEqual(groups.map(group => group.id), ['canal', 'port', 'power']);
for (const group of groups) {
  assert.ok(group.questions.length === 3, `${group.id} must have 3 questions`);
  for (const item of group.questions) {
    assert.equal(item.options.length, 4, `${group.id} options`);
    assert.ok(item.answer >= 0 && item.answer <= 3, `${group.id} answer index`);
  }
}

// Sequence: enemy 6 -> normal correct 5 -> reading group 3 hits 2 -> two normal questions 0.
let enemy = preview.PREVIEW_ENEMY_HP;
assert.equal(enemy, 6);
enemy = Math.max(0, enemy - 1); // first normal question answered correctly
assert.equal(enemy, 5);
enemy = preview.enemyAfterGroup(enemy, groups[0].questions.length);
assert.equal(enemy, 2, 'reading group takes the enemy from 5 to 2');
enemy = Math.max(0, enemy - 1);
assert.equal(enemy, 1);
enemy = Math.max(0, enemy - 1);
assert.equal(enemy, 0, 'enemy reaches 0 after the two normal questions');
assert.equal(preview.enemyAfterHit(0), 0, 'enemy never goes below 0');

// Group rules: a wrong option locks, retry is allowed, and at most 1 heart is lost per group.
for (const group of groups) {
  let s = preview.createGroupState(group.questions.length);
  let losses = 0;
  for (let i = 0; i < group.questions.length; i++) {
    const item = group.questions[i];
    const wrong = (item.answer + 1) % 4;
    const first = preview.chooseOption(s, wrong, item.answer);
    assert.equal(first.outcome, 'wrong', `${group.id} q${i + 1} wrong pick`);
    if (first.heartLost) losses++;
    s = first.state;
    const again = preview.chooseOption(s, wrong, item.answer);
    assert.equal(again.outcome, 'ignored', 'a wrong option stays locked');
    assert.equal(again.heartLost, false, 'locked option costs nothing');
    const right = preview.chooseOption(s, item.answer, item.answer);
    assert.equal(right.outcome, 'correct', `${group.id} q${i + 1} retry is allowed`);
    s = right.state;
    assert.equal(s.solved[i], true, 'correct answer lights the seal');
    const locked = preview.chooseOption(s, item.answer, item.answer);
    assert.equal(locked.outcome, 'ignored', 'a solved question ignores more clicks');
    s = preview.nextQuestion(s);
  }
  assert.equal(losses, 1, `${group.id} loses exactly 1 heart across the group`);
}

// Question counter: 1 normal, 3 group questions, 2 normal = 6 visible questions.
assert.equal(preview.PREVIEW_QUESTION_TOTAL, 1 + groups[0].questions.length + 2, 'visible total matches the sequence');
const counterSteps = [
  ['normal', 0, 1], // question 1 before the scroll
  ['group', 0, 2], ['group', 1, 3], ['group', 2, 4], // reading group
  ['normal', 1, 5], ['normal', 2, 6], // after returning
];
for (const [kind, index, expected] of counterSteps) {
  assert.equal(preview.questionNumber(kind, index), expected, `${kind} ${index} shows ${expected}`);
}
assert.equal(preview.questionLabel(1), '第 1 / 6 題');
assert.equal(preview.questionLabel(4), '第 4 / 6 題');
assert.equal(preview.questionLabel(6), '第 6 / 6 題');

// Out-of-range options are ignored.
const fresh = preview.createGroupState(3);
assert.equal(preview.chooseOption(fresh, 4, 0).outcome, 'ignored');
assert.equal(preview.chooseOption(fresh, -1, 0).outcome, 'ignored');

// Isolation: during the preview nothing is saved, logged, or written to localStorage.
const store = {};
const storageProto = {
  setItem(key, value) { store[key] = String(value); },
  removeItem(key) { delete store[key]; },
  clear() { for (const key of Object.keys(store)) delete store[key]; },
};
const logged = [];
const cloud = {
  log(kind) { logged.push(kind); },
  startSession() { logged.push('start'); },
  endSession() { logged.push('end'); },
  flush() { logged.push('flush'); },
};
const game = {
  saved: 0,
  records: 0,
  adaptive: 0,
  save() { this.saved++; storageProto.setItem('relicGuardian-save', '{}'); },
  addLearningRecord() { this.records++; },
  storyAdaptiveAnswer() { this.adaptive++; },
};
preview.isolate({
  setGlobal(name, fn) { game[name] = fn; },
  cloud,
  storageProto,
});
game.save();
game.addLearningRecord('misconception');
game.storyAdaptiveAnswer({}, true);
cloud.log('judge', {});
cloud.startSession({});
cloud.endSession('cleared');
storageProto.setItem('relicGuardian-sfx', 'off');
storageProto.removeItem('relicGuardian-save');
assert.deepEqual(store, {}, 'localStorage is untouched during the preview');
assert.equal(game.saved, 0, 'the original save body never runs during the preview');
assert.equal(game.records, 0, 'no learning records');
assert.equal(game.adaptive, 0, 'no adaptive recording');
assert.deepEqual(logged, [], 'no cloud logging');

// Hook wiring: the main page loads the preview only with the param, and the boot path is otherwise unchanged.
const html = read('歷史文物守護行動完整版.html');
const hook = 'if(params.has("scrollPreview"))return loadScrollPreview();';
assert.equal(html.split(hook).length - 1, 1, 'one preview hook in the boot callback');
assert.ok(html.includes('["scroll-groups-demo.js"].reduce('), 'preview loads only its demo data dynamically');
assert.ok(html.includes('src="scroll-battle.js?v=') && html.includes('href="scroll-battle.css?v='), 'scroll controller and stylesheet load statically');
assert.ok(html.indexOf(hook) > html.indexOf('document.querySelector("#largeBtn").onclick='), 'hook sits after the vm split point used by other checks');
assert.ok(html.includes('const debug=+params.get("level");if(debug>=1'), 'normal boot path is still present');
assert.equal(html.match(/(?<!\r)\n/g)?.length ?? 0, 0, 'HTML has no LF-only line endings');
for (const file of ['scroll-battle.js', 'scroll-battle.css', 'scroll-groups-demo.js']) {
  assert.ok(fs.existsSync(path.join(root, file)), `${file} exists`);
}
assert.ok(fs.existsSync(path.join(root, 'assets/scroll-roller.webp')), 'scroll roller asset exists');
assert.ok(!fs.existsSync(path.join(root, 'assets/scroll-closeup.webp')), 'closeup picture is removed: no picture switching');

// Camera sequence: one continuous opening of about 1.5s and a closing of about 0.9s.
assert.equal(preview.TIMING.open, 1500, 'opening lasts 1.5s');
assert.equal(preview.TIMING.close, 900, 'closing lasts 0.9s');
assert.ok(preview.TIMING.trigger < preview.TIMING.open, 'trigger pause is shorter than the opening');

// Layout rule: scroll mode adds no layout overrides; these names belonged to the rejected layout.
const css = read('scroll-battle.css');
const js = read('scroll-battle.js');
for (const banned of [':has(', '.battle-screen.gb-on', 'gb-strip', 'gb-readbar', 'gbRead', 'gb-skip', 'gbSkip', 'gb-closeup', '#app', 'bt-question {', 'bt-stage {', 'bt-hud', 'bt-side', 'scroll-closeup']) {
  assert.ok(!css.includes(banned), `scroll-battle.css must not contain ${banned}`);
  assert.ok(!js.includes(banned), `scroll-battle.js must not contain ${banned}`);
}
assert.ok(js.includes('wrapCamera') && js.includes('gb-cam'), 'camera wrapper moves the real scene together');
assert.ok(js.includes('"發動連擊"'), 'last group question continues with 發動連擊');
assert.ok(js.includes('id="btNext"'), 'continue uses the real btNext id');

// Story boss integration (pure rules). Levels 4, 7, 8 are the 8+ HP battles; their units are 5A-U4, 5B-U3, 5B-U4.
const fakeGroup = { id: 'dutch', title: 't', paragraphs: ['p'], questions: [0, 1, 2].map(i => ({ prompt: 'q' + i, options: ['A', 'B', 'C', 'D'], answer: 0, hint: 'h', explain: 'e', concept: '5A-U4-C1' })) };
const fakeGroupB = { id: 'fire', title: 't2', paragraphs: ['p'], questions: fakeGroup.questions };
const eligible = (level, enemyMax, extra = {}) => preview.readingEligible({ storyMode: true, level, enemyMax, groups: [fakeGroup, fakeGroupB], ...extra });
assert.equal(eligible(4, 8), true, 'level 4 (8 HP) shows the scroll');
assert.equal(eligible(7, 8), true, 'level 7 (8 HP) shows the scroll');
assert.equal(eligible(8, 10), true, 'level 8 (10 HP) shows the scroll');
for (const level of [1, 2, 3, 5, 6]) {
  assert.equal(eligible(level, level === 3 || level === 6 ? 8 : 6), false, `level ${level} never shows the scroll`);
}
assert.equal(eligible(4, 8, { storyMode: false }), false, 'class, teacher, custom and voyage modes never show the scroll');
assert.equal(preview.readingEligible({ storyMode: true, level: 4, enemyMax: 8, groups: [] }), false, 'a unit without reading data never shows the scroll');
assert.equal(preview.readingEligible({ storyMode: true, level: 4, enemyMax: 8, groups: null }), false, 'missing reading data never shows the scroll');

// Trigger: once, when enemy HP is at or below half and above 3. Level 4 reaches 4 after four correct answers.
assert.equal(preview.readingShouldTrigger(4, 8, false), true, 'level 4 triggers at 4 of 8 HP');
assert.equal(preview.readingShouldTrigger(5, 8, false), false, 'not above half');
assert.equal(preview.readingShouldTrigger(4, 8, true), false, 'trigger happens once per battle');
assert.equal(preview.readingShouldTrigger(3, 8, false), false, 'never at 3 HP or below');
assert.equal(preview.readingShouldTrigger(5, 10, false), true, 'level 8 triggers at 5 of 10 HP');
assert.equal(preview.readingStartIndex(8), 4, 'level 4 and 7: the group starts after 4 correct answers');
assert.equal(preview.readingStartIndex(10), 5, 'level 8: the group starts after 5 correct answers');

// Deck shapes and totals. The group replaces three normal cards, so the battle keeps its real length.
// Shape string: n = normal card, R = reading card.
const shapeOf = (d) => d.map(c => (c.reading ? 'R' : 'n')).join('');
const normalDeck = (n) => Array.from({ length: n }, (_, i) => ({ id: 'n' + i }));
const groupCards = fakeGroup.questions.map((_, i) => ({ reading: true, id: preview.readingKey('dutch', i) }));
const planFor = (enemyMax, deckLength, extraPool = []) => {
  const start = preview.readingStartIndex(enemyMax);
  const replaced = preview.planReadingDeck(normalDeck(deckLength), start, groupCards, []);
  const extra = preview.readingExtraNeeded(enemyMax, deckLength);
  const extras = extraPool.slice(0, extra).map((c, i) => ({ id: c.id, pos: replaced.length + i }));
  return { start, deck: preview.planReadingDeck(normalDeck(deckLength), start, groupCards, extras.map(e => ({ id: e.id }))), extra };
};
// Level 4 and 7: 8 HP, 8 questions. Level 8: 10 HP, 10 questions.
assert.equal(shapeOf(planFor(8, 8).deck), 'nnnnRRRn', 'level 4 and 7 deck shape');
assert.equal(planFor(8, 8).deck.length, 8, 'level 4 and 7 counter total stays 8');
assert.equal(shapeOf(planFor(10, 10).deck), 'nnnnnRRRnn', 'level 8 deck shape');
assert.equal(planFor(10, 10).deck.length, 10, 'level 8 counter total stays 10');
// Event that raises enemy HP to 10 on an 8-card deck: two extra normal questions are appended, none repeated.
const eventPlan = planFor(10, 8, [{ id: 'x1' }, { id: 'x2' }, { id: 'x3' }]);
assert.equal(eventPlan.extra, 2, 'an enemy HP increase needs two more normal questions');
assert.equal(shapeOf(eventPlan.deck), 'nnnnnRRRnn', 'event deck: group in place, extras appended');
assert.equal(eventPlan.deck.length, 10, 'event deck total equals the real number of questions needed');
// Enemy path for every planned deck: start correct answers, combo of three, then one correct answer per remaining normal card.
for (const [enemyMax, deckLength] of [[8, 8], [10, 10], [10, 8]]) {
  const p = planFor(enemyMax, deckLength, [{ id: 'x1' }, { id: 'x2' }]);
  const after = p.deck.length - (p.start + 3);
  const enemyAtEnd = preview.enemyAfterGroup(enemyMax - p.start, 3);
  assert.ok(enemyAtEnd >= 1, `E${enemyMax}: the combo leaves the boss at 1 HP or more`);
  assert.ok(after >= enemyAtEnd, `E${enemyMax}/${deckLength}: enough normal cards remain to finish the boss`);
}
// Replacement keeps every normal card except the three replaced positions.
assert.deepEqual(planFor(8, 8).deck.filter(c => !c.reading).map(c => c.id), ['n0', 'n1', 'n2', 'n3', 'n7'], 'replaced positions are exactly 4, 5 and 6');
// Fit and eligibility: too few cards or a trigger that cannot fit means no group.
assert.equal(preview.readingFits(8, 7), true, 'level 4 fits in 7 cards');
assert.equal(preview.readingFits(8, 6), false, 'a 6-card deck cannot hold the group at 4');
assert.equal(preview.readingExtraNeeded(8, 8), 0, 'level 4 needs no extra cards');
assert.equal(preview.readingExtraNeeded(10, 10), 0, 'level 8 needs no extra cards');
assert.equal(preview.readingExtraNeeded(10, 8), 2, 'a 10-HP boss on an 8-card deck needs two extra cards');

// Hearts: at most one heart lost per group, and never below 1.
let hs = preview.createGroupState(3);
let hearts = 5;
let lost = 0;
for (let i = 0; i < 3; i++) {
  const wrong = (fakeGroup.questions[i].answer + 1) % 4;
  const r1 = preview.chooseOption(hs, wrong, fakeGroup.questions[i].answer);
  if (r1.heartLost) { hearts = preview.readingHeartAfterLoss(hearts); lost++; }
  hs = r1.state;
  hs = preview.chooseOption(hs, fakeGroup.questions[i].answer, fakeGroup.questions[i].answer).state;
  hs = preview.nextQuestion(hs);
}
assert.equal(lost, 1, 'a group costs at most one heart');
assert.equal(hearts, 4, 'five hearts become four');
assert.equal(preview.readingHeartAfterLoss(1), 1, 'the last heart is never taken by reading');
assert.equal(preview.readingHeartAfterLoss(0), 1, 'hearts never drop below 1 from reading');

// Battle stats: first-try correct counts as first correct; wrong picks count as wrong.
let stats = { correct: 0, firstCorrect: 0, wrong: 0, firstMs: [], supports: 0 };
stats = preview.readingStatsAfterAnswer(stats, 'wrong', false);
stats = preview.readingStatsAfterAnswer(stats, 'correct', false);
stats = preview.readingStatsAfterAnswer(stats, 'correct', true);
assert.deepEqual({ correct: stats.correct, firstCorrect: stats.firstCorrect, wrong: stats.wrong }, { correct: 2, firstCorrect: 1, wrong: 1 }, 'score totals stay correct');

// Alternating groups by battle entry.
assert.equal(preview.pickReadingGroup([fakeGroup, fakeGroupB], 0), fakeGroup, 'entry 0 uses the first group');
assert.equal(preview.pickReadingGroup([fakeGroup, fakeGroupB], 1), fakeGroupB, 'entry 1 uses the second group');
assert.equal(preview.pickReadingGroup([fakeGroup, fakeGroupB], 2), fakeGroup, 'entry 2 alternates back');
assert.equal(preview.readingKey('dutch', 2), 'reading-dutch-2', 'question ids follow reading-<group>-<index>');

// First-answer diagnosis: recorded once per question id, at difficulty 2, through the adaptive profile.
const profileStore = {};
global.localStorage = {
  getItem: (key) => (key in profileStore ? profileStore[key] : null),
  setItem: (key, value) => { profileStore[key] = String(value); },
  removeItem: (key) => { delete profileStore[key]; },
};
const adaptive = require(path.join(root, 'story-adaptive.js'));
const first = adaptive.recordReading('reading-dutch-0', '5A-U4-C1', true);
assert.ok(first, 'first answer is recorded');
assert.equal(adaptive.recordReading('reading-dutch-0', '5A-U4-C1', false), null, 'a repeat answer is not recorded again');
assert.equal(adaptive.recordReading('reading-dutch-1', 'no-such-concept', true), null, 'unknown concepts are not recorded');
delete global.localStorage;

// Story hooks in the main page. These pass only once the main page calls the hooks (pending approval of the main HTML patch).
const storyHtml = read('歷史文物守護行動完整版.html');
assert.equal(storyHtml.split('window.GuardianReading.planBattle()').length - 1, 1, 'startBattle plans the reading group once');
assert.equal(storyHtml.split('window.GuardianReading.beforeNextTurn()').length - 1, 1, 'nextTurn asks the reading group first');
assert.equal(storyHtml.split('window.GuardianReading.abort()').length - 1, 1, 'render() stops a group when the battle is left');
assert.ok(storyHtml.includes('scroll-battle.css?v='), 'scroll stylesheet is linked in the main page');
assert.ok(storyHtml.includes('reading-groups.js?v='), 'reading groups data is loaded in the main page');

console.log('Scroll battle preview and story integration rules passed');
