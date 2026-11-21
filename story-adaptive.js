'use strict';

// Story-mode adaptive layer. Wraps the pure engine in adaptive.js for the story battles.
// The learner profile lives only in this browser (localStorage). The profile key and
// format match the old personal practice mode, so saved progress carries over.
// Time and randomness are created here and injected into the engine.
(function () {
  const STORAGE_KEY = 'relicGuardian-personal-v1';

  const engine = (typeof window !== 'undefined' && window.GuardianAdaptive)
    || (typeof require === 'function' ? require('./adaptive.js') : null);
  const conceptMap = (typeof window !== 'undefined' && window.GUARDIAN_CONCEPT_MAP)
    || (typeof require === 'function' ? require('./concept-map.js') : null);
  if (!engine || !conceptMap) return;

  const CONCEPTS = conceptMap.concepts || [];
  const QUESTIONS = conceptMap.questions || {};
  const TASKS = conceptMap.tasks || {};

  // Per-battle state. It is kept in memory only, so every battle starts fresh.
  let session = null;

  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const questionInfo = (questionId) => (hasOwn(QUESTIONS, questionId) ? QUESTIONS[questionId] : null);
  const conceptInfo = (conceptId) => CONCEPTS.find((concept) => concept.id === conceptId) || null;
  const unitConceptIds = (unitKey) => CONCEPTS.filter((concept) => concept.unitKey === unitKey).map((concept) => concept.id);
  const now = () => Date.now();
  const random = () => Math.random();

  function storage() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (error) {
      return null;
    }
  }

  function isProfile(data) {
    return Boolean(data) && typeof data === 'object' && data.version === 1
      && Boolean(data.concepts) && typeof data.concepts === 'object';
  }

  // Corrupt or unreadable data falls back to a fresh profile.
  function readProfile() {
    try {
      const store = storage();
      const raw = store ? store.getItem(STORAGE_KEY) : null;
      if (!raw) return engine.newProfile();
      const data = JSON.parse(raw);
      return isProfile(data) ? data : engine.newProfile();
    } catch (error) {
      return engine.newProfile();
    }
  }

  function writeProfile(profile) {
    try {
      const store = storage();
      if (store) store.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (error) {
      // Storage blocked or full: the battle keeps working without saving.
    }
  }

  // Concept state for practiced concepts only (attempts > 0), else null.
  function practicedState(profile, conceptId) {
    const state = profile.concepts && hasOwn(profile.concepts, conceptId) ? profile.concepts[conceptId] : null;
    return state && state.attempts > 0 ? state : null;
  }

  function conceptRow(profile, conceptId) {
    const state = practicedState(profile, conceptId);
    const info = conceptInfo(conceptId);
    if (!state || !info) return null;
    return { id: info.id, unitKey: info.unitKey, name: info.name, tip: info.tip, mastery: engine.mastery(state.rating) };
  }

  function practicedRows(profile, conceptIds) {
    return conceptIds
      .map((conceptId) => conceptRow(profile, conceptId))
      .filter(Boolean)
      .sort((a, b) => a.mastery - b.mastery);
  }

  // Picks the next question id. Questions in `exclude` (already in the deck) are skipped.
  function pick(exclude) {
    if (!session) return null;
    const skip = new Set(exclude || []);
    const profile = readProfile();
    const questions = session.pool.filter((question) => !skip.has(question.id));
    const chosen = engine.pickNext(profile, {
      questions,
      conceptIds: session.conceptIds,
      session: session.engineSession,
      now: now(),
      random,
    });
    if (chosen) return chosen.id;

    // Fallback: any unit question not yet asked in this battle.
    const asked = new Set(session.engineSession.askedIds);
    const spare = session.pool.find((question) => !skip.has(question.id) && !asked.has(question.id));
    if (!spare) return null;
    session.engineSession.askedIds.push(spare.id);
    return spare.id;
  }

  function begin(unitKey, questions) {
    return beginPool(unitConceptIds(unitKey), questions, unitKey);
  }

  // Pool-based begin: `conceptIds` is the battle scope and `questions` the candidate list.
  function beginPool(conceptIds, questions, key) {
    const scope = [...(conceptIds || [])];
    const pool = [];
    for (const question of questions || []) {
      const info = questionInfo(question.id);
      if (!info || !scope.includes(info.concept)) continue;
      pool.push({ id: question.id, conceptId: info.concept, difficulty: info.difficulty });
    }
    session = {
      unitKey: key || null,
      conceptIds: scope,
      pool,
      // coverFirst: each battle reaches new concepts before repeating a practiced one.
      engineSession: { askedIds: [], lastConcept: null, run: 0, coverFirst: true },
    };
    return pick([]);
  }

  function next(exclude) {
    return pick(exclude);
  }

  function record(questionId, correct) {
    const info = questionInfo(questionId);
    if (!info) return null;
    const profile = readProfile();
    const result = engine.recordAnswer(profile, {
      questionId,
      conceptId: info.concept,
      difficulty: info.difficulty,
      correct: Boolean(correct),
      now: now(),
    });
    writeProfile(profile);
    return result;
  }

  // First answer to an explore task. Only the first answer counts: later answers to the same task are ignored.
  function recordTask(unitKey, index, correct) {
    const task = hasOwn(TASKS, unitKey) ? TASKS[unitKey][index] : null;
    if (!task) return null;
    const questionId = `task-${unitKey}-${index}`;
    const profile = readProfile();
    if (profile.seen && profile.seen[questionId]) return null;
    const result = engine.recordAnswer(profile, {
      questionId,
      conceptId: task.concept,
      difficulty: task.difficulty,
      correct: Boolean(correct),
      now: now(),
    });
    writeProfile(profile);
    return result;
  }

  // First answer to a reading-group question (story boss battles). Difficulty is fixed at 2.
  // Later answers to the same question id are ignored, as with explore tasks.
  function recordReading(questionId, conceptId, correct) {
    if (!questionId || !conceptInfo(conceptId)) return null;
    const profile = readProfile();
    if (profile.seen && profile.seen[questionId]) return null;
    const result = engine.recordAnswer(profile, {
      questionId,
      conceptId,
      difficulty: 2,
      correct: Boolean(correct),
      now: now(),
    });
    writeProfile(profile);
    return result;
  }

  function difficulty(questionId) {
    const info = questionInfo(questionId);
    return info ? info.difficulty : null;
  }

  function levelReport(unitKey) {
    return groupReport(unitConceptIds(unitKey));
  }

  // Mastery report for any concept scope (a unit, or an expedition direction).
  function groupReport(conceptIds) {
    const profile = readProfile();
    const concepts = practicedRows(profile, conceptIds);
    const summary = engine.summary(profile, { concepts: conceptIds, now: now() });
    return {
      score: summary.score,
      concepts,
      weakest: concepts[0] || null,
    };
  }

  function overall() {
    const profile = readProfile();
    const conceptIds = CONCEPTS.map((concept) => concept.id);
    const summary = engine.summary(profile, { concepts: conceptIds, now: now() });
    const weakest = practicedRows(profile, conceptIds)[0] || null;
    return {
      score: summary.score,
      practiced: summary.practiced,
      total: conceptIds.length,
      weakest: weakest ? { unitKey: weakest.unitKey, name: weakest.name, tip: weakest.tip } : null,
    };
  }

  function reset() {
    try {
      const store = storage();
      if (store) store.removeItem(STORAGE_KEY);
    } catch (error) {
      // Nothing to clear when storage is unavailable.
    }
    session = null;
  }

  const api = { begin, beginPool, record, recordTask, recordReading, next, difficulty, levelReport, groupReport, overall, reset };

  if (typeof window !== 'undefined') window.GuardianStoryAdaptive = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
