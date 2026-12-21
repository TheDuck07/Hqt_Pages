/* =========================================================
   04 · ESQUIVA A PATO — 64-BIT DARK PIXEL ART SURVIVAL HORROR
   - 3 Selectable Maps via mapData.json:
       facility | wood_maze | haunted_forest | random
   - 7 Transparent 64-Bit Sprite Sheets + atlas.json:
       4 Survivors + 3 Infected Hunters (random no-repeat assignment)
   - Crisp DPR-scaled Pixel Art Canvas (imageSmoothingEnabled = false)
   - Foot Hitbox + True Y-Sorting (characters pass in front/behind props)
   - Atmosphere: Player-centered Dark Vignette, Drifting Fog, Generator Glow
   - 3-Layer Dynamic Proximity Chase Theme + Explosion-only Attack SFX
   - 1 Player (vs AI BFS Hunter) OR 2-4 Players Online (Supabase Realtime)
========================================================= */
'use strict';

(() => {
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  const Registry = window.EsquivaCharacterRegistry;

  const VIEW_W = 800;
  const VIEW_H = 450;
  const MAP_IDS = ['facility', 'wood_maze', 'haunted_forest'];

  /* =========================================================
     PER-HUNTER 4-STATE DYNAMIC MUSIC ENGINE
     Cazador 1 (crt_stalker) | Cazador 2 (flame_fiend) | Cazador 3 (plague_doctor)
     States: intro (lejos) | repair (tarea/reparación) | stalk (asechando) | chase (cerca/muy cerca)
  ========================================================= */
  const HUNTER_SOUNDTRACKS = {
    crt_stalker: {
      folder: 'Cazador 1',
      intro: 'Lejos - Introduccion.mp3',
      repair: 'Tarea - reparacion.mp3',
      stalk: 'asechando.mp3',
      chase: 'cerca - muy cerca.mp3'
    },
    flame_fiend: {
      folder: 'Cazador 2',
      intro: 'lejos -  introduccion.mp3',
      repair: 'tarea - reparacion.mp3',
      stalk: 'asechando.mp4',
      chase: 'cerca - muy cerca.mp3'
    },
    plague_doctor: {
      folder: 'Cazador 3',
      intro: 'lejos- introduccion.mp3',
      repair: 'tarea - reparacion.mp3',
      stalk: 'asechando.mp3',
      chase: 'cerca - muy cerca.mp3'
    }
  };

  class ChaseAudioEngine {
    constructor() {
      this.tracks = {};
      this.started = false;
      this.activeLayer = 0; // 0=intro, 1=repair, 2=stalk, 3=chase
      this.activeMood = 'intro';
      this.hunterId = 'plague_doctor';
    }

    start(hunterCharacterId) {
      this.stop();
      this.hunterId = HUNTER_SOUNDTRACKS[hunterCharacterId] ? hunterCharacterId : 'plague_doctor';
      const cfg = HUNTER_SOUNDTRACKS[this.hunterId];
      const base = `../assets/sound_musics/${encodeURIComponent(cfg.folder)}`;

      ['intro', 'repair', 'stalk', 'chase'].forEach((key) => {
        const audio = new Audio(`${base}/${encodeURIComponent(cfg[key])}`);
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = 0;
        this.tracks[key] = audio;
        audio.play().catch(() => { /* unlocked on next user gesture if needed */ });
      });

      this.started = true;
      this.activeMood = 'intro';
      this.activeLayer = 0;
    }

    updateState({ dist, isRepairing, isChasing }) {
      let mood = 'intro';
      let layer = 0;
      if (dist <= 220 || (isChasing && dist <= 310)) {
        mood = 'chase';
        layer = 3;
      } else if (dist <= 470) {
        mood = 'stalk';
        layer = 2;
      } else if (isRepairing) {
        mood = 'repair';
        layer = 1;
      } else {
        mood = 'intro';
        layer = 0;
      }

      this.activeMood = mood;
      this.activeLayer = layer;

      if (!this.started) return;
      const muted = window.HQTGameShell && window.HQTGameShell.isMuted();
      const targetVols = muted
        ? { intro: 0, repair: 0, stalk: 0, chase: 0 }
        : {
          intro: mood === 'intro' ? 0.34 : 0,
          repair: mood === 'repair' ? 0.38 : 0,
          stalk: mood === 'stalk' ? 0.42 : 0,
          chase: mood === 'chase' ? 0.48 : 0
        };

      Object.entries(this.tracks).forEach(([key, audio]) => {
        if (!audio) return;
        const target = targetVols[key] || 0;
        if (target > 0.01 && audio.paused) {
          audio.play().catch(() => {});
        }
        const diff = target - audio.volume;
        const next = Math.abs(diff) < 0.015 ? target : audio.volume + diff * 0.08;
        audio.volume = Math.max(0, Math.min(1, next));
      });
    }

    stop() {
      this.activeLayer = 0;
      this.activeMood = 'intro';
      Object.values(this.tracks).forEach((audio) => {
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.src = '';
        } catch { /* ignore */ }
      });
      this.tracks = {};
      this.started = false;
    }
  }

  const chaseAudio = new ChaseAudioEngine();

  /* =========================================================
     64-BIT PROCEDURAL PIXEL-ART MAP BAKER (EXACT COLLISION = VISUAL)
  ========================================================= */
  const mapCache = new Map();

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function bakeMapCanvas(data) {
    const ww = data.width || 2000;
    const wh = data.height || 1125;
    const c = document.createElement('canvas');
    c.width = ww;
    c.height = wh;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rnd = seededRand(data.id === 'facility' ? 101 : data.id === 'wood_maze' ? 202 : 303);
    const theme = data.theme || data.id;

    // 1. Base ground texture (crisp 64-bit pixel art)
    if (theme === 'facility') {
      g.fillStyle = '#181c22';
      g.fillRect(0, 0, ww, wh);
      // Concrete tiles 40x40
      for (let y = 0; y < wh; y += 40) {
        for (let x = 0; x < ww; x += 40) {
          const shade = Math.floor(rnd() * 10) - 5;
          g.fillStyle = `rgb(${28 + shade}, ${32 + shade}, ${39 + shade})`;
          g.fillRect(x + 1, y + 1, 38, 38);
          if (rnd() < 0.16) {
            g.fillStyle = 'rgba(0,0,0,0.22)';
            g.fillRect(x + 6 + Math.floor(rnd() * 20), y + 8 + Math.floor(rnd() * 20), 8, 2);
          }
        }
      }
      // Room floor variations
      (data.rooms || []).forEach((rm) => {
        if (rm.floor === 'carpet_purple') {
          g.fillStyle = '#231b30';
          g.fillRect(rm.x, rm.y, rm.w, rm.h);
          for (let y = rm.y; y < rm.y + rm.h; y += 24) {
            for (let x = rm.x; x < rm.x + rm.w; x += 24) {
              if ((x + y) % 48 === 0) {
                g.fillStyle = '#2c223c';
                g.fillRect(x + 4, y + 4, 8, 8);
              }
            }
          }
        } else if (rm.floor === 'checker') {
          for (let y = rm.y; y < rm.y + rm.h; y += 32) {
            for (let x = rm.x; x < rm.x + rm.w; x += 32) {
              const odd = (((x - rm.x) / 32) + ((y - rm.y) / 32)) % 2 === 0;
              g.fillStyle = odd ? '#2a2d33' : '#1b1d22';
              g.fillRect(x, y, 32, 32);
            }
          }
        } else if (rm.floor === 'wood_warm' || rm.floor === 'wood_dark') {
          const base = rm.floor === 'wood_warm' ? [48, 31, 24] : [36, 26, 22];
          for (let y = rm.y; y < rm.y + rm.h; y += 16) {
            const d = Math.floor(rnd() * 8) - 4;
            g.fillStyle = `rgb(${base[0] + d},${base[1] + d},${base[2] + d})`;
            g.fillRect(rm.x, y, rm.w, 15);
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(rm.x, y + 15, rm.w, 1);
          }
        } else if (rm.floor === 'concrete_oil') {
          g.fillStyle = '#1e2228';
          g.fillRect(rm.x, rm.y, rm.w, rm.h);
          for (let i = 0; i < 6; i++) {
            g.fillStyle = 'rgba(8, 10, 14, 0.45)';
            g.beginPath();
            g.ellipse(rm.x + 80 + rnd() * (rm.w - 160), rm.y + 60 + rnd() * (rm.h - 120), 26 + rnd() * 24, 14 + rnd() * 14, 0, 0, Math.PI * 2);
            g.fill();
          }
        }
        // Subtle room label stenciled on floor
        g.font = 'bold 12px "DM Mono", monospace';
        g.fillStyle = 'rgba(255, 255, 255, 0.12)';
        g.textAlign = 'left';
        g.fillText(rm.name, rm.x + 12, rm.y + 20);
      });
    } else if (theme === 'wood_maze') {
      g.fillStyle = '#1d1a16';
      g.fillRect(0, 0, ww, wh);
      for (let i = 0; i < 1600; i++) {
        const px = Math.floor(rnd() * ww);
        const py = Math.floor(rnd() * wh);
        g.fillStyle = rnd() < 0.5 ? '#26211b' : '#161310';
        g.fillRect(px, py, 6 + Math.floor(rnd() * 10), 4 + Math.floor(rnd() * 6));
      }
      // Muddy puddles
      for (let i = 0; i < 28; i++) {
        g.fillStyle = 'rgba(20, 32, 42, 0.42)';
        g.beginPath();
        g.ellipse(140 + rnd() * (ww - 280), 140 + rnd() * (wh - 280), 22 + rnd() * 34, 12 + rnd() * 18, 0, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // haunted_forest
      g.fillStyle = '#141d17';
      g.fillRect(0, 0, ww, wh);
      for (let i = 0; i < 2200; i++) {
        const px = Math.floor(rnd() * ww);
        const py = Math.floor(rnd() * wh);
        g.fillStyle = rnd() < 0.55 ? '#1b281f' : '#101812';
        g.fillRect(px, py, 8, 6);
      }
      // Dirt footpaths connecting exits & center
      g.strokeStyle = '#2d251d';
      g.lineWidth = 72;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(1000, 120); g.lineTo(1000, 1005);
      g.moveTo(310, 240); g.lineTo(1690, 240);
      g.moveTo(310, 885); g.lineTo(1690, 885);
      g.moveTo(380, 240); g.lineTo(380, 885);
      g.moveTo(1620, 240); g.lineTo(1620, 885);
      g.stroke();
      g.strokeStyle = '#382e24';
      g.lineWidth = 42;
      g.stroke();
    }

    // 2. Floor power cables linking generators toward exits
    const ex0 = (data.exits && data.exits[0]) || { switchX: 1000, switchY: 120 };
    g.strokeStyle = '#3c1f1f';
    g.lineWidth = 3;
    (data.generators || []).forEach((gen) => {
      g.beginPath();
      g.moveTo(gen.x, gen.y);
      g.lineTo(gen.x, (gen.y + ex0.switchY) / 2);
      g.lineTo(ex0.switchX, ex0.switchY);
      g.stroke();
    });

    // 3. Outer perimeter walls matching data.bounds EXACTLY
    const b = data.bounds || { left: 80, top: 80, right: ww - 80, bottom: wh - 80 };
    g.fillStyle = '#090b0f';
    g.fillRect(0, 0, ww, b.top);
    g.fillRect(0, b.bottom, ww, wh - b.bottom);
    g.fillRect(0, 0, b.left, wh);
    g.fillRect(b.right, 0, ww - b.right, wh);

    // Crisp wall trim along bounds
    g.strokeStyle = theme === 'wood_maze' ? '#5c422c' : (theme === 'haunted_forest' ? '#2c4232' : '#4a5568');
    g.lineWidth = 6;
    g.strokeRect(b.left - 3, b.top - 3, (b.right - b.left) + 6, (b.bottom - b.top) + 6);

    // Light fixture plates on the floor/ceiling
    (data.lights || []).forEach((l) => {
      g.fillStyle = 'rgba(255, 220, 140, 0.12)';
      g.beginPath();
      g.arc(l.x, l.y, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d333d';
      g.fillRect(l.x - 4, l.y - 4, 8, 8);
      g.fillStyle = l.color || '#FFD65A';
      g.fillRect(l.x - 2, l.y - 2, 4, 4);
    });

    return c;
  }

  async function loadMapBundle(mapId) {
    if (mapCache.has(mapId)) return mapCache.get(mapId);
    const res = await fetch(`../assets/maps/${mapId}.mapData.json?v=34`);
    if (!res.ok) throw new Error(`No se pudo cargar ${mapId}.mapData.json`);
    const data = await res.json();
    const image = bakeMapCanvas(data);
    const bundle = { data, image };
    mapCache.set(mapId, bundle);
    return bundle;
  }

  /* =========================================================
     GAME STATE
  ========================================================= */
  const myClientId = 'p_' + Math.random().toString(36).slice(2, 9);

  // Offscreen scratch canvas for tinted extra-player sprites
  const tintCanvas = document.createElement('canvas');
  tintCanvas.width = 160;
  tintCanvas.height = 160;
  const tintCtx = tintCanvas.getContext('2d');

  // Offscreen dynamic lighting canvas (VIEW_W x VIEW_H)
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
  const lightCtx = lightCanvas.getContext('2d');

  const state = {
    screen: 'lobby', // 'lobby' | 'playing'
    mode: 'solo',    // 'solo' | 'room'
    selectedMapPick: 'random',
    activeMapId: 'facility',
    mapData: null,
    mapImage: null,
    assetsReady: false,

    roomCode: '',
    roomChannel: null,
    isHost: true,
    lobbyPlayers: {},
    myRole: 'survivor',
    useAIHunter: true,

    tick: 0,
    introTimer: 0,
    introMax: 300,
    startTime: 0,
    elapsedSec: 0,
    matchOver: false,

    players: {},
    aiHunter: null,
    generators: [],
    doors: [],
    wirePuzzleDoor: null,
    spectating: false,
    spectateIdx: 0,
    staticTimer: 0,
    staticCooldown: 560,
    activeExitId: null,
    chosenExitSeed: null,
    exitProgress: 0,
    exitOpen: false,
    projectiles: [],
    sparks: [],
    floatingTexts: [],
    scratchMarks: [],
    noiseAlert: null,
    repairLockTimer: 0,
    skillCheck: null,

    fogClouds: Array.from({ length: 14 }, (_, i) => ({
      x: (i * 190) % 2000,
      y: (i * 130) % 1125,
      r: 120 + (i % 4) * 45,
      vx: 0.18 + (i % 3) * 0.09
    })),

    camX: 0,
    camY: 0,
    dpr: 1,
    keys: {},
    touchInteract: false,
    lastNetSync: 0,
    myName: 'JUGADOR'
  };

  function getWorldW() { return (state.mapData && state.mapData.width) || 2000; }
  function getWorldH() { return (state.mapData && state.mapData.height) || 1125; }
  function getGensNeeded() { return (state.mapData && state.mapData.gensNeeded) || 5; }
  function getObstacles() { return (state.mapData && state.mapData.obstacles) || []; }
  function getExits() { return (state.mapData && state.mapData.exits) || []; }
  function getNavNodes() { return (state.mapData && state.mapData.navNodes) || []; }

  function getMyEntity() { return state.players[myClientId]; }
  function getHunterEntity() {
    if (state.useAIHunter) return state.aiHunter;
    return Object.values(state.players).find((p) => p.role === 'hunter') || state.aiHunter;
  }
  function getAliveSurvivors() {
    return Object.values(state.players).filter((p) => p.role === 'survivor' && p.hp > 0 && !p.escaped);
  }
  function getViewTarget() {
    const me = getMyEntity();
    if (!state.spectating) return me;
    const alive = getAliveSurvivors();
    if (!alive.length) return me;
    return alive[((state.spectateIdx % alive.length) + alive.length) % alive.length];
  }
  function updateSpectatorUI() {
    const bar = document.getElementById('spectator-bar');
    const lbl = document.getElementById('spectator-label');
    if (!bar || !lbl) return;
    if (!state.spectating) {
      bar.hidden = true;
      return;
    }
    const me = getMyEntity();
    const target = getViewTarget();
    const aliveCount = getAliveSurvivors().length;
    bar.hidden = false;
    const myTag = me && me.escaped ? '✅ ESCAPASTE' : '💀 ELIMINADO';
    lbl.innerHTML = `${myTag} · 👁️ ESPECTANDO A: <strong>${target ? target.name.toUpperCase() : '---'}</strong> (${aliveCount} VIVOS)`;
  }
  function getCompletedGenCount() {
    return state.generators.filter((g) => g.done).length;
  }

  /* =========================================================
     CRISP DPR CANVAS SETUP (PIXEL ART NITIDEZ)
  ========================================================= */
  function syncCanvasDpr() {
    const canvas = document.getElementById('dbd-canvas');
    if (!canvas) return;
    const dpr = Math.min(Math.max(Math.round(window.devicePixelRatio || 1), 1), 2);
    state.dpr = dpr;
    if (canvas.width !== VIEW_W * dpr || canvas.height !== VIEW_H * dpr) {
      canvas.width = VIEW_W * dpr;
      canvas.height = VIEW_H * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }
  }

  /* =========================================================
     COLLISION HELPERS (RECT & CIRCLE OBSTACLES + FOOT HITBOX)
  ========================================================= */
  function circleHitsRect(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  function circleHitsObstacle(cx, cy, r, obs) {
    if (obs.type === 'circle') {
      const rr = r + (obs.r || 32);
      const dx = cx - obs.x;
      const dy = cy - obs.y;
      return dx * dx + dy * dy < rr * rr;
    }
    return circleHitsRect(cx, cy, r, obs);
  }

  function isBlocked(x, y, r = 14) {
    const b = (state.mapData && state.mapData.bounds) || { left: 40, top: 40, right: getWorldW() - 40, bottom: getWorldH() - 40 };
    if (x < b.left + r || x > b.right - r || y < b.top + r || y > b.bottom - r) return true;
    for (const o of getObstacles()) {
      if (circleHitsObstacle(x, y, r, o)) return true;
    }
    for (const d of state.doors) {
      if (d.locked && circleHitsRect(x, y, r, d)) return true;
    }
    for (const g of state.generators) {
      if (circleHitsRect(x, y, r, { x: g.x - 20, y: g.y - 16, w: 40, h: 28 })) return true;
    }
    return false;
  }

  function moveWithSlide(ent, dx, dy) {
    const r = ent.hitboxRadius || 14;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2.5));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      let movedX = false;
      let movedY = false;
      if (sx !== 0 && !isBlocked(ent.x + sx, ent.y, r)) { ent.x += sx; movedX = true; }
      if (sy !== 0 && !isBlocked(ent.x, ent.y + sy, r)) { ent.y += sy; movedY = true; }
      // Smooth corner-nudge when grazing edges of generators/crates
      if (sx !== 0 && !movedX && Math.abs(sy) < 0.15) {
        if (!isBlocked(ent.x, ent.y + 1.1, r)) ent.y += 1.1;
        else if (!isBlocked(ent.x, ent.y - 1.1, r)) ent.y -= 1.1;
      }
      if (sy !== 0 && !movedY && Math.abs(sx) < 0.15) {
        if (!isBlocked(ent.x + 1.1, ent.y, r)) ent.x += 1.1;
        else if (!isBlocked(ent.x - 1.1, ent.y, r)) ent.x -= 1.1;
      }
    }
  }

  function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 2.4;
      state.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 22 + Math.random() * 14 });
    }
  }

  function addFloatingText(x, y, text, color = '#FFD65A') {
    state.floatingTexts.push({ x, y, text, color, life: 56 });
  }

  /* =========================================================
     START / RESET MATCH (WITH RANDOM CHARACTERS & MAP)
  ========================================================= */
  function createEntity(id, name, role, spawnX, spawnY, characterId, tint = null) {
    const def = Registry.getById(characterId);
    return {
      id,
      name,
      role,
      characterId: def.id,
      tint,
      hitboxRadius: def.hitboxRadius || (role === 'hunter' ? 17 : 14),
      speedModifier: def.speedModifier || 1.0,
      x: spawnX,
      y: spawnY,
      facing: 1,
      dir: 'front', // 'front' | 'back' | 'side'
      lookAngle: role === 'hunter' ? Math.PI / 2 : 0,
      anim: 'idle', // idle | walk | run | repair | hunt | throw | death
      hp: role === 'hunter' ? 99 : 2,
      deathTick: 0,
      stamina: 100,
      hurtTimer: 0,
      escaped: false,
      attackTimer: 0,
      throwTimer: 0,
      attackCd: 0,
      throwCd: 0,
      aiPatrolIdx: 0,
      aiPath: [],
      aiPathGoalIdx: -1,
      anchorX: spawnX,
      anchorY: spawnY,
      anchorTick: 0,
      evadeTimer: 0,
      evadeAngle: 0,
      stuckTicks: 0,
      chaseMemory: 0,
      lastSeenX: spawnX,
      lastSeenY: spawnY
    };
  }

  function isFreeForGenerator(mapData, x, y, existing) {
    const b = mapData.bounds || { left: 80, top: 80, right: 1920, bottom: 1045 };
    const r = 34;
    if (x < b.left + r || x > b.right - r || y < b.top + r || y > b.bottom - r) return false;
    for (const o of (mapData.obstacles || [])) {
      if (circleHitsObstacle(x, y, r, o)) return false;
    }
    for (const n of (mapData.navNodes || [])) {
      if (Math.hypot(x - n.x, y - n.y) < 52) return false;
    }
    for (const g of existing) {
      if (Math.hypot(x - g.x, y - g.y) < 165) return false;
    }
    return true;
  }

  function pickMatchGenerators(mapData, forcedGenerators) {
    if (forcedGenerators && forcedGenerators.length) {
      return forcedGenerators.map((g, idx) => ({
        id: idx,
        room: g.room || `GEN ${idx + 1}`,
        x: g.x,
        y: g.y,
        progress: 0,
        state: 'off',
        done: false
      }));
    }

    const pool = [...(mapData.generatorSpots || mapData.generators || [])];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const count = mapData.generatorCount || Math.max(5, mapData.gensNeeded || 5);
    const chosen = [];
    for (const spot of pool) {
      if (chosen.length >= count) break;
      if (isFreeForGenerator(mapData, spot.x, spot.y, chosen)) {
        chosen.push({
          id: chosen.length,
          room: spot.room || `GEN ${chosen.length + 1}`,
          x: spot.x,
          y: spot.y,
          progress: 0,
          state: 'off',
          done: false
        });
      }
    }

    // Fallback random placement if pool was smaller than count
    let tries = 0;
    const b = mapData.bounds || { left: 120, top: 120, right: 1880, bottom: 1000 };
    while (chosen.length < count && tries < 250) {
      tries += 1;
      const rx = Math.round(b.left + 60 + Math.random() * (b.right - b.left - 120));
      const ry = Math.round(b.top + 60 + Math.random() * (b.bottom - b.top - 120));
      if (isFreeForGenerator(mapData, rx, ry, chosen)) {
        chosen.push({
          id: chosen.length,
          room: `SECTOR ${chosen.length + 1}`,
          x: rx,
          y: ry,
          progress: 0,
          state: 'off',
          done: false
        });
      }
    }
    return chosen;
  }

  function pickLockedDoors(mapData, forcedLockedIds) {
    const list = mapData.lockableDoors || [];
    if (!list.length) return [];
    let lockedSet;
    if (Array.isArray(forcedLockedIds)) {
      lockedSet = new Set(forcedLockedIds);
    } else {
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      lockedSet = new Set(shuffled.slice(0, Math.min(3, shuffled.length)).map((d) => d.id));
    }
    return list.map((d) => ({ ...d, locked: lockedSet.has(d.id) }));
  }

  /* =========================================================
     AMONG US STYLE WIRE PUZZLE (FACILITY LOCKED DOORS)
  ========================================================= */
  const WIRE_COLORS = [
    { id: 'red', label: 'ROJO', hex: '#EA5252' },
    { id: 'blue', label: 'AZUL', hex: '#38BDF8' },
    { id: 'yellow', label: 'AMAR', hex: '#FFD65A' },
    { id: 'green', label: 'VERDE', hex: '#4DFF88' }
  ];
  let wirePuzzleState = null;

  function closeWirePuzzle() {
    state.wirePuzzleDoor = null;
    wirePuzzleState = null;
    const modal = document.getElementById('wire-puzzle-modal');
    if (modal) modal.hidden = true;
  }

  function renderWirePuzzle() {
    if (!wirePuzzleState) return;
    const colL = document.getElementById('wire-col-left');
    const colR = document.getElementById('wire-col-right');
    const svg = document.getElementById('wire-svg');
    if (!colL || !colR || !svg) return;

    colL.innerHTML = wirePuzzleState.left.map((w, i) => {
      const done = wirePuzzleState.connected[w.id];
      const sel = wirePuzzleState.selectedLeft === w.id;
      return `<button type="button" class="wire-node ${sel ? 'is-selected' : ''} ${done ? 'is-done' : ''}" data-wire-l="${w.id}" data-idx="${i}" style="background:${w.hex};">${w.label}</button>`;
    }).join('');

    colR.innerHTML = wirePuzzleState.right.map((w, i) => {
      const done = wirePuzzleState.connected[w.id];
      return `<button type="button" class="wire-node ${done ? 'is-done' : ''}" data-wire-r="${w.id}" data-idx="${i}" style="background:${w.hex};">${w.label}</button>`;
    }).join('');

    const yPositions = [32, 84, 136, 188];
    const lines = [];
    Object.keys(wirePuzzleState.connected).forEach((colorId) => {
      const li = wirePuzzleState.left.findIndex((w) => w.id === colorId);
      const ri = wirePuzzleState.right.findIndex((w) => w.id === colorId);
      const col = WIRE_COLORS.find((w) => w.id === colorId);
      if (li >= 0 && ri >= 0 && col) {
        lines.push(`<line x1="76" y1="${yPositions[li]}" x2="324" y2="${yPositions[ri]}" stroke="${col.hex}" stroke-width="8" stroke-linecap="round" />`);
      }
    });
    svg.innerHTML = lines.join('');

    colL.querySelectorAll('[data-wire-l]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.wireL;
        if (wirePuzzleState.connected[cid]) return;
        wirePuzzleState.selectedLeft = cid;
        window.HQTGameShell.playSfx('seleccion.mp3', 0.35);
        renderWirePuzzle();
      });
    });

    colR.querySelectorAll('[data-wire-r]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.wireR;
        if (!wirePuzzleState.selectedLeft || wirePuzzleState.connected[cid]) return;
        if (wirePuzzleState.selectedLeft === cid) {
          wirePuzzleState.connected[cid] = true;
          wirePuzzleState.selectedLeft = null;
          window.HQTGameShell.playSfx('Confirmado.mp3', 0.45);
          renderWirePuzzle();

          if (Object.keys(wirePuzzleState.connected).length === WIRE_COLORS.length) {
            const door = state.wirePuzzleDoor;
            if (door) {
              door.locked = false;
              spawnParticles(door.x + door.w / 2, door.y + door.h / 2, '#4DFF88', 22);
              addFloatingText(door.x + door.w / 2, door.y + door.h / 2 - 20, `¡${door.room} ABIERTA!`, '#4DFF88');
              window.HQTGameShell.playSfx('unlock.mp3', 0.6);
              if (state.mode === 'room' && state.roomChannel) {
                state.roomChannel.send({ type: 'broadcast', event: 'door_open', payload: { id: door.id } });
              }
            }
            setTimeout(closeWirePuzzle, 260);
          }
        } else {
          wirePuzzleState.selectedLeft = null;
          window.HQTGameShell.playSfx('Error.mp3', 0.42);
          renderWirePuzzle();
        }
      });
    });
  }

  function openWirePuzzle(door) {
    if (!door || !door.locked || state.wirePuzzleDoor) return;
    state.wirePuzzleDoor = door;
    state.keys = {};
    state.touchInteract = false;
    const rightShuffled = [...WIRE_COLORS].sort(() => Math.random() - 0.5);
    wirePuzzleState = {
      left: [...WIRE_COLORS],
      right: rightShuffled,
      selectedLeft: null,
      connected: {}
    };
    const titleEl = document.getElementById('wire-puzzle-title');
    if (titleEl) titleEl.textContent = `⚡ CONECTAR CABLES · ${door.room}`;
    const modal = document.getElementById('wire-puzzle-modal');
    if (modal) modal.hidden = false;
    renderWirePuzzle();
  }

  async function startMatch({ mode, roomPlayersList, forcedMapId, forcedExitId, forcedAssignments, forcedAiHunterCharId, forcedGenerators, forcedLockedDoors }) {
    const pick = forcedMapId || (state.selectedMapPick === 'random'
      ? MAP_IDS[Math.floor(Math.random() * MAP_IDS.length)]
      : state.selectedMapPick);

    const statusEl = document.getElementById('mg-live-status');
    if (statusEl) statusEl.textContent = 'CARGANDO MAPA Y SPRITES...';

    const bundle = await loadMapBundle(pick);
    state.activeMapId = pick;
    state.mapData = bundle.data;
    state.mapImage = bundle.image;

    closeWirePuzzle();
    state.screen = 'playing';
    state.mode = mode;
    state.tick = 0;
    state.spectating = false;
    state.spectateIdx = 0;
    updateSpectatorUI();
    state.introTimer = state.introMax;
    state.staticTimer = 0;
    state.staticCooldown = 540 + Math.floor(Math.random() * 240);
    state.startTime = Date.now();
    state.elapsedSec = 0;
    state.matchOver = false;
    state.doors = pickLockedDoors(bundle.data, forcedLockedDoors);
    state.generators = pickMatchGenerators(bundle.data, forcedGenerators);

    const exits = getExits();
    state.activeExitId = null;
    state.chosenExitSeed = forcedExitId || (exits.length ? exits[Math.floor(Math.random() * exits.length)].id : 'norte');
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

    const list = roomPlayersList && roomPlayersList.length
      ? roomPlayersList
      : [{ id: myClientId, name: state.myName, role: 'survivor' }];

    const hasHumanHunter = list.some((p) => p.role === 'hunter');
    state.useAIHunter = !hasHumanHunter;

    const assigned = forcedAssignments
      ? { assignments: forcedAssignments, aiHunterCharacterId: forcedAiHunterCharId }
      : Registry.assignMatchCharacters(list, state.useAIHunter);

    const survSpawns = (bundle.data.spawnPoints && bundle.data.spawnPoints.survivors) || [{ x: 1000, y: 900 }];
    const hunterSpawn = (bundle.data.spawnPoints && bundle.data.spawnPoints.hunter) || { x: 1000, y: 200 };

    let sIdx = 0;
    list.forEach((p) => {
      const a = assigned.assignments[p.id] || { characterId: p.role === 'hunter' ? 'plague_doctor' : 'hooded_shadow', tint: null };
      if (p.role === 'hunter') {
        state.players[p.id] = createEntity(p.id, p.name, 'hunter', hunterSpawn.x, hunterSpawn.y, a.characterId, null);
      } else {
        const sp = survSpawns[sIdx % survSpawns.length];
        sIdx += 1;
        state.players[p.id] = createEntity(p.id, p.name, 'survivor', sp.x, sp.y, a.characterId, a.tint);
      }
    });

    state.aiHunter = state.useAIHunter
      ? createEntity('ai_pato', 'CAZADOR (IA)', 'hunter', hunterSpawn.x, hunterSpawn.y, assigned.aiHunterCharacterId || 'plague_doctor', null)
      : null;

    const me = getMyEntity();
    state.myRole = me ? me.role : 'survivor';

    document.getElementById('dbd-lobby-view').hidden = true;
    document.getElementById('dbd-game-view').hidden = false;
    document.getElementById('btn-act-throw').hidden = state.myRole !== 'hunter';
    const roomTag = document.getElementById('dbd-room-tag');
    if (roomTag) {
      roomTag.hidden = false;
      roomTag.textContent = `${bundle.data.name}`;
    }

    syncCanvasDpr();
    window.HQTGameShell.playSfx('aviso.mp3', 0.45);
    const activeHunter = getHunterEntity();
    chaseAudio.start(activeHunter ? activeHunter.characterId : 'plague_doctor');
  }

  function returnToLobby() {
    closeWirePuzzle();
    state.spectating = false;
    updateSpectatorUI();
    chaseAudio.stop();
    state.screen = 'lobby';
    state.matchOver = true;
    document.getElementById('dbd-game-view').hidden = true;
    document.getElementById('dbd-lobby-view').hidden = false;
  }

  /* =========================================================
     ACTIONS (HUNTER ATTACK / THROW & SURVIVOR SKILL CHECK)
  ========================================================= */
  function performHunterAttack(hunter) {
    if (!hunter || hunter.attackCd > 0) return;
    hunter.attackTimer = 18;
    hunter.attackCd = 65;
    hunter.anim = 'hunt';
    window.HQTGameShell.playSfx('Explosion.mp3', 0.48);

    moveWithSlide(hunter, hunter.facing * 12, 0);

    Object.values(state.players).forEach((s) => {
      if (s.role !== 'survivor' || s.hp <= 0 || s.escaped || s.hurtTimer > 0) return;
      if (Math.hypot(s.x - hunter.x, s.y - hunter.y) < 54) {
        damageSurvivor(s);
      }
    });
  }

  function performHunterThrow(hunter, targetAngle) {
    if (!hunter || hunter.throwCd > 0) return;
    hunter.throwTimer = 16;
    hunter.throwCd = 130;
    hunter.anim = 'throw';
    window.HQTGameShell.playSfx('jump.mp3', 0.5);

    const ang = typeof targetAngle === 'number' ? targetAngle : (hunter.facing >= 0 ? 0 : Math.PI);
    const proj = {
      x: hunter.x + Math.cos(ang) * 20,
      y: hunter.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * 5.0,
      vy: Math.sin(ang) * 5.0,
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
    s.hurtTimer = 95;
    if (s.hp <= 0) {
      s.anim = 'death';
      s.deathTick = 1;
    }
    spawnParticles(s.x, s.y - 16, '#EA5252', 16);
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
      spawnParticles(gen.x, gen.y - 10, '#FFD65A', 12);
      addFloatingText(gen.x, gen.y - 34, '+8% ¡BIEN!', '#4DFF88');
      window.HQTGameShell.playSfx('Confirmado.mp3', 0.52);
      broadcastGenProgress(gen);
    } else {
      gen.progress = Math.max(0, gen.progress - 18);
      state.repairLockTimer = 60;
      spawnParticles(gen.x, gen.y - 10, '#EA5252', 20);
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
     GAMEPLAY UPDATE LOOP (SHIFT-SAFE e.code CONTROLS)
  ========================================================= */
  function updateLocalPlayer() {
    const me = getMyEntity();
    if (!me || me.hp <= 0 || me.escaped) return;
    if (state.introTimer > 0) return;
    if (state.wirePuzzleDoor) return;

    if (me.hurtTimer > 0) me.hurtTimer -= 1;
    if (me.attackTimer > 0) me.attackTimer -= 1;
    if (me.throwTimer > 0) me.throwTimer -= 1;
    if (me.attackCd > 0) me.attackCd -= 1;
    if (me.throwCd > 0) me.throwCd -= 1;

    // Reset repairing state flag on generators before checking
    state.generators.forEach((g) => { if (!g.done) g.state = 'off'; });

    let kx = 0, ky = 0;
    if (state.keys.ArrowLeft || state.keys.KeyA) kx -= 1;
    if (state.keys.ArrowRight || state.keys.KeyD) kx += 1;
    if (state.keys.ArrowUp || state.keys.KeyW) ky -= 1;
    if (state.keys.ArrowDown || state.keys.KeyS) ky += 1;

    const moving = kx !== 0 || ky !== 0;
    const wantRun = !!(state.keys.ShiftLeft || state.keys.ShiftRight || state.keys.Shift) && moving && me.stamina > 6;
    const interacting = !!(state.keys.KeyE || state.touchInteract);

    if (state.repairLockTimer > 0) state.repairLockTimer -= 1;
    let isRepairing = false;

    if (me.role === 'survivor' && interacting && !moving && state.repairLockTimer <= 0) {
      const nearLockedDoor = state.doors.find((d) => d.locked && Math.hypot((d.x + d.w / 2) - me.x, (d.y + d.h / 2) - me.y) < 74);
      if (nearLockedDoor) {
        openWirePuzzle(nearLockedDoor);
        return;
      }
      const nearGen = state.generators.find((g) => !g.done && Math.hypot(g.x - me.x, g.y - me.y) < 62);
      if (nearGen) {
        isRepairing = true;
        me.anim = 'repair';
        nearGen.state = 'repairing';
        nearGen.progress = Math.min(100, nearGen.progress + 0.085);
        if (state.tick % 16 === 0) spawnParticles(nearGen.x, nearGen.y - 12, '#FFD65A', 3);

        if (!state.skillCheck && nearGen.progress > 10 && nearGen.progress < 92 && Math.random() < 0.0075) {
          const zs = 0.40 + Math.random() * 0.30;
          state.skillCheck = { pos: 0, zoneStart: zs, zoneEnd: zs + 0.18, genId: nearGen.id };
          window.HQTGameShell.playSfx('aviso.mp3', 0.4);
        }

        if (nearGen.progress >= 100 && !nearGen.done) {
          nearGen.done = true;
          nearGen.state = 'done';
          state.skillCheck = null;
          spawnParticles(nearGen.x, nearGen.y - 10, '#4DFF88', 22);
          window.HQTGameShell.playSfx('up.mp3', 0.6);
          broadcastGenProgress(nearGen);
          checkActivateExit();
        } else if (state.tick % 20 === 0) {
          broadcastGenProgress(nearGen);
        }
      } else if (state.activeExitId && !state.exitOpen) {
        const gate = getExits().find((e) => e.id === state.activeExitId);
        if (gate && Math.hypot(gate.switchX - me.x, gate.switchY - me.y) < 82) {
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

    if (!isRepairing && moving) {
      const len = Math.hypot(kx, ky) || 1;
      const baseSpd = (me.role === 'hunter' ? 1.68 : 1.65) * (me.speedModifier || 1.0);
      const runMult = wantRun ? (me.role === 'hunter' ? 1.34 : 1.48) : 1.0;
      const hurtBoost = me.hurtTimer > 30 ? 1.42 : 1.0;
      const spd = baseSpd * runMult * hurtBoost;

      moveWithSlide(me, (kx / len) * spd, (ky / len) * spd);
      me.lookAngle = Math.atan2(ky, kx);

      if (kx !== 0) {
        me.facing = kx > 0 ? 1 : -1;
        me.dir = 'side';
      } else if (ky < 0) {
        me.dir = 'back';
      } else if (ky > 0) {
        me.dir = 'front';
      }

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

    if (state.skillCheck) {
      state.skillCheck.pos += 0.0082;
      if (state.skillCheck.pos >= 1) triggerSkillCheckPress();
    }

    if (me.role === 'survivor' && state.exitOpen && state.activeExitId) {
      const gate = getExits().find((g) => g.id === state.activeExitId);
      if (gate && Math.hypot(me.x - gate.switchX, me.y - gate.switchY) < 76) {
        me.escaped = true;
      }
    }
  }

  function checkActivateExit() {
    if (state.activeExitId) return;
    if (getCompletedGenCount() >= getGensNeeded()) {
      const exits = getExits();
      state.activeExitId = state.chosenExitSeed || (exits[0] && exits[0].id) || 'norte';
      window.HQTGameShell.playSfx('Alert.mp3', 0.6);
      setTimeout(() => window.HQTGameShell.playSfx('aviso.mp3', 0.55), 350);
    }
  }

  /* =========================================================
     AI HUNTER (DATA-DRIVEN BFS PATHFINDING PER MAP)
  ========================================================= */
  function hasClearLine(x1, y1, x2, y2, r = 15) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / 8));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (isBlocked(px, py, r)) return false;
    }
    return true;
  }

  function nearestNavNode(x, y, r = 15) {
    const nodes = getNavNodes();
    if (!nodes.length) return -1;
    let bestVis = -1;
    let bestVisD = Infinity;
    let bestAny = 0;
    let bestAnyD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.hypot(nodes[i].x - x, nodes[i].y - y);
      if (d < bestAnyD) { bestAnyD = d; bestAny = i; }
      if (d < bestVisD && hasClearLine(x, y, nodes[i].x, nodes[i].y, r)) {
        bestVisD = d;
        bestVis = i;
      }
    }
    return bestVis >= 0 ? bestVis : bestAny;
  }

  function angleDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function lerpAngle(a, b, t) {
    return a + angleDiff(a, b) * t;
  }

  function isInHunterVision(h, target) {
    const dx = target.x - h.x;
    const dy = target.y - h.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 62 && target.anim === 'run' && hasClearLine(h.x, h.y, target.x, target.y, 12)) {
      return true;
    }
    if (dist > 430) return false;
    const angToTarget = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(h.lookAngle || 0, angToTarget)) > Math.PI / 12) return false;
    return hasClearLine(h.x, h.y, target.x, target.y, 12);
  }

  function computeBfsPath(startIdx, goalIdx) {
    const nodes = getNavNodes();
    if (startIdx < 0 || goalIdx < 0 || !nodes.length) return [];
    if (startIdx === goalIdx) return [goalIdx];
    const visited = new Set([startIdx]);
    const queue = [[startIdx]];
    while (queue.length) {
      const path = queue.shift();
      const cur = path[path.length - 1];
      if (cur === goalIdx) return path;
      for (const nxt of (nodes[cur].adj || [])) {
        if (!visited.has(nxt) && nodes[nxt]) {
          visited.add(nxt);
          queue.push([...path, nxt]);
        }
      }
    }
    return [startIdx];
  }

  function updateAIHunter() {
    if (!state.useAIHunter || !state.aiHunter) return;
    if (state.mode === 'room' && !state.isHost) return;
    if (state.introTimer > 0) return;

    const h = state.aiHunter;
    const nodes = getNavNodes();
    if (h.attackTimer > 0) h.attackTimer -= 1;
    if (h.throwTimer > 0) h.throwTimer -= 1;
    if (h.attackCd > 0) h.attackCd -= 1;
    if (h.throwCd > 0) h.throwCd -= 1;
    if (h.chaseMemory > 0) h.chaseMemory -= 1;
    if (h.evadeTimer > 0) h.evadeTimer -= 1;

    const targets = getAliveSurvivors();
    let seenTarget = null;
    let bestDist = Infinity;
    targets.forEach((s) => {
      if (isInHunterVision(h, s)) {
        const d = Math.hypot(s.x - h.x, s.y - h.y);
        if (d < bestDist) { bestDist = d; seenTarget = s; }
      }
    });

    let goalX = getWorldW() / 2;
    let goalY = getWorldH() / 2;
    let chasing = false;

    if (seenTarget) {
      chasing = true;
      h.chaseMemory = 135;
      h.lastSeenX = seenTarget.x;
      h.lastSeenY = seenTarget.y;
      goalX = seenTarget.x;
      goalY = seenTarget.y;
    } else if (h.chaseMemory > 0) {
      chasing = true;
      goalX = h.lastSeenX;
      goalY = h.lastSeenY;
      if (Math.hypot(goalX - h.x, goalY - h.y) < 40) h.chaseMemory = 0;
    } else if (state.noiseAlert && state.noiseAlert.timer > 0) {
      chasing = true;
      goalX = state.noiseAlert.x;
      goalY = state.noiseAlert.y;
      if (Math.hypot(goalX - h.x, goalY - h.y) < 50) state.noiseAlert.timer = 0;
    } else if (nodes.length) {
      const curIdx = h.aiPatrolIdx % nodes.length;
      const pt = nodes[curIdx];
      goalX = pt.x;
      goalY = pt.y;
      if (Math.hypot(goalX - h.x, goalY - h.y) < 55) {
        const adj = pt.adj || [];
        if (adj.length) {
          const choices = adj.length > 1 ? adj.filter((n) => n !== h.lastPatrolIdx) : adj;
          h.lastPatrolIdx = curIdx;
          h.aiPatrolIdx = choices[Math.floor(Math.random() * choices.length)];
        } else {
          h.aiPatrolIdx = (curIdx + 1) % nodes.length;
        }
        h.aiPath = [];
      }
    }

    // Persistent BFS waypoint queue (prevents oscillation between path[0] and path[1])
    let wp = { x: goalX, y: goalY };
    if (!hasClearLine(h.x, h.y, goalX, goalY, 16) && nodes.length) {
      const goalNodeIdx = nearestNavNode(goalX, goalY, 15);
      if (!h.aiPath || !h.aiPath.length || h.aiPathGoalIdx !== goalNodeIdx || state.tick % 90 === 0) {
        const startNodeIdx = nearestNavNode(h.x, h.y, 15);
        h.aiPath = computeBfsPath(startNodeIdx, goalNodeIdx);
        h.aiPathGoalIdx = goalNodeIdx;
      }
      while (h.aiPath.length > 1 && Math.hypot(nodes[h.aiPath[0]].x - h.x, nodes[h.aiPath[0]].y - h.y) < 42) {
        h.aiPath.shift();
      }
      if (h.aiPath.length && nodes[h.aiPath[0]]) {
        wp = { x: nodes[h.aiPath[0]].x, y: nodes[h.aiPath[0]].y };
      }
    } else {
      h.aiPath = [];
    }

    const spd = (chasing ? 1.78 : 1.28) * (h.speedModifier || 1.0);
    let moveDx = wp.x - h.x;
    let moveDy = wp.y - h.y;
    const dist = Math.hypot(moveDx, moveDy) || 1;
    let vx = (moveDx / dist) * spd;
    let vy = (moveDy / dist) * spd;

    if (h.evadeTimer > 0) {
      vx = Math.cos(h.evadeAngle) * spd;
      vy = Math.sin(h.evadeAngle) * spd;
    }

    const desiredAngle = Math.atan2(vy, vx);
    h.lookAngle = lerpAngle(h.lookAngle || 0, desiredAngle, chasing ? 0.16 : 0.09);

    moveWithSlide(h, vx, vy);

    // True net-displacement anti-stuck check every 30 ticks (0.5s)
    h.anchorTick = (h.anchorTick || 0) + 1;
    if (h.anchorTick >= 30) {
      const netMoved = Math.hypot(h.x - (h.anchorX || h.x), h.y - (h.anchorY || h.y));
      h.anchorX = h.x;
      h.anchorY = h.y;
      h.anchorTick = 0;

      if (netMoved < 16) {
        // Pick a clear escape angle for 22 ticks & choose a fresh patrol node
        const baseA = Math.atan2(vy, vx);
        const candidates = [baseA + Math.PI / 2, baseA - Math.PI / 2, baseA + Math.PI * 0.75, baseA - Math.PI * 0.75, baseA + Math.PI];
        let bestA = candidates[0];
        for (const a of candidates) {
          if (!isBlocked(h.x + Math.cos(a) * 24, h.y + Math.sin(a) * 24, h.hitboxRadius || 15)) {
            bestA = a;
            break;
          }
        }
        h.evadeAngle = bestA;
        h.evadeTimer = 22;
        h.chaseMemory = 0;
        h.aiPath = [];
        if (nodes.length) {
          h.aiPatrolIdx = Math.floor(Math.random() * nodes.length);
        }
      }
    }

    if (Math.abs(vx) >= Math.abs(vy)) {
      h.dir = 'side';
      if (Math.abs(vx) > 0.25) h.facing = vx >= 0 ? 1 : -1;
    } else {
      h.dir = vy < 0 ? 'back' : 'front';
    }

    if (h.attackTimer <= 0 && h.throwTimer <= 0) {
      h.anim = chasing ? 'run' : 'walk';
    }

    if (seenTarget && bestDist < 54 && h.attackCd <= 0) {
      performHunterAttack(h);
    } else if (seenTarget && bestDist > 120 && bestDist < 340 && h.throwCd <= 0 && Math.random() < 0.022) {
      performHunterThrow(h, Math.atan2(seenTarget.y - h.y, seenTarget.x - h.x));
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

    if (state.mapData && state.mapData.fog) {
      const ww = getWorldW();
      state.fogClouds.forEach((f) => {
        f.x += f.vx;
        if (f.x - f.r > ww) f.x = -f.r;
      });
    }

    // Advance death animation timer for downed survivors
    Object.values(state.players).forEach((p) => {
      if (p.role === 'survivor' && p.hp <= 0) {
        p.deathTick = (p.deathTick || 0) + 1;
        p.anim = 'death';
      }
    });

    // Ambient electrical sparks from sparkNodes & unfinished generators
    if (state.tick % 24 === 0 && state.mapData) {
      const nodes = state.mapData.sparkNodes || [];
      if (nodes.length) {
        const sn = nodes[Math.floor(Math.random() * nodes.length)];
        spawnParticles(sn.x, sn.y - 6, Math.random() < 0.55 ? '#5CE1E6' : '#FFD65A', 5);
      }
    }
    if (state.tick % 32 === 0) {
      const unfin = state.generators.filter((g) => !g.done);
      if (unfin.length) {
        const g = unfin[Math.floor(Math.random() * unfin.length)];
        spawnParticles(g.x + (Math.random() - 0.5) * 20, g.y - 12, '#7CE8FF', 4);
      }
    }

    // Haunted Forest periodic full-screen VHS static interference
    if (state.activeMapId === 'haunted_forest' && state.introTimer <= 0) {
      if (state.staticTimer > 0) {
        state.staticTimer -= 1;
      } else {
        state.staticCooldown -= 1;
        if (state.staticCooldown <= 0) {
          state.staticTimer = 75 + Math.floor(Math.random() * 40); // ~1.25 - 1.9 sec
          state.staticCooldown = 620 + Math.floor(Math.random() * 320); // ~10 - 15.5 sec
          window.HQTGameShell.playSfx('Error.mp3', 0.22);
        }
      }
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

    if (me.role === 'survivor') {
      const doneForMe = me.escaped || (me.hp <= 0 && (me.deathTick || 0) >= 78);
      if (doneForMe) {
        if (aliveCount > 0) {
          if (!state.spectating) {
            state.spectating = true;
            state.spectateIdx = 0;
            closeWirePuzzle();
          }
          updateSpectatorUI();
        } else {
          state.spectating = false;
          updateSpectatorUI();
          finishMatch(me.escaped);
        }
      }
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

    const exitObj = getExits().find((e) => e.id === state.activeExitId);
    const exitName = (exitObj && exitObj.name) || 'LA SALIDA';
    const stage = document.getElementById('arcade-stage');
    const statusEl = document.getElementById('mg-live-status');
    window.HQTGameShell.renderFinishScreen({
      stage,
      statusEl,
      gameKey: 'esquiva',
      score,
      outcome: won ? 'win' : 'lose',
      message: state.myRole === 'hunter'
        ? (won ? '¡Atrapaste a todos los supervivientes!' : 'Algunos supervivientes lograron escapar.')
        : (won ? `¡Escapaste por ${exitName} en ${state.mapData.name} tras reparar ${gens} generadores!` : `El Cazador te atrapó en ${state.mapData.name}. Reparaste ${gens}/${getGensNeeded()} generadores.`),
      onReplay: () => window.location.reload()
    });
  }

  /* =========================================================
     64-BIT SPRITE ATLAS RENDERER + Y-SORTING + DYNAMIC LIGHTS
  ========================================================= */
  function pickAnimationAndSheet(assets, ent) {
    const { image, atlas, repairImage, repairAtlas, extraImage, extraAtlas } = assets;

    // 1. Death animation (plays once, holds final skull frame)
    if (ent.role === 'survivor' && (ent.hp <= 0 || ent.anim === 'death')) {
      if (extraImage && extraAtlas && extraAtlas.animations && extraAtlas.animations.death && extraAtlas.animations.death.length) {
        return { sheet: extraImage, frames: extraAtlas.animations.death, loop: false, fpsDiv: 10 };
      }
    }

    // 2. Repair animation (wrench sheet)
    if (ent.role === 'survivor' && ent.anim === 'repair') {
      if (repairImage && repairAtlas && repairAtlas.animations && repairAtlas.animations.repair && repairAtlas.animations.repair.length) {
        return { sheet: repairImage, frames: repairAtlas.animations.repair, loop: true, fpsDiv: 7 };
      }
    }

    // 3. Up / Down movement animations from _extra sheet
    const isMoving = ent.anim === 'run' || ent.anim === 'walk' || ent.anim === 'hunt';
    if (ent.role === 'survivor' && isMoving && extraImage && extraAtlas && extraAtlas.animations) {
      if (ent.dir === 'back' && extraAtlas.animations.run_back && extraAtlas.animations.run_back.length) {
        return { sheet: extraImage, frames: extraAtlas.animations.run_back, loop: true, fpsDiv: ent.anim === 'run' ? 5 : 8 };
      }
      if (ent.dir === 'front' && extraAtlas.animations.run_front && extraAtlas.animations.run_front.length) {
        return { sheet: extraImage, frames: extraAtlas.animations.run_front, loop: true, fpsDiv: ent.anim === 'run' ? 5 : 8 };
      }
    }

    // 4. Default base sheet animations
    if (!atlas || !atlas.animations) return { sheet: image, frames: null, loop: true, fpsDiv: 8 };
    const a = atlas.animations;
    if (isMoving) {
      if (ent.dir === 'front' && a.run_front && a.run_front.length) return { sheet: image, frames: a.run_front, loop: true, fpsDiv: ent.anim === 'run' ? 5 : 8 };
      if (ent.dir === 'back' && a.idle_back && a.idle_back.length) return { sheet: image, frames: a.idle_back, loop: true, fpsDiv: 8 };
      if (a.run_side && a.run_side.length) return { sheet: image, frames: a.run_side, loop: true, fpsDiv: ent.anim === 'run' ? 5 : 8 };
    }
    if (ent.dir === 'back' && a.idle_back && a.idle_back.length) return { sheet: image, frames: a.idle_back, loop: true, fpsDiv: 11 };
    if (ent.dir === 'side' && a.idle_side && a.idle_side.length) return { sheet: image, frames: a.idle_side, loop: true, fpsDiv: 11 };
    return { sheet: image, frames: a.idle_front || a.run_side || null, loop: true, fpsDiv: 11 };
  }

  function drawHunterVisionAndAura(ctx, h, tick) {
    const x = Math.round(h.x);
    const y = Math.round(h.y);
    const ang = h.lookAngle || 0;
    const halfCone = Math.PI / 12; // 15 deg each side = 30 deg total
    const coneRange = 360;
    const pulse = 0.24 + Math.sin(tick / 7) * 0.08;

    // 1. Hunter Crimson Aura on floor
    const aura = ctx.createRadialGradient(x, y, 8, x, y, 68 + Math.sin(tick / 6) * 6);
    aura.addColorStop(0, `rgba(255, 36, 36, ${pulse + 0.16})`);
    aura.addColorStop(0.55, `rgba(210, 20, 35, ${pulse * 0.65})`);
    aura.addColorStop(1, 'rgba(180, 0, 20, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, 74, 0, Math.PI * 2);
    ctx.fill();

    // 2. 30-Degree Red Stain Vision Cone (raycasted against walls!)
    const rays = 14;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i <= rays; i++) {
      const ra = (ang - halfCone) + (i / rays) * (halfCone * 2);
      const ca = Math.cos(ra);
      const sa = Math.sin(ra);
      let hitD = coneRange;
      for (let d = 24; d <= coneRange; d += 14) {
        if (isBlocked(x + ca * d, y + sa * d, 4)) {
          hitD = d;
          break;
        }
      }
      ctx.lineTo(x + ca * hitD, y + sa * hitD);
    }
    ctx.closePath();

    const coneGrad = ctx.createRadialGradient(x, y, 10, x, y, coneRange);
    coneGrad.addColorStop(0, 'rgba(255, 45, 45, 0.34)');
    coneGrad.addColorStop(0.65, 'rgba(220, 30, 30, 0.14)');
    coneGrad.addColorStop(1, 'rgba(200, 10, 10, 0)');
    ctx.fillStyle = coneGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 70, 70, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawSpriteCharacter(ctx, ent, tick) {
    const x = Math.round(ent.x);
    const y = Math.round(ent.y);
    const isHunter = ent.role === 'hunter';
    const assets = Registry.getAssets(ent.characterId);
    const { def } = assets;

    // Foot ground shadow (centered on hitbox at feet!)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, isHunter ? 18 : 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const { sheet, frames, loop, fpsDiv } = pickAnimationAndSheet(assets, ent);
    if (sheet && frames && frames.length) {
      const idx = loop
        ? Math.floor(tick / fpsDiv) % frames.length
        : Math.min(frames.length - 1, Math.floor((ent.deathTick || 0) / fpsDiv));
      const frame = frames[idx];
      const baseH = def.visualHeight || (isHunter ? 68 : 56);
      const drawH = (!loop && ent.hp <= 0) ? Math.round(baseH * 0.88) : baseH;
      const drawW = Math.round((frame.w / frame.h) * drawH);
      const flipH = (ent.dir === 'side' || ent.anim === 'repair') && ent.facing < 0;
      const hurtFlash = ent.hp > 0 && ent.hurtTimer > 0 && Math.floor(tick / 4) % 2 === 0;

      ctx.save();
      ctx.translate(x, y + 5);
      if (flipH) ctx.scale(-1, 1);
      if (hurtFlash) ctx.globalAlpha = 0.55;

      if (ent.tint && tintCtx) {
        tintCtx.clearRect(0, 0, tintCanvas.width, tintCanvas.height);
        tintCtx.imageSmoothingEnabled = false;
        tintCtx.globalCompositeOperation = 'source-over';
        tintCtx.drawImage(sheet, frame.x, frame.y, frame.w, frame.h, 0, 0, drawW, drawH);
        tintCtx.globalCompositeOperation = 'source-atop';
        tintCtx.fillStyle = ent.tint;
        tintCtx.globalAlpha = 0.24;
        tintCtx.fillRect(0, 0, drawW, drawH);
        tintCtx.globalAlpha = 1;
        tintCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(tintCanvas, 0, 0, drawW, drawH, -Math.round(drawW / 2), -drawH, drawW, drawH);
      } else {
        ctx.drawImage(sheet, frame.x, frame.y, frame.w, frame.h, -Math.round(drawW / 2), -drawH, drawW, drawH);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = isHunter ? '#EA5252' : '#5CE1E6';
      ctx.fillRect(x - 10, y - 34, 20, 34);
    }

    // Hunter lunge slash arc
    if (isHunter && ent.attackTimer > 0) {
      ctx.strokeStyle = '#ff2a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + Math.cos(ent.lookAngle || 0) * 20, y - 20 + Math.sin(ent.lookAngle || 0) * 14, 24, (ent.lookAngle || 0) - 0.8, (ent.lookAngle || 0) + 0.8);
      ctx.stroke();
    }

    // Name Tag + HP hearts above head
    if (ent.hp > 0 || isHunter) {
      const tagY = y - (def.visualHeight || 56) - 6;
      ctx.font = 'bold 8px "DM Mono", monospace';
      ctx.textAlign = 'center';
      const lbl = isHunter ? def.name.toUpperCase() : `${ent.name.slice(0, 10)} ${'♥'.repeat(ent.hp)}`;
      const tw = Math.max(48, lbl.length * 5.1 + 8);
      ctx.fillStyle = 'rgba(8, 10, 14, 0.84)';
      ctx.fillRect(Math.round(x - tw / 2), Math.round(tagY - 9), Math.round(tw), 11);
      ctx.fillStyle = isHunter ? '#ff6b6b' : '#FFD65A';
      ctx.fillText(lbl, x, Math.round(tagY - 1));
    }
  }

  function drawObstacle64(ctx, o, tick) {
    const st = o.style || 'wall';

    if (o.type === 'circle') {
      const x = Math.round(o.x);
      const y = Math.round(o.y);
      const r = Math.round(o.r || 30);

      // Ground cast shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(x + 6, y + 8, r + 4, Math.round(r * 0.6), 0, 0, Math.PI * 2);
      ctx.fill();

      if (st === 'rock') {
        ctx.fillStyle = '#3c434d';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#535c69';
        ctx.beginPath();
        ctx.arc(x - 4, y - 5, Math.round(r * 0.72), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d4736';
        ctx.fillRect(x - 8, y - r + 4, 14, 6);
      } else if (st === 'xmas_tree') {
        // Trunk & presents matching base radius
        ctx.fillStyle = '#52341e';
        ctx.fillRect(x - 8, y - 8, 16, 20);
        // Layered pixel-art evergreen canopy rising above
        const layers = [
          { dy: -8, w: r * 1.15, h: 32, c: '#164a2c' },
          { dy: -32, w: r * 0.92, h: 30, c: '#1d613a' },
          { dy: -54, w: r * 0.65, h: 28, c: '#267847' }
        ];
        layers.forEach((l) => {
          ctx.fillStyle = l.c;
          ctx.beginPath();
          ctx.moveTo(x, y + l.dy - l.h);
          ctx.lineTo(x - l.w, y + l.dy + 8);
          ctx.lineTo(x + l.w, y + l.dy + 8);
          ctx.closePath();
          ctx.fill();
        });
        // Blinking ornaments & star
        const orn = [[-16, -8, '#ff4d4d'], [14, -12, '#FFD65A'], [-10, -34, '#5CE1E6'], [10, -30, '#ff4d4d'], [0, -52, '#FFD65A']];
        orn.forEach(([ox, oy, col], i) => {
          ctx.fillStyle = ((Math.floor(tick / 15) + i) % 2 === 0) ? col : '#ffffff';
          ctx.fillRect(x + ox - 2, y + oy - 2, 4, 4);
        });
        ctx.fillStyle = '#FFD65A';
        ctx.fillRect(x - 4, y - 86, 8, 8);
      } else {
        // Pine tree: trunk at exact collision circle, canopy rises above for Y-sorting
        ctx.fillStyle = '#422c1b';
        ctx.fillRect(x - 8, y - 10, 16, 22);
        const tiers = [
          { dy: -6, w: r * 1.25, h: 34, c: '#162d20' },
          { dy: -30, w: r * 0.98, h: 32, c: '#1e3c2b' },
          { dy: -52, w: r * 0.66, h: 28, c: '#274d38' }
        ];
        tiers.forEach((t) => {
          ctx.fillStyle = t.c;
          ctx.beginPath();
          ctx.moveTo(x, y + t.dy - t.h);
          ctx.lineTo(x - t.w, y + t.dy + 8);
          ctx.lineTo(x + t.w, y + t.dy + 8);
          ctx.closePath();
          ctx.fill();
        });
      }
      return;
    }

    // Rectangular obstacles (exact match to collision rect o.x, o.y, o.w, o.h!)
    const x = Math.round(o.x);
    const y = Math.round(o.y);
    const w = Math.round(o.w);
    const h = Math.round(o.h);

    // Cast shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.fillRect(x + 6, y + 8, w, h);

    if (st === 'fence') {
      ctx.fillStyle = '#3b281a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#5a3e28';
      ctx.fillRect(x + 2, y + 2, w - 4, Math.max(6, h - 10));
      // Wooden fence posts
      ctx.fillStyle = '#735034';
      if (w >= h) {
        for (let px = x + 4; px < x + w - 4; px += 22) {
          ctx.fillRect(px, y - 4, 8, h + 2);
        }
      } else {
        for (let py = y + 4; py < y + h - 4; py += 22) {
          ctx.fillRect(x - 2, py, w + 4, 8);
        }
      }
    } else if (st === 'crate') {
      ctx.fillStyle = '#47311e';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#6b4a2d';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 10);
      ctx.strokeStyle = '#2d1e12';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, w - 8, h - 12);
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + w - 4, y + h - 8);
      ctx.moveTo(x + w - 4, y + 4); ctx.lineTo(x + 4, y + h - 8);
      ctx.stroke();
    } else if (st === 'table') {
      ctx.fillStyle = '#2b201b';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#543c2f';
      ctx.fillRect(x + 2, y + 2, w - 4, h - 10);
      ctx.fillStyle = '#705140';
      ctx.fillRect(x + 4, y + 4, w - 8, 4);
    } else if (st === 'car') {
      ctx.fillStyle = '#26303d';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#495a70';
      ctx.fillRect(x + 4, y + 6, w - 8, h - 12);
      // Windshield & rear window
      ctx.fillStyle = '#18222e';
      ctx.fillRect(x + 10, y + 22, w - 20, 20);
      ctx.fillRect(x + 10, y + h - 38, w - 20, 16);
      // Headlights
      ctx.fillStyle = '#FFD65A';
      ctx.fillRect(x + 8, y + 4, 12, 4);
      ctx.fillRect(x + w - 20, y + 4, 12, 4);
    } else if (st === 'cabin') {
      ctx.fillStyle = '#2c2018';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#473326';
      ctx.fillRect(x + 4, y + 4, w - 8, h - 16);
      for (let py = y + 8; py < y + h - 16; py += 14) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(x + 4, py, w - 8, 2);
      }
      ctx.fillStyle = '#1c1510';
      ctx.fillRect(x + Math.round(w / 2) - 16, y + h - 14, 32, 14);
    } else {
      // Concrete industrial wall / pillar
      ctx.fillStyle = '#1d222b';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#363f4f';
      ctx.fillRect(x + 2, y + 2, w - 4, Math.max(8, h - 12));
      ctx.fillStyle = '#4d596e';
      ctx.fillRect(x + 2, y + 2, w - 4, 4);
      ctx.strokeStyle = '#12151c';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
  }

  function drawGenerator64(ctx, g, tick) {
    const x = Math.round(g.x);
    const y = Math.round(g.y);
    const blink = Math.floor(tick / 10) % 2 === 0;
    const shake = g.state === 'repairing' ? Math.round(Math.sin(tick * 0.9) * 1.5) : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(x - 20, y - 8, 44, 24);

    // Industrial generator chassis (matches 40x28 collision box!)
    ctx.fillStyle = '#1e2229';
    ctx.fillRect(x - 20 + shake, y - 16, 40, 28);
    ctx.fillStyle = g.done ? '#2b5e40' : '#7d2828';
    ctx.fillRect(x - 18 + shake, y - 14, 36, 16);

    // Animated pistons
    const pOff = (g.done || g.state === 'repairing') ? Math.round(Math.sin(tick * (g.done ? 0.45 : 0.25)) * 3) : 0;
    ctx.fillStyle = '#a0aec0';
    ctx.fillRect(x - 12 + shake, y - 22 + pOff, 6, 9);
    ctx.fillRect(x + 6 + shake, y - 22 - pOff, 6, 9);

    // Tall light mast + lamp bulb (glows bright when done!)
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(x - 2, y - 42, 4, 28);
    ctx.fillStyle = g.done ? '#4DFF88' : (g.state === 'repairing' ? (blink ? '#FFD65A' : '#FF9D23') : '#523434');
    ctx.fillRect(x - 5, y - 46, 10, 6);

    // Progress bar & prompt
    ctx.fillStyle = 'rgba(10, 12, 16, 0.9)';
    ctx.fillRect(x - 24, y - 58, 48, 8);
    ctx.strokeStyle = g.done ? '#4DFF88' : '#FFD65A';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 24, y - 58, 48, 8);
    ctx.fillStyle = g.done ? '#4DFF88' : (g.state === 'repairing' ? '#FF9D23' : '#FFD65A');
    ctx.fillRect(x - 23, y - 57, Math.round((46 * g.progress) / 100), 6);

    if (!g.done) {
      ctx.font = 'bold 7px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFD65A';
      ctx.fillText(g.state === 'repairing' ? `${Math.round(g.progress)}%` : '[E] GEN', x, y - 62);
    }
  }

  function drawDynamicLighting(ctx, me, hunter) {
    if (!lightCtx || !state.mapData) return;

    // Collect all active light sources in world coordinates
    const activeLights = [];
    (state.mapData.lights || []).forEach((l, idx) => {
      const fl = l.flicker ? (Math.sin(state.tick * 0.25 + idx * 1.9) * l.flicker * 0.5 + (Math.sin(state.tick * 0.9 + idx * 3.1) > 0.92 ? -0.18 : 0)) : 0;
      activeLights.push({
        x: l.x,
        y: l.y,
        r: Math.max(70, (l.radius || 170) * (1 + fl)),
        color: l.color || '#FFB86C',
        strength: 0.9
      });
    });

    // Completed generators emit a huge bright beacon light!
    state.generators.forEach((g) => {
      if (g.done) {
        activeLights.push({ x: g.x, y: g.y - 26, r: 270, color: '#6BFF9C', strength: 1.0 });
      } else if (g.state === 'repairing') {
        activeLights.push({ x: g.x, y: g.y - 20, r: 135, color: '#FFD65A', strength: 0.78 });
      }
    });

    // Exit gates emit red (locked) or bright green (open) light
    getExits().forEach((g) => {
      const isActive = state.activeExitId === g.id;
      const isOpen = isActive && state.exitOpen;
      activeLights.push({
        x: g.x + g.w / 2,
        y: g.y + g.h / 2,
        r: isOpen ? 250 : (isActive ? 190 : 120),
        color: isOpen ? '#4DFF88' : (isActive ? '#FFD65A' : '#EA5252'),
        strength: isOpen ? 1.0 : 0.75
      });
    });

    // Distance from player to nearest light source drives dynamic darkness & personal visibility!
    let nearestDist = 9999;
    activeLights.forEach((l) => {
      const d = Math.hypot(l.x - me.x, l.y - me.y);
      if (d < nearestDist) nearestDist = d;
    });
    const lightProx = Math.max(0, Math.min(1, 1 - nearestDist / 340));
    const isFlashlightMaze = !!(state.mapData && state.mapData.flashlightOnly);
    const baseDark = state.mapData.ambientDarkness || 0.72;
    const dynamicDark = isFlashlightMaze ? baseDark : Math.max(0.36, baseDark - lightProx * 0.24);

    // 1. Fill offscreen darkness mask
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.fillStyle = `rgba(3, 5, 11, ${dynamicDark.toFixed(3)})`;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);

    // 2. Carve smooth light holes using destination-out
    lightCtx.globalCompositeOperation = 'destination-out';

    // Player personal vision halo (or dim directional flashlight in wood_maze!)
    const pSx = Math.round(me.x - state.camX);
    const pSy = Math.round(me.y - state.camY - 12);
    if (isFlashlightMaze) {
      // Tiny feet halo so player can barely see themselves
      const feetGrad = lightCtx.createRadialGradient(pSx, pSy, 8, pSx, pSy, 62);
      feetGrad.addColorStop(0, 'rgba(0,0,0,0.82)');
      feetGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = feetGrad;
      lightCtx.beginPath();
      lightCtx.arc(pSx, pSy, 62, 0, Math.PI * 2);
      lightCtx.fill();

      // Dim directional flashlight beam along player's facing angle
      const fang = me.lookAngle || 0;
      const beamLen = 230;
      const spread = 0.36; // ~21 deg each side
      lightCtx.save();
      lightCtx.beginPath();
      lightCtx.moveTo(pSx, pSy);
      lightCtx.arc(pSx, pSy, beamLen, fang - spread, fang + spread);
      lightCtx.closePath();
      const beamGrad = lightCtx.createRadialGradient(pSx, pSy, 12, pSx, pSy, beamLen);
      beamGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
      beamGrad.addColorStop(0.55, 'rgba(0,0,0,0.48)');
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = beamGrad;
      lightCtx.fill();
      lightCtx.restore();
    } else {
      const pRad = Math.round(145 + lightProx * 105);
      const pGrad = lightCtx.createRadialGradient(pSx, pSy, 20, pSx, pSy, pRad);
      pGrad.addColorStop(0, 'rgba(0,0,0,0.96)');
      pGrad.addColorStop(0.55, 'rgba(0,0,0,0.58)');
      pGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = pGrad;
      lightCtx.beginPath();
      lightCtx.arc(pSx, pSy, pRad, 0, Math.PI * 2);
      lightCtx.fill();
    }

    // Carve all world light sources
    activeLights.forEach((l) => {
      const sx = l.x - state.camX;
      const sy = l.y - state.camY;
      if (sx < -l.r || sx > VIEW_W + l.r || sy < -l.r || sy > VIEW_H + l.r) return;
      const lg = lightCtx.createRadialGradient(sx, sy, 8, sx, sy, l.r);
      lg.addColorStop(0, `rgba(0,0,0,${l.strength})`);
      lg.addColorStop(0.6, `rgba(0,0,0,${(l.strength * 0.45).toFixed(2)})`);
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = lg;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, l.r, 0, Math.PI * 2);
      lightCtx.fill();
    });

    // Hunter red aura cuts through darkness slightly so you can spot the crimson glow!
    if (hunter) {
      const hx = hunter.x - state.camX;
      const hy = hunter.y - state.camY - 10;
      const hg = lightCtx.createRadialGradient(hx, hy, 8, hx, hy, 115);
      hg.addColorStop(0, 'rgba(0,0,0,0.75)');
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = hg;
      lightCtx.beginPath();
      lightCtx.arc(hx, hy, 115, 0, Math.PI * 2);
      lightCtx.fill();
    }

    // Composite darkness layer onto main canvas
    ctx.drawImage(lightCanvas, 0, 0);

    // 3. Additive color bloom for lit generators, lamps & hunter red aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    activeLights.forEach((l) => {
      const sx = l.x - state.camX;
      const sy = l.y - state.camY;
      if (sx < -l.r || sx > VIEW_W + l.r || sy < -l.r || sy > VIEW_H + l.r) return;
      const bloom = ctx.createRadialGradient(sx, sy, 4, sx, sy, l.r * 0.72);
      bloom.addColorStop(0, l.color + '38');
      bloom.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(sx, sy, l.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    });
    if (hunter) {
      const hx = hunter.x - state.camX;
      const hy = hunter.y - state.camY - 12;
      const hb = ctx.createRadialGradient(hx, hy, 6, hx, hy, 92);
      hb.addColorStop(0, 'rgba(255, 35, 35, 0.32)');
      hb.addColorStop(1, 'rgba(255, 0, 0, 0)');
      ctx.fillStyle = hb;
      ctx.beginPath();
      ctx.arc(hx, hy, 92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const MAP_INTROS = {
    facility: {
      code: 'EXPEDIENTE #04 · LABORATORIO',
      title: 'INSTALACIÓN ELÉCTRICA',
      lines: [
        '03:17 AM — Los generadores colapsaron y las cámaras de contención se abrieron.',
        'Algo recorre los pasillos buscando movimiento en la oscuridad.',
        'Repara 5 generadores y escapa antes de que su aura roja te alcance.'
      ]
    },
    wood_maze: {
      code: 'EXPEDIENTE #09 · LABERINTO',
      title: 'LABERINTO MALDITO',
      lines: [
        'Nadie recuerda quién levantó estas empalizadas bajo la niebla.',
        'Cada pasillo parece idéntico, pero el cazador conoce cada rincón.',
        'Enciende 5 generadores para desbloquear una salida y huir.'
      ]
    },
    haunted_forest: {
      code: 'EXPEDIENTE #13 · PERÍMETRO',
      title: 'BOSQUE NOCTURNO',
      lines: [
        'Entre los pinos solo parpadean los focos de emergencia...',
        'Si ves una luz carmesí acercándose entre los árboles, corre.',
        'Activa 5 generadores para abrir las verjas del bosque.'
      ]
    }
  };

  function drawWorld(ctx) {
    const me = getMyEntity();
    if (!me || !state.mapData) return;
    const viewEnt = getViewTarget() || me;
    const hunter = getHunterEntity();

    const ww = getWorldW();
    const wh = getWorldH();
    const targetCamX = Math.max(0, Math.min(ww - VIEW_W, viewEnt.x - VIEW_W / 2));
    const targetCamY = Math.max(0, Math.min(wh - VIEW_H, viewEnt.y - VIEW_H / 2));

    if (state.introTimer > 0) {
      // Atmospheric intro pan from map center / hunter zone smoothly gliding to the player
      const t = 1 - state.introTimer / state.introMax; // 0 -> 1
      const glide = t < 0.62 ? 0 : Math.pow((t - 0.62) / 0.38, 2);
      const panStartX = Math.max(0, Math.min(ww - VIEW_W, ww * 0.5 - VIEW_W / 2 + Math.sin(t * 2.2) * 140));
      const panStartY = Math.max(0, Math.min(wh - VIEW_H, wh * 0.32 - VIEW_H / 2));
      state.camX = panStartX + (targetCamX - panStartX) * glide;
      state.camY = panStartY + (targetCamY - panStartY) * glide;
    } else {
      state.camX = targetCamX;
      state.camY = targetCamY;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(-Math.round(state.camX), -Math.round(state.camY));

    // 1. Baked 64-Bit Pixel Art Floor & Perimeter Canvas
    if (state.mapImage) {
      ctx.drawImage(state.mapImage, 0, 0, ww, wh);
    } else {
      ctx.fillStyle = '#12151c';
      ctx.fillRect(0, 0, ww, wh);
    }

    // 2. Exit Gates (exact visuals)
    getExits().forEach((g) => {
      const isActive = state.activeExitId === g.id;
      const isOpen = isActive && state.exitOpen;
      const gx = g.x + g.w / 2;
      const gy = g.y + g.h / 2;

      ctx.fillStyle = isOpen ? '#123a24' : '#241a1d';
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.strokeStyle = isOpen ? '#4DFF88' : (isActive ? '#FFD65A' : '#EA5252');
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.strokeRect(g.x, g.y, g.w, g.h);

      ctx.font = 'bold 11px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#05060a';
      ctx.fillRect(gx - 78, gy - 9, 156, 16);
      ctx.fillStyle = isOpen ? '#4DFF88' : (isActive ? '#FFD65A' : '#ff8a8a');
      ctx.fillText(isOpen ? '¡SALIDA ABIERTA!' : (isActive ? `${g.name} [MANTÉN E]` : `${g.name}`), gx, gy + 3);

      if (isActive && !isOpen) {
        ctx.fillStyle = '#0c0d0c';
        ctx.fillRect(g.switchX - 28, g.switchY - 12, 56, 12);
        ctx.fillStyle = '#4DFF88';
        ctx.fillRect(g.switchX - 26, g.switchY - 10, Math.round((52 * state.exitProgress) / 100), 8);
      }
    });

    // 3. Scratch Marks
    state.scratchMarks.forEach((m) => {
      ctx.fillStyle = `rgba(234, 82, 82, ${Math.min(0.6, m.life / 220)})`;
      ctx.fillRect(Math.round(m.x - 4), Math.round(m.y - 2), 8, 2);
      ctx.fillRect(Math.round(m.x - 2), Math.round(m.y + 2), 7, 2);
    });

    // 4. Hunter Red Aura & 30-Degree Frontal Vision Cone (on floor below sprites)
    if (hunter) {
      drawHunterVisionAndAura(ctx, hunter, state.tick);
    }

    // 5. TRUE Y-SORTED RENDERING (Obstacles + Locked Doors + Generators + Characters!)
    const drawables = [];
    getObstacles().forEach((o) => {
      const sortY = o.type === 'circle' ? (o.y + (o.r || 24) * 0.4) : (o.y + o.h);
      drawables.push({ y: sortY, draw: () => drawObstacle64(ctx, o, state.tick) });
    });
    state.doors.forEach((d) => {
      if (!d.locked) return;
      drawables.push({
        y: d.y + d.h,
        draw: () => {
          ctx.fillStyle = '#2d1419';
          ctx.fillRect(d.x, d.y, d.w, d.h);
          ctx.strokeStyle = '#EA5252';
          ctx.lineWidth = 2;
          ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
          // Hazard stripes
          ctx.fillStyle = '#FFD65A';
          for (let sy = d.y + 10; sy < d.y + d.h - 10; sy += 22) {
            ctx.fillRect(d.x + 4, sy, d.w - 8, 6);
          }
          // Prompt label
          ctx.font = 'bold 8px "DM Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(8, 10, 14, 0.9)';
          ctx.fillRect(d.x - 28, d.y + d.h / 2 - 10, 80, 14);
          ctx.fillStyle = '#FFD65A';
          ctx.fillText('[E] CABLES', d.x + d.w / 2, d.y + d.h / 2);
        }
      });
    });
    state.generators.forEach((g) => {
      drawables.push({ y: g.y + 12, draw: () => drawGenerator64(ctx, g, state.tick) });
    });
    Object.values(state.players).forEach((p) => {
      if (!p.escaped) {
        drawables.push({ y: p.y, draw: () => drawSpriteCharacter(ctx, p, state.tick) });
      }
    });
    if (state.useAIHunter && state.aiHunter) {
      drawables.push({ y: state.aiHunter.y, draw: () => drawSpriteCharacter(ctx, state.aiHunter, state.tick) });
    }
    drawables.sort((a, b) => a.y - b.y);
    drawables.forEach((d) => d.draw());

    // 6. Thrown Projectiles & Electrical Sparks & Floating Feedback
    state.projectiles.forEach((p) => {
      ctx.fillStyle = '#FFD65A';
      ctx.fillRect(Math.round(p.x - 6), Math.round(p.y - 6), 12, 12);
      ctx.fillStyle = '#FF7A1A';
      ctx.fillRect(Math.round(p.x + 3), Math.round(p.y - 2), 4, 4);
      ctx.fillStyle = '#EA5252';
      ctx.fillRect(Math.round(p.x - 2), Math.round(p.y - 2), 4, 4);
    });

    state.sparks.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 3, 3);
    });

    state.floatingTexts.forEach((ft) => {
      ctx.font = 'bold 11px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#05060a';
      ctx.fillText(ft.text, Math.round(ft.x + 1), Math.round(ft.y + 1));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });

    // 7. Drifting Soft Fog Layer (wood_maze & haunted_forest)
    if (state.mapData.fog) {
      state.fogClouds.forEach((f) => {
        const fg = ctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, f.r);
        fg.addColorStop(0, 'rgba(180, 210, 220, 0.13)');
        fg.addColorStop(1, 'rgba(180, 210, 220, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();

    // 8. Dynamic Lighting & Proximity Darkness Layer
    drawDynamicLighting(ctx, viewEnt, hunter);

    // 8b. Haunted Forest Full-Screen VHS Static Glitch Overlay
    if (state.activeMapId === 'haunted_forest' && state.staticTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 16, 20, 0.78)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      for (let i = 0; i < 420; i++) {
        const sx = Math.floor(Math.random() * VIEW_W);
        const sy = Math.floor(Math.random() * VIEW_H);
        const sw = 4 + Math.floor(Math.random() * 28);
        const sh = 2 + Math.floor(Math.random() * 4);
        const lum = 140 + Math.floor(Math.random() * 115);
        ctx.fillStyle = `rgba(${lum},${lum},${lum},${(0.25 + Math.random() * 0.55).toFixed(2)})`;
        ctx.fillRect(sx, sy, sw, sh);
      }
      // Horizontal glitch tearing bands
      for (let b = 0; b < 5; b++) {
        const by = Math.floor(Math.random() * VIEW_H);
        ctx.fillStyle = b % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(234,82,82,0.24)';
        ctx.fillRect(0, by, VIEW_W, 3 + Math.floor(Math.random() * 8));
      }
      ctx.font = 'bold 14px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('/// INTERFERENCIA DE SEÑAL ///', VIEW_W / 2, VIEW_H / 2);
      ctx.restore();
    }

    // Terror Radius Crimson Heartbeat Vignette
    const layer = chaseAudio.activeLayer;
    if (layer >= 2 && state.myRole === 'survivor') {
      const pulse = layer === 3 ? (0.24 + Math.sin(state.tick / 5) * 0.12) : 0.14;
      const tGrad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 130, VIEW_W / 2, VIEW_H / 2, 430);
      tGrad.addColorStop(0, 'rgba(0,0,0,0)');
      tGrad.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = tGrad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // 8. Skill Check Overlay
    if (state.skillCheck) {
      const sc = state.skillCheck;
      const bx = VIEW_W / 2 - 110;
      const by = VIEW_H - 72;
      ctx.fillStyle = 'rgba(8, 10, 16, 0.92)';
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

    // 9. Crisp Corner Minimap Radar
    const mw = 136;
    const mh = Math.round((wh / ww) * mw);
    const mx = VIEW_W - mw - 10;
    const my = 46;
    ctx.fillStyle = 'rgba(6, 8, 14, 0.86)';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#FFD65A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, mw, mh);

    getObstacles().forEach((o) => {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      if (o.type === 'circle') {
        ctx.beginPath();
        ctx.arc(mx + (o.x / ww) * mw, my + (o.y / wh) * mh, Math.max(2, (o.r / ww) * mw), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(mx + (o.x / ww) * mw, my + (o.y / wh) * mh, Math.max(1, (o.w / ww) * mw), Math.max(1, (o.h / wh) * mh));
      }
    });

    state.generators.forEach((g) => {
      ctx.fillStyle = g.done ? '#4DFF88' : '#FFD65A';
      ctx.fillRect(mx + (g.x / ww) * mw - 2, my + (g.y / wh) * mh - 2, 4, 4);
    });

    if (state.activeExitId) {
      const gate = getExits().find((e) => e.id === state.activeExitId);
      if (gate) {
        ctx.fillStyle = state.exitOpen ? '#4DFF88' : '#5CE1E6';
        ctx.fillRect(mx + (gate.switchX / ww) * mw - 3, my + (gate.switchY / wh) * mh - 3, 6, 6);
      }
    }

    ctx.fillStyle = '#5CE1E6';
    ctx.fillRect(mx + (viewEnt.x / ww) * mw - 2, my + (viewEnt.y / wh) * mh - 2, 5, 5);

    if (hunter && (state.myRole === 'hunter' || Math.hypot(hunter.x - viewEnt.x, hunter.y - viewEnt.y) < 380)) {
      ctx.fillStyle = '#EA5252';
      ctx.fillRect(mx + (hunter.x / ww) * mw - 2, my + (hunter.y / wh) * mh - 2, 5, 5);
    }

    // 10. Eerie 64-Bit Intro Cutscene Overlay (fades out as camera glides to player)
    if (state.introTimer > 0) {
      const t = 1 - state.introTimer / state.introMax;
      const alpha = t < 0.14 ? (t / 0.14) : (t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1);
      const info = MAP_INTROS[state.activeMapId] || MAP_INTROS.facility;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Cinematic letterbox bars + dark tint
      ctx.fillStyle = 'rgba(4, 5, 10, 0.72)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#030408';
      ctx.fillRect(0, 0, VIEW_W, 56);
      ctx.fillRect(0, VIEW_H - 56, VIEW_W, 56);

      // Subtle scanlines
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      for (let sy = 56; sy < VIEW_H - 56; sy += 4) {
        ctx.fillRect(0, sy, VIEW_W, 1);
      }

      // Classified header + eerie title
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px "DM Mono", monospace';
      ctx.fillStyle = '#EA5252';
      ctx.fillText(info.code, VIEW_W / 2, 132);

      ctx.font = '900 28px "DM Mono", monospace';
      ctx.fillStyle = '#05060a';
      ctx.fillText(info.title, VIEW_W / 2 + 2, 170);
      ctx.fillStyle = '#FFD65A';
      ctx.fillText(info.title, VIEW_W / 2, 168);

      // Red divider line
      ctx.fillStyle = '#EA5252';
      ctx.fillRect(VIEW_W / 2 - 140, 184, 280, 2);

      // Eerie description lines
      ctx.font = 'bold 12px "DM Mono", monospace';
      ctx.fillStyle = '#e5e7eb';
      info.lines.forEach((line, idx) => {
        ctx.fillText(line, VIEW_W / 2, 222 + idx * 24);
      });

      // Hunter warning
      if (hunter) {
        const hDef = Registry.getById(hunter.characterId);
        ctx.font = 'bold 11px "DM Mono", monospace';
        ctx.fillStyle = '#ff6b6b';
        ctx.fillText(`AMENAZA DETECTADA: ${hDef.name.toUpperCase()}`, VIEW_W / 2, 316);
      }

      ctx.font = 'bold 10px "DM Mono", monospace';
      ctx.fillStyle = 'rgba(255, 214, 90, 0.75)';
      ctx.fillText('[ESPACIO] SALTAR INTRODUCCIÓN', VIEW_W / 2, VIEW_H - 24);
      ctx.restore();
    }
  }

  /* =========================================================
     HUD & COMPACT REALTIME SYNC (characterId + pos + dir + anim)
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
    const needed = getGensNeeded();
    document.getElementById('mg-live-score').textContent = `${doneGens} / ${needed}`;

    const statusEl = document.getElementById('mg-live-status');
    const exitObj = getExits().find((e) => e.id === state.activeExitId);
    if (state.exitOpen) {
      statusEl.textContent = `¡${exitObj ? exitObj.name : 'SALIDA'} ABIERTA! ¡CORRE A ESCAPAR!`;
    } else if (state.activeExitId) {
      statusEl.textContent = `¡${needed}/${needed} GENS! VE A ${exitObj ? exitObj.name : 'SALIDA'} Y MANTÉN [E]`;
    } else {
      statusEl.textContent = state.myRole === 'hunter'
        ? `CAZADOR (${Registry.getById(me.characterId).name.toUpperCase()}) · [ESPACIO] ATACAR · [Q] LANZAR`
        : `REPARA ${needed} GENERADORES [E] · [SHIFT] CORRER`;
    }

    document.getElementById('dbd-role-hud').textContent =
      state.myRole === 'hunter'
        ? `CAZADOR · LANZAR: ${me.throwCd > 0 ? Math.ceil(me.throwCd / 60) + 's' : 'LISTO'}`
        : `SUPERVIVIENTE · ${'❤️'.repeat(me.hp) || '💀'}`;
    document.getElementById('dbd-stamina-hud').textContent = `${Math.round(me.stamina)}%`;

    let refDist = 9999;
    const refEnt = getViewTarget() || me;
    if (state.myRole === 'survivor' && hunter) {
      refDist = Math.hypot(hunter.x - refEnt.x, hunter.y - refEnt.y);
    } else if (state.myRole === 'hunter') {
      getAliveSurvivors().forEach((s) => {
        refDist = Math.min(refDist, Math.hypot(s.x - me.x, s.y - me.y));
      });
    }
    const isRepairing = state.myRole === 'survivor' && refEnt.anim === 'repair';
    const isChasing = !!(hunter && (hunter.chaseMemory > 0 || hunter.anim === 'run'));
    chaseAudio.updateState({ dist: refDist, isRepairing, isChasing });

    const badge = document.getElementById('dbd-terror-badge');
    const L = chaseAudio.activeLayer;
    badge.className = `dbd-terror-badge ${L > 0 ? 'layer-' + L : ''}`;
    badge.textContent = L === 3
      ? '¡MUY CERCA · CAZANDO!'
      : L === 2
        ? 'ASECHANDO...'
        : L === 1
          ? 'REPARANDO...'
          : 'SEGURO · LEJOS';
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
      characterId: me.characterId,
      x: Math.round(me.x),
      y: Math.round(me.y),
      dir: me.dir,
      facing: me.facing,
      lookAngle: Math.round((me.lookAngle || 0) * 100) / 100,
      anim: me.anim,
      hp: me.hp,
      escaped: me.escaped,
      attackTimer: me.attackTimer,
      throwTimer: me.throwTimer
    };
    if (state.isHost && state.useAIHunter && state.aiHunter) {
      payload.ai = {
        characterId: state.aiHunter.characterId,
        x: Math.round(state.aiHunter.x),
        y: Math.round(state.aiHunter.y),
        dir: state.aiHunter.dir,
        facing: state.aiHunter.facing,
        lookAngle: Math.round((state.aiHunter.lookAngle || 0) * 100) / 100,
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
      if (state.introTimer > 0) {
        state.introTimer -= 1;
        if (state.introTimer === 0) state.startTime = Date.now();
      }
      updateLocalPlayer();
      updateAIHunter();
      updateProjectilesAndFX();
      updateLiveHUD();
      syncRoomState();
      checkMatchEnd();

      const canvas = document.getElementById('dbd-canvas');
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        drawWorld(ctx);
      }
    }
    requestAnimationFrame(gameLoop);
  }

  /* =========================================================
     MULTIPLAYER ROOM LOBBY (SUPABASE REALTIME 2-4 PLAYERS)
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
      ? 'Un jugador será EL CAZADOR en esta partida.'
      : 'Ningún jugador eligió Cazador: será controlado por la I.A.';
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
        if (arr && arr[0] && Object.keys(next).length < 6) {
          next[key] = arr[0];
        }
      });
      state.lobbyPlayers = next;
      renderRoomRoster();
    });

    ch.on('broadcast', { event: 'start_match' }, ({ payload }) => {
      if (!payload) return;
      startMatch({
        mode: 'room',
        roomPlayersList: payload.players,
        forcedMapId: payload.mapId,
        forcedExitId: payload.exitId,
        forcedAssignments: payload.assignments,
        forcedAiHunterCharId: payload.aiHunterCharacterId,
        forcedGenerators: payload.generators
      });
    });

    ch.on('broadcast', { event: 'state' }, ({ payload }) => {
      if (!payload || payload.id === myClientId) return;
      const ent = state.players[payload.id];
      if (ent) {
        ent.x = payload.x;
        ent.y = payload.y;
        ent.dir = payload.dir || ent.dir;
        ent.facing = payload.facing;
        if (typeof payload.lookAngle === 'number') ent.lookAngle = payload.lookAngle;
        ent.anim = payload.anim;
        ent.hp = payload.hp;
        ent.escaped = payload.escaped;
        ent.attackTimer = payload.attackTimer;
        ent.throwTimer = payload.throwTimer;
        if (payload.characterId) ent.characterId = payload.characterId;
      }
      if (payload.ai && state.aiHunter && !state.isHost) {
        Object.assign(state.aiHunter, payload.ai);
      }
    });

    ch.on('broadcast', { event: 'door_open' }, ({ payload }) => {
      if (!payload) return;
      const d = state.doors.find((item) => item.id === payload.id);
      if (d) d.locked = false;
    });

    ch.on('broadcast', { event: 'gen' }, ({ payload }) => {
      const g = state.generators[payload.id];
      if (!g) return;
      g.progress = Math.max(g.progress, payload.progress);
      if (payload.done && !g.done) {
        g.done = true;
        g.state = 'done';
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
     BOOT, ASSET PRELOADER & INPUT BINDINGS
  ========================================================= */
  document.addEventListener('DOMContentLoaded', async () => {
    const sess = await window.HQTGameShell.initSession();
    state.myName = (sess && sess.userProfile && sess.userProfile.username) || 'JUGADOR';

    const preloadEl = document.getElementById('asset-preload-status');
    Promise.all([
      Registry.preloadAll((done, total) => {
        if (preloadEl) preloadEl.textContent = `CARGANDO SPRITES 64-BIT (${done}/${total})...`;
      }),
      ...MAP_IDS.map((m) => loadMapBundle(m).catch(() => null))
    ]).then(() => {
      state.assetsReady = true;
      if (preloadEl) preloadEl.textContent = '✓ 7 SPRITES + 3 MAPAS 64-BIT LISTOS';
    });

    // Map selector buttons
    document.querySelectorAll('[data-map-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedMapPick = btn.dataset.mapPick;
        document.querySelectorAll('[data-map-pick]').forEach((b) => b.classList.toggle('is-active', b === btn));
        window.HQTGameShell.playSfx('seleccion.mp3', 0.4);
      });
    });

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

    document.getElementById('btn-start-room').addEventListener('click', async () => {
      const list = Object.values(state.lobbyPlayers);
      if (!list.length) return;
      const mapId = state.selectedMapPick === 'random'
        ? MAP_IDS[Math.floor(Math.random() * MAP_IDS.length)]
        : state.selectedMapPick;
      const hasHumanHunter = list.some((p) => p.role === 'hunter');
      const { assignments, aiHunterCharacterId } = Registry.assignMatchCharacters(list, !hasHumanHunter);
      const exitId = mapId === 'wood_maze' ? (Math.random() < 0.5 ? 'oeste' : 'este') : (Math.random() < 0.5 ? 'norte' : 'sur');
      const bundle = await loadMapBundle(mapId);
      const generators = pickMatchGenerators(bundle.data, null).map((g) => ({ room: g.room, x: g.x, y: g.y }));

      if (state.roomChannel) {
        state.roomChannel.send({
          type: 'broadcast',
          event: 'start_match',
          payload: { players: list, mapId, exitId, assignments, aiHunterCharacterId, generators }
        });
      }
      startMatch({
        mode: 'room',
        roomPlayersList: list,
        forcedMapId: mapId,
        forcedExitId: exitId,
        forcedAssignments: assignments,
        forcedAiHunterCharId: aiHunterCharacterId,
        forcedGenerators: generators
      });
    });

    document.getElementById('btn-back-lobby').addEventListener('click', returnToLobby);
    const btnWireClose = document.getElementById('btn-wire-close');
    if (btnWireClose) btnWireClose.addEventListener('click', closeWirePuzzle);
    const btnSpecPrev = document.getElementById('btn-spec-prev');
    const btnSpecNext = document.getElementById('btn-spec-next');
    if (btnSpecPrev) btnSpecPrev.addEventListener('click', () => { state.spectateIdx -= 1; updateSpectatorUI(); });
    if (btnSpecNext) btnSpecNext.addEventListener('click', () => { state.spectateIdx += 1; updateSpectatorUI(); });

    // Mobile Touch D-Pad + Action Buttons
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

    window.addEventListener('resize', syncCanvasDpr);

    // Physical e.code controls (Shift-safe!)
    window.addEventListener('keydown', (e) => {
      if (state.screen !== 'playing') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      state.keys[e.code] = true;

      if (e.repeat) return;
      const me = getMyEntity();
      if (!me) return;
      if (e.code === 'Escape' && state.wirePuzzleDoor) {
        closeWirePuzzle();
        return;
      }
      if (state.spectating) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { state.spectateIdx -= 1; updateSpectatorUI(); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { state.spectateIdx += 1; updateSpectatorUI(); }
        return;
      }
      if (e.code === 'Space') {
        if (state.introTimer > 0) {
          state.introTimer = 0;
          state.startTime = Date.now();
          return;
        }
        if (me.role === 'hunter') performHunterAttack(me);
        else triggerSkillCheckPress();
      }
      if (e.code === 'KeyQ' && me.role === 'hunter') {
        performHunterThrow(me);
      }
    });

    window.addEventListener('keyup', (e) => { state.keys[e.code] = false; });
    window.addEventListener('blur', () => { state.keys = {}; state.touchInteract = false; });

    requestAnimationFrame(gameLoop);
  });
})();
