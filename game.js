'use strict';

(() => {
  // ---------- setup ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimapCanvas');
  const mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

  let W = 0;
  let H = 0;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const WORLD = { w: 4200, h: 3000 };
  const PLAYER_MAX_HP = 100;
  const MEDKIT_HEAL = 35;
  const WAVE_INTERMISSION = 6;
  const CRAFT_COST = 3;
  const ATTACH_DURATION = 20;

  const ACHIEVEMENTS = {
    first_blood: { title: 'FIRST BLOOD', desc: 'Eliminate 25 infected.' },
    slayer: { title: 'DEADLIGHT SLAYER', desc: 'Eliminate 100 infected.' },
    lore_hunter: { title: 'LORE HUNTER', desc: 'Recover 6 or more survivor notes.' },
    abyss: { title: 'INTO THE ABYSS', desc: 'Explore both the Sewer System and Dark Cavern.' },
    grease_monkey: { title: 'GREASE MONKEY', desc: 'Attach your first part to the escape boat.' },
    wave_survivor: { title: 'WAVE SURVIVOR', desc: 'Survive to Wave 5.' },
    dawn_breaker: { title: 'DAWN BREAKER', desc: 'Repair, fuel, and escape Sector 4 by boat.' },
    eighth_page: { title: 'THE EIGHTH PAGE', desc: 'You witnessed The Tall Man in the Deadlight fog.' },
  };

  // ---------- Niko (OneShot) Sprites ----------
  let selectedCharacter = 'marcus';
  let selectedDifficulty = 'medium';

  const DIFFICULTIES = {
    easy: {
      label: 'EASY', short: 'EASY', aiLevel: 1,
      hpMult: 0.85, speedMult: 0.88, dmgMult: 0.8, abilityCdMult: 1.45,
    },
    medium: {
      label: 'MEDIUM', short: 'MED', aiLevel: 2,
      hpMult: 1.0, speedMult: 1.0, dmgMult: 1.0, abilityCdMult: 1.0,
    },
    hard: {
      label: 'HARD', short: 'HARD', aiLevel: 3,
      hpMult: 1.2, speedMult: 1.12, dmgMult: 1.2, abilityCdMult: 0.72,
    },
  };

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDifficulty = btn.dataset.diff || 'medium';
    });
  });
  const NIKO_DIRS = ['abajo', 'arriba', 'derecha', 'izquierda'];
  const NIKO_FRAMES = ['1_reposo', '2_paso', '3_reposo', '4_paso'];
  const nikoSprites = {};
  for (const d of NIKO_DIRS) {
    nikoSprites[d] = NIKO_FRAMES.map((f) => {
      const img = new Image();
      img.src = `Sprites/caminar_${d}_${f}.png`;
      return img;
    });
  }

  document.querySelectorAll('.char-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.char-card').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedCharacter = btn.dataset.char || 'marcus';
      const tag = document.querySelector('.backstory-tag');
      const body = document.querySelector('.backstory p');
      const quote = document.querySelector('.backstory-quote');
      if (tag && body) {
        if (selectedCharacter === 'niko') {
          tag.textContent = 'DOSSIER // NIKO — THE LOST TRAVELER';
          body.textContent =
            'Pulled from a dying world of phosphor skies and endless night, Niko awoke in the ashes of Sector 4 clutching only a worn scarf, a cat-eared hat, and the memory of a sun they tried to save. Unlike the soldiers and engineers of this district, Niko is no trained fighter—yet something in the Deadlight fog recognizes them, and the infected hunt them relentlessly. Guided by quiet courage and the hope of returning to their mother’s village, Niko must brave the ruins, sewers, and caverns until dawn.';
          if (quote) quote.textContent = '"I just want to see the sun again—and find the way back home."';
        } else {
          tag.textContent = 'DOSSIER // MARCUS VANCE — SUBSTATION ENGINEER';
          body.textContent =
            'When the Deadlight blackout melted Sector 4’s transformers and the quarantine perimeter collapsed, Marcus refused the evac order to keep the emergency beacons alive. Left behind when the last convoy pulled out, he knows every alley, manhole, and fuse box in the district. Armed with scavenged hardware and stubborn grit, he intends to hold the grid until dawn—and uncover what Dr. Rostova found beneath the ruins.';
          if (quote) quote.textContent = '"If the beacons go dark, nobody left in Sector 4 makes it out."';
        }
      }
    });
  });

  const WEAPONS = {
    pistol: {
      name: 'Pistol', dmg: 24, rate: 0.25, magSize: 12, spread: 0.035, pellets: 1,
      speed: 1050, auto: false, reload: 0.9, crateAmmo: 18, reserveStart: 48,
      color: '#e8eef7', shape: 'pistol', special: false,
    },
    shotgun: {
      name: 'Shotgun', dmg: 14, rate: 0.8, magSize: 6, spread: 0.2, pellets: 7,
      speed: 820, auto: false, reload: 1.1, crateAmmo: 6, reserveStart: 24,
      color: '#ffe966', shape: 'shotgun', special: false,
    },
    rifle: {
      name: 'Rifle', dmg: 34, rate: 0.14, magSize: 20, spread: 0.018, pellets: 1,
      speed: 1080, auto: true, reload: 1.3, crateAmmo: 25, reserveStart: 60,
      color: '#9be564', shape: 'rifle', special: false,
    },
    smg: {
      name: 'SMG', dmg: 17, rate: 0.075, magSize: 30, spread: 0.05, pellets: 1,
      speed: 980, auto: true, reload: 1.0, crateAmmo: 30, reserveStart: 90,
      color: '#6ce5ff', shape: 'smg', special: true,
    },
    sniper: {
      name: 'Sniper', dmg: 110, rate: 0.85, magSize: 6, spread: 0.004, pellets: 1,
      speed: 1550, auto: false, reload: 1.5, crateAmmo: 6, reserveStart: 18,
      color: '#ff9fe5', shape: 'sniper', special: true, pierce: true,
    },
    grenade: {
      name: 'Grenade', dmg: 120, rate: 1.1, magSize: 4, spread: 0.03, pellets: 1,
      speed: 560, auto: false, reload: 1.6, crateAmmo: 2, reserveStart: 8,
      color: '#ff8a47', shape: 'grenade', special: true, explosive: true,
    },
  };

  const GUN_SHAPES = {
    pistol: { len: 15, thick: 5, stock: 0 },
    shotgun: { len: 24, thick: 6, stock: 6 },
    rifle: { len: 28, thick: 5, stock: 9 },
    smg: { len: 20, thick: 6, stock: 6 },
    sniper: { len: 34, thick: 4, stock: 11 },
    grenade: { len: 20, thick: 9, stock: 6 },
  };

  const ZOMBIE_ATLAS = {
    cell: 64,
    dirs: ['abajo', 'izquierda', 'derecha', 'arriba'],
    anims: {
      idle: { idx: 0, frames: 4 },
      walk: { idx: 1, frames: 6 },
      attack: { idx: 2, frames: 5 },
      hit: { idx: 3, frames: 1 },
      death: { idx: 4, frames: 7 },
    },
  };

  const ZOMBIE_SHEETS = {};
  for (const key of ['comun', 'corredor', 'tanque', 'escupidor', 'rastrero', 'soldado']) {
    const img = new Image();
    img.src = `zombies/zombie_${key}_sheet.png`;
    ZOMBIE_SHEETS[key] = img;
  }

  const ZOMBIE_TYPES = {
    common: {
      name: 'Common', sheet: 'comun', special: false,
      r: 15, hp: 60, speed: 72, dmg: 12, score: 15, drawSize: 54,
      barColor: '#d94848',
    },
    runner: {
      name: 'Runner', sheet: 'corredor', special: true,
      r: 13, hp: 38, speed: 132, dmg: 11, score: 25, drawSize: 52,
      barColor: '#ff5247',
    },
    tank: {
      name: 'Tank', sheet: 'tanque', special: true,
      r: 22, hp: 230, speed: 46, dmg: 24, score: 65, drawSize: 68,
      barColor: '#ffb447',
    },
    spitter: {
      name: 'Spitter', sheet: 'escupidor', special: true,
      r: 14, hp: 54, speed: 74, dmg: 10, score: 40, drawSize: 54,
      barColor: '#9eff47',
    },
    crawler: {
      name: 'Crawler', sheet: 'rastrero', special: true,
      r: 11, hp: 46, speed: 108, dmg: 10, score: 35, drawSize: 48,
      barColor: '#d28aff',
    },
    soldier: {
      name: 'Soldier', sheet: 'soldado', special: true,
      r: 17, hp: 155, speed: 62, dmg: 16, score: 55, drawSize: 58,
      barColor: '#59d2ff',
    },
  };

  const LORE_NOTES = [
    {
      id: 'n1', zone: 'surface', x: 1715, y: 610, tag: 'MARCUS VANCE — SUBSTATION LOG #1',
      title: 'The Blackout',
      body: '02:14 AM. The Sector-4 grid didn’t just trip—something burned through the transformers from the inside. Elena called from the Clinic saying patients started convulsing before the backup generators even kicked in.\n\nCheck the houses for scrap, and watch the doors.',
    },
    {
      id: 'n2', zone: 'surface', x: 835, y: 635, tag: 'RESIDENT JOURNAL — R. KOWALSKI',
      title: 'Barricaded',
      body: 'We nailed planks over the windows when the sirens stopped. They don’t climb through the glass, thank God—only through the doors.\n\nKeep the doors shut if you’re cornered. It won’t hold the big ones forever, but it buys you seconds to reload.',
    },
    {
      id: 'n3', zone: 'surface', x: 1745, y: 1320, tag: 'DR. ELENA ROSTOVA — CLINIC MEMO',
      title: 'Mutation Stages',
      body: 'Day 3 of quarantine. Beyond Runners, Spitters, and Bloaters, we’ve cataloged Shadow Stalkers that phase through fog, Screamers whose shrieks slow prey, and Riot Juggernauts in Kevlar.\n\nI’m heading toward the North-East Train Station.',
    },
    {
      id: 'n4', zone: 'surface', x: 2920, y: 345, tag: 'SGT. MILLER — EVAC DISPATCH',
      title: 'Platform 2 Disaster',
      body: 'The 04:00 train never made it past the bend. Something tall stood on the tracks in the fog—no face, just a dark suit and shadows stretching like branches.\n\nThe station is completely overrun now. Do NOT go into the woods.',
    },
    {
      id: 'n5', zone: 'surface', x: 3120, y: 515, tag: 'PASSENGER SCRAP — TRAIN CAR 3',
      title: 'Static on the Radio',
      body: 'Every time that tall figure gets close, my radio fills with white noise and my vision tears at the edges.\n\nPeople are leaving drawn pages on the trees in the North-West forest. If you look right at him, he’s already behind you.',
    },
    {
      id: 'n6', zone: 'surface', x: 430, y: 290, tag: 'TORN PAGE // NORTH-WEST WOODS',
      title: 'NO EYES — ALWAYS WATCHES',
      body: '[The paper is damp and smeared with ash. A crude circle with an X (⦻) is scratched into the bark nearby.]\n\n"HE DOESN’T WALK WITH THE HORDE. THE ZOMBIES AVOID THE TREES WHERE HE STANDS. DON’T LOOK AT HIM FOR TOO LONG."',
    },
    {
      id: 'n7', zone: 'surface', x: 650, y: 920, tag: 'EVAC BUS #14 — DRIVER LOG',
      title: 'Gridlock on Main',
      body: 'Buses stalled at the intersection when the streetlamps blew out. We tried to push through to the Military Checkpoint in the South-West, but the horde poured out of the alleys.\n\nLook for the glowing door markers on every house.',
    },
    {
      id: 'n8', zone: 'sewer', x: 540, y: 420, tag: 'CITY WORKER — SEWER LOG',
      title: 'What’s Below Sector 4',
      body: 'The runoff down here turned neon green after the Clinic incident. Spitters, Bloaters, and Stalkers nest near the central canal.\n\nThe tunnels connect the Crossroads, Clinic, and Train Station—stay sharp down here.',
    },
    {
      id: 'n9', zone: 'sewer', x: 1320, y: 820, tag: 'DR. ELENA ROSTOVA — FINAL NOTE',
      title: 'Into the Dark',
      body: 'Miller didn’t make it off the platform. I slipped down the manhole to reach the substation.\n\nThe emergency lights down here keep flickering red, and I swear I hear footsteps behind me even when the tunnels are empty.',
    },
    {
      id: 'n10', zone: 'surface', x: 460, y: 2060, tag: 'CHECKPOINT COMMANDER — OUTPOST BRAVO',
      title: 'Last Stand at Checkpoint',
      body: 'We held the South-West Military Checkpoint until our heavy ammo ran dry. Left spare crates by the sandbags.\n\nIf a small kid with a scarf and cat-hat wanders through Sector 4... protect them at all costs.',
    },
    {
      id: 'n11', zone: 'cave', x: 420, y: 310, tag: 'MINER FOREMAN — DEEP SHAFT LOG',
      title: 'Something Beneath Sector 4',
      body: 'We broke into the lower cavern three days before the blackout. The rock down here isn’t empty—there are old carvings on the stone and red crystals that hum when the lights go out.\n\nHalf the crew started hearing voices in the dark. We sealed the carts and ran.',
    },
    {
      id: 'n12', zone: 'cave', x: 1380, y: 920, tag: 'BLOODSTAINED SCRAP // RITUAL CHAMBER',
      title: 'Do Not Extinguish the Flares',
      body: 'The infected followed us down the mine shaft, and worse things woke up in the deeper tunnels. Stalkers hide just outside your flashlight beam.\n\nIf you hear a scream echo off the cavern walls, keep moving—and don’t look at the tall shadow near the altar.',
    },
  ];

  let game = {
    mode: 'menu',
    wave: 0,
    waveState: 'intermission',
    intermission: WAVE_INTERMISSION,
    zombies: [],
    spawnQueue: [],
    spawnTimer: 0,
    time: 0,
    camera: { x: 0, y: 0 },
    player: null,
    bullets: [],
    acidProjectiles: [],
    particles: [],
    deathAnims: [],
    decals: [],
    pickups: [],
    obstacles: [],
    walls: [],
    doors: [],
    houses: [],
    hazards: [],
    shockwaves: [],
    lights: [],
    roads: [],
    railroad: null,
    trainCars: [],
    station: null,
    manholes: [],
    sewer: null,
    caveEntrances: [],
    cave: null,
    water: null,
    dock: null,
    boat: null,
    gasStation: null,
    escapeItems: [],
    escapeSeq: null,
    visitedSewer: false,
    visitedCave: false,
    achievements: [],
    achQueue: [],
    notes: [],
    slender: null,
    slenderCooldown: 12,
    slenderFound: false,
    staticTimer: 0,
    achToastTimer: 0,
    ash: [],
    fog: [],
    texts: [],
    kills: 0,
    score: 0,
    ammoHintCd: 0,
    msg: { text: '', timer: 0, dur: 0, color: '#ffd27a' },
    shake: 0,
    flash: 0,
  };

  const keys = new Set();
  const mouse = { x: W / 2, y: H / 2, down: false };

  function rnd(min, max) {
    if (max === undefined) { max = min; min = 0; }
    return Math.random() * (max - min) + min;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  const reserveMax = (key) => (WEAPONS[key] ? WEAPONS[key].reserveStart : 0);

  // ---------- input ----------
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
    }
    keys.add(k);

    if (e.repeat) return;

    if (game.mode === 'reading') {
      if (k === 'e' || k === 'escape' || k === 'enter') closeNoteModal();
      return;
    }

    if (k === 'p') {
      if (game.mode === 'playing' || game.mode === 'paused') togglePause();
      return;
    }

    if (k === 'm') {
      const on = music.toggleMute();
      showMsg(on ? 'MUSIC ON' : 'MUSIC OFF', 1.4);
      return;
    }

    if (k === 'enter') {
      if (game.mode === 'menu' || game.mode === 'gameover') startGame();
      return;
    }

    if (game.mode !== 'playing') return;

    if (k === 'e') {
      interact();
      return;
    }

    if (k === 'v') {
      tryAttachBoatPart();
      return;
    }

    if (k === 'c') {
      craftAmmo();
      return;
    }

    if (k === 'f') {
      craftBandage();
      return;
    }

    if (k === 'r') startReload();

    const n = parseInt(k, 10);
    if (n >= 1 && game.player && n <= game.player.owned.length) {
      selectWeapon(game.player.owned[n - 1]);
    }
  });

  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    audioCtx();
    if (game.mode !== 'playing') return;
    mouse.down = true;
    tryShoot();
  });

  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('wheel', (e) => {
    if (game.mode !== 'playing' || !game.player) return;
    const owned = game.player.owned;
    if (owned.length <= 1) return;
    const idx = owned.indexOf(game.player.weapon);
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = owned[(idx + dir + owned.length) % owned.length];
    selectWeapon(next);
  }, { passive: true });

  document.getElementById('startBtn').addEventListener('click', startGame);
  document.getElementById('restartBtn').addEventListener('click', startGame);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  document.getElementById('pauseRestartBtn').addEventListener('click', startGame);
  document.getElementById('pauseMenuBtn').addEventListener('click', returnToMainMenu);
  document.getElementById('endMenuBtn').addEventListener('click', returnToMainMenu);
  document.getElementById('closeNoteBtn').addEventListener('click', closeNoteModal);

  // ---------- sfx ----------
  let actx = null;

  function audioCtx() {
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        actx = null;
      }
    }
    return actx;
  }

  function tone(f1, f2, dur, type, vol) {
    const a = audioCtx();
    if (!a) return;
    if (a.state === 'suspended') a.resume();
    const t = a.currentTime;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, freq, vol) {
    const a = audioCtx();
    if (!a) return;
    if (a.state === 'suspended') a.resume();
    const len = Math.max(1, Math.floor(a.sampleRate * dur));
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const flt = a.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = freq;
    flt.Q.value = 1.2;
    const g = a.createGain();
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(a.destination);
    src.start();
  }

  const sfx = {
    shoot(key) {
      if (key === 'shotgun') {
        noiseBurst(0.18, 520, 0.14);
        tone(140, 45, 0.16, 'sawtooth', 0.08);
      } else if (key === 'sniper') {
        noiseBurst(0.22, 950, 0.14);
        tone(340, 58, 0.22, 'sawtooth', 0.09);
      } else if (key === 'grenade') {
        tone(160, 62, 0.2, 'triangle', 0.11);
      } else if (key === 'smg') {
        noiseBurst(0.06, 1300, 0.07);
        tone(280, 110, 0.06, 'square', 0.04);
      } else if (key === 'rifle') {
        noiseBurst(0.09, 980, 0.09);
        tone(240, 85, 0.09, 'sawtooth', 0.05);
      } else {
        noiseBurst(0.07, 1150, 0.08);
        tone(320, 95, 0.08, 'triangle', 0.06);
      }
    },
    explode() {
      noiseBurst(0.45, 220, 0.22);
      tone(110, 26, 0.45, 'sawtooth', 0.14);
    },
    hurt() { tone(190, 95, 0.14, 'sawtooth', 0.08); },
    death() { tone(110, 32, 0.55, 'sawtooth', 0.1); },
    reload() { tone(180, 310, 0.14, 'triangle', 0.05); },
    pickup() { tone(330, 520, 0.11, 'triangle', 0.06); },
    wave() { tone(110, 165, 0.28, 'triangle', 0.06); },
    door() { tone(165, 110, 0.12, 'triangle', 0.06); },
    stairs() { tone(210, 290, 0.14, 'sine', 0.05); },
    craft() { tone(280, 440, 0.15, 'triangle', 0.06); },
    paper() { noiseBurst(0.08, 2400, 0.05); },
    shriek() {
      tone(680, 290, 0.42, 'sawtooth', 0.09);
      tone(920, 410, 0.35, 'triangle', 0.06);
    },
    ricochet() { tone(1100, 620, 0.07, 'triangle', 0.05); },
    slender() {
      noiseBurst(0.38, 1800, 0.16);
      tone(72, 46, 0.65, 'sawtooth', 0.14);
      tone(76, 48, 0.65, 'sawtooth', 0.12);
    },
    slam() {
      noiseBurst(0.25, 180, 0.16);
      tone(90, 28, 0.28, 'sine', 0.12);
    },
  };

  // ---------- music ----------
  const music = {
    started: false,
    timer: null,
    muted: false,
    step: 0,
    bar: 0,
    master: null,
    delayIn: null,

    setTarget(v) {
      const a = audioCtx();
      if (!a || !this.master) return;
      this.master.gain.setTargetAtTime(Math.max(0.0001, v), a.currentTime, 0.22);
    },

    build() {
      const a = audioCtx();
      if (!a) return;
      this.started = true;

      const master = a.createGain();
      master.gain.value = 0.0001;
      master.connect(a.destination);
      this.master = master;

      const delay = a.createDelay(1.0);
      delay.delayTime.value = 0.39;
      const fb = a.createGain();
      fb.gain.value = 0.36;
      const dFilter = a.createBiquadFilter();
      dFilter.type = 'lowpass';
      dFilter.frequency.value = 1100;
      const delayOut = a.createGain();
      delayOut.gain.value = 0.42;

      delay.connect(dFilter);
      dFilter.connect(fb);
      fb.connect(delay);
      dFilter.connect(delayOut);
      delayOut.connect(master);
      this.delayIn = delay;

      const droneFilter = a.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 175;
      droneFilter.Q.value = 2.4;

      const droneGain = a.createGain();
      droneGain.gain.value = 0.13;
      droneFilter.connect(droneGain);
      droneGain.connect(master);

      const sub1 = a.createOscillator();
      sub1.type = 'sawtooth';
      sub1.frequency.value = 55;
      sub1.connect(droneFilter);
      sub1.start();

      const sub2 = a.createOscillator();
      sub2.type = 'triangle';
      sub2.frequency.value = 82.41;
      sub2.detune.value = -6;
      sub2.connect(droneFilter);
      sub2.start();

      const sub3 = a.createOscillator();
      sub3.type = 'sine';
      sub3.frequency.value = 110.3;
      sub3.connect(droneFilter);
      sub3.start();

      const lfo = a.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.07;
      const lfoGain = a.createGain();
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(droneFilter.frequency);
      lfo.start();
    },

    start() {
      const a = audioCtx();
      if (!a) return;
      if (a.state === 'suspended') a.resume();
      if (!this.started) this.build();
      this.muted = false;
      this.setTarget(0.42);
      if (!this.timer) this.timer = setInterval(() => this.tick(), 235);
    },

    stop() {
      this.setTarget(0.0001);
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.step = 0;
      this.bar = 0;
    },

    duck(on) {
      this.setTarget(this.muted ? 0.0001 : on ? 0.06 : 0.42);
    },

    toggleMute() {
      this.muted = !this.muted;
      this.setTarget(this.muted ? 0.0001 : 0.42);
      return !this.muted;
    },

    kick(accent) {
      const a = audioCtx();
      if (!a || !this.master) return;
      const t = a.currentTime;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(accent ? 86 : 68, t);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.24);
      g.gain.setValueAtTime(accent ? 0.19 : 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.32);
    },

    hat(vol) {
      const a = audioCtx();
      if (!a || !this.master) return;
      const dur = 0.045;
      const len = Math.floor(a.sampleRate * dur);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource();
      src.buffer = buf;
      const hp = a.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5200;
      const g = a.createGain();
      g.gain.setValueAtTime(vol, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      src.start();
    },

    padChord(freqs) {
      const a = audioCtx();
      if (!a || !this.master) return;
      const t = a.currentTime;
      for (const f of freqs) {
        const o = a.createOscillator();
        const g = a.createGain();
        const flt = a.createBiquadFilter();
        o.type = 'triangle';
        o.frequency.value = f;
        flt.type = 'lowpass';
        flt.frequency.value = 650;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.032, t + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.master);
        if (this.delayIn) g.connect(this.delayIn);
        o.start(t);
        o.stop(t + 3.3);
      }
    },

    melodyNote(freq, vol) {
      const a = audioCtx();
      if (!a || !this.master) return;
      const t = a.currentTime + 0.01;
      const o = a.createOscillator();
      const o2 = a.createOscillator();
      const g = a.createGain();
      const flt = a.createBiquadFilter();
      o.type = 'triangle';
      o.frequency.value = freq;
      o2.type = 'sine';
      o2.frequency.value = freq * 2;
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1600, t);
      flt.frequency.exponentialRampToValueAtTime(420, t + 0.85);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      o.connect(flt);
      o2.connect(flt);
      flt.connect(g);
      g.connect(this.master);
      if (this.delayIn) g.connect(this.delayIn);
      o.start(t);
      o2.start(t);
      o.stop(t + 1.2);
      o2.stop(t + 1.2);
    },

    tick() {
      const a = audioCtx();
      if (!a || !this.master || this.muted) return;
      const s = this.step;
      const activeWave = game.mode === 'playing' && game.waveState === 'active';

      const chords = [
        [110.0, 164.81, 220.0],
        [116.54, 174.61, 233.08],
        [98.0, 146.83, 196.0],
        [103.83, 155.56, 207.65],
      ];
      const scale = [220, 233.08, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0];

      if (s === 0) this.padChord(chords[this.bar % chords.length]);
      if (s === 0 || s === 8 || (activeWave && s === 10 && Math.random() < 0.5)) this.kick(s === 0);
      if (activeWave && (s % 2 === 1 || s % 4 === 2)) this.hat(s % 4 === 2 ? 0.032 : 0.016);
      else if (!activeWave && s % 4 === 2) this.hat(0.012);

      const motifSteps = [0, 3, 6, 8, 11, 14];
      if (motifSteps.includes(s) && Math.random() < (activeWave ? 0.72 : 0.48)) {
        const note = scale[Math.floor(Math.random() * scale.length)];
        this.melodyNote(note, activeWave ? 0.055 : 0.042);
      }

      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
    },
  };

  // ---------- player ----------
  function makeInv(key) {
    return { ammo: WEAPONS[key].magSize, reserve: WEAPONS[key].reserveStart };
  }

  function makePlayer() {
    const owned = ['pistol', 'shotgun', 'rifle'];
    const inv = {};
    for (const k of owned) inv[k] = makeInv(k);
    return {
      character: selectedCharacter,
      x: 1400,
      y: 1020,
      vx: 0,
      vy: 0,
      r: 14,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      stamina: 100,
      exhausted: false,
      sprinting: false,
      speed: 175,
      slowTimer: 0,
      angle: 0,
      dirName: 'abajo',
      moving: false,
      reloading: false,
      reloadTimer: 0,
      reloadDur: 0,
      lastShot: -10,
      inv,
      owned,
      weapon: 'pistol',
      walkPhase: 0,
      scrap: 0,
      scrapTotal: 0,
      notesRead: 0,
      floor: 1,
      houseId: null,
      zone: 'surface',
      escapeInv: { tools: false, fuelEmpty: false, fuelFull: false, engine: false },
    };
  }

  // ---------- map, varied houses, train station & terrifying sewers ----------
  function addRectWall(x, y, w, h, houseId, zone = 'surface', interior = false) {
    game.walls.push({ x, y, w, h, houseId, zone, interior });
  }

  function buildHouse(cfg) {
    const {
      id, name, x, y, w, h, stories, style,
      doorsSpec, containersSpec, partitionsSpec, decorSpec, stairsPos,
    } = cfg;
    const t = 14;
    const doorW = 54;
    const house = {
      id, name, x, y, w, h, stories, t,
      style: style || { floor: '#24221d', floor2: '#2b241d', wall: '#484a42', roof: '#2e312b', accent: '#6b4932' },
      doors: [],
      stairs: null,
      containers: [],
      interiorDecor: decorSpec || [],
      roofAlpha: 1,
    };

    const topDoor = doorsSpec.find((d) => d.side === 'top');
    if (topDoor) {
      const dx = x + topDoor.offset;
      addRectWall(x, y, dx - x, t, id);
      addRectWall(dx + doorW, y, x + w - (dx + doorW), t, id);
      house.doors.push({ id: `${id}-top`, houseId: id, x: dx, y, w: doorW, h: t, orientation: 'h', open: false, broken: false, hp: 65, maxHp: 65 });
    } else {
      addRectWall(x, y, w, t, id);
    }

    const botDoor = doorsSpec.find((d) => d.side === 'bottom');
    if (botDoor) {
      const dx = x + botDoor.offset;
      addRectWall(x, y + h - t, dx - x, t, id);
      addRectWall(dx + doorW, y + h - t, x + w - (dx + doorW), t, id);
      house.doors.push({ id: `${id}-bottom`, houseId: id, x: dx, y: y + h - t, w: doorW, h: t, orientation: 'h', open: false, broken: false, hp: 65, maxHp: 65 });
    } else {
      addRectWall(x, y + h - t, w, t, id);
    }

    const leftDoor = doorsSpec.find((d) => d.side === 'left');
    if (leftDoor) {
      const dy = y + leftDoor.offset;
      addRectWall(x, y + t, t, dy - (y + t), id);
      addRectWall(x, dy + doorW, t, y + h - t - (dy + doorW), id);
      house.doors.push({ id: `${id}-left`, houseId: id, x, y: dy, w: t, h: doorW, orientation: 'v', open: false, broken: false, hp: 65, maxHp: 65 });
    } else {
      addRectWall(x, y + t, t, h - t * 2, id);
    }

    const rightDoor = doorsSpec.find((d) => d.side === 'right');
    if (rightDoor) {
      const dy = y + rightDoor.offset;
      addRectWall(x + w - t, y + t, t, dy - (y + t), id);
      addRectWall(x + w - t, dy + doorW, t, y + h - t - (dy + doorW), id);
      house.doors.push({ id: `${id}-right`, houseId: id, x: x + w - t, y: dy, w: t, h: doorW, orientation: 'v', open: false, broken: false, hp: 65, maxHp: 65 });
    } else {
      addRectWall(x + w - t, y + t, t, h - t * 2, id);
    }

    for (const d of house.doors) game.doors.push(d);

    if (partitionsSpec) {
      for (const pw of partitionsSpec) {
        addRectWall(x + pw.rx, y + pw.ry, pw.w, pw.h, id, 'surface', true);
      }
    }

    if (stories === 2) {
      const sp = stairsPos || { rx: w - 76, ry: 26 };
      house.stairs = { x: x + sp.rx, y: y + sp.ry, w: 48, h: 72 };
    }

    for (const c of containersSpec) {
      house.containers.push({
        x: x + c.rx, y: y + c.ry, w: 28, h: 22,
        floor: c.floor || 1, label: c.label, searched: false, zone: 'surface',
      });
    }

    game.houses.push(house);
  }

  function buildSewerSystem() {
    const sw = { w: 1800, h: 1200 };
    const walls = [
      { x: 0, y: 0, w: sw.w, h: 26 },
      { x: 0, y: sw.h - 26, w: sw.w, h: 26 },
      { x: 0, y: 0, w: 26, h: sw.h },
      { x: sw.w - 26, y: 0, w: 26, h: sw.h },
      // Winding claustrophobic chambers & flooded corridors
      { x: 260, y: 26, w: 30, h: 420 },
      { x: 260, y: 590, w: 30, h: 360 },
      { x: 560, y: 200, w: 380, h: 30 },
      { x: 560, y: 660, w: 400, h: 30 },
      { x: 1120, y: 26, w: 30, h: 460 },
      { x: 1120, y: 660, w: 30, h: 514 },
      { x: 1360, y: 340, w: 414, h: 30 },
      { x: 1360, y: 860, w: 240, h: 30 },
    ];

    const ladders = [
      { id: 'manhole_cross', x: 115, y: 115, r: 22, sx: 1360, sy: 1090, label: 'Crossroads Ladder' },
      { id: 'manhole_clinic', x: 820, y: 980, r: 22, sx: 1640, sy: 1450, label: 'Clinic Ladder' },
      { id: 'manhole_station', x: 1620, y: 150, r: 22, sx: 2630, sy: 455, label: 'Station Ladder' },
    ];

    const containers = [
      { x: 340, y: 110, w: 28, h: 22, label: 'Sewer Toolbox', searched: false, zone: 'sewer' },
      { x: 760, y: 265, w: 28, h: 22, label: 'Hazmat Crate', searched: false, zone: 'sewer' },
      { x: 1480, y: 960, w: 28, h: 22, label: 'Maintenance Locker', searched: false, zone: 'sewer' },
      { x: 1640, y: 620, w: 28, h: 22, label: 'Flooded Supply Box', searched: false, zone: 'sewer' },
    ];

    const lights = [
      { x: 120, y: 120, r: 165, color: 'rgba(255, 55, 45,', flicker: 1.2 },
      { x: 460, y: 460, r: 175, color: 'rgba(130, 240, 75,', flicker: 2.5 },
      { x: 960, y: 500, r: 180, color: 'rgba(255, 55, 45,', flicker: 3.7 },
      { x: 1600, y: 160, r: 165, color: 'rgba(130, 240, 75,', flicker: 4.1 },
      { x: 1380, y: 820, r: 180, color: 'rgba(255, 55, 45,', flicker: 5.4 },
    ];

    const graffiti = [
      { x: 420, y: 310, text: "DON'T LOOK" },
      { x: 940, y: 530, text: "WE HEAR YOU" },
      { x: 1280, y: 540, text: "THE WATER BURNS" },
      { x: 1420, y: 740, text: '⦻ HE SEES YOU' },
    ];

    const corpses = [
      { x: 440, y: 760 }, { x: 890, y: 360 }, { x: 1290, y: 920 }, { x: 1580, y: 470 },
    ];

    const steamVents = [
      { x: 380, y: 460 }, { x: 780, y: 510 }, { x: 1260, y: 260 }, { x: 1510, y: 760 },
    ];

    game.sewer = {
      w: sw.w,
      h: sw.h,
      canal: { x: 490, y: 420, w: 540, h: 72 },
      walls,
      ladders,
      containers,
      lights,
      graffiti,
      corpses,
      steamVents,
    };

    game.manholes = ladders.map((l) => ({
      id: l.id, x: l.sx, y: l.sy, r: 22, destX: l.x, destY: l.y, label: l.label,
    }));
  }

  function buildCaveSystem() {
    const cw = { w: 1760, h: 1260 };
    const walls = [
      { x: 0, y: 0, w: cw.w, h: 32 },
      { x: 0, y: cw.h - 32, w: cw.w, h: 32 },
      { x: 0, y: 0, w: 32, h: cw.h },
      { x: cw.w - 32, y: 0, w: 32, h: cw.h },
      // Cavern rock ridges & narrow passages
      { x: 310, y: 32, w: 38, h: 380 },
      { x: 310, y: 560, w: 38, h: 420 },
      { x: 640, y: 210, w: 340, h: 36 },
      { x: 640, y: 690, w: 420, h: 36 },
      { x: 1140, y: 32, w: 38, h: 440 },
      { x: 1140, y: 640, w: 38, h: 420 },
      { x: 1380, y: 360, w: 348, h: 36 },
      { x: 1380, y: 880, w: 220, h: 36 },
    ];

    const obstacles = [
      { x: 210, y: 470, r: 24, kind: 'stalagmite' },
      { x: 480, y: 220, r: 28, kind: 'stalagmite' },
      { x: 520, y: 540, r: 26, kind: 'stalagmite' },
      { x: 780, y: 440, r: 32, kind: 'stalagmite' },
      { x: 960, y: 360, r: 25, kind: 'stalagmite' },
      { x: 890, y: 880, r: 30, kind: 'stalagmite' },
      { x: 520, y: 980, r: 28, kind: 'stalagmite' },
      { x: 1290, y: 240, r: 26, kind: 'stalagmite' },
      { x: 1310, y: 560, r: 30, kind: 'stalagmite' },
      { x: 1560, y: 540, r: 26, kind: 'stalagmite' },
      { x: 1520, y: 740, r: 28, kind: 'stalagmite' },
      { x: 1020, y: 1080, r: 26, kind: 'stalagmite' },
      // Rusted mine carts
      { x: 420, y: 780, r: 24, kind: 'minecart', angle: 0.2 },
      { x: 930, y: 570, r: 24, kind: 'minecart', angle: -0.15 },
      { x: 1460, y: 220, r: 24, kind: 'minecart', angle: 0.4 },
    ];

    const exits = [
      { id: 'cave_mouth', x: 135, y: 145, r: 26, sx: 3560, sy: 1340, label: 'Cavern Mouth (East Cliffs)' },
      { id: 'cave_shaft', x: 1610, y: 1090, r: 24, sx: 3780, sy: 2220, label: 'Mine Shaft (SE Woods)' },
    ];

    const containers = [
      { x: 190, y: 820, w: 28, h: 22, label: "Miner's Supply Chest", searched: false, zone: 'cave' },
      { x: 540, y: 110, w: 28, h: 22, label: 'Blasting Cap Crate', searched: false, zone: 'cave' },
      { x: 840, y: 520, w: 28, h: 22, label: 'Collapsed Camp Pack', searched: false, zone: 'cave' },
      { x: 1250, y: 980, w: 28, h: 22, label: 'Bloodstained Satchel', searched: false, zone: 'cave' },
      { x: 1620, y: 180, w: 28, h: 22, label: 'Relic Lockbox', searched: false, zone: 'cave' },
    ];

    const crystals = [
      { x: 240, y: 290, r: 16, color: '#ff425e' },
      { x: 610, y: 390, r: 18, color: '#58d5ff' },
      { x: 1010, y: 490, r: 20, color: '#ff425e' },
      { x: 740, y: 960, r: 17, color: '#58d5ff' },
      { x: 1420, y: 650, r: 22, color: '#ff425e' },
      { x: 1620, y: 780, r: 16, color: '#58d5ff' },
    ];

    const lights = [
      { x: 135, y: 145, r: 170, color: 'rgba(255, 130, 60,', flicker: 1.1 },
      { x: 240, y: 290, r: 135, color: 'rgba(255, 55, 85,', flicker: 2.3 },
      { x: 610, y: 390, r: 145, color: 'rgba(88, 213, 255,', flicker: 3.1 },
      { x: 1010, y: 490, r: 155, color: 'rgba(255, 55, 85,', flicker: 4.4 },
      { x: 1420, y: 650, r: 170, color: 'rgba(255, 55, 85,', flicker: 5.2 },
      { x: 1610, y: 1090, r: 165, color: 'rgba(255, 165, 70,', flicker: 2.9 },
    ];

    const corpses = [
      { x: 390, y: 470 }, { x: 710, y: 810 }, { x: 1290, y: 780 }, { x: 1540, y: 450 },
    ];

    const graffiti = [
      { x: 460, y: 360, text: 'TURN BACK' },
      { x: 860, y: 620, text: 'IT BREATHES IN THE DARK' },
      { x: 1390, y: 820, text: '⦻ NO SUNLIGHT HERE' },
      { x: 1530, y: 290, text: "DON'T FOLLOW THE ECHOES" },
    ];

    const spores = Array.from({ length: 55 }, () => ({
      x: rnd(40, cw.w - 40),
      y: rnd(40, cw.h - 40),
      vx: rnd(-10, 10),
      vy: rnd(-8, 8),
      s: rnd(1.2, 2.8),
      phase: rnd(0, Math.PI * 2),
    }));

    game.cave = {
      w: cw.w,
      h: cw.h,
      walls,
      obstacles,
      exits,
      containers,
      crystals,
      lights,
      corpses,
      graffiti,
      spores,
      ritualAltar: { x: 1410, y: 950, r: 44 },
    };

    game.caveEntrances = exits.map((ex) => ({
      id: ex.id, x: ex.sx, y: ex.sy, r: 28, destX: ex.x, destY: ex.y, label: ex.label,
    }));
  }

  function buildMap() {
    game.roads = [
      { x: 0, y: 920, w: WORLD.w, h: 160, dir: 'h' },
      { x: 1320, y: 0, w: 160, h: WORLD.h, dir: 'v' },
      { x: 0, y: 1680, w: WORLD.w, h: 110, dir: 'h' },
      { x: 640, y: 0, w: 100, h: WORLD.h, dir: 'v' },
      { x: 2240, y: 0, w: 110, h: WORLD.h, dir: 'v' },
      { x: 0, y: 2380, w: WORLD.w, h: 110, dir: 'h' },
      { x: 2778, y: 2490, w: 80, h: 200, dir: 'v' },
    ];

    // South-East Waterfront, Wooden Dock & Escape Boat
    game.water = { x: 2380, y: 2780, w: 1820, h: 220 };
    game.dock = { x: 2770, y: 2680, w: 96, h: 165 };
    game.boat = {
      x: 2885, y: 2832, w: 94, h: 42, angle: 0, vx: 0,
      attached: { tools: false, fuel: false, engine: false },
      attaching: null, attachTimer: 0,
    };

    // Sector-4 Gas Station (Fuel & Mart)
    game.gasStation = {
      x: 2420, y: 1110, w: 230, h: 175,
      name: 'Sector-4 Gas Station',
      pumps: [
        { x: 2485, y: 1215, r: 22 },
        { x: 2585, y: 1215, r: 22 },
      ],
    };

    // Expanded Overrun Train Station & Railroad (NE Sector)
    game.railroad = { x: 2350, y: 500, w: 1850, h: 68 };
    game.station = { x: 2600, y: 210, w: 760, h: 220, name: 'Sector-4 Overrun Station' };

    game.houses = [];
    game.walls = [];
    game.doors = [];

    buildHouse({
      id: 'station_bldg',
      name: 'Overrun Train Station',
      x: 2620, y: 225, w: 460, h: 170,
      stories: 1,
      style: { floor: '#26282a', wall: '#55595e', roof: '#2c3035', accent: '#7a3b3b' },
      doorsSpec: [{ side: 'bottom', offset: 185 }, { side: 'left', offset: 56 }],
      partitionsSpec: [{ rx: 165, ry: 14, w: 12, h: 80 }],
      decorSpec: [
        { x: 2685, y: 295, w: 56, h: 20, angle: 0, kind: 'bench', floor: 1 },
        { x: 2920, y: 315, w: 48, h: 24, angle: 0.15, kind: 'desk', floor: 1 },
      ],
      containersSpec: [
        { rx: 395, ry: 32, label: 'Ticket Safe', floor: 1 },
        { rx: 40, ry: 120, label: 'Lost Luggage', floor: 1 },
      ],
    });

    const houseConfigs = [
      {
        id: 'h1', name: 'Rusted Bungalow', x: 800, y: 540, w: 220, h: 170, stories: 1,
        style: { floor: '#26211b', wall: '#4d473e', roof: '#362d25', accent: '#734a2e' },
        doorsSpec: [{ side: 'bottom', offset: 82 }, { side: 'left', offset: 58 }],
        partitionsSpec: [{ rx: 108, ry: 14, w: 10, h: 74 }],
        decorSpec: [
          { x: 848, y: 585, w: 44, h: 26, angle: 0, kind: 'bed', floor: 1 },
          { x: 965, y: 635, w: 38, h: 22, angle: 0.3, kind: 'table', floor: 1 },
        ],
        containersSpec: [
          { rx: 34, ry: 126, label: 'Tool Cabinet', floor: 1 },
          { rx: 168, ry: 34, label: 'Kitchen Pantry', floor: 1 },
        ],
      },
      {
        id: 'h2', name: 'Collapsed Duplex (2F)', x: 1660, y: 510, w: 280, h: 220, stories: 2,
        style: { floor: '#232420', floor2: '#2d261f', wall: '#524c44', roof: '#2d2824', accent: '#6d5739' },
        doorsSpec: [{ side: 'bottom', offset: 112 }, { side: 'right', offset: 82 }],
        partitionsSpec: [{ rx: 132, ry: 85, w: 12, h: 121 }],
        stairsPos: { rx: 204, ry: 24 },
        decorSpec: [
          { x: 1730, y: 585, w: 50, h: 24, angle: -0.1, kind: 'sofa', floor: 1 },
          { x: 1715, y: 575, w: 48, h: 26, angle: 0, kind: 'bed', floor: 2 },
          { x: 1835, y: 660, w: 40, h: 22, angle: 0.2, kind: 'desk', floor: 2 },
        ],
        containersSpec: [
          { rx: 36, ry: 38, label: 'Supply Locker', floor: 1 },
          { rx: 40, ry: 170, label: 'Med Crate', floor: 1 },
          { rx: 42, ry: 158, label: 'Attic Footlocker', floor: 2 },
          { rx: 140, ry: 40, label: 'Radio Desk', floor: 2 },
        ],
      },
      {
        id: 'h3', name: 'Boarded Shack', x: 250, y: 1200, w: 210, h: 165, stories: 1,
        style: { floor: '#21221d', wall: '#423e33', roof: '#2a2e25', accent: '#4d6140' },
        doorsSpec: [{ side: 'right', offset: 56 }, { side: 'top', offset: 78 }],
        decorSpec: [{ x: 325, y: 1280, w: 46, h: 20, angle: -0.25, kind: 'table', floor: 1 }],
        containersSpec: [
          { rx: 34, ry: 118, label: 'Workbench', floor: 1 },
          { rx: 152, ry: 40, label: 'Rusty Locker', floor: 1 },
        ],
      },
      {
        id: 'h4', name: 'Substation House (2F)', x: 860, y: 1220, w: 290, h: 225, stories: 2,
        style: { floor: '#202422', floor2: '#282622', wall: '#464d4a', roof: '#262e2c', accent: '#4b6661' },
        doorsSpec: [{ side: 'top', offset: 116 }, { side: 'right', offset: 84 }],
        partitionsSpec: [{ rx: 14, ry: 112, w: 125, h: 10 }],
        stairsPos: { rx: 28, ry: 28 },
        decorSpec: [
          { x: 960, y: 1275, w: 44, h: 24, angle: 0, kind: 'desk', floor: 1 },
          { x: 1055, y: 1375, w: 50, h: 26, angle: 0.1, kind: 'sofa', floor: 1 },
          { x: 1050, y: 1285, w: 48, h: 26, angle: 0, kind: 'bed', floor: 2 },
        ],
        containersSpec: [
          { rx: 38, ry: 170, label: 'Ammo Shelf', floor: 1 },
          { rx: 165, ry: 172, label: 'First Aid Box', floor: 1 },
          { rx: 195, ry: 165, label: 'Engineer Trunk', floor: 2 },
          { rx: 145, ry: 48, label: 'Gun Case', floor: 2 },
        ],
      },
      {
        id: 'h5', name: 'Outskirts Clinic (2F)', x: 1680, y: 1210, w: 275, h: 215, stories: 2,
        style: { floor: '#242927', floor2: '#2a2e2c', wall: '#555d59', roof: '#2a3330', accent: '#803d3d' },
        doorsSpec: [{ side: 'top', offset: 108 }, { side: 'left', offset: 78 }],
        partitionsSpec: [{ rx: 145, ry: 14, w: 12, h: 115 }],
        stairsPos: { rx: 205, ry: 118 },
        decorSpec: [
          { x: 1755, y: 1270, w: 46, h: 22, angle: 0, kind: 'bed', floor: 1 },
          { x: 1875, y: 1270, w: 42, h: 22, angle: 0, kind: 'desk', floor: 1 },
          { x: 1765, y: 1345, w: 46, h: 24, angle: 0, kind: 'bed', floor: 2 },
        ],
        containersSpec: [
          { rx: 198, ry: 162, label: 'Med Cabinet', floor: 1 },
          { rx: 46, ry: 160, label: 'Storage Bin', floor: 1 },
          { rx: 46, ry: 152, label: 'Upstairs Safe', floor: 2 },
          { rx: 138, ry: 44, label: 'Chem Locker', floor: 2 },
        ],
      },
      {
        id: 'h6', name: 'Checkpoint Cabin', x: 2420, y: 660, w: 225, h: 175, stories: 1,
        style: { floor: '#25211b', wall: '#4e4337', roof: '#33291f', accent: '#7a5a38' },
        doorsSpec: [{ side: 'left', offset: 60 }, { side: 'bottom', offset: 84 }],
        partitionsSpec: [{ rx: 112, ry: 78, w: 10, h: 83 }],
        decorSpec: [{ x: 2475, y: 715, w: 44, h: 22, angle: 0.1, kind: 'desk', floor: 1 }],
        containersSpec: [
          { rx: 172, ry: 38, label: 'Military Crate', floor: 1 },
          { rx: 44, ry: 125, label: 'Supply Shelf', floor: 1 },
        ],
      },
      {
        id: 'h7', name: 'Forester Lodge (2F)', x: 820, y: 1890, w: 270, h: 210, stories: 2,
        style: { floor: '#272019', floor2: '#2e251c', wall: '#544232', roof: '#33271c', accent: '#5a6e43' },
        doorsSpec: [{ side: 'top', offset: 104 }, { side: 'right', offset: 76 }],
        partitionsSpec: [{ rx: 130, ry: 14, w: 10, h: 90 }],
        stairsPos: { rx: 30, ry: 115 },
        decorSpec: [
          { x: 990, y: 1960, w: 48, h: 24, angle: 0, kind: 'table', floor: 1 },
          { x: 980, y: 1945, w: 50, h: 28, angle: 0, kind: 'bed', floor: 2 },
        ],
        containersSpec: [
          { rx: 196, ry: 158, label: 'Hunting Chest', floor: 1 },
          { rx: 46, ry: 38, label: 'Pantry Box', floor: 1 },
          { rx: 196, ry: 44, label: 'Loft Trunk', floor: 2 },
        ],
      },
      {
        id: 'h8', name: 'Signal Garage', x: 1760, y: 1920, w: 240, h: 175, stories: 1,
        style: { floor: '#222425', wall: '#4d5257', roof: '#2a2e33', accent: '#755c38' },
        doorsSpec: [{ side: 'top', offset: 92 }, { side: 'bottom', offset: 92 }],
        decorSpec: [{ x: 1815, y: 2005, w: 46, h: 26, angle: 0, kind: 'desk', floor: 1 }],
        containersSpec: [
          { rx: 185, ry: 36, label: 'Parts Bin', floor: 1 },
          { rx: 185, ry: 128, label: 'Mechanic Chest', floor: 1 },
        ],
      },
      {
        id: 'h9', name: 'Outpost Bunker', x: 260, y: 1920, w: 250, h: 185, stories: 1,
        style: { floor: '#1f2321', wall: '#4a524c', roof: '#262d28', accent: '#6e7346' },
        doorsSpec: [{ side: 'right', offset: 66 }, { side: 'bottom', offset: 98 }],
        partitionsSpec: [{ rx: 120, ry: 14, w: 12, h: 88 }],
        decorSpec: [{ x: 325, y: 2020, w: 48, h: 22, angle: 0, kind: 'desk', floor: 1 }],
        containersSpec: [
          { rx: 38, ry: 40, label: 'Armory Rack', floor: 1 },
          { rx: 192, ry: 132, label: 'Field Med Box', floor: 1 },
        ],
      },
      {
        id: 'h10', name: 'East Freight Warehouse', x: 2980, y: 1180, w: 300, h: 220, stories: 1,
        style: { floor: '#232422', wall: '#50544f', roof: '#2d312d', accent: '#7a5230' },
        doorsSpec: [{ side: 'left', offset: 82 }, { side: 'top', offset: 122 }],
        partitionsSpec: [{ rx: 150, ry: 90, w: 12, h: 116 }],
        decorSpec: [
          { x: 3060, y: 1245, w: 54, h: 24, angle: 0, kind: 'table', floor: 1 },
          { x: 3195, y: 1330, w: 48, h: 26, angle: 0.1, kind: 'desk', floor: 1 },
        ],
        containersSpec: [
          { rx: 42, ry: 40, label: 'Freight Crate', floor: 1 },
          { rx: 230, ry: 42, label: 'Forklift Locker', floor: 1 },
          { rx: 230, ry: 165, label: 'Hazmat Drum Box', floor: 1 },
        ],
      },
      {
        id: 'h11', name: 'South Ranger Post (2F)', x: 1600, y: 2560, w: 270, h: 205, stories: 2,
        style: { floor: '#25211a', floor2: '#2e271d', wall: '#524739', roof: '#2f2920', accent: '#5e7342' },
        doorsSpec: [{ side: 'top', offset: 108 }, { side: 'right', offset: 76 }],
        partitionsSpec: [{ rx: 130, ry: 14, w: 10, h: 92 }],
        stairsPos: { rx: 28, ry: 112 },
        decorSpec: [
          { x: 1765, y: 2625, w: 48, h: 22, angle: 0, kind: 'desk', floor: 1 },
          { x: 1755, y: 2630, w: 48, h: 26, angle: 0, kind: 'bed', floor: 2 },
        ],
        containersSpec: [
          { rx: 196, ry: 155, label: 'Ranger Armory', floor: 1 },
          { rx: 42, ry: 38, label: 'Field Ration Box', floor: 1 },
          { rx: 195, ry: 44, label: 'Watchtower Safe', floor: 2 },
        ],
      },
    ];

    for (const cfg of houseConfigs) buildHouse(cfg);

    game.trainCars = [
      { x: 2490, y: 506, w: 135, h: 52, angle: -0.04, kind: 'loco' },
      { x: 2655, y: 508, w: 145, h: 48, angle: 0.03, kind: 'passenger' },
      { x: 2830, y: 514, w: 145, h: 48, angle: -0.09, kind: 'passenger' },
      { x: 3005, y: 506, w: 140, h: 50, angle: 0.02, kind: 'freight' },
      { x: 3180, y: 512, w: 140, h: 48, angle: -0.04, kind: 'freight' },
    ];
    for (const tc of game.trainCars) addRectWall(tc.x, tc.y, tc.w, tc.h, 'train');

    game.obstacles = [];
    const presetObs = [
      { x: 1220, y: 890, r: 28, kind: 'car', angle: 0.2 },
      { x: 1580, y: 1090, r: 30, kind: 'car', angle: -0.35 },
      { x: 1060, y: 990, r: 24, kind: 'sandbag', angle: 0 },
      { x: 1710, y: 950, r: 24, kind: 'barrier', angle: 0.1 },
      { x: 640, y: 965, r: 34, kind: 'bus', angle: 0.08 },
      { x: 1980, y: 970, r: 34, kind: 'bus', angle: -0.12 },
      { x: 1390, y: 1720, r: 34, kind: 'bus', angle: 0.04 },
      { x: 2150, y: 2410, r: 34, kind: 'bus', angle: 0.15 },
      { x: 2290, y: 2440, r: 30, kind: 'car', angle: -0.4 },
      { x: 540, y: 2140, r: 26, kind: 'sandbag', angle: 0 },
      { x: 580, y: 2200, r: 26, kind: 'sandbag', angle: 0 },
      { x: 1410, y: 620, r: 26, kind: 'car', angle: 1.4 },
      { x: 1380, y: 1460, r: 28, kind: 'dumpster', angle: 0.3 },
      { x: 560, y: 460, r: 22, kind: 'barrel', angle: 0, fire: true },
      { x: 1280, y: 1140, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 1960, y: 880, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 460, y: 1520, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 2560, y: 430, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 2220, y: 2380, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 2260, y: 1380, r: 26, kind: 'car', angle: 1.2 },
      { x: 2040, y: 340, r: 28, kind: 'dumpster', angle: -0.2 },
      // Populate empty eastern, southern, northern & western sectors
      { x: 1760, y: 240, r: 28, kind: 'car', angle: 0.45 },
      { x: 2050, y: 190, r: 22, kind: 'barrel', angle: 0, fire: true },
      { x: 1580, y: 290, r: 26, kind: 'sandbag', angle: 0.2 },
      { x: 2680, y: 980, r: 34, kind: 'bus', angle: 0.05 },
      { x: 2980, y: 955, r: 28, kind: 'car', angle: -0.25 },
      { x: 3340, y: 990, r: 26, kind: 'barrier', angle: 0.1 },
      { x: 3680, y: 975, r: 28, kind: 'car', angle: 0.6 },
      { x: 3460, y: 1240, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 3650, y: 1440, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 2680, y: 1560, r: 28, kind: 'container', angle: 0 },
      { x: 2780, y: 1560, r: 28, kind: 'container', angle: 0.05 },
      { x: 3180, y: 1720, r: 34, kind: 'bus', angle: -0.06 },
      { x: 3550, y: 1735, r: 28, kind: 'car', angle: 0.32 },
      { x: 3920, y: 1460, r: 28, kind: 'dumpster', angle: 0.4 },
      { x: 320, y: 1580, r: 28, kind: 'car', angle: -0.5 },
      { x: 520, y: 1715, r: 26, kind: 'barrier', angle: 0 },
      { x: 1020, y: 2425, r: 34, kind: 'bus', angle: 0.1 },
      { x: 1240, y: 2680, r: 28, kind: 'container', angle: 0.15 },
      { x: 1960, y: 2660, r: 28, kind: 'car', angle: -0.3 },
      { x: 2040, y: 2740, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 2680, y: 2420, r: 28, kind: 'car', angle: 0.18 },
      { x: 2890, y: 2400, r: 26, kind: 'sandbag', angle: 0 },
      { x: 3440, y: 2390, r: 28, kind: 'container', angle: -0.08 },
      { x: 3720, y: 2140, r: 18, kind: 'barrel', angle: 0, fire: true },
      { x: 960, y: 2720, r: 28, kind: 'dumpster', angle: 0.25 },
      { x: 3520, y: 690, r: 28, kind: 'car', angle: 1.1 },
      { x: 3820, y: 780, r: 26, kind: 'sandbag', angle: -0.2 },
    ];
    for (const o of presetObs) game.obstacles.push(o);

    const forestZones = [
      { x1: 80, y1: 80, x2: 590, y2: 680, count: 34 },
      { x1: 2700, y1: 1840, x2: 4050, y2: 2850, count: 48 },
      { x1: 90, y1: 2520, x2: 620, y2: 2900, count: 24 },
      { x1: 3450, y1: 620, x2: 4080, y2: 1620, count: 26 },
      { x1: 1520, y1: 80, x2: 2180, y2: 420, count: 16 },
    ];
    for (const fz of forestZones) {
      for (let i = 0; i < fz.count; i++) {
        const tx = rnd(fz.x1, fz.x2);
        const ty = rnd(fz.y1, fz.y2);
        if (findHouseAt(tx, ty, 40) || isOnRoad(tx, ty, 30)) continue;
        if (tx > 2360 && ty > 2660) continue;
        if (Math.hypot(tx - 3560, ty - 1340) < 95 || Math.hypot(tx - 3780, ty - 2220) < 95) continue;
        game.obstacles.push({
          x: tx, y: ty, r: rnd(18, 28),
          kind: i % 5 === 0 ? 'rubble' : 'pine',
          angle: rnd(0, Math.PI * 2),
          slenderMark: i % 7 === 0,
        });
      }
    }

    for (let i = 0; i < 82; i++) {
      const ox = rnd(90, WORLD.w - 90);
      const oy = rnd(90, WORLD.h - 90);
      if (Math.hypot(ox - 1400, oy - 1020) < 180) continue;
      if (ox > 2360 && oy > 2660) continue;
      if (ox > 2390 && ox < 2680 && oy > 1080 && oy < 1310) continue;
      if (Math.hypot(ox - 3560, oy - 1340) < 95 || Math.hypot(ox - 3780, oy - 2220) < 95) continue;
      if (findHouseAt(ox, oy, 45) || isOnRoad(ox, oy, 26)) continue;
      if (oy > 470 && oy < 590 && ox > 2350) continue;
      game.obstacles.push({
        x: ox, y: oy, r: rnd(16, 25),
        kind: i % 3 === 0 ? 'rubble' : 'tree',
        angle: rnd(0, Math.PI * 2),
      });
    }

    game.lights = [];
    for (const o of game.obstacles) {
      if (o.fire) game.lights.push({ x: o.x, y: o.y, r: 170, color: 'rgba(255,140,55,' });
    }
    const lampSpots = [
      [1300, 910], [1500, 1090], [920, 910], [1850, 910],
      [1310, 460], [1310, 1480], [2680, 430], [2920, 430], [3220, 430],
      [2850, 920], [3350, 920], [1320, 2380], [2240, 1680], [640, 1680],
    ];
    for (const [lx, ly] of lampSpots) {
      game.lights.push({ x: lx, y: ly, r: 155, color: 'rgba(215,235,175,', flicker: Math.random() * 10 });
    }

    game.decals = [];
    for (let i = 0; i < 110; i++) {
      game.decals.push({
        x: rnd(60, WORLD.w - 60), y: rnd(60, WORLD.h - 60),
        r: rnd(8, 26), a: rnd(0.15, 0.38),
        kind: i % 4 === 0 ? 'crater' : 'stain',
      });
    }

    game.pickups = [];
    const ammoSpots = [
      [1140, 810], [1640, 1140], [680, 1040], [2020, 980],
      [1390, 320], [1390, 1680], [360, 420], [2740, 460], [3120, 1340], [560, 2060], [2200, 2320],
      [3480, 1020], [1760, 2480], [3580, 1860],
    ];
    for (const [ax, ay] of ammoSpots) {
      game.pickups.push({ x: ax, y: ay, r: 14, type: 'ammo', consumed: false, orig: true, zone: 'surface' });
    }
    const medSpots = [
      [1490, 820], [1160, 1180], [490, 860], [2140, 740], [720, 1620], [2850, 455], [1420, 2120], [520, 2240],
      [2920, 1460], [1540, 2680], [3720, 2060],
    ];
    for (const [mx, my] of medSpots) {
      game.pickups.push({ x: mx, y: my, r: 13, type: 'med', consumed: false, orig: true, zone: 'surface' });
    }

    buildSewerSystem();
    buildCaveSystem();

    // Randomized Escape Items (Tools, Empty Fuel Tank, Boat Engine in Abandoned Warehouse)
    const toolSpots = [
      { x: 380, y: 1995 },   // Outpost Bunker
      { x: 1840, y: 1980 },  // Signal Garage
      { x: 920, y: 620 },    // Rusted Bungalow
      { x: 1790, y: 640 },   // Collapsed Duplex
      { x: 2530, y: 745 },   // Checkpoint Cabin
      { x: 1730, y: 2680 },  // South Ranger Post
    ];
    const fuelSpots = [
      { x: 2820, y: 315 },   // Overrun Train Station
      { x: 1020, y: 1340 },  // Substation House
      { x: 1800, y: 1320 },  // Outskirts Clinic
      { x: 350, y: 1280 },   // Boarded Shack
      { x: 940, y: 1990 },   // Forester Lodge
      { x: 2150, y: 2290 },  // SE Roadside
    ];
    const engineSpots = [
      { x: 3035, y: 1235 },  // East Freight Warehouse (NW bay)
      { x: 3225, y: 1235 },  // East Freight Warehouse (NE bay)
      { x: 3045, y: 1345 },  // East Freight Warehouse (SW bay)
      { x: 3225, y: 1345 },  // East Freight Warehouse (SE bay)
    ];

    const pickTool = toolSpots[Math.floor(Math.random() * toolSpots.length)];
    const pickFuel = fuelSpots[Math.floor(Math.random() * fuelSpots.length)];
    const pickEngine = engineSpots[Math.floor(Math.random() * engineSpots.length)];

    game.escapeItems = [
      {
        id: 'tools', label: 'REPAIR TOOLS', x: pickTool.x, y: pickTool.y,
        r: 16, zone: 'surface', floor: 1, collected: false, color: '#ffd27a',
      },
      {
        id: 'fuel_empty', label: 'EMPTY FUEL TANK', x: pickFuel.x, y: pickFuel.y,
        r: 16, zone: 'surface', floor: 1, collected: false, color: '#ff8a47',
      },
      {
        id: 'engine', label: 'BOAT ENGINE', x: pickEngine.x, y: pickEngine.y,
        r: 18, zone: 'surface', floor: 1, collected: false, color: '#6ce5ff',
      },
    ];

    // Gas Station canopy & dock lights
    game.lights.push({ x: 2535, y: 1195, r: 190, color: 'rgba(255, 225, 145,', flicker: 1.8 });
    game.lights.push({ x: 2818, y: 2740, r: 190, color: 'rgba(110, 225, 255,', flicker: 0 });
    game.notes = LORE_NOTES.map((n) => ({ ...n, read: false }));

    game.ash = Array.from({ length: 85 }, () => ({
      x: rnd(0, WORLD.w), y: rnd(0, WORLD.h), vx: rnd(-18, -6), vy: rnd(12, 28), s: rnd(1, 2.5),
    }));
    game.fog = Array.from({ length: 20 }, () => ({
      x: rnd(0, WORLD.w), y: rnd(0, WORLD.h), r: rnd(150, 270), vx: rnd(8, 20), a: rnd(0.035, 0.065),
    }));
  }

  function isOnRoad(x, y, pad = 0) {
    for (const r of game.roads) {
      if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) return true;
    }
    return false;
  }

  function findHouseAt(x, y, pad = 0) {
    for (const h of game.houses) {
      if (x > h.x - pad && x < h.x + h.w + pad && y > h.y - pad && y < h.y + h.h + pad) return h;
    }
    return null;
  }

  function houseContainsPoint(h, x, y) {
    return x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h;
  }

  // ---------- collisions ----------
  function resolveCircleRect(ent, rx, ry, rw, rh) {
    const cx = clamp(ent.x, rx, rx + rw);
    const cy = clamp(ent.y, ry, ry + rh);
    const dx = ent.x - cx;
    const dy = ent.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < ent.r * ent.r) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = ent.r - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      } else {
        ent.y -= ent.r;
      }
      return true;
    }
    return false;
  }

  function resolveObstacles(ent) {
    if (ent.zone === 'sewer' || ent.floor === 2) return;
    const obsList = ent.zone === 'cave' ? (game.cave ? game.cave.obstacles : []) : game.obstacles;
    for (const o of obsList) {
      const dx = ent.x - o.x;
      const dy = ent.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d < ent.r + o.r && d > 0.0001) {
        const push = ent.r + o.r - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      }
    }
    if (ent.zone === 'surface' && game.gasStation) {
      for (const pm of game.gasStation.pumps) {
        const dx = ent.x - pm.x;
        const dy = ent.y - pm.y;
        const d = Math.hypot(dx, dy);
        if (d < ent.r + pm.r && d > 0.0001) {
          const push = ent.r + pm.r - d;
          ent.x += (dx / d) * push;
          ent.y += (dy / d) * push;
        }
      }
    }
    if (ent.zone === 'surface' && game.water && game.dock) {
      const w = game.water;
      const dk = game.dock;
      if (ent.x + ent.r > w.x && ent.y + ent.r > w.y) {
        const onDockX = ent.x >= dk.x + ent.r * 0.4 && ent.x <= dk.x + dk.w - ent.r * 0.4;
        if (onDockX) {
          ent.y = Math.min(ent.y, dk.y + dk.h - ent.r);
        } else if (ent.y > w.y) {
          if (ent.x < dk.x + dk.w / 2 && ent.x > dk.x - ent.r) {
            ent.x = dk.x - ent.r;
          } else if (ent.x >= dk.x + dk.w / 2 && ent.x < dk.x + dk.w + ent.r) {
            ent.x = dk.x + dk.w + ent.r;
          } else {
            ent.y = w.y - ent.r;
          }
        } else {
          ent.y = w.y - ent.r;
        }
      }
    }
  }

  function resolveWallsAndDoors(ent) {
    if (ent.zone === 'sewer') {
      for (const w of game.sewer.walls) resolveCircleRect(ent, w.x, w.y, w.w, w.h);
      return;
    }
    if (ent.zone === 'cave') {
      for (const w of game.cave.walls) resolveCircleRect(ent, w.x, w.y, w.w, w.h);
      return;
    }
    for (const w of game.walls) {
      if (w.interior && ent.floor === 2) continue;
      resolveCircleRect(ent, w.x, w.y, w.w, w.h);
    }
    for (const d of game.doors) {
      if (d.open || d.broken) continue;
      resolveCircleRect(ent, d.x, d.y, d.w, d.h);
    }
  }

  function segmentHitsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) return true;
    }
    return false;
  }

  // ---------- HUD ----------
  function unlockAchievement(id) {
    if (!ACHIEVEMENTS[id] || game.achievements.includes(id)) return;
    game.achievements.push(id);
    game.score += 150;
    const def = ACHIEVEMENTS[id];
    document.getElementById('achTitle').textContent = def.title;
    document.getElementById('achDesc').textContent = def.desc;
    document.getElementById('achievementToast').classList.remove('hidden');
    game.achToastTimer = 4.5;
    sfx.pickup();
  }

  function buildWeaponHud() {
    const el = document.getElementById('weapons');
    if (!el || !game.player) return;
    el.innerHTML = '';
    game.player.owned.forEach((key, idx) => {
      const def = WEAPONS[key];
      const inv = game.player.inv[key];
      const slot = document.createElement('div');
      slot.className = 'weapon-slot' +
        (game.player.weapon === key ? ' active' : '') +
        (inv.ammo === 0 && inv.reserve === 0 ? ' empty' : '');
      slot.innerHTML = `
        <div class="w-top"><span>${idx + 1}. ${def.name.toUpperCase()}</span></div>
        <div class="w-ammo">${inv.ammo}/${inv.reserve}</div>
      `;
      el.appendChild(slot);
    });
  }

  function updateHud() {
    const p = game.player;
    if (!p) return;
    document.getElementById('healthFill').style.width = `${clamp(p.hp, 0, 100)}%`;
    document.getElementById('healthText').textContent = Math.max(0, Math.round(p.hp));
    const stamFill = document.getElementById('staminaFill');
    const stamBar = stamFill ? stamFill.parentElement : null;
    if (stamFill) stamFill.style.width = `${clamp(p.stamina, 0, 100)}%`;
    if (stamBar) {
      stamBar.classList.toggle('exhausted', !!p.exhausted);
      stamBar.classList.toggle('low', !p.exhausted && p.stamina < 30);
    }
    document.getElementById('staminaText').textContent = p.exhausted ? `${Math.round(p.stamina)}!` : Math.round(p.stamina);
    document.getElementById('waveText').textContent = game.wave || 0;
    const diffEl = document.getElementById('diffText');
    if (diffEl) {
      const dDef = DIFFICULTIES[game.difficulty || selectedDifficulty] || DIFFICULTIES.medium;
      diffEl.textContent = dDef.short;
      diffEl.style.color = game.difficulty === 'hard' ? '#ff6b57' : game.difficulty === 'easy' ? '#9be564' : '#ffd27a';
    }
    const wsEl = document.getElementById('waveStatusText');
    if (wsEl) {
      wsEl.textContent = game.waveState === 'intermission'
        ? `NEXT ${Math.max(1, Math.ceil(game.intermission))}s`
        : 'ACTIVE';
      wsEl.style.color = game.waveState === 'intermission' ? '#9be564' : '#ffd27a';
    }
    const surfaceCount = game.zombies.filter((z) => z.zone === 'surface').length + game.spawnQueue.length;
    document.getElementById('zombieText').textContent = p.zone === 'sewer'
      ? game.zombies.filter((z) => z.zone === 'sewer').length
      : p.zone === 'cave'
        ? game.zombies.filter((z) => z.zone === 'cave').length
        : surfaceCount;
    document.getElementById('killText').textContent = game.kills || 0;
    document.getElementById('scrapText').textContent = p.scrap || 0;
    document.getElementById('noteText').textContent = `${p.notesRead}/${game.notes.length}`;
    document.getElementById('scoreText').textContent = game.score || 0;

    const charBadge = document.getElementById('charBadge');
    if (p.character === 'niko') charBadge.classList.remove('hidden');
    else charBadge.classList.add('hidden');

    const minimapTag = document.getElementById('minimapTag');
    if (minimapTag) {
      minimapTag.textContent = p.zone === 'sewer' ? 'SEWER' : p.zone === 'cave' ? 'CAVERN' : 'SURFACE';
    }

    const locBadge = document.getElementById('locationBadge');
    if (p.zone === 'sewer') {
      locBadge.textContent = 'SECTOR 4 SEWER SYSTEM';
      locBadge.classList.remove('hidden');
    } else if (p.zone === 'cave') {
      locBadge.textContent = 'DEADLIGHT CAVERN — DEEP SECTOR 4';
      locBadge.classList.remove('hidden');
    } else if (p.houseId) {
      const h = game.houses.find((hh) => hh.id === p.houseId);
      locBadge.textContent = `${h ? h.name.toUpperCase() : 'HOUSE'} · ${p.floor}F`;
      locBadge.classList.remove('hidden');
    } else if (game.gasStation && p.x > game.gasStation.x - 20 && p.x < game.gasStation.x + game.gasStation.w + 20 && p.y > game.gasStation.y - 20 && p.y < game.gasStation.y + game.gasStation.h + 20) {
      locBadge.textContent = 'SECTOR-4 GAS STATION';
      locBadge.classList.remove('hidden');
    } else if (game.dock && p.x > 2660 && p.x < 3020 && p.y > 2620) {
      locBadge.textContent = 'SOUTH HARBOR DOCK';
      locBadge.classList.remove('hidden');
    } else if (p.x > 2450 && p.y < 640) {
      locBadge.textContent = 'OVERRUN TRAIN STATION';
      locBadge.classList.remove('hidden');
    } else if (p.x < 720 && p.y > 1850) {
      locBadge.textContent = 'MILITARY CHECKPOINT';
      locBadge.classList.remove('hidden');
    } else if ((p.x < 620 && p.y < 700) || (p.x > 2650 && p.y > 1800)) {
      locBadge.textContent = 'DEADLIGHT WOODS';
      locBadge.classList.remove('hidden');
    } else {
      locBadge.classList.add('hidden');
    }

    const craftBar = document.getElementById('craftBar');
    if (p.scrap >= CRAFT_COST) craftBar.classList.remove('hidden');
    else craftBar.classList.add('hidden');

    // Escape Boat HUD
    const escHud = document.getElementById('escapeHud');
    if (escHud && game.boat) {
      escHud.classList.remove('hidden');
      const att = game.boat.attached;
      const ei = p.escapeInv;

      const tEl = document.getElementById('escTools');
      tEl.textContent = att.tools ? '[✓] TOOLS (ATTACHED)' : ei.tools ? '[●] TOOLS (CARRIED)' : '[ ] TOOLS';
      tEl.className = 'esc-item' + (att.tools ? ' attached' : ei.tools ? ' carried' : '');

      const fEl = document.getElementById('escFuel');
      fEl.textContent = att.fuel ? '[✓] FUEL (ATTACHED)' : ei.fuelFull ? '[●] FUEL (FULL)' : ei.fuelEmpty ? '[◐] FUEL (EMPTY)' : '[ ] FUEL TANK';
      fEl.className = 'esc-item' + (att.fuel ? ' attached' : (ei.fuelFull || ei.fuelEmpty) ? ' carried' : '');

      const eEl = document.getElementById('escEngine');
      eEl.textContent = att.engine ? '[✓] ENGINE (ATTACHED)' : ei.engine ? '[●] ENGINE (CARRIED)' : '[ ] ENGINE';
      eEl.className = 'esc-item' + (att.engine ? ' attached' : ei.engine ? ' carried' : '');
    }

    buildWeaponHud();
  }

  function addText(x, y, text, color) {
    game.texts.push({ x, y, text, color: color || '#eaf7dd', timer: 1.5, life: 1.5 });
  }

  function showMsg(text, dur, color) {
    game.msg.text = text;
    game.msg.timer = dur || 1.6;
    game.msg.dur = dur || 1.6;
    game.msg.color = color || '#ffd27a';
  }

  // ---------- lifecycle ----------
  function startGame() {
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('pauseScreen').classList.add('hidden');
    document.getElementById('endScreen').classList.add('hidden');
    document.getElementById('noteModal').classList.add('hidden');
    document.getElementById('achievementToast').classList.add('hidden');

    game = {
      mode: 'playing',
      difficulty: selectedDifficulty,
      wave: 0,
      waveState: 'intermission',
      intermission: 1.2,
      zombies: [],
      spawnQueue: [],
      spawnTimer: 0,
      time: 0,
      camera: { x: 0, y: 0 },
      player: makePlayer(),
      bullets: [],
      acidProjectiles: [],
      particles: [],
      deathAnims: [],
      decals: [],
      pickups: [],
      obstacles: [],
      walls: [],
      doors: [],
      houses: [],
      hazards: [],
      shockwaves: [],
      lights: [],
      roads: [],
      railroad: null,
      trainCars: [],
      station: null,
      manholes: [],
      sewer: null,
      caveEntrances: [],
      cave: null,
      water: null,
      dock: null,
      boat: null,
      gasStation: null,
      escapeItems: [],
      escapeSeq: null,
      visitedSewer: false,
      visitedCave: false,
      achievements: [],
      achQueue: [],
      notes: [],
      slender: null,
      slenderCooldown: 10,
      slenderFound: false,
      staticTimer: 0,
      achToastTimer: 0,
      ash: [],
      fog: [],
      texts: [],
      kills: 0,
      score: 0,
      ammoHintCd: 0,
      msg: { text: '', timer: 0, dur: 0, color: '#ffd27a' },
      shake: 0,
      flash: 0,
    };

    buildMap();
    updateCamera();
    updateHud();
    music.start();
    spawnWave(1);
  }

  function togglePause() {
    if (game.mode === 'playing') {
      game.mode = 'paused';
      document.getElementById('pauseScreen').classList.remove('hidden');
      music.duck(true);
    } else if (game.mode === 'paused') {
      game.mode = 'playing';
      document.getElementById('pauseScreen').classList.add('hidden');
      music.duck(false);
    }
  }

  function returnToMainMenu() {
    game.mode = 'menu';
    mouse.down = false;
    keys.clear();
    music.stop();
    document.getElementById('pauseScreen').classList.add('hidden');
    document.getElementById('endScreen').classList.add('hidden');
    document.getElementById('noteModal').classList.add('hidden');
    document.getElementById('achievementToast').classList.add('hidden');
    document.getElementById('interactPrompt').classList.add('hidden');
    document.getElementById('locationBadge').classList.add('hidden');
    document.getElementById('craftBar').classList.add('hidden');
    document.getElementById('escapeHud').classList.add('hidden');
    document.getElementById('escProgressWrap').classList.add('hidden');
    document.getElementById('startScreen').classList.remove('hidden');
  }

  function gameOver(escaped = false) {
    game.mode = 'gameover';
    music.stop();
    if (escaped) sfx.wave();
    else sfx.death();

    const titleEl = document.getElementById('endTitle');
    if (titleEl) {
      titleEl.textContent = escaped ? 'YOU ESCAPED!' : 'YOU DIED';
      titleEl.className = escaped ? 'escaped' : 'dead';
    }
    const endSub = document.getElementById('endSub');
    if (endSub && game.player) {
      const charName = game.player.character === 'niko' ? 'Niko' : 'Marcus Vance';
      endSub.textContent = escaped
        ? `${charName} repaired the boat and escaped Sector 4 before dawn.`
        : `${charName} fell in Sector 4.`;
    }

    document.getElementById('endWave').textContent = game.wave;
    document.getElementById('endKills').textContent = game.kills;
    document.getElementById('endNotes').textContent = `${game.player ? game.player.notesRead : 0}/${game.notes.length}`;
    document.getElementById('endScore').textContent = game.score;

    const achListEl = document.getElementById('endAchList');
    if (achListEl) {
      achListEl.innerHTML = '';
      for (const id of game.achievements) {
        const def = ACHIEVEMENTS[id];
        if (!def) continue;
        const chip = document.createElement('span');
        chip.className = 'end-ach-chip';
        chip.textContent = `★ ${def.title}`;
        achListEl.appendChild(chip);
      }
    }

    const achEl = document.getElementById('endAch');
    if (game.slenderFound) achEl.classList.remove('hidden');
    else achEl.classList.add('hidden');
    document.getElementById('endScreen').classList.remove('hidden');
  }

  // ---------- waves & spawning (surface + overrun station + sewer + cave) ----------
  function makeZombieObj(type, sx, sy, zone) {
    const def = ZOMBIE_TYPES[type] || ZOMBIE_TYPES.common;
    const diff = DIFFICULTIES[game.difficulty || selectedDifficulty] || DIFFICULTIES.medium;
    const hpScale = (1 + (game.wave - 1) * 0.14) * diff.hpMult;
    const dmgScale = (1 + Math.min(0.65, (game.wave - 1) * 0.05)) * diff.dmgMult;
    return {
      type, x: sx, y: sy, r: def.r,
      hp: Math.round(def.hp * hpScale),
      maxHp: Math.round(def.hp * hpScale),
      speed: def.speed * (1 + Math.min(0.45, (game.wave - 1) * 0.035)) * diff.speedMult,
      dmg: Math.round(def.dmg * dmgScale), score: def.score,
      angle: 0, walkPhase: rnd(0, Math.PI * 2),
      floor: 1, houseId: null, zone,
      hitFlash: 0, attackCd: rnd(0.5, 1.5), attackAnim: 0,
      windup: 0, lungeTimer: 0, lungeVx: 0, lungeVy: 0,
      doorCd: 0, stairCd: 0, enrageTimer: 0,
      flankSide: Math.random() < 0.5 ? 1 : -1,
      steerAngle: 0, stuckTimer: 0, prevX: sx, prevY: sy,
    };
  }

  function spawnZoneHordes(n) {
    // 1. Overrun Train Station horde (surface)
    const stationPool = ['common', 'runner', 'spitter', 'crawler', 'soldier'];
    const stationCount = 3 + Math.min(5, n);
    for (let i = 0; i < stationCount; i++) {
      const t = stationPool[Math.floor(Math.random() * stationPool.length)];
      const sx = rnd(2620, 3320);
      const sy = rnd(405, 485);
      game.zombies.push(makeZombieObj(t, sx, sy, 'surface'));
    }

    // 2. Respawn Sewer horde every wave
    game.zombies = game.zombies.filter((z) => z.zone !== 'sewer');
    const sewerPool = ['common', 'spitter', 'crawler', 'runner', 'tank'];
    const sewerCount = 5 + Math.min(6, n);
    const sewerSpots = [
      [340, 140], [420, 720], [720, 310], [880, 560],
      [1260, 180], [1340, 740], [1600, 520], [1620, 960],
    ];
    for (let i = 0; i < sewerCount; i++) {
      const t = sewerPool[Math.floor(Math.random() * sewerPool.length)];
      const sp = sewerSpots[i % sewerSpots.length];
      game.zombies.push(makeZombieObj(t, sp[0] + rnd(-24, 24), sp[1] + rnd(-24, 24), 'sewer'));
    }

    // 3. Respawn Cave horde every wave
    game.zombies = game.zombies.filter((z) => z.zone !== 'cave');
    const cavePool = ['common', 'runner', 'crawler', 'spitter', 'tank', 'soldier'];
    const caveCount = 6 + Math.min(6, n);
    const caveSpots = [
      [420, 420], [560, 860], [820, 320], [920, 560],
      [1260, 220], [1340, 760], [1560, 620], [1480, 1020],
    ];
    for (let i = 0; i < caveCount; i++) {
      const t = cavePool[Math.floor(Math.random() * cavePool.length)];
      const sp = caveSpots[i % caveSpots.length];
      game.zombies.push(makeZombieObj(t, sp[0] + rnd(-24, 24), sp[1] + rnd(-24, 24), 'cave'));
    }
  }

  function spawnWave(n) {
    game.wave = n;
    game.waveState = 'active';
    if (n >= 5) unlockAchievement('wave_survivor');
    const count = Math.min(56, 20 + (n - 1) * 4);
    const weights = {
      common: Math.max(2.6, 5.8 - n * 0.3),
      runner: n >= 2 ? 2.4 + n * 0.25 : 0.9,
      crawler: n >= 2 ? 1.2 + n * 0.2 : 0.4,
      spitter: n >= 2 ? 0.9 + n * 0.2 : 0,
      tank: n >= 3 ? 0.7 + n * 0.22 : 0,
      soldier: n >= 3 ? 0.9 + n * 0.22 : 0,
    };
    const types = Object.keys(weights);
    const totalWeight = types.reduce((s, t) => s + weights[t], 0);
    const queue = [];
    for (let i = 0; i < count; i++) {
      let roll = Math.random() * totalWeight;
      let chosen = 'common';
      for (const t of types) {
        roll -= weights[t];
        if (roll <= 0) { chosen = t; break; }
      }
      queue.push(chosen);
    }
    game.spawnQueue = queue;
    game.spawnTimer = 0.25;

    spawnZoneHordes(n);
    const threat = n >= 6 ? 'EXTREME' : n >= 4 ? 'HIGH' : n >= 2 ? 'RISING' : 'MODERATE';
    showMsg(`WAVE ${n} — THREAT: ${threat}`, 2.4, n >= 4 ? '#ff6b57' : '#ffd27a');
    sfx.wave();
    updateHud();
  }

  function spawnZombie(type) {
    const p = game.player;
    let sx = 0;
    let sy = 0;
    for (let tries = 0; tries < 25; tries++) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { sx = rnd(60, WORLD.w - 60); sy = 55; }
      else if (side === 1) { sx = WORLD.w - 55; sy = rnd(60, WORLD.h - 60); }
      else if (side === 2) { sx = rnd(60, WORLD.w - 60); sy = WORLD.h - 55; }
      else { sx = 55; sy = rnd(60, WORLD.h - 60); }
      if (Math.hypot(sx - p.x, sy - p.y) > 480 && !findHouseAt(sx, sy, 30)) break;
    }
    game.zombies.push(makeZombieObj(type, sx, sy, 'surface'));
  }

  function onWaveCleared() {
    game.waveState = 'intermission';
    game.intermission = WAVE_INTERMISSION;
    showMsg('WAVE CLEARED', 2.4, '#9be564');
    sfx.wave();

    const p = game.player;
    for (const key of p.owned) {
      const def = WEAPONS[key];
      const inv = p.inv[key];
      inv.ammo = def.magSize;
      inv.reserve = Math.max(inv.reserve, def.reserveStart);
    }

    for (const pk of game.pickups) {
      if (pk.orig && pk.consumed) pk.consumed = false;
    }

    const specials = ['smg', 'sniper', 'grenade'].filter((k) => !p.owned.includes(k));
    if (Math.random() < 0.5 && p.zone === 'surface') {
      const pool = specials.length ? specials : ['smg', 'sniper', 'grenade'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const wx = clamp(p.x + rnd(-260, 260), 140, WORLD.w - 140);
      const wy = clamp(p.y + rnd(-220, 220), 140, WORLD.h - 140);
      game.pickups.push({
        x: wx, y: wy, r: 15, type: 'weapon', weapon: chosen, consumed: false, orig: false, zone: 'surface',
      });
      addText(wx, wy - 16, `${WEAPONS[chosen].name.toUpperCase()} DROPPED!`, WEAPONS[chosen].color);
    }

    updateHud();
  }

  // ---------- interactions (2F-safe doors, stairs, containers, notes, sewers) ----------
  function openNoteModal(note) {
    game.mode = 'reading';
    mouse.down = false;
    keys.clear();
    sfx.paper();
    if (!note.read) {
      note.read = true;
      game.player.notesRead++;
      game.score += 35;
      if (game.player.notesRead >= 6) unlockAchievement('lore_hunter');
      updateHud();
    }
    document.getElementById('noteTag').textContent = note.tag;
    document.getElementById('noteTitle').textContent = note.title;
    document.getElementById('noteBody').textContent = note.body;
    document.getElementById('noteModal').classList.remove('hidden');
  }

  function closeNoteModal() {
    document.getElementById('noteModal').classList.add('hidden');
    if (game.mode === 'reading') game.mode = 'playing';
  }

  function findNearestInteractable() {
    const p = game.player;
    if (!p) return null;

    // 1. Lore notes
    for (const n of game.notes) {
      if (n.zone !== p.zone) continue;
      if (Math.hypot(p.x - n.x, p.y - n.y) < 44) {
        return { kind: 'note', target: n, label: n.read ? `[E] Re-read: ${n.title}` : `[E] Read Note: ${n.title}` };
      }
    }

    // 2. Sewer & Cave entrances / exits
    if (p.zone === 'surface') {
      for (const m of game.manholes) {
        if (Math.hypot(p.x - m.x, p.y - m.y) < 44) {
          return { kind: 'sewer_enter', target: m, label: '[E] Enter Sewer System' };
        }
      }
      for (const ce of game.caveEntrances) {
        if (Math.hypot(p.x - ce.x, p.y - ce.y) < 52) {
          return { kind: 'cave_enter', target: ce, label: `[E] Enter ${ce.label}` };
        }
      }
      if (game.gasStation && p.floor === 1) {
        for (const pm of game.gasStation.pumps) {
          if (Math.hypot(p.x - pm.x, p.y - pm.y) < 54) {
            if (p.escapeInv.fuelEmpty && !p.escapeInv.fuelFull) {
              return { kind: 'gas_pump', target: pm, label: '[E] Fill Fuel Tank at Pump' };
            }
            if (p.escapeInv.fuelFull || (game.boat && game.boat.attached.fuel)) {
              return { kind: 'gas_pump_done', target: pm, label: 'Fuel Tank Already Filled' };
            }
            return { kind: 'gas_pump_need', target: pm, label: 'Gas Pump — Find Empty Fuel Tank First' };
          }
        }
      }
      if (game.boat && p.floor === 1) {
        const bx = game.boat.x + game.boat.w / 2;
        const by = game.boat.y + game.boat.h / 2;
        if (Math.hypot(p.x - bx, p.y - by) < 120) {
          const att = game.boat.attached;
          if (att.tools && att.fuel && att.engine) {
            return { kind: 'boat_escape', target: game.boat, label: '[E] / [V] Launch Escape Boat!' };
          }
          if (game.boat.attaching) {
            return {
              kind: 'boat_busy', target: game.boat,
              label: `Attaching ${game.boat.attaching.toUpperCase()}... ${Math.max(0, game.boat.attachTimer).toFixed(1)}s`,
            };
          }
          const nextPart = (p.escapeInv.tools && !att.tools) ? 'Repair Tools'
            : (p.escapeInv.fuelFull && !att.fuel) ? 'Fuel Tank'
              : (p.escapeInv.engine && !att.engine) ? 'Boat Engine'
                : null;
          if (nextPart) {
            return { kind: 'boat_attach', target: game.boat, label: `[V] Attach ${nextPart} (20s)` };
          }
          if (p.escapeInv.fuelEmpty && !p.escapeInv.fuelFull && !att.fuel) {
            return { kind: 'boat_need', target: game.boat, label: 'Fill Fuel Tank at Gas Station First' };
          }
          return { kind: 'boat_need', target: game.boat, label: 'Escape Boat — Needs Tools, Fuel & Engine' };
        }
      }
    } else if (p.zone === 'sewer') {
      for (const l of game.sewer.ladders) {
        if (Math.hypot(p.x - l.x, p.y - l.y) < 46) {
          return { kind: 'sewer_exit', target: l, label: `[E] Climb to Surface (${l.label})` };
        }
      }
      for (const c of game.sewer.containers) {
        if (c.searched) continue;
        if (Math.hypot(p.x - (c.x + c.w / 2), p.y - (c.y + c.h / 2)) < 48) {
          return { kind: 'container', target: c, label: `[E] Search ${c.label}` };
        }
      }
      return null;
    } else if (p.zone === 'cave') {
      for (const ex of game.cave.exits) {
        if (Math.hypot(p.x - ex.x, p.y - ex.y) < 48) {
          return { kind: 'cave_exit', target: ex, label: `[E] Exit to Surface (${ex.label})` };
        }
      }
      for (const c of game.cave.containers) {
        if (c.searched) continue;
        if (Math.hypot(p.x - (c.x + c.w / 2), p.y - (c.y + c.h / 2)) < 48) {
          return { kind: 'container', target: c, label: `[E] Search ${c.label}` };
        }
      }
      return null;
    }

    // 3. Doors (only accessible from 1F — cannot open/close 1F exit doors from 2F)
    let bestDoor = null;
    let bestDoorD = 66;
    if (p.floor === 1) {
      for (const d of game.doors) {
        if (d.broken) continue;
        const cx = d.x + d.w / 2;
        const cy = d.y + d.h / 2;
        const dist = Math.hypot(p.x - cx, p.y - cy);
        if (dist < bestDoorD) {
          bestDoorD = dist;
          bestDoor = { kind: 'door', target: d, label: d.open ? '[E] Close Door' : '[E] Open Door' };
        }
      }
    }

    // 4. Stairs & House containers
    if (p.houseId) {
      const h = game.houses.find((hh) => hh.id === p.houseId);
      if (h && h.stairs) {
        const sx = h.stairs.x + h.stairs.w / 2;
        const sy = h.stairs.y + h.stairs.h / 2;
        const sDist = Math.hypot(p.x - sx, p.y - sy);
        if (sDist < 46 && (!bestDoor || sDist < bestDoorD)) {
          return {
            kind: 'stairs', target: h,
            label: p.floor === 1 ? '[E] Go Upstairs (2F)' : '[E] Go Downstairs (1F)',
          };
        }
      }
      if (bestDoor) return bestDoor;

      if (h) {
        for (const c of h.containers) {
          if (c.searched || c.floor !== p.floor) continue;
          if (Math.hypot(p.x - (c.x + c.w / 2), p.y - (c.y + c.h / 2)) < 48) {
            return { kind: 'container', target: c, label: `[E] Search ${c.label}` };
          }
        }
      }
    }

    return bestDoor;
  }

  function interact() {
    const item = findNearestInteractable();
    if (!item) return;
    const p = game.player;

    if (item.kind === 'note') {
      openNoteModal(item.target);
    } else if (item.kind === 'gas_pump') {
      p.escapeInv.fuelEmpty = false;
      p.escapeInv.fuelFull = true;
      sfx.pickup();
      addText(p.x, p.y - 24, 'FUEL TANK FILLED!', '#ff8a47');
      showMsg('FUEL TANK FILLED — BRING TO SOUTH DOCK', 2.2, '#ff8a47');
      updateHud();
    } else if (item.kind === 'boat_escape') {
      startEscapeSequence();
    } else if (item.kind === 'sewer_enter') {
      const m = item.target;
      p.zone = 'sewer';
      p.houseId = null;
      p.floor = 1;
      p.x = m.destX;
      p.y = m.destY;
      game.visitedSewer = true;
      if (game.visitedSewer && game.visitedCave) unlockAchievement('abyss');
      sfx.stairs();
      showMsg('ENTERED SEWERS', 1.8, '#9be564');
      updateHud();
    } else if (item.kind === 'sewer_exit') {
      const l = item.target;
      p.zone = 'surface';
      p.x = l.sx;
      p.y = l.sy;
      sfx.stairs();
      showMsg('RETURNED TO SURFACE', 1.8, '#ffd27a');
      updateHud();
    } else if (item.kind === 'cave_enter') {
      const ce = item.target;
      p.zone = 'cave';
      p.houseId = null;
      p.floor = 1;
      p.x = ce.destX;
      p.y = ce.destY;
      game.visitedCave = true;
      if (game.visitedSewer && game.visitedCave) unlockAchievement('abyss');
      sfx.stairs();
      showMsg('ENTERED DARK CAVERN', 2.0, '#ff6b6b');
      updateHud();
    } else if (item.kind === 'cave_exit') {
      const ex = item.target;
      p.zone = 'surface';
      p.x = ex.sx;
      p.y = ex.sy;
      sfx.stairs();
      showMsg('RETURNED TO SURFACE', 1.8, '#ffd27a');
      updateHud();
    } else if (item.kind === 'door') {
      const d = item.target;
      d.open = !d.open;
      sfx.door();
      addText(d.x + d.w / 2, d.y, d.open ? 'DOOR OPEN' : 'DOOR CLOSED', '#ffd27a');
    } else if (item.kind === 'stairs') {
      p.floor = p.floor === 1 ? 2 : 1;
      sfx.stairs();
      addText(p.x, p.y - 20, `${p.floor}F`, '#ffd27a');
      updateHud();
    } else if (item.kind === 'container') {
      const c = item.target;
      c.searched = true;
      sfx.pickup();
      const scrapFound = Math.floor(rnd(2, 5));
      p.scrap += scrapFound;
      p.scrapTotal += scrapFound;
      game.score += 20;

      const roll = Math.random();
      if (roll < 0.45) {
        const key = p.owned[Math.floor(Math.random() * p.owned.length)];
        const def = WEAPONS[key];
        const amt = Math.max(2, Math.ceil(def.crateAmmo * 0.5));
        p.inv[key].reserve = Math.min(reserveMax(key), p.inv[key].reserve + amt);
        addText(c.x, c.y, `+${scrapFound} SCRAP  +${amt} ${def.name.toUpperCase()}`, '#9be564');
      } else if (roll < 0.72 && p.hp < PLAYER_MAX_HP) {
        p.hp = Math.min(PLAYER_MAX_HP, p.hp + 20);
        addText(c.x, c.y, `+${scrapFound} SCRAP  +20 HP`, '#9be564');
      } else {
        addText(c.x, c.y, `+${scrapFound} SCRAP`, '#ffd27a');
      }
      updateHud();
    }
  }

  function tryAttachBoatPart() {
    const p = game.player;
    const b = game.boat;
    if (!p || !b || p.zone !== 'surface' || p.floor !== 1) return;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    if (Math.hypot(p.x - bx, p.y - by) > 125) return;

    const att = b.attached;
    if (att.tools && att.fuel && att.engine) {
      startEscapeSequence();
      return;
    }
    if (b.attaching) {
      showMsg(`ATTACHING ${b.attaching.toUpperCase()}... ${Math.max(0, b.attachTimer).toFixed(1)}s`, 1.0, '#6ce5ff');
      return;
    }

    if (p.escapeInv.tools && !att.tools) {
      b.attaching = 'tools';
      b.attachTimer = ATTACH_DURATION;
    } else if (p.escapeInv.fuelFull && !att.fuel) {
      b.attaching = 'fuel';
      b.attachTimer = ATTACH_DURATION;
    } else if (p.escapeInv.engine && !att.engine) {
      b.attaching = 'engine';
      b.attachTimer = ATTACH_DURATION;
    } else if (p.escapeInv.fuelEmpty && !p.escapeInv.fuelFull && !att.fuel) {
      showMsg('FILL FUEL TANK AT GAS STATION FIRST!', 1.8, '#ff8a47');
      return;
    } else {
      showMsg('NEED TOOLS, FILLED FUEL TANK, OR ENGINE', 1.8, '#ffd27a');
      return;
    }

    sfx.craft();
    showMsg(`ATTACHING ${b.attaching.toUpperCase()} (20s) — STAY NEAR BOAT`, 2.2, '#6ce5ff');
  }

  function startEscapeSequence() {
    if (game.mode !== 'playing') return;
    game.mode = 'escaping';
    mouse.down = false;
    keys.clear();
    unlockAchievement('dawn_breaker');
    game.escapeSeq = { timer: 0, dur: 4.0 };
    showMsg('ENGINE ROARING — ESCAPING SECTOR 4!', 3.6, '#9be564');
    sfx.wave();
  }

  function craftAmmo() {
    const p = game.player;
    if (!p || p.scrap < CRAFT_COST) return;
    const key = p.weapon;
    const def = WEAPONS[key];
    const inv = p.inv[key];
    if (inv.reserve >= reserveMax(key)) {
      addText(p.x, p.y - 22, 'RESERVE FULL', '#ff8a47');
      return;
    }
    p.scrap -= CRAFT_COST;
    const gain = Math.max(2, Math.ceil(def.crateAmmo * 0.75));
    inv.reserve = Math.min(reserveMax(key), inv.reserve + gain);
    sfx.craft();
    addText(p.x, p.y - 22, `CRAFTED +${gain} ${def.name.toUpperCase()}`, '#9be564');
    updateHud();
  }

  function craftBandage() {
    const p = game.player;
    if (!p || p.scrap < CRAFT_COST) return;
    if (p.hp >= PLAYER_MAX_HP) {
      addText(p.x, p.y - 22, 'HP FULL', '#ff8a47');
      return;
    }
    p.scrap -= CRAFT_COST;
    p.hp = Math.min(PLAYER_MAX_HP, p.hp + 25);
    sfx.craft();
    addText(p.x, p.y - 22, 'BANDAGE +25 HP', '#9be564');
    updateHud();
  }

  // ---------- weapons & combat ----------
  function selectWeapon(key) {
    const p = game.player;
    if (!p || !p.owned.includes(key) || p.weapon === key) return;
    p.weapon = key;
    p.reloading = false;
    p.reloadTimer = 0;
    updateHud();
  }

  function startReload() {
    const p = game.player;
    if (!p || p.reloading) return;
    const def = WEAPONS[p.weapon];
    const inv = p.inv[p.weapon];
    if (inv.ammo >= def.magSize || inv.reserve <= 0) return;
    p.reloading = true;
    p.reloadDur = def.reload;
    p.reloadTimer = def.reload;
    sfx.reload();
  }

  function tryShoot() {
    const p = game.player;
    if (!p || game.mode !== 'playing' || p.reloading) return;
    const def = WEAPONS[p.weapon];
    const inv = p.inv[p.weapon];
    if (!def || !inv) return;

    if (game.time - p.lastShot < def.rate) return;

    if (inv.ammo <= 0) {
      if (inv.reserve > 0) startReload();
      else showMsg('OUT OF AMMO', 0.8, '#ff6b3c');
      p.lastShot = game.time;
      return;
    }

    p.lastShot = game.time;
    inv.ammo--;
    sfx.shoot(p.weapon);

    const muzzleDist = p.r + 14;
    const mx = p.x + Math.cos(p.angle) * muzzleDist;
    const my = p.y + Math.sin(p.angle) * muzzleDist;

    for (let i = 0; i < def.pellets; i++) {
      const a = p.angle + rnd(-def.spread, def.spread);
      game.bullets.push({
        x: mx, y: my, px: mx, py: my,
        vx: Math.cos(a) * def.speed, vy: Math.sin(a) * def.speed,
        dmg: def.dmg, color: def.color,
        explosive: !!def.explosive, pierce: !!def.pierce,
        hitIds: new Set(), life: def.explosive ? 1.1 : 0.9,
        floor: p.floor, zone: p.zone,
      });
    }

    game.particles.push({
      x: mx, y: my, vx: 0, vy: 0, life: 0.06, maxLife: 0.06, size: 7, color: '#ffe58f',
    });

    if (inv.ammo === 0 && inv.reserve > 0) startReload();
    updateHud();
  }

  function explodeAt(x, y, radius, dmg, floor, zone) {
    sfx.explode();
    game.shake = Math.min(18, game.shake + 10);
    game.shockwaves.push({ x, y, r: 8, maxR: radius, life: 0.35, maxLife: 0.35, color: '#ff8a47' });

    for (let i = 0; i < 24; i++) {
      const a = rnd(0, Math.PI * 2);
      const spd = rnd(60, 260);
      game.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: rnd(0.25, 0.55), maxLife: 0.55, size: rnd(2.5, 5.5),
        color: i % 2 === 0 ? '#ff8a47' : '#ffd27a',
      });
    }

    for (let i = game.zombies.length - 1; i >= 0; i--) {
      const z = game.zombies[i];
      if (z.floor !== floor || z.zone !== zone) continue;
      const d = Math.hypot(z.x - x, z.y - y);
      if (d < radius + z.r) {
        const falloff = 1 - (d / (radius + z.r)) * 0.5;
        damageZombie(i, Math.round(dmg * falloff), true);
      }
    }
  }

  function zombieDirIdx(angle) {
    const absCos = Math.abs(Math.cos(angle));
    const absSin = Math.abs(Math.sin(angle));
    if (absCos >= absSin) return Math.cos(angle) >= 0 ? 2 : 1; // derecha : izquierda
    return Math.sin(angle) >= 0 ? 0 : 3; // abajo : arriba
  }

  function damageZombie(index, dmg, bypassArmor = false, bulletAngle = null) {
    const z = game.zombies[index];
    if (!z) return;

    let finalDmg = dmg;
    if (!bypassArmor && bulletAngle !== null) {
      if (z.type === 'tank') {
        let diff = Math.abs(bulletAngle - (z.angle + Math.PI));
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.15) {
          finalDmg = Math.max(4, Math.round(dmg * 0.45));
          sfx.ricochet();
          for (let i = 0; i < 4; i++) {
            const a = rnd(0, Math.PI * 2);
            game.particles.push({
              x: z.x, y: z.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140,
              life: 0.18, maxLife: 0.18, size: 2, color: '#ffb447',
            });
          }
        }
      } else if (z.type === 'soldier') {
        finalDmg = Math.max(4, Math.round(dmg * 0.6));
        sfx.ricochet();
        for (let i = 0; i < 4; i++) {
          const a = rnd(0, Math.PI * 2);
          game.particles.push({
            x: z.x, y: z.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130,
            life: 0.16, maxLife: 0.16, size: 2, color: '#78dcff',
          });
        }
      }
    }

    z.hp -= finalDmg;
    z.hitFlash = 0.12;

    for (let i = 0; i < 4; i++) {
      const a = rnd(0, Math.PI * 2);
      game.particles.push({
        x: z.x, y: z.y, vx: Math.cos(a) * rnd(40, 130), vy: Math.sin(a) * rnd(40, 130),
        life: 0.25, maxLife: 0.25, size: rnd(1.5, 3), color: '#9e2828',
      });
    }

    if (z.hp <= 0) {
      killZombie(z);
      game.zombies.splice(index, 1);
      updateHud();
    }
  }

  function killZombie(z) {
    game.kills++;
    game.score += z.score;
    if (game.kills >= 25) unlockAchievement('first_blood');
    if (game.kills >= 100) unlockAchievement('slayer');

    const def = ZOMBIE_TYPES[z.type] || ZOMBIE_TYPES.common;
    game.deathAnims.push({
      sheet: def.sheet,
      dirIdx: zombieDirIdx(z.angle),
      x: z.x, y: z.y,
      drawSize: def.drawSize,
      zone: z.zone,
      floor: z.floor,
      timer: 0,
      dur: 0.56,
    });

    const n = z.type === 'tank' ? 22 : 12;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      game.particles.push({
        x: z.x, y: z.y, vx: Math.cos(a) * rnd(30, 200), vy: Math.sin(a) * rnd(30, 200),
        life: rnd(0.25, 0.65), maxLife: 0.65, size: rnd(1.8, 4),
        color: i % 3 === 0 ? '#7a1f1f' : '#4a1414',
      });
    }
    if (z.zone === 'surface') {
      game.decals.push({ x: z.x, y: z.y, r: z.r * rnd(0.85, 1.35), a: rnd(0.25, 0.48), kind: 'blood' });
      if (game.decals.length > 220) game.decals.shift();
    }

    if (z.type === 'spitter') {
      sfx.explode();
      game.shockwaves.push({ x: z.x, y: z.y, r: 10, maxR: 76, life: 0.35, maxLife: 0.35, color: '#9eff47' });
      game.hazards.push({
        x: z.x, y: z.y, r: 64, life: 6.5, maxLife: 6.5, dps: 12, color: '#94e83a', floor: z.floor, zone: z.zone,
      });
    }

    if (z.type === 'soldier' && z.zone === 'surface' && z.floor === 1 && Math.random() < 0.55) {
      const dropType = Math.random() < 0.7 ? 'ammo' : 'med';
      game.pickups.push({
        x: z.x, y: z.y, r: dropType === 'ammo' ? 14 : 13,
        type: dropType, consumed: false, orig: false, zone: 'surface',
      });
      addText(z.x, z.y - 14, dropType === 'ammo' ? 'AMMO DROPPED' : 'MEDKIT DROPPED', '#59d2ff');
    }
  }

  function hurtPlayer(dmg) {
    const p = game.player;
    if (!p || game.mode !== 'playing') return;

    p.hp -= dmg;
    game.flash = Math.min(0.65, game.flash + 0.32);
    game.shake = Math.min(16, game.shake + 7);
    sfx.hurt();

    for (let i = 0; i < 7; i++) {
      const a = rnd(0, Math.PI * 2);
      game.particles.push({
        x: p.x, y: p.y, vx: Math.cos(a) * rnd(30, 140), vy: Math.sin(a) * rnd(30, 140),
        life: rnd(0.2, 0.45), maxLife: 0.45, size: rnd(1.5, 3.5), color: '#b52f2f',
      });
    }

    if (p.hp <= 0) {
      p.hp = 0;
      updateHud();
      gameOver();
    } else {
      updateHud();
    }
  }

  // ---------- pickups ----------
  function collectPickups() {
    const p = game.player;
    if (!p || p.floor !== 1 || p.zone !== 'surface') return;

    for (const ei of game.escapeItems) {
      if (ei.collected || ei.zone !== p.zone || ei.floor !== p.floor) continue;
      if (Math.hypot(p.x - ei.x, p.y - ei.y) <= p.r + ei.r + 6) {
        ei.collected = true;
        if (ei.id === 'tools') p.escapeInv.tools = true;
        else if (ei.id === 'fuel_empty') p.escapeInv.fuelEmpty = true;
        else if (ei.id === 'engine') p.escapeInv.engine = true;
        sfx.pickup();
        game.score += 75;
        addText(ei.x, ei.y - 12, `+ ${ei.label}`, ei.color);
        showMsg(
          ei.id === 'fuel_empty'
            ? 'FOUND EMPTY FUEL TANK — FILL AT GAS STATION!'
            : `FOUND ${ei.label} — BRING TO SOUTH DOCK!`,
          2.6,
          ei.color,
        );
        updateHud();
      }
    }

    for (let i = game.pickups.length - 1; i >= 0; i--) {
      const pk = game.pickups[i];
      if (pk.consumed) continue;
      if (Math.hypot(p.x - pk.x, p.y - pk.y) > p.r + pk.r + 5) continue;

      if (pk.type === 'med') {
        if (p.hp >= PLAYER_MAX_HP) continue;
        p.hp = Math.min(PLAYER_MAX_HP, p.hp + MEDKIT_HEAL);
        pk.consumed = true;
        sfx.pickup();
        addText(pk.x, pk.y, `+${MEDKIT_HEAL} HP`, '#9be564');
        updateHud();
      } else if (pk.type === 'ammo') {
        const needAmmo = p.owned.some((key) => {
          const def = WEAPONS[key];
          const inv = p.inv[key];
          return inv.ammo < def.magSize || inv.reserve < reserveMax(key);
        });

        if (!needAmmo) {
          if (game.time > game.ammoHintCd) {
            addText(pk.x, pk.y - 10, 'AMMO FULL', '#ff8a47');
            game.ammoHintCd = game.time + 1.2;
          }
          continue;
        }

        for (const key of p.owned) {
          p.inv[key].reserve = Math.min(reserveMax(key), p.inv[key].reserve + WEAPONS[key].crateAmmo);
        }
        pk.consumed = true;
        sfx.pickup();
        addText(pk.x, pk.y, '+AMMO', '#ffd27a');
        updateHud();
      } else if (pk.type === 'weapon') {
        const key = pk.weapon;
        const def = WEAPONS[key];
        if (p.owned.includes(key)) {
          p.inv[key].reserve = Math.min(reserveMax(key) * 2, p.inv[key].reserve + def.reserveStart);
          addText(pk.x, pk.y, `+${def.reserveStart} ${def.name.toUpperCase()}`, def.color);
        } else {
          p.owned.push(key);
          p.inv[key] = makeInv(key);
          p.weapon = key;
          p.reloading = false;
          addText(pk.x, pk.y, `${def.name.toUpperCase()}!`, def.color);
        }
        pk.consumed = true;
        sfx.pickup();
        updateHud();
      }
    }
  }

  // ---------- Slenderman ----------
  function updateSlenderman(dt) {
    const p = game.player;
    if (!p) return;

    if (game.achToastTimer > 0) {
      game.achToastTimer -= dt;
      if (game.achToastTimer <= 0) {
        document.getElementById('achievementToast').classList.add('hidden');
      }
    }
    if (game.staticTimer > 0) game.staticTimer -= dt;

    if (!game.slender) {
      game.slenderCooldown -= dt;
      const inEerieZone =
        p.zone === 'sewer' ||
        p.zone === 'cave' ||
        (p.x > 2450 && p.y < 640) ||
        (p.x < 620 && p.y < 700) ||
        (p.x > 2650 && p.y > 1800);

      if (game.slenderCooldown <= 0 && (inEerieZone || Math.random() < 0.25)) {
        const angle = p.angle + rnd(-1.1, 1.1);
        const dist = rnd(220, 320);
        const zoneW = p.zone === 'sewer' ? game.sewer.w : p.zone === 'cave' ? game.cave.w : WORLD.w;
        const zoneH = p.zone === 'sewer' ? game.sewer.h : p.zone === 'cave' ? game.cave.h : WORLD.h;
        const sx = clamp(p.x + Math.cos(angle) * dist, 70, zoneW - 70);
        const sy = clamp(p.y + Math.sin(angle) * dist, 70, zoneH - 70);
        game.slender = { x: sx, y: sy, zone: p.zone, life: 7.5 };
        game.slenderCooldown = (p.zone === 'sewer' || p.zone === 'cave') ? rnd(10, 18) : rnd(18, 28);
      }
      return;
    }

    const s = game.slender;
    s.life -= dt;
    if (s.zone !== p.zone || s.life <= 0) {
      game.slender = null;
      return;
    }

    const d = Math.hypot(s.x - p.x, s.y - p.y);
    const toSlender = Math.atan2(s.y - p.y, s.x - p.x);
    let diff = Math.abs(toSlender - p.angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;

    if ((d < 340 && diff < 0.48) || d < 110) {
      sfx.slender();
      game.staticTimer = 0.55;
      game.shake = Math.min(14, game.shake + 8);
      for (let i = 0; i < 18; i++) {
        const a = rnd(0, Math.PI * 2);
        game.particles.push({
          x: s.x, y: s.y, vx: Math.cos(a) * rnd(40, 170), vy: Math.sin(a) * rnd(40, 170),
          life: 0.5, maxLife: 0.5, size: rnd(2, 4.5), color: '#111015',
        });
      }
      game.slender = null;

      if (!game.slenderFound) {
        game.slenderFound = true;
        game.score += 250;
        unlockAchievement('eighth_page');
        updateHud();
      }
    }
  }

  // ---------- zombie AI ----------
  function findDoorTargetForZombie(z, p) {
    if (z.zone !== 'surface') return null;
    const pHouse = p.houseId ? game.houses.find((h) => h.id === p.houseId) : null;
    const zHouse = z.houseId ? game.houses.find((h) => h.id === z.houseId) : null;

    if (pHouse && !zHouse) {
      let best = null;
      let bestD = Infinity;
      for (const d of pHouse.doors) {
        const cx = d.x + d.w / 2;
        const cy = d.y + d.h / 2;
        const dist = Math.hypot(z.x - cx, z.y - cy);
        if (dist < bestD) { bestD = dist; best = { x: cx, y: cy, door: d }; }
      }
      return best;
    }

    if (zHouse && !pHouse) {
      let best = null;
      let bestD = Infinity;
      for (const d of zHouse.doors) {
        const cx = d.x + d.w / 2;
        const cy = d.y + d.h / 2;
        const dist = Math.hypot(z.x - cx, z.y - cy);
        if (dist < bestD) { bestD = dist; best = { x: cx, y: cy, door: d }; }
      }
      return best;
    }

    return null;
  }

  function isPointBlockedForZombie(px, py, z) {
    const pad = z.r * 0.75;
    if (z.zone === 'sewer') {
      if (px < pad || px > game.sewer.w - pad || py < pad || py > game.sewer.h - pad) return true;
      for (const w of game.sewer.walls) {
        if (px > w.x - pad && px < w.x + w.w + pad && py > w.y - pad && py < w.y + w.h + pad) return true;
      }
      return false;
    }
    if (z.zone === 'cave') {
      if (px < pad || px > game.cave.w - pad || py < pad || py > game.cave.h - pad) return true;
      for (const w of game.cave.walls) {
        if (px > w.x - pad && px < w.x + w.w + pad && py > w.y - pad && py < w.y + w.h + pad) return true;
      }
      for (const o of game.cave.obstacles) {
        if (Math.hypot(px - o.x, py - o.y) < o.r + pad) return true;
      }
      return false;
    }
    if (px < pad || px > WORLD.w - pad || py < pad || py > WORLD.h - pad) return true;
    for (const w of game.walls) {
      if (w.interior && z.floor === 2) continue;
      if (px > w.x - pad && px < w.x + w.w + pad && py > w.y - pad && py < w.y + w.h + pad) return true;
    }
    if (z.floor === 1) {
      for (const o of game.obstacles) {
        if (Math.hypot(px - o.x, py - o.y) < o.r + pad) return true;
      }
      if (game.water && px > game.water.x - pad && py > game.water.y - pad) {
        const dk = game.dock;
        if (!dk || px < dk.x || px > dk.x + dk.w) return true;
      }
    }
    return false;
  }

  function computeSmartSteerAngle(z, baseAngle, aiLevel) {
    if (aiLevel <= 1) return baseAngle;
    const probeDist = z.r + (aiLevel >= 3 ? 28 : 22);
    const fx = z.x + Math.cos(baseAngle) * probeDist;
    const fy = z.y + Math.sin(baseAngle) * probeDist;
    if (!isPointBlockedForZombie(fx, fy, z)) return baseAngle;

    const offsets = aiLevel >= 3
      ? [0.45, -0.45, 0.9, -0.9, 1.45, -1.45, 2.0, -2.0]
      : [0.6, -0.6, 1.15, -1.15];

    // Prefer the zombie's natural flank side first so groups split around cover
    const ordered = z.flankSide > 0 ? offsets : offsets.map((o) => -o);
    for (const off of ordered) {
      const a = baseAngle + off;
      const tx = z.x + Math.cos(a) * probeDist;
      const ty = z.y + Math.sin(a) * probeDist;
      if (!isPointBlockedForZombie(tx, ty, z)) return a;
    }
    return baseAngle + z.flankSide * 1.55;
  }

  function updateZombies(dt) {
    const p = game.player;
    const diff = DIFFICULTIES[game.difficulty || selectedDifficulty] || DIFFICULTIES.medium;
    const aiLevel = diff.aiLevel;
    const cdMult = diff.abilityCdMult;

    for (let i = 0; i < game.zombies.length; i++) {
      const z = game.zombies[i];
      if (z.zone !== p.zone) continue;

      if (z.hitFlash > 0) z.hitFlash -= dt;
      if (z.attackCd > 0) z.attackCd -= dt;
      if (z.attackAnim > 0) z.attackAnim -= dt;
      if (z.doorCd > 0) z.doorCd -= dt;
      if (z.stairCd > 0) z.stairCd -= dt;
      if (z.enrageTimer > 0) z.enrageTimer -= dt;

      if (z.zone === 'surface') {
        const zH = findHouseAt(z.x, z.y);
        z.houseId = zH && houseContainsPoint(zH, z.x, z.y) ? zH.id : null;
        if (!z.houseId) z.floor = 1;
      }

      let tx = p.x;
      let ty = p.y;
      const doorTarget = findDoorTargetForZombie(z, p);

      if (doorTarget && Math.hypot(z.x - doorTarget.x, z.y - doorTarget.y) > 16) {
        tx = doorTarget.x;
        ty = doorTarget.y;
      } else if (z.zone === 'surface' && z.houseId && p.houseId === z.houseId && z.floor !== p.floor) {
        const h = game.houses.find((hh) => hh.id === z.houseId);
        if (h && h.stairs) {
          tx = h.stairs.x + h.stairs.w / 2;
          ty = h.stairs.y + h.stairs.h / 2;
          if (Math.hypot(z.x - tx, z.y - ty) < 28 && z.stairCd <= 0) {
            z.floor = p.floor;
            z.stairCd = 1.4;
          }
        }
      }

      const sameFloor = z.floor === p.floor;

      // Hard AI: lead target for fast variants (Runner / Crawler)
      if (aiLevel >= 3 && sameFloor && !doorTarget && (z.type === 'runner' || z.type === 'crawler')) {
        const leadTime = clamp(Math.hypot(p.x - z.x, p.y - z.y) / 420, 0.08, 0.38);
        tx += (p.vx || 0) * leadTime;
        ty += (p.vy || 0) * leadTime;
      }

      const dx = tx - z.x;
      const dy = ty - z.y;
      const dist = Math.hypot(dx, dy) || 1;
      const distToPlayer = Math.hypot(p.x - z.x, p.y - z.y);

      // Runner lunge
      if (z.type === 'runner' && sameFloor && !doorTarget) {
        if (z.lungeTimer > 0) {
          z.lungeTimer -= dt;
          z.x += z.lungeVx * dt;
          z.y += z.lungeVy * dt;
        } else if (z.windup > 0) {
          z.windup -= dt;
          if (z.windup <= 0) {
            z.lungeTimer = 0.34;
            z.lungeVx = (dx / dist) * z.speed * 2.55;
            z.lungeVy = (dy / dist) * z.speed * 2.55;
            z.attackCd = 2.8 * cdMult;
            z.attackAnim = 0.38;
          }
        } else if (distToPlayer > 85 && distToPlayer < 230 && z.attackCd <= 0) {
          z.windup = aiLevel >= 3 ? 0.2 : 0.28;
        }
      }

      // Tank heavy blow / ground slam with knockback
      if (z.type === 'tank' && sameFloor && !doorTarget) {
        if (z.windup > 0) {
          z.windup -= dt;
          if (z.windup <= 0) {
            sfx.slam();
            z.attackAnim = 0.45;
            game.shockwaves.push({ x: z.x, y: z.y, r: 10, maxR: 84, life: 0.32, maxLife: 0.32, color: '#ffb447' });
            if (distToPlayer < 84) {
              hurtPlayer(z.dmg);
              const ka = Math.atan2(p.y - z.y, p.x - z.x);
              p.x += Math.cos(ka) * 34;
              p.y += Math.sin(ka) * 34;
            }
            z.attackCd = 3.1 * cdMult;
          }
        } else if (distToPlayer < 66 && z.attackCd <= 0) {
          z.windup = aiLevel >= 3 ? 0.36 : 0.45;
        }
      }

      // Spitter acid spit
      if (z.type === 'spitter' && sameFloor && !doorTarget && distToPlayer < 330 && z.attackCd <= 0) {
        const lead = aiLevel >= 3 ? clamp(distToPlayer / 320, 0.05, 0.35) : 0;
        const aimX = p.x + (p.vx || 0) * lead;
        const aimY = p.y + (p.vy || 0) * lead;
        const a = Math.atan2(aimY - z.y, aimX - z.x);
        game.acidProjectiles.push({
          x: z.x + Math.cos(a) * z.r, y: z.y + Math.sin(a) * z.r,
          vx: Math.cos(a) * 320, vy: Math.sin(a) * 320,
          life: 1.35, floor: z.floor, zone: z.zone,
        });
        z.attackCd = 2.5 * cdMult;
        z.attackAnim = 0.38;
      }

      if (z.lungeTimer <= 0 && z.windup <= 0) {
        let moveFactor = z.enrageTimer > 0 ? 1.35 : 1;
        if (z.type === 'spitter' && sameFloor && !doorTarget && distToPlayer < 190) {
          moveFactor = distToPlayer < 130 ? -0.45 : (aiLevel >= 3 ? 0.45 : 0.15);
        }

        let desiredAngle = Math.atan2(dy, dx);
        if (aiLevel === 1) {
          // Easy AI: basic pursuit with slight aimless wobble
          desiredAngle += Math.sin(game.time * 1.8 + z.walkPhase) * 0.14;
        } else {
          // Hard AI: flank in the open so horde surrounds the player
          if (aiLevel >= 3 && !doorTarget && distToPlayer > 95 && distToPlayer < 270 && z.type !== 'spitter') {
            desiredAngle += z.flankSide * 0.36;
          }
          desiredAngle = computeSmartSteerAngle(z, desiredAngle, aiLevel);

          // Stuck-recovery for Medium/Hard AI
          const moved = Math.hypot(z.x - z.prevX, z.y - z.prevY);
          if (moved < z.speed * dt * 0.18) {
            z.stuckTimer += dt;
            if (z.stuckTimer > 0.45) {
              z.flankSide = -z.flankSide;
              z.stuckTimer = 0;
              desiredAngle += z.flankSide * 1.35;
            }
          } else {
            z.stuckTimer = Math.max(0, z.stuckTimer - dt * 2);
          }
        }

        z.prevX = z.x;
        z.prevY = z.y;
        z.x += Math.cos(desiredAngle) * z.speed * moveFactor * dt;
        z.y += Math.sin(desiredAngle) * z.speed * moveFactor * dt;
        z.walkPhase += dt * (z.speed * 0.11);
        z.angle = desiredAngle;
      } else {
        z.angle = Math.atan2(dy, dx);
      }

      if (z.zone === 'surface') {
        for (const d of game.doors) {
          if (d.open || d.broken) continue;
          const dcx = d.x + d.w / 2;
          const dcy = d.y + d.h / 2;
          if (Math.hypot(z.x - dcx, z.y - dcy) < z.r + 30 && z.doorCd <= 0) {
            d.hp -= z.type === 'tank' ? 28 : 11;
            z.doorCd = 0.75;
            z.attackAnim = 0.35;
            sfx.door();
            for (let k = 0; k < 5; k++) {
              game.particles.push({
                x: dcx, y: dcy, vx: rnd(-70, 70), vy: rnd(-70, 70),
                life: 0.3, maxLife: 0.3, size: 2.5, color: '#8f6b43',
              });
            }
            if (d.hp <= 0) {
              d.broken = true;
              d.open = true;
              addText(dcx, dcy, 'DOOR BREACHED!', '#ff5a4f');
            }
          }
        }
      }

      resolveObstacles(z);
      resolveWallsAndDoors(z);

      for (let j = i + 1; j < game.zombies.length; j++) {
        const o = game.zombies[j];
        if (o.zone !== z.zone || o.floor !== z.floor) continue;
        const sx = z.x - o.x;
        const sy = z.y - o.y;
        const sd = Math.hypot(sx, sy);
        const minD = z.r + o.r;
        if (sd < minD && sd > 0.001) {
          const push = (minD - sd) * 0.5;
          z.x += (sx / sd) * push;
          z.y += (sy / sd) * push;
          o.x -= (sx / sd) * push;
          o.y -= (sy / sd) * push;
        }
      }

      if (sameFloor && Math.hypot(p.x - z.x, p.y - z.y) < p.r + z.r + 2 && z.attackCd <= 0) {
        hurtPlayer(z.dmg);
        z.attackAnim = 0.4;
        if (z.type === 'tank') {
          const ka = Math.atan2(p.y - z.y, p.x - z.x);
          p.x += Math.cos(ka) * 28;
          p.y += Math.sin(ka) * 28;
        } else if (z.type === 'crawler') {
          p.slowTimer = Math.max(p.slowTimer, 1.8);
          addText(p.x, p.y - 24, 'LEG GRABBED! SLOWED', '#d28aff');
        }
        z.attackCd = 0.85;
      }
    }
  }

  // ---------- update ----------
  function updateCamera() {
    if (!game.player) return;
    const maxW = game.player.zone === 'sewer' ? game.sewer.w : game.player.zone === 'cave' ? game.cave.w : WORLD.w;
    const maxH = game.player.zone === 'sewer' ? game.sewer.h : game.player.zone === 'cave' ? game.cave.h : WORLD.h;
    game.camera.x = clamp(game.player.x - W / 2, 0, Math.max(0, maxW - W));
    game.camera.y = clamp(game.player.y - H / 2, 0, Math.max(0, maxH - H));
  }

  function update(dt) {
    game.time += dt;
    const p = game.player;
    if (!p) return;

    if (p.slowTimer > 0) p.slowTimer -= dt;

    let mx = 0;
    let my = 0;
    if (keys.has('w') || keys.has('arrowup')) my -= 1;
    if (keys.has('s') || keys.has('arrowdown')) my += 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    p.moving = mx !== 0 || my !== 0;

    const wantSprint = keys.has('shift') && p.moving && !p.exhausted && p.stamina > 0;
    p.sprinting = wantSprint;
    const prevStamina = p.stamina;
    if (p.sprinting) {
      p.stamina = Math.max(0, p.stamina - 30 * dt);
      if (p.stamina <= 0) {
        p.exhausted = true;
        addText(p.x, p.y - 22, 'EXHAUSTED!', '#ff6b57');
      }
      if (Math.random() < 0.35) {
        game.particles.push({
          x: p.x + rnd(-6, 6), y: p.y + 8, vx: rnd(-18, 18), vy: rnd(-10, 10),
          life: 0.25, maxLife: 0.25, size: 2, color: 'rgba(180,190,165,0.45)',
        });
      }
    } else {
      // Real-time stamina regeneration when not running (faster when standing still)
      const regenRate = p.moving ? 18 : 28;
      p.stamina = Math.min(100, p.stamina + regenRate * dt);
      if (p.exhausted && p.stamina >= 25) {
        p.exhausted = false;
        addText(p.x, p.y - 22, 'STAMINA RECOVERED', '#9be564');
      }
    }

    if (Math.abs(p.stamina - prevStamina) > 0.001) {
      const stamFill = document.getElementById('staminaFill');
      const stamBar = stamFill ? stamFill.parentElement : null;
      const stamText = document.getElementById('staminaText');
      if (stamFill) stamFill.style.width = `${clamp(p.stamina, 0, 100)}%`;
      if (stamBar) {
        stamBar.classList.toggle('exhausted', !!p.exhausted);
        stamBar.classList.toggle('low', !p.exhausted && p.stamina < 30);
      }
      if (stamText) stamText.textContent = p.exhausted ? `${Math.round(p.stamina)}!` : Math.round(p.stamina);
    }

    if (p.moving) {
      const len = Math.hypot(mx, my);
      const slowMult = p.slowTimer > 0 ? 0.58 : p.exhausted ? 0.84 : 1;
      const spd = p.speed * (p.sprinting ? 1.58 : 1) * slowMult;
      p.vx = (mx / len) * spd;
      p.vy = (my / len) * spd;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.walkPhase += dt * (p.sprinting ? 14 : 9);
    } else {
      p.vx = 0;
      p.vy = 0;
    }

    const maxW = p.zone === 'sewer' ? game.sewer.w : p.zone === 'cave' ? game.cave.w : WORLD.w;
    const maxH = p.zone === 'sewer' ? game.sewer.h : p.zone === 'cave' ? game.cave.h : WORLD.h;
    p.x = clamp(p.x, p.r + 8, maxW - p.r - 8);
    p.y = clamp(p.y, p.r + 8, maxH - p.r - 8);

    resolveObstacles(p);
    resolveWallsAndDoors(p);

    if (p.zone === 'surface') {
      const curHouse = findHouseAt(p.x, p.y);
      const inside = curHouse && houseContainsPoint(curHouse, p.x, p.y);
      const prevHouseId = p.houseId;
      p.houseId = inside ? curHouse.id : null;
      if (!p.houseId) p.floor = 1;
      if (prevHouseId !== p.houseId) updateHud();

      for (const h of game.houses) {
        const targetA = p.houseId === h.id ? 0.08 : 1.0;
        h.roofAlpha += (targetA - h.roofAlpha) * Math.min(1, dt * 8);
      }
    }

    p.angle = Math.atan2(mouse.y + game.camera.y - p.y, mouse.x + game.camera.x - p.x);

    // Always face Niko toward the mouse cursor position
    const absCos = Math.abs(Math.cos(p.angle));
    const absSin = Math.abs(Math.sin(p.angle));
    if (absCos >= absSin) {
      p.dirName = Math.cos(p.angle) >= 0 ? 'derecha' : 'izquierda';
    } else {
      p.dirName = Math.sin(p.angle) >= 0 ? 'abajo' : 'arriba';
    }

    if (mouse.down && WEAPONS[p.weapon].auto) tryShoot();

    if (p.reloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        const def = WEAPONS[p.weapon];
        const inv = p.inv[p.weapon];
        const take = Math.min(def.magSize - inv.ammo, inv.reserve);
        inv.ammo += take;
        inv.reserve -= take;
        p.reloading = false;
        updateHud();
      }
    }

    // Bullets
    for (let i = game.bullets.length - 1; i >= 0; i--) {
      const b = game.bullets[i];
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      let remove = b.life <= 0 || b.x < 0 || b.x > maxW || b.y < 0 || b.y > maxH;

      if (!remove && b.floor === 1 && (b.zone === 'surface' || b.zone === 'cave')) {
        const obsList = b.zone === 'cave' ? game.cave.obstacles : game.obstacles;
        for (const o of obsList) {
          if (Math.hypot(b.x - o.x, b.y - o.y) < o.r) { remove = true; break; }
        }
      }

      if (!remove) {
        const wList = b.zone === 'sewer' ? game.sewer.walls : b.zone === 'cave' ? game.cave.walls : game.walls;
        for (const w of wList) {
          if (w.interior && b.floor === 2) continue;
          if (segmentHitsRect(b.px, b.py, b.x, b.y, w.x, w.y, w.w, w.h)) { remove = true; break; }
        }
      }

      if (!remove && b.zone === 'surface') {
        for (const d of game.doors) {
          if (!d.open && !d.broken && segmentHitsRect(b.px, b.py, b.x, b.y, d.x, d.y, d.w, d.h)) {
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        const bAng = Math.atan2(b.vy, b.vx);
        for (let j = game.zombies.length - 1; j >= 0; j--) {
          const z = game.zombies[j];
          if (z.zone !== b.zone || z.floor !== b.floor || b.hitIds.has(z)) continue;
          if (Math.hypot(b.x - z.x, b.y - z.y) < z.r + 5) {
            b.hitIds.add(z);
            if (b.explosive) {
              explodeAt(b.x, b.y, 115, b.dmg, b.floor, b.zone);
              remove = true;
              break;
            } else {
              damageZombie(j, b.dmg, b.pierce, bAng);
              if (!b.pierce) { remove = true; break; }
            }
          }
        }
      } else if (b.explosive) {
        explodeAt(b.x, b.y, 115, b.dmg, b.floor, b.zone);
      }

      if (remove) game.bullets.splice(i, 1);
    }

    // Acid projectiles
    for (let i = game.acidProjectiles.length - 1; i >= 0; i--) {
      const a = game.acidProjectiles[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.life -= dt;
      let hit = a.life <= 0;
      if (!hit && p.zone === a.zone && p.floor === a.floor && Math.hypot(a.x - p.x, a.y - p.y) < p.r + 7) {
        hurtPlayer(12);
        hit = true;
      }
      if (hit) {
        game.hazards.push({
          x: a.x, y: a.y, r: 36, life: 4.5, maxLife: 4.5, dps: 10, color: '#8eff3a', floor: a.floor, zone: a.zone,
        });
        game.acidProjectiles.splice(i, 1);
      }
    }

    // Hazards
    for (let i = game.hazards.length - 1; i >= 0; i--) {
      const hz = game.hazards[i];
      hz.life -= dt;
      if (hz.zone === p.zone && hz.floor === p.floor && Math.hypot(p.x - hz.x, p.y - hz.y) < hz.r) {
        hz.tick = (hz.tick || 0) + dt;
        if (hz.tick >= 0.45) {
          hz.tick = 0;
          hurtPlayer(Math.round(hz.dps * 0.45));
        }
      }
      if (hz.life <= 0) game.hazards.splice(i, 1);
    }

    // Waves (driven by surface zombies)
    const surfaceZombies = game.zombies.filter((z) => z.zone === 'surface').length;
    if (game.waveState === 'active') {
      if (game.spawnQueue.length > 0) {
        game.spawnTimer -= dt;
        if (game.spawnTimer <= 0) {
          spawnZombie(game.spawnQueue.shift());
          game.spawnTimer = Math.max(0.28, 1.35 - game.wave * 0.1);
          updateHud();
        }
      } else if (surfaceZombies === 0) {
        onWaveCleared();
      }
    } else if (game.waveState === 'intermission') {
      const prevSec = Math.ceil(game.intermission);
      game.intermission -= dt;
      if (Math.ceil(game.intermission) !== prevSec) updateHud();
      if (game.intermission <= 0) spawnWave(game.wave + 1);
    }

    if (p.zone === 'cave' && game.cave) {
      for (const sp of game.cave.spores) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.x < 36) sp.x = game.cave.w - 36;
        if (sp.x > game.cave.w - 36) sp.x = 36;
        if (sp.y < 36) sp.y = game.cave.h - 36;
        if (sp.y > game.cave.h - 36) sp.y = 36;
      }
    }

    updateZombies(dt);
    updateSlenderman(dt);
    collectPickups();

    // Boat 20-second part attachment channel
    if (game.boat && game.boat.attaching) {
      const b = game.boat;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const wrapEl = document.getElementById('escProgressWrap');
      const fillEl = document.getElementById('escProgressFill');
      const lblEl = document.getElementById('escProgressLabel');

      if (p.zone !== 'surface' || p.floor !== 1 || Math.hypot(p.x - bx, p.y - by) > 135) {
        b.attaching = null;
        b.attachTimer = 0;
        if (wrapEl) wrapEl.classList.add('hidden');
        showMsg('MOVED TOO FAR — ATTACHMENT CANCELLED', 1.8, '#ff6b57');
      } else {
        b.attachTimer -= dt;
        const pct = clamp(1 - b.attachTimer / ATTACH_DURATION, 0, 1);
        if (wrapEl && fillEl && lblEl) {
          wrapEl.classList.remove('hidden');
          fillEl.style.width = `${Math.round(pct * 100)}%`;
          lblEl.textContent = `ATTACHING ${b.attaching.toUpperCase()}... ${Math.max(0, b.attachTimer).toFixed(1)}s`;
        }
        if (b.attachTimer <= 0) {
          const donePart = b.attaching;
          b.attached[donePart] = true;
          if (donePart === 'tools') p.escapeInv.tools = false;
          else if (donePart === 'fuel') p.escapeInv.fuelFull = false;
          else if (donePart === 'engine') p.escapeInv.engine = false;
          b.attaching = null;
          b.attachTimer = 0;
          if (wrapEl) wrapEl.classList.add('hidden');
          unlockAchievement('grease_monkey');
          sfx.craft();
          game.score += 150;
          const allReady = b.attached.tools && b.attached.fuel && b.attached.engine;
          showMsg(
            allReady ? 'BOAT READY! PRESS [E] OR [V] TO ESCAPE!' : `${donePart.toUpperCase()} ATTACHED!`,
            2.8,
            '#9be564',
          );
          updateHud();
        }
      }
    } else {
      const wrapEl = document.getElementById('escProgressWrap');
      if (wrapEl) wrapEl.classList.add('hidden');
    }

    for (let i = game.deathAnims.length - 1; i >= 0; i--) {
      const da = game.deathAnims[i];
      da.timer += dt;
      if (da.timer >= da.dur) game.deathAnims.splice(i, 1);
    }

    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }

    for (let i = game.shockwaves.length - 1; i >= 0; i--) {
      const sw = game.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) game.shockwaves.splice(i, 1);
    }

    for (let i = game.texts.length - 1; i >= 0; i--) {
      const tx = game.texts[i];
      tx.y -= 22 * dt;
      tx.timer -= dt;
      if (tx.timer <= 0) game.texts.splice(i, 1);
    }

    for (const a of game.ash) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.x < 0) a.x = WORLD.w;
      if (a.y > WORLD.h) a.y = 0;
    }

    for (const f of game.fog) {
      f.x += f.vx * dt;
      if (f.x - f.r > WORLD.w) f.x = -f.r;
    }

    if (game.msg.timer > 0) game.msg.timer -= dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - 36 * dt);
    if (game.flash > 0) game.flash = Math.max(0, game.flash - 1.6 * dt);

    const promptEl = document.getElementById('interactPrompt');
    const near = findNearestInteractable();
    if (near) {
      promptEl.textContent = near.label;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }

    updateCamera();
  }

  // ---------- rendering ----------
  function drawZombie(z) {
    const def = ZOMBIE_TYPES[z.type] || ZOMBIE_TYPES.common;
    const sheet = ZOMBIE_SHEETS[def.sheet];
    const dirIdx = zombieDirIdx(z.angle);

    ctx.save();
    ctx.translate(z.x, z.y);

    if (z.windup > 0) {
      ctx.strokeStyle = z.type === 'tank' ? 'rgba(255,180,71,0.85)' : 'rgba(255,70,70,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, z.r + 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(1, 6, z.r * 1.05, z.r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    let animKey = 'walk';
    let frameIdx = Math.floor(z.walkPhase * 1.35) % ZOMBIE_ATLAS.anims.walk.frames;
    if (z.hitFlash > 0) {
      animKey = 'hit';
      frameIdx = 0;
    } else if (z.attackAnim > 0) {
      animKey = 'attack';
      const pct = clamp(1 - z.attackAnim / 0.4, 0, 0.99);
      frameIdx = Math.floor(pct * ZOMBIE_ATLAS.anims.attack.frames);
    }

    const anim = ZOMBIE_ATLAS.anims[animKey];
    const row = dirIdx * 5 + anim.idx;
    const cell = ZOMBIE_ATLAS.cell;

    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      const ds = def.drawSize;
      ctx.drawImage(
        sheet,
        frameIdx * cell, row * cell, cell, cell,
        -ds / 2, -ds / 2 - 4, ds, ds,
      );
      ctx.imageSmoothingEnabled = prevSmooth;
    } else {
      ctx.fillStyle = def.barColor;
      ctx.beginPath();
      ctx.arc(0, 0, z.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Health bar: always shown for special zombies; shown when damaged for common zombies
    if (def.special || z.hp < z.maxHp) {
      const bw = Math.max(28, z.r * 2.2);
      const bh = def.special ? 5 : 4;
      const by = z.y - def.drawSize * 0.48;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(z.x - bw / 2 - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = def.barColor || '#d94848';
      ctx.fillRect(z.x - bw / 2, by, bw * clamp(z.hp / z.maxHp, 0, 1), bh);
      if (def.special) {
        ctx.fillStyle = def.barColor;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(def.name.toUpperCase(), z.x, by - 3);
      }
    }
  }

  function drawDeathAnims(zone, floor) {
    const cell = ZOMBIE_ATLAS.cell;
    for (const da of game.deathAnims) {
      if (da.zone !== zone || (zone === 'surface' && da.floor !== floor)) continue;
      const sheet = ZOMBIE_SHEETS[da.sheet];
      if (!sheet || !sheet.complete || sheet.naturalWidth === 0) continue;
      const pct = clamp(da.timer / da.dur, 0, 0.99);
      const frameIdx = Math.floor(pct * ZOMBIE_ATLAS.anims.death.frames);
      const row = da.dirIdx * 5 + ZOMBIE_ATLAS.anims.death.idx;
      ctx.save();
      ctx.globalAlpha = clamp(1 - (da.timer / da.dur) * 0.55, 0.25, 1);
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sheet,
        frameIdx * cell, row * cell, cell, cell,
        da.x - da.drawSize / 2, da.y - da.drawSize / 2 - 4, da.drawSize, da.drawSize,
      );
      ctx.imageSmoothingEnabled = prevSmooth;
      ctx.restore();
    }
  }

  function drawSlenderman(s) {
    ctx.save();
    ctx.translate(s.x, s.y);

    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(8, 8, 12, 0.9)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.sin(game.time * 3 + i) * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(a + 0.25) * 34, Math.sin(a + 0.25) * 34);
      ctx.stroke();
    }

    ctx.fillStyle = '#09090c';
    ctx.fillRect(-10, -24, 20, 42);
    ctx.fillStyle = '#e5e2dc';
    ctx.beginPath();
    ctx.ellipse(0, -30, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPlayer(p) {
    ctx.save();
    ctx.translate(p.x, p.y);

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 6, p.r * 1.05, p.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.character === 'niko') {
      const frames = nikoSprites[p.dirName] || nikoSprites.abajo;
      const frameIdx = p.moving ? Math.floor(p.walkPhase * 0.7) % 4 : 0;
      const img = frames[frameIdx];

      // Aimed weapon under/beside Niko
      ctx.save();
      ctx.rotate(p.angle);
      const gun = GUN_SHAPES[p.weapon] || GUN_SHAPES.pistol;
      ctx.fillStyle = '#252a2e';
      ctx.fillRect(p.r - 2 - gun.stock, -gun.thick / 2, gun.len + gun.stock, gun.thick);
      ctx.fillStyle = '#8b97a2';
      ctx.fillRect(p.r + gun.len - 5, -gun.thick / 2 + 1, 5, gun.thick - 2);
      ctx.restore();

      if (img && img.complete && img.naturalWidth > 0) {
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        const dw = 38;
        const dh = 50;
        ctx.drawImage(img, -dw / 2, -dh / 2 - 6, dw, dh);
        ctx.imageSmoothingEnabled = prevSmooth;
      } else {
        ctx.fillStyle = '#d49a47';
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.rotate(p.angle);

      const gun = GUN_SHAPES[p.weapon] || GUN_SHAPES.pistol;
      ctx.fillStyle = '#252a2e';
      ctx.fillRect(p.r - 2 - gun.stock, -gun.thick / 2, gun.len + gun.stock, gun.thick);
      ctx.fillStyle = '#8b97a2';
      ctx.fillRect(p.r + gun.len - 5, -gun.thick / 2 + 1, 5, gun.thick - 2);

      ctx.fillStyle = '#3d4f3a';
      ctx.beginPath();
      ctx.ellipse(-1, 0, p.r * 0.78, p.r * 1.02, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d4b496';
      ctx.beginPath();
      ctx.arc(2, 0, p.r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#263024';
      ctx.beginPath();
      ctx.arc(-1, 0, p.r * 0.54, Math.PI * 0.55, Math.PI * 1.45);
      ctx.fill();
    }

    ctx.restore();

    if (p.reloading && p.reloadDur > 0) {
      const pct = 1 - p.reloadTimer / p.reloadDur;
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
    }
  }

  function drawHouses() {
    const p = game.player;
    for (const h of game.houses) {
      const playerInside = p && p.houseId === h.id;
      const showFloor = playerInside ? p.floor : 1;

      ctx.fillStyle = showFloor === 2 ? (h.style.floor2 || '#2b241d') : h.style.floor;
      ctx.fillRect(h.x, h.y, h.w, h.h);

      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      for (let fy = h.y + 18; fy < h.y + h.h; fy += 18) {
        ctx.beginPath();
        ctx.moveTo(h.x + 12, fy);
        ctx.lineTo(h.x + h.w - 12, fy);
        ctx.stroke();
      }

      for (const dec of h.interiorDecor) {
        if (dec.floor !== showFloor) continue;
        ctx.save();
        ctx.translate(dec.x, dec.y);
        ctx.rotate(dec.angle);
        ctx.fillStyle = dec.kind === 'bed' ? '#4a2f2f'
          : dec.kind === 'sofa' ? '#36423a'
          : dec.kind === 'bench' ? '#4b4032'
          : dec.kind === 'desk' ? '#42392d'
          : '#4a3a2a';
        ctx.fillRect(-dec.w / 2, -dec.h / 2, dec.w, dec.h);
        ctx.restore();
      }

      if (h.stairs) {
        const s = h.stairs;
        ctx.fillStyle = '#3a2e22';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#5c4936';
        ctx.lineWidth = 2;
        for (let sy = s.y + 8; sy < s.y + s.h; sy += 10) {
          ctx.beginPath();
          ctx.moveTo(s.x + 3, sy);
          ctx.lineTo(s.x + s.w - 3, sy);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd27a';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(showFloor === 2 ? '▼ 1F' : '▲ 2F', s.x + s.w / 2, s.y + s.h / 2 + 4);
      }

      for (const c of h.containers) {
        if (c.floor !== showFloor) continue;
        ctx.fillStyle = c.searched ? '#2c302b' : '#5e4b32';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = c.searched ? '#3e433c' : '#ffd27a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c.x, c.y, c.w, c.h);
      }

      for (const w of game.walls) {
        if (w.houseId !== h.id) continue;
        if (w.interior && showFloor === 2) continue;
        ctx.fillStyle = w.interior ? '#383a34' : h.style.wall;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#22241f';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      if (h.roofAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = h.roofAlpha;
        ctx.fillStyle = h.style.roof;
        ctx.fillRect(h.x - 4, h.y - 4, h.w + 8, h.h + 8);

        ctx.strokeStyle = 'rgba(15, 16, 14, 0.45)';
        ctx.lineWidth = 2;
        for (let rx = h.x + 12; rx < h.x + h.w; rx += 16) {
          ctx.beginPath();
          ctx.moveTo(rx, h.y);
          ctx.lineTo(rx, h.y + h.h);
          ctx.stroke();
        }

        ctx.fillStyle = h.style.accent;
        ctx.globalAlpha = h.roofAlpha * 0.35;
        ctx.fillRect(h.x + 22, h.y + 20, h.w * 0.32, h.h * 0.28);
        ctx.globalAlpha = h.roofAlpha;

        if (h.stories === 2) {
          ctx.strokeStyle = '#5a5046';
          ctx.lineWidth = 3;
          ctx.strokeRect(h.x + 14, h.y + 14, h.w - 28, h.h - 28);
          ctx.fillStyle = 'rgba(255, 210, 122, 0.9)';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(h.name.toUpperCase(), h.x + h.w / 2, h.y + h.h / 2 + 4);
        } else {
          ctx.fillStyle = 'rgba(210, 225, 195, 0.72)';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(h.name.toUpperCase(), h.x + h.w / 2, h.y + h.h / 2 + 4);
        }
        ctx.restore();
      }

      for (const d of h.doors) {
        const dcx = d.x + d.w / 2;
        const dcy = d.y + d.h / 2;

        if (d.broken) {
          ctx.fillStyle = 'rgba(110, 82, 48, 0.38)';
          ctx.fillRect(d.x, d.y, 8, 8);
          continue;
        }

        if (d.open) {
          ctx.fillStyle = '#8b643b';
          if (d.orientation === 'h') ctx.fillRect(d.x, d.y, 7, d.w * 0.75);
          else ctx.fillRect(d.x, d.y, d.h * 0.75, 7);
        } else {
          ctx.fillStyle = '#8b643b';
          ctx.fillRect(d.x, d.y, d.w, d.h);
          ctx.strokeStyle = '#ffd27a';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(d.x, d.y, d.w, d.h);
        }

        const pulse = 0.65 + 0.35 * Math.sin(game.time * 4.5);
        ctx.fillStyle = d.open ? `rgba(155, 229, 100, ${pulse})` : `rgba(255, 210, 122, ${pulse})`;
        ctx.beginPath();
        ctx.arc(dcx, dcy, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (p && p.floor === 1 && Math.hypot(p.x - dcx, p.y - dcy) < 120) {
          ctx.fillStyle = 'rgba(14, 18, 13, 0.85)';
          ctx.fillRect(dcx - 11, dcy - 22, 22, 14);
          ctx.strokeStyle = '#ffd27a';
          ctx.lineWidth = 1;
          ctx.strokeRect(dcx - 11, dcy - 22, 22, 14);
          ctx.fillStyle = '#ffd27a';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('E', dcx, dcy - 11);
        }
      }
    }
  }

  function drawNotes() {
    const p = game.player;
    for (const n of game.notes) {
      if (n.zone !== p.zone) continue;
      const pulse = 0.6 + 0.4 * Math.sin(game.time * 4 + n.x);
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.shadowColor = n.read ? '#7c8f76' : '#ffd27a';
      ctx.shadowBlur = n.read ? 4 : 12 * pulse;
      ctx.fillStyle = n.read ? '#9aa392' : '#f2e8cf';
      ctx.fillRect(-7, -9, 14, 18);
      ctx.strokeStyle = '#4a4231';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, -4); ctx.lineTo(4, -4);
      ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
      ctx.moveTo(-4, 4); ctx.lineTo(2, 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderSewer() {
    const s = game.sewer;
    ctx.fillStyle = '#090c09';
    ctx.fillRect(0, 0, s.w, s.h);

    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < s.w; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s.h); ctx.stroke();
    }
    for (let y = 0; y < s.h; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s.w, y); ctx.stroke();
    }

    // Toxic sewer canal
    const c = s.canal;
    ctx.fillStyle = '#1d3b17';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.fillStyle = `rgba(138, 235, 65, ${0.22 + 0.08 * Math.sin(game.time * 3)})`;
    ctx.fillRect(c.x, c.y + 10, c.w, c.h - 20);

    // Corpses & blood pools in sewer
    for (const cp of s.corpses) {
      ctx.fillStyle = 'rgba(95, 16, 16, 0.55)';
      ctx.beginPath(); ctx.arc(cp.x, cp.y, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#33302b';
      ctx.fillRect(cp.x - 10, cp.y - 5, 20, 10);
    }

    // Steam vents
    for (const sv of s.steamVents) {
      const r = 18 + 10 * Math.sin(game.time * 3 + sv.x);
      ctx.fillStyle = 'rgba(160, 200, 165, 0.08)';
      ctx.beginPath(); ctx.arc(sv.x, sv.y, r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(195, 45, 45, 0.78)';
    for (const g of s.graffiti) ctx.fillText(g.text, g.x, g.y);

    for (const ct of s.containers) {
      ctx.fillStyle = ct.searched ? '#2c302b' : '#5e4b32';
      ctx.fillRect(ct.x, ct.y, ct.w, ct.h);
      ctx.strokeStyle = ct.searched ? '#3e433c' : '#ffd27a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ct.x, ct.y, ct.w, ct.h);
    }

    for (const l of s.ladders) {
      ctx.fillStyle = '#232824';
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9be564'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#9be564'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText('EXIT', l.x, l.y + 3);
    }

    ctx.fillStyle = '#333835';
    for (const w of s.walls) {
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = '#1b1e1c'; ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    drawNotes();

    for (const hz of game.hazards) {
      if (hz.zone !== 'sewer') continue;
      ctx.fillStyle = `rgba(140, 240, 60, ${clamp(hz.life / hz.maxLife, 0, 1) * 0.42})`;
      ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill();
    }

    drawDeathAnims('sewer', 1);
    for (const z of game.zombies) {
      if (z.zone === 'sewer') drawZombie(z);
    }

    if (game.slender && game.slender.zone === 'sewer') drawSlenderman(game.slender);
    drawPlayer(game.player);

    for (const b of game.bullets) {
      if (b.zone !== 'sewer') continue;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.explosive ? 4 : 2.2;
      ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    for (const l of s.lights) {
      const flk = 0.65 + 0.35 * Math.sin(game.time * 14 + l.flicker);
      const g = ctx.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r);
      g.addColorStop(0, `${l.color}${0.24 * flk})`);
      g.addColorStop(1, `${l.color}0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function renderCave() {
    const cv = game.cave;
    ctx.fillStyle = '#070609';
    ctx.fillRect(0, 0, cv.w, cv.h);

    // Subtle rocky cavern floor texture
    ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
    for (let x = 40; x < cv.w; x += 64) {
      for (let y = 40; y < cv.h; y += 64) {
        if (((x + y) / 64) % 2 === 0) ctx.fillRect(x, y, 24, 24);
      }
    }

    // Rusted mine cart tracks
    ctx.strokeStyle = '#3b322d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(140, 780); ctx.lineTo(1060, 560);
    ctx.moveTo(140, 794); ctx.lineTo(1060, 574);
    ctx.stroke();

    // Ritual altar in deep chamber
    if (cv.ritualAltar) {
      const ra = cv.ritualAltar;
      const pulse = 0.55 + 0.45 * Math.sin(game.time * 3.2);
      ctx.strokeStyle = `rgba(195, 32, 52, ${0.45 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ra.x, ra.y, ra.r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(ra.x, ra.y, ra.r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(130, 18, 30, 0.35)';
      ctx.beginPath(); ctx.arc(ra.x, ra.y, ra.r * 0.58, 0, Math.PI * 2); ctx.fill();
    }

    // Corpses & blood pools
    for (const cp of cv.corpses) {
      ctx.fillStyle = 'rgba(105, 14, 20, 0.62)';
      ctx.beginPath(); ctx.arc(cp.x, cp.y, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d2827';
      ctx.fillRect(cp.x - 10, cp.y - 5, 20, 10);
    }

    // Carved horror warnings
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(205, 48, 62, 0.8)';
    for (const g of cv.graffiti) ctx.fillText(g.text, g.x, g.y);

    // Lootable containers
    for (const ct of cv.containers) {
      ctx.fillStyle = ct.searched ? '#28262b' : '#5e4732';
      ctx.fillRect(ct.x, ct.y, ct.w, ct.h);
      ctx.strokeStyle = ct.searched ? '#3e3b42' : '#ffd27a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ct.x, ct.y, ct.w, ct.h);
    }

    // Cave exits
    for (const ex of cv.exits) {
      ctx.fillStyle = '#1f1c22';
      ctx.beginPath(); ctx.arc(ex.x, ex.y, ex.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff8a47'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#ffd27a'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText('EXIT', ex.x, ex.y + 3);
    }

    // Glowing crystals
    for (const cr of cv.crystals) {
      const pulse = 0.7 + 0.3 * Math.sin(game.time * 4 + cr.x);
      ctx.save();
      ctx.translate(cr.x, cr.y);
      ctx.fillStyle = cr.color;
      ctx.globalAlpha = 0.85 * pulse;
      ctx.beginPath();
      ctx.moveTo(0, -cr.r);
      ctx.lineTo(cr.r * 0.65, 0);
      ctx.lineTo(0, cr.r * 0.8);
      ctx.lineTo(-cr.r * 0.65, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Stalagmites & mine carts
    for (const o of cv.obstacles) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle || 0);
      if (o.kind === 'minecart') {
        ctx.fillStyle = '#3f3530';
        ctx.fillRect(-18, -12, 36, 24);
        ctx.strokeStyle = '#1f1a18';
        ctx.lineWidth = 2;
        ctx.strokeRect(-18, -12, 36, 24);
      } else {
        ctx.fillStyle = '#252229';
        ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#37323d';
        ctx.beginPath(); ctx.arc(-3, -3, o.r * 0.65, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Rock cavern walls
    for (const w of cv.walls) {
      ctx.fillStyle = '#242028';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = '#121015';
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    drawNotes();

    for (const hz of game.hazards) {
      if (hz.zone !== 'cave') continue;
      ctx.fillStyle = `rgba(140, 240, 60, ${clamp(hz.life / hz.maxLife, 0, 1) * 0.42})`;
      ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill();
    }

    drawDeathAnims('cave', 1);
    for (const z of game.zombies) {
      if (z.zone === 'cave') drawZombie(z);
    }

    if (game.slender && game.slender.zone === 'cave') drawSlenderman(game.slender);
    drawPlayer(game.player);

    for (const b of game.bullets) {
      if (b.zone !== 'cave') continue;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.explosive ? 4 : 2.2;
      ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    for (const a of game.acidProjectiles) {
      if (a.zone !== 'cave') continue;
      ctx.fillStyle = '#9eff47';
      ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Floating cave spores
    for (const sp of cv.spores) {
      ctx.fillStyle = `rgba(210, 180, 200, ${0.18 + 0.14 * Math.sin(game.time * 2.5 + sp.phase)})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.s, 0, Math.PI * 2); ctx.fill();
    }

    for (const l of cv.lights) {
      const flk = 0.65 + 0.35 * Math.sin(game.time * 13 + l.flicker);
      const g = ctx.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r);
      g.addColorStop(0, `${l.color}${0.26 * flk})`);
      g.addColorStop(1, `${l.color}0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function renderMinimap() {
    if (!mctx || !game.player) return;
    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;

    mctx.fillStyle = '#0c100b';
    mctx.fillRect(0, 0, mw, mh);

    if (game.player.zone === 'sewer') {
      const sx = mw / game.sewer.w;
      const sy = mh / game.sewer.h;
      mctx.fillStyle = '#333835';
      for (const w of game.sewer.walls) mctx.fillRect(w.x * sx, w.y * sy, w.w * sx, w.h * sy);
      mctx.fillStyle = '#9be564';
      for (const l of game.sewer.ladders) mctx.fillRect(l.x * sx - 2, l.y * sy - 2, 4, 4);
      mctx.fillStyle = '#ff4b4b';
      for (const z of game.zombies) {
        if (z.zone === 'sewer') mctx.fillRect(z.x * sx - 1.5, z.y * sy - 1.5, 3, 3);
      }
      const p = game.player;
      mctx.fillStyle = '#9be564';
      mctx.beginPath(); mctx.arc(p.x * sx, p.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
      return;
    }

    if (game.player.zone === 'cave') {
      const sx = mw / game.cave.w;
      const sy = mh / game.cave.h;
      mctx.fillStyle = '#3a3340';
      for (const w of game.cave.walls) mctx.fillRect(w.x * sx, w.y * sy, w.w * sx, w.h * sy);
      mctx.fillStyle = '#ff8a47';
      for (const ex of game.cave.exits) mctx.fillRect(ex.x * sx - 2.5, ex.y * sy - 2.5, 5, 5);
      mctx.fillStyle = '#ff4b4b';
      for (const z of game.zombies) {
        if (z.zone === 'cave') mctx.fillRect(z.x * sx - 1.5, z.y * sy - 1.5, 3, 3);
      }
      const p = game.player;
      mctx.fillStyle = '#9be564';
      mctx.beginPath(); mctx.arc(p.x * sx, p.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
      return;
    }

    const sx = mw / WORLD.w;
    const sy = mh / WORLD.h;

    mctx.fillStyle = '#202620';
    for (const r of game.roads) mctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);

    if (game.railroad) {
      mctx.fillStyle = '#3a322a';
      mctx.fillRect(game.railroad.x * sx, game.railroad.y * sy, game.railroad.w * sx, game.railroad.h * sy);
    }

    for (const h of game.houses) {
      mctx.fillStyle = h.stories === 2 ? '#594b3c' : '#434a3f';
      mctx.fillRect(h.x * sx, h.y * sy, h.w * sx, h.h * sy);
    }

    mctx.fillStyle = '#ff8a47';
    for (const ce of game.caveEntrances) {
      mctx.beginPath(); mctx.arc(ce.x * sx, ce.y * sy, 3, 0, Math.PI * 2); mctx.fill();
    }

    if (game.water) {
      mctx.fillStyle = '#143347';
      mctx.fillRect(game.water.x * sx, game.water.y * sy, game.water.w * sx, game.water.h * sy);
    }
    if (game.dock) {
      mctx.fillStyle = '#755336';
      mctx.fillRect(game.dock.x * sx, game.dock.y * sy, game.dock.w * sx, game.dock.h * sy);
    }
    if (game.gasStation) {
      mctx.fillStyle = '#ff8a47';
      mctx.fillRect(game.gasStation.x * sx, game.gasStation.y * sy, game.gasStation.w * sx, game.gasStation.h * sy);
    }
    if (game.boat) {
      mctx.fillStyle = '#6ce5ff';
      mctx.fillRect(game.boat.x * sx - 1, game.boat.y * sy - 1, 6, 4);
    }
    for (const ei of game.escapeItems) {
      if (ei.collected) continue;
      mctx.fillStyle = ei.color;
      mctx.beginPath();
      mctx.arc(ei.x * sx, ei.y * sy, 3.2, 0, Math.PI * 2);
      mctx.fill();
    }

    for (const pk of game.pickups) {
      if (pk.consumed) continue;
      mctx.fillStyle = pk.type === 'med' ? '#9be564' : pk.type === 'ammo' ? '#ffd27a' : '#6ce5ff';
      mctx.fillRect(pk.x * sx - 1.5, pk.y * sy - 1.5, 3, 3);
    }

    for (const n of game.notes) {
      if (n.zone === 'surface' && !n.read) {
        mctx.fillStyle = '#ffffff';
        mctx.fillRect(n.x * sx - 1, n.y * sy - 1, 2.5, 2.5);
      }
    }

    mctx.fillStyle = '#ff4b4b';
    for (const z of game.zombies) {
      if (z.zone === 'surface') mctx.fillRect(z.x * sx - 1.5, z.y * sy - 1.5, 3, 3);
    }

    const p = game.player;
    mctx.save();
    mctx.translate(p.x * sx, p.y * sy);
    mctx.rotate(p.angle);
    mctx.fillStyle = '#9be564';
    mctx.beginPath();
    mctx.moveTo(5, 0); mctx.lineTo(-4, -3.5); mctx.lineTo(-4, 3.5);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
  }

  function render() {
    ctx.fillStyle = '#111610';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const shakeX = game.shake > 0 ? rnd(-game.shake, game.shake) : 0;
    const shakeY = game.shake > 0 ? rnd(-game.shake, game.shake) : 0;
    ctx.translate(-game.camera.x + shakeX, -game.camera.y + shakeY);

    if (game.player.zone === 'sewer') {
      renderSewer();
    } else if (game.player.zone === 'cave') {
      renderCave();
    } else {
      for (const r of game.roads) {
        ctx.fillStyle = '#1b1f1b';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = 'rgba(210, 195, 110, 0.22)';
        ctx.setLineDash([22, 22]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (r.dir === 'h') { ctx.moveTo(r.x, r.y + r.h / 2); ctx.lineTo(r.x + r.w, r.y + r.h / 2); }
        else { ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // South-East Harbor Water, Wooden Dock & Escape Boat
      if (game.water) {
        const wt = game.water;
        ctx.fillStyle = '#0d2230';
        ctx.fillRect(wt.x, wt.y, wt.w, wt.h);
        ctx.fillStyle = '#17384d';
        ctx.fillRect(wt.x, wt.y, wt.w, 12);
        ctx.strokeStyle = 'rgba(120, 210, 255, 0.16)';
        ctx.lineWidth = 2;
        for (let wy = wt.y + 28; wy < wt.y + wt.h; wy += 32) {
          const shift = Math.sin(game.time * 2 + wy) * 14;
          ctx.beginPath();
          ctx.moveTo(wt.x + 20 + shift, wy);
          ctx.lineTo(wt.x + wt.w - 20 + shift, wy);
          ctx.stroke();
        }
      }
      if (game.dock) {
        const dk = game.dock;
        ctx.fillStyle = '#4f3722';
        ctx.fillRect(dk.x, dk.y, dk.w, dk.h);
        ctx.strokeStyle = '#291c11';
        ctx.lineWidth = 2;
        for (let py = dk.y + 10; py < dk.y + dk.h; py += 14) {
          ctx.beginPath(); ctx.moveTo(dk.x, py); ctx.lineTo(dk.x + dk.w, py); ctx.stroke();
        }
        ctx.fillStyle = '#6e4e32';
        for (const [px, py] of [[dk.x + 6, dk.y + 10], [dk.x + dk.w - 6, dk.y + 10], [dk.x + 6, dk.y + dk.h - 10], [dk.x + dk.w - 6, dk.y + dk.h - 10]]) {
          ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (game.boat) {
        const bt = game.boat;
        const bCx = bt.x + bt.w / 2;
        const bCy = bt.y + bt.h / 2;
        ctx.save();
        ctx.translate(bCx, bCy);
        ctx.rotate(bt.angle || 0);
        // Hull
        ctx.fillStyle = bt.attached.tools ? '#c8d4dc' : '#73655b';
        ctx.beginPath();
        ctx.moveTo(bt.w / 2, 0);
        ctx.lineTo(bt.w * 0.2, -bt.h / 2);
        ctx.lineTo(-bt.w / 2, -bt.h / 2 + 4);
        ctx.lineTo(-bt.w / 2, bt.h / 2 - 4);
        ctx.lineTo(bt.w * 0.2, bt.h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#252b30';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Deck
        ctx.fillStyle = '#2b333a';
        ctx.fillRect(-bt.w * 0.34, -bt.h * 0.32, bt.w * 0.56, bt.h * 0.64);
        // Engine block at stern
        if (bt.attached.engine) {
          ctx.fillStyle = '#6ce5ff';
          ctx.fillRect(-bt.w / 2 - 6, -8, 10, 16);
        }
        // Fuel tank
        if (bt.attached.fuel) {
          ctx.fillStyle = '#ff6b47';
          ctx.fillRect(-bt.w * 0.28, -9, 14, 18);
        }
        ctx.restore();

        const allReady = bt.attached.tools && bt.attached.fuel && bt.attached.engine;
        const pulse = 0.65 + 0.35 * Math.sin(game.time * 4.5);
        ctx.strokeStyle = allReady ? `rgba(155, 229, 100, ${pulse})` : `rgba(108, 229, 255, ${pulse * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bCx, bCy, 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = allReady ? '#9be564' : '#6ce5ff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(allReady ? 'ESCAPE BOAT [READY]' : 'ESCAPE BOAT', bCx, bt.y - 14);
      }

      // Sector-4 Gas Station
      if (game.gasStation) {
        const gs = game.gasStation;
        ctx.fillStyle = '#232629';
        ctx.fillRect(gs.x, gs.y, gs.w, gs.h);
        ctx.strokeStyle = '#ff8a47';
        ctx.lineWidth = 2;
        ctx.strokeRect(gs.x, gs.y, gs.w, gs.h);
        // Canopy roof strip
        ctx.fillStyle = '#332824';
        ctx.fillRect(gs.x + 12, gs.y + 14, gs.w - 24, 34);
        ctx.fillStyle = '#ff8a47';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SECTOR-4 GAS STATION', gs.x + gs.w / 2, gs.y + 35);
        for (const pm of gs.pumps) {
          ctx.fillStyle = '#b53a2a';
          ctx.fillRect(pm.x - 14, pm.y - 14, 28, 28);
          ctx.strokeStyle = '#ffd27a';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(pm.x - 14, pm.y - 14, 28, 28);
          ctx.fillStyle = '#ffd27a';
          ctx.font = 'bold 9px monospace';
          ctx.fillText('FUEL', pm.x, pm.y + 3);
        }
      }

      if (game.station) {
        const st = game.station;
        ctx.fillStyle = '#26292b';
        ctx.fillRect(st.x, st.y, st.w, st.h);
        ctx.fillStyle = '#c4a443';
        ctx.fillRect(st.x, st.y + st.h - 6, st.w, 6);
      }
      if (game.railroad) {
        const rr = game.railroad;
        ctx.fillStyle = '#1e1b18';
        ctx.fillRect(rr.x, rr.y, rr.w, rr.h);
        ctx.fillStyle = '#473626';
        for (let tx = rr.x + 8; tx < rr.x + rr.w; tx += 22) ctx.fillRect(tx, rr.y + 6, 8, rr.h - 12);
        ctx.fillStyle = '#6c7278';
        ctx.fillRect(rr.x, rr.y + 14, rr.w, 4);
        ctx.fillRect(rr.x, rr.y + rr.h - 18, rr.w, 4);
      }

      for (const tc of game.trainCars) {
        ctx.save();
        ctx.translate(tc.x + tc.w / 2, tc.y + tc.h / 2);
        ctx.rotate(tc.angle);
        ctx.fillStyle = tc.kind === 'loco' ? '#4a2b2b' : tc.kind === 'freight' ? '#464134' : '#354247';
        ctx.fillRect(-tc.w / 2, -tc.h / 2, tc.w, tc.h);
        ctx.strokeStyle = '#1b1f22'; ctx.lineWidth = 2; ctx.strokeRect(-tc.w / 2, -tc.h / 2, tc.w, tc.h);
        ctx.fillStyle = '#1a2024';
        for (let wx = -tc.w / 2 + 16; wx < tc.w / 2 - 16; wx += 24) ctx.fillRect(wx, -tc.h / 2 + 7, 14, tc.h - 14);
        ctx.restore();
      }

      for (const m of game.manholes) {
        ctx.fillStyle = '#272b28';
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d4a644'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#d4a644'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
        ctx.fillText('SEWER', m.x, m.y + 3);
      }

      for (const ce of game.caveEntrances) {
        ctx.fillStyle = '#1b181f';
        ctx.beginPath(); ctx.arc(ce.x, ce.y, ce.r + 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#070609';
        ctx.beginPath(); ctx.arc(ce.x, ce.y, ce.r - 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ff7847'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#ff9d66'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
        ctx.fillText('CAVE', ce.x, ce.y + 3);
      }

      for (const d of game.decals) {
        ctx.fillStyle = d.kind === 'crater' ? `rgba(10, 10, 10, ${d.a})` : `rgba(88, 18, 18, ${d.a})`;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      }

      for (const hz of game.hazards) {
        if (hz.zone !== 'surface' || hz.floor !== game.player.floor) continue;
        ctx.fillStyle = `rgba(140, 240, 60, ${clamp(hz.life / hz.maxLife, 0, 1) * 0.42})`;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill();
      }

      if (game.player.floor === 1) {
        for (const pk of game.pickups) {
          if (pk.consumed || pk.zone !== 'surface') continue;
          ctx.save();
          ctx.translate(pk.x, pk.y);
          if (pk.type === 'med') {
            ctx.fillStyle = '#e8f5e9'; ctx.fillRect(-10, -8, 20, 16);
            ctx.fillStyle = '#d32f2f'; ctx.fillRect(-2, -5, 4, 10); ctx.fillRect(-5, -2, 10, 4);
          } else if (pk.type === 'ammo') {
            ctx.fillStyle = '#5b6642'; ctx.fillRect(-11, -8, 22, 16);
            ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.5; ctx.strokeRect(-11, -8, 22, 16);
            ctx.fillStyle = '#ffd27a'; ctx.fillRect(-6, -2, 12, 4);
          } else if (pk.type === 'weapon') {
            const def = WEAPONS[pk.weapon];
            ctx.shadowColor = def.color; ctx.shadowBlur = 14;
            ctx.fillStyle = '#1f2620'; ctx.fillRect(-14, -9, 28, 18);
            ctx.strokeStyle = def.color; ctx.lineWidth = 2; ctx.strokeRect(-14, -9, 28, 18);
            ctx.fillStyle = def.color; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
            ctx.fillText(def.name.toUpperCase(), 0, 3);
          }
          ctx.restore();
        }
      }

      for (const o of game.obstacles) {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(o.angle || 0);
        if (o.kind === 'car' || o.kind === 'bus') {
          const len = o.kind === 'bus' ? 68 : 48;
          const wid = o.kind === 'bus' ? 28 : 24;
          ctx.fillStyle = o.kind === 'bus' ? '#6e5c2b' : '#4a3532';
          ctx.fillRect(-len / 2, -wid / 2, len, wid);
          ctx.fillStyle = '#1d2226';
          ctx.fillRect(-len * 0.25, -wid * 0.36, len * 0.5, wid * 0.72);
        } else if (o.kind === 'dumpster') {
          ctx.fillStyle = '#2d4736'; ctx.fillRect(-22, -14, 44, 28);
          ctx.strokeStyle = '#1c2920'; ctx.strokeRect(-22, -14, 44, 28);
        } else if (o.kind === 'container') {
          ctx.fillStyle = '#3b4856'; ctx.fillRect(-28, -16, 56, 32);
          ctx.strokeStyle = '#202830'; ctx.lineWidth = 2; ctx.strokeRect(-28, -16, 56, 32);
          ctx.strokeStyle = '#536475'; ctx.lineWidth = 1;
          for (let rx = -20; rx <= 20; rx += 10) {
            ctx.beginPath(); ctx.moveTo(rx, -14); ctx.lineTo(rx, 14); ctx.stroke();
          }
        } else if (o.kind === 'barrel') {
          ctx.fillStyle = '#4e2b24'; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
          if (o.fire) {
            ctx.fillStyle = `rgba(255, 145, 45, ${0.6 + 0.4 * Math.sin(game.time * 16 + o.x)})`;
            ctx.beginPath(); ctx.arc(0, 0, o.r * 0.65, 0, Math.PI * 2); ctx.fill();
          }
        } else if (o.kind === 'pine') {
          ctx.fillStyle = '#182417'; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#233320'; ctx.beginPath(); ctx.arc(-2, -2, o.r * 0.68, 0, Math.PI * 2); ctx.fill();
          if (o.slenderMark) {
            ctx.strokeStyle = 'rgba(220,220,210,0.6)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
          }
        } else if (o.kind === 'tree') {
          ctx.fillStyle = '#2a241d'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.45, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#3b3329'; ctx.lineWidth = 3;
          for (let b = 0; b < 5; b++) {
            const ba = b * ((Math.PI * 2) / 5);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ba) * o.r, Math.sin(ba) * o.r); ctx.stroke();
          }
        } else {
          ctx.fillStyle = '#43453f'; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      drawHouses();
      drawNotes();

      // Escape Items with glowing indicators
      if (game.player.floor === 1) {
        for (const ei of game.escapeItems) {
          if (ei.collected || ei.zone !== 'surface') continue;
          const pulse = 0.65 + 0.35 * Math.sin(game.time * 5 + ei.x);
          ctx.save();
          ctx.translate(ei.x, ei.y);
          ctx.strokeStyle = ei.color;
          ctx.globalAlpha = pulse;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, ei.r + 7 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#141914';
          ctx.fillRect(-13, -11, 26, 22);
          ctx.strokeStyle = ei.color;
          ctx.lineWidth = 2;
          ctx.strokeRect(-13, -11, 26, 22);
          ctx.fillStyle = ei.color;
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(ei.id === 'tools' ? 'TOOLS' : ei.id === 'engine' ? 'ENGINE' : 'TANK', 0, 3);
          ctx.fillText(ei.label, 0, -22);
          ctx.restore();
        }
      }

      drawDeathAnims('surface', game.player.floor);
      for (const z of game.zombies) {
        if (z.zone === 'surface' && z.floor === game.player.floor) drawZombie(z);
      }

      if (game.slender && game.slender.zone === 'surface') drawSlenderman(game.slender);
      drawPlayer(game.player);

      for (const b of game.bullets) {
        if (b.zone !== 'surface' || b.floor !== game.player.floor) continue;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.explosive ? 4 : 2.2;
        ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      for (const a of game.acidProjectiles) {
        if (a.zone !== 'surface' || a.floor !== game.player.floor) continue;
        ctx.fillStyle = '#9eff47';
        ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI * 2); ctx.fill();
      }

      for (const l of game.lights) {
        const flk = l.flicker ? (0.78 + 0.22 * Math.sin(game.time * 11 + l.flicker)) : 1;
        const g = ctx.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r);
        g.addColorStop(0, `${l.color}${0.18 * flk})`);
        g.addColorStop(1, `${l.color}0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
      }

      for (const f of game.fog) {
        ctx.fillStyle = `rgba(170, 190, 165, ${f.a})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(215, 220, 205, 0.35)';
      for (const a of game.ash) ctx.fillRect(a.x, a.y, a.s, a.s);
    }

    for (const sw of game.shockwaves) {
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const pt of game.particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const tx of game.texts) {
      ctx.globalAlpha = clamp(tx.timer / tx.life, 0, 1);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // Terrifying Sewer & Cave darkness vignette
    if (game.player.zone === 'sewer' || game.player.zone === 'cave') {
      const px = game.player.x - game.camera.x;
      const py = game.player.y - game.camera.y;
      const innerR = game.player.zone === 'cave' ? 75 : 95;
      const outerR = game.player.zone === 'cave' ? Math.max(W, H) * 0.44 : Math.max(W, H) * 0.56;
      const vig = ctx.createRadialGradient(px, py, innerR, px, py, outerR);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, game.player.zone === 'cave' ? 'rgba(3,2,5,0.92)' : 'rgba(3,5,3,0.82)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    if (game.staticTimer > 0) {
      ctx.fillStyle = `rgba(220, 220, 235, ${rnd(0.06, 0.16)})`;
      for (let i = 0; i < 18; i++) ctx.fillRect(0, rnd(0, H), W, rnd(2, 9));
    }

    if (game.flash > 0) {
      ctx.fillStyle = `rgba(195, 28, 28, ${game.flash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (game.msg.timer > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(game.msg.timer, 0, 1);
      ctx.fillStyle = game.msg.color;
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(game.msg.text, W / 2, H * 0.23);
      ctx.restore();
    }

    renderMinimap();
  }

  // ---------- main loop ----------
  function updateEscapeSequence(dt) {
    const seq = game.escapeSeq;
    const bt = game.boat;
    const p = game.player;
    if (!seq || !bt || !p) return;

    seq.timer += dt;
    bt.vx = Math.min(280, bt.vx + 110 * dt);
    bt.x += bt.vx * dt;
    bt.y += Math.sin(seq.timer * 4) * 8 * dt;
    p.x = bt.x + bt.w * 0.42;
    p.y = bt.y + bt.h * 0.5;
    p.angle = 0;
    p.dirName = 'derecha';

    // Water wake particles
    for (let i = 0; i < 2; i++) {
      game.particles.push({
        x: bt.x - 4, y: bt.y + bt.h / 2 + rnd(-10, 10),
        vx: rnd(-70, -25), vy: rnd(-20, 20),
        life: 0.55, maxLife: 0.55, size: rnd(2.5, 5), color: '#a8ecff',
      });
    }
    for (let i = game.deathAnims.length - 1; i >= 0; i--) {
      const da = game.deathAnims[i];
      da.timer += dt;
      if (da.timer >= da.dur) game.deathAnims.splice(i, 1);
    }

    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }

    game.camera.x = clamp(bt.x + bt.w / 2 - W / 2, 0, Math.max(0, WORLD.w - W));
    game.camera.y = clamp(bt.y + bt.h / 2 - H / 2, 0, Math.max(0, WORLD.h - H));

    if (seq.timer >= seq.dur) {
      gameOver(true);
    }
  }

  let last = performance.now();

  function frame(now) {
    // Schedule next frame first: an exception in update/render must not
    // permanently kill the loop (black screen that survives restarting).
    requestAnimationFrame(frame);

    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (game.mode === 'menu') {
      ctx.fillStyle = '#070a06';
      ctx.fillRect(0, 0, W, H);
    } else if (game.mode === 'playing') {
      update(dt);
      render();
    } else if (game.mode === 'escaping') {
      updateEscapeSequence(dt);
      render();
    } else if (game.mode === 'paused' || game.mode === 'gameover' || game.mode === 'reading') {
      render();
    }
  }

  requestAnimationFrame(frame);
})();
