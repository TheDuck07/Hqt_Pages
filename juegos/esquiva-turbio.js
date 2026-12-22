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
  const SHEET_NAMES = ['servers', 'roleo', 'mute_barric', 'awards_econ', 'general', 'musica'];

  const canvas = document.getElementById('turbio-canvas');
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  const lctx = lightCanvas.getContext('2d');

  const assets = {
    mapData: null,
    mapImg: null,
    sheets: {}, // { [name]: { img, frames: { [id]: frame } } }
    ready: false
  };

  const state = {
    scale: 1.8,
    worldW: 3600,
    worldH: 2025,
    walkRects: [],
    rooms: [],
    props: [],
    servers: [],
    exit: null,
    muteNote: null,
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
      repairingId: null
    },
    cam: { x: 0, y: 0 },
    keys: {},
    debugCollisions: false,
    noteOpen: false,
    repairedCount: 0,
    exitUnlocked: false,
    escaped: false,
    tick: 0,
    sparks: [],
    dust: [],
    skillCheck: {
      active: false,
      pos: 0,
      targetStart: 0.48,
      targetEnd: 0.64,
      speed: 0.011,
      cooldown: 160
    }
  };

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

    const [mapImg] = await Promise.all([
      loadImage(assets.mapData.mapImage),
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
    buildWorldFromData(assets.mapData);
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

    // 3. Check exit gate if unlocked
    if (state.exitUnlocked && state.exit) {
      const de = Math.hypot(p.x - state.exit.x, p.y - state.exit.y);
      if (de < 110) return { type: 'exit', target: state.exit };
    }

    return null;
  }

  function openMuteNote() {
    if (!state.muteNote) return;
    state.noteOpen = true;
    document.getElementById('mute-note-title').textContent = state.muteNote.title;
    document.getElementById('mute-note-body').textContent = state.muteNote.lines.join('\n\n');
    document.getElementById('mute-note-modal').hidden = false;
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

    if (state.noteOpen || state.escaped) return;

    const p = state.player;
    const near = getNearestInteractable();
    const holdingE = !!state.keys.KeyE;

    // Repairing server (slower: 20 seconds total!)
    if (holdingE && near && near.type === 'server') {
      const srv = near.target;
      p.repairingId = srv.id;
      p.moving = false;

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
          // Missed skill check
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
        state.repairedCount = state.servers.filter((s) => s.done).length;
        const req = (assets.mapData && assets.mapData.serversRequired) || 5;
        if (state.repairedCount >= req) state.exitUnlocked = true;
      }
    } else {
      p.repairingId = null;
      state.skillCheck.active = false;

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

    // Smooth camera follow
    const viewW = canvas.width;
    const viewH = canvas.height;
    const targetCamX = Math.max(0, Math.min(state.worldW - viewW, p.x - viewW / 2));
    const targetCamY = Math.max(0, Math.min(state.worldH - viewH, p.y - viewH / 2));
    state.cam.x += (targetCamX - state.cam.x) * 0.14;
    state.cam.y += (targetCamY - state.cam.y) * 0.14;
  }

  function drawPropSprite(sheetName, frameId, cx, footY, drawW, drawH, flipX = false, isFlat = false) {
    const sh = assets.sheets[sheetName];
    if (!sh || !sh.img) return;
    const fr = sh.frames[frameId];
    if (!fr) return;

    // Subtle glitch jitter ONLY after all 5 servers are completed!
    let gx = 0;
    if (state.exitUnlocked && Math.random() > 0.965) {
      gx = (Math.random() - 0.5) * 14;
    }

    // Soft grounded ambient-occlusion shadow tucked INSIDE the prop's contact base (no floating oval!)
    if (!isFlat) {
      const shY = footY - Math.max(4, drawH * 0.08);
      const shRx = drawW * 0.42;
      const shRy = Math.max(6, drawH * 0.11);
      ctx.save();
      ctx.translate(Math.round(cx + gx), Math.round(shY));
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
    ctx.translate(Math.round(cx + gx), Math.round(footY));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(
      sh.img,
      fr.x, fr.y, fr.w, fr.h,
      Math.round(-drawW / 2),
      Math.round(-drawH),
      drawW,
      drawH
    );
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

    // 3. Exit Gate visual
    if (state.exit) {
      const ex = state.exit;
      ctx.save();
      ctx.fillStyle = state.exitUnlocked ? 'rgba(255, 255, 255, 0.25)' : 'rgba(20, 20, 24, 0.85)';
      ctx.fillRect(ex.x - ex.w / 2, ex.y - ex.h / 2, ex.w, ex.h);
      ctx.strokeStyle = state.exitUnlocked ? '#ffffff' : '#52525b';
      ctx.lineWidth = 3;
      ctx.strokeRect(ex.x - ex.w / 2, ex.y - ex.h / 2, ex.w, ex.h);
      ctx.fillStyle = state.exitUnlocked ? '#ffffff' : '#71717a';
      ctx.font = '11px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(state.exitUnlocked ? 'SALIDA ABIERTA' : 'SALIDA BLOQUEADA', ex.x, ex.y + 4);
      ctx.restore();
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
    drawList.sort((a, b) => a.y - b.y);

    drawList.forEach((item) => {
      if (item.kind === 'prop') {
        const p = item.obj;
        drawPropSprite(p.sheet, p.frame, p.x, p.y, p.drawW, p.drawH, !!p.flipX);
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

    // 9e. Exit gate dim night beacon once 5/5 servers are repaired
    if (state.exitUnlocked && state.exit) {
      punchDimLight(state.exit.x - camX, state.exit.y - camY, 20, 210, 0.68);
    }

    ctx.drawImage(lightCanvas, 0, 0);

    // 9f. Minimal in-world contextual interaction hint (no HUD bars!)
    const near = !state.noteOpen && !state.escaped ? getNearestInteractable() : null;
    if (near && !state.player.repairingId) {
      let tag = '';
      if (near.type === 'server') tag = `[E] REPARAR (${Math.round(near.target.progress)}%)`;
      else if (near.type === 'note') tag = '[E] LEER NOTA';
      else if (near.type === 'exit') tag = '[E] ESCAPAR';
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

    // 9g. Post-5-Servers Corrupted Reality Glitch (ONLY active once all 5 servers are repaired!)
    if (state.exitUnlocked && !state.escaped) {
      if (state.tick % 9 === 0 || Math.random() > 0.86) {
        const slices = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < slices; i++) {
          const sy = Math.floor(Math.random() * canvas.height);
          const sh = 6 + Math.floor(Math.random() * 28);
          const dx = Math.round((Math.random() - 0.5) * 44);
          ctx.drawImage(canvas, 0, sy, canvas.width, sh, dx, sy, canvas.width, sh);
        }
      }
      if (Math.random() > 0.97) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }

    // 10. Skill Check (no minimap or HUD chrome)
    drawSkillCheckUI();

    if (state.escaped) {
      ctx.fillStyle = 'rgba(4, 4, 6, 0.86)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SERVIDORES RESTAURADOS', canvas.width / 2, canvas.height / 2 - 16);
      ctx.font = '12px "Press Start 2P", monospace';
      ctx.fillStyle = '#a1a1aa';
      ctx.fillText('ESCAPASTE DEL SERVIDOR ABANDONADO (PRUEBA COMPLETADA)', canvas.width / 2, canvas.height / 2 + 24);
    }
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
