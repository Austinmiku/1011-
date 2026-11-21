'use strict';

// Free voyage: an open practice run that mixes questions from one learning direction.
// The pure rules at the top work in node (check-expedition.cjs). The screens and the voyage
// lifecycle use the game's globals (state, render, startBattle, ...) and only run in the browser.
(function () {
  const STORAGE_KEY = 'relicGuardian-expedition-v1';
  const RECOMMEND = 'recommend';
  const BASE_COUNT = 9;
  const MAX_BONUS = 3;
  const HEARTS = 5;

  const DIRECTIONS = Object.freeze([
    Object.freeze({ id: 'geo', name: '地理與資源永續' }),
    Object.freeze({ id: 'history', name: '歷史變遷' }),
    Object.freeze({ id: 'society', name: '社會與經濟生活' }),
  ]);

  // levels: story level numbers whose artwork a voyage in this range may use.
  const RANGES = Object.freeze({
    upper: Object.freeze({ id: 'upper', label: '五上', prefixes: Object.freeze(['5A']), levels: Object.freeze([1, 2, 3, 4]) }),
    lower: Object.freeze({ id: 'lower', label: '五下', prefixes: Object.freeze(['5B']), levels: Object.freeze([5, 6, 7, 8]) }),
    all: Object.freeze({ id: 'all', label: '全部', prefixes: Object.freeze(['5A', '5B']), levels: Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]) }),
  });

  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const directionById = (id) => DIRECTIONS.find((direction) => direction.id === id) || null;
  const rangeById = (id) => (hasOwn(RANGES, id) ? RANGES[id] : null);

  // Length rule: 9 questions, plus 1 per win in a row, capped at 12.
  function questionCount(streak) {
    const wins = Number.isInteger(streak) && streak > 0 ? streak : 0;
    return BASE_COUNT + Math.min(MAX_BONUS, wins);
  }

  function inRange(unitKey, range) {
    return range.prefixes.some((prefix) => String(unitKey).startsWith(prefix));
  }

  // Concepts of one direction inside one range, in concept-map order.
  function conceptsFor(direction, range, map) {
    return (map.concepts || []).filter((concept) => concept.direction === direction && inRange(concept.unitKey, range));
  }

  function conceptIdsFor(direction, range, map) {
    return conceptsFor(direction, range, map).map((concept) => concept.id);
  }

  // Questions of a direction and range, taken from the question bank in unit order.
  function poolFor(direction, range, map, bank) {
    const scope = new Set(conceptIdsFor(direction, range, map));
    const pool = [];
    for (const unitKey of Object.keys(bank || {})) {
      if (!inRange(unitKey, range)) continue;
      for (const question of bank[unitKey]) {
        const info = hasOwn(map.questions || {}, question.id) ? map.questions[question.id] : null;
        if (info && scope.has(info.concept)) pool.push(question);
      }
    }
    return pool;
  }

  // stats: { [directionId]: { total, practiced, mastery } }, where mastery is the average over practiced concepts or null.
  // With practice in range, the lowest average wins. With none, the direction with the most unpracticed concepts wins.
  function recommend(stats) {
    const practiced = DIRECTIONS.filter((direction) => stats[direction.id] && stats[direction.id].practiced > 0);
    if (practiced.length > 0) {
      return practiced.reduce((best, direction) => (stats[direction.id].mastery < stats[best.id].mastery ? direction : best)).id;
    }
    return DIRECTIONS.reduce((best, direction) => ((stats[direction.id]?.total || 0) > (stats[best.id]?.total || 0) ? direction : best)).id;
  }

  function resolveDirection(choice, stats) {
    return choice === RECOMMEND ? recommend(stats) : choice;
  }

  function defaultRange(unlocked) {
    return Number(unlocked) <= 4 ? 'upper' : 'all';
  }

  // Art level for the voyage. It rotates through the range by win streak.
  function artLevel(range, streak) {
    const levels = range.levels;
    const wins = Number.isInteger(streak) && streak > 0 ? streak : 0;
    return levels[wins % levels.length];
  }

  const emptyState = () => ({ streak: 0, best: 0, direction: RECOMMEND, range: null });

  // Corrupt or unreadable storage falls back to a fresh state.
  function readState(store) {
    try {
      const raw = store ? store.getItem(STORAGE_KEY) : null;
      if (!raw) return emptyState();
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return emptyState();
      const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);
      const direction = data.direction === RECOMMEND || directionById(data.direction) ? data.direction : RECOMMEND;
      const range = rangeById(data.range) ? data.range : null;
      return { streak: count(data.streak), best: count(data.best), direction, range };
    } catch (error) {
      return emptyState();
    }
  }

  function writeState(store, value) {
    try {
      if (store) store.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      // Storage blocked or full: the voyage still works without saving.
    }
    return value;
  }

  function afterVoyage(previous, won) {
    if (!won) return { ...previous, streak: 0 };
    const streak = previous.streak + 1;
    return { ...previous, streak, best: Math.max(previous.best, streak) };
  }

  const pure = {
    STORAGE_KEY, RECOMMEND, DIRECTIONS, RANGES,
    questionCount, conceptsFor, conceptIdsFor, poolFor, recommend, resolveDirection,
    defaultRange, artLevel, readState, writeState, afterVoyage,
  };

  // ---- Browser-only: voyage lifecycle and screens ----

  const hasBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  function storeOf() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (error) {
      return null;
    }
  }

  function mapOf() {
    return (typeof window !== 'undefined' && window.GUARDIAN_CONCEPT_MAP) || (typeof require === 'function' ? require('./concept-map.js') : null);
  }

  function bankOf() {
    return (typeof window !== 'undefined' && window.GUARDIAN_QUESTION_BANK) || {};
  }

  function adaptive() {
    return typeof window !== 'undefined' ? window.GuardianStoryAdaptive || null : null;
  }

  // Per-direction stats for the recommendation, read from the shared learner profile.
  function statsFor(range) {
    const map = mapOf();
    const stats = {};
    for (const direction of DIRECTIONS) {
      const ids = conceptIdsFor(direction.id, range, map);
      const report = adaptive()?.groupReport(ids);
      const rows = report ? report.concepts : [];
      const mastery = rows.length ? Math.round(rows.reduce((sum, row) => sum + row.mastery, 0) / rows.length) : null;
      stats[direction.id] = { total: ids.length, practiced: rows.length, mastery };
    }
    return stats;
  }

  function directionReport(directionId, range) {
    const map = mapOf();
    const ids = conceptIdsFor(directionId, range, map);
    const report = adaptive()?.groupReport(ids);
    const practiced = new Map((report ? report.concepts : []).map((row) => [row.id, row.mastery]));
    const rows = conceptsFor(directionId, range, map).map((concept) => ({
      id: concept.id,
      name: concept.name,
      tip: concept.tip,
      mastery: practiced.has(concept.id) ? practiced.get(concept.id) : null,
    }));
    rows.sort((a, b) => (a.mastery === null) - (b.mastery === null) || (a.mastery ?? 0) - (b.mastery ?? 0));
    const weakest = rows.find((row) => row.mastery !== null) || rows[0] || null;
    return { rows, weakest };
  }

  // Voyage state lives on state.expedition only while a battle runs. Story hearts and the
  // story level are stashed and restored by leave(), like the custom level does.
  function enter(voyage) {
    if (state.expedition) leave();
    state.storyHearts = { hp: state.hp, hpMax: state.hpMax };
    state.expedition = {
      ...voyage,
      title: `自由遠航・${directionById(voyage.direction).name}`,
      rule: { name: `自由遠航・${directionById(voyage.direction).name}`, enemy: voyage.count, attack: 1, hearts: HEARTS },
      prevLevel: state.level,
      prevItems: state.selectedItems,
    };
    state.level = voyage.level;
    state.hp = HEARTS;
    state.hpMax = HEARTS;
    state.selectedItems = [];
  }

  function leave() {
    const voyage = state.expedition;
    if (!voyage) return;
    if (state.storyHearts) {
      state.hp = state.storyHearts.hp;
      state.hpMax = state.storyHearts.hpMax;
    }
    state.level = voyage.prevLevel;
    state.selectedItems = voyage.prevItems;
    state.storyHearts = null;
    state.expedition = null;
    state.battleIntro = false;
    save();
  }

  function start() {
    const store = storeOf();
    const saved = readState(store);
    const range = rangeById(saved.range) || RANGES[defaultRange(state.unlocked)];
    const direction = resolveDirection(saved.direction, statsFor(range));
    const map = mapOf();
    const count = questionCount(saved.streak);
    const pool = poolFor(direction, range, map, bankOf());
    if (pool.length < count) {
      toast('這條航線的題目還不夠，請換一條路線。');
      return;
    }
    writeState(store, { ...saved, range: range.id });
    const level = artLevel(range, saved.streak);
    enter({
      direction,
      range: range.id,
      count,
      pool,
      conceptIds: conceptIdsFor(direction, range, map),
      level,
    });
    loadImages([`assets/explore-scene-${artNumber(level)}.webp`, enemyImage(level)], '正在出航', startBattle);
  }

  // Called by nextTurn() while a voyage runs. Mirrors the story flow without cloud or learning records.
  function nextTurn() {
    if (state.enemy <= 0) return finish(true);
    if (state.hp <= 0) return finish(false);
    state.qi++;
    state.attempt = 0;
    if (state.qi >= state.deck.length) return finish(false);
    renderBattle();
  }

  function finish(won) {
    const voyage = state.expedition;
    const correct = won ? state.deck.length : (state.battleStats?.correct || 0);
    const total = state.deck.length;
    const store = storeOf();
    const next = writeState(store, afterVoyage(readState(store), won));
    const report = directionReport(voyage.direction, rangeById(voyage.range));
    leave();
    renderResult({ won, correct, total, voyage, next, report });
  }

  function showSetup() {
    if (hasClassAssignment() || state.teacherMode) return showMap();
    renderSetup();
  }

  function renderSetup() {
    const store = storeOf();
    const saved = readState(store);
    const range = rangeById(saved.range) || RANGES[defaultRange(state.unlocked)];
    const stats = statsFor(range);
    const resolved = resolveDirection(saved.direction, stats);
    const count = questionCount(saved.streak);
    const map = mapOf();
    const cards = DIRECTIONS.map((direction) => {
      const pressed = saved.direction === direction.id;
      const total = conceptIdsFor(direction.id, range, map).length;
      return `<button class="expedition-card" type="button" data-direction="${direction.id}" aria-pressed="${pressed}"><b>${esc(direction.name)}</b><small>${total} 個概念</small></button>`;
    }).join('');
    const recommendPressed = saved.direction === RECOMMEND;
    const ranges = Object.values(RANGES).map((item) => `<button class="expedition-range" type="button" data-range="${item.id}" aria-pressed="${item.id === range.id}">${item.label}</button>`).join('');
    render(`<section class="screen expedition-screen" aria-labelledby="expeditionTitle">
 <div class="eyebrow">自由遠航・不限關卡順序</div>
 <h2 id="expeditionTitle">選一條航線，出發探索</h2>
 <p>選擇學習方向與航行範圍。黑霧會依你的作答表現調整強度，答對得越多，航程越長。</p>
 <h3>學習方向</h3>
 <div class="expedition-directions" role="group" aria-label="學習方向">${cards}<button class="expedition-card expedition-recommend" type="button" data-direction="${RECOMMEND}" aria-pressed="${recommendPressed}"><b>檔檔推薦</b><small>推薦：${esc(directionById(resolved).name)}</small></button></div>
 <h3>航行範圍</h3>
 <div class="expedition-ranges" role="group" aria-label="航行範圍">${ranges}</div>
 <div class="expedition-summary" role="status" aria-live="polite"><span>本次航程 <b>${count} 題</b></span><span>連續完成 <b>${saved.streak} 次</b></span><span>最長紀錄 <b>${saved.best} 次</b></span></div>
 <div class="row expedition-foot"><button class="secondary" id="expeditionBack" type="button">回到地圖</button><button class="primary" id="expeditionStart" type="button">開始出航</button></div>
</section>`);
    document.querySelectorAll('[data-direction]').forEach((button) => {
      button.onclick = () => {
        const current = readState(storeOf());
        writeState(storeOf(), { ...current, direction: button.dataset.direction, range: range.id });
        renderSetup();
      };
    });
    document.querySelectorAll('[data-range]').forEach((button) => {
      button.onclick = () => {
        const current = readState(storeOf());
        writeState(storeOf(), { ...current, range: button.dataset.range });
        renderSetup();
      };
    });
    document.querySelector('#expeditionBack').onclick = () => showMap();
    document.querySelector('#expeditionStart').onclick = () => start();
  }

  function renderResult({ won, correct, total, voyage, next, report }) {
    const direction = directionById(voyage.direction);
    const bars = report.rows.map((row) => {
      const width = row.mastery === null ? 0 : row.mastery / 100;
      const label = row.mastery === null ? '尚未練習' : `${row.mastery}%`;
      return `<li><span class="expedition-bar-name">${esc(row.name)}</span><span class="expedition-bar" aria-hidden="true"><i style="--w:${width}"></i></span><b>${label}</b></li>`;
    }).join('');
    const weak = report.weakest;
    const tip = weak ? `<p class="expedition-tip"><b>最需要加強：</b>${esc(weak.name)}。${esc(weak.tip)}</p>` : '';
    render(`<section class="screen expedition-result" aria-labelledby="expeditionResultTitle">
 <div class="eyebrow">自由遠航・${won ? '航程完成' : '航程中斷'}</div>
 <h2 id="expeditionResultTitle">${won ? '黑霧退散，航線畫好了' : '這次航程先停在這裡'}</h2>
 <div class="expedition-stats">
  <div class="expedition-stat">答對<b>${correct} / ${total}</b></div>
  <div class="expedition-stat">連續完成<b>${next.streak} 次</b></div>
  <div class="expedition-stat">下一次航程<b>${questionCount(next.streak)} 題</b></div>
 </div>
 <h3>${esc(direction.name)}・概念掌握</h3>
 <ul class="expedition-bars">${bars}</ul>
 ${tip}
 <div class="row expedition-foot"><button class="secondary" id="expeditionMap" type="button">回到地圖</button><button class="secondary" id="expeditionChange" type="button">換路線</button><button class="primary" id="expeditionAgain" type="button">再次出航</button></div>
</section>`);
    document.querySelector('#expeditionMap').onclick = () => showMap();
    document.querySelector('#expeditionChange').onclick = () => showSetup();
    document.querySelector('#expeditionAgain').onclick = () => start();
  }

  function reset() {
    try {
      const store = storeOf();
      if (store) store.removeItem(STORAGE_KEY);
    } catch (error) {
      // Nothing to clear when storage is unavailable.
    }
  }

  const api = Object.assign({}, pure, { showSetup, start, nextTurn, leave, reset });
  if (hasBrowser) window.GuardianExpedition = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
