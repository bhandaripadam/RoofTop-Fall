import './styles.css';
import { loadSave, MODE_LIST, MODES, persistSave } from './game/modes.js';
import { SoundEngine } from './game/audio.js';
import { Game } from './game/Game.js';
import { GK_QUESTIONS } from './game/gk.js';
import { CSIT_SUBJECTS } from './game/csit.js';
import { CSIT12_SUBJECTS } from './game/csit12.js';
import { formatNumber } from './game/utils.js';

const $ = (id) => document.getElementById(id);

const els = {
  canvas: $('game-canvas'),
  dangerVignette: $('danger-vignette'),
  horrorOverlay: $('horror-overlay'),
  horrorBanner: $('horror-banner'),
  horrorTime: $('horror-time'),
  flash: $('flash-overlay'),
  hud: $('hud'),
  hudModeDot: $('hud-mode-dot'),
  hudModeName: $('hud-mode-name'),
  hudDistance: $('hud-distance'),
  hudBest: $('hud-best'),
  hudMult: $('hud-mult'),
  hudPursuer: $('hud-pursuer'),
  hudPursuerText: $('hud-pursuer-text'),
  hudPowerups: $('hud-powerups'),
  boostHud: $('boost-hud'),
  hudWarning: $('hud-warning'),
  hudWarningText: $('hud-warning-text'),
  hudPopup: $('hud-popup'),
  hudCoins: $('hud-coins'),
  btnHudSound: $('btn-hud-sound'),
  btnPause: $('btn-pause'),
  barkBox: $('bark-box'),
  barkAvatar: $('bark-avatar'),
  barkName: $('bark-name'),
  barkText: $('bark-text'),
  controlsHint: $('controls-hint'),

  menuScreen: $('menu-screen'),
  menuTotalCoins: $('menu-total-coins'),
  menuCodexCount: $('menu-codex-count'),
  btnCodex: $('btn-codex'),
  btnMenuMusic: $('btn-menu-music'),
  btnMenuSfx: $('btn-menu-sfx'),
  modeCards: $('mode-cards'),
  btnStartStory: $('btn-start-story'),
  btnQuickRun: $('btn-quick-run'),

  storyScreen: $('story-screen'),
  storyChapter: $('story-chapter'),
  storyKicker: $('story-kicker'),
  storyTitle: $('story-title'),
  storyText: $('story-text'),
  storyGuardianTag: $('story-guardian-tag'),
  storyDots: $('story-dots'),
  btnStoryPrev: $('btn-story-prev'),
  btnStoryNext: $('btn-story-next'),
  btnStorySkip: $('btn-story-skip'),

  pauseScreen: $('pause-screen'),
  pauseSubtitle: $('pause-subtitle'),
  btnResume: $('btn-resume'),
  btnRestartPause: $('btn-restart-pause'),
  btnQuitPause: $('btn-quit-pause'),

  gameoverScreen: $('gameover-screen'),
  goBadge: $('go-badge'),
  goTitle: $('go-title'),
  goQuote: $('go-quote'),
  goDistance: $('go-distance'),
  goBest: $('go-best'),
  goCoins: $('go-coins'),
  goClose: $('go-close'),
  goTip: $('go-tip'),
  btnReviveOm: $('btn-revive-om'),
  btnReviveOmCost: $('btn-revive-om-cost'),
  btnReviveGk: $('btn-revive-gk'),
  goCoinBalance: $('go-coin-balance'),
  goReviveNote: $('go-revive-note'),
  gkScreen: $('gk-screen'),
  gkProgress: $('gk-progress'),
  gkSubject: $('gk-subject'),
  gkQuestion: $('gk-question'),
  gkOptions: $('gk-options'),
  gkFeedback: $('gk-feedback'),
  gkScore: $('gk-score'),
  btnGkClose: $('btn-gk-close'),
  btnPlayAgain: $('btn-play-again'),
  btnGoMenu: $('btn-go-menu'),

  codexScreen: $('codex-screen'),
  codexContent: $('codex-content'),
  btnCodexClose: $('btn-codex-close'),
};

const save = loadSave();
const sound = new SoundEngine({ music: save.music, sfx: save.sfx });

let selectedModeId = MODES[save.selectedMode] ? save.selectedMode : 'kathmandu';
let storyStep = 0;
let runCoinsCommitted = 0;
let timers = {
  warning: null,
  popup: null,
  bark: null,
  hint: null,
};

function clearTimer(key) {
  if (timers[key]) {
    clearTimeout(timers[key]);
    timers[key] = null;
  }
}

function applyTheme(mode) {
  const root = document.documentElement;
  root.style.setProperty('--accent', mode.accent);
  root.style.setProperty('--accent2', mode.accent2);
  root.style.setProperty('--accent-soft', mode.accentSoft);
  els.hudModeDot.style.background = mode.accent;
  els.hudModeName.textContent = mode.name;
}

function showWarning(text) {
  clearTimer('warning');
  els.hudWarningText.textContent = text;
  els.hudWarning.classList.remove('hidden');
  timers.warning = setTimeout(() => {
    els.hudWarning.classList.add('hidden');
  }, 1500);
}

function showPopup(text) {
  clearTimer('popup');
  els.hudPopup.textContent = text;
  els.hudPopup.classList.remove('hidden');
  timers.popup = setTimeout(() => {
    els.hudPopup.classList.add('hidden');
  }, 1700);
}

function showBark({ name, text }) {
  clearTimer('bark');
  els.barkAvatar.textContent = name[0] || 'G';
  els.barkName.textContent = name;
  els.barkText.textContent = text;
  els.barkBox.classList.remove('hidden');
  timers.bark = setTimeout(() => {
    els.barkBox.classList.add('hidden');
  }, 4200);
}

function showLandmark(fact) {
  // Discoveries are recorded silently in the Cultural Codex;
  // the running HUD stays clean.
  if (!save.seenFacts[fact.id]) {
    save.seenFacts[fact.id] = true;
    persistSave(save);
    updateMenuStats();
  }
}

function renderAudioButtons() {
  els.btnMenuMusic.textContent = save.music ? '🎵' : '🔇';
  els.btnMenuSfx.textContent = save.sfx ? '🔊' : '🔈';
  els.btnHudSound.textContent = save.music || save.sfx ? '🔊' : '🔇';
}

function updateMenuStats() {
  els.menuTotalCoins.textContent = formatNumber(save.totalCoins);
  const totalFacts = MODE_LIST.reduce((acc, m) => acc + m.facts.length, 0);
  const seenCount = Object.keys(save.seenFacts).filter((k) => save.seenFacts[k]).length;
  els.menuCodexCount.textContent = `${seenCount}/${totalFacts}`;
}

function renderModeCards() {
  els.modeCards.innerHTML = '';
  for (const mode of MODE_LIST) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `mode-card${mode.id === selectedModeId ? ' selected' : ''}`;
    card.style.setProperty('--card-accent', mode.accent);
    card.dataset.mode = mode.id;
    const best = Math.floor(save.best[mode.id] || 0);
    card.innerHTML = `
      <div class="mode-card-top">
        <span>${mode.chapter}</span>
        <span>${mode.hazard.fallLabel} · ${mode.follower.name}</span>
      </div>
      <div class="mode-card-name">${mode.name}</div>
      <div class="mode-card-tagline">${mode.description}</div>
      <div class="mode-card-meta">
        <span>Guardian: <strong>${mode.follower.name}</strong></span>
        <span>Best: <strong>${formatNumber(best)}m</strong></span>
      </div>
    `;
    card.addEventListener('click', () => {
      sound.ensureContext();
      sound.playSwitch();
      selectMode(mode.id);
    });
    els.modeCards.appendChild(card);
  }
}

function selectMode(modeId) {
  selectedModeId = modeId;
  save.selectedMode = modeId;
  persistSave(save);
  const mode = MODES[modeId];
  applyTheme(mode);
  renderModeCards();
  game.loadMode(modeId);
}

function setScreen(screen) {
  els.menuScreen.classList.toggle('hidden', screen !== 'menu');
  els.storyScreen.classList.toggle('hidden', screen !== 'story');
  els.hud.classList.toggle('hidden', screen !== 'playing');
  els.pauseScreen.classList.toggle('hidden', screen !== 'paused');
  els.gameoverScreen.classList.toggle('hidden', screen !== 'gameover');
}

function openStory() {
  sound.ensureContext();
  storyStep = 0;
  game.setState('story');
  renderStoryStep();
  setScreen('story');
}

function renderStoryStep() {
  const mode = MODES[selectedModeId];
  const beats = mode.story;
  const beat = beats[storyStep];
  els.storyChapter.textContent = `${mode.chapter} · ${mode.name}`;
  els.storyKicker.textContent = beat.kicker;
  els.storyTitle.textContent = beat.title;
  els.storyText.textContent = beat.text;
  els.storyGuardianTag.textContent = `Guardian Following You: ${mode.follower.name} — ${mode.follower.title}`;

  els.storyDots.innerHTML = '';
  beats.forEach((_, idx) => {
    const dot = document.createElement('span');
    dot.className = `story-dot${idx === storyStep ? ' active' : ''}`;
    els.storyDots.appendChild(dot);
  });

  els.btnStoryPrev.disabled = storyStep === 0;
  els.btnStoryNext.textContent = storyStep === beats.length - 1 ? 'Start Running →' : 'Next →';
}

function beginRun() {
  sound.ensureContext();
  runCoinsCommitted = 0;
  els.dangerVignette.classList.remove('active');
  els.horrorOverlay.classList.remove('active');
  els.horrorBanner.classList.add('hidden');
  els.hudWarning.classList.add('hidden');
  els.hudPopup.classList.add('hidden');
  els.barkBox.classList.add('hidden');
  // The control hints fade away after a few seconds so the running view stays clean.
  clearTimer('hint');
  els.controlsHint.classList.remove('hidden');
  timers.hint = setTimeout(() => els.controlsHint.classList.add('hidden'), 7000);
  const mode = MODES[selectedModeId];
  els.hudBest.textContent = `${formatNumber(save.best[mode.id] || 0)}m`;
  setScreen('playing');
  game.startRun();
}

function renderCodex() {
  els.codexContent.innerHTML = '';
  for (const mode of MODE_LIST) {
    for (const fact of mode.facts) {
      const seen = Boolean(save.seenFacts[fact.id]);
      const item = document.createElement('div');
      item.className = `codex-item${seen ? ' seen' : ''}`;
      item.innerHTML = `
        <div class="codex-chapter">${mode.name}</div>
        <div class="codex-name">${seen ? fact.name : 'Undiscovered Monument'}</div>
        <div class="codex-meta">${seen ? fact.meta : 'Pass this monument while running to unlock'}</div>
        <div class="codex-text">${seen ? fact.text : 'Explore the winding trail in this chapter to record its story.'}</div>
      `;
      els.codexContent.appendChild(item);
    }
  }
}

const BOOST_DEFS = [
  { key: 'dash', icon: '⚡', label: 'GUARDIAN BOOST', color: '#ff6f4f' },
  { key: 'magnet', icon: '📿', label: 'MALA MAGNET', color: '#ff9b42' },
  { key: 'double', icon: '🌼', label: '2X BLESSING', color: '#f7dc5c' },
];
const boostEls = {};

function getBoostCard(key, def) {
  if (boostEls[key]) return boostEls[key];
  const card = document.createElement('div');
  card.className = 'boost-card hidden';
  card.style.setProperty('--boost-color', def.color);
  card.innerHTML = `
    <div class="boost-row">
      <span class="boost-icon">${def.icon}</span>
      <span class="boost-label">${def.label}</span>
      <span class="boost-time"></span>
    </div>
    <div class="boost-track"><div class="boost-fill"></div></div>
  `;
  els.boostHud.appendChild(card);
  const entry = {
    card,
    time: card.querySelector('.boost-time'),
    fill: card.querySelector('.boost-fill'),
  };
  boostEls[key] = entry;
  return entry;
}

function fadeOutBoost(entry) {
  if (entry.card.classList.contains('hidden')) return;
  entry.card.classList.remove('expiring', 'almost');
  entry.card.style.opacity = '0';
  clearTimeout(entry.hideTimer);
  entry.hideTimer = setTimeout(() => {
    entry.card.classList.add('hidden');
    entry.card.style.opacity = '1';
  }, 520);
}

function renderBoostHud({ powerups, powerupDuration, shielded }) {
  const durations = powerupDuration || {};
  for (const def of BOOST_DEFS) {
    const remaining = powerups?.[def.key] || 0;
    const entry = getBoostCard(def.key, def);
    if (remaining > 0.001) {
      clearTimeout(entry.hideTimer);
      entry.wasActive = true;
      const max = durations[def.key] || 1;
      const pct = Math.max(0, Math.min(1, remaining / max));
      entry.time.textContent = remaining <= 3 ? `${remaining.toFixed(1)}s` : `${Math.ceil(remaining)}s`;
      entry.fill.style.width = `${pct * 100}%`;
      entry.card.classList.remove('hidden');
      entry.card.classList.toggle('expiring', remaining <= 3);
      entry.card.classList.toggle('almost', remaining <= 1);
      // Slow, readable fade over the final 3 seconds.
      entry.card.style.opacity = remaining <= 3 ? String(0.35 + 0.65 * (remaining / 3)) : '1';
    } else if (entry.wasActive) {
      entry.wasActive = false;
      entry.fill.style.width = '0%';
      fadeOutBoost(entry);
    } else if (!entry.card.classList.contains('hidden')) {
      fadeOutBoost(entry);
    }
  }

  const shieldCard = getBoostCard('shield', { icon: '🛡', label: 'RUDRAKSHA SHIELD', color: '#74e5ff' });
  if (shielded) {
    clearTimeout(shieldCard.hideTimer);
    shieldCard.wasActive = true;
    shieldCard.card.classList.remove('hidden', 'expiring', 'almost');
    shieldCard.card.style.opacity = '1';
    shieldCard.time.textContent = 'ON HIT';
    shieldCard.fill.style.width = '100%';
  } else if (shieldCard.wasActive) {
    shieldCard.wasActive = false;
    shieldCard.fill.style.width = '0%';
    fadeOutBoost(shieldCard);
  }
}

const OM_REVIVE_COST = 786;
const GATE_NUMERALS = ['I', 'II', 'III'];
let gkState = null;
let gkLocked = false;
let omLocked = false;

function refreshReviveButtons() {
  const omAffordable = save.totalCoins >= OM_REVIVE_COST;
  els.btnReviveOm.disabled = omLocked || !omAffordable;
  els.btnReviveOm.classList.toggle('locked', omLocked || !omAffordable);
  els.btnReviveGk.disabled = gkLocked;
  els.btnReviveGk.classList.toggle('locked', gkLocked);
}

function updateReviveOptions() {
  // Each new game over gets a fresh set of revival choices.
  gkLocked = false;
  omLocked = false;
  els.goCoinBalance.textContent = `${formatNumber(save.totalCoins)} coins in purse`;
  els.btnReviveOmCost.textContent = `${OM_REVIVE_COST} coins · revive once`;
  els.goReviveNote.textContent = '';
  refreshReviveButtons();
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function pickSubjectQuestion(subjects) {
  const subject = subjects[Math.floor(Math.random() * subjects.length)];
  const picked = subject.questions[Math.floor(Math.random() * subject.questions.length)];
  return { ...picked, subject: subject.name };
}

function startGkChallenge() {
  if (gkLocked) return;
  // One question from each bank: Nepal GK, 1st–2nd sem CSIT, 3rd sem CSIT.
  const picks = [
    { ...GK_QUESTIONS[Math.floor(Math.random() * GK_QUESTIONS.length)], subject: 'Nepal GK' },
    pickSubjectQuestion(CSIT12_SUBJECTS),
    pickSubjectQuestion(CSIT_SUBJECTS),
  ];
  const questions = picks.map((p) => ({ ...p, options: shuffle(p.options.slice()) }));
  gkState = { questions, index: 0, correct: 0, answered: false };
  els.gkScreen.classList.remove('hidden');
  renderGkQuestion();
}

function renderGkQuestion() {
  const st = gkState;
  if (!st) return;
  const q = st.questions[st.index];
  st.answered = false;
  els.gkProgress.innerHTML = st.questions
    .map((_, i) =>
      `<span class="gk-dot${i < st.index ? ' done' : i === st.index ? ' active' : ''}">${GATE_NUMERALS[i] || i + 1}</span>`
    )
    .join('');
  els.gkQuestion.textContent = q.q;
  els.gkSubject.textContent = q.subject || '';
  els.gkFeedback.textContent = '';
  els.gkFeedback.className = 'gk-feedback';
  els.gkScore.textContent = `${st.correct} / ${st.questions.length} correct`;
  els.gkOptions.innerHTML = '';
  for (const option of q.options) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gk-option';
    b.textContent = option;
    b.addEventListener('click', () => answerGk(option, b));
    els.gkOptions.appendChild(b);
  }
}

function failGkAttempt(q) {
  // One wrong answer ends the challenge: no second or third question, no Om.
  gkState = null;
  gkLocked = true;
  omLocked = true;
  els.gkScreen.classList.add('hidden');
  refreshReviveButtons();
  els.goReviveNote.textContent = `Wrong answer — “${q.answer}” was correct. Both revival options are closed for this run.`;
}

function answerGk(choice, chosen) {
  const st = gkState;
  if (!st || st.answered) return;
  st.answered = true;
  const q = st.questions[st.index];
  const isCorrect = choice === q.answer;
  for (const b of els.gkOptions.querySelectorAll('.gk-option')) {
    b.disabled = true;
    if (b.textContent === q.answer) b.classList.add('correct');
    else if (b === chosen) b.classList.add('wrong');
  }
  if (!isCorrect) {
    failGkAttempt(q);
    return;
  }
  st.correct += 1;
  els.gkFeedback.textContent = `Correct. ${q.explain}`;
  els.gkFeedback.classList.add('good');
  els.gkScore.textContent = `${st.correct} / ${st.questions.length} correct`;

  const last = st.index === st.questions.length - 1;
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'btn btn-primary gk-next';
  next.textContent = last ? 'ॐ Claim Revival' : 'Next Question →';
  next.addEventListener('click', () => {
    if (!last) {
      st.index += 1;
      renderGkQuestion();
    } else {
      finishGkChallenge();
    }
  });
  els.gkOptions.appendChild(next);
}

function finishGkChallenge() {
  const st = gkState;
  if (!st || st.correct !== st.questions.length) return;
  els.gkScreen.classList.add('hidden');
  gkState = null;
  game.revive();
}

const game = new Game(els.canvas, sound, {
  onHudUpdate: ({ distance, coins, multiplier, powerups, powerupDuration, shielded, chaseGap, hunting, horror }) => {
    els.hudDistance.textContent = formatNumber(distance);
    els.hudCoins.textContent = formatNumber(coins);
    els.hudMult.textContent = `${multiplier}x`;
    const best = Math.max(distance, save.best[selectedModeId] || 0);
    els.hudBest.textContent = `${formatNumber(best)}m`;

    const horrorLeft = horror || 0;
    els.horrorBanner.classList.toggle('hidden', horrorLeft <= 0);
    els.horrorOverlay.classList.toggle('active', horrorLeft > 0);
    if (horrorLeft > 0) els.horrorTime.textContent = Math.ceil(horrorLeft);

    const pursuerName = MODES[selectedModeId].follower.name;
    const gap = Math.max(0.5, chaseGap ?? 5.0);
    const danger = Boolean(hunting);
    els.hudPursuer.classList.toggle('danger', danger);
    els.dangerVignette.classList.toggle('active', danger && game.state === 'playing');
    els.hudPursuerText.textContent = danger
      ? `${pursuerName}: ${gap.toFixed(1)}m — CATCHING UP!`
      : `${pursuerName}: ${gap.toFixed(1)}m behind`;

    renderBoostHud({ powerups, powerupDuration, shielded });
    els.hudPowerups.innerHTML = '';
  },
  onWarning: showWarning,
  onPopup: showPopup,
  onBark: showBark,
  onLandmark: showLandmark,
  onFlash: () => {
    els.flash.classList.add('active');
    setTimeout(() => els.flash.classList.remove('active'), 260);
  },
  onStateChange: (next) => {
    if (next === 'paused') {
      els.dangerVignette.classList.remove('active');
      els.pauseSubtitle.textContent = `${MODES[selectedModeId].name} · ${formatNumber(game.distance)}m`;
      setScreen('paused');
    } else if (next === 'playing') {
      setScreen('playing');
    }
  },
  onGameOver: ({ mode, distance, coins, closeCalls, quote, tip, caught }) => {
    els.dangerVignette.classList.remove('active');
    els.horrorOverlay.classList.remove('active');
    els.horrorBanner.classList.add('hidden');
    // Bank newly earned coins since last checkpoint/revive
    const deltaCoins = Math.max(0, coins - runCoinsCommitted);
    runCoinsCommitted = coins;
    save.totalCoins += deltaCoins;
    save.runs += 1;

    const prevBest = save.best[mode.id] || 0;
    const isNewBest = distance > prevBest;
    if (isNewBest) save.best[mode.id] = distance;
    persistSave(save);
    updateMenuStats();

    els.goBadge.textContent = caught
      ? `CAUGHT BY ${mode.follower.barkName}!`
      : isNewBest
      ? 'NEW RECORD!'
      : `${mode.chapter} · RUN ENDED`;
    els.goTitle.textContent = mode.title;
    els.goQuote.textContent = quote;
    els.goDistance.textContent = `${formatNumber(distance)}m`;
    els.goBest.textContent = `${formatNumber(save.best[mode.id])}m`;
    els.goCoins.textContent = `+${formatNumber(coins)}`;
    els.goClose.textContent = formatNumber(closeCalls);
    els.goTip.textContent = `Tip: ${tip}`;

    updateReviveOptions();

    setScreen('gameover');
  },
});

// Button bindings
els.btnStartStory.addEventListener('click', openStory);
els.btnQuickRun.addEventListener('click', beginRun);

els.btnStoryPrev.addEventListener('click', () => {
  if (storyStep > 0) {
    storyStep -= 1;
    sound.playSwitch();
    renderStoryStep();
  }
});

els.btnStoryNext.addEventListener('click', () => {
  const beats = MODES[selectedModeId].story;
  if (storyStep < beats.length - 1) {
    storyStep += 1;
    sound.playSwitch();
    renderStoryStep();
  } else {
    beginRun();
  }
});

els.btnStorySkip.addEventListener('click', beginRun);

els.btnPause.addEventListener('click', () => game.pause());
els.btnResume.addEventListener('click', () => game.resume());
els.btnRestartPause.addEventListener('click', beginRun);
els.btnQuitPause.addEventListener('click', () => {
  els.dangerVignette.classList.remove('active');
  game.setState('menu');
  game.loadMode(selectedModeId);
  renderModeCards();
  setScreen('menu');
});

els.btnReviveOm.addEventListener('click', () => {
  if (save.totalCoins < OM_REVIVE_COST) return;
  save.totalCoins -= OM_REVIVE_COST;
  persistSave(save);
  updateMenuStats();
  game.revive();
});
els.btnReviveGk.addEventListener('click', startGkChallenge);
els.btnGkClose.addEventListener('click', () => {
  els.gkScreen.classList.add('hidden');
  gkState = null;
});

els.btnPlayAgain.addEventListener('click', beginRun);
els.btnGoMenu.addEventListener('click', () => {
  els.dangerVignette.classList.remove('active');
  game.setState('menu');
  game.loadMode(selectedModeId);
  renderModeCards();
  setScreen('menu');
});

els.btnCodex.addEventListener('click', () => {
  renderCodex();
  els.codexScreen.classList.remove('hidden');
});
els.btnCodexClose.addEventListener('click', () => {
  els.codexScreen.classList.add('hidden');
});

els.btnMenuMusic.addEventListener('click', () => {
  sound.ensureContext();
  save.music = !save.music;
  persistSave(save);
  sound.setSettings({ music: save.music });
  renderAudioButtons();
});

els.btnMenuSfx.addEventListener('click', () => {
  sound.ensureContext();
  save.sfx = !save.sfx;
  persistSave(save);
  sound.setSettings({ sfx: save.sfx });
  renderAudioButtons();
});

els.btnHudSound.addEventListener('click', () => {
  sound.ensureContext();
  const next = !(save.music || save.sfx);
  save.music = next;
  save.sfx = next;
  persistSave(save);
  sound.setSettings({ music: next, sfx: next });
  renderAudioButtons();
});

// Initialize UI
applyTheme(MODES[selectedModeId]);
renderAudioButtons();
updateMenuStats();
renderModeCards();
setScreen('menu');
