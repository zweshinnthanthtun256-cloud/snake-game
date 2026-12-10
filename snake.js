/* Snake — a mini arcade game with rival CPU snakes. */
(function () {
  'use strict';

  /* ---------------- Configuration ---------------- */

  var LEVEL_EVERY = 5; // foods needed to advance a level
  var BASE_POINTS = 10;
  var TAU = Math.PI * 2;
  var AI_LEVEL = 3; // level at which the first CPU appears
  var AI_MAX = 6; // most CPUs on the board at once
  var AI_WARN_DELAY = 1400; // warning time before a CPU enters
  var AI_CRASH_DELAY = 4500; // ms before a crashed CPU respawns
  var AI_SPAWN_GAP = 1100; // gap between consecutive CPU arrivals
  var AI_MAX_LENGTH = 46;
  var AI_SPEED_FACTOR = 1.25; // CPU is a bit slower than the player
  var AI_HUNT_SPEED_FACTOR = 0.92; // a tail hunter moves slightly faster

  var MEAT_MAX = 3; // a food wave holds 1-3 meats
  var MAX_BLOCKS = 18;
  var MAX_HOLES = 12;
  var WIN_LEVEL = 30; // reaching this level wins the run

  var HUNT_LEVEL = 5; // CPUs start hunting your tail here
  var HUNT_MIN_LENGTH = 5; // only a long tail is worth chasing
  var HUNT_COOLDOWN = 3200; // pause after a bite so you can recover

  var DIFFICULTIES = {
    relaxed: { label: 'Relaxed', base: 175, min: 105 },
    classic: { label: 'Classic', base: 148, min: 80 },
    turbo: { label: 'Turbo', base: 118, min: 64 }
  };

  var PLAYER_STYLE = {
    head: [141, 255, 199],
    tail: [17, 122, 80],
    glow: 'rgba(74, 222, 128, 0.85)'
  };

  // Every CPU draws a random palette, so rivals are never all one color.
  var CPU_STYLES = [
    { name: 'cyan', head: [125, 240, 255], tail: [12, 116, 148], glow: 'rgba(34, 211, 238, 0.85)' },
    { name: 'gold', head: [255, 214, 102], tail: [153, 90, 8], glow: 'rgba(251, 191, 36, 0.85)' },
    { name: 'pink', head: [255, 148, 196], tail: [150, 24, 86], glow: 'rgba(244, 114, 182, 0.85)' },
    { name: 'violet', head: [196, 181, 253], tail: [88, 28, 165], glow: 'rgba(167, 139, 250, 0.85)' },
    { name: 'coral', head: [255, 168, 120], tail: [154, 52, 18], glow: 'rgba(251, 146, 60, 0.85)' },
    { name: 'blue', head: [147, 197, 253], tail: [29, 78, 216], glow: 'rgba(96, 165, 250, 0.85)' }
  ];

  var DIRS = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
  ];

  // Linked hole pairs share a color and number: enter one, pop out the other.
  var PORTAL_STYLES = [
    '167, 139, 250',
    '45, 212, 191',
    '251, 191, 36',
    '244, 114, 182',
    '96, 165, 250',
    '251, 146, 60'
  ];

  /* ---------------- DOM ---------------- */

  function $(id) {
    return document.getElementById(id);
  }

  var canvas = $('board');
  var ctx = canvas.getContext('2d');

  var ui = {
    score: $('score'),
    best: $('best'),
    level: $('level'),
    progressFill: $('progress-fill'),
    progressLabel: $('progress-label'),
    overlay: $('overlay'),
    eyebrow: $('overlay-eyebrow'),
    title: $('overlay-title'),
    text: $('overlay-text'),
    playBtn: $('overlay-btn'),
    hint: $('overlay-hint'),
    setup: $('setup'),
    wrap: $('wrap-toggle'),
    badge: $('badge'),
    aiBadge: $('ai-badge'),
    aiLabel: $('ai-label'),
    aiScore: $('ai-score'),
    pause: $('pause-btn'),
    restart: $('restart-btn'),
    sound: $('sound-btn'),
    soundIcon: $('sound-icon'),
    full: $('full-btn'),
    mode: $('mode-label'),
    duel: $('duel-label'),
    youLen: $('you-len'),
    cpuLen: $('cpu-len'),
    battle: $('battle-stats'),
    killCount: $('kill-count'),
    tailCount: $('tail-count'),
    hunt: $('hunt-indicator'),
    huntText: $('hunt-text'),
    winTarget: $('win-target'),
    stats: $('overlay-stats'),
    statScore: $('stat-score'),
    statLevel: $('stat-level'),
    statLength: $('stat-length'),
    statKills: $('stat-kills'),
    announce: $('announce'),
    padPause: $('pad-pause')
  };

  /* ---------------- State ---------------- */

  function savedDiff() {
    var d = localStorage.getItem('snake.diff');
    return DIFFICULTIES[d] ? d : 'classic';
  }

  var state = {
    phase: 'menu', // menu | playing | paused | over
    cols: 32,
    rows: 22,
    cell: 20,
    viewW: 0,
    viewH: 0,
    dpr: 1,
    snake: [],
    prevSnake: [],
    dir: { x: 1, y: 0 },
    queue: [],
    foods: [],
    blocks: [],
    holes: [],
    nextHolePair: 1,
    score: 0,
    best: Number(localStorage.getItem('snake.best') || 0),
    foodEaten: 0,
    level: 1,
    newBest: false,
    diff: savedDiff(),
    wrap: localStorage.getItem('snake.wrap') === '1',
    acc: 0,
    last: 0,
    pulse: 0,
    particles: [],
    floaters: [],
    shake: 0,
    flash: 0,
    ais: [],
    aiScore: 0,
    aiRespawnAt: 0,
    cpuKills: 0,
    tailsLost: 0,
    huntCooldownUntil: 0
  };

  /* ---------------- Sound ---------------- */

  var ICON_SOUND_ON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none"/>' +
    '<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18 6a8.5 8.5 0 0 1 0 12"/></svg>';

  var ICON_SOUND_OFF =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none"/>' +
    '<path d="m16 9 5 6"/><path d="m21 9-5 6"/></svg>';

  var sound = {
    ctx: null,
    muted: localStorage.getItem('snake.muted') === '1',

    unlock: function () {
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    tone: function (from, to, dur, type, vol, delay) {
      if (this.muted || !this.ctx) return;
      var t = this.ctx.currentTime + (delay || 0);
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
      gain.gain.setValueAtTime(typeof vol === 'number' ? vol : 0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    },

    eat: function () {
      this.tone(640, 1020, 0.09, 'triangle', 0.05);
    },
    levelUp: function () {
      this.tone(660, 660, 0.08, 'square', 0.035);
      this.tone(990, 990, 0.14, 'square', 0.03, 0.09);
    },
    over: function () {
      this.tone(320, 82, 0.38, 'sawtooth', 0.06);
    },
    win: function () {
      this.tone(523, 523, 0.1, 'triangle', 0.045);
      this.tone(659, 659, 0.1, 'triangle', 0.045, 0.1);
      this.tone(784, 1046, 0.28, 'triangle', 0.05, 0.2);
    },
    aiJoin: function () {
      this.tone(420, 420, 0.08, 'square', 0.04);
      this.tone(630, 630, 0.08, 'square', 0.04, 0.09);
      this.tone(840, 840, 0.12, 'square', 0.04, 0.18);
    },
    aiEat: function () {
      this.tone(300, 190, 0.11, 'square', 0.045);
    },
    aiCrash: function () {
      this.tone(420, 60, 0.4, 'sawtooth', 0.05);
    },
    portal: function () {
      this.tone(380, 940, 0.1, 'sine', 0.045);
      this.tone(940, 480, 0.16, 'triangle', 0.03, 0.08);
    },
    bite: function () {
      this.tone(240, 96, 0.09, 'square', 0.05);
      this.tone(150, 70, 0.13, 'sawtooth', 0.04, 0.05);
    },
    duel: function () {
      this.tone(523, 523, 0.09, 'square', 0.045);
      this.tone(659, 659, 0.09, 'square', 0.045, 0.08);
      this.tone(880, 1174, 0.22, 'triangle', 0.055, 0.16);
    },
    sync: function () {
      ui.soundIcon.innerHTML = this.muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
      ui.sound.setAttribute('aria-pressed', String(!this.muted));
      ui.sound.setAttribute('aria-label', this.muted ? 'Unmute sound' : 'Mute sound');
    }
  };

  /* ---------------- Helpers ---------------- */

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function same(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function stepMs() {
    var d = DIFFICULTIES[state.diff] || DIFFICULTIES.classic;
    return Math.max(d.min, d.base - (state.level - 1) * 8);
  }

  function aiStepMs(ai) {
    var factor = ai && ai.hunting ? AI_HUNT_SPEED_FACTOR : AI_SPEED_FACTOR;
    return Math.max(70, Math.round(stepMs() * factor));
  }

  function cellSize() {
    return state.cell || 20;
  }

  function buzz(ms) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(ms); } catch (err) { /* optional */ }
    }
  }

  function award(points) {
    if (!points) return;
    state.score += points;
    if (state.score > state.best) {
      state.best = state.score;
      state.newBest = true;
      localStorage.setItem('snake.best', String(state.best));
    }
    updateHud();
  }

  function updateMode() {
    ui.mode.textContent = DIFFICULTIES[state.diff].label + ' \u00b7 ' +
      (state.wrap ? 'Wrap' : 'Walls');
  }

  function playerTailCell() {
    return state.snake[state.snake.length - 1] || null;
  }

  function huntActive() {
    return state.phase === 'playing' &&
      state.level >= HUNT_LEVEL &&
      state.snake.length >= HUNT_MIN_LENGTH &&
      state.ais.length > 0 &&
      state.pulse >= state.huntCooldownUntil;
  }

  var huntHudShown = null;

  function updateHuntHud() {
    if (!ui.hunt) return;
    var active = huntActive();
    if (huntHudShown === active) return;
    huntHudShown = active;
    ui.hunt.hidden = !active;
    if (active && ui.huntText) {
      var tail = playerTailCell();
      ui.huntText.textContent = tail && state.level >= HUNT_LEVEL
        ? 'CPU hunting your tail'
        : 'CPU hunting';
    }
  }

  function updateWinTarget() {
    if (!ui.winTarget) return;
    if (state.level >= WIN_LEVEL) {
      ui.winTarget.textContent = 'Level ' + WIN_LEVEL + ' reached';
    } else {
      var left = WIN_LEVEL - state.level;
      ui.winTarget.textContent = 'Win at level ' + WIN_LEVEL + ' \u00b7 ' +
        left + ' level' + (left === 1 ? '' : 's') + ' to go';
    }
  }

  function updateDuelHud() {
    if (!ui.duel) return;
    var active = state.ais.length > 0;
    ui.duel.hidden = !active;
    ui.youLen.textContent = state.snake.length;

    var longest = 0;
    for (var i = 0; i < state.ais.length; i++) {
      if (state.ais[i].snake.length > longest) longest = state.ais[i].snake.length;
    }
    ui.cpuLen.textContent = active ? longest : 0;

    if (ui.battle) {
      ui.battle.hidden = !active && !state.cpuKills && !state.tailsLost;
      ui.killCount.textContent = state.cpuKills;
      ui.tailCount.textContent = state.tailsLost;
    }

    updateHuntHud();
  }

  function updateHud() {
    ui.score.textContent = state.score;
    ui.best.textContent = state.best;
    ui.level.textContent = state.level;

    var inLevel = state.foodEaten % LEVEL_EVERY;
    ui.progressLabel.textContent = inLevel + ' / ' + LEVEL_EVERY;
    ui.progressFill.style.width = (inLevel / LEVEL_EVERY) * 100 + '%';
    updateMode();
    updateDuelHud();
    updateWinTarget();
  }

  function updateAiHud() {
    if (ui.aiLabel) {
      ui.aiLabel.textContent = state.ais.length > 1 ? 'CPU x' + state.ais.length : 'CPU';
    }
    ui.aiScore.textContent = state.aiScore;
    updateDuelHud();
  }

  var announceTimer = 0;

  function announce(text, tone) {
    if (!ui.announce) return;
    ui.announce.textContent = text;
    ui.announce.className = 'announce show' + (tone ? ' is-' + tone : '');
    clearTimeout(announceTimer);
    announceTimer = setTimeout(function () {
      if (ui.announce) ui.announce.className = 'announce';
    }, 1600);
  }

  function clearAnnounce() {
    if (!ui.announce) return;
    clearTimeout(announceTimer);
    ui.announce.className = 'announce';
    ui.announce.textContent = '';
  }

  function lerpColor(a, b, t) {
    return 'rgb(' +
      Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
      Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }

  function easeOutBack(x) {
    var c1 = 1.70158;
    var c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  /* ---------------- Overlay ---------------- */

  function showOverlay() {
    ui.overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    ui.overlay.classList.add('hidden');
  }

  function showMenu() {
    clearAnnounce();
    ui.setup.classList.remove('hidden');
    ui.badge.hidden = true;
    if (ui.stats) ui.stats.hidden = true;
    ui.eyebrow.textContent = 'Mini arcade';
    ui.title.textContent = 'Snake';
    ui.title.className = '';
    ui.text.textContent = 'Grab 1-3 meats. Blocks are deadly; matching holes warp you across the board. ' +
      'Reach level ' + WIN_LEVEL + ' to win. From level ' + AI_LEVEL +
      ' CPUs join \u2014 and from level ' + HUNT_LEVEL + ' they hunt your tail. Bite theirs back!';
    ui.playBtn.textContent = 'Play';
    ui.hint.textContent = 'Arrows / WASD \u00b7 Space to pause';
    showOverlay();
  }

  function showPaused() {
    clearAnnounce();
    ui.setup.classList.add('hidden');
    ui.badge.hidden = true;
    if (ui.stats) ui.stats.hidden = true;
    ui.eyebrow.textContent = 'Standby';
    ui.title.textContent = 'Paused';
    ui.title.className = 'is-paused';
    ui.text.textContent = 'Take a breath. The snake is not going anywhere.';
    ui.playBtn.textContent = 'Resume';
    ui.hint.textContent = 'Space or P to resume';
    showOverlay();
  }

  function killSummary() {
    var parts = [];
    if (state.cpuKills) parts.push('CPU downs: ' + state.cpuKills);
    if (state.tailsLost) parts.push('tails lost: ' + state.tailsLost);
    return parts.length ? ' ' + parts.join(' \u00b7 ') + '.' : '';
  }

  function updateStatsPanel() {
    if (!ui.stats) return;
    ui.statScore.textContent = state.score;
    ui.statLevel.textContent = state.level;
    ui.statLength.textContent = state.snake.length;
    ui.statKills.textContent = state.cpuKills;
  }

  function showGameOver(won, cause) {
    clearAnnounce();
    ui.setup.classList.remove('hidden');
    ui.badge.hidden = !(state.newBest && !won);
    if (ui.stats) ui.stats.hidden = false;
    updateStatsPanel();
    ui.eyebrow.textContent = won
      ? (cause === 'level' ? 'Level ' + WIN_LEVEL : 'Board cleared')
      : 'Run over';
    ui.title.textContent = won ? 'You win!' : 'Game over';
    ui.title.className = won ? 'is-win' : 'is-over';

    if (won) {
      ui.text.textContent = cause === 'level'
        ? 'You reached level ' + WIN_LEVEL + '. The board is yours.' + killSummary()
        : 'You filled every cell. That is absurdly good.' + killSummary();
    } else if (cause === 'cpu') {
      ui.text.textContent = 'A CPU won the head-on clash. You scored ' +
        state.score + '.' + killSummary();
    } else if (cause === 'tail') {
      ui.text.textContent = 'A CPU chewed through your tail. You scored ' +
        state.score + '.' + killSummary();
    } else if (cause === 'block') {
      ui.text.textContent = 'A block stopped you cold. You scored ' +
        state.score + '.' + killSummary();
    } else {
      ui.text.textContent = 'You scored ' + state.score + ' point' +
        (state.score === 1 ? '' : 's') + '.' + killSummary();
    }

    ui.playBtn.textContent = 'Play again';
    ui.hint.textContent = 'Enter to play again';
    showOverlay();
  }

  /* ---------------- Setup ---------------- */

  function syncSetup() {
    var buttons = document.querySelectorAll('[data-diff]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('is-active', buttons[i].dataset.diff === state.diff);
    }
    ui.wrap.checked = state.wrap;
  }

  /* ---------------- Grid / Game flow ---------------- */

  function chooseGrid() {
    var stage = document.querySelector('.stage');
    var rect = stage && stage.getBoundingClientRect ? stage.getBoundingClientRect() : null;
    var aspect = rect && rect.height > 0 ? rect.width / rect.height : 1.5;

    if (aspect < 1.05) {
      // Portrait screens get a tall board so the map fills the phone.
      state.cols = 24;
      state.rows = 34;
    } else if (aspect > 1.9) {
      // Ultrawide screens get an extra-large field.
      state.cols = 42;
      state.rows = 22;
    } else {
      // Regular screens get a wide board.
      state.cols = 36;
      state.rows = 24;
    }
  }

  function reset() {
    chooseGrid();

    var cx = Math.floor(state.cols / 2);
    var cy = Math.floor(state.rows / 2);

    state.snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy }
    ];
    state.prevSnake = state.snake.map(function (c) { return { x: c.x, y: c.y }; });
    state.dir = { x: 1, y: 0 };
    state.queue = [];
    state.score = 0;
    state.foodEaten = 0;
    state.level = 1;
    state.newBest = false;
    state.acc = 0;
    state.particles = [];
    state.floaters = [];
    state.shake = 0;
    state.flash = 0;
    state.foods = [];
    state.blocks = [];
    state.holes = [];
    state.nextHolePair = 1;
    state.ais = [];
    state.aiScore = 0;
    state.aiRespawnAt = 0;
    state.cpuKills = 0;
    state.tailsLost = 0;
    state.huntCooldownUntil = 0;
    huntHudShown = null;
    ui.aiBadge.hidden = true;
    updateAiHud();
    spawnFoodWave();
    updateHud();
    resizeBoard();
  }

  function start() {
    reset();
    clearAnnounce();
    state.phase = 'playing';
    state.last = performance.now();
    hideOverlay();
    sound.unlock();
    if (ui.playBtn.blur) ui.playBtn.blur();
  }

  function togglePause() {
    if (state.phase === 'playing') {
      state.phase = 'paused';
      showPaused();
    } else if (state.phase === 'paused') {
      state.phase = 'playing';
      state.last = performance.now();
      hideOverlay();
    }
  }

  function occupied(x, y) {
    var i;
    for (i = 0; i < state.snake.length; i++) {
      if (state.snake[i].x === x && state.snake[i].y === y) return true;
    }
    for (var a = 0; a < state.ais.length; a++) {
      var cpu = state.ais[a].snake;
      for (i = 0; i < cpu.length; i++) {
        if (cpu[i].x === x && cpu[i].y === y) return true;
      }
    }
    return false;
  }

  function foodAtCell(x, y) {
    for (var i = 0; i < state.foods.length; i++) {
      if (state.foods[i].x === x && state.foods[i].y === y) return i;
    }
    return -1;
  }

  function hasBlock(x, y) {
    for (var i = 0; i < state.blocks.length; i++) {
      if (state.blocks[i].x === x && state.blocks[i].y === y) return true;
    }
    return false;
  }

  function holeAt(x, y) {
    for (var i = 0; i < state.holes.length; i++) {
      if (state.holes[i].x === x && state.holes[i].y === y) return state.holes[i];
    }
    return null;
  }

  function hasHole(x, y) {
    return !!holeAt(x, y);
  }

  function partnerHole(hole) {
    if (!hole) return null;
    for (var i = 0; i < state.holes.length; i++) {
      var other = state.holes[i];
      if (other !== hole && other.pair === hole.pair) return other;
    }
    return null;
  }

  function isHazard(x, y) {
    return hasBlock(x, y) || hasHole(x, y);
  }

  function cellFree(x, y) {
    return !occupied(x, y) && !isHazard(x, y) && foodAtCell(x, y) === -1;
  }

  function spawnFoodWave() {
    var free = [];
    for (var y = 0; y < state.rows; y++) {
      for (var x = 0; x < state.cols; x++) {
        if (cellFree(x, y)) free.push({ x: x, y: y });
      }
    }

    if (free.length === 0) {
      finish(true);
      return;
    }

    var count = 1 + Math.floor(Math.random() * MEAT_MAX);
    if (count > free.length) count = free.length;

    state.foods = [];
    for (var n = 0; n < count; n++) {
      var pick = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      state.foods.push({ x: pick.x, y: pick.y, at: state.pulse + n * 45 });
    }
  }

  function hazardFreeCells() {
    var free = [];
    var head = state.snake[0];

    for (var y = 0; y < state.rows; y++) {
      for (var x = 0; x < state.cols; x++) {
        if (!cellFree(x, y)) continue;
        if (head && Math.abs(x - head.x) + Math.abs(y - head.y) < 4) continue;
        free.push({ x: x, y: y });
      }
    }

    return free;
  }

  function addHazardCells(list, count, max) {
    if (list.length >= max) return;
    count = Math.min(count, max - list.length);

    for (var n = 0; n < count; n++) {
      var free = hazardFreeCells();
      if (!free.length) return;
      list.push(free[Math.floor(Math.random() * free.length)]);
    }
  }

  function addHolePair() {
    if (state.holes.length + 2 > MAX_HOLES) return;

    var free = hazardFreeCells();
    if (free.length < 2) return;

    var a = free.splice(Math.floor(Math.random() * free.length), 1)[0];
    var b = free.splice(Math.floor(Math.random() * free.length), 1)[0];
    var pair = state.nextHolePair++;

    state.holes.push(
      { x: a.x, y: a.y, pair: pair },
      { x: b.x, y: b.y, pair: pair }
    );
  }

  function addHazards() {
    addHazardCells(state.blocks, 1, MAX_BLOCKS);
    if (state.level % 3 === 0) addHazardCells(state.blocks, 1, MAX_BLOCKS);
    addHolePair();
  }

  function portalJump(entry, exit) {
    var cell = cellSize();
    var palette = ['#a78bfa', '#7dd3fc', '#e0e7ff'];

    burst((entry.x + 0.5) * cell, (entry.y + 0.5) * cell, 10, palette, 125);
    burst((exit.x + 0.5) * cell, (exit.y + 0.5) * cell, 12, palette, 145);

    sound.portal();
    buzz(12);
    state.shake = Math.max(state.shake, 0.16);
  }

  function eat(index) {
    var food = state.foods[index];
    if (!food) return;

    state.foods.splice(index, 1);

    var cell = cellSize();
    var c = { x: (food.x + 0.5) * cell, y: (food.y + 0.5) * cell };
    var gain = BASE_POINTS + (state.level - 1) * 2;
    var targetBefore = cpuTargetCount();

    state.score += gain;
    state.foodEaten++;

    if (state.score > state.best) {
      state.best = state.score;
      state.newBest = true;
      localStorage.setItem('snake.best', String(state.best));
    }

    var nextLevel = 1 + Math.floor(state.foodEaten / LEVEL_EVERY);
    if (nextLevel > state.level) {
      state.level = nextLevel;
      sound.levelUp();
      addFloater(state.viewW / 2, state.viewH / 2 - cell, 'LEVEL ' + state.level, '#7dd3fc', cell);

      if (state.level >= WIN_LEVEL) {
        finish(true, 'level');
        return;
      }

      addHazards();

      var targetAfter = cpuTargetCount();
      if (state.level === HUNT_LEVEL) {
        if (targetAfter > targetBefore) state.aiRespawnAt = state.pulse + AI_WARN_DELAY;
        announce('TAIL HUNT ON \u00b7 CPUS BITE BACK', 'warn');
        var huntTail = playerTailCell();
        if (huntTail) {
          var fx = (huntTail.x + 0.5) * cell;
          var fy = (huntTail.y + 0.5) * cell - cell * 0.7;
          if (state.viewW) fx = clamp(fx, cell * 2.4, state.viewW - cell * 2.4);
          if (state.viewH) fy = clamp(fy, cell * 0.9, state.viewH - cell * 0.5);
          addFloater(fx, fy, 'TAIL HUNT!', '#ff9db0', cell * 0.6);
        }
        buzz(45);
      } else if (targetAfter > targetBefore) {
        state.aiRespawnAt = state.pulse + AI_WARN_DELAY;
        announce(targetAfter > 1 ? 'CPU x' + targetAfter + ' INCOMING' : 'CPU INCOMING', 'warn');
        buzz(24);
      }
    }

    sound.eat();
    burst(c.x, c.y, 14, ['#86ffc4', '#4ade80', '#ffd166'], 140);
    addFloater(c.x, c.y - cell * 0.3, '+' + gain, '#d9ffe8', cell * 0.55);

    if (state.foods.length === 0) spawnFoodWave();
    updateHud();
  }

  function step() {
    state.prevSnake = state.snake.map(function (c) { return { x: c.x, y: c.y }; });
    if (state.queue.length) state.dir = state.queue.shift();

    var head = {
      x: state.snake[0].x + state.dir.x,
      y: state.snake[0].y + state.dir.y
    };

    if (state.wrap) {
      head.x = (head.x + state.cols) % state.cols;
      head.y = (head.y + state.rows) % state.rows;
    } else if (head.x < 0 || head.y < 0 || head.x >= state.cols || head.y >= state.rows) {
      finish(false, 'wall');
      return;
    }

    if (hasBlock(head.x, head.y)) {
      finish(false, 'block');
      return;
    }

    var entry = holeAt(head.x, head.y);
    if (entry) {
      var exit = partnerHole(entry);
      if (exit) {
        var from = { x: head.x, y: head.y };
        head.x = exit.x;
        head.y = exit.y;
        portalJump(from, head);
      }
    }

    var eatIndex = foodAtCell(head.x, head.y);
    var eating = eatIndex >= 0;
    var body = eating ? state.snake : state.snake.slice(0, -1);

    for (var i = 0; i < body.length; i++) {
      if (body[i].x === head.x && body[i].y === head.y) {
        finish(false, 'self');
        return;
      }
    }

    // Rival combat: body contact bites, head contact is a length duel.
    if (state.ais.length) {
      var rivals = state.ais.slice();

      for (var r = 0; r < rivals.length; r++) {
        var cpu = rivals[r];
        if (state.ais.indexOf(cpu) === -1) continue;

        var aiHit = -1;
        for (var a = 0; a < cpu.snake.length; a++) {
          if (cpu.snake[a].x === head.x && cpu.snake[a].y === head.y) {
            aiHit = a;
            break;
          }
        }

        if (aiHit === 0) {
          if (state.snake.length >= cpu.snake.length) {
            endAI(cpu, 'DUEL WON  +100', 100, true);
            announce('DUEL WON!', 'win');
            sound.duel();
            buzz(35);
          } else {
            finish(false, 'cpu');
            return;
          }
        } else if (aiHit > 0) {
          biteAI(cpu, aiHit);
        }
      }
    }

    state.snake.unshift(head);

    if (eating) eat(eatIndex);
    else state.snake.pop();
  }

  function finish(won, cause) {
    state.phase = 'over';
    state.acc = stepMs(); // settle smooth motion on the final cell
    state.shake = won ? 0.55 : 1;
    state.flash = won ? 0.35 : 1;

    var cell = cellSize();
    var head = state.snake[0];
    if (head) {
      burst(
        (head.x + 0.5) * cell,
        (head.y + 0.5) * cell,
        won ? 32 : 24,
        won ? ['#7dd3fc', '#86ffc4', '#ffffff'] : ['#ff5f6d', '#ffb3ba', '#ffffff'],
        200
      );
    }

    if (won) sound.win();
    else sound.over();

    buzz(won ? 25 : 50);
    updateHud();
    showGameOver(won, cause);
  }

  /* ---------------- Rival CPU ---------------- */

  function cpuTargetCount() {
    if (state.level < AI_LEVEL) return 0;
    return Math.min(AI_MAX, 1 + Math.floor((state.level - AI_LEVEL) / 2));
  }

  function rgbCss(c) {
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  function pickCpuStyle() {
    var available = [];
    for (var i = 0; i < CPU_STYLES.length; i++) {
      var used = false;
      for (var a = 0; a < state.ais.length; a++) {
        if (state.ais[a].style === CPU_STYLES[i]) {
          used = true;
          break;
        }
      }
      if (!used) available.push(CPU_STYLES[i]);
    }

    var pool = available.length ? available : CPU_STYLES;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnAI() {
    var spot = findAiSpot();
    if (!spot) return false;

    var cells = [
      { x: spot.x, y: spot.y },
      { x: spot.x - 1, y: spot.y },
      { x: spot.x - 2, y: spot.y }
    ];

    var ai = {
      snake: cells,
      prevSnake: cells.map(function (c) { return { x: c.x, y: c.y }; }),
      dir: { x: 1, y: 0 },
      acc: 0,
      hunting: false,
      style: pickCpuStyle()
    };

    state.ais.push(ai);

    ui.aiBadge.hidden = false;
    updateAiHud();

    var cell = cellSize();
    addFloater(
      (spot.x + 0.5) * cell,
      (spot.y + 0.5) * cell - cell * 0.55,
      'CPU ' + ai.style.name.toUpperCase(),
      rgbCss(ai.style.head),
      cell * 0.6
    );
    announce(state.ais.length > 1 ? 'CPU x' + state.ais.length + ' ONLINE' : 'CPU ONLINE', 'warn');
    sound.aiJoin();
    buzz(30);
    return true;
  }

  function findAiSpot() {
    var head = state.snake[0];
    var fallback = null;

    for (var attempt = 0; attempt < 400; attempt++) {
      var x = 2 + Math.floor(Math.random() * (state.cols - 3));
      var y = Math.floor(Math.random() * state.rows);

      if (!aiCellFree(x, y) || !aiCellFree(x - 1, y) || !aiCellFree(x - 2, y)) continue;

      var spot = { x: x, y: y };
      if (Math.abs(x - head.x) + Math.abs(y - head.y) >= 8) return spot;
      if (!fallback) fallback = spot;
    }

    return fallback;
  }

  function aiCellFree(x, y) {
    return cellFree(x, y);
  }

  function aiBlockedMap(self, openCells) {
    var cols = state.cols;
    var blocked = new Uint8Array(cols * state.rows);
    var i;

    for (i = 0; i < state.snake.length; i++) {
      blocked[state.snake[i].y * cols + state.snake[i].x] = 1;
    }

    for (i = 0; i < state.blocks.length; i++) {
      blocked[state.blocks[i].y * cols + state.blocks[i].x] = 1;
    }

    for (i = 0; i < state.holes.length; i++) {
      blocked[state.holes[i].y * cols + state.holes[i].x] = 1;
    }

    // Each snake's tail moves away this tick, so leave the last cell open.
    for (var a = 0; a < state.ais.length; a++) {
      var snake = state.ais[a].snake;
      var limit = snake.length - 1;
      for (i = 0; i < limit; i++) {
        blocked[snake[i].y * cols + snake[i].x] = 1;
      }
    }

    // Never plan a path through our own head cell.
    var own = self.snake[0];
    blocked[own.y * cols + own.x] = 1;

    // A hunting CPU may step onto the tail it is chasing.
    if (openCells && openCells.length) {
      for (i = 0; i < openCells.length; i++) {
        if (typeof openCells[i] === 'number' && openCells[i] >= 0) {
          blocked[openCells[i]] = 0;
        }
      }
    }

    return blocked;
  }

  function nearestFood(ai) {
    var head = ai.snake[0];
    var best = null;
    var bestD = Infinity;

    for (var i = 0; i < state.foods.length; i++) {
      var food = state.foods[i];
      var dx = Math.abs(food.x - head.x);
      var dy = Math.abs(food.y - head.y);
      if (state.wrap) {
        dx = Math.min(dx, state.cols - dx);
        dy = Math.min(dy, state.rows - dy);
      }
      var d = dx + dy;
      if (d < bestD) {
        bestD = d;
        best = food;
      }
    }

    return best;
  }

  // One CPU at a time is assigned to chase the player's tail.
  function huntLeader() {
    if (!huntActive()) return null;

    var tail = playerTailCell();
    if (!tail) return null;

    var best = null;
    var bestD = Infinity;

    for (var i = 0; i < state.ais.length; i++) {
      var ai = state.ais[i];
      var head = ai.snake[0];
      var dx = Math.abs(head.x - tail.x);
      var dy = Math.abs(head.y - tail.y);
      if (state.wrap) {
        dx = Math.min(dx, state.cols - dx);
        dy = Math.min(dy, state.rows - dy);
      }
      var d = dx + dy;
      if (d < bestD) {
        bestD = d;
        best = ai;
      }
    }

    return best;
  }

  function aiChooseDir(ai) {
    var cols = state.cols;
    var rows = state.rows;
    var total = cols * rows;
    var head = ai.snake[0];
    var start = head.y * cols + head.x;

    var hunting = huntLeader() === ai;
    ai.hunting = hunting;

    var tail = playerTailCell();
    // Aim one segment ahead of the tail: the tail will move there next tick,
    // and letting the CPU step through the tail cell makes the bite land.
    var goalCell = hunting
      ? (state.snake.length > 1 ? state.snake[state.snake.length - 2] : tail)
      : nearestFood(ai);

    var openCells = [];
    if (hunting && tail && goalCell) {
      openCells.push(tail.y * cols + tail.x);
      openCells.push(goalCell.y * cols + goalCell.x);
    }

    var blocked = aiBlockedMap(ai, openCells);

    if (!goalCell) return aiSurviveDir(ai, blocked);

    var goal = goalCell.y * cols + goalCell.x;
    if (start === goal) return ai.dir;

    var seen = new Uint8Array(total);
    var first = new Int8Array(total);
    var queue = new Int32Array(total);
    var qh = 0;
    var qt = 0;

    seen[start] = 1;
    queue[qt++] = start;

    while (qh < qt) {
      var cur = queue[qh++];
      var cx = cur % cols;
      var cy = (cur - cx) / cols;

      for (var d = 0; d < 4; d++) {
        var nx = cx + DIRS[d].x;
        var ny = cy + DIRS[d].y;

        if (state.wrap) {
          nx = (nx + cols) % cols;
          ny = (ny + rows) % rows;
        } else if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) {
          continue;
        }

        var ni = ny * cols + nx;
        if (seen[ni] || blocked[ni]) continue;

        seen[ni] = 1;
        first[ni] = cur === start ? d : first[cur];

        if (ni === goal) {
          return { x: DIRS[first[ni]].x, y: DIRS[first[ni]].y };
        }

        queue[qt++] = ni;
      }
    }

    return aiSurviveDir(ai, blocked);
  }

  function aiSurviveDir(ai, blocked) {
    var head = ai.snake[0];
    var reverse = { x: -ai.dir.x, y: -ai.dir.y };
    var best = null;
    var bestArea = -1;

    for (var d = 0; d < 4; d++) {
      var dir = DIRS[d];
      if (dir.x === reverse.x && dir.y === reverse.y) continue;

      var nx = head.x + dir.x;
      var ny = head.y + dir.y;

      if (state.wrap) {
        nx = (nx + state.cols) % state.cols;
        ny = (ny + state.rows) % state.rows;
      } else if (nx < 0 || ny < 0 || nx >= state.cols || ny >= state.rows) {
        continue;
      }

      if (blocked[ny * state.cols + nx]) continue;

      var area = aiFloodArea(nx, ny, blocked);
      if (area > bestArea) {
        bestArea = area;
        best = dir;
      }
    }

    return best || ai.dir;
  }

  function aiFloodArea(sx, sy, blocked) {
    var cols = state.cols;
    var rows = state.rows;
    var total = cols * rows;
    var seen = new Uint8Array(total);
    var stack = [sy * cols + sx];
    var count = 0;
    seen[stack[0]] = 1;

    while (stack.length) {
      var cur = stack.pop();
      count++;
      var cx = cur % cols;
      var cy = (cur - cx) / cols;

      for (var d = 0; d < 4; d++) {
        var nx = cx + DIRS[d].x;
        var ny = cy + DIRS[d].y;

        if (state.wrap) {
          nx = (nx + cols) % cols;
          ny = (ny + rows) % rows;
        } else if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) {
          continue;
        }

        var ni = ny * cols + nx;
        if (seen[ni] || blocked[ni]) continue;
        seen[ni] = 1;
        stack.push(ni);
      }
    }

    return count;
  }

  function updateAI(dt) {
    if (!state.ais.length) return;

    var list = state.ais.slice();
    for (var i = 0; i < list.length; i++) {
      var ai = list[i];
      if (state.ais.indexOf(ai) === -1) continue;

      var ms = aiStepMs(ai);
      ai.acc += dt;

      var guard = 0;
      while (ai.acc >= ms && state.ais.indexOf(ai) !== -1 && state.phase === 'playing' && guard++ < 3) {
        ai.acc -= ms;
        aiStep(ai);
      }
    }
  }

  function aiStep(ai) {
    if (!ai || state.ais.indexOf(ai) === -1) return;

    ai.prevSnake = ai.snake.map(function (c) { return { x: c.x, y: c.y }; });
    ai.dir = aiChooseDir(ai);

    var head = {
      x: ai.snake[0].x + ai.dir.x,
      y: ai.snake[0].y + ai.dir.y
    };

    if (state.wrap) {
      head.x = (head.x + state.cols) % state.cols;
      head.y = (head.y + state.rows) % state.rows;
    } else if (head.x < 0 || head.y < 0 || head.x >= state.cols || head.y >= state.rows) {
      crashAI(ai, 'wall');
      return;
    }

    var entry = holeAt(head.x, head.y);
    if (entry) {
      var exit = partnerHole(entry);
      if (exit) {
        var from = { x: head.x, y: head.y };
        head.x = exit.x;
        head.y = exit.y;
        portalJump(from, head);
      }
    }

    if (hasBlock(head.x, head.y)) {
      crashAI(ai, 'hazard');
      return;
    }

    var i;
    var playerHit = -1;
    for (i = 0; i < state.snake.length; i++) {
      if (state.snake[i].x === head.x && state.snake[i].y === head.y) {
        playerHit = i;
        break;
      }
    }

    if (playerHit === 0) {
      if (ai.snake.length > state.snake.length) {
        finish(false, 'cpu');
      } else {
        endAI(ai, 'DUEL WON  +100', 100, true);
        announce('DUEL WON!', 'win');
        sound.duel();
        buzz(35);
      }
      return;
    }

    if (playerHit > 0) {
      if (!bitePlayer(ai, playerHit)) return;
    }

    for (var a = 0; a < state.ais.length; a++) {
      var other = state.ais[a];
      if (other === ai) continue;
      for (i = 0; i < other.snake.length; i++) {
        if (other.snake[i].x === head.x && other.snake[i].y === head.y) {
          crashAI(ai, 'cpu');
          return;
        }
      }
    }

    var eatIndex = foodAtCell(head.x, head.y);
    var eating = eatIndex >= 0;
    var limit = eating ? ai.snake.length : ai.snake.length - 1;

    for (i = 0; i < limit; i++) {
      if (ai.snake[i].x === head.x && ai.snake[i].y === head.y) {
        crashAI(ai, 'self');
        return;
      }
    }

    ai.snake.unshift(head);

    if (eating) {
      state.foods.splice(eatIndex, 1);
      state.aiScore += 10;
      updateAiHud();
      sound.aiEat();

      var cell = cellSize();
      var colors = [rgbCss(ai.style.head), rgbCss(ai.style.tail), '#e0fbff'];
      burst((head.x + 0.5) * cell, (head.y + 0.5) * cell, 10, colors, 130);
      addFloater(
        (head.x + 0.5) * cell,
        (head.y + 0.5) * cell - cell * 0.3,
        'CPU',
        rgbCss(ai.style.head),
        cell * 0.5
      );

      if (ai.snake.length > AI_MAX_LENGTH) ai.snake.pop();
      if (state.foods.length === 0) spawnFoodWave();
    } else {
      ai.snake.pop();
    }
  }

  function endAI(ai, message, reward, countKill) {
    if (!ai) return;

    var index = state.ais.indexOf(ai);
    if (index === -1) return;

    var cell = cellSize();
    var head = ai.snake[0];
    var colors = [rgbCss(ai.style.head), rgbCss(ai.style.tail), '#ffffff'];

    if (head) {
      burst(
        (head.x + 0.5) * cell,
        (head.y + 0.5) * cell,
        24,
        colors,
        200
      );
      addFloater(
        (head.x + 0.5) * cell,
        (head.y + 0.5) * cell - cell * 0.45,
        message,
        rgbCss(ai.style.head),
        cell * 0.6
      );
    }

    if (reward) award(reward);
    if (countKill) state.cpuKills++;

    state.ais.splice(index, 1);
    state.aiRespawnAt = state.pulse + AI_CRASH_DELAY;
    ui.aiBadge.hidden = state.ais.length === 0;
    updateAiHud();
    state.shake = Math.max(state.shake, 0.55);
  }

  function biteAI(ai, index) {
    if (!ai || state.ais.indexOf(ai) === -1) return;

    var cell = cellSize();
    var cut = ai.snake.slice(index);
    var target = cut[0];
    var removed = cut.length;
    var s;

    // Bite through the body: everything from the contact point back is severed.
    ai.snake.length = index;
    ai.prevSnake = ai.snake.map(function (c) { return { x: c.x, y: c.y }; });

    var cutColors = [rgbCss(ai.style.head), rgbCss(ai.style.tail), '#e0fbff'];
    for (s = 0; s < cut.length && s < 6; s++) {
      burst(
        (cut[s].x + 0.5) * cell,
        (cut[s].y + 0.5) * cell,
        4,
        cutColors,
        130
      );
    }

    if (ai.snake.length < 3) {
      endAI(ai, 'CPU DOWN  +100', 100, true);
      announce('CPU DOWN!', 'win');
      sound.bite();
      sound.aiCrash();
      buzz(40);
      return;
    }

    var pts = 20 + 10 * removed;
    award(pts);

    addFloater(
      (target.x + 0.5) * cell,
      (target.y + 0.5) * cell - cell * 0.35,
      'CHOMP +' + pts,
      rgbCss(ai.style.head),
      cell * 0.55
    );
    announce('CHOMP!', 'hit');
    sound.bite();
    buzz(20);
    updateAiHud();
    state.shake = Math.max(state.shake, 0.35);
  }

  function bitePlayer(ai, index) {
    var cell = cellSize();
    var cut = state.snake.slice(index);
    var target = cut[0];
    var removed = cut.length;
    var s;

    // The CPU eats your tail: everything from the contact point back is gone.
    state.snake.length = index;

    for (s = 0; s < cut.length && s < 6; s++) {
      burst(
        (cut[s].x + 0.5) * cell,
        (cut[s].y + 0.5) * cell,
        5,
        ['#86ffc4', '#4ade80', '#ffd166', '#ff5f6d'],
        140
      );
    }

    state.aiScore += 10 * removed;
    state.tailsLost++;
    state.huntCooldownUntil = state.pulse + HUNT_COOLDOWN;
    ai.hunting = false;
    state.flash = Math.max(state.flash, 0.55);
    updateAiHud();
    updateHud();

    addFloater(
      (target.x + 0.5) * cell,
      (target.y + 0.5) * cell - cell * 0.35,
      'TAIL -' + removed,
      '#ffb3ba',
      cell * 0.55
    );

    state.shake = Math.max(state.shake, 0.4);
    sound.bite();

    if (state.snake.length < 3) {
      announce('TAIL EATEN!', 'hit');
      buzz(40);
      finish(false, 'tail');
      return false;
    }

    announce('CPU ATE YOUR TAIL!', 'hit');
    buzz(26);
    return true;
  }

  function crashAI(ai, reason) {
    if (!ai || state.ais.indexOf(ai) === -1) return;

    endAI(ai, reason === 'hazard' ? 'CPU CRASH' : 'CPU DOWN', 0, false);
    announce('CPU DOWN', 'win');
    sound.aiCrash();
  }

  /* ---------------- Effects ---------------- */

  function burst(x, y, count, palette, speed) {
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * TAU;
      var sp = speed * (0.35 + Math.random());
      var life = 460 + Math.random() * 400;
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * sp,
        vy: Math.sin(angle) * sp,
        life: life,
        maxLife: life,
        size: 2 + Math.random() * 2.8,
        color: palette[(Math.random() * palette.length) | 0]
      });
    }
  }

  function addFloater(x, y, text, color, size) {
    state.floaters.push({
      x: x,
      y: y,
      text: text,
      color: color,
      size: size,
      life: 900,
      maxLife: 900
    });
  }

  function updateEffects(dt) {
    var i;

    for (i = state.particles.length - 1; i >= 0; i--) {
      var p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      p.vx *= 0.975;
      p.vy = p.vy * 0.975 + 60 * dt / 1000;
    }

    for (i = state.floaters.length - 1; i >= 0; i--) {
      var f = state.floaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        state.floaters.splice(i, 1);
        continue;
      }
      f.y -= 34 * dt / 1000;
    }

    state.shake = Math.max(0, state.shake - dt / 320);
    state.flash = Math.max(0, state.flash - dt / 700);
  }

  /* ---------------- Rendering ---------------- */

  function render() {
    var cell = state.cell;
    var viewW = state.viewW;
    var viewH = state.viewH;
    if (!cell || !viewW || !viewH) return;

    var t = clamp(state.acc / stepMs(), 0, 1);

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    drawBoard(cell);

    ctx.save();
    if (state.shake > 0) {
      var amp = state.shake * cell * 0.85;
      ctx.translate((Math.random() * 2 - 1) * amp, (Math.random() * 2 - 1) * amp);
    }

    drawHazards(cell);
    drawFood(cell);
    drawHuntTarget(cell);

    for (var a = 0; a < state.ais.length; a++) {
      var ai = state.ais[a];
      var aiT = clamp(ai.acc / aiStepMs(ai), 0, 1);
      drawSnake(ai.snake, ai.prevSnake, ai.style, cell, aiT, ai.dir, ai.hunting);
    }

    drawSnake(state.snake, state.prevSnake, PLAYER_STYLE, cell, t, state.dir, false);

    drawParticles();
    drawFloaters();
    ctx.restore();

    if (huntActive()) drawHuntFrame(viewW, viewH);
    if (state.flash > 0) drawFlash(viewW, viewH);
  }

  function drawHuntFrame(viewW, viewH) {
    var beat = 0.5 + 0.5 * Math.sin(state.pulse / 260);
    ctx.strokeStyle = 'rgba(255, 92, 112, ' + (0.16 + beat * 0.2) + ')';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, viewW - 4, viewH - 4);
  }

  function drawBoard(cell) {
    var x, y;

    ctx.fillStyle = 'rgba(148, 178, 255, 0.028)';
    for (y = 0; y < state.rows; y++) {
      for (x = 0; x < state.cols; x++) {
        if ((x + y) % 2) ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }

    ctx.strokeStyle = 'rgba(148, 178, 255, 0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (x = 1; x < state.cols; x++) {
      ctx.moveTo(Math.round(x * cell) + 0.5, 0);
      ctx.lineTo(Math.round(x * cell) + 0.5, cell * state.rows);
    }
    for (y = 1; y < state.rows; y++) {
      ctx.moveTo(0, Math.round(y * cell) + 0.5);
      ctx.lineTo(cell * state.cols, Math.round(y * cell) + 0.5);
    }
    ctx.stroke();
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawHazards(cell) {
    var i;
    var beat = 0.5 + 0.5 * Math.sin(state.pulse / 420);

    for (i = 0; i < state.holes.length; i++) {
      var hole = state.holes[i];
      var hx = (hole.x + 0.5) * cell;
      var hy = (hole.y + 0.5) * cell;
      var hr = cell * 0.42;
      var tone = PORTAL_STYLES[(hole.pair - 1) % PORTAL_STYLES.length];

      var halo = ctx.createRadialGradient(hx, hy, hr * 0.15, hx, hy, hr * 1.7);
      halo.addColorStop(0, 'rgba(2, 4, 10, 0.98)');
      halo.addColorStop(0.62, 'rgba(15, 23, 42, 0.95)');
      halo.addColorStop(1, 'rgba(' + tone + ', 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 1.7, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(state.pulse / 900 + hole.pair * 0.8);

      ctx.strokeStyle = 'rgba(' + tone + ', ' + (0.55 + beat * 0.35) + ')';
      ctx.lineWidth = Math.max(1, cell * 0.06);
      ctx.beginPath();
      ctx.arc(0, 0, hr, 0.15, Math.PI * 1.65);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(' + tone + ', 0.45)';
      ctx.lineWidth = Math.max(1, cell * 0.04);
      ctx.beginPath();
      ctx.arc(0, 0, hr * 0.68, Math.PI * 0.6, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 0.52, 0, TAU);
      ctx.fill();

      ctx.fillStyle = 'rgba(' + tone + ', 0.95)';
      ctx.font = '800 ' + Math.max(7, Math.round(cell * 0.34)) +
        'px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(hole.pair), hx, hy + cell * 0.01);
    }

    for (i = 0; i < state.blocks.length; i++) {
      var block = state.blocks[i];
      var pad = cell * 0.09;
      var bx = block.x * cell + pad;
      var by = block.y * cell + pad;
      var bw = cell - pad * 2;
      var bh = cell - pad * 2;
      var radius = cell * 0.16;

      var g = ctx.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0, '#5b7292');
      g.addColorStop(0.5, '#33425e');
      g.addColorStop(1, '#1d2942');

      roundedRect(bx, by, bw, bh, radius);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(174, 199, 235, 0.4)';
      ctx.lineWidth = Math.max(1, cell * 0.05);
      ctx.stroke();

      ctx.fillStyle = 'rgba(200, 225, 255, 0.26)';
      roundedRect(bx + bw * 0.16, by + bh * 0.14, bw * 0.68, bh * 0.22, radius * 0.55);
      ctx.fill();
    }
  }

  function drawHuntTarget(cell) {
    var leader = huntLeader();
    var tail = playerTailCell();
    if (!leader || !tail) return;

    var cx = (tail.x + 0.5) * cell;
    var cy = (tail.y + 0.5) * cell;
    var beat = 0.5 + 0.5 * Math.sin(state.pulse / 170);
    var r = cell * (0.46 + beat * 0.12);

    var halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.5);
    halo.addColorStop(0, 'rgba(255, 92, 112, 0)');
    halo.addColorStop(0.7, 'rgba(255, 92, 112, ' + (0.16 + beat * 0.14) + ')');
    halo.addColorStop(1, 'rgba(255, 92, 112, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.5, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.pulse / 520);
    ctx.strokeStyle = 'rgba(255, 120, 136, ' + (0.55 + beat * 0.4) + ')';
    ctx.lineWidth = Math.max(1.4, cell * 0.07);
    ctx.setLineDash([cell * 0.18, cell * 0.12]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(255, 150, 165, ' + (0.6 + beat * 0.35) + ')';
    ctx.lineWidth = Math.max(1, cell * 0.05);
    var tick = cell * 0.16;
    for (var i = 0; i < 4; i++) {
      var angle = i * Math.PI / 2;
      var inner = r + cell * 0.06;
      var outer = inner + tick;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.stroke();
    }
  }

  function drawFood(cell) {
    var beat = 1 + Math.sin(state.pulse / 300) * 0.06;

    for (var i = 0; i < state.foods.length; i++) {
      var food = state.foods[i];
      var age = state.pulse - food.at;
      var pop = age < 240 ? easeOutBack(clamp(age / 240, 0, 1)) : 1;
      if (pop <= 0.02) continue;

      var r = cell * 0.29 * pop * beat;
      var cx = (food.x + 0.5) * cell;
      var cy = (food.y + 0.5) * cell;

      var halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.6);
      halo.addColorStop(0, 'rgba(255, 95, 109, 0.34)');
      halo.addColorStop(1, 'rgba(255, 95, 109, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 2.6, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.shadowColor = 'rgba(255, 95, 109, 0.9)';
      ctx.shadowBlur = cell * 0.8;
      ctx.fillStyle = '#ff5f6d';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.32, cy - r * 0.36, r * 0.24, 0, TAU);
      ctx.fill();
    }
  }

  function snakePoints(snake, prevSnake, cell, t) {
    var n = snake.length;
    var pts = new Array(n);

    for (var i = 0; i < n; i++) {
      var cur = snake[i];
      var prev = prevSnake[i] || cur;

      if (Math.abs(cur.x - prev.x) > 1 || Math.abs(cur.y - prev.y) > 1) {
        pts[i] = { x: (cur.x + 0.5) * cell, y: (cur.y + 0.5) * cell };
      } else {
        pts[i] = {
          x: (prev.x + (cur.x - prev.x) * t + 0.5) * cell,
          y: (prev.y + (cur.y - prev.y) * t + 0.5) * cell
        };
      }
    }

    return pts;
  }

  function drawSnake(snake, prevSnake, style, cell, t, dir, danger) {
    var n = snake.length;
    if (!n) return;

    var pts = snakePoints(snake, prevSnake, cell, t);
    var maxGap = cell * 1.6;
    var i;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark outline for contrast against the board.
    for (i = n - 1; i >= 1; i--) {
      if (Math.abs(pts[i].x - pts[i - 1].x) > maxGap || Math.abs(pts[i].y - pts[i - 1].y) > maxGap) continue;
      var bt = i / Math.max(1, n - 1);
      ctx.strokeStyle = 'rgba(3, 8, 14, 0.6)';
      ctx.lineWidth = cell * (0.78 - 0.28 * bt) + Math.max(2, cell * 0.1);
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
      ctx.stroke();
    }

    // Gradient body.
    for (i = n - 1; i >= 1; i--) {
      if (Math.abs(pts[i].x - pts[i - 1].x) > maxGap || Math.abs(pts[i].y - pts[i - 1].y) > maxGap) continue;
      var bodyT = i / Math.max(1, n - 1);
      ctx.strokeStyle = lerpColor(style.head, style.tail, bodyT);
      ctx.lineWidth = cell * (0.78 - 0.28 * bodyT);
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
      ctx.stroke();
    }

    // Head glow.
    var head = pts[0];
    ctx.save();
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = cell * 0.9;
    ctx.fillStyle = lerpColor(style.head, [235, 255, 250], 0.28);
    ctx.beginPath();
    ctx.arc(head.x, head.y, cell * 0.42, 0, TAU);
    ctx.fill();
    ctx.restore();

    drawEyes(head, cell, snake, prevSnake, dir);

    if (danger) {
      var beat = 0.5 + 0.5 * Math.sin(state.pulse / 170);
      ctx.strokeStyle = 'rgba(255, 92, 112, ' + (0.55 + beat * 0.4) + ')';
      ctx.lineWidth = Math.max(1.6, cell * 0.08);
      ctx.beginPath();
      ctx.arc(head.x, head.y, cell * (0.5 + beat * 0.09), 0, TAU);
      ctx.stroke();
    }
  }

  function drawEyes(head, cell, snake, prevSnake, dir) {
    var prevHead = prevSnake[0] || snake[0];
    var mvx = snake[0].x - prevHead.x;
    var mvy = snake[0].y - prevHead.y;

    if (Math.abs(mvx) + Math.abs(mvy) !== 1) {
      mvx = dir.x;
      mvy = dir.y;
    }

    var px = -mvy;
    var py = mvx;
    var fwd = cell * 0.12;
    var side = cell * 0.165;
    var eyeR = cell * 0.11;
    var pupilR = cell * 0.052;

    for (var s = -1; s <= 1; s += 2) {
      var ex = head.x + mvx * fwd + px * side * s;
      var ey = head.y + mvy * fwd + py * side * s;

      ctx.fillStyle = '#f8fbff';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, TAU);
      ctx.fill();

      ctx.fillStyle = '#0b1220';
      ctx.beginPath();
      ctx.arc(ex + mvx * eyeR * 0.4, ey + mvy * eyeR * 0.4, pupilR, 0, TAU);
      ctx.fill();
    }
  }

  function drawParticles() {
    if (!state.particles.length) return;
    for (var i = 0; i < state.particles.length; i++) {
      var p = state.particles[i];
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters() {
    if (!state.floaters.length) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < state.floaters.length; i++) {
      var f = state.floaters[i];
      var a = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '800 ' + Math.round(f.size) + 'px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = f.color;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 6;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function drawFlash(viewW, viewH) {
    var cx = viewW / 2;
    var cy = viewH / 2;
    var g = ctx.createRadialGradient(cx, cy, Math.min(viewW, viewH) * 0.2, cx, cy, Math.max(viewW, viewH) * 0.75);
    g.addColorStop(0, 'rgba(255, 60, 80, 0)');
    g.addColorStop(1, 'rgba(255, 40, 60, ' + (0.42 * state.flash) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  /* ---------------- Sizing ---------------- */

  function resizeBoard() {
    var stage = document.querySelector('.stage');
    if (!stage || !stage.getBoundingClientRect) return;

    var rect = stage.getBoundingClientRect();
    var cell = Math.floor(Math.min(rect.width / state.cols, rect.height / state.rows));
    if (!cell || cell < 6) return;

    var w = cell * state.cols;
    var h = cell * state.rows;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.round(w * dpr);
    var ph = Math.round(h * dpr);

    if (state.cell !== cell || canvas.width !== pw || canvas.height !== ph) {
      state.cell = cell;
      state.viewW = w;
      state.viewH = h;
      state.dpr = dpr;

      canvas.width = pw;
      canvas.height = ph;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';

      render();
    }
  }

  /* ---------------- Main loop ---------------- */

  function frame(now) {
    var dt = state.last ? Math.min(90, now - state.last) : 0;
    state.last = now;
    state.pulse += dt;
    updateHuntHud();

    if (state.phase === 'playing') {
      var ms = stepMs();
      state.acc += dt;

      var guard = 0;
      while (state.acc >= ms && state.phase === 'playing' && guard++ < 3) {
        state.acc -= ms;
        step();
      }

      if (state.phase === 'playing') {
        if (state.level >= AI_LEVEL) {
          var target = cpuTargetCount();

          if (state.ais.length < target && state.pulse >= state.aiRespawnAt) {
            if (spawnAI()) {
              state.aiRespawnAt = state.pulse + AI_SPAWN_GAP;
            } else {
              state.aiRespawnAt = state.pulse + 900;
            }
          }
        }

        if (state.ais.length) updateAI(dt);
      }
    }

    updateEffects(dt);
    render();
    requestAnimationFrame(frame);
  }

  /* ---------------- Input ---------------- */

  var KEYS = {
    arrowup: [0, -1],
    arrowdown: [0, 1],
    arrowleft: [-1, 0],
    arrowright: [1, 0],
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0]
  };

  function turn(x, y) {
    if (state.phase !== 'playing') return;
    var last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
    if ((x === -last.x && y === -last.y) || (x === last.x && y === last.y)) return;
    if (state.queue.length >= 2) return;
    state.queue.push({ x: x, y: y });
  }

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    var key = e.key.toLowerCase();

    if (key === ' ' || key === 'spacebar') {
      if (tag === 'BUTTON') return; // let the focused button act
      e.preventDefault();
      if (state.phase === 'playing' || state.phase === 'paused') togglePause();
      else start();
      return;
    }

    if (key === 'enter') {
      if (tag === 'BUTTON') return;
      e.preventDefault();
      if (state.phase === 'paused') togglePause();
      else if (state.phase !== 'playing') start();
      return;
    }

    if (key === 'p') {
      e.preventDefault();
      togglePause();
      return;
    }

    if (key === 'r') {
      e.preventDefault();
      start();
      return;
    }

    if (key === 'm') {
      e.preventDefault();
      toggleMute();
      return;
    }

    var dir = KEYS[key];
    if (!dir) return;

    e.preventDefault();
    if (state.phase === 'menu' || state.phase === 'over') start();
    turn(dir[0], dir[1]);
  });

  /* ----- Pointer / swipe ----- */

  var touchStart = null;

  canvas.addEventListener('pointerdown', function (e) {
    touchStart = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointerup', function (e) {
    if (!touchStart) return;
    var dx = e.clientX - touchStart.x;
    var dy = e.clientY - touchStart.y;
    touchStart = null;

    if (Math.hypot(dx, dy) < 18 || state.phase !== 'playing') return;

    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0);
    else turn(0, dy > 0 ? 1 : -1);
  });

  canvas.addEventListener('pointercancel', function () {
    touchStart = null;
  });

  /* ----- Buttons ----- */

  var PAD_DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };

  var padButtons = document.querySelectorAll('.dpad button[data-dir]');

  function padMove(btn, ev) {
    var dir = PAD_DIRS[btn.dataset.dir];
    if (!dir) return;

    if (ev) {
      if (ev.preventDefault) ev.preventDefault();
      buzz(10);
    }

    if (state.phase === 'menu' || state.phase === 'over') start();
    if (state.phase === 'playing') turn(dir[0], dir[1]);
  }

  for (var pb = 0; pb < padButtons.length; pb++) {
    (function (btn) {
      // pointerdown gives an instant response on touch; duplicate turns are ignored.
      btn.addEventListener('pointerdown', function (e) { padMove(btn, e); });
      btn.addEventListener('click', function (e) { padMove(btn, e); });
    })(padButtons[pb]);
  }

  var diffButtons = document.querySelectorAll('[data-diff]');
  for (var db = 0; db < diffButtons.length; db++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        state.diff = btn.dataset.diff;
        localStorage.setItem('snake.diff', state.diff);
        syncSetup();
        updateMode();
      });
    })(diffButtons[db]);
  }

  ui.wrap.addEventListener('change', function () {
    state.wrap = ui.wrap.checked;
    localStorage.setItem('snake.wrap', state.wrap ? '1' : '0');
    updateMode();
  });

  ui.playBtn.addEventListener('click', function () {
    if (state.phase === 'paused') togglePause();
    else start();
  });

  ui.pause.addEventListener('click', function () {
    if (state.phase === 'playing' || state.phase === 'paused') togglePause();
    else start();
  });

  ui.padPause.addEventListener('click', function () {
    if (state.phase === 'playing' || state.phase === 'paused') togglePause();
    else start();
  });

  ui.restart.addEventListener('click', start);

  function toggleMute() {
    sound.muted = !sound.muted;
    localStorage.setItem('snake.muted', sound.muted ? '1' : '0');
    sound.sync();
    if (!sound.muted) {
      sound.unlock();
      sound.tone(700, 900, 0.06, 'triangle', 0.04);
    }
  }

  ui.sound.addEventListener('click', toggleMute);

  ui.full.addEventListener('click', function () {
    var doc = document;
    var el = document.documentElement;
    var isFull = doc.fullscreenElement || doc.webkitFullscreenElement;
    try {
      if (!isFull) {
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) req.call(el);
      } else {
        var exit = doc.exitFullscreen || doc.webkitExitFullscreen;
        if (exit) exit.call(doc);
      }
    } catch (err) {
      /* fullscreen may be blocked — ignore */
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.phase === 'playing') togglePause();
  });

  window.addEventListener('resize', resizeBoard);
  document.addEventListener('fullscreenchange', function () {
    setTimeout(resizeBoard, 80);
  });

  if (typeof window.ResizeObserver === 'function') {
    var stage = document.querySelector('.stage');
    if (stage) {
      new window.ResizeObserver(function () {
        resizeBoard();
      }).observe(stage);
    }
  }

  /* ---------------- Boot ---------------- */

  syncSetup();
  sound.sync();
  reset();
  state.phase = 'menu';
  updateHud();
  showMenu();
  resizeBoard();
  state.last = performance.now();
  requestAnimationFrame(frame);
})();
