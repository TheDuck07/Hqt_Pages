/* =========================================================
   04 · ESQUIVA A PATO — 64-BIT DEAD BY DAYLIGHT / BITE BY NIGHT
   - Large 6-Room Map (Arcade, Cumpleaños, Garaje de Autos,
     Almacén, Cuarto Navideño, Biblioteca) + 2 SALIDAs (Norte/Sur)
   - Repair 5 of 7 Generators -> Random Exit Gate Activates
   - 1 Player (vs AI Hunter) OR 2-3 Players Online (AI or Player Hunter)
   - 64-Bit Animations:
       Survivor: idle, walk, run, repair (+ Skill Check)
       Hunter:   idle, walk, run, hunt (lunge), throw (lanzar pato)
   - 3-Layer Dynamic Proximity Chase Theme (Lejano / Cerca / Cazando)
     using "Toontrap Chase theme ¦ Bite By Night OST.m4a"
========================================================= */
'use strict';

(() => {
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;

  const VIEW_W = 800;
  const VIEW_H = 450;
  const WORLD_W = 2400;
  const WORLD_H = 1440;
  const GENS_NEEDED = 5;

  /* =========================================================
     DYNAMIC 3-LAYER PROXIMITY CHASE AUDIO ENGINE (WEB AUDIO)
     Splits single OST track into 3 seamless looping layers:
     Layer 1 (Lejano):  0%  -> 22%
     Layer 2 (Cerca):   22% -> 50%
     Layer 3 (Cazando): 50% -> 98%
  ========================================================= */
  class ChaseAudioEngine {
    constructor() {
      this.ctx = null;
      this.buffer = null;
      this.layers = [];
      this.started = false;
      this.loading = false;
      this.activeLayer = 0;
    }

    async start() {
      if (this.started || this.loading) return;
      this.loading = true;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        if (this.ctx.state === 'suspended') await this.ctx.resume();

        const trackName = 'Toontrap Chase theme ¦ Bite By Night OST.m4a';
        const url = `../assets/sound_musics/${encodeURIComponent(trackName)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Audio fetch failed');
        const arr = await res.arrayBuffer();
        this.buffer = await this.ctx.decodeAudioData(arr);

        const dur = this.buffer.duration;
        const segments = [
          { start: 0, end: dur * 0.22 },           // Layer 1: Lejano (Bass)
          { start: dur * 0.22, end: dur * 0.50 },  // Layer 2: Cerca (Mid)
          { start: dur * 0.50, end: dur * 0.98 }   // Layer 3: Cazando (Full)
        ];

        this.layers = segments.map((seg) => {
          const src = this.ctx.createBufferSource();
          src.buffer = this.buffer;
          src.loop = true;
          src.loopStart = seg.start;
          src.loopEnd = seg.end;

          const gain = this.ctx.createGain();
          gain.gain.value = 0.0001;
          src.connect(gain);
          gain.connect(this.ctx.destination);
          src.start(0, seg.start);
          return { src, gain };
        });

        this.started = true;
      } catch (e) {
        console.warn('ChaseAudioEngine fallback:', e);
      } finally {
        this.loading = false;
      }
    }

    updateProximity(dist) {
      let layer = 0;
      if (dist <= 220) layer = 3;
      else if (dist <= 390) layer = 2;
      else if (dist <= 580) layer = 1;
      this.activeLayer = layer;

      if (!this.started || !this.ctx || !this.layers.length) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

      const muted = window.HQTGameShell && window.HQTGameShell.isMuted();
      const now = this.ctx.currentTime;
      const targets = muted
        ? [0.0001, 0.0001, 0.0001]
        : layer === 3
          ? [0.0001, 0.0001, 0.42]
          : layer === 2
            ? [0.0001, 0.34, 0.0001]
            : layer === 1
              ? [0.28, 0.0001, 0.0001]
              : [0.03, 0.0001, 0.0001];

      this.layers.forEach((l, i) => {
        l.gain.gain.setTargetAtTime(targets[i], now, 0.25);
      });
    }

    stop() {
      this.activeLayer = 0;
      if (this.layers.length) {
        this.layers.forEach((l) => {
          try { l.src.stop(); } catch { /* ignore */ }
        });
        this.layers = [];
      }
      if (this.ctx) {
        try { this.ctx.close(); } catch { /* ignore */ }
        this.ctx = null;
      }
      this.started = false;
      this.loading = false;
    }
  }

  const chaseAudio = new ChaseAudioEngine();

  /* =========================================================
     64-BIT MAP DEFINITION (EXACTLY MATCHING BLUEPRINT)
     Left Col: Arcade, Cumpleaños, Garaje de Autos
     Right Col: Almacén, Cuarto Navideño, Biblioteca
     Center Top & Bottom: SALIDA NORTE / SALIDA SUR
  ========================================================= */
  const ROOMS = [
    { id: 'arcade', name: 'ARCADE', x: 70, y: 120, w: 740, h: 370, floor: '#1c1830', accent: '#6d28d9' },
    { id: 'cumpleanos', name: 'CUMPLEAÑOS', x: 70, y: 535, w: 740, h: 370, floor: '#2e1f27', accent: '#ea5252' },
    { id: 'garaje', name: 'GARAJE DE AUTOS', x: 70, y: 950, w: 740, h: 370, floor: '#25292e', accent: '#64748b' },
    { id: 'almacen', name: 'ALMACÉN', x: 1590, y: 120, w: 740, h: 370, floor: '#2b241c', accent: '#b45309' },
    { id: 'navideno', name: 'CUARTO NAVIDEÑO', x: 1590, y: 535, w: 740, h: 370, floor: '#192b1d', accent: '#5b7e3c' },
    { id: 'biblioteca', name: 'BIBLIOTECA', x: 1590, y: 950, w: 740, h: 370, floor: '#2a1d15', accent: '#92400e' }
  ];

  const EXIT_GATES = [
    { id: 'norte', name: 'SALIDA NORTE', x: 960, y: 18, w: 480, h: 66, switchX: 1200, switchY: 98 },
    { id: 'sur', name: 'SALIDA SUR', x: 960, y: 1356, w: 480, h: 66, switchX: 1200, switchY: 1342 }
  ];

  // Solid walls & furniture obstacles (with generous doorways so players can loop!)
  const OBSTACLES = [];
  function addRect(x, y, w, h, kind = 'wall', color = '#3f454e', meta = null) {
    OBSTACLES.push({ x, y, w, h, kind, color, meta });
  }

  function buildMapGeometry() {
    OBSTACLES.length = 0;
    const WTH = 20; // Solid wall thickness

    // Outer Arena Perimeter
    addRect(0, 0, WORLD_W, 24, 'outer', '#1e2229');
    addRect(0, WORLD_H - 24, WORLD_W, 24, 'outer', '#1e2229');
    addRect(0, 0, 24, WORLD_H, 'outer', '#1e2229');
    addRect(WORLD_W - 24, 0, 24, WORLD_H, 'outer', '#1e2229');

    // === COMPLETE 4-SIDED SOLID WALLS FOR ALL 6 ROOMS (WITH CLEAR DOORWAYS) ===
    // Helper: builds a full 4-sided room enclosure with configurable doorways
    function buildRoomWalls(r, doors) {
      // West wall
      if (doors.west) {
        addRect(r.x, r.y, WTH, doors.west - r.y, 'wall', '#4a5362');
        addRect(r.x, doors.west + 110, WTH, (r.y + r.h) - (doors.west + 110), 'wall', '#4a5362');
      } else {
        addRect(r.x, r.y, WTH, r.h, 'wall', '#4a5362');
      }
      // East wall
      if (doors.east) {
        addRect(r.x + r.w - WTH, r.y, WTH, doors.east - r.y, 'wall', '#4a5362');
        addRect(r.x + r.w - WTH, doors.east + 110, WTH, (r.y + r.h) - (doors.east + 110), 'wall', '#4a5362');
      } else {
        addRect(r.x + r.w - WTH, r.y, WTH, r.h, 'wall', '#4a5362');
      }
      // North wall
      if (doors.north) {
        addRect(r.x, r.y, doors.north - r.x, WTH, 'wall', '#4a5362');
        addRect(doors.north + 120, r.y, (r.x + r.w) - (doors.north + 120), WTH, 'wall', '#4a5362');
      } else {
        addRect(r.x, r.y, r.w, WTH, 'wall', '#4a5362');
      }
      // South wall
      if (doors.south) {
        addRect(r.x, r.y + r.h - WTH, doors.south - r.x, WTH, 'wall', '#4a5362');
        addRect(doors.south + 120, r.y + r.h - WTH, (r.x + r.w) - (doors.south + 120), WTH, 'wall', '#4a5362');
      } else {
        addRect(r.x, r.y + r.h - WTH, r.w, WTH, 'wall', '#4a5362');
      }
    }

    // Left 3 Rooms: east doorway into Central Hall + north/south connecting doorways
    buildRoomWalls(ROOMS[0], { east: 255, south: 380 });                // ARCADE
    buildRoomWalls(ROOMS[1], { east: 670, north: 380, south: 380 });    // CUMPLEAÑOS
    buildRoomWalls(ROOMS[2], { east: 1085, north: 380 });               // GARAJE DE AUTOS

    // Right 3 Rooms: west doorway into Central Hall + north/south connecting doorways
    buildRoomWalls(ROOMS[3], { west: 255, south: 1900 });               // ALMACÉN
    buildRoomWalls(ROOMS[4], { west: 670, north: 1900, south: 1900 });  // CUARTO NAVIDEÑO
    buildRoomWalls(ROOMS[5], { west: 1085, north: 1900 });              // BIBLIOTECA

    // Central Hallway Cover Pillars (great for DBD looping!)
    addRect(1020, 310, 76, 76, 'pillar', '#3b4252');
    addRect(1304, 310, 76, 76, 'pillar', '#3b4252');
    addRect(1140, 680, 120, 80, 'pillar', '#3b4252');
    addRect(1020, 1050, 76, 76, 'pillar', '#3b4252');
    addRect(1304, 1050, 76, 76, 'pillar', '#3b4252');

    // === 1. ARCADE PROPS (Matching screenshot: central bar + arcade cabinets) ===
    addRect(195, 290, 440, 36, 'counter', '#6b5b5e');
    addRect(150, 165, 52, 46, 'arcade_cab', '#7c3aed', { screen: '#5ce1e6' });
    addRect(265, 200, 52, 46, 'arcade_cab', '#db2777', { screen: '#ffd65a' });
    addRect(380, 160, 96, 46, 'arcade_cab', '#2563eb', { screen: '#4dff88' });
    addRect(560, 180, 52, 46, 'arcade_cab', '#ea5252', { screen: '#ffd65a' });
    addRect(665, 160, 52, 46, 'arcade_cab', '#059669', { screen: '#5ce1e6' });
    addRect(160, 385, 52, 46, 'arcade_cab', '#ea5252', { screen: '#ff4fd8' });
    addRect(260, 375, 88, 46, 'arcade_cab', '#7c3aed', { screen: '#4dff88' });
    addRect(515, 375, 88, 46, 'arcade_cab', '#2563eb', { screen: '#ffd65a' });
    addRect(655, 380, 56, 46, 'arcade_cab', '#d97706', { screen: '#5ce1e6' });

    // === 2. CUMPLEAÑOS PROPS (Top stage + 3 columns x 2 banquet tables) ===
    addRect(225, 575, 390, 38, 'stage', '#7c2d12');
    [135, 345, 555].forEach((tx) => {
      addRect(tx, 668, 155, 34, 'party_table', '#8b5a2b');
      addRect(tx, 792, 155, 34, 'party_table', '#8b5a2b');
    });

    // === 3. GARAJE DE AUTOS PROPS (4 vertical parked cars + bottom workbenches) ===
    const carColors = ['#dc2626', '#2563eb', '#cbd5e1', '#eab308'];
    [130, 290, 450, 610].forEach((cx, idx) => {
      addRect(cx, 1008, 96, 186, 'car', carColors[idx]);
    });
    addRect(165, 1255, 160, 32, 'workbench', '#52525b');
    addRect(545, 1255, 130, 32, 'workbench', '#52525b');

    // === 4. ALMACÉN PROPS (Warehouse shelving & wooden crates) ===
    addRect(1685, 175, 210, 42, 'shelf', '#78350f');
    addRect(2005, 175, 220, 42, 'shelf', '#78350f');
    addRect(1685, 360, 190, 42, 'shelf', '#78350f');
    addRect(2050, 315, 76, 76, 'crate', '#a16207');
    addRect(2150, 315, 76, 76, 'crate', '#854d0e');

    // === 5. CUARTO NAVIDEÑO PROPS (Giant Christmas tree + gifts + fireplace) ===
    addRect(1915, 675, 90, 90, 'xmas_tree', '#2e5c1e');
    addRect(1690, 600, 74, 54, 'gifts', '#ea5252');
    addRect(2140, 600, 74, 54, 'gifts', '#5b7e3c');
    addRect(2140, 790, 96, 52, 'fireplace', '#7a3e2d');
    addRect(1690, 790, 90, 48, 'sofa', '#b02a2a');

    // === 6. BIBLIOTECA PROPS (Rows of tall mahogany bookshelves) ===
    [1685, 1855, 2035, 2205].forEach((bx) => {
      addRect(bx, 1005, 42, 114, 'bookshelf', '#5c3415');
      addRect(bx, 1175, 42, 108, 'bookshelf', '#5c3415');
    });
  }

  function createInitialGenerators() {
    return [
      { id: 0, room: 'ARCADE', x: 730, y: 270, progress: 0, done: false },
      { id: 1, room: 'CUMPLEAÑOS', x: 725, y: 730, progress: 0, done: false },
      { id: 2, room: 'GARAJE', x: 425, y: 1255, progress: 0, done: false },
      { id: 3, room: 'ALMACÉN', x: 1960, y: 285, progress: 0, done: false },
      { id: 4, room: 'CUARTO NAVIDEÑO', x: 1815, y: 710, progress: 0, done: false },
      { id: 5, room: 'BIBLIOTECA', x: 1965, y: 1145, progress: 0, done: false },
      { id: 6, room: 'PASILLO CENTRAL', x: 1200, y: 515, progress: 0, done: false }
    ];
  }

  /* =========================================================
     GAME STATE
  ========================================================= */
  const myClientId = 'p_' + Math.random().toString(36).slice(2, 9);

  const state = {
    screen: 'lobby', // 'lobby' | 'playing'
    mode: 'solo',    // 'solo' | 'room'
    roomCode: '',
    roomChannel: null,
    isHost: true,
    lobbyPlayers: {}, // { clientId: { id, name, role: 'survivor'|'hunter', isHost } }
    myRole: 'survivor', // 'survivor' | 'hunter'
    useAIHunter: true,

    tick: 0,
    startTime: 0,
    elapsedSec: 0,
    matchOver: false,

    // Entities
    players: {}, // { id: { id, name, role, x, y, facing, anim, hp, stamina, hurtTimer, escaped, attackTimer, throwTimer, attackCd, throwCd } }
    aiHunter: null, // Hunter object when useAIHunter === true
    generators: [],
    activeExitId: null, // 'norte' | 'sur'
    exitProgress: 0,
    exitOpen: false,
    projectiles: [], // [{ x, y, vx, vy, ownerId, life }]
    sparks: [],      // [{ x, y, vx, vy, color, life }]
    floatingTexts: [], // [{ x, y, text, color, life }]
    scratchMarks: [], // [{ x, y, life }]
    noiseAlert: null, // { x, y, timer }
    repairLockTimer: 0,

    // Survivor Skill Check
    skillCheck: null, // { pos: 0..1, zoneStart, zoneEnd, genId }

    // Camera & Input
    camX: 0,
    camY: 0,
    keys: {},
    touchInteract: false,
    lastNetSync: 0,
    myName: 'JUGADOR'
  };

  function getMyEntity() {
    return state.players[myClientId];
  }

  function getHunterEntity() {
    if (state.useAIHunter) return state.aiHunter;
    return Object.values(state.players).find((p) => p.role === 'hunter') || state.aiHunter;
  }

  function getAliveSurvivors() {
    return Object.values(state.players).filter((p) => p.role === 'survivor' && p.hp > 0 && !p.escaped);
  }

  function getCompletedGenCount() {
    return state.generators.filter((g) => g.done).length;
  }

  /* =========================================================
     COLLISION HELPERS
  ========================================================= */
  function circleHitsRect(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  function isBlocked(x, y, r = 14) {
    if (x < 28 + r || x > WORLD_W - 28 - r || y < 28 + r || y > WORLD_H - 28 - r) return true;
    for (const o of OBSTACLES) {
      if (circleHitsRect(x, y, r, o)) return true;
    }
    for (const g of state.generators) {
      if (circleHitsRect(x, y, r, { x: g.x - 18, y: g.y - 18, w: 36, h: 28 })) return true;
    }
    return false;
  }

  function moveWithSlide(ent, dx, dy, r = 14) {
    // Sub-step movement so fast sprints / lunges NEVER clip through walls or props
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (!isBlocked(ent.x + sx, ent.y, r)) ent.x += sx;
      if (!isBlocked(ent.x, ent.y + sy, r)) ent.y += sy;
    }
  }

  function addFloatingText(x, y, text, color = '#FFD65A') {
    state.floatingTexts.push({ x, y, text, color, life: 56 });
  }

  function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 2.4;
      state.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 22 + Math.random() * 14 });
    }
  }

  /* =========================================================
     START / RESET MATCH
  ========================================================= */
  function createEntity(id, name, role, spawnX, spawnY) {
    return {
      id,
      name,
      role,
      x: spawnX,
      y: spawnY,
      facing: 1,
      anim: 'idle', // idle | walk | run | repair | hunt | throw
      hp: role === 'hunter' ? 99 : 2,
      stamina: 100,
      hurtTimer: 0,
      escaped: false,
      attackTimer: 0,
      throwTimer: 0,
      attackCd: 0,
      throwCd: 0,
      aiTargetX: 1200,
      aiTargetY: 720,
      aiPatrolIdx: 0
    };
  }

  function startMatch({ mode, roomPlayersList, forcedExitId }) {
    buildMapGeometry();
    state.screen = 'playing';
    state.mode = mode;
    state.tick = 0;
    state.startTime = Date.now();
    state.elapsedSec = 0;
    state.matchOver = false;
    state.generators = createInitialGenerators();
    state.activeExitId = null;
    state.chosenExitSeed = forcedExitId || (Math.random() < 0.5 ? 'norte' : 'sur');
    state.exitProgress = 0;
    state.exitOpen = false;
    state.projectiles = [];
    state.sparks = [];
    state.floatingTexts = [];
    state.scratchMarks = [];
    state.noiseAlert = null;
    state.repairLockTimer = 0;
    state.skillCheck = null;
    state.players = {};

    const survSpawns = [
      { x: 1120, y: 1240 },
      { x: 1280, y: 1240 },
      { x: 1200, y: 1180 }
    ];
    const hunterSpawn = { x: 1200, y: 210 };

    let hasHumanHunter = false;
    let sIdx = 0;
    const list = roomPlayersList && roomPlayersList.length
      ? roomPlayersList
      : [{ id: myClientId, name: state.myName, role: 'survivor' }];

    list.forEach((p) => {
      if (p.role === 'hunter') {
        hasHumanHunter = true;
        state.players[p.id] = createEntity(p.id, p.name, 'hunter', hunterSpawn.x, hunterSpawn.y);
      } else {
        const sp = survSpawns[sIdx % survSpawns.length];
        sIdx += 1;
        state.players[p.id] = createEntity(p.id, p.name, 'survivor', sp.x, sp.y);
      }
    });

    state.useAIHunter = !hasHumanHunter;
    state.aiHunter = state.useAIHunter
      ? createEntity('ai_pato', 'PATO CAZADOR (IA)', 'hunter', hunterSpawn.x, hunterSpawn.y)
      : null;

    const me = getMyEntity();
    state.myRole = me ? me.role : 'survivor';

    document.getElementById('dbd-lobby-view').hidden = true;
    document.getElementById('dbd-game-view').hidden = false;
    document.getElementById('btn-act-throw').hidden = state.myRole !== 'hunter';
    document.getElementById('dbd-room-tag').textContent =
      mode === 'room' ? `SALA: ${state.roomCode} (${state.useAIHunter ? 'VS IA' : 'VS JUGADOR'})` : 'MODO: SOLO VS IA';

    window.HQTGameShell.playSfx('aviso.mp3', 0.45);
    chaseAudio.start();
  }

  function returnToLobby() {
    chaseAudio.stop();
    state.screen = 'lobby';
    state.matchOver = true;
    document.getElementById('dbd-game-view').hidden = true;
    document.getElementById('dbd-lobby-view').hidden = false;
    document.getElementById('mg-live-status').textContent = 'ELIGE MODO DE JUEGO (1–3 JUGADORES)';
  }

  /* =========================================================
     ACTIONS (HUNTER ATTACK / THROW & SURVIVOR SKILL CHECK)
  ========================================================= */
  function performHunterAttack(hunter) {
    if (!hunter || hunter.attackCd > 0) return;
    hunter.attackTimer = 18;
    hunter.attackCd = 42;
    hunter.anim = 'hunt';
    window.HQTGameShell.playSfx('Explosion.mp3', 0.48);

    // Forward lunge burst
    const lungeX = hunter.facing * 22;
    moveWithSlide(hunter, lungeX, 0, 16);

    // Check hit against survivors
    Object.values(state.players).forEach((s) => {
      if (s.role !== 'survivor' || s.hp <= 0 || s.escaped || s.hurtTimer > 0) return;
      if (Math.hypot(s.x - hunter.x, s.y - hunter.y) < 56) {
        damageSurvivor(s);
      }
    });
  }

  function performHunterThrow(hunter, targetAngle) {
    if (!hunter || hunter.throwCd > 0) return;
    hunter.throwTimer = 16;
    hunter.throwCd = 95;
    hunter.anim = 'throw';
    window.HQTGameShell.playSfx('jump.mp3', 0.5);

    const ang = typeof targetAngle === 'number' ? targetAngle : (hunter.facing >= 0 ? 0 : Math.PI);
    const proj = {
      x: hunter.x + Math.cos(ang) * 20,
      y: hunter.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * 6.4,
      vy: Math.sin(ang) * 6.4,
      ownerId: hunter.id,
      life: 75
    };
    state.projectiles.push(proj);

    if (state.mode === 'room' && state.roomChannel && hunter.id === myClientId) {
      state.roomChannel.send({ type: 'broadcast', event: 'proj', payload: proj });
    }
  }

  function damageSurvivor(s) {
    if (s.hurtTimer > 0 || s.hp <= 0 || s.escaped) return;
    s.hp = Math.max(0, s.hp - 1);
    s.hurtTimer = 95; // 1.5s invulnerability + speed burst
    spawnParticles(s.x, s.y, '#EA5252', 16);
    window.HQTGameShell.playSfx('Explosion.mp3', 0.55);

    if (state.mode === 'room' && state.roomChannel) {
      state.roomChannel.send({ type: 'broadcast', event: 'hit', payload: { targetId: s.id, hp: s.hp } });
    }
  }

  function triggerSkillCheckPress() {
    if (!state.skillCheck) return;
    const sc = state.skillCheck;
    const gen = state.generators[sc.genId];
    const hit = sc.pos >= sc.zoneStart && sc.pos <= sc.zoneEnd;
    state.skillCheck = null;
    if (!gen || gen.done) return;

    if (hit) {
      gen.progress = Math.min(100, gen.progress + 8);
      spawnParticles(gen.x, gen.y, '#FFD65A', 12);
      addFloatingText(gen.x, gen.y - 34, '+8% ¡BIEN!', '#4DFF88');
      window.HQTGameShell.playSfx('Confirmado.mp3', 0.52);
      broadcastGenProgress(gen);
    } else {
      gen.progress = Math.max(0, gen.progress - 18);
      state.repairLockTimer = 60; // 1s explosion stun
      spawnParticles(gen.x, gen.y, '#EA5252', 20);
      addFloatingText(gen.x, gen.y - 34, '-18% ¡FALLO!', '#EA5252');
      window.HQTGameShell.playSfx('Explosion.mp3', 0.55);
      state.noiseAlert = { x: gen.x, y: gen.y, timer: 210 };
      broadcastGenProgress(gen);
    }
  }

  function broadcastGenProgress(gen) {
    if (state.mode === 'room' && state.roomChannel) {
      state.roomChannel.send({
        type: 'broadcast',
        event: 'gen',
        payload: { id: gen.id, progress: gen.progress, done: gen.done }
      });
    }
  }

  /* =========================================================
     GAMEPLAY UPDATE LOOP
  ========================================================= */
  function updateLocalPlayer() {
    const me = getMyEntity();
    if (!me || me.hp <= 0 || me.escaped) return;

    if (me.hurtTimer > 0) me.hurtTimer -= 1;
    if (me.attackTimer > 0) me.attackTimer -= 1;
    if (me.throwTimer > 0) me.throwTimer -= 1;
    if (me.attackCd > 0) me.attackCd -= 1;
    if (me.throwCd > 0) me.throwCd -= 1;

    let kx = 0, ky = 0;
    if (state.keys.ArrowLeft || state.keys.KeyA) kx -= 1;
    if (state.keys.ArrowRight || state.keys.KeyD) kx += 1;
    if (state.keys.ArrowUp || state.keys.KeyW) ky -= 1;
    if (state.keys.ArrowDown || state.keys.KeyS) ky += 1;

    const moving = kx !== 0 || ky !== 0;
    const wantRun = !!(state.keys.ShiftLeft || state.keys.ShiftRight || state.keys.Shift) && moving && me.stamina > 6;
    const interacting = !!(state.keys.KeyE || state.touchInteract);

    // Survivor repairing generator or opening active exit gate
    if (state.repairLockTimer > 0) state.repairLockTimer -= 1;
    let isRepairing = false;
    if (me.role === 'survivor' && interacting && !moving && state.repairLockTimer <= 0) {
      const nearGen = state.generators.find((g) => !g.done && Math.hypot(g.x - me.x, g.y - me.y) < 58);
      if (nearGen) {
        isRepairing = true;
        me.anim = 'repair';
        // Realistic tense DBD repair speed (~19 seconds solo)
        nearGen.progress = Math.min(100, nearGen.progress + 0.085);
        if (state.tick % 16 === 0) spawnParticles(nearGen.x, nearGen.y - 8, '#FFD65A', 3);

        // Frequent Skill Checks while repairing (fair readable speed)
        if (!state.skillCheck && nearGen.progress > 10 && nearGen.progress < 92 && Math.random() < 0.0075) {
          const zs = 0.40 + Math.random() * 0.30;
          state.skillCheck = { pos: 0, zoneStart: zs, zoneEnd: zs + 0.18, genId: nearGen.id };
          window.HQTGameShell.playSfx('aviso.mp3', 0.4);
        }

        if (nearGen.progress >= 100 && !nearGen.done) {
          nearGen.done = true;
          state.skillCheck = null;
          spawnParticles(nearGen.x, nearGen.y, '#4DFF88', 20);
          window.HQTGameShell.playSfx('up.mp3', 0.6);
          broadcastGenProgress(nearGen);
          checkActivateExit();
        } else if (state.tick % 20 === 0) {
          broadcastGenProgress(nearGen);
        }
      } else if (state.activeExitId && !state.exitOpen) {
        const gate = EXIT_GATES.find((e) => e.id === state.activeExitId);
        if (gate && Math.hypot(gate.switchX - me.x, gate.switchY - me.y) < 76) {
          isRepairing = true;
          me.anim = 'repair';
          state.exitProgress = Math.min(100, state.exitProgress + 0.45);
          if (state.tick % 12 === 0) spawnParticles(gate.switchX, gate.switchY, '#5CE1E6', 4);
          if (state.exitProgress >= 100) {
            state.exitOpen = true;
            window.HQTGameShell.playSfx('unlock.mp3', 0.65);
          }
          if (state.mode === 'room' && state.roomChannel && state.tick % 15 === 0) {
            state.roomChannel.send({ type: 'broadcast', event: 'exit', payload: { progress: state.exitProgress, open: state.exitOpen } });
          }
        }
      }
    } else {
      state.skillCheck = null;
    }

    // Movement
    if (!isRepairing && moving) {
      const len = Math.hypot(kx, ky) || 1;
      const baseSpd = me.role === 'hunter' ? 2.55 : 2.35;
      const runMult = wantRun ? 1.52 : 1.0;
      const hurtBoost = me.hurtTimer > 30 ? 1.38 : 1.0;
      const spd = baseSpd * runMult * hurtBoost;

      moveWithSlide(me, (kx / len) * spd, (ky / len) * spd, me.role === 'hunter' ? 16 : 13);
      if (kx !== 0) me.facing = kx > 0 ? 1 : -1;

      if (wantRun) {
        me.stamina = Math.max(0, me.stamina - 0.55);
        if (me.role === 'survivor' && state.tick % 16 === 0) {
          state.scratchMarks.push({ x: me.x, y: me.y, life: 220 });
        }
      } else {
        me.stamina = Math.min(100, me.stamina + 0.35);
      }

      if (me.attackTimer <= 0 && me.throwTimer <= 0) {
        me.anim = wantRun ? 'run' : 'walk';
      }
    } else if (!isRepairing) {
      me.stamina = Math.min(100, me.stamina + 0.55);
      if (me.attackTimer <= 0 && me.throwTimer <= 0) me.anim = 'idle';
    }

    // Skill check needle advance (slower, fairer timing!)
    if (state.skillCheck) {
      state.skillCheck.pos += 0.0082;
      if (state.skillCheck.pos >= 1) {
        triggerSkillCheckPress(); // missed!
      }
    }

    // Check Survivor Escape through open SALIDA
    if (me.role === 'survivor' && state.exitOpen && state.activeExitId) {
      const gate = EXIT_GATES.find((g) => g.id === state.activeExitId);
      if (gate && Math.abs(me.x - (gate.x + gate.w / 2)) < gate.w / 2 && Math.abs(me.y - gate.switchY) < 62) {
        me.escaped = true;
      }
    }
  }

  function checkActivateExit() {
    if (state.activeExitId) return;
    if (getCompletedGenCount() >= GENS_NEEDED) {
      state.activeExitId = state.chosenExitSeed || 'norte';
      window.HQTGameShell.playSfx('Alert.mp3', 0.6);
      setTimeout(() => window.HQTGameShell.playSfx('aviso.mp3', 0.55), 350);
    }
  }

  /* =========================================================
     AI HUNTER (WAYPOINT BFS PATHFINDING + CHASE + LUNGE + THROW)
  ========================================================= */
  const NAV_NODES = [
    // Central Hallway Spine (0..6)
    { x: 1200, y: 175, adj: [1] },
    { x: 1200, y: 310, adj: [0, 2, 7, 17] },
    { x: 1200, y: 515, adj: [1, 3] },
    { x: 1200, y: 725, adj: [2, 4, 11, 21] },
    { x: 1200, y: 930, adj: [3, 5] },
    { x: 1200, y: 1140, adj: [4, 6, 15, 25] },
    { x: 1200, y: 1280, adj: [5] },
    // Left Rooms & Doorways (7..16)
    { x: 860, y: 310, adj: [1, 8, 11] },
    { x: 740, y: 310, adj: [7, 9] },
    { x: 440, y: 455, adj: [8, 10] },
    { x: 440, y: 560, adj: [9, 12] },
    { x: 860, y: 725, adj: [3, 7, 12, 15] },
    { x: 740, y: 725, adj: [11, 10, 13] },
    { x: 440, y: 880, adj: [12, 14] },
    { x: 440, y: 980, adj: [13, 16] },
    { x: 860, y: 1140, adj: [5, 11, 16] },
    { x: 740, y: 1140, adj: [15, 14] },
    // Right Rooms & Doorways (17..26)
    { x: 1540, y: 310, adj: [1, 18, 21] },
    { x: 1660, y: 310, adj: [17, 19] },
    { x: 1960, y: 455, adj: [18, 20] },
    { x: 1960, y: 560, adj: [19, 22] },
    { x: 1540, y: 725, adj: [3, 17, 22, 25] },
    { x: 1660, y: 725, adj: [21, 20, 23] },
    { x: 1960, y: 880, adj: [22, 24] },
    { x: 1960, y: 980, adj: [23, 26] },
    { x: 1540, y: 1140, adj: [5, 21, 26] },
    { x: 1660, y: 1140, adj: [25, 24] }
  ];

  function hasClearLine(x1, y1, x2, y2) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / 18));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      for (const o of OBSTACLES) {
        if (circleHitsRect(px, py, 14, o)) return false;
      }
    }
    return true;
  }

  function nearestNavNode(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < NAV_NODES.length; i++) {
      const d = Math.hypot(NAV_NODES[i].x - x, NAV_NODES[i].y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function getNextPathPoint(fromX, fromY, toX, toY) {
    if (hasClearLine(fromX, fromY, toX, toY)) return { x: toX, y: toY };
    const startIdx = nearestNavNode(fromX, fromY);
    const goalIdx = nearestNavNode(toX, toY);
    if (startIdx === goalIdx) return { x: toX, y: toY };

    const visited = new Set([startIdx]);
    const queue = [[startIdx]];
    while (queue.length) {
      const path = queue.shift();
      const cur = path[path.length - 1];
      if (cur === goalIdx) {
        const nextIdx = path.length > 1 ? path[1] : path[0];
        return { x: NAV_NODES[nextIdx].x, y: NAV_NODES[nextIdx].y };
      }
      for (const nxt of NAV_NODES[cur].adj) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push([...path, nxt]);
        }
      }
    }
    return { x: NAV_NODES[startIdx].x, y: NAV_NODES[startIdx].y };
  }

  function updateAIHunter() {
    if (!state.useAIHunter || !state.aiHunter) return;
    if (state.mode === 'room' && !state.isHost) return;

    const h = state.aiHunter;
    if (h.attackTimer > 0) h.attackTimer -= 1;
    if (h.throwTimer > 0) h.throwTimer -= 1;
    if (h.attackCd > 0) h.attackCd -= 1;
    if (h.throwCd > 0) h.throwCd -= 1;

    const targets = getAliveSurvivors();
    let closest = null;
    let bestDist = Infinity;
    targets.forEach((s) => {
      const d = Math.hypot(s.x - h.x, s.y - h.y);
      if (d < bestDist) { bestDist = d; closest = s; }
    });

    let goalX = 1200;
    let goalY = 725;
    let chasing = false;

    if (closest && bestDist < 520) {
      chasing = true;
      goalX = closest.x;
      goalY = closest.y;
    } else if (state.noiseAlert && state.noiseAlert.timer > 0) {
      chasing = true;
      goalX = state.noiseAlert.x;
      goalY = state.noiseAlert.y;
    } else {
      // Patrol across all rooms & uncompleted generators
      const patrolPts = [
        { x: 740, y: 310 },  // Arcade
        { x: 1660, y: 310 }, // Almacén
        { x: 1660, y: 725 }, // Cuarto Navideño
        { x: 740, y: 725 },  // Cumpleaños
        { x: 740, y: 1140 }, // Garaje
        { x: 1660, y: 1140 } // Biblioteca
      ];
      const pt = patrolPts[h.aiPatrolIdx % patrolPts.length];
      goalX = pt.x;
      goalY = pt.y;
      if (Math.hypot(goalX - h.x, goalY - h.y) < 60) {
        h.aiPatrolIdx = (h.aiPatrolIdx + 1) % patrolPts.length;
      }
    }

    const wp = getNextPathPoint(h.x, h.y, goalX, goalY);
    const dx = wp.x - h.x;
    const dy = wp.y - h.y;
    const dist = Math.hypot(dx, dy) || 1;
    const spd = chasing ? 2.65 : 2.1;

    const prevX = h.x;
    const prevY = h.y;
    moveWithSlide(h, (dx / dist) * spd, (dy / dist) * spd, 15);
    const moved = Math.hypot(h.x - prevX, h.y - prevY);

    // Anti-stuck safeguard: if cornered, step toward nearest hallway node
    if (moved < 0.35) {
      h.stuckTicks = (h.stuckTicks || 0) + 1;
      moveWithSlide(h, (-dy / dist) * spd * 1.4, (dx / dist) * spd * 1.4, 15);
      if (h.stuckTicks > 24) {
        const safe = NAV_NODES[nearestNavNode(h.x, h.y)];
        h.x += (safe.x - h.x) * 0.25;
        h.y += (safe.y - h.y) * 0.25;
        h.stuckTicks = 0;
        h.aiPatrolIdx = (h.aiPatrolIdx + 1) % 6;
      }
    } else {
      h.stuckTicks = 0;
    }

    if (Math.abs(dx) > 1.5) h.facing = dx >= 0 ? 1 : -1;
    if (h.attackTimer <= 0 && h.throwTimer <= 0) {
      h.anim = chasing ? 'run' : 'walk';
    }

    // Attack or Throw!
    if (closest && bestDist < 54 && h.attackCd <= 0) {
      performHunterAttack(h);
    } else if (closest && bestDist > 120 && bestDist < 340 && h.throwCd <= 0 && hasClearLine(h.x, h.y, closest.x, closest.y) && Math.random() < 0.03) {
      performHunterThrow(h, Math.atan2(closest.y - h.y, closest.x - h.x));
    }
  }

  function updateProjectilesAndFX() {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 1;

      if (p.life <= 0 || isBlocked(p.x, p.y, 7)) {
        spawnParticles(p.x, p.y, '#FFD65A', 8);
        state.projectiles.splice(i, 1);
        continue;
      }

      // Check hit on survivors
      const me = getMyEntity();
      if (me && me.role === 'survivor' && me.hp > 0 && !me.escaped && Math.hypot(me.x - p.x, me.y - p.y) < 22) {
        damageSurvivor(me);
        state.projectiles.splice(i, 1);
      }
    }

    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const s = state.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 1;
      if (s.life <= 0) state.sparks.splice(i, 1);
    }

    for (let i = state.scratchMarks.length - 1; i >= 0; i--) {
      state.scratchMarks[i].life -= 1;
      if (state.scratchMarks[i].life <= 0) state.scratchMarks.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      state.floatingTexts[i].y -= 0.45;
      state.floatingTexts[i].life -= 1;
      if (state.floatingTexts[i].life <= 0) state.floatingTexts.splice(i, 1);
    }

    if (state.noiseAlert && state.noiseAlert.timer > 0) state.noiseAlert.timer -= 1;
  }

  function checkMatchEnd() {
    if (state.matchOver) return;
    const me = getMyEntity();
    if (!me) return;

    const allSurvs = Object.values(state.players).filter((p) => p.role === 'survivor');
    const escapedCount = allSurvs.filter((p) => p.escaped).length;
    const aliveCount = allSurvs.filter((p) => p.hp > 0 && !p.escaped).length;

    if (me.role === 'survivor' && (me.escaped || me.hp <= 0)) {
      finishMatch(me.escaped);
    } else if (me.role === 'hunter' && aliveCount === 0) {
      finishMatch(escapedCount === 0);
    }
  }

  function finishMatch(won) {
    state.matchOver = true;
    chaseAudio.stop();
    const gens = getCompletedGenCount();
    const score = won
      ? 450 + gens * 80 + Math.max(0, 180 - state.elapsedSec)
      : gens * 65 + Math.min(120, state.elapsedSec);

    const stage = document.getElementById('arcade-stage');
    const statusEl = document.getElementById('mg-live-status');
    window.HQTGameShell.renderFinishScreen({
      stage,
      statusEl,
      gameKey: 'esquiva',
      score,
      outcome: won ? 'win' : 'lose',
      message: state.myRole === 'hunter'
        ? (won ? '¡Atrapaste a todos los supervivientes como Pato Cazador!' : 'Algunos supervivientes lograron escapar.')
        : (won ? `¡Escapaste por la ${state.activeExitId === 'norte' ? 'SALIDA NORTE' : 'SALIDA SUR'} tras reparar ${gens} generadores!` : `Pato Cazador te atrapó. Reparaste ${gens}/5 generadores.`),
      onReplay: () => window.location.reload()
    });
  }

  /* =========================================================
     64-BIT RENDERER (2.5D DEPTH, DYNAMIC LIGHTING, MINIMAP)
  ========================================================= */
  function draw64Character(ctx, ent, tick) {
    const x = Math.round(ent.x);
    const y = Math.round(ent.y);
    const isHunter = ent.role === 'hunter';
    const isRunning = ent.anim === 'run';
    const isWalking = ent.anim === 'walk' || isRunning;
    const isRepair = ent.anim === 'repair';
    const isHunt = ent.attackTimer > 0;
    const isThrow = ent.throwTimer > 0;

    const speedDiv = isRunning ? 4 : 7;
    const stride = isWalking ? Math.sin(tick / speedDiv) * (isRunning ? 5 : 3) : 0;
    const bob = isWalking ? Math.abs(Math.cos(tick / speedDiv)) * -3 : (isRepair ? Math.sin(tick / 4) * 1.5 : Math.sin(tick / 18) * 1);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, isHunter ? 17 : 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isHunter) {
      // === PATO CAZADOR (64-BIT GIANT HORROR DUCK) ===
      // Menacing terror aura + dark ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 13, 19, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(234, 82, 82, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y + 4, 24 + Math.sin(tick / 8) * 3, 0, Math.PI * 2);
      ctx.stroke();

      // Webbed Feet with dark outline
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x - 11, y + 6 + stride * 0.5, 9, 6);
      ctx.fillRect(x + 2, y + 6 - stride * 0.5, 9, 6);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x - 10, y + 6 + stride * 0.5, 7, 4);
      ctx.fillRect(x + 3, y + 6 - stride * 0.5, 7, 4);

      // Dark Armored Duck Body (64-bit layered shading)
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(x - 15, y - 15 + bob, 30, 24);
      ctx.fillStyle = '#a16207';
      ctx.fillRect(x - 13, y - 13 + bob, 26, 20);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(x - 11, y - 12 + bob, 18, 16);
      // Cracked spooky harness + metallic shoulder pads
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x - 13, y - 6 + bob, 26, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 16, y - 14 + bob, 6, 8);
      ctx.fillRect(x + 10, y - 14 + bob, 6, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x - 15, y - 14 + bob, 4, 2);
      ctx.fillRect(x + 11, y - 14 + bob, 4, 2);

      // Head with 64-bit shading
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(x - 13, y - 31 + bob, 26, 19);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(x - 12, y - 30 + bob, 24, 17);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 10, y - 29 + bob, 18, 12);

      // Angry Glowing Red Eyes + red glow halo
      const ex = ent.facing >= 0 ? x + 1 : x - 9;
      ctx.fillStyle = 'rgba(255, 42, 42, 0.28)';
      ctx.fillRect(ex - 3, y - 27 + bob, 14, 9);
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(ex - 1, y - 25 + bob, 10, 5);
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(ex, y - 24 + bob, 3, 3);
      ctx.fillRect(ex + 5, y - 24 + bob, 3, 3);

      // Sharp Orange Beak with highlight
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(ent.facing >= 0 ? x + 10 : x - 19, y - 21 + bob, 9, 5);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(ent.facing >= 0 ? x + 10 : x - 18, y - 21 + bob, 7, 2);

      // Lunge Slash Arc (HUNT animation)
      if (isHunt) {
        ctx.strokeStyle = '#ff2a2a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x + ent.facing * 18, y - 6, 22, -Math.PI * 0.45, Math.PI * 0.45, ent.facing < 0);
        ctx.stroke();
      }
      // Throw Wind-up (LANZAR animation)
      if (isThrow) {
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(x + ent.facing * 14, y - 26 + bob, 8, 8);
      }
    } else {
      // === 64-BIT SURVIVOR (RICH SHADING + BACKPACK + FLASHLIGHT) ===
      const hurtFlash = ent.hurtTimer > 0 && Math.floor(tick / 4) % 2 === 0;
      const coatColor = hurtFlash ? '#ffffff' : (ent.id === myClientId ? '#2563eb' : '#16a34a');
      const coatShade = hurtFlash ? '#e2e8f0' : (ent.id === myClientId ? '#1d4ed8' : '#15803d');

      // Soft directional flashlight cone for local survivor
      if (ent.id === myClientId && !isRepair) {
        const flGrad = ctx.createRadialGradient(x + ent.facing * 26, y - 6, 4, x + ent.facing * 56, y - 6, 78);
        flGrad.addColorStop(0, 'rgba(255, 248, 210, 0.16)');
        flGrad.addColorStop(1, 'rgba(255, 248, 210, 0)');
        ctx.fillStyle = flGrad;
        ctx.beginPath();
        ctx.arc(x + ent.facing * 42, y - 6, 78, 0, Math.PI * 2);
        ctx.fill();
      }

      // Legs + Boots
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 6, y + 2 + stride * 0.6, 5, 10);
      ctx.fillRect(x + 1, y + 2 - stride * 0.6, 5, 10);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x - 5, y + 2 + stride * 0.6, 3, 7);
      ctx.fillRect(x + 2, y + 2 - stride * 0.6, 3, 7);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x - 6, y + 9 + stride * 0.6, 5, 3);
      ctx.fillRect(x + 1, y + 9 - stride * 0.6, 5, 3);

      // Torso + Backpack
      const lean = isRunning ? ent.facing * 2 : (isRepair ? ent.facing * 3 : 0);
      // Backpack behind back
      ctx.fillStyle = '#713f12';
      ctx.fillRect(ent.facing >= 0 ? x - 11 + lean : x + 6 + lean, y - 11 + bob, 5, 11);
      // Jacket with dark border & highlight
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(x - 9 + lean, y - 13 + bob, 18, 17);
      ctx.fillStyle = coatShade;
      ctx.fillRect(x - 8 + lean, y - 12 + bob, 16, 15);
      ctx.fillStyle = coatColor;
      ctx.fillRect(x - 7 + lean, y - 12 + bob, 11, 14);
      // Zipper + scarf
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - 1 + lean, y - 11 + bob, 2, 13);
      ctx.fillStyle = '#FFD65A';
      ctx.fillRect(x - 7 + lean, y - 13 + bob, 14, 3);

      // Arms (wrench animation when repairing!)
      if (isRepair) {
        const wOff = Math.sin(tick / 3) * 3;
        ctx.fillStyle = '#f6d2b5';
        ctx.fillRect(x + ent.facing * 8, y - 9 + wOff, 6, 4);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + ent.facing * 13, y - 12 + wOff, 4, 8);
      } else {
        ctx.fillStyle = coatShade;
        ctx.fillRect(x - 11 + lean, y - 10 + bob - stride * 0.4, 3, 10);
        ctx.fillRect(x + 8 + lean, y - 10 + bob + stride * 0.4, 3, 10);
        ctx.fillStyle = '#f6d2b5';
        ctx.fillRect(x - 11 + lean, y - 2 + bob - stride * 0.4, 3, 3);
        ctx.fillRect(x + 8 + lean, y - 2 + bob + stride * 0.4, 3, 3);
      }

      // Head with 64-bit outline & shading
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(x - 8 + lean, y - 25 + bob, 16, 13);
      ctx.fillStyle = '#e0ac80';
      ctx.fillRect(x - 7 + lean, y - 24 + bob, 14, 11);
      ctx.fillStyle = '#f6d2b5';
      ctx.fillRect(x - 6 + lean, y - 24 + bob, 10, 9);
      // Winter beanie with pom-pom
      ctx.fillStyle = ent.id === myClientId ? '#ea5252' : '#eab308';
      ctx.fillRect(x - 8 + lean, y - 29 + bob, 16, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 8 + lean, y - 24 + bob, 16, 2);
      ctx.fillRect(x - 2 + lean, y - 32 + bob, 4, 3);

      // Eyes
      ctx.fillStyle = '#0c0d0c';
      const ex = ent.facing >= 0 ? x + lean : x - 5 + lean;
      ctx.fillRect(ex, y - 19 + bob, 2, 3);
      ctx.fillRect(ex + 4, y - 19 + bob, 2, 3);
    }

    // Name Tag + HP hearts
    ctx.font = 'bold 8px "DM Mono", monospace';
    ctx.textAlign = 'center';
    const lbl = isHunter ? 'PATO CAZADOR' : `${ent.name.slice(0, 10)} ${'♥'.repeat(ent.hp)}`;
    const tw = Math.max(46, lbl.length * 5.2 + 8);
    ctx.fillStyle = 'rgba(12,13,12,0.82)';
    ctx.fillRect(x - tw / 2, y - 42, tw, 11);
    ctx.fillStyle = isHunter ? '#ff6b6b' : '#FFD65A';
    ctx.fillText(lbl, x, y - 34);
  }

  function drawWorld(ctx) {
    const me = getMyEntity();
    if (!me) return;

    // Smooth camera centered on player
    state.camX = Math.max(0, Math.min(WORLD_W - VIEW_W, me.x - VIEW_W / 2));
    state.camY = Math.max(0, Math.min(WORLD_H - VIEW_H, me.y - VIEW_H / 2));

    ctx.save();
    ctx.translate(-Math.round(state.camX), -Math.round(state.camY));

    // Base Central Hallway Floor (64-bit dark tiled concrete)
    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < WORLD_W; gx += 64) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, WORLD_H); ctx.stroke();
    }
    for (let gy = 0; gy < WORLD_H; gy += 64) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(WORLD_W, gy); ctx.stroke();
    }

    // Draw the 6 Named Rooms with rich 64-bit floor textures & details
    ROOMS.forEach((r) => {
      ctx.fillStyle = r.floor;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Room-specific 64-bit floor pattern
      if (r.id === 'arcade') {
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.16)';
        ctx.lineWidth = 1;
        for (let fx = r.x + 32; fx < r.x + r.w; fx += 32) {
          ctx.beginPath(); ctx.moveTo(fx, r.y); ctx.lineTo(fx, r.y + r.h); ctx.stroke();
        }
        for (let fy = r.y + 32; fy < r.y + r.h; fy += 32) {
          ctx.beginPath(); ctx.moveTo(r.x, fy); ctx.lineTo(r.x + r.w, fy); ctx.stroke();
        }
      } else if (r.id === 'cumpleanos') {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        for (let fx = r.x; fx < r.x + r.w; fx += 40) {
          for (let fy = r.y; fy < r.y + r.h; fy += 40) {
            if (((fx + fy) / 40) % 2 === 0) ctx.fillRect(fx, fy, 40, 40);
          }
        }
      } else if (r.id === 'garaje') {
        // Parking bay yellow stripes
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        [114, 274, 434, 594, 722].forEach((lx) => {
          ctx.fillRect(lx, r.y + 52, 5, 200);
        });
      } else if (r.id === 'almacen') {
        ctx.fillStyle = 'rgba(217, 119, 6, 0.08)';
        for (let fy = r.y + 24; fy < r.y + r.h; fy += 24) ctx.fillRect(r.x, fy, r.w, 2);
      } else if (r.id === 'navideno') {
        // Cozy festive rug under Christmas tree
        ctx.fillStyle = 'rgba(185, 28, 28, 0.42)';
        ctx.fillRect(r.x + 180, r.y + 90, 380, 190);
        ctx.strokeStyle = 'rgba(255, 214, 90, 0.55)';
        ctx.lineWidth = 4;
        ctx.strokeRect(r.x + 190, r.y + 100, 360, 170);
      } else if (r.id === 'biblioteca') {
        // Parquet wood planks + crimson runner
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        for (let fx = r.x + 28; fx < r.x + r.w; fx += 28) ctx.fillRect(fx, r.y, 2, r.h);
        ctx.fillStyle = 'rgba(153, 27, 27, 0.35)';
        ctx.fillRect(r.x + 30, r.y + 165, r.w - 60, 40);
      }

      // Subtle inner floor shadow along north/west room walls
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(r.x + 20, r.y + 20, r.w - 40, 12);
      ctx.fillRect(r.x + 20, r.y + 20, 12, r.h - 40);

      ctx.font = 'bold 16px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.fillText(r.name, r.x + 30, r.y + 42);
    });

    // Draw North & South SALIDA Gates
    EXIT_GATES.forEach((g) => {
      const isActive = state.activeExitId === g.id;
      const isOpen = isActive && state.exitOpen;
      ctx.fillStyle = isOpen ? '#166534' : (isActive ? '#854d0e' : '#27272a');
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.strokeStyle = isOpen ? '#4DFF88' : (isActive ? '#FFD65A' : '#52525b');
      ctx.lineWidth = 4;
      ctx.strokeRect(g.x, g.y, g.w, g.h);

      ctx.font = 'bold 18px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isOpen ? '#4DFF88' : (isActive ? '#FFD65A' : '#a1a1aa');
      ctx.fillText(
        isOpen ? `${g.name} — ¡ABIERTA! ESCAPA` : (isActive ? `${g.name} — ACTIVA [MANTÉN E]` : `${g.name} (BLOQUEADA)`),
        g.x + g.w / 2,
        g.y + 40
      );

      if (isActive && !isOpen) {
        // Power Switch Panel + Progress Bar
        ctx.fillStyle = '#0c0d0c';
        ctx.fillRect(g.switchX - 24, g.switchY - 12, 48, 22);
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(g.switchX - 20, g.switchY - 8, (40 * state.exitProgress) / 100, 14);
      }
    });

    // Scratch marks (left by sprinting survivors)
    state.scratchMarks.forEach((m) => {
      ctx.fillStyle = `rgba(234, 82, 82, ${Math.min(0.6, m.life / 220)})`;
      ctx.fillRect(m.x - 4, m.y - 2, 8, 2);
      ctx.fillRect(m.x - 2, m.y + 2, 7, 2);
    });

    // Draw Obstacles with rich 64-bit 2.5D depth, cast shadows & room details
    OBSTACLES.forEach((o) => {
      if (o.x + o.w < state.camX - 50 || o.x > state.camX + VIEW_W + 50 || o.y + o.h < state.camY - 50 || o.y > state.camY + VIEW_H + 50) return;

      // Deep 64-bit cast ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(o.x + 8, o.y + 10, o.w, o.h);

      // Base Body + Dark Outline
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      ctx.fillStyle = o.color;
      ctx.fillRect(o.x, o.y, o.w, o.h);

      // 64-bit 2.5D Top Bevel + Lower Front Face Shading
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(o.x, o.y, o.w, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(o.x, o.y + o.h - 8, o.w, 8);

      // Special Room Prop Details
      if (o.kind === 'wall' || o.kind === 'pillar') {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, 3);
      } else if (o.kind === 'arcade_cab' && o.meta) {
        // Ambient neon glow on floor
        ctx.fillStyle = o.meta.screen + '22';
        ctx.fillRect(o.x - 8, o.y + o.h, o.w + 16, 18);
        // CRT screen + marquee + joystick
        ctx.fillStyle = '#0c0d0c';
        ctx.fillRect(o.x + 6, o.y + 8, o.w - 12, o.h - 20);
        ctx.fillStyle = o.meta.screen;
        ctx.fillRect(o.x + 9, o.y + 11, o.w - 18, o.h - 26);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(o.x + 11, o.y + 13, 6, 3);
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(o.x + 12, o.y + o.h - 9, 5, 4);
        ctx.fillStyle = '#EA5252';
        ctx.fillRect(o.x + o.w - 18, o.y + o.h - 9, 4, 4);
      } else if (o.kind === 'car') {
        // 64-bit Detailed Sedan (Hood lines, Windshields, Mirrors, Lights)
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(o.x + 8, o.y + 14, o.w - 16, o.h - 28);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(o.x + 12, o.y + 34, o.w - 24, 34);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(o.x + 15, o.y + 37, o.w - 42, 10);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(o.x + 12, o.y + 124, o.w - 24, 26);
        // Side mirrors
        ctx.fillStyle = o.color;
        ctx.fillRect(o.x - 6, o.y + 42, 6, 12);
        ctx.fillRect(o.x + o.w, o.y + 42, 6, 12);
        // Headlights + Taillights
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(o.x + 10, o.y + 4, 18, 8);
        ctx.fillRect(o.x + o.w - 28, o.y + 4, 18, 8);
        ctx.fillStyle = '#EA5252';
        ctx.fillRect(o.x + 10, o.y + o.h - 10, 18, 7);
        ctx.fillRect(o.x + o.w - 28, o.y + o.h - 10, 18, 7);
      } else if (o.kind === 'xmas_tree') {
        // Warm Festive Glow + Layered 64-bit Tree + Star
        const blink = Math.floor(state.tick / 15) % 2;
        ctx.fillStyle = 'rgba(255, 214, 90, 0.14)';
        ctx.beginPath(); ctx.arc(o.x + o.w / 2, o.y + o.h / 2, 74, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3f6e27';
        ctx.fillRect(o.x + 10, o.y + 10, o.w - 20, o.h - 20);
        ctx.fillStyle = '#5b7e3c';
        ctx.fillRect(o.x + 22, o.y + 22, o.w - 44, o.h - 44);
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(o.x + o.w / 2 - 9, o.y + o.h / 2 - 9, 18, 18);
        ctx.fillStyle = blink ? '#EA5252' : '#5CE1E6';
        ctx.fillRect(o.x + 18, o.y + 22, 8, 8);
        ctx.fillRect(o.x + 62, o.y + 56, 8, 8);
        ctx.fillStyle = blink ? '#FFD65A' : '#FF4FD8';
        ctx.fillRect(o.x + 62, o.y + 22, 8, 8);
        ctx.fillRect(o.x + 18, o.y + 58, 8, 8);
      } else if (o.kind === 'fireplace') {
        const flick = Math.floor(state.tick / 6) % 2;
        ctx.fillStyle = 'rgba(255, 130, 30, 0.2)';
        ctx.beginPath(); ctx.arc(o.x + o.w / 2, o.y + o.h / 2, 68, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#141614';
        ctx.fillRect(o.x + 20, o.y + 10, o.w - 40, o.h - 16);
        ctx.fillStyle = '#ff7a1a';
        ctx.fillRect(o.x + 28, o.y + 16, o.w - 56, 18);
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(o.x + 34, o.y + 18 + flick * 2, o.w - 68, 12);
      } else if (o.kind === 'bookshelf') {
        // Multi-colored 64-bit book spines!
        const bCols = ['#ea5252', '#3b82f6', '#eab308', '#22c55e', '#a855f7'];
        for (let by = o.y + 8; by < o.y + o.h - 14; by += 18) {
          ctx.fillStyle = '#2e180a';
          ctx.fillRect(o.x + 4, by, o.w - 8, 12);
          for (let bx = o.x + 6, ci = 0; bx < o.x + o.w - 10; bx += 6, ci++) {
            ctx.fillStyle = bCols[(ci + Math.floor(by)) % bCols.length];
            ctx.fillRect(bx, by + 1, 4, 10);
          }
        }
      } else if (o.kind === 'crate') {
        ctx.strokeStyle = '#5c3415';
        ctx.lineWidth = 3;
        ctx.strokeRect(o.x + 6, o.y + 6, o.w - 12, o.h - 12);
        ctx.beginPath();
        ctx.moveTo(o.x + 6, o.y + 6); ctx.lineTo(o.x + o.w - 6, o.y + o.h - 6);
        ctx.moveTo(o.x + o.w - 6, o.y + 6); ctx.lineTo(o.x + 6, o.y + o.h - 6);
        ctx.stroke();
      } else if (o.kind === 'gifts') {
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(o.x + o.w / 2 - 4, o.y, 8, o.h);
        ctx.fillRect(o.x, o.y + o.h / 2 - 4, o.w, 8);
      } else if (o.kind === 'party_table') {
        // Tablecloth + Party Cake + Chairs
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(o.x + 4, o.y + 4, o.w - 8, o.h - 8);
        ctx.fillStyle = '#ff8da1';
        ctx.fillRect(o.x + o.w / 2 - 12, o.y + 8, 24, 16);
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(o.x + o.w / 2 - 2, o.y + 10, 4, 6);
        ctx.fillStyle = '#EA5252';
        ctx.fillRect(o.x + 14, o.y - 10, 12, 8);
        ctx.fillRect(o.x + 56, o.y - 10, 12, 8);
        ctx.fillRect(o.x + 98, o.y - 10, 12, 8);
        ctx.fillRect(o.x + 14, o.y + o.h + 2, 12, 8);
        ctx.fillRect(o.x + 56, o.y + o.h + 2, 12, 8);
        ctx.fillRect(o.x + 98, o.y + o.h + 2, 12, 8);
      }
    });

    // Draw 7 Generators
    state.generators.forEach((g) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(g.x - 18, g.y - 10, 36, 26);

      ctx.fillStyle = g.done ? '#16a34a' : '#b45309';
      ctx.fillRect(g.x - 18, g.y - 18, 36, 28);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(g.x - 14, g.y - 14, 28, 16);
      // Pistons + Indicator Light
      const pistonY = g.done ? Math.sin(state.tick / 3) * 3 : 0;
      ctx.fillStyle = g.done ? '#4DFF88' : '#FFD65A';
      ctx.fillRect(g.x - 10, g.y - 11 + pistonY, 6, 10);
      ctx.fillRect(g.x + 4, g.y - 11 - pistonY, 6, 10);

      // Progress Bar
      ctx.fillStyle = '#0c0d0c';
      ctx.fillRect(g.x - 22, g.y - 28, 44, 7);
      ctx.fillStyle = g.done ? '#4DFF88' : '#FFD65A';
      ctx.fillRect(g.x - 21, g.y - 27, (42 * g.progress) / 100, 5);
    });

    // Draw All Entities sorted by Y
    const allEnts = Object.values(state.players).filter((p) => !p.escaped && p.hp > 0);
    if (state.useAIHunter && state.aiHunter) allEnts.push(state.aiHunter);
    allEnts.sort((a, b) => a.y - b.y);
    allEnts.forEach((ent) => draw64Character(ctx, ent, state.tick));

    // Draw Thrown Rubber Duck Projectiles
    state.projectiles.forEach((p) => {
      ctx.fillStyle = '#FFD65A';
      ctx.fillRect(p.x - 7, p.y - 7, 14, 14);
      ctx.fillStyle = '#FF7A1A';
      ctx.fillRect(p.x + 4, p.y - 3, 5, 4);
      ctx.fillStyle = '#EA5252';
      ctx.fillRect(p.x - 3, p.y - 3, 4, 4);
    });

    // Sparks
    state.sparks.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y, 3, 3);
    });

    // Floating Feedback Texts (+8% ¡BIEN! / -18% ¡FALLO!)
    state.floatingTexts.forEach((ft) => {
      ctx.font = 'bold 11px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0c0d0c';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });

    ctx.restore();

    // === SCREEN-SPACE HORROR VIGNETTE & TERROR PULSE ===
    const layer = chaseAudio.activeLayer;
    if (layer >= 2 && state.myRole === 'survivor') {
      const pulse = layer === 3 ? (0.24 + Math.sin(state.tick / 5) * 0.12) : 0.14;
      const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 120, VIEW_W / 2, VIEW_H / 2, 360);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // === SKILL CHECK OVERLAY ===
    if (state.skillCheck) {
      const sc = state.skillCheck;
      const bx = VIEW_W / 2 - 110;
      const by = VIEW_H - 72;
      ctx.fillStyle = 'rgba(12, 13, 12, 0.9)';
      ctx.fillRect(bx - 10, by - 22, 240, 48);
      ctx.strokeStyle = '#FFD65A';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 10, by - 22, 240, 48);

      ctx.font = 'bold 10px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFD65A';
      ctx.fillText('SKILL CHECK · ¡PRESIONA ESPACIO!', VIEW_W / 2, by - 8);

      ctx.fillStyle = '#27272a';
      ctx.fillRect(bx, by, 220, 14);
      ctx.fillStyle = '#4DFF88';
      ctx.fillRect(bx + sc.zoneStart * 220, by, (sc.zoneEnd - sc.zoneStart) * 220, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bx + sc.pos * 220 - 2, by - 3, 4, 20);
    }

    // === 64-BIT CORNER MINIMAP RADAR ===
    const mw = 128;
    const mh = 77;
    const mx = VIEW_W - mw - 10;
    const my = 10;
    ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#FFD65A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, mw, mh);

    // Rooms on minimap
    ROOMS.forEach((r) => {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(mx + (r.x / WORLD_W) * mw, my + (r.y / WORLD_H) * mh, (r.w / WORLD_W) * mw, (r.h / WORLD_H) * mh);
    });
    // Generators on minimap
    state.generators.forEach((g) => {
      ctx.fillStyle = g.done ? '#4DFF88' : '#FFD65A';
      ctx.fillRect(mx + (g.x / WORLD_W) * mw - 2, my + (g.y / WORLD_H) * mh - 2, 4, 4);
    });
    // Active Exit beacon on minimap
    if (state.activeExitId) {
      const gate = EXIT_GATES.find((e) => e.id === state.activeExitId);
      if (gate) {
        ctx.fillStyle = state.exitOpen ? '#4DFF88' : '#5CE1E6';
        ctx.fillRect(mx + (gate.switchX / WORLD_W) * mw - 4, my + (gate.switchY / WORLD_H) * mh - 2, 8, 4);
      }
    }
    // Player dot on minimap
    ctx.fillStyle = '#5CE1E6';
    ctx.fillRect(mx + (me.x / WORLD_W) * mw - 2, my + (me.y / WORLD_H) * mh - 2, 5, 5);
    // Hunter dot (visible only when close or if you ARE the hunter)
    const hunter = getHunterEntity();
    if (hunter && (state.myRole === 'hunter' || Math.hypot(hunter.x - me.x, hunter.y - me.y) < 380)) {
      ctx.fillStyle = '#EA5252';
      ctx.fillRect(mx + (hunter.x / WORLD_W) * mw - 2, my + (hunter.y / WORLD_H) * mh - 2, 5, 5);
    }
  }

  /* =========================================================
     HUD & REALTIME SYNC
  ========================================================= */
  function updateLiveHUD() {
    const me = getMyEntity();
    const hunter = getHunterEntity();
    if (!me) return;

    state.elapsedSec = Math.floor((Date.now() - state.startTime) / 1000);
    const mm = String(Math.floor(state.elapsedSec / 60)).padStart(2, '0');
    const ss = String(state.elapsedSec % 60).padStart(2, '0');
    document.getElementById('mg-live-timer').textContent = `${mm}:${ss}`;

    const doneGens = getCompletedGenCount();
    document.getElementById('mg-live-score').textContent = `${doneGens} / ${GENS_NEEDED}`;

    const statusEl = document.getElementById('mg-live-status');
    if (state.exitOpen) {
      statusEl.textContent = `¡${state.activeExitId === 'norte' ? 'SALIDA NORTE' : 'SALIDA SUR'} ABIERTA! ¡CORRE A ESCAPAR!`;
    } else if (state.activeExitId) {
      statusEl.textContent = `¡5/5 GENERADORES! VE A ${state.activeExitId === 'norte' ? 'SALIDA NORTE (ARRIBA)' : 'SALIDA SUR (ABAJO)'} Y MANTÉN [E]`;
    } else {
      statusEl.textContent = state.myRole === 'hunter'
        ? 'ERES PATO CAZADOR · [ESPACIO] ATACAR · [Q] LANZAR PATO'
        : 'REPARA 5 GENERADORES [E] · [SHIFT] CORRER · ESQUIVA A PATO';
    }

    document.getElementById('dbd-role-hud').textContent =
      state.myRole === 'hunter'
        ? `CAZADOR · LANZAR: ${me.throwCd > 0 ? Math.ceil(me.throwCd / 60) + 's' : 'LISTO'}`
        : `SUPERVIVIENTE · ${'❤️'.repeat(me.hp) || '💀'}`;
    document.getElementById('dbd-stamina-hud').textContent = `${Math.round(me.stamina)}%`;

    // Update 3-Layer Chase Music based on distance
    let refDist = 9999;
    if (state.myRole === 'survivor' && hunter) {
      refDist = Math.hypot(hunter.x - me.x, hunter.y - me.y);
    } else if (state.myRole === 'hunter') {
      getAliveSurvivors().forEach((s) => {
        refDist = Math.min(refDist, Math.hypot(s.x - me.x, s.y - me.y));
      });
    }
    chaseAudio.updateProximity(refDist);

    const badge = document.getElementById('dbd-terror-badge');
    const L = chaseAudio.activeLayer;
    badge.className = `dbd-terror-badge ${L > 0 ? 'layer-' + L : ''}`;
    badge.textContent = L === 3 ? 'CAPA 3 · ¡CAZANDO!' : L === 2 ? 'CAPA 2 · CERCA' : L === 1 ? 'CAPA 1 · LEJANO' : 'SEGURO';
  }

  function syncRoomState() {
    if (state.mode !== 'room' || !state.roomChannel) return;
    const now = Date.now();
    if (now - state.lastNetSync < 55) return;
    state.lastNetSync = now;

    const me = getMyEntity();
    if (!me) return;
    const payload = {
      id: me.id,
      x: Math.round(me.x),
      y: Math.round(me.y),
      facing: me.facing,
      anim: me.anim,
      hp: me.hp,
      escaped: me.escaped,
      attackTimer: me.attackTimer,
      throwTimer: me.throwTimer
    };
    if (state.isHost && state.useAIHunter && state.aiHunter) {
      payload.ai = {
        x: Math.round(state.aiHunter.x),
        y: Math.round(state.aiHunter.y),
        facing: state.aiHunter.facing,
        anim: state.aiHunter.anim,
        attackTimer: state.aiHunter.attackTimer,
        throwTimer: state.aiHunter.throwTimer
      };
    }
    state.roomChannel.send({ type: 'broadcast', event: 'state', payload });
  }

  function gameLoop() {
    if (state.screen === 'playing' && !state.matchOver) {
      state.tick += 1;
      updateLocalPlayer();
      updateAIHunter();
      updateProjectilesAndFX();
      updateLiveHUD();
      syncRoomState();
      checkMatchEnd();

      const canvas = document.getElementById('dbd-canvas');
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        drawWorld(ctx);
      }
    }
    requestAnimationFrame(gameLoop);
  }

  /* =========================================================
     MULTIPLAYER ROOM LOBBY (SUPABASE REALTIME 2-3 PLAYERS)
  ========================================================= */
  function renderRoomRoster() {
    const list = Object.values(state.lobbyPlayers);
    document.getElementById('room-count').textContent = String(list.length);
    const box = document.getElementById('room-roster');
    box.innerHTML = list
      .map(
        (p) => `
      <div class="dbd-player-row">
        <span>${p.name.toUpperCase()} ${p.id === myClientId ? '(TÚ)' : ''}</span>
        <span class="dbd-role-pill ${p.role === 'hunter' ? 'is-hunter' : 'is-surv'}">
          ${p.role === 'hunter' ? 'CAZADOR' : 'SUPERVIVIENTE'}
        </span>
      </div>`
      )
      .join('');

    const hasHunter = list.some((p) => p.role === 'hunter');
    document.getElementById('room-hunter-info').textContent = hasHunter
      ? 'Un jugador será EL CAZADOR (PATO) en esta partida.'
      : 'Ningún jugador eligió Cazador: Pato será controlado por la I.A.';
  }

  function joinMultiplayerRoom(code, isHost) {
    if (!sb) {
      alert('Supabase Realtime no está disponible en este momento.');
      return;
    }
    if (state.roomChannel) {
      sb.removeChannel(state.roomChannel);
      state.roomChannel = null;
    }

    state.roomCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!state.roomCode) return;
    state.isHost = isHost;
    state.myRole = 'survivor';

    document.getElementById('room-waiting-box').hidden = false;
    document.getElementById('room-code-display').textContent = state.roomCode;

    const ch = sb.channel(`esquiva-room-${state.roomCode}`, {
      config: { presence: { key: myClientId } }
    });

    ch.on('presence', { event: 'sync' }, () => {
      const pres = ch.presenceState();
      const next = {};
      Object.entries(pres).forEach(([key, arr]) => {
        if (arr && arr[0] && Object.keys(next).length < 3) {
          next[key] = arr[0];
        }
      });
      state.lobbyPlayers = next;
      renderRoomRoster();
    });

    ch.on('broadcast', { event: 'start_match' }, ({ payload }) => {
      if (!payload) return;
      startMatch({ mode: 'room', roomPlayersList: payload.players, forcedExitId: payload.exitId });
    });

    ch.on('broadcast', { event: 'state' }, ({ payload }) => {
      if (!payload || payload.id === myClientId) return;
      const ent = state.players[payload.id];
      if (ent) {
        ent.x = payload.x;
        ent.y = payload.y;
        ent.facing = payload.facing;
        ent.anim = payload.anim;
        ent.hp = payload.hp;
        ent.escaped = payload.escaped;
        ent.attackTimer = payload.attackTimer;
        ent.throwTimer = payload.throwTimer;
      }
      if (payload.ai && state.aiHunter && !state.isHost) {
        Object.assign(state.aiHunter, payload.ai);
      }
    });

    ch.on('broadcast', { event: 'gen' }, ({ payload }) => {
      const g = state.generators[payload.id];
      if (!g) return;
      g.progress = Math.max(g.progress, payload.progress);
      if (payload.done && !g.done) {
        g.done = true;
        checkActivateExit();
      }
    });

    ch.on('broadcast', { event: 'exit' }, ({ payload }) => {
      state.exitProgress = Math.max(state.exitProgress, payload.progress || 0);
      if (payload.open) state.exitOpen = true;
    });

    ch.on('broadcast', { event: 'proj' }, ({ payload }) => {
      if (payload && payload.ownerId !== myClientId) state.projectiles.push(payload);
    });

    ch.on('broadcast', { event: 'hit' }, ({ payload }) => {
      const target = state.players[payload.targetId];
      if (target) {
        target.hp = payload.hp;
        target.hurtTimer = 90;
      }
    });

    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ id: myClientId, name: state.myName, role: state.myRole, isHost });
      }
    });

    state.roomChannel = ch;
  }

  /* =========================================================
     BOOT & INPUT BINDINGS
  ========================================================= */
  document.addEventListener('DOMContentLoaded', async () => {
    const sess = await window.HQTGameShell.initSession();
    state.myName = (sess && sess.userProfile && sess.userProfile.username) || 'JUGADOR';

    const muteBtn = document.getElementById('btn-esquiva-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const nextMuted = !window.HQTGameShell.isMuted();
        window.HQTGameShell.setMuted(nextMuted);
        muteBtn.textContent = nextMuted ? 'AUDIO: OFF' : 'AUDIO: ON';
      });
    }

    document.getElementById('btn-start-solo').addEventListener('click', () => {
      startMatch({
        mode: 'solo',
        roomPlayersList: [{ id: myClientId, name: state.myName, role: 'survivor' }]
      });
    });

    document.getElementById('btn-create-room').addEventListener('click', () => {
      const code = Math.random().toString(36).slice(2, 6).toUpperCase();
      document.getElementById('input-room-code').value = code;
      joinMultiplayerRoom(code, true);
    });

    document.getElementById('btn-join-room').addEventListener('click', () => {
      const code = document.getElementById('input-room-code').value.trim();
      if (code) joinMultiplayerRoom(code, false);
    });

    document.getElementById('btn-role-surv').addEventListener('click', async () => {
      state.myRole = 'survivor';
      if (state.roomChannel) await state.roomChannel.track({ id: myClientId, name: state.myName, role: 'survivor', isHost: state.isHost });
    });

    document.getElementById('btn-role-hunter').addEventListener('click', async () => {
      const otherHunter = Object.values(state.lobbyPlayers).some((p) => p.role === 'hunter' && p.id !== myClientId);
      if (otherHunter) {
        window.HQTGameShell.playSfx('Error.mp3', 0.45);
        return;
      }
      state.myRole = 'hunter';
      if (state.roomChannel) await state.roomChannel.track({ id: myClientId, name: state.myName, role: 'hunter', isHost: state.isHost });
    });

    document.getElementById('btn-start-room').addEventListener('click', () => {
      const list = Object.values(state.lobbyPlayers);
      if (!list.length) return;
      const exitId = Math.random() < 0.5 ? 'norte' : 'sur';
      if (state.roomChannel) {
        state.roomChannel.send({ type: 'broadcast', event: 'start_match', payload: { players: list, exitId } });
      }
      startMatch({ mode: 'room', roomPlayersList: list, forcedExitId: exitId });
    });

    document.getElementById('btn-back-lobby').addEventListener('click', returnToLobby);

    // Action buttons & Mobile Touch D-Pad
    document.querySelectorAll('[data-dpad]').forEach((btn) => {
      const k = btn.dataset.dpad;
      const setDown = (e) => { e.preventDefault(); state.keys[k] = true; };
      const setUp = (e) => { e.preventDefault(); state.keys[k] = false; };
      btn.addEventListener('pointerdown', setDown);
      btn.addEventListener('pointerup', setUp);
      btn.addEventListener('pointerleave', setUp);
      btn.addEventListener('pointercancel', setUp);
    });

    const btnInt = document.getElementById('btn-act-interact');
    btnInt.addEventListener('pointerdown', () => { state.touchInteract = true; });
    btnInt.addEventListener('pointerup', () => { state.touchInteract = false; });
    btnInt.addEventListener('pointerleave', () => { state.touchInteract = false; });

    document.getElementById('btn-act-primary').addEventListener('click', () => {
      const me = getMyEntity();
      if (!me) return;
      if (me.role === 'hunter') performHunterAttack(me);
      else triggerSkillCheckPress();
    });

    document.getElementById('btn-act-throw').addEventListener('click', () => {
      const me = getMyEntity();
      if (me && me.role === 'hunter') performHunterThrow(me);
    });

    // Use physical e.code so holding/releasing Shift NEVER leaves lowercase/uppercase keys stuck!
    window.addEventListener('keydown', (e) => {
      if (state.screen !== 'playing') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      state.keys[e.code] = true;

      if (e.repeat) return;
      const me = getMyEntity();
      if (!me) return;
      if (e.code === 'Space') {
        if (me.role === 'hunter') performHunterAttack(me);
        else triggerSkillCheckPress();
      }
      if (e.code === 'KeyQ' && me.role === 'hunter') {
        performHunterThrow(me);
      }
    });

    window.addEventListener('keyup', (e) => {
      state.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      state.keys = {};
      state.touchInteract = false;
    });

    requestAnimationFrame(gameLoop);
  });
})();
