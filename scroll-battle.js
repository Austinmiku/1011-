/* Reading scroll inside the battle stage.
 * Loaded by the main page as a normal script. The pure helpers below have no DOM access so node checks can load them.
 * One group runner drives the scroll for both the ?scrollPreview= demo and the story boss battles (levels 4, 7, 8).
 * The runner reuses the game's own renderBattle / startBattle / answer flow and never changes the battle layout. */
(function () {
  "use strict";

  var PREVIEW_LEVELS = { canal: 5, port: 6, power: 7 };
  var DEFAULT_GROUP = "port";
  var PREVIEW_ENEMY_HP = 6;
  var PREVIEW_ATTACK = 1;
  var PREVIEW_HEARTS = 5;
  var GROUP_HIT_DAMAGE = 1;
  /* Visible question total for the whole preview: 1 normal + 3 group questions + 2 normal. */
  var PREVIEW_QUESTION_TOTAL = 6;
  /* Story boss battles that show a reading scroll: the 8+ HP levels (4, 7, 8). */
  var READING_LEVELS = [4, 7, 8];
  /* The scroll appears only while enemy HP is above this value and at or below half of its maximum. */
  var READING_MIN_ENEMY = 3;
  var READING_QUESTIONS = 3;
  var ROLLER_SRC = "assets/scroll-roller.webp";
  var EASE = "cubic-bezier(0.22, 0.8, 0.2, 1)";
  /* Opening and closing timings in milliseconds. */
  var TIMING = { trigger: 500, open: 1500, close: 900, hitGap: 300, wrong: 420 };
  var LETTERS = ["A", "B", "C", "D"];
  var KEYS = ["A", "W", "S", "D"];
  /* Open-scroll placement: gap to the badge and plate, and the edge distance to the stage. */
  var CLEAR = 12;
  var MIN_GAP = 520;
  var EDGE = 8;

  function assign(base, patch) {
    var out = {};
    var key;
    for (key in base) {
      if (Object.prototype.hasOwnProperty.call(base, key)) out[key] = base[key];
    }
    for (key in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) out[key] = patch[key];
    }
    return out;
  }

  /* Maps the scrollPreview query value to a reading group. Missing or unknown values fall back to port. */
  function resolveGroup(value) {
    return Object.prototype.hasOwnProperty.call(PREVIEW_LEVELS, value) ? value : DEFAULT_GROUP;
  }

  /* Returns null when the URL is a normal game URL. */
  function parsePreview(search) {
    var params = new URLSearchParams(search || "");
    if (!params.has("scrollPreview")) return null;
    var group = resolveGroup(params.get("scrollPreview"));
    return { group: group, level: PREVIEW_LEVELS[group] };
  }

  function createGroupState(count) {
    var solved = [];
    for (var i = 0; i < count; i++) solved.push(false);
    return { count: count, question: 0, solved: solved, tried: [], heartLost: false, wrongPick: -1 };
  }

  /* Returns { state, outcome, heartLost }. outcome is "correct", "wrong" or "ignored".
   * A wrong option stays locked for this question. Only the first wrong pick in the group costs a heart. */
  function chooseOption(s, option, answerIndex) {
    if (option < 0 || option > 3) return { state: s, outcome: "ignored", heartLost: false };
    if (s.solved[s.question] || s.tried.indexOf(option) !== -1) {
      return { state: s, outcome: "ignored", heartLost: false };
    }
    if (option === answerIndex) {
      var solved = s.solved.slice();
      solved[s.question] = true;
      return {
        state: assign(s, { solved: solved, tried: [], wrongPick: -1 }),
        outcome: "correct",
        heartLost: false
      };
    }
    var firstLoss = !s.heartLost;
    return {
      state: assign(s, { tried: s.tried.concat([option]), heartLost: true, wrongPick: option }),
      outcome: "wrong",
      heartLost: firstLoss
    };
  }

  function nextQuestion(s) {
    if (s.question >= s.count - 1) return s;
    return assign(s, { question: s.question + 1, tried: [], wrongPick: -1 });
  }

  /* Global question number shown to the player.
   * kind "normal": index is the deck index (qi). Deck 0 is the first question; deck 1 and 2 come after the group.
   * kind "group": index is the question inside the reading group (0..2). */
  function questionNumber(kind, index) {
    if (kind === "group") return index + 2;
    return index === 0 ? 1 : index + 4;
  }

  function questionLabel(n) {
    return "第 " + n + " / " + PREVIEW_QUESTION_TOTAL + " 題";
  }

  function enemyAfterHit(enemy) {
    return Math.max(0, enemy - GROUP_HIT_DAMAGE);
  }

  function enemyAfterGroup(enemy, hits) {
    var out = enemy;
    for (var i = 0; i < hits; i++) out = enemyAfterHit(out);
    return out;
  }

  /* Hides the preview from storage and learning logs. hooks.setGlobal(name, fn) replaces a
   * game function; hooks.cloud is the cloud object; hooks.storageProto is Storage.prototype. */
  function isolate(hooks) {
    var quiet = function () {};
    ["save", "addLearningRecord", "storyAdaptiveAnswer"].forEach(function (name) {
      hooks.setGlobal(name, quiet);
    });
    if (hooks.cloud) {
      ["log", "startSession", "endSession", "flush"].forEach(function (name) {
        hooks.cloud[name] = quiet;
      });
    }
    if (hooks.storageProto) {
      ["setItem", "removeItem", "clear"].forEach(function (name) {
        hooks.storageProto[name] = quiet;
      });
    }
  }

  /* ---------- Story boss rules (pure) ---------- */

  /* The value enemy HP must reach (at or below) for the scroll: half of the maximum, rounded down. Null when not above the minimum. */
  function readingTriggerValue(enemyMax) {
    var half = Math.floor(enemyMax / 2);
    return half > READING_MIN_ENEMY ? half : null;
  }

  /* Number of normal questions answered correctly before the group starts (each one removes 1 enemy HP). */
  function readingStartIndex(enemyMax) {
    return enemyMax - Math.floor(enemyMax / 2);
  }

  /* True only in real story mode, on a scroll level, with reading data for the unit. */
  function readingEligible(opts) {
    if (!opts || opts.storyMode !== true) return false;
    if (READING_LEVELS.indexOf(opts.level) === -1) return false;
    if (!Array.isArray(opts.groups) || opts.groups.length === 0) return false;
    return readingTriggerValue(opts.enemyMax) !== null;
  }

  /* Trigger check made after a normal attack: once per battle, enemy HP at or below half and above the minimum. */
  function readingShouldTrigger(enemy, enemyMax, alreadyUsed) {
    if (alreadyUsed) return false;
    if (enemy <= 0 || enemy <= READING_MIN_ENEMY) return false;
    return enemy * 2 <= enemyMax;
  }

  /* Alternates the two groups of a unit by battle entry count. */
  function pickReadingGroup(groups, entry) {
    var n = groups.length;
    return groups[(((entry || 0) % n) + n) % n];
  }

  function readingKey(groupId, index) {
    return "reading-" + groupId + "-" + index;
  }

  /* The group needs three positions from the start index on. The deck length is never changed by the group itself. */
  function readingFits(enemyMax, deckLength) {
    return deckLength >= readingStartIndex(enemyMax) + READING_QUESTIONS;
  }

  /* Normal questions the deck still needs after the group so the enemy can reach 0.
   * The group replaces three cards, so only the cards after it count. Zero when the deck is already long enough. */
  function readingExtraNeeded(enemyMax, deckLength) {
    var need = Math.floor(enemyMax / 2) - GROUP_HIT_DAMAGE * READING_QUESTIONS;
    var remaining = deckLength - readingStartIndex(enemyMax) - READING_QUESTIONS;
    return Math.max(0, need - remaining);
  }

  /* Replaces the normal cards at the start index with the group's cards, so the battle keeps its real length.
   * Extra normal cards (only when an enemy HP increase needs them) are appended at the end. */
  function planReadingDeck(deck, start, cards, extraCards) {
    return deck.slice(0, start).concat(cards, deck.slice(start + cards.length), extraCards || []);
  }

  /* At most one heart lost per group, and the group never takes the last heart. */
  function readingHeartAfterLoss(hp) {
    return Math.max(1, hp - 1);
  }

  /* battleStats: a first-try correct also counts as a first correct; a wrong pick counts as wrong. */
  function readingStatsAfterAnswer(stats, outcome, firstTry) {
    var s = stats || { correct: 0, firstCorrect: 0, wrong: 0 };
    if (outcome === "wrong") return assign(s, { wrong: (s.wrong || 0) + 1 });
    if (outcome === "correct") {
      return assign(s, {
        correct: (s.correct || 0) + 1,
        firstCorrect: (s.firstCorrect || 0) + (firstTry ? 1 : 0)
      });
    }
    return s;
  }

  var api = {
    PREVIEW_LEVELS: PREVIEW_LEVELS,
    PREVIEW_ENEMY_HP: PREVIEW_ENEMY_HP,
    PREVIEW_ATTACK: PREVIEW_ATTACK,
    PREVIEW_HEARTS: PREVIEW_HEARTS,
    GROUP_HIT_DAMAGE: GROUP_HIT_DAMAGE,
    PREVIEW_QUESTION_TOTAL: PREVIEW_QUESTION_TOTAL,
    READING_LEVELS: READING_LEVELS,
    READING_MIN_ENEMY: READING_MIN_ENEMY,
    TIMING: TIMING,
    questionNumber: questionNumber,
    questionLabel: questionLabel,
    resolveGroup: resolveGroup,
    parsePreview: parsePreview,
    createGroupState: createGroupState,
    chooseOption: chooseOption,
    nextQuestion: nextQuestion,
    enemyAfterHit: enemyAfterHit,
    enemyAfterGroup: enemyAfterGroup,
    isolate: isolate,
    readingTriggerValue: readingTriggerValue,
    readingStartIndex: readingStartIndex,
    readingEligible: readingEligible,
    readingShouldTrigger: readingShouldTrigger,
    pickReadingGroup: pickReadingGroup,
    readingKey: readingKey,
    readingFits: readingFits,
    readingExtraNeeded: readingExtraNeeded,
    planReadingDeck: planReadingDeck,
    readingHeartAfterLoss: readingHeartAfterLoss,
    readingStatsAfterAnswer: readingStatsAfterAnswer
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }

  if (typeof window === "undefined" || typeof document === "undefined") return;

  /* ---------- Browser controller ---------- */

  var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var WRONG_MS = reduced ? 300 : TIMING.wrong;
  /* Bumped when a battle is left, so pending timers of an old run stop. */
  var sceneToken = 0;
  /* The reading group on screen (story or preview), or null. */
  var run = null;
  /* Preview-only state for the ?scrollPreview= demo, or null. */
  var preview = null;
  var previewActive = false;

  function q(selector) {
    return document.querySelector(selector);
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function live(r) {
    return !!r && r.alive && r.token === sceneToken;
  }

  /* Resolves after ms, or never if the run was left meanwhile. */
  function pause(r, ms) {
    return new Promise(function (done) {
      setTimeout(function () {
        if (live(r)) done(true);
      }, ms);
    });
  }

  function groupData() {
    var list = Array.isArray(window.SCROLL_DEMO) ? window.SCROLL_DEMO : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === preview.group) return list[i];
    }
    return list[0];
  }

  /* Reading groups for the current story unit, or null when the unit has no data. */
  function storyGroups() {
    var all = window.GUARDIAN_READING_GROUPS;
    var key = activeQuestionKey();
    return all && Array.isArray(all[key]) && all[key].length ? all[key] : null;
  }

  function enhanceButtons() {
    if (typeof enhanceActionButtons === "function") enhanceActionButtons();
  }

  /* Writes the counter into the battle badge and the question header. */
  function setCounter(n, total) {
    var round = q(".battle-screen .bt-round b");
    if (round) round.textContent = "第 " + n + " / " + total + " 題";
    var head = q(".battle-screen .bt-qhead > span:first-child");
    if (head) head.textContent = "第 " + n + " 題";
  }

  /* Puts the preview's question numbers into the battle badge and question header after a normal render. */
  function syncPreviewCounter() {
    if (!preview) return;
    setCounter(state.qi === 0 ? 1 : state.qi + 4, PREVIEW_QUESTION_TOTAL);
  }

  /* Re-renders only the bottom question panel, with the game's own markup. The stage is not touched. */
  function refreshPanel(r) {
    if (!live(r)) return;
    var panel = q(".battle-screen .bt-question");
    if (!panel) return;
    var item = r.group.questions[r.g.question];
    var solved = !!r.g.solved[r.g.question];
    var n = r.firstNumber + r.g.question;
    setCounter(n, r.total());
    r.group.questions.forEach(function (_, i) {
      var seal = q("#gbSeal" + i);
      if (seal) seal.classList.toggle("lit", !!r.g.solved[i]);
    });
    var locked = !r.opened || r.busy || r.expanded;
    var answers = item.options.map(function (text, i) {
      var cls = "answer";
      var note = "";
      if (solved && i === item.answer) {
        cls += " correct";
        note = "答對";
      } else if (r.g.tried.indexOf(i) !== -1) {
        cls += " wrong";
        note = "再想想";
      }
      var disabled = locked || solved || r.g.tried.indexOf(i) !== -1;
      return '<button class="' + cls + '" type="button" data-a="' + i + '" aria-keyshortcuts="' + KEYS[i] + '"' +
        (disabled ? " disabled" : "") + ">" +
        '<span class="answer-letter">' + LETTERS[i] + "</span>" +
        "<span>" + esc(text) + "</span>" +
        '<span class="answer-state">' + note + "</span>" +
        '<kbd class="answer-key" aria-hidden="true">' + KEYS[i] + "</kbd>" +
        "</button>";
    }).join("");
    var nextLabel = r.g.question === r.group.questions.length - 1 ? "發動連擊" : "下一題";
    var status = r.status || "";
    panel.innerHTML =
      '<div class="bt-qhead"><span>第 ' + n + ' 題</span><span class="bt-qintent">答對會顯示解析｜答錯：守護心 -1</span></div>' +
      '<span class="story-difficulty" aria-hidden="true" style="visibility:hidden">黑霧強度 ★☆☆</span>' +
      '<h3 class="question">' + esc(item.prompt) + "</h3>" +
      '<div class="answers">' + answers + "</div>" +
      '<div class="bt-msgrow"><div class="status" id="status" role="status" aria-live="polite"' +
      (status ? "" : " hidden") + ">" + esc(status) + "</div>" +
      '<div id="btNextWrap">' + (solved ? '<button class="primary bt-next" id="btNext" type="button">' + nextLabel + "</button>" : "") +
      "</div></div>";
    panel.querySelector(".answers").addEventListener("click", function (event) {
      var button = event.target.closest(".answer");
      if (button && !button.disabled) chooseAnswer(r, Number(button.getAttribute("data-a")));
    });
    var next = q("#btNext");
    if (next) next.addEventListener("click", function () { onNext(r); });
    enhanceButtons();
  }

  /* Heart loss inside a group: one heart at most, never the last heart. */
  function loseGroupHeart() {
    var before = state.hp;
    state.hp = readingHeartAfterLoss(state.hp);
    if (state.hp !== before) {
      updateParty(before);
      save();
    }
  }

  /* Story only: the first answer of each group question goes to the adaptive profile. */
  function recordFirstAnswer(r, index, correct) {
    if (!r.story) return;
    var info = r.group.questions[index];
    try {
      if (window.GuardianStoryAdaptive && window.GuardianStoryAdaptive.recordReading) {
        window.GuardianStoryAdaptive.recordReading(readingKey(r.group.id, index), info.concept, correct);
      }
    } catch (error) {
      // Diagnosis is optional: the battle keeps going if the profile cannot be written.
    }
  }

  function chooseAnswer(r, option) {
    if (!live(r) || !r.opened || r.busy || r.expanded) return;
    var qi = r.g.question;
    var item = r.group.questions[qi];
    var firstTry = r.g.tried.length === 0;
    var result = chooseOption(r.g, option, item.answer);
    if (result.outcome === "ignored") return;
    r.g = result.state;
    if (!r.recorded[qi]) {
      r.recorded[qi] = true;
      recordFirstAnswer(r, qi, result.outcome === "correct");
    }
    if (r.story) {
      state.battleStats = readingStatsAfterAnswer(state.battleStats, result.outcome, firstTry);
      var card = state.deck[r.firstNumber - 1 + qi];
      if (result.outcome === "wrong") {
        if (!card.mistakes) card.mistakes = [];
        card.mistakes.push({ text: item.options[option], reason: item.hint });
      }
    }
    if (result.outcome === "correct") {
      sfxPlay("item");
      r.status = "答對了！" + item.explain;
      refreshPanel(r);
      return;
    }
    sfxPlay("hurt");
    r.status = "還差一點。提示：" + item.hint;
    if (result.heartLost) loseGroupHeart();
    r.busy = true;
    refreshPanel(r);
    setTimeout(function () {
      if (!live(r)) return;
      r.busy = false;
      refreshPanel(r);
    }, WRONG_MS);
  }

  function onNext(r) {
    if (!live(r) || !r.opened || r.busy || r.expanded) return;
    if (r.g.question < r.group.questions.length - 1) {
      r.g = nextQuestion(r.g);
      r.status = "";
      refreshPanel(r);
      return;
    }
    r.busy = true;
    refreshPanel(r);
    closeScroll(r);
  }

  /* Animation helper: every effect is tracked so a skip or a close can finish or cancel it. */
  function play(r, el, frames, options) {
    if (!el || !el.animate) return null;
    var opt = assign({ fill: "both", easing: EASE }, options);
    var effect = el.animate(frames, opt);
    r.anims.push(effect);
    return effect;
  }

  function settle(r) {
    return Promise.all(r.anims.map(function (a) {
      return a.finished.catch(function () {});
    }));
  }

  function stagePoint(stage, kind) {
    var fromGame = kind === "hand"
      ? (typeof staffTip === "function" ? staffTip() : null)
      : (typeof foeCore === "function" ? foeCore() : null);
    if (fromGame) return kind === "hand" ? { x: fromGame.x + 18, y: fromGame.y + 38 } : fromGame;
    var rect = stage.getBoundingClientRect();
    return kind === "hand" ? { x: rect.width * 0.2, y: rect.height * 0.5 } : { x: rect.width * 0.7, y: rect.height * 0.45 };
  }

  /* Open-scroll placement. The scroll sits in the gap between the question badge and the enemy plate,
   * using live rects, with CLEAR px of space on each side and EDGE px above and below the stage.
   * When the gap is narrower than MIN_GAP (phones), inline styles are cleared and the CSS position below the HUD applies.
   * Returns true for that fallback layout, which is the only layout that offers the expand button. */
  function placeScroll(layer) {
    var stage = layer && layer.parentNode;
    if (!stage) return true;
    layer.style.left = "";
    layer.style.right = "";
    layer.style.width = "";
    layer.style.height = "";
    layer.style.top = "";
    layer.style.bottom = "";
    layer.style.margin = "";
    var badge = stage.querySelector(".bt-round");
    var plate = stage.querySelector(".bt-plate");
    var fallback = true;
    if (badge && plate) {
      var sr = stage.getBoundingClientRect();
      var br = badge.getBoundingClientRect();
      var pr = plate.getBoundingClientRect();
      if (pr.left - br.right >= MIN_GAP) {
        /* offsetWidth ignores the open animation's transform, so the natural width is the resting width. */
        var natural = layer.offsetWidth;
        var gapL = br.right - sr.left + CLEAR;
        var gapR = pr.left - sr.left - CLEAR;
        var w = Math.min(natural, gapR - gapL);
        layer.style.margin = "0";
        layer.style.left = (gapL + (gapR - gapL - w) / 2) + "px";
        layer.style.right = "auto";
        layer.style.width = w + "px";
        layer.style.top = EDGE + "px";
        layer.style.bottom = EDGE + "px";
        fallback = false;
      }
    }
    layer.classList.toggle("gb-fallback", fallback);
    return fallback;
  }

  /* Keeps an open scroll in its gap when the window or the 放大文字 size changes. */
  function refitScroll() {
    if (run && run.layer && !run.expanded && !run.collapsing) placeScroll(run.layer);
    const custom=q(".bt-stage > .gb-custom");
    if(custom){placeScroll(custom);updatePassageCue()}
  }

  /* Builds the scroll: rollers, the paper with the fixed header and seals, and the passage. */
  function buildScroll(group) {
    var layer = document.createElement("div");
    layer.className = "gb-scroll";
    layer.id = "gbScroll";
    var paragraphs = group.paragraphs.map(function (text) {
      return "<p>" + esc(text) + "</p>";
    }).join("");
    var seals = group.questions.map(function (_, i) {
      return '<span class="gb-seal" id="gbSeal' + i + '">' + (i + 1) + "</span>";
    }).join("");
    layer.innerHTML =
      '<div class="gb-roller-bar gb-roller-top"><img alt="" src="' + ROLLER_SRC + '"></div>' +
      '<div class="gb-paper" id="gbPaper">' +
        '<header class="gb-head">' +
          '<h2 class="gb-title">' + esc(group.title) + "</h2>" +
          '<div class="gb-seals" aria-hidden="true">' + seals + "</div>" +
        "</header>" +
        '<div class="gb-passage-wrap" id="gbPassageWrap">' +
          '<article class="gb-passage" id="gbPassage" tabindex="0" aria-label="古卷正文">' +
            paragraphs +
          "</article>" +
          '<div class="gb-fade" aria-hidden="true"></div>' +
          '<p class="gb-cue" aria-hidden="true">往下捲</p>' +
        "</div>" +
        '<button class="gb-expand" id="gbExpand" type="button" aria-expanded="false">展開全文</button>' +
      "</div>" +
      '<div class="gb-roller-bar gb-roller-bottom"><img alt="" src="' + ROLLER_SRC + '"></div>';
    layer.querySelectorAll(".gb-roller-bar img").forEach(function (img) {
      img.addEventListener("error", function () { img.remove(); });
    });
    layer.querySelector("#gbPassage").addEventListener("scroll", updatePassageCue, { passive: true });
    return layer;
  }

  // Imported questions use normal classroom scoring and controls. Only the paper is shared.
  function mountPassage(card) {
    const stage=q(".bt-stage"), group=card.group;
    if(!stage||!group)return;
    const part=card.part, total=card.parts;
    const layer=buildScroll({title:group.title,paragraphs:group.passage.split(/\n+/),questions:Array(Math.min(6,total)).fill(0)});
    stage.classList.add("gb-reading-stage");
    layer.classList.add("gb-custom");
    const seals=layer.querySelector(".gb-seals");
    seals.removeAttribute("aria-hidden");
    seals.setAttribute("aria-label",`第 ${part} 題，共 ${total} 題`);
    if(total>6)seals.textContent=part+" / "+total;
    else seals.querySelectorAll(".gb-seal").forEach((seal,i)=>{
      seal.classList.toggle("lit",i+1<part);
      if(i+1===part)seal.setAttribute("aria-current","step");
    });
    const passage=layer.querySelector("#gbPassage"), btn=layer.querySelector("#gbExpand");
    const dialog=document.createElement("dialog");
    dialog.className="gb-reader";
    dialog.setAttribute("aria-label",group.title);
    stage.append(layer,dialog);
    placeScroll(layer);
    passage.scrollTop=group.scrollTop||0;
    passage.addEventListener("scroll",()=>{group.scrollTop=passage.scrollTop},{passive:true});
    updatePassageCue();
    btn.onclick=()=>{
      if(dialog.open){dialog.close();return}
      const saved=passage.scrollTop;
      dialog.append(layer);
      dialog.showModal();
      btn.textContent="收起看題目";
      btn.setAttribute("aria-expanded","true");
      passage.scrollTop=saved;
      passage.focus({preventScroll:true});
      updatePassageCue();
    };
    dialog.onclose=()=>{
      if(!stage.isConnected)return;
      const saved=passage.scrollTop;
      stage.append(layer);
      btn.textContent="展開全文";
      btn.setAttribute("aria-expanded","false");
      placeScroll(layer);
      passage.scrollTop=saved;
      updatePassageCue();
      btn.focus({preventScroll:true});
    };
  }

  function updatePassageCue() {
    var p = q("#gbPassage");
    var wrap = q("#gbPassageWrap");
    if (!p || !wrap) return;
    var remaining = p.scrollHeight - p.clientHeight - p.scrollTop;
    wrap.classList.toggle("has-more", remaining > 8);
  }

  /* Keep the HUD in the stage while the scenery and characters move together. */
  function wrapCamera(r, stage) {
    var cam = document.createElement("div");
    cam.className = "gb-cam";
    var kids = Array.prototype.slice.call(stage.children).filter(function (el) {
      return el.matches(".bt-bg, .bt-foe, .bt-ally, .bt-heroback");
    });
    r.camKids = kids.map(function (el) { return { el: el, next: el.nextSibling }; });
    kids.forEach(function (el) { cam.appendChild(el); });
    stage.appendChild(cam);
    return cam;
  }

  function unwrapCamera(r, stage, cam) {
    var kids = r.camKids || [];
    for (var i = kids.length - 1; i >= 0; i--) stage.insertBefore(kids[i].el, kids[i].next);
    cam.remove();
    r.camKids = null;
  }

  /* Removes every visual of a run and restores the battle stage. Safe to call more than once. */
  function teardownVisuals(r) {
    r.anims.forEach(function (a) { a.cancel(); });
    if (r.openAnims) r.openAnims.forEach(function (a) { a.cancel(); });
    r.anims = [];
    r.openAnims = null;
    if (r.onKey) document.removeEventListener("keydown", r.onKey);
    r.onKey = null;
    var stage = r.stage;
    if (stage && r.stageFF) stage.removeEventListener("click", r.stageFF);
    r.stageFF = null;
    if (r.layer) r.layer.remove();
    if (r.roll) r.roll.remove();
    if (r.vignette) r.vignette.remove();
    if (stage && r.cam) unwrapCamera(r, stage, r.cam);
    if (stage) stage.classList.remove("gb-cam-on");
    r.layer = null;
    r.roll = null;
    r.vignette = null;
    r.cam = null;
    r.stage = null;
    r.expanded = false;
    r.collapsing = false;
  }

  /* One continuous sequence: wind-up, roll flight, camera push, scroll opening. */
  async function openScroll(r) {
    var stage = q(".battle-screen .bt-stage");
    var hand = stagePoint(stage, "hand");
    var foe = stagePoint(stage, "foe");
    r.handPoint = hand;
    r.foePoint = foe;
    r.stage = stage;
    r.anims = [];
    /* Moving sprites restarts their CSS intro, so the intro class is dropped before the wrapper is built. */
    var screen = q(".battle-screen");
    if (screen) screen.classList.remove("is-intro");
    stage.classList.add("gb-cam-on");
    var stageFF = function () {
      if (live(r) && r.opening) r.anims.forEach(function (a) { a.finish(); });
    };
    stage.addEventListener("click", stageFF);
    r.stageFF = stageFF;

    var cam = wrapCamera(r, stage);
    r.cam = cam;
    cam.style.transformOrigin = hand.x + "px " + hand.y + "px";

    /* The vignette stays outside the camera wrapper so it does not move with the scene. */
    var vignette = document.createElement("div");
    vignette.className = "gb-vignette";
    stage.appendChild(vignette);
    r.vignette = vignette;

    var layer = buildScroll(r.group);
    stage.appendChild(layer);
    r.layer = layer;
    /* Placed before the origin and sizes are read, so the animation targets the resting gap. */
    placeScroll(layer);
    layer.querySelector("#gbExpand").addEventListener("click", function () {
      if (r.expanded) collapseScroll(r);
      else expandScroll(r);
    });
    var lr = layer.getBoundingClientRect();
    var sr = stage.getBoundingClientRect();
    layer.style.transformOrigin = (hand.x + sr.left - lr.left) + "px " + (hand.y + sr.top - lr.top) + "px";
    var k0 = Math.max(0.05, 34 / (layer.offsetWidth || 1));
    var paper = layer.querySelector("#gbPaper");
    var passageWrap = layer.querySelector("#gbPassageWrap");
    var rollerTop = layer.querySelector(".gb-roller-top");
    var rollerBottom = layer.querySelector(".gb-roller-bottom");
    /* Rollers start stacked at the middle; the offset depends on the real roller height. */
    var mid = (layer.offsetHeight || 1) / 2 - (rollerTop.offsetHeight || 22) / 2;

    if (reduced) {
      play(r, vignette, [{ opacity: 0 }, { opacity: 0.55 }], { duration: 300 });
      play(r, layer, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      play(r, paper, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      play(r, passageWrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    } else {
      play(r, q("#foe"), [
        { transform: "none" },
        { transform: "translate(-10px, 2px)", offset: 0.45 },
        { transform: "translate(12px, -4px)" }
      ], { duration: 350 });

      var roll = document.createElement("div");
      roll.className = "gb-roll";
      roll.innerHTML = '<div class="gb-roll-art"></div>';
      roll.style.left = foe.x + "px";
      roll.style.top = foe.y + "px";
      stage.appendChild(roll);
      r.roll = roll;
      play(r, roll.firstChild, [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1)" }], { duration: 350 });

      var dx = hand.x - foe.x;
      var dy = hand.y - foe.y;
      play(r, roll, [
        { transform: "translate(0px, 0px)" },
        { transform: "translate(" + dx / 2 + "px, " + (dy / 2 - 80) + "px)", offset: 0.5 },
        { transform: "translate(" + dx + "px, " + dy + "px)", offset: 0.75 },
        { transform: "translate(" + dx + "px, " + dy + "px)" }
      ], { duration: 1000, delay: 200 });
      play(r, roll, [{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 400, delay: 750 });

      play(r, cam, [{ transform: "scale(1)" }, { transform: "scale(1.28)" }], { duration: 600, delay: 550 });
      play(r, vignette, [{ opacity: 0 }, { opacity: 0.55 }], { duration: 600, delay: 550 });

      play(r, layer, [
        { opacity: 0, transform: "scale(" + k0 + ")" },
        { opacity: 1, transform: "scale(1)" }
      ], { duration: 850, delay: 650 });
      play(r, rollerTop, [{ transform: "translateY(" + mid + "px)" }, { transform: "translateY(0px)" }], { duration: 450, delay: 1000 });
      play(r, rollerBottom, [{ transform: "translateY(" + (-mid) + "px)" }, { transform: "translateY(0px)" }], { duration: 450, delay: 1000 });
      play(r, paper, [{ clipPath: "inset(50% 0 50% 0)" }, { clipPath: "inset(0% 0 0% 0)" }], { duration: 450, delay: 1000 });
      play(r, passageWrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 1120 });
    }
    updatePassageCue();

    await settle(r);
    if (!live(r)) return;
    r.openAnims = r.anims.slice();
    r.anims = [];
    if (r.roll) { r.roll.remove(); r.roll = null; }
    stage.removeEventListener("click", stageFF);
    r.stageFF = null;
    r.opening = false;
    r.opened = true;
    /* The trigger line is transient: once open, the status row is empty again, as in a normal question. */
    r.status = "";
    refreshPanel(r);
  }

  /* Phone fallback only: the paper grows into an overlay over the question panel. It is moved to the body so
   * the battle stage and the page layout do not change. The reading position is kept. */
  function expandScroll(r) {
    if (!live(r) || !r.opened || r.opening || r.expanded || r.collapsing || !r.layer) return;
    if (!r.layer.classList.contains("gb-fallback")) return;
    var layer = r.layer;
    var passage = layer.querySelector("#gbPassage");
    var from = layer.getBoundingClientRect();
    var scrollTop = passage.scrollTop;
    r.expanded = true;
    document.body.appendChild(layer);
    passage.scrollTop = scrollTop;
    layer.classList.add("gb-expanded");
    layer.style.margin = "0";
    layer.style.right = "auto";
    layer.style.bottom = "auto";
    layer.style.left = from.left + "px";
    layer.style.top = from.top + "px";
    layer.style.width = from.width + "px";
    layer.style.height = from.height + "px";
    void layer.offsetWidth;
    if (!reduced) layer.classList.add("gb-anim");
    layer.style.left = EDGE + "px";
    layer.style.top = EDGE + "px";
    layer.style.width = (window.innerWidth - EDGE * 2) + "px";
    layer.style.height = (window.innerHeight - EDGE * 2) + "px";
    var button = layer.querySelector("#gbExpand");
    button.textContent = "收起看題目";
    button.setAttribute("aria-expanded", "true");
    r.onKey = function (event) {
      if (event.key === "Escape") collapseScroll(r);
    };
    document.addEventListener("keydown", r.onKey);
    refreshPanel(r);
    if (!reduced) setTimeout(function () { layer.classList.remove("gb-anim"); }, 380);
  }

  /* Returns the paper to its slot in the stage, animating from the overlay rect back to the resting rect. */
  function collapseScroll(r) {
    if (!live(r) || !r.expanded || r.collapsing || !r.layer) return;
    var layer = r.layer;
    var stage = r.stage;
    var passage = layer.querySelector("#gbPassage");
    var scrollTop = passage.scrollTop;
    var from = layer.getBoundingClientRect();
    r.expanded = false;
    r.collapsing = true;
    if (r.onKey) document.removeEventListener("keydown", r.onKey);
    r.onKey = null;
    stage.appendChild(layer);
    passage.scrollTop = scrollTop;
    layer.classList.remove("gb-expanded");
    placeScroll(layer);
    var sr = stage.getBoundingClientRect();
    var to = layer.getBoundingClientRect();
    var toBox = { left: to.left - sr.left, top: to.top - sr.top, width: to.width, height: to.height };
    layer.style.margin = "0";
    layer.style.right = "auto";
    layer.style.bottom = "auto";
    layer.style.left = (from.left - sr.left) + "px";
    layer.style.top = (from.top - sr.top) + "px";
    layer.style.width = from.width + "px";
    layer.style.height = from.height + "px";
    void layer.offsetWidth;
    if (!reduced) layer.classList.add("gb-anim");
    layer.style.left = toBox.left + "px";
    layer.style.top = toBox.top + "px";
    layer.style.width = toBox.width + "px";
    layer.style.height = toBox.height + "px";
    var button = layer.querySelector("#gbExpand");
    button.textContent = "展開全文";
    button.setAttribute("aria-expanded", "false");
    setTimeout(function () {
      if (!live(r) || r.layer !== layer) return;
      layer.classList.remove("gb-anim");
      placeScroll(layer);
      r.collapsing = false;
      refreshPanel(r);
    }, reduced ? 0 : 380);
  }

  /* Closing: exact reverse, then one real hit per group question once the camera has settled. */
  async function closeScroll(r) {
    if (!live(r)) return;
    var stage = r.stage;
    var cam = r.cam;
    var layer = r.layer;
    var vignette = r.vignette;
    if (r.expanded) {
      r.expanded = false;
      if (r.onKey) document.removeEventListener("keydown", r.onKey);
      r.onKey = null;
      stage.appendChild(layer);
      layer.classList.remove("gb-expanded");
      placeScroll(layer);
    }
    r.anims = [];
    var stageFF = function () { r.anims.forEach(function (a) { a.finish(); }); };
    stage.addEventListener("click", stageFF);
    r.stageFF = stageFF;
    var passageWrap = layer.querySelector("#gbPassageWrap");
    var paper = layer.querySelector("#gbPaper");
    var rollerTop = layer.querySelector(".gb-roller-top");
    var rollerBottom = layer.querySelector(".gb-roller-bottom");
    var mid = (layer.offsetHeight || 1) / 2 - (rollerTop.offsetHeight || 22) / 2;
    var k0 = Math.max(0.05, 34 / (layer.offsetWidth || 1));

    if (reduced) {
      play(r, layer, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
      play(r, vignette, [{ opacity: 0.55 }, { opacity: 0 }], { duration: 300 });
    } else {
      var hand = r.handPoint;
      var foe = r.foePoint;
      var roll = document.createElement("div");
      roll.className = "gb-roll";
      roll.innerHTML = '<div class="gb-roll-art"></div>';
      roll.style.left = foe.x + "px";
      roll.style.top = foe.y + "px";
      stage.appendChild(roll);
      r.roll = roll;
      var dx = hand.x - foe.x;
      var dy = hand.y - foe.y;
      play(r, passageWrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      play(r, rollerTop, [{ transform: "translateY(0px)" }, { transform: "translateY(" + mid + "px)" }], { duration: 500 });
      play(r, rollerBottom, [{ transform: "translateY(0px)" }, { transform: "translateY(" + (-mid) + "px)" }], { duration: 500 });
      play(r, paper, [{ clipPath: "inset(0% 0 0% 0)" }, { clipPath: "inset(50% 0 50% 0)" }], { duration: 500 });
      play(r, layer, [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(" + k0 + ")" }
      ], { duration: 700, delay: 200 });
      play(r, roll, [
        { transform: "translate(" + dx + "px, " + dy + "px)", easing: EASE },
        { transform: "translate(" + dx / 2 + "px, " + (dy / 2 - 80) + "px)", offset: 0.5, easing: EASE },
        { transform: "translate(0px, 0px)" }
      ], { duration: 400, delay: 500, easing: "linear" });
      play(r, roll, [{ opacity: 0, easing: EASE }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8, easing: EASE }, { opacity: 0 }], { duration: 500, delay: 400, easing: "linear" });
      play(r, cam, [{ transform: "scale(1.28)" }, { transform: "scale(1)" }], { duration: 600, delay: 300 });
      play(r, vignette, [{ opacity: 0.55 }, { opacity: 0 }], { duration: 600, delay: 300 });
    }
    await settle(r);
    if (!live(r)) return;

    /* The scroll is gone: the banner comes back and the battle stage is restored before the hits. */
    teardownVisuals(r);
    r.alive = false;
    if (run === r) run = null;
    /* Combo: one real hit per group question. Enemy HP never drops below 0 from the combo. */
    for (var i = 0; i < r.group.questions.length; i++) {
      state.enemy = enemyAfterHit(state.enemy);
      await animHeroAttack(GROUP_HIT_DAMAGE, false);
    }
    await new Promise(function (done) { setTimeout(done, TIMING.hitGap); });
    r.finish();
  }

  /* Sequence part 1: trigger line, then the opening. Answers stay locked until it opens. */
  async function startGroupScene(r, line) {
    r.busy = true;
    r.status = line;
    sfxPlay("enemy");
    refreshPanel(r);
    await pause(r, TIMING.trigger);
    if (!live(r)) return;
    r.opening = true;
    r.busy = false;
    await openScroll(r);
  }

  /* ---------- Preview (?scrollPreview=) ---------- */

  function previewNextTurn() {
    if (!preview || preview.ended) return;
    if (state.enemy <= 0) return finishPreview(true);
    if (state.hp <= 0) return finishPreview(false);
    if (!preview.groupStarted) {
      preview.groupStarted = true;
      return startPreviewGroup();
    }
    state.qi += 1;
    state.attempt = 0;
    if (state.qi >= state.deck.length) return finishPreview(false);
    renderBattle();
  }

  function startPreviewGroup() {
    run = createRun({
      group: groupData(),
      story: false,
      firstNumber: questionNumber("group", 0),
      total: function () { return PREVIEW_QUESTION_TOTAL; },
      finish: function () {
        state.qi += 1;
        state.attempt = 0;
        renderBattle("古卷的線索都記下了，黑霧退後一步。");
      }
    });
    startGroupScene(run, "敵人丟出黑霧古卷！");
  }

  function finishPreview(victory) {
    preview.ended = true;
    var screen = q(".battle-screen");
    if (!screen) return;
    var end = document.createElement("div");
    end.className = "gb-end";
    end.setAttribute("role", "status");
    end.innerHTML =
      "<h2>預覽結束</h2>" +
      "<p>" + (victory ? "古卷的三題都答對了，敵人被驅散。" : "守護心用完了，這次預覽到此為止。") +
      "這個預覽不會寫入任何紀錄。</p>" +
      '<div class="gb-end-actions">' +
      '<button class="primary bt-next" id="gbAgain" type="button">再看一次</button>' +
      '<button class="secondary bt-next" id="gbBack" type="button">回到遊戲</button>' +
      "</div>";
    screen.appendChild(end);
    enhanceButtons();
    q("#gbAgain").addEventListener("click", function () { location.reload(); });
    q("#gbBack").addEventListener("click", function () { location.assign(location.pathname); });
  }

  function applyPreviewRules() {
    state.enemyMax = PREVIEW_ENEMY_HP;
    state.enemy = PREVIEW_ENEMY_HP;
    state.enemyAttack = PREVIEW_ATTACK;
    state.hpMax = PREVIEW_HEARTS;
    state.hp = PREVIEW_HEARTS;
    state.shield = 0;
    state.revive = 0;
    state.damageReduction = 0;
    state.armed = 0;
    state.usedItems = new Set();
    state.openingRemoveWrong = 0;
    state.openingHint = false;
    state.selectedItems = [];
    state.battleIntro = true;
    renderBattle();
  }

  function startPreview(value) {
    if (preview) return;
    preview = { group: resolveGroup(value), groupStarted: false, ended: false };
    previewActive = true;

    isolate({
      setGlobal: function (name, fn) { window[name] = fn; },
      cloud: cloud,
      storageProto: window.Storage ? Storage.prototype : null
    });

    var originalRender = window.renderBattle;
    window.renderBattle = function (message) {
      originalRender(message);
      syncPreviewCounter();
    };
    var originalShowContinue = window.showContinue;
    window.showContinue = function (label, fn) {
      var autoGroup = preview && !preview.ended && !preview.groupStarted && state.qi === 0 && state.enemy > 0 && state.hp > 0;
      if (autoGroup) {
        setTimeout(function () {
          if (preview && !preview.ended) fn();
        }, 900);
        return;
      }
      if (preview && preview.ended === false && state.enemy <= 0) label = "完成預覽";
      return originalShowContinue(label, fn);
    };

    /* The preview routes its own turns here, so it works whether or not the main page calls the nextTurn hook. */
    window.nextTurn = function () { previewNextTurn(); };

    state.level = PREVIEW_LEVELS[preview.group];
    state.selectedItems = [];
    state.pendingEvent = null;
    state.hp = PREVIEW_HEARTS;
    state.hpMax = PREVIEW_HEARTS;
    startBattle();
    applyPreviewRules();
    window.GuardianScrollBattle.active = true;
  }

  /* ---------- Story boss battles (hooks called by the main page) ---------- */

  /* Called from startBattle, after the normal deck is built. Plans the group and its deck positions for this battle. */
  function planBattle() {
    state.readingPlan = null;
    if (previewActive) return;
    var groups = storyGroups();
    var eligible = readingEligible({
      storyMode: isStoryMode(),
      level: state.level,
      enemyMax: state.enemyMax,
      groups: groups
    });
    if (!eligible) return;
    /* Too few cards for the group to fit at the trigger point: no group in this battle. */
    if (!readingFits(state.enemyMax, state.deck.length)) return;
    var start = readingStartIndex(state.enemyMax);
    var group = pickReadingGroup(groups, state.entry);
    var cards = group.questions.map(function (_, i) {
      return { reading: true, id: readingKey(group.id, i), groupId: group.id, index: i };
    });
    var replaced = planReadingDeck(state.deck, start, cards, []);
    var extra = readingExtraNeeded(state.enemyMax, state.deck.length);
    var extraCards = [];
    if (extra > 0) {
      /* Extra questions come from the unit pool and never repeat a question already in the battle. */
      var used = {};
      replaced.forEach(function (card) { used[card.id] = true; });
      var spare = activeQuestions().filter(function (source) { return !used[source.id]; });
      for (var k = 0; k < extra && k < spare.length; k++) {
        extraCards.push(deckCard(spare[k], replaced.length + k));
      }
      /* Not enough questions to finish the boss: keep the battle normal rather than end it early. */
      if (extraCards.length < extra) return;
    }
    state.deck = planReadingDeck(state.deck, start, cards, extraCards);
    state.readingPlan = { start: start, group: group, used: false };
  }

  /* Called first thing in nextTurn. Returns true when this call starts a reading group or handles the preview. */
  function beforeNextTurn() {
    if (previewActive) {
      previewNextTurn();
      return true;
    }
    var plan = state.readingPlan;
    if (!plan || plan.used || run) return false;
    if (state.qi + 1 !== plan.start) return false;
    if (!readingShouldTrigger(state.enemy, state.enemyMax, plan.used)) return false;
    plan.used = true;
    state.busy = true;
    lockBattleItems();
    var start = plan.start;
    run = createRun({
      group: plan.group,
      story: true,
      firstNumber: start + 1,
      total: function () { return state.deck.length; },
      finish: function () {
        state.qi = start + READING_QUESTIONS;
        state.attempt = 0;
        state.busy = false;
        save();
        renderBattle("古卷的線索都記下了，黑霧退後一步。");
      }
    });
    startGroupScene(run, "敵人丟出黑霧古卷！");
    return true;
  }

  /* Called from render(): leaving the battle (map, title, reload) stops the group and removes its visuals. */
  function abort() {
    if (!run) return;
    var r = run;
    r.alive = false;
    run = null;
    sceneToken += 1;
    teardownVisuals(r);
  }

  function createRun(opts) {
    return {
      alive: true,
      token: sceneToken,
      story: !!opts.story,
      group: opts.group,
      g: createGroupState(opts.group.questions.length),
      recorded: [],
      opened: false,
      opening: false,
      busy: false,
      expanded: false,
      collapsing: false,
      status: "",
      firstNumber: opts.firstNumber,
      total: opts.total,
      finish: opts.finish,
      layer: null,
      cam: null,
      camKids: null,
      stage: null,
      vignette: null,
      roll: null,
      anims: [],
      openAnims: null,
      handPoint: null,
      foePoint: null,
      onKey: null,
      stageFF: null
    };
  }

  window.addEventListener("resize", refitScroll);
  if (window.MutationObserver) {
    new MutationObserver(refitScroll).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }
  window.addEventListener("pagehide", function () {
    sceneToken += 1;
    if (run) {
      run.alive = false;
      teardownVisuals(run);
      run = null;
    }
  });

  window.GuardianReading = { mountPassage: mountPassage, planBattle: planBattle, beforeNextTurn: beforeNextTurn, abort: abort };
  window.GuardianScrollBattle = assign(api, { startPreview: startPreview, active: false });
})();
