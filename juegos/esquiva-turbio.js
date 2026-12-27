/* =========================================================
   HQT — ESQUIVA TURBIO (PROTOTIPO DE MAPA B&N INDEPENDIENTE)
   - Mapa enorme (3600x2025) basado en servidor abandonado en B&N
   - 6 cuartos temáticos: #GENERAL, #MÚSICA, #ECONOMÍA, #ROLEO, #------, #MUTE
   - Reparación lenta de Servidores (20s + Skill Checks + chispas)
   - Colisiones exactas por zonas caminables + hitboxes de pies + Y-sorting
   - Nota interactiva en #MUTE + modo debug de colisiones
========================================================= */
'use strict';

(() => {
  const MAP_JSON_URL = '../assets/esquiva-turbio/mapData.json';
  const PROPS_BASE = '../assets/esquiva-turbio/props';
  const EFFECTS_BASE = '../assets/effects';
  const SHEET_NAMES = ['servers', 'roleo', 'mute_barric', 'awards_econ', 'general', 'musica'];
  const GHOST_SPRITE_URLS = [
    '../assets/sprites/hunters/crt_stalker.png',
    '../assets/sprites/hunters/flame_fiend.png',
    '../assets/sprites/hunters/plague_doctor.png',
    '../assets/sprites/survivors/cat_mech.png',
    '../assets/sprites/survivors/fur_jacket.png',
    '../assets/sprites/survivors/hooded_shadow.png',
    '../assets/sprites/survivors/sky_cap.png'
  ];

  const canvas = document.getElementById('turbio-canvas');
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  const lctx = lightCanvas.getContext('2d');

  const assets = {
    mapData: null,
    mapImg: null,
    consoleImg: null,
    ghostSprites: [],
    sheets: {}, // { [name]: { img, frames: { [id]: frame } } }
    ready: false
  };

  const state = {
    scale: 1.8,
    worldW: 3600,
    worldH: 2025,
    minWorldY: 0,
    walkRects: [],
    voidWalkRects: [],
    rooms: [],
    props: [],
    servers: [],
    exit: null,
    muteNote: null,
    finalConsole: null,
    player: {
      x: 1800,
      y: 1764,
      r: 16,
      facing: 1,
      dirX: 0,
      dirY: 1,
      moving: false,
      sprinting: false,
      stamina: 100,
      repairingId: null,
      repairingConsole: false
    },
    cam: { x: 0, y: 0 },
    keys: {},
    debugCollisions: false,
    noteOpen: false,
    repairedCount: 0,
    exitUnlocked: false,
    escaped: false,
    caught: false,
    caughtTick: 0,
    hunter: {
      x: 360,
      y: 360,
      w: 44,
      h: 92,
      speed: 1.22
    },
    tick: 0,
    sparks: [],
    dust: [],
    ghosts: [],
    mapRifts: [],
    lastSfxMilestone: 0,
    skillCheck: {
      active: false,
      pos: 0,
      targetStart: 0.48,
      targetEnd: 0.64,
      speed: 0.011,
      cooldown: 160
    }
  };

  let staticNoiseRunning = false;
  function ensureStaticNoiseLoop() {
    if (staticNoiseRunning) return;
    staticNoiseRunning = true;
    const c1 = document.getElementById('turbio-corruption-static');
    const c2 = document.getElementById('turbio-ending-static');
    const sw = 240;
    const sh = 150;
    [c1, c2].forEach((c) => { if (c) { c.width = sw; c.height = sh; } });
    const ctx1 = c1 ? c1.getContext('2d') : null;
    const ctx2 = c2 ? c2.getContext('2d') : null;
    const img = ctx1 ? ctx1.createImageData(sw, sh) : null;
    const buf = img ? new Uint32Array(img.data.buffer) : null;
    let t = 0;

    function tickStatic() {
      t += 1;
      const activeCorruption = state.finalConsole && state.finalConsole.progress > 0;
      if (buf && t % 2 === 0 && (activeCorruption || state.escaped)) {
        for (let i = 0; i < buf.length; i++) {
          const v = (Math.random() * 255) | 0;
          buf[i] = (255 << 24) | (v << 16) | (v << 8) | v;
        }
        if (ctx1 && activeCorruption && !state.escaped) ctx1.putImageData(img, 0, 0);
        if (ctx2 && state.escaped) ctx2.putImageData(img, 0, 0);
      }
      requestAnimationFrame(tickStatic);
    }
    requestAnimationFrame(tickStatic);
  }

  const sfxLoops = {
    vacio: null,
    static2: null
  };

  function playSfx(name, vol = 0.45, playbackRate = 1.0) {
    try {
      const a = new Audio(`${EFFECTS_BASE}/${encodeURIComponent(name)}`);
      a.volume = Math.max(0, Math.min(1, vol));
      if (playbackRate !== 1.0) {
        a.playbackRate = playbackRate;
        if ('preservesPitch' in a) a.preservesPitch = false;
        if ('mozPreservesPitch' in a) a.mozPreservesPitch = false;
        if ('webkitPreservesPitch' in a) a.webkitPreservesPitch = false;
      }
      a.play().catch(() => {});
      return a;
    } catch {
      return null;
    }
  }

  function setRepairVacioLoop(active) {
    if (active) {
      if (!sfxLoops.vacio) {
        sfxLoops.vacio = new Audio(`${EFFECTS_BASE}/vacio.mp3`);
        sfxLoops.vacio.loop = true;
        sfxLoops.vacio.volume = 0.42;
      }
      if (sfxLoops.vacio.paused) sfxLoops.vacio.play().catch(() => {});
    } else if (sfxLoops.vacio && !sfxLoops.vacio.paused) {
      sfxLoops.vacio.pause();
    }
  }

  function setFinalStaticLoop(active, targetVol = 0.05) {
    if (active) {
      if (!sfxLoops.static2) {
        sfxLoops.static2 = new Audio(`${EFFECTS_BASE}/static_2.mp3`);
        sfxLoops.static2.loop = true;
        sfxLoops.static2.volume = 0.04;
      }
      // Smoothly ramp volume up to a gentle, non-harsh cap (max 0.26)
      const clamped = Math.max(0.03, Math.min(0.26, targetVol));
      sfxLoops.static2.volume += (clamped - sfxLoops.static2.volume) * 0.08;
      if (sfxLoops.static2.paused) sfxLoops.static2.play().catch(() => {});
    } else if (sfxLoops.static2 && !sfxLoops.static2.paused) {
      sfxLoops.static2.pause();
    }
  }

  function playRandomDistortedGlitch(vol = 0.34) {
    const pick = Math.floor(Math.random() * 5);
    if (pick === 0) playSfx('glitch_2.mp3', vol);
    else if (pick === 1) playSfx('distorsion.mp3', vol * 0.9);
    else if (pick === 2) playSfx('jump.mp3', vol * 0.85, 0.42); // slowed-down eerie distorted jump!
    else if (pick === 3) playSfx('weird_sound.mp3', vol * 0.85, 0.82);
    else playSfx('weird_sound2.mp3', vol * 0.85, 0.78);
  }

  function spawnMapRift() {
    if (state.mapRifts.length >= 48) return;
    // Pick a random spot inside the facility (strictly avoiding the #MUTE floor note!)
    const x = 180 + Math.random() * (state.worldW - 360);
    const y = 260 + Math.random() * (state.worldH - 420);
    if (state.muteNote && Math.hypot(x - state.muteNote.x, y - state.muteNote.y) < 170) return;
    const w = 54 + Math.floor(Math.random() * 145);
    const h = 36 + Math.floor(Math.random() * 96);
    const isHole = Math.random() > 0.42;
    state.mapRifts.push({
      x: Math.round(x - w / 2),
      y: Math.round(y - h / 2),
      w,
      h,
      isHole,
      dx: Math.round((Math.random() - 0.5) * 48),
      dy: Math.round((Math.random() - 0.5) * 32)
    });
  }

  function loadImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function loadAllAssets() {
    const res = await fetch(`${MAP_JSON_URL}?v=${Date.now()}`);
    assets.mapData = await res.json();

    const vc = assets.mapData.voidCorridor;
    const [mapImg, consoleImg] = await Promise.all([
      loadImage(assets.mapData.mapImage),
      vc && vc.console ? loadImage(vc.console.image) : Promise.resolve(null),
      ...GHOST_SPRITE_URLS.map((u) => loadImage(u).then((img) => { if (img) assets.ghostSprites.push(img); })),
      ...SHEET_NAMES.map(async (name) => {
        const [img, atlasRes] = await Promise.all([
          loadImage(`${PROPS_BASE}/${name}.png`),
          fetch(`${PROPS_BASE}/${name}.atlas.json`)
        ]);
        const list = await atlasRes.json();
        const frames = {};
        list.forEach((f) => { frames[f.id] = f; });
        assets.sheets[name] = { img, frames };
      })
    ]);

    assets.mapImg = mapImg;
    assets.consoleImg = consoleImg;
    buildWorldFromData(assets.mapData);
    ensureStaticNoiseLoop();
    assets.ready = true;
  }

  function buildWorldFromData(data) {
    const s = Number(data.worldScale) || 1.8;
    state.scale = s;
    state.worldW = Math.round(data.baseWidth * s);
    state.worldH = Math.round(data.baseHeight * s);

    state.rooms = (data.rooms || []).map((r) => ({
      ...r,
      x: r.x * s,
      y: r.y * s,
      w: r.w * s,
      h: r.h * s,
      titleX: r.titleX * s,
      titleY: r.titleY * s
    }));

    state.walkRects = [
      ...state.rooms.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
      ...(data.doorways || []).map((d) => ({ x: d.x * s, y: d.y * s, w: d.w * s, h: d.h * s }))
    ];

    state.voidWalkRects = [];
    state.minWorldY = 0;
    if (data.voidCorridor) {
      const cr = data.voidCorridor.corridorRect;
      const ch = data.voidCorridor.chamberRect;
      if (cr) state.voidWalkRects.push({ x: cr.x * s, y: cr.y * s, w: cr.w * s, h: cr.h * s });
      if (ch) state.voidWalkRects.push({ x: ch.x * s, y: ch.y * s, w: ch.w * s, h: ch.h * s });
      state.minWorldY = Math.round((ch ? ch.y - 60 : -900) * s);
      if (data.voidCorridor.console) {
        const fc = data.voidCorridor.console;
        state.finalConsole = {
          x: fc.x * s,
          y: fc.y * s,
          drawW: fc.drawW || 460,
          drawH: fc.drawH || 254,
          hitW: Math.round((fc.drawW || 460) * 0.72),
          hitH: 56,
          repairSeconds: fc.repairSeconds || 32,
          progress: 0,
          done: false
        };
      }
    }

    state.exit = {
      x: data.exit.x * s,
      y: data.exit.y * s,
      w: data.exit.w * s,
      h: data.exit.h * s
    };

    state.muteNote = data.muteNote ? {
      ...data.muteNote,
      x: data.muteNote.x * s,
      y: data.muteNote.y * s
    } : null;

    state.props = (data.props || []).map((p) => {
      const sheet = assets.sheets[p.sheet];
      const fr = sheet && sheet.frames[p.frame];
      const drawW = fr ? Math.round(fr.w * p.scale * s) : 64;
      const drawH = fr ? Math.round(fr.h * p.scale * s) : 64;
      // Compute tight inner foot hitbox directly inside the sprite's base
      const hitW = Math.max(18, Math.round(drawW * (p.hitScaleW || 0.62)));
      const hitH = Math.max(14, Math.min(40, Math.round(drawH * (p.hitScaleH || 0.28))));
      return {
        ...p,
        x: p.x * s,
        y: p.y * s,
        drawW,
        drawH,
        hitW,
        hitH
      };
    });

    state.servers = (data.servers || []).map((sv) => {
      const sheet = assets.sheets[sv.sheet];
      const fr = sheet && sheet.frames[sv.frame];
      const drawW = fr ? Math.round(fr.w * sv.scale * s) : 72;
      const drawH = fr ? Math.round(fr.h * sv.scale * s) : 96;
      const hitW = Math.max(24, Math.round(drawW * 0.62));
      const hitH = Math.max(18, Math.min(40, Math.round(drawH * 0.26)));
      return {
        ...sv,
        x: sv.x * s,
        y: sv.y * s,
        drawW,
        drawH,
        hitW,
        hitH,
        progress: 0,
        done: false,
        sparkTimer: Math.floor(Math.random() * 80)
      };
    });

    state.player.x = data.spawn.x * s;
    state.player.y = data.spawn.y * s;

    // Spawn the Black Rectangle Hunter far from the player (upper-left #GENERAL area)
    state.hunter.x = 340 * s;
    state.hunter.y = 260 * s;

    // Seed ambient monochrome dust particles
    state.dust = [];
    for (let i = 0; i < 110; i++) {
      state.dust.push({
        x: Math.random() * state.worldW,
        y: Math.random() * state.worldH,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -0.12 - Math.random() * 0.25,
        size: 1 + Math.random() * 2.2,
        alpha: 0.12 + Math.random() * 0.26
      });
    }
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function pointInAnyWalkable(px, py) {
    for (let i = 0; i < state.walkRects.length; i++) {
      if (pointInRect(px, py, state.walkRects[i])) return true;
    }
    if (state.exitUnlocked) {
      for (let i = 0; i < state.voidWalkRects.length; i++) {
        if (pointInRect(px, py, state.voidWalkRects[i])) return true;
      }
    }
    return false;
  }

  function circleIntersectsRect(cx, cy, cr, rx, ry, rw, rh) {
    const nearX = Math.max(rx, Math.min(cx, rx + rw));
    const nearY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - nearX;
    const dy = cy - nearY;
    return dx * dx + dy * dy < cr * cr;
  }

  function canStandAt(cx, cy, cr) {
    // Check 4 compass points of foot circle are inside walkable floor union
    if (!pointInAnyWalkable(cx - cr, cy)) return false;
    if (!pointInAnyWalkable(cx + cr, cy)) return false;
    if (!pointInAnyWalkable(cx, cy - cr)) return false;
    if (!pointInAnyWalkable(cx, cy + cr)) return false;

    // Check solid props (tight foot hitbox strictly inside bottom of sprite: [y - hitH - 4 .. y - 4])
    for (let i = 0; i < state.props.length; i++) {
      const p = state.props[i];
      if (!p.solid) continue;
      const rx = p.x - p.hitW / 2;
      const ry = p.y - p.hitH - 4;
      if (circleIntersectsRect(cx, cy, cr, rx, ry, p.hitW, p.hitH)) return false;
    }

    // Check servers (solid, inner foot hitbox)
    for (let i = 0; i < state.servers.length; i++) {
      const sv = state.servers[i];
      const rx = sv.x - sv.hitW / 2;
      const ry = sv.y - sv.hitH - 4;
      if (circleIntersectsRect(cx, cy, cr, rx, ry, sv.hitW, sv.hitH)) return false;
    }

    // Check ancient final console in the void
    if (state.exitUnlocked && state.finalConsole) {
      const fc = state.finalConsole;
      const rx = fc.x - fc.hitW / 2;
      const ry = fc.y - fc.hitH - 4;
      if (circleIntersectsRect(cx, cy, cr, rx, ry, fc.hitW, fc.hitH)) return false;
    }

    return true;
  }

  function getCurrentRoomLabel(x, y) {
    for (let i = 0; i < state.rooms.length; i++) {
      const r = state.rooms[i];
      if (pointInRect(x, y, r)) return r.label;
    }
    return 'PASILLO';
  }

  function spawnSparks(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.2;
      state.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.0,
        life: 14 + Math.floor(Math.random() * 14)
      });
    }
  }

  function getNearestInteractable() {
    const p = state.player;
    // 1. Check nearby server
    let bestSrv = null;
    let bestDist = 108;
    for (let i = 0; i < state.servers.length; i++) {
      const sv = state.servers[i];
      if (sv.done) continue;
      const d = Math.hypot(p.x - sv.x, p.y - sv.y);
      if (d < bestDist) {
        bestDist = d;
        bestSrv = sv;
      }
    }
    if (bestSrv) return { type: 'server', target: bestSrv };

    // 2. Check #MUTE floor note
    if (state.muteNote) {
      const dn = Math.hypot(p.x - state.muteNote.x, p.y - state.muteNote.y);
      if (dn < 84) return { type: 'note', target: state.muteNote };
    }

    // 3. Check ancient CRT console in the black void
    if (state.exitUnlocked && state.finalConsole && !state.finalConsole.done) {
      const fc = state.finalConsole;
      const df = Math.hypot(p.x - fc.x, p.y - fc.y);
      if (df < 175) return { type: 'console', target: fc };
    }

    return null;
  }

  function openMuteNote() {
    if (!state.muteNote) return;
    state.noteOpen = true;
    if (state.exitUnlocked) {
      document.getElementById('mute-note-title').textContent = state.muteNote.afterGlitchTitle || state.muteNote.title;
      document.getElementById('mute-note-body').textContent = (state.muteNote.afterGlitchLines || ['gracias']).join('\n\n');
    } else {
      document.getElementById('mute-note-title').textContent = state.muteNote.title;
      document.getElementById('mute-note-body').textContent = state.muteNote.lines.join('\n\n');
    }
    document.getElementById('mute-note-modal').hidden = false;
  }

  async function saveTurbioWinUnlock() {
    try {
      localStorage.setItem('hqt_turbio_won', '1');
    } catch { /* ignore */ }
    try {
      const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
      if (!sb) return;
      const { data: sess } = await sb.auth.getSession();
      const user = sess && sess.session ? sess.session.user : null;
      if (!user) return;
      const { data: prof } = await sb.from('profiles').select('best_scores').eq('id', user.id).maybeSingle();
      const nextBest = { ...((prof && prof.best_scores) || {}), turbio_won: 1 };
      await sb.from('profiles').update({ best_scores: nextBest }).eq('id', user.id);
    } catch { /* ignore */ }
  }

  function triggerCaughtSequence() {
    if (state.caught || state.escaped) return;
    state.caught = true;
    state.caughtTick = 0;
    state.player.repairingId = null;
    state.player.repairingConsole = false;
    state.skillCheck.active = false;
    setRepairVacioLoop(false);
    setFinalStaticLoop(false);

    // Play "lose.mp3" slowed down & distorted + distorsion.mp3
    playSfx('lose.mp3', 0.78, 0.44);
    playSfx('distorsion.mp3', 0.42, 0.65);
    document.title = '####';

    const corrEl = document.getElementById('turbio-corruption-static');
    if (corrEl) corrEl.style.opacity = '0.55';

    // After ~2.7s of total unrecognizable glitching, trap the player in "####" (trapped.html)
    setTimeout(() => {
      window.location.href = './trapped.html';
    }, 2700);
  }

  function triggerFinalStaticEnding() {
    if (state.escaped || state.caught) return;
    state.escaped = true;
    state.player.repairingConsole = false;
    setRepairVacioLoop(false);
    saveTurbioWinUnlock();
    const corrEl = document.getElementById('turbio-corruption-static');
    if (corrEl) corrEl.style.opacity = '0';

    const overlay = document.getElementById('turbio-ending-overlay');
    const phrase = document.getElementById('turbio-final-phrase');
    if (overlay) overlay.hidden = false;

    // Keep static_2.mp3 gently audible (capped softly so it's never loud/harsh) + vacio ambience
    setFinalStaticLoop(true, 0.22);
    playSfx('vacio.mp3', 0.48);
    setTimeout(() => {
      if (phrase) phrase.classList.add('is-visible');
    }, 1200);
    // Return to landing page after showing "lo hiciste... felicidades"
    setTimeout(() => {
      window.location.href = '../tematica-2.html';
    }, 5200);
  }

  function closeMuteNote() {
    state.noteOpen = false;
    document.getElementById('mute-note-modal').hidden = true;
  }

  function triggerSkillCheckPress() {
    const sc = state.skillCheck;
    if (!sc.active) return;
    const srv = state.servers.find((s) => s.id === state.player.repairingId);
    sc.active = false;
    sc.cooldown = 190 + Math.floor(Math.random() * 140);
    if (!srv) return;

    if (sc.pos >= sc.targetStart && sc.pos <= sc.targetEnd) {
      srv.progress = Math.min(100, srv.progress + 6);
      spawnSparks(srv.x, srv.y - 36, 6);
    } else {
      srv.progress = Math.max(0, srv.progress - 10);
      spawnSparks(srv.x, srv.y - 36, 18);
    }
  }

  function update() {
    if (!assets.ready) return;
    state.tick += 1;

    // Update dust & sparks
    for (let i = 0; i < state.dust.length; i++) {
      const d = state.dust[i];
      d.x += d.vx;
      d.y += d.vy;
      if (d.y < 0) d.y = state.worldH;
      if (d.x < 0) d.x = state.worldW;
      if (d.x > state.worldW) d.x = 0;
    }
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.14;
      sp.life -= 1;
      if (sp.life <= 0) state.sparks.splice(i, 1);
    }
    // Ambient sparks on broken servers
    state.servers.forEach((sv) => {
      if (sv.done) return;
      sv.sparkTimer -= 1;
      if (sv.sparkTimer <= 0) {
        sv.sparkTimer = 70 + Math.floor(Math.random() * 130);
        spawnSparks(sv.x + (Math.random() - 0.5) * 26, sv.y - 42, 4);
      }
    });

    if (state.caught) {
      state.caughtTick += 1;
      return;
    }

    if (state.noteOpen || state.escaped) {
      setRepairVacioLoop(false);
      return;
    }

    // Progressively destroy/corrupt the facility map once all 5 servers are completed
    if (state.exitUnlocked && state.tick % 45 === 0) {
      spawnMapRift();
    }

    const p = state.player;
    const near = getNearestInteractable();
    const holdingE = !!state.keys.KeyE;

    // Repairing ancient CRT console in the void (VERY slow, NO skill check, escalating corruption!)
    if (holdingE && near && near.type === 'console') {
      const fc = near.target;
      p.repairingConsole = true;
      p.repairingId = null;
      p.moving = false;
      state.skillCheck.active = false;
      setRepairVacioLoop(true);

      const pctPerFrame = 100 / (fc.repairSeconds * 60);
      fc.progress = Math.min(100, fc.progress + pctPerFrame);
      const ratio = fc.progress / 100;

      // Escalate live CRT static opacity & gentle static_2.mp3 volume (soft start -> comfortable cap 0.25)
      const corrEl = document.getElementById('turbio-corruption-static');
      if (corrEl) corrEl.style.opacity = String(Math.min(0.75, 0.05 + ratio * 0.72));
      setFinalStaticLoop(true, 0.04 + ratio * 0.22);

      // Distorted glitch audio pulses (glitch_2, distorsion, slowed jump, weird sounds)
      if (fc.progress >= 18 && state.lastSfxMilestone < 1) { state.lastSfxMilestone = 1; playSfx('glitch_2.mp3', 0.30); }
      if (fc.progress >= 38 && state.lastSfxMilestone < 2) { state.lastSfxMilestone = 2; playSfx('jump.mp3', 0.32, 0.42); }
      if (fc.progress >= 58 && state.lastSfxMilestone < 3) { state.lastSfxMilestone = 3; playSfx('distorsion.mp3', 0.34); }
      if (fc.progress >= 78 && state.lastSfxMilestone < 4) { state.lastSfxMilestone = 4; playSfx('glitch_2.mp3', 0.36, 0.75); }
      if (fc.progress >= 92 && state.lastSfxMilestone < 5) { state.lastSfxMilestone = 5; playSfx('jump.mp3', 0.34, 0.34); }

      // Spawn corrupted ghost sprites from other maps/hunters/survivors around the void!
      const spawnChance = 0.03 + ratio * 0.22;
      if (assets.ghostSprites.length && Math.random() < spawnChance && state.ghosts.length < Math.floor(4 + ratio * 22)) {
        const ang = Math.random() * Math.PI * 2;
        const dist = (380 - ratio * 210) + Math.random() * 190;
        const img = assets.ghostSprites[Math.floor(Math.random() * assets.ghostSprites.length)];
        const cw = Math.min(256, Math.floor(img.width / 4));
        const ch = Math.min(256, Math.floor(img.height / 2));
        const sx = Math.floor(Math.random() * Math.max(1, Math.floor(img.width / cw))) * cw;
        const sy = Math.floor(Math.random() * Math.max(1, Math.floor(img.height / ch))) * ch;
        state.ghosts.push({
          img,
          sx,
          sy,
          sw: cw,
          sh: ch,
          x: fc.x + Math.cos(ang) * dist,
          y: fc.y + Math.sin(ang) * (dist * 0.65),
          scale: 0.45 + Math.random() * 0.55,
          life: 18 + Math.floor(Math.random() * 44),
          maxLife: 62,
          flipX: Math.random() > 0.5
        });
      }

      if (fc.progress >= 100 && !fc.done) {
        fc.done = true;
        triggerFinalStaticEnding();
        return;
      }
    } else if (holdingE && near && near.type === 'server') {
      p.repairingConsole = false;
      const srv = near.target;
      p.repairingId = srv.id;
      p.moving = false;
      setRepairVacioLoop(true);
      setFinalStaticLoop(false);

      const repairSec = (assets.mapData && assets.mapData.repairSeconds) || 20;
      const pctPerFrame = 100 / (repairSec * 60);
      srv.progress = Math.min(100, srv.progress + pctPerFrame);

      // Skill check loop
      const sc = state.skillCheck;
      if (!sc.active) {
        sc.cooldown -= 1;
        if (sc.cooldown <= 0 && srv.progress > 10 && srv.progress < 92) {
          sc.active = true;
          sc.pos = 0;
          sc.targetStart = 0.42 + Math.random() * 0.28;
          sc.targetEnd = sc.targetStart + 0.15;
          sc.speed = 0.0115;
        }
      } else {
        sc.pos += sc.speed;
        if (sc.pos >= 1) {
          sc.active = false;
          sc.cooldown = 180;
          srv.progress = Math.max(0, srv.progress - 10);
          spawnSparks(srv.x, srv.y - 38, 16);
        }
      }

      if (srv.progress >= 100 && !srv.done) {
        srv.done = true;
        srv.progress = 100;
        p.repairingId = null;
        state.skillCheck.active = false;
        setRepairVacioLoop(false);
        playSfx('Acercamiento.mp3', 0.55);
        state.repairedCount = state.servers.filter((s) => s.done).length;
        const req = (assets.mapData && assets.mapData.serversRequired) || 5;
        if (state.repairedCount >= req) {
          state.exitUnlocked = true;
          for (let k = 0; k < 14; k++) spawnMapRift();
          playRandomDistortedGlitch(0.36);
        }
      }
    } else {
      p.repairingConsole = false;
      p.repairingId = null;
      state.skillCheck.active = false;
      setRepairVacioLoop(false);
      if (state.finalConsole && state.finalConsole.progress > 0) {
        setFinalStaticLoop(true, 0.03 + (state.finalConsole.progress / 100) * 0.14);
      } else {
        setFinalStaticLoop(false);
      }

      // Decay ghost hallucinations when not holding E
      for (let i = state.ghosts.length - 1; i >= 0; i--) {
        state.ghosts[i].life -= 2;
        if (state.ghosts[i].life <= 0) state.ghosts.splice(i, 1);
      }

      // Movement
      let mx = 0;
      let my = 0;
      if (state.keys.KeyW || state.keys.ArrowUp) my -= 1;
      if (state.keys.KeyS || state.keys.ArrowDown) my += 1;
      if (state.keys.KeyA || state.keys.ArrowLeft) mx -= 1;
      if (state.keys.KeyD || state.keys.ArrowRight) mx += 1;

      const wantSprint = !!(state.keys.ShiftLeft || state.keys.ShiftRight) && (mx !== 0 || my !== 0) && p.stamina > 4;
      p.sprinting = wantSprint;
      if (wantSprint) p.stamina = Math.max(0, p.stamina - 0.55);
      else p.stamina = Math.min(100, p.stamina + 0.35);

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        p.dirX = mx;
        p.dirY = my;
        if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
        p.moving = true;

        const spd = wantSprint ? 5.2 : 3.2;
        const nx = p.x + mx * spd;
        const ny = p.y + my * spd;
        if (canStandAt(nx, p.y, p.r)) p.x = nx;
        if (canStandAt(p.x, ny, p.r)) p.y = ny;
      } else {
        p.moving = false;
      }
    }

    // Update active ghost lifetimes during repair
    for (let i = state.ghosts.length - 1; i >= 0; i--) {
      state.ghosts[i].life -= 1;
      if (state.ghosts[i].life <= 0) state.ghosts.splice(i, 1);
    }

    // Update Black Rectangle Hunter ONLY while < 5 servers are repaired (vanishes once exitUnlocked so it won't interrupt the void ending!)
    if (!state.exitUnlocked) {
      const h = state.hunter;
      const hdx = p.x - h.x;
      const hdy = p.y - h.y;
      const hDist = Math.hypot(hdx, hdy);
      if (hDist > 1) {
        h.x += (hdx / hDist) * h.speed;
        h.y += (hdy / hDist) * h.speed;
      }
      // One single touch = instant game over!
      if (hDist < 26) {
        triggerCaughtSequence();
        return;
      }
    }

    // Smooth camera follow (unlocks upward into the pitch-black void once exitUnlocked!)
    const viewW = canvas.width;
    const viewH = canvas.height;
    const minY = state.exitUnlocked ? state.minWorldY : 0;
    const targetCamX = Math.max(0, Math.min(state.worldW - viewW, p.x - viewW / 2));
    const targetCamY = Math.max(minY, Math.min(state.worldH - viewH, p.y - viewH / 2));
    state.cam.x += (targetCamX - state.cam.x) * 0.14;
    state.cam.y += (targetCamY - state.cam.y) * 0.14;
  }

  function drawPropSprite(sheetName, frameId, cx, footY, drawW, drawH, flipX = false, isFlat = false) {
    const sh = assets.sheets[sheetName];
    if (!sh || !sh.img) return;
    const fr = sh.frames[frameId];
    if (!fr) return;

    // The #MUTE floor note NEVER glitches or fractures!
    const isMuteNote = frameId === 'mute_barric_r0_c0';

    // Soft grounded ambient-occlusion shadow tucked INSIDE the prop's contact base (no floating oval!)
    if (!isFlat) {
      const shY = footY - Math.max(4, drawH * 0.08);
      const shRx = drawW * 0.42;
      const shRy = Math.max(6, drawH * 0.11);
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(shY));
      ctx.scale(1, shRy / Math.max(1, shRx));
      const gr = ctx.createRadialGradient(0, 0, shRx * 0.15, 0, 0, shRx);
      gr.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
      gr.addColorStop(0.65, 'rgba(0, 0, 0, 0.22)');
      gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, shRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    if (flipX) ctx.scale(-1, 1);

    // After all 5 servers are repaired, fracture/split textures into broken slices (except #MUTE note!)
    if (state.exitUnlocked && !isMuteNote) {
      const slices = 4;
      const shSrc = fr.h / slices;
      const shDst = drawH / slices;
      for (let i = 0; i < slices; i++) {
        const seed = Math.sin(cx * 0.13 + i * 7.1 + Math.floor(state.tick / 14) * 1.7);
        const splitX = Math.abs(seed) > 0.45 ? Math.round(seed * 16) : 0;
        const gapY = i === 1 || i === 2 ? Math.round(seed * 3) : 0;
        ctx.drawImage(
          sh.img,
          fr.x, fr.y + i * shSrc, fr.w, shSrc,
          Math.round(-drawW / 2 + splitX),
          Math.round(-drawH + i * shDst + gapY),
          drawW,
          Math.ceil(shDst)
        );
      }
    } else {
      ctx.drawImage(
        sh.img,
        fr.x, fr.y, fr.w, fr.h,
        Math.round(-drawW / 2),
        Math.round(-drawH),
        drawW,
        drawH
      );
    }
    ctx.restore();
  }

  function drawRoomThemedFloors() {
    const s = state.scale;
    ctx.save();

    // #ECONOMÍA: Worn monochrome casino carpet (covers old garage lines so it feels like an abandoned casino!)
    const econ = state.rooms.find((r) => r.id === 'economia');
    if (econ) {
      const pad = 12 * s;
      const rx = econ.x + pad;
      const ry = econ.y + pad;
      const rw = econ.w - pad * 2;
      const rh = econ.h - pad * 2;
      ctx.fillStyle = 'rgba(26, 26, 30, 0.72)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = 'rgba(180, 180, 190, 0.24)';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12);
      // Subtle diamond casino carpet pattern
      ctx.strokeStyle = 'rgba(210, 210, 220, 0.08)';
      ctx.lineWidth = 1.5;
      const step = 36;
      ctx.beginPath();
      for (let x = rx; x < rx + rw; x += step) {
        ctx.moveTo(x, ry); ctx.lineTo(Math.min(rx + rw, x + rh), Math.min(ry + rh, ry + (rx + rw - x)));
        ctx.moveTo(x, ry + rh); ctx.lineTo(Math.min(rx + rw, x + rh), Math.max(ry, ry + rh - (rx + rw - x)));
      }
      ctx.stroke();
    }

    // #MÚSICA: Dusty monochrome disco dancefloor in the center
    const mus = state.rooms.find((r) => r.id === 'musica');
    if (mus) {
      const dx = mus.x + 110 * s;
      const dy = mus.y + 56 * s;
      const dw = 285 * s;
      const dh = 108 * s;
      const tile = Math.round(22 * s);
      for (let ty = 0; ty < dh; ty += tile) {
        for (let tx = 0; tx < dw; tx += tile) {
          const odd = ((Math.floor(tx / tile) + Math.floor(ty / tile)) % 2) === 0;
          ctx.fillStyle = odd ? 'rgba(210, 210, 220, 0.12)' : 'rgba(12, 12, 16, 0.34)';
          ctx.fillRect(dx + tx, dy + ty, Math.min(tile, dw - tx), Math.min(tile, dh - ty));
        }
      }
      ctx.strokeStyle = 'rgba(220, 220, 230, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx, dy, dw, dh);
    }

    // #ROLEO: Faded monochrome fashion runway strip under the stage
    const rol = state.rooms.find((r) => r.id === 'roleo');
    if (rol) {
      ctx.fillStyle = 'rgba(22, 22, 26, 0.42)';
      ctx.fillRect(rol.x + 76 * s, rol.y + 116 * s, 350 * s, 68 * s);
      ctx.strokeStyle = 'rgba(200, 200, 210, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rol.x + 80 * s, rol.y + 120 * s, 342 * s, 60 * s);
    }

    // #------: Ceremonial awards carpet aisle leading to podium
    const pre = state.rooms.find((r) => r.id === 'premios');
    if (pre) {
      const cx = pre.x + pre.w / 2;
      ctx.fillStyle = 'rgba(24, 24, 28, 0.56)';
      ctx.fillRect(cx - 64 * s, pre.y + 18 * s, 128 * s, pre.h - 26 * s);
      ctx.strokeStyle = 'rgba(210, 210, 220, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 58 * s, pre.y + 22 * s, 116 * s, pre.h - 34 * s);
    }

    // #MUTE: Extra oppressive darkness over the empty floor
    const mut = state.rooms.find((r) => r.id === 'mute');
    if (mut) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(mut.x, mut.y, mut.w, mut.h);
    }

    ctx.restore();
  }

  function drawTestPlayer(p) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const bob = p.moving ? Math.sin(state.tick * (p.sprinting ? 0.38 : 0.24)) * 3 : 0;

    // Foot shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Monochrome 64-bit placeholder survivor silhouette (until custom survivor/hunter are added)
    // Legs
    const step = p.moving ? Math.sin(state.tick * (p.sprinting ? 0.38 : 0.24)) * 4 : 0;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(x - 8, y - 14 + step, 6, 14);
    ctx.fillRect(x + 2, y - 14 - step, 6, 14);

    // Coat / torso
    ctx.fillStyle = '#111113';
    ctx.fillRect(x - 13, y - 38 + bob, 26, 26);
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(x - 11, y - 36 + bob, 22, 22);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(x - 4, y - 36 + bob, 8, 22);

    // Head
    ctx.fillStyle = '#111113';
    ctx.fillRect(x - 10, y - 56 + bob, 20, 19);
    ctx.fillStyle = '#e4e4e7';
    ctx.fillRect(x - 8, y - 54 + bob, 16, 15);
    // Eyes
    const ex = p.facing > 0 ? 1 : -3;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(x - 3 + ex, y - 48 + bob, 3, 4);
    ctx.fillRect(x + 3 + ex, y - 48 + bob, 3, 4);

    // Repair indicator
    if (p.repairingId) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('REPARANDO...', x, y - 66);
    }
  }

  function drawMinimap() {
    const mw = 210;
    const mh = Math.round(mw * (state.worldH / state.worldW));
    const mx = canvas.width - mw - 14;
    const my = canvas.height - mh - 14;
    const sx = mw / state.worldW;
    const sy = mh / state.worldH;

    ctx.save();
    ctx.fillStyle = 'rgba(4, 4, 6, 0.85)';
    ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);

    // Rooms
    ctx.fillStyle = 'rgba(200, 200, 210, 0.22)';
    state.walkRects.forEach((r) => {
      ctx.fillRect(mx + r.x * sx, my + r.y * sy, r.w * sx, r.h * sy);
    });

    // Exit
    if (state.exit) {
      ctx.fillStyle = state.exitUnlocked ? '#ffffff' : '#52525b';
      ctx.fillRect(mx + state.exit.x * sx - 4, my + state.exit.y * sy - 3, 8, 5);
    }

    // Servers
    state.servers.forEach((sv) => {
      const blink = !sv.done && Math.floor(state.tick / 18) % 2 === 0;
      ctx.fillStyle = sv.done ? '#ffffff' : (blink ? '#a1a1aa' : '#3f3f46');
      ctx.fillRect(mx + sv.x * sx - 2.5, my + sv.y * sy - 2.5, 5, 5);
    });

    // Player
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSkillCheckUI() {
    const sc = state.skillCheck;
    if (!sc.active) return;
    const bw = 280;
    const bh = 18;
    const bx = (canvas.width - bw) / 2;
    const by = canvas.height * 0.68;

    ctx.save();
    ctx.fillStyle = 'rgba(4, 4, 6, 0.92)';
    ctx.fillRect(bx - 6, by - 6, bw + 12, bh + 12);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 6, by - 6, bw + 12, bh + 12);

    // Target zone
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(bx + sc.targetStart * bw, by, (sc.targetEnd - sc.targetStart) * bw, bh);

    // Moving needle
    ctx.fillStyle = '#09090b';
    ctx.fillRect(bx + sc.pos * bw - 4, by - 4, 8, bh + 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + sc.pos * bw - 2, by - 4, 4, bh + 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PULSA [ESPACIO]', canvas.width / 2, by - 14);
    ctx.restore();
  }

  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070708';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!assets.ready) {
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CARGANDO SERVIDOR ABANDONADO...', canvas.width / 2, canvas.height / 2);
      return;
    }

    ctx.save();
    ctx.translate(-Math.round(state.cam.x), -Math.round(state.cam.y));

    // 1. Base monochrome architectural floorplan + themed room floors
    if (assets.mapImg) {
      ctx.drawImage(assets.mapImg, 0, 0, state.worldW, state.worldH);
    }
    drawRoomThemedFloors();

    // 1b. Map Destruction / Missing Void Chunks & Torn Tiles (ONLY after all 5 servers are completed!)
    if (state.exitUnlocked && state.mapRifts.length) {
      ctx.save();
      state.mapRifts.forEach((rf, idx) => {
        if (rf.isHole) {
          // Missing chunk of the map dissolved into black void with jagged monochrome glitch edge
          ctx.fillStyle = '#030305';
          ctx.fillRect(rf.x, rf.y, rf.w, rf.h);
          ctx.strokeStyle = (state.tick + idx) % 18 < 3 ? 'rgba(255,255,255,0.45)' : 'rgba(110,110,120,0.22)';
          ctx.lineWidth = 2;
          ctx.strokeRect(rf.x, rf.y, rf.w, rf.h);
        } else if (assets.mapImg) {
          // Displaced torn chunk of the map floorplan shifted out of place!
          const sx = Math.max(0, Math.min(assets.mapImg.width - 10, Math.round(rf.x / state.scale)));
          const sy = Math.max(0, Math.min(assets.mapImg.height - 10, Math.round(rf.y / state.scale)));
          const sw = Math.min(assets.mapImg.width - sx, Math.max(10, Math.round(rf.w / state.scale)));
          const sh = Math.min(assets.mapImg.height - sy, Math.max(10, Math.round(rf.h / state.scale)));
          ctx.fillStyle = '#040406';
          ctx.fillRect(rf.x, rf.y, rf.w, rf.h);
          const jitter = Math.sin(state.tick * 0.12 + idx) > 0.85 ? 8 : 0;
          ctx.drawImage(assets.mapImg, sx, sy, sw, sh, rf.x + rf.dx + jitter, rf.y + rf.dy, rf.w, rf.h);
        }
      });
      ctx.restore();
    }

    // 2. Distressed Discord Channel Room Labels
    ctx.save();
    ctx.font = '700 22px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    state.rooms.forEach((r) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fillText(r.label, r.titleX + 2, r.titleY + 2);
      ctx.fillStyle = r.id === 'mute' ? '#9ca3af' : '#e5e7eb';
      ctx.fillText(r.label, r.titleX, r.titleY);
    });
    ctx.restore();

    // 3. Northern Door (NO text — just a closed dark steel door, opens into pitch-black void corridor once 5/5 servers are repaired!)
    if (state.exit) {
      const ex = state.exit;
      ctx.save();
      if (!state.exitUnlocked) {
        // Heavy closed steel door with vertical seam and rivets
        ctx.fillStyle = '#18181b';
        ctx.fillRect(ex.x - ex.w / 2, ex.y - ex.h / 2, ex.w, ex.h);
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = 3;
        ctx.strokeRect(ex.x - ex.w / 2, ex.y - ex.h / 2, ex.w, ex.h);
        ctx.beginPath();
        ctx.moveTo(ex.x, ex.y - ex.h / 2);
        ctx.lineTo(ex.x, ex.y + ex.h / 2);
        ctx.stroke();
        ctx.fillStyle = '#52525b';
        ctx.fillRect(ex.x - 14, ex.y - 4, 8, 8);
        ctx.fillRect(ex.x + 6, ex.y - 4, 8, 8);
      } else {
        // Open black void doorway + long pitch-black corridor extending north
        ctx.fillStyle = '#020204';
        state.voidWalkRects.forEach((vr) => {
          ctx.fillRect(vr.x - 40, vr.y - 40, vr.w + 80, vr.h + 80);
        });
        // Faint side guide lines in the void corridor so the player senses the long narrow abyss
        if (state.voidWalkRects[0]) {
          const cr = state.voidWalkRects[0];
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cr.x, cr.y); ctx.lineTo(cr.x, cr.y + cr.h);
          ctx.moveTo(cr.x + cr.w, cr.y); ctx.lineTo(cr.x + cr.w, cr.y + cr.h);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3b. Ancient CRT Monitor Console at the end of the black void corridor
    if (state.exitUnlocked && state.finalConsole && assets.consoleImg) {
      const fc = state.finalConsole;
      const ratio = fc.progress / 100;
      const jitterX = ratio > 0.1 ? Math.round((Math.random() - 0.5) * ratio * 18) : 0;
      const jitterY = ratio > 0.2 ? Math.round((Math.random() - 0.5) * ratio * 10) : 0;

      ctx.save();
      ctx.drawImage(
        assets.consoleImg,
        Math.round(fc.x - fc.drawW / 2 + jitterX),
        Math.round(fc.y - fc.drawH + jitterY),
        fc.drawW,
        fc.drawH
      );

      // Slow progress bar above the ancient console (NO skill check!)
      if (fc.progress > 0 && !fc.done) {
        const bw = 220;
        const bx = fc.x - bw / 2;
        const by = fc.y - fc.drawH - 28;
        ctx.fillStyle = 'rgba(4, 4, 6, 0.92)';
        ctx.fillRect(bx - 4, by - 4, bw + 8, 18);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 4, by - 4, bw + 8, 18);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx, by, bw * ratio, 10);
      }
      ctx.restore();

      // Corrupted Ghost Hallucinations (hunters/survivors from other maps glitching around the void!)
      state.ghosts.forEach((gh) => {
        const alpha = Math.min(0.82, (gh.life / gh.maxLife) * (0.35 + ratio * 0.65));
        const dw = Math.round(gh.sw * gh.scale);
        const dh = Math.round(gh.sh * gh.scale);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.filter = Math.random() > 0.72 ? 'grayscale(1) invert(1) contrast(1.6)' : 'grayscale(1) contrast(1.4)';
        ctx.translate(Math.round(gh.x + (Math.random() - 0.5) * 14), Math.round(gh.y));
        if (gh.flipX) ctx.scale(-1, 1);
        ctx.drawImage(gh.img, gh.sx, gh.sy, gh.sw, gh.sh, -dw / 2, -dh, dw, dh);
        ctx.restore();
      });
    }

    // 4. Flat Floor & Wall Layer Props (behind entities, no floating shadow!)
    state.props.forEach((p) => {
      if (p.layer === 'floor' || p.layer === 'wall') {
        drawPropSprite(p.sheet, p.frame, p.x, p.y, p.drawW, p.drawH, !!p.flipX, true);
      }
    });

    // 5. Y-Sorted Entities: Solid Props + Servers + Player
    const drawList = [];
    state.props.forEach((p) => {
      if (p.layer !== 'floor' && p.layer !== 'wall') {
        drawList.push({ y: p.y, kind: 'prop', obj: p });
      }
    });
    state.servers.forEach((sv) => {
      drawList.push({ y: sv.y, kind: 'server', obj: sv });
    });
    drawList.push({ y: state.player.y, kind: 'player', obj: state.player });
    if (!state.exitUnlocked) {
      drawList.push({ y: state.hunter.y, kind: 'hunter', obj: state.hunter });
    }
    drawList.sort((a, b) => a.y - b.y);

    drawList.forEach((item) => {
      if (item.kind === 'prop') {
        const p = item.obj;
        drawPropSprite(p.sheet, p.frame, p.x, p.y, p.drawW, p.drawH, !!p.flipX);
      } else if (item.kind === 'hunter') {
        // The Black Rectangle Hunter (void monolith phasing through everything)
        const h = item.obj;
        const hx = Math.round(h.x - h.w / 2);
        const hy = Math.round(h.y - h.h);
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.fillRect(hx, hy, h.w, h.h);
        // Razor-thin eerie static outline so it stands out disturbingly in dark rooms
        ctx.strokeStyle = state.tick % 12 < 3 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(180, 180, 190, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hx, hy, h.w, h.h);
        ctx.restore();
      } else if (item.kind === 'server') {
        const sv = item.obj;
        const frId = sv.done ? sv.fixedFrame : sv.frame;
        drawPropSprite(sv.sheet, frId, sv.x, sv.y, sv.drawW, sv.drawH);

        // Cold white/silver CRT glow on repaired server
        if (sv.done) {
          const gr = ctx.createRadialGradient(sv.x, sv.y - 44, 6, sv.x, sv.y - 44, 95);
          gr.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
          gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(sv.x, sv.y - 44, 95, 0, Math.PI * 2);
          ctx.fill();
        } else if (sv.progress > 0) {
          // Server repair progress bar above rack
          const bw = 64;
          ctx.fillStyle = 'rgba(6, 6, 8, 0.9)';
          ctx.fillRect(sv.x - bw / 2 - 2, sv.y - sv.drawH - 12, bw + 4, 10);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(sv.x - bw / 2, sv.y - sv.drawH - 10, bw * (sv.progress / 100), 6);
        }
      } else {
        drawTestPlayer(item.obj);
      }
    });

    // 6. Electric Sparks & Ambient Dust
    ctx.fillStyle = '#ffffff';
    state.sparks.forEach((sp) => {
      ctx.globalAlpha = Math.min(1, sp.life / 12);
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 3, 3);
    });
    ctx.globalAlpha = 1;

    state.dust.forEach((d) => {
      ctx.fillStyle = `rgba(235, 235, 240, ${d.alpha})`;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
    });

    // 7. Special Room Lighting:
    // #MUTE dim lone spotlight over the floor note
    if (state.muteNote) {
      const flick = 0.85 + Math.sin(state.tick * 0.11) * 0.08 + (Math.random() > 0.985 ? -0.35 : 0);
      const mg = ctx.createRadialGradient(state.muteNote.x, state.muteNote.y, 8, state.muteNote.x, state.muteNote.y, 170);
      mg.addColorStop(0, `rgba(255, 255, 255, ${0.22 * flick})`);
      mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(state.muteNote.x, state.muteNote.y, 170, 0, Math.PI * 2);
      ctx.fill();
    }

    // #GENERAL static TV flicker glow
    const tvX = 286 * state.scale;
    const tvY = 212 * state.scale;
    const tvFlick = 0.10 + (Math.random() * 0.08);
    const tg = ctx.createRadialGradient(tvX, tvY, 10, tvX, tvY, 190);
    tg.addColorStop(0, `rgba(240, 245, 255, ${tvFlick})`);
    tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tvX, tvY, 190, 0, Math.PI * 2);
    ctx.fill();

    // 8. Optional Collision Debug Overlay
    if (state.debugCollisions) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      state.walkRects.forEach((r) => ctx.strokeRect(r.x, r.y, r.w, r.h));

      ctx.strokeStyle = 'rgba(255, 90, 90, 0.85)';
      state.props.forEach((p) => {
        if (!p.solid) return;
        ctx.strokeRect(p.x - p.hitW / 2, p.y - p.hitH - 4, p.hitW, p.hitH);
      });
      state.servers.forEach((sv) => {
        ctx.strokeRect(sv.x - sv.hitW / 2, sv.y - sv.hitH - 4, sv.hitW, sv.hitH);
      });
      ctx.strokeStyle = '#4dff88';
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, state.player.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 9. Nighttime Darkness Lightmap (dim player aura + per-room dim lights ONLY after their server is repaired!)
    const camX = Math.round(state.cam.x);
    const camY = Math.round(state.cam.y);
    const pxScr = state.player.x - camX;
    const pyScr = state.player.y - camY;
    const inMute = getCurrentRoomLabel(state.player.x, state.player.y) === '#MUTE';

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
    // Deep nighttime darkness over the entire abandoned facility
    lctx.fillStyle = 'rgba(2, 3, 6, 0.92)';
    lctx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    lctx.globalCompositeOperation = 'destination-out';

    function punchDimLight(sx, sy, innerR, outerR, strength) {
      const g = lctx.createRadialGradient(sx, sy, innerR, sx, sy, outerR);
      g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
      g.addColorStop(0.55, `rgba(0, 0, 0, ${strength * 0.45})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      lctx.fill();
    }

    // 9a. Dim personal night aura around the player (never bright daylight!)
    const pInner = inMute ? 22 : 34;
    const pOuter = inMute ? 155 : 225;
    const pStrength = inMute ? 0.68 : 0.78;
    punchDimLight(pxScr, pyScr - 16, pInner, pOuter, pStrength);

    // 9b. #MUTE faint lone hanging bulb over the note
    if (state.muteNote) {
      const flick = 0.85 + Math.sin(state.tick * 0.09) * 0.08 + (Math.random() > 0.985 ? -0.3 : 0);
      punchDimLight(state.muteNote.x - camX, state.muteNote.y - camY, 12, 130, 0.48 * flick);
    }

    // 9c. Per-room dim overhead night lights — ONLY turn on once that room's server is repaired!
    const roomToLabel = {
      general: '#GENERAL',
      musica: '#MÚSICA',
      economia: '#ECONOMÍA',
      roleo: '#ROLEO',
      premios: '#------',
      hall: 'PASILLO'
    };
    state.rooms.forEach((r) => {
      const matchLabel = roomToLabel[r.id];
      if (!matchLabel) return;
      const roomRepaired = state.servers.some((sv) => sv.room === matchLabel && sv.done);
      if (!roomRepaired) return;

      // Subtle nocturnal fluorescent flicker (still clearly nighttime!)
      const flick = 0.94 + Math.sin(state.tick * 0.07 + r.x) * 0.04 + (Math.random() > 0.992 ? -0.22 : 0);
      const rcx = r.x + r.w / 2 - camX;
      const rcy = r.y + r.h / 2 - camY;
      if (r.id === 'hall') {
        // Two dim nocturnal ceiling pools in the large central hall
        punchDimLight(rcx, r.y + r.h * 0.32 - camY, 30, 340, 0.50 * flick);
        punchDimLight(rcx, r.y + r.h * 0.72 - camY, 30, 340, 0.50 * flick);
      } else {
        punchDimLight(rcx - r.w * 0.22, rcy, 25, 290, 0.52 * flick);
        punchDimLight(rcx + r.w * 0.22, rcy, 25, 290, 0.52 * flick);
      }
    });

    // 9d. Dim CRT glow directly on each repaired server & faint spark flicker on broken ones
    state.servers.forEach((sv) => {
      const sx = sv.x - camX;
      const sy = sv.y - 40 - camY;
      if (sv.done) {
        punchDimLight(sx, sy, 14, 150, 0.62);
      } else if (sv.sparkTimer < 8) {
        punchDimLight(sx, sy, 6, 70, 0.35);
      }
    });

    // 9e. Dim eerie glow at the open void doorway & ancient console once 5/5 servers are repaired
    if (state.exitUnlocked && state.exit) {
      punchDimLight(state.exit.x - camX, state.exit.y - camY, 16, 150, 0.42);
    }
    if (state.exitUnlocked && state.finalConsole) {
      const fc = state.finalConsole;
      const ratio = fc.progress / 100;
      const flick = 0.85 + Math.sin(state.tick * 0.14) * 0.1 + (Math.random() > 0.92 ? -0.3 : 0);
      punchDimLight(fc.x - camX, fc.y - 90 - camY, 40, 280 + ratio * 180, Math.min(0.92, (0.58 + ratio * 0.35) * flick));
    }

    ctx.drawImage(lightCanvas, 0, 0);

    // 9f. Minimal in-world contextual interaction hint (no HUD bars!)
    const near = !state.noteOpen && !state.escaped ? getNearestInteractable() : null;
    if (near && !state.player.repairingId && !state.player.repairingConsole) {
      let tag = '';
      if (near.type === 'server') tag = `[E] REPARAR (${Math.round(near.target.progress)}%)`;
      else if (near.type === 'note') tag = '[E] LEER NOTA';
      else if (near.type === 'console') tag = `[E] REPARAR (${Math.round(near.target.progress)}%)`;
      if (tag) {
        ctx.save();
        ctx.font = '11px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(4, 4, 6, 0.82)';
        const tw = ctx.measureText(tag).width + 18;
        ctx.fillRect(pxScr - tw / 2, pyScr - 88, tw, 24);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(pxScr - tw / 2, pyScr - 88, tw, 24);
        ctx.fillStyle = '#e5e7eb';
        ctx.fillText(tag, pxScr, pyScr - 72);
        ctx.restore();
      }
    }

    // 9g. Catastrophic Unrecognizable Glitch when caught by the Black Rectangle!
    if (state.caught) {
      const intensity = Math.min(1, state.caughtTick / 45);
      const slices = 18 + Math.floor(intensity * 42);
      for (let i = 0; i < slices; i++) {
        const sy = Math.floor(Math.random() * canvas.height);
        const sh = 4 + Math.floor(Math.random() * 44);
        const dx = Math.round((Math.random() - 0.5) * (120 + intensity * 380));
        ctx.drawImage(canvas, 0, sy, canvas.width, sh, dx, sy, canvas.width, sh);
      }
      // Scramble vertical blocks too so objects become completely unrecognizable
      for (let j = 0; j < 10 + Math.floor(intensity * 20); j++) {
        const bx = Math.floor(Math.random() * canvas.width);
        const by = Math.floor(Math.random() * canvas.height);
        const bw = 24 + Math.floor(Math.random() * 140);
        const bh = 16 + Math.floor(Math.random() * 90);
        const tx = Math.floor(Math.random() * canvas.width);
        const ty = Math.floor(Math.random() * canvas.height);
        ctx.drawImage(canvas, bx, by, bw, bh, tx, ty, bw, bh);
        if (Math.random() > 0.65) {
          ctx.fillStyle = Math.random() > 0.5 ? '#000000' : 'rgba(255,255,255,0.28)';
          ctx.fillRect(tx, ty, bw, bh);
        }
      }
      // Fade to black at the very end right before redirecting to ####
      if (state.caughtTick > 110) {
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, (state.caughtTick - 110) / 38)})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    // 9h. Post-5-Servers Corrupted Reality Glitch (escalates violently during ancient console repair!)
    if (state.exitUnlocked && !state.escaped) {
      const ratio = state.finalConsole ? state.finalConsole.progress / 100 : 0;
      const freq = Math.max(2, Math.round(9 - ratio * 7));
      if (state.tick % freq === 0 || Math.random() > (0.86 - ratio * 0.45)) {
        const slices = 3 + Math.floor(Math.random() * (5 + ratio * 12));
        for (let i = 0; i < slices; i++) {
          const sy = Math.floor(Math.random() * canvas.height);
          const sh = 6 + Math.floor(Math.random() * (28 + ratio * 30));
          const dx = Math.round((Math.random() - 0.5) * (42 + ratio * 90));
          ctx.drawImage(canvas, 0, sy, canvas.width, sh, dx, sy, canvas.width, sh);
        }
      }
      if (Math.random() > (0.97 - ratio * 0.08)) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.06 + ratio * 0.14})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }

    // 10. Skill Check (only for regular servers, never for final console)
    drawSkillCheckUI();
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    lightCanvas.width = canvas.width;
    lightCanvas.height = canvas.height;
    ctx.imageSmoothingEnabled = false;
  }

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && state.noteOpen) {
      closeMuteNote();
      return;
    }
    if (e.code === 'Space' && state.skillCheck.active) {
      e.preventDefault();
      triggerSkillCheckPress();
      return;
    }
    if (e.code === 'KeyE' && !state.keys.KeyE && !state.noteOpen) {
      const near = getNearestInteractable();
      if (near && near.type === 'note') {
        openMuteNote();
        return;
      }
      if (near && near.type === 'exit') {
        state.escaped = true;
        return;
      }
    }
    state.keys[e.code] = true;
  });

  window.addEventListener('keyup', (e) => {
    state.keys[e.code] = false;
  });

  document.getElementById('btn-close-note').addEventListener('click', closeMuteNote);

  // Mobile touch buttons
  document.querySelectorAll('[data-key]').forEach((btn) => {
    const code = btn.dataset.key;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (code === 'Space' && state.skillCheck.active) {
        triggerSkillCheckPress();
        return;
      }
      if (code === 'KeyE' && !state.noteOpen) {
        const near = getNearestInteractable();
        if (near && near.type === 'note') { openMuteNote(); return; }
        if (near && near.type === 'exit') { state.escaped = true; return; }
      }
      state.keys[code] = true;
    });
    const rel = () => { state.keys[code] = false; };
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointerleave', rel);
    btn.addEventListener('pointercancel', rel);
  });

  resize();
  loadAllAssets();
  requestAnimationFrame(loop);
})();
