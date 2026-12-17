const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '歷史文物守護行動完整版.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1].split('document.querySelector("#largeBtn").onclick=')[0];
const status = { hidden: true, textContent: '' };
const buttons = Array.from({ length: 4 }, (_, index) => ({
  dataset: { a: String(index) }, disabled: false, style: { setProperty() {} },
  classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  querySelector() { return { textContent: '' }; },
}));
const app = { focus() {} }, progress = { setAttribute() {} };
const document = {
  querySelector(selector) { return { '#app': app, '#progress': progress, '#status': status }[selector] || null; },
  querySelectorAll(selector) { return selector === '.answer' ? buttons : []; },
};
const context = vm.createContext({
  document, window: {}, location: { search: '?seed=115' },
  localStorage: { getItem() { return '{}'; }, setItem() {} },
  URLSearchParams, console, Math, Date, JSON, Promise, Set, Map, setTimeout,
});
vm.runInContext(fs.readFileSync(path.join(__dirname, 'question-bank.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'curriculum-data.js'), 'utf8'), context);
vm.runInContext(script, context);

assert.equal(vm.runInContext('state.cloudClass=null;questionsForLevel()', context), 6);
assert.deepEqual(JSON.parse(vm.runInContext('state.cloudClass={code:"K7QX2M",seat:3,openLevels:[1]};JSON.stringify(battleRulesForLevel(1))', context)), {
  name: '15 題評量', enemy: 15, attack: 1, hearts: 6,
});
assert.equal(vm.runInContext('questionsForLevel()', context), 15, 'old saved classes default to 15 questions');

assert.deepEqual(JSON.parse(vm.runInContext('state.cloudClass.questionCount=7;JSON.stringify(battleRulesForLevel(1))', context)), {
  name: '7 題評量', enemy: 7, attack: 1, hearts: 6,
});
assert.equal(vm.runInContext('questionsForLevel()', context), 7);
assert.equal(vm.runInContext('state.level=1;state.entry=1;makeDeck().length', context), 7);
assert.equal(vm.runInContext('new Set(makeDeck().map(q=>q.id)).size', context), 7);
assert.equal(vm.runInContext('kitHeal()', context), 2);
assert.equal(vm.runInContext('itemUseLimit("compass")', context), 2);
assert.equal(vm.runInContext('itemUseLimit("kit")', context), 1);
assert.match(vm.runInContext('itemEffect("sand")', context), /抵擋 2 次/);
assert.match(vm.runInContext('itemEffect("stamp")', context), /2 次答對/);
assert.equal(vm.runInContext('state.cloudClass.questionCount=3;classroomScale()', context), 1);
assert.equal(vm.runInContext('state.cloudClass.questionCount=15;classroomScale()', context), 3);
vm.runInContext('state.cloudClass.questionCount=7', context);

vm.runInContext('renderBattle=()=>{};state.pendingEvent=null;state.selectedItems=[];startBattle()', context);
assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify([state.deck.length,state.enemy,state.enemyMax,state.hp,state.hpMax])', context)), [7, 7, 7, 6, 6]);

// 每題只計一次，道具不刪除選項或消耗守護心，也不把答題結果當成未受協助。
for (const [count, uses] of [[1,1], [5,1], [6,2], [10,2], [11,3], [15,3]]) {
  assert.equal(vm.runInContext('state.cloudClass.questionCount=' + count + ';itemUseLimit("scroll")', context), uses);
}
vm.runInContext('state.cloudClass.questionCount=7;state.selectedItems=["scroll"];startBattle();useItem("scroll");useItem("scroll")', context);
assert.equal(status.textContent, '智慧捲軸・' + vm.runInContext('state.deck[0].hint', context));
assert.equal(vm.runInContext('itemUses("scroll")', context), 1);
assert.equal(vm.runInContext('state.deck[0].assisted && state.deck[0].choices.length===4 && state.hp===6', context), true);
assert.ok(buttons.every(b => !b.disabled));
vm.runInContext('state.qi=1;useItem("scroll");state.qi=2;useItem("scroll")', context);
assert.equal(vm.runInContext('itemUses("scroll")', context), 2);
assert.equal(vm.runInContext('state.usedItems.has("scroll") && !state.deck[2].assisted', context), true);
vm.runInContext('state.cloudClass=null;state.level=1;state.selectedItems=["sand"];startBattle()', context);
const shieldBefore = vm.runInContext('state.shield', context);
assert.equal(vm.runInContext('useItem("sand");state.shield', context), shieldBefore + 1);
assert.equal(vm.runInContext('itemUseLimit("scroll")', context), 1);
vm.runInContext('state.cloudClass={code:"K7QX2M",seat:3,openLevels:[1],questionCount:7};state.selectedItems=[];startBattle()', context);

const perfect = vm.runInContext('state.deck=Array(15).fill({});state.hp=6;state.hpMax=6;state.battleStats={correct:15,firstCorrect:15,wrong:0,firstMs:Array(15).fill(9000),supports:0};learningScore().score', context);
const supported = vm.runInContext('state.battleStats.supports=3;learningScore().score', context);
const developing = vm.runInContext('state.hp=3;state.battleStats={correct:15,firstCorrect:9,wrong:8,firstMs:Array(15).fill(22000),supports:2};learningScore().score', context);
assert.equal(perfect, 100);
assert.equal(supported, perfect, 'learning support is reported but never subtracts earned points');
assert.ok(developing > 0 && developing < perfect);
assert.doesNotMatch(html,/學習支援已啟動/);
for(let n=1;n<=15;n++){
  const rules=vm.runInContext(`state.cloudClass.questionCount=${n};battleRulesForLevel(1)`,context);
  assert.equal(rules.enemy,n);
  assert.equal(rules.hearts,Math.max(3,Math.min(n,6)));
}
assert.doesNotMatch(html, /<span>\$\{esc\(q\.type\)\}・第/, 'battle questions do not display their source');

vm.runInContext(`
  lockBattleItems=()=>{};makeAnswerShards=()=>{};let defeated=false,continueDefeat,returned=false;
  animFoeAttack=async(_,down)=>{defeated=down};showContinue=(label,fn)=>{continueDefeat=fn};
  showMap=()=>{returned=true};renderBattle=()=>{};
  state.deck=[{id:"Q1",hint:"比較題幹的時間線索。",choices:[{text:"錯",feedback:"正確答案是對",misconception:"迷思",correct:false},{text:"對",feedback:"答對",misconception:"",correct:true}],correct:1}];
  state.qi=0;state.qTrack={qi:0,start:Date.now(),firstMs:null,wrong:[]};state.busy=false;state.hp=1;state.hpMax=6;state.enemyAttack=1;state.shield=0;state.revive=0;state.damageReduction=0;state.battleStats={correct:0,firstCorrect:0,wrong:0,firstMs:[],supports:0};
  answer(0);
`, context);
setImmediate(() => {
  assert.equal(vm.runInContext('state.hp', context), 0);
  assert.equal(vm.runInContext('state.battleStats.wrong', context), 1);
  assert.equal(vm.runInContext('state.battleStats.supports', context), 0);
  assert.equal(vm.runInContext('defeated&&!returned', context), true);
  assert.equal(vm.runInContext('continueDefeat();returned', context), true);
  assert.match(status.textContent, /比較題幹的時間線索/);
  assert.doesNotMatch(status.textContent, /正確答案|應選|答案是對/);
  console.log('Configurable classroom assessment, 3-6 hearts, defeat, scaled items and additive score passed');
});
