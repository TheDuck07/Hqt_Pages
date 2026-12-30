/* =========================================================
   CS:HQT — KNIFE & ZEUS TACTICAL MELEE ARENA
   - 3v3 Terrorists vs Counter-Terrorists (Solo or Online MP)
   - Melee only: Knife + Zeus x27 + Molotov + Smoke + Flashbang
   - First to 13 rounds or 12-12 Draw (CS2 MR12 rules)
========================================================= */
(() => {
  'use strict';

  const canvas = document.getElementById('cs-arena-canvas');
  const ctx = canvas.getContext('2d');

  const WORLD_W = 1400;
  const WORLD_H = 920;
  const PLAYER_R = 17;

  // Tactical Dust2-inspired symmetrical arena obstacles
  const WALLS = [
    // Outer border
    { x: 0, y: 0, w: WORLD_W, h: 28, type: 'wall' },
    { x: 0, y: WORLD_H - 28, w: WORLD_W, h: 28, type: 'wall' },
    { x: 0, y: 0, w: 28, h: WORLD_H, type: 'wall' },
    { x: WORLD_W - 28, y: 0, w: 28, h: WORLD_H, type: 'wall' },
    // Mid double doors walls
    { x: 650, y: 120, w: 100, h: 210, type: 'wall' },
    { x: 650, y: 590, w: 100, h: 210, type: 'wall' },
    // Mid tactical crate
    { x: 668, y: 428, w: 64, h: 64, type: 'crate' },
    // T-side cover
    { x: 250, y: 190, w: 72, h: 160, type: 'wall' },
    { x: 250, y: 570, w: 72, h: 160, type: 'wall' },
    { x: 430, y: 360, w: 64, h: 64, type: 'crate' },
    { x: 430, y: 496, w: 64, h: 64, type: 'crate' },
    // CT-side cover
    { x: 1078, y: 190, w: 72, h: 160, type: 'wall' },
    { x: 1078, y: 570, w: 72, h: 160, type: 'wall' },
    { x: 906, y: 360, w: 64, h: 64, type: 'crate' },
    { x: 906, y: 496, w: 64, h: 64, type: 'crate' },
    // Top & bottom site boxes
    { x: 470, y: 110, w: 76, h: 52, type: 'crate' },
    { x: 854, y: 110, w: 76, h: 52, type: 'crate' },
    { x: 470, y: 758, w: 76, h: 52, type: 'crate' },
    { x: 854, y: 758, w: 76, h: 52, type: 'crate' }
  ];

  const T_SPAWNS = [{ x: 110, y: 340 }, { x: 110, y: 460 }, { x: 110, y: 580 }];
  const CT_SPAWNS = [{ x: 1290, y: 340 }, { x: 1290, y: 460 }, { x: 1290, y: 580 }];

  const PRICES = { zeus: 200, molotov: 400, smoke: 300, flash: 200, armor: 650 };

  function playSfx(name, vol = 0.5) {
    try {
      const a = new Audio(`../assets/effects/${encodeURIComponent(name)}`);
      a._hqtChannel = 'sfx';
      a.volume = vol;
      a.play().catch(() => {});
    } catch { /* ignore */ }
  }

  let matchState = 'menu'; // menu | buy | live | roundEnd | matchEnd
  let scoreT = 0;
  let scoreCT = 0;
  let roundNum = 1;
  let phaseTimer = 0;
  let chosenTeam = 'T';

  const units = [];
  const projectiles = []; // thrown molotov/smoke/flash
  const effects = [];     // fire zones, smoke clouds, slash arcs, zeus bolts
  let myUnit = null;

  const keys = { up: false, down: false, left: false, right: false };
  const mouse = { x: 0, y: 0, worldX: 700, worldY: 460 };

  /* ================= MULTIPLAYER (SUPABASE) ================= */
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  const myClientId = 'cs_' + Math.random().toString(36).slice(2, 9);
  let myUsername = 'Agente HQT';
  let mpChannel = null;
  let mpIsHost = false;
  const mpPeers = new Map();

  function renderMpRoster() {
    const box = document.getElementById('mp-roster');
    if (!box) return;
    const all = [{ name: `${myUsername} (Tú)`, team: chosenTeam }, ...[...mpPeers.values()]];
    box.innerHTML = all.map((p) => `<span style="background:#16202e; border:1px solid ${p.team === 'T' ? '#f59e0b' : '#38bdf8'}; padding:3px 10px;">[${p.team}] ${p.name}</span>`).join('');
  }

  function joinMpRoom(code, asHost) {
    if (!sb) return;
    if (mpChannel) { try { sb.removeChannel(mpChannel); } catch { /* ignore */ } }
    mpPeers.clear();
    mpIsHost = asHost;
    mpChannel = sb.channel(`hqt-csmelee-${code}`, { config: { broadcast: { self: false } } });
    mpChannel
      .on('broadcast', { event: 'hello' }, ({ payload }) => {
        if (!payload || payload.clientId === myClientId) return;
        mpPeers.set(payload.clientId, { name: payload.name, team: payload.team, state: null });
        renderMpRoster();
        mpChannel.send({ type: 'broadcast', event: 'roster', payload: { clientId: myClientId, name: myUsername, team: chosenTeam } });
      })
      .on('broadcast', { event: 'roster' }, ({ payload }) => {
        if (!payload || payload.clientId === myClientId) return;
        mpPeers.set(payload.clientId, { name: payload.name, team: payload.team, state: null });
        renderMpRoster();
      })
      .on('broadcast', { event: 'start_match' }, () => startMatch())
      .on('broadcast', { event: 'unit_state' }, ({ payload }) => {
        if (!payload || payload.clientId === myClientId) return;
        const p = mpPeers.get(payload.clientId);
        if (p) p.state = payload;
      })
      .subscribe((st) => {
        if (st === 'SUBSCRIBED') {
          document.getElementById('mp-status').textContent = `SALA ${code} CONECTADA · Comparte el código.`;
          document.getElementById('btn-mp-start').hidden = !mpIsHost;
          renderMpRoster();
          mpChannel.send({ type: 'broadcast', event: 'hello', payload: { clientId: myClientId, name: myUsername, team: chosenTeam } });
        }
      });
  }

  /* ================= COLLISION HELPERS ================= */
  function circleRectCollide(cx, cy, r, rect) {
    const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return (dx * dx + dy * dy) < (r * r);
  }

  function moveWithCollisions(u, dx, dy) {
    let nx = u.x + dx;
    let ny = u.y;
    let hitX = false;
    for (const w of WALLS) {
      if (circleRectCollide(nx, ny, PLAYER_R, w)) { hitX = true; break; }
    }
    if (!hitX) u.x = nx;

    ny = u.y + dy;
    let hitY = false;
    for (const w of WALLS) {
      if (circleRectCollide(u.x, ny, PLAYER_R, w)) { hitY = true; break; }
    }
    if (!hitY) u.y = ny;
  }

  function pointInWall(x, y) {
    for (const w of WALLS) {
      if (x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return true;
    }
    return false;
  }

  /* ================= KILLFEED & BANNERS ================= */
  function pushKillfeed(text) {
    const kf = document.getElementById('killfeed');
    const row = document.createElement('div');
    row.className = 'kf-row';
    row.textContent = text;
    kf.appendChild(row);
    setTimeout(() => row.remove(), 4200);
  }

  function showBanner(text, ms = 2200) {
    const el = document.getElementById('round-banner');
    el.textContent = text;
    el.hidden = false;
    if (ms > 0) setTimeout(() => { el.hidden = true; }, ms);
  }

  /* ================= MATCH & ROUND MANAGEMENT ================= */
  function createUnit({ id, name, team, isPlayer, isRemote, remoteId, spawn }) {
    return {
      id, name, team, isPlayer, isRemote, remoteId: remoteId || null,
      x: spawn.x, y: spawn.y,
      angle: team === 'T' ? 0 : Math.PI,
      hp: 100, armor: 0, money: 800,
      alive: true,
      slot: 'knife',
      inv: { zeus: 0, molotov: 0, smoke: 0, flash: 0 },
      atkCd: 0,
      flashTimer: 0,
      burnTick: 0,
      aiStrafe: (Math.random() < 0.5 ? 1 : -1)
    };
  }

  function startMatch() {
    scoreT = 0; scoreCT = 0; roundNum = 1;
    units.length = 0;

    // Build 3v3 squads
    const rosterT = [];
    const rosterCT = [];
    if (chosenTeam === 'T') rosterT.push({ id: myClientId, name: myUsername, isPlayer: true });
    else rosterCT.push({ id: myClientId, name: myUsername, isPlayer: true });

    mpPeers.forEach((p, cid) => {
      if (p.team === 'T' && rosterT.length < 3) rosterT.push({ id: cid, name: p.name, isRemote: true, remoteId: cid });
      else if (rosterCT.length < 3) rosterCT.push({ id: cid, name: p.name, isRemote: true, remoteId: cid });
    });

    const botNamesT = ['Viper', 'Phoenix', 'Kobra'];
    const botNamesCT = ['SAS-01', 'Ghost', 'Delta'];
    while (rosterT.length < 3) rosterT.push({ id: `botT_${rosterT.length}`, name: botNamesT[rosterT.length], isPlayer: false });
    while (rosterCT.length < 3) rosterCT.push({ id: `botCT_${rosterCT.length}`, name: botNamesCT[rosterCT.length], isPlayer: false });

    rosterT.forEach((r, i) => {
      const u = createUnit({ ...r, team: 'T', spawn: T_SPAWNS[i] });
      units.push(u);
      if (u.isPlayer) myUnit = u;
    });
    rosterCT.forEach((r, i) => {
      const u = createUnit({ ...r, team: 'CT', spawn: CT_SPAWNS[i] });
      units.push(u);
      if (u.isPlayer) myUnit = u;
    });

    document.getElementById('start-overlay').hidden = true;
    document.getElementById('end-overlay').hidden = true;
    document.getElementById('cs-hud').hidden = false;
    document.getElementById('mobile-pad').classList.add('is-live');

    startRound();
  }

  function startRound() {
    projectiles.length = 0;
    effects.length = 0;
    let ti = 0, cti = 0;
    units.forEach((u) => {
      const sp = u.team === 'T' ? T_SPAWNS[ti++ % 3] : CT_SPAWNS[cti++ % 3];
      u.x = sp.x; u.y = sp.y;
      u.angle = u.team === 'T' ? 0 : Math.PI;
      u.hp = 100;
      u.alive = true;
      u.flashTimer = 0;
      u.atkCd = 0;
      if (!u.isPlayer && !u.isRemote) {
        // AI auto-buy tactical gear
        if (u.money >= 200 && u.inv.zeus === 0 && Math.random() < 0.65) { u.money -= 200; u.inv.zeus = 1; }
        if (u.money >= 400 && u.inv.molotov === 0 && Math.random() < 0.5) { u.money -= 400; u.inv.molotov = 1; }
        if (u.money >= 300 && u.inv.smoke === 0 && Math.random() < 0.45) { u.money -= 300; u.inv.smoke = 1; }
        if (u.money >= 200 && u.inv.flash === 0 && Math.random() < 0.5) { u.money -= 200; u.inv.flash = 1; }
        if (u.money >= 650 && u.armor < 50) { u.money -= 650; u.armor = 100; }
      }
    });

    matchState = 'buy';
    phaseTimer = 5.0;
    showBanner(`RONDA ${roundNum} — FASE DE COMPRA [B]`, 2000);
    playSfx('seleccion.mp3', 0.45);
    updateHud();
  }

  function finishRound(winnerTeam) {
    if (matchState !== 'live') return;
    matchState = 'roundEnd';
    phaseTimer = 2.8;
    if (winnerTeam === 'T') scoreT += 1;
    else scoreCT += 1;

    units.forEach((u) => {
      u.money = Math.min(16000, u.money + (u.team === winnerTeam ? 3250 : 1900));
    });

    showBanner(winnerTeam === 'T' ? '☢️ TERRORISTAS GANAN LA RONDA' : '🛡️ ANTITERRORISTAS GANAN LA RONDA', 2500);
    playSfx(winnerTeam === myUnit.team ? 'Win_2.mp3' : 'Error.mp3', 0.5);
    updateHud();
  }

  function finishMatch() {
    matchState = 'matchEnd';
    document.getElementById('mobile-pad').classList.remove('is-live');
    document.getElementById('buy-modal').hidden = true;

    const isDraw = scoreT === 12 && scoreCT === 12;
    const myWon = !isDraw && ((myUnit.team === 'T' && scoreT >= 13) || (myUnit.team === 'CT' && scoreCT >= 13));
    const pts = isDraw ? 60 : (myWon ? 100 : 30);

    document.getElementById('end-title').textContent = isDraw ? '⚖️ EMPATE 12 - 12' : (myWon ? '🏆 ¡VICTORIA DEL ESCUADRÓN!' : '💀 DERROTA TÁCTICA');
    document.getElementById('end-score').textContent = `T ${scoreT}  —  ${scoreCT} CT`;
    document.getElementById('end-pts').textContent = `+${pts} PTS`;
    document.getElementById('end-overlay').hidden = false;

    if (window.HQTGameShell && typeof window.HQTGameShell.saveScore === 'function') {
      window.HQTGameShell.saveScore('cs_melee', pts).then((res) => {
        if (res && res.earned > 0) {
          document.getElementById('end-pts').textContent = res.multiplier > 1
            ? `+${res.earned} PTS GUARDADOS (⚡ ×${res.multiplier.toFixed(2)} M.P.C.)`
            : `+${res.earned} PTS GUARDADOS`;
        }
      }).catch(() => {});
    }
  }

  /* ================= COMBAT & UTILITY ================= */
  function applyDamage(attacker, victim, rawDmg, weaponLabel) {
    if (!victim.alive) return;
    let dmg = rawDmg;
    if (victim.armor > 0 && weaponLabel !== '⚡ ZEUS') {
      const absorbed = Math.min(victim.armor, Math.round(dmg * 0.45));
      victim.armor -= absorbed;
      dmg -= absorbed;
    }
    victim.hp = Math.max(0, victim.hp - dmg);
    if (victim.hp <= 0) {
      victim.alive = false;
      if (attacker) attacker.money = Math.min(16000, attacker.money + 300);
      pushKillfeed(`${attacker ? attacker.name : 'Fuego'} [${weaponLabel}] ${victim.name}`);
      playSfx('Explosion.mp3', 0.4);
    }
  }

  function performAttack(u) {
    if (!u.alive || u.atkCd > 0 || matchState !== 'live') return;

    if (u.slot === 'knife') {
      u.atkCd = 0.42;
      effects.push({ type: 'slash', x: u.x, y: u.y, angle: u.angle, life: 0.16, maxLife: 0.16, color: u.team === 'T' ? '#fbbf24' : '#38bdf8' });
      playSfx('seleccion.mp3', 0.35);
      units.forEach((other) => {
        if (!other.alive || other.team === u.team) return;
        const dx = other.x - u.x, dy = other.y - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 62) {
          let diff = Math.atan2(dy, dx) - u.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 1.1) {
            applyDamage(u, other, 45, '🔪 CUCHILLO');
          }
        }
      });
      return;
    }

    if (u.slot === 'zeus' && u.inv.zeus > 0) {
      u.inv.zeus -= 1;
      u.atkCd = 0.6;
      const range = 128;
      const ex = u.x + Math.cos(u.angle) * range;
      const ey = u.y + Math.sin(u.angle) * range;
      effects.push({ type: 'zeus', x1: u.x, y1: u.y, x2: ex, y2: ey, life: 0.25, maxLife: 0.25 });
      playSfx('Explosion.mp3', 0.55);
      units.forEach((other) => {
        if (!other.alive || other.team === u.team) return;
        const dx = other.x - u.x, dy = other.y - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist < range) {
          let diff = Math.atan2(dy, dx) - u.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 0.55) {
            applyDamage(u, other, 100, '⚡ ZEUS');
          }
        }
      });
      u.slot = 'knife';
      updateHud();
      return;
    }

    if ((u.slot === 'molotov' || u.slot === 'smoke' || u.slot === 'flash') && u.inv[u.slot] > 0) {
      const kind = u.slot;
      u.inv[kind] -= 1;
      u.atkCd = 0.5;
      projectiles.push({
        kind,
        owner: u,
        x: u.x + Math.cos(u.angle) * 20,
        y: u.y + Math.sin(u.angle) * 20,
        vx: Math.cos(u.angle) * 440,
        vy: Math.sin(u.angle) * 440,
        fuse: kind === 'flash' ? 0.65 : 0.75
      });
      u.slot = 'knife';
      updateHud();
    }
  }

  function detonateGrenade(p) {
    if (p.kind === 'molotov') {
      effects.push({ type: 'fire', owner: p.owner, x: p.x, y: p.y, r: 78, life: 5.5, maxLife: 5.5 });
      playSfx('Explosion.mp3', 0.45);
    } else if (p.kind === 'smoke') {
      effects.push({ type: 'smoke', x: p.x, y: p.y, r: 105, life: 7.5, maxLife: 7.5 });
      playSfx('Static.mp3', 0.35);
    } else if (p.kind === 'flash') {
      effects.push({ type: 'flash', x: p.x, y: p.y, r: 185, life: 0.35, maxLife: 0.35 });
      playSfx('aviso.mp3', 0.6);
      units.forEach((u) => {
        if (!u.alive) return;
        const d = Math.hypot(u.x - p.x, u.y - p.y);
        if (d < 210) u.flashTimer = Math.max(u.flashTimer, 2.6 * (1 - d / 240));
      });
    }
  }

  /* ================= BUY MENU & HUD ================= */
  function updateHud() {
    document.getElementById('hud-score-t').textContent = String(scoreT);
    document.getElementById('hud-score-ct').textContent = String(scoreCT);
    document.getElementById('hud-round-lbl').textContent = `RONDA ${roundNum}`;
    document.getElementById('hud-phase-lbl').textContent = matchState === 'buy' ? `COMPRA ${Math.ceil(phaseTimer)}s` : (matchState === 'live' ? 'EN COMBATE' : 'FIN RONDA');

    if (!myUnit) return;
    document.getElementById('hud-hp').textContent = String(Math.ceil(myUnit.hp));
    document.getElementById('hud-armor').textContent = String(Math.ceil(myUnit.armor));
    document.getElementById('hud-money').textContent = `$${myUnit.money}`;
    document.getElementById('buy-money-display').textContent = `$${myUnit.money}`;

    document.querySelectorAll('.slot-btn[data-slot]').forEach((btn) => {
      const s = btn.dataset.slot;
      btn.classList.toggle('is-active', myUnit.slot === s);
      const empty = s !== 'knife' && myUnit.inv[s] <= 0;
      btn.classList.toggle('is-empty', empty);
    });

    document.querySelectorAll('[data-buy]').forEach((btn) => {
      const item = btn.dataset.buy;
      const owned = item === 'armor' ? myUnit.armor >= 100 : myUnit.inv[item] > 0;
      btn.disabled = matchState !== 'buy' || owned || myUnit.money < PRICES[item];
    });
  }

  function toggleBuyMenu(force) {
    const modal = document.getElementById('buy-modal');
    if (typeof force === 'boolean') modal.hidden = !force;
    else modal.hidden = !modal.hidden;
    updateHud();
  }

  /* ================= UPDATE LOOP ================= */
  let lastMpSync = 0;
  function update(dt) {
    if (matchState === 'menu' || matchState === 'matchEnd') return;

    if (matchState === 'buy') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        matchState = 'live';
        toggleBuyMenu(false);
        showBanner('¡COMBATE! ELIMINA AL EQUIPO RIVAL', 1500);
        playSfx('aviso.mp3', 0.45);
      }
      updateHud();
      return;
    }

    if (matchState === 'roundEnd') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        if (scoreT >= 13 || scoreCT >= 13 || (scoreT === 12 && scoreCT === 12)) {
          finishMatch();
        } else {
          roundNum += 1;
          startRound();
        }
      }
      return;
    }

    // LIVE COMBAT
    units.forEach((u) => {
      if (!u.alive) return;
      if (u.atkCd > 0) u.atkCd -= dt;
      if (u.flashTimer > 0) u.flashTimer -= dt;

      if (u.isRemote) {
        const peer = mpPeers.get(u.remoteId);
        if (peer && peer.state) {
          u.x += (peer.state.x - u.x) * Math.min(1, dt * 12);
          u.y += (peer.state.y - u.y) * Math.min(1, dt * 12);
          u.angle = peer.state.angle;
        }
        return;
      }

      const spd = 215;
      if (u.isPlayer) {
        let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          moveWithCollisions(u, (mx / len) * spd * dt, (my / len) * spd * dt);
        }
        u.angle = Math.atan2(mouse.worldY - u.y, mouse.worldX - u.x);
      } else {
        // Tactical AI Bot
        if (u.flashTimer > 0.3) {
          u.angle += dt * 4.5;
          moveWithCollisions(u, Math.cos(u.angle) * spd * 0.4 * dt, Math.sin(u.angle) * spd * 0.4 * dt);
          return;
        }
        let target = null;
        let bestD = Infinity;
        for (const other of units) {
          if (!other.alive || other.team === u.team) continue;
          const d = Math.hypot(other.x - u.x, other.y - u.y);
          if (d < bestD) { bestD = d; target = other; }
        }
        if (target) {
          u.angle = Math.atan2(target.y - u.y, target.x - u.x);
          // Use grenades at medium range
          if (bestD > 160 && bestD < 340 && u.atkCd <= 0) {
            if (u.inv.flash > 0 && Math.random() < dt * 0.45) { u.slot = 'flash'; performAttack(u); }
            else if (u.inv.molotov > 0 && Math.random() < dt * 0.35) { u.slot = 'molotov'; performAttack(u); }
            else if (u.inv.smoke > 0 && Math.random() < dt * 0.25) { u.slot = 'smoke'; performAttack(u); }
          }
          // Equip Zeus at close range
          if (bestD < 115 && u.inv.zeus > 0) {
            u.slot = 'zeus';
            performAttack(u);
          } else if (bestD < 56) {
            u.slot = 'knife';
            performAttack(u);
          } else {
            const perp = u.angle + Math.PI / 2 * u.aiStrafe;
            const vx = Math.cos(u.angle) * 0.85 + Math.cos(perp) * 0.25;
            const vy = Math.sin(u.angle) * 0.85 + Math.sin(perp) * 0.25;
            moveWithCollisions(u, vx * spd * 0.88 * dt, vy * spd * 0.88 * dt);
          }
        }
      }
    });

    // Update projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.fuse -= dt;
      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      if (pointInWall(nx, p.y)) p.vx *= -0.55; else p.x = nx;
      if (pointInWall(p.x, ny)) p.vy *= -0.55; else p.y = ny;
      p.vx *= Math.pow(0.28, dt);
      p.vy *= Math.pow(0.28, dt);
      if (p.fuse <= 0) {
        detonateGrenade(p);
        projectiles.splice(i, 1);
      }
    }

    // Update effects (fire damage, smoke, flashes, slashes)
    for (let i = effects.length - 1; i >= 0; i--) {
      const ef = effects[i];
      ef.life -= dt;
      if (ef.type === 'fire') {
        units.forEach((u) => {
          if (!u.alive) return;
          if (Math.hypot(u.x - ef.x, u.y - ef.y) < ef.r) {
            u.burnTick += dt;
            if (u.burnTick >= 0.35) {
              u.burnTick = 0;
              applyDamage(ef.owner, u, 14, '🔥 MOLOTOV');
            }
          }
        });
      }
      if (ef.life <= 0) effects.splice(i, 1);
    }

    // Sync MP state
    if (mpChannel && myUnit && performance.now() - lastMpSync > 55) {
      lastMpSync = performance.now();
      mpChannel.send({ type: 'broadcast', event: 'unit_state', payload: { clientId: myClientId, x: myUnit.x, y: myUnit.y, angle: myUnit.angle } });
    }

    // Check round end
    const aliveT = units.filter((u) => u.team === 'T' && u.alive).length;
    const aliveCT = units.filter((u) => u.team === 'CT' && u.alive).length;
    if (aliveT === 0) finishRound('CT');
    else if (aliveCT === 0) finishRound('T');

    updateHud();
  }

  /* ================= RENDER ================= */
  function render() {
    const cw = (canvas.width = window.innerWidth);
    const ch = (canvas.height = window.innerHeight);
    ctx.imageSmoothingEnabled = false;

    const camX = myUnit ? myUnit.x : WORLD_W / 2;
    const camY = myUnit ? myUnit.y : WORLD_H / 2;

    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(Math.round(cw / 2 - camX), Math.round(ch / 2 - camY));

    // Dust2 sand tile floor
    ctx.fillStyle = '#c8b38a';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 2;
    for (let x = 0; x < WORLD_W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke(); }
    for (let y = 0; y < WORLD_H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke(); }

    // Spawn markers
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.fillRect(40, 290, 140, 340);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fillRect(WORLD_W - 180, 290, 140, 340);

    // Fire zones under players
    effects.forEach((ef) => {
      if (ef.type === 'fire') {
        const g = ctx.createRadialGradient(ef.x, ef.y, 10, ef.x, ef.y, ef.r);
        g.addColorStop(0, 'rgba(255, 230, 80, 0.85)');
        g.addColorStop(0.55, 'rgba(255, 90, 15, 0.72)');
        g.addColorStop(1, 'rgba(255, 40, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Walls & Crates
    WALLS.forEach((w) => {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(w.x + 6, w.y + 8, w.w, w.h);
      if (w.type === 'crate') {
        ctx.fillStyle = '#7c5b3b';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#3f2c1b';
        ctx.lineWidth = 3;
        ctx.strokeRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
      } else {
        ctx.fillStyle = '#5c5549';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#2e2a23';
        ctx.lineWidth = 3;
        ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
      }
    });

    // Units
    units.forEach((u) => {
      if (!u.alive) return;
      ctx.save();
      ctx.translate(u.x, u.y);
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 6, PLAYER_R, PLAYER_R * 0.65, 0, 0, Math.PI * 2); ctx.fill();
      // Body
      ctx.rotate(u.angle);
      ctx.fillStyle = u.team === 'T' ? '#f59e0b' : '#38bdf8';
      ctx.strokeStyle = u.isPlayer ? '#ffffff' : '#0f172a';
      ctx.lineWidth = u.isPlayer ? 3 : 2;
      ctx.beginPath(); ctx.arc(0, 0, PLAYER_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Weapon indicator
      ctx.fillStyle = u.slot === 'zeus' ? '#5ce1e6' : '#e2e8f0';
      ctx.fillRect(10, -3, 14, 6);
      ctx.restore();

      // Name & HP bar
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Share Tech Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(u.name, u.x, u.y - 24);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(u.x - 18, u.y - 21, 36, 4);
      ctx.fillStyle = u.hp > 40 ? '#4dff88' : '#ef4444';
      ctx.fillRect(u.x - 18, u.y - 21, 36 * (u.hp / 100), 4);
    });

    // Projectiles
    projectiles.forEach((p) => {
      ctx.fillStyle = p.kind === 'molotov' ? '#f97316' : (p.kind === 'smoke' ? '#cbd5e1' : '#fef08a');
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    });

    // Slash, Zeus, Smoke & Flashburst effects
    effects.forEach((ef) => {
      if (ef.type === 'slash') {
        ctx.save();
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 6;
        ctx.globalAlpha = ef.life / ef.maxLife;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 44, ef.angle - 0.9, ef.angle + 0.9);
        ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'zeus') {
        ctx.save();
        ctx.strokeStyle = '#5ce1e6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ef.x1, ef.y1);
        ctx.lineTo((ef.x1 + ef.x2) / 2 + (Math.random() - 0.5) * 18, (ef.y1 + ef.y2) / 2 + (Math.random() - 0.5) * 18);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'smoke') {
        const a = Math.min(0.92, ef.life / 1.5);
        ctx.fillStyle = `rgba(215, 224, 232, ${a.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.fill();
      } else if (ef.type === 'flash') {
        ctx.fillStyle = `rgba(255,255,255,${(ef.life / ef.maxLife).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.fill();
      }
    });

    ctx.restore();

    // Player Flashbang Blind Whiteout
    if (myUnit && myUnit.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, myUnit.flashTimer / 1.8).toFixed(2)})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  /* ================= INPUTS & UI EVENTS ================= */
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'Space' && myUnit) { e.preventDefault(); performAttack(myUnit); }
    if (e.code === 'KeyB' && matchState === 'buy') toggleBuyMenu();
    if (myUnit) {
      if (e.code === 'Digit1') { myUnit.slot = 'knife'; updateHud(); }
      if (e.code === 'Digit2' && myUnit.inv.zeus > 0) { myUnit.slot = 'zeus'; updateHud(); }
      if (e.code === 'Digit3' && myUnit.inv.molotov > 0) { myUnit.slot = 'molotov'; updateHud(); }
      if (e.code === 'Digit4' && myUnit.inv.smoke > 0) { myUnit.slot = 'smoke'; updateHud(); }
      if (e.code === 'Digit5' && myUnit.inv.flash > 0) { myUnit.slot = 'flash'; updateHud(); }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    const camX = myUnit ? myUnit.x : WORLD_W / 2;
    const camY = myUnit ? myUnit.y : WORLD_H / 2;
    mouse.worldX = e.clientX - window.innerWidth / 2 + camX;
    mouse.worldY = e.clientY - window.innerHeight / 2 + camY;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && myUnit && matchState === 'live') performAttack(myUnit);
  });

  document.querySelectorAll('.m-btn[data-dir]').forEach((btn) => {
    const d = btn.dataset.dir;
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[d] = true; });
    const off = (e) => { e.preventDefault(); keys[d] = false; };
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
  });
  document.getElementById('m-btn-attack').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (myUnit) performAttack(myUnit);
  });

  document.querySelectorAll('.slot-btn[data-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!myUnit) return;
      const s = btn.dataset.slot;
      if (s === 'knife' || myUnit.inv[s] > 0) { myUnit.slot = s; updateHud(); }
    });
  });

  document.getElementById('btn-open-buy').addEventListener('click', () => {
    if (matchState === 'buy') toggleBuyMenu();
  });
  document.getElementById('btn-close-buy').addEventListener('click', () => toggleBuyMenu(false));

  document.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!myUnit || matchState !== 'buy') return;
      const item = btn.dataset.buy;
      const price = PRICES[item];
      if (myUnit.money < price) return;
      if (item === 'armor') {
        if (myUnit.armor >= 100) return;
        myUnit.armor = 100;
      } else {
        if (myUnit.inv[item] > 0) return;
        myUnit.inv[item] = 1;
      }
      myUnit.money -= price;
      playSfx('seleccion.mp3', 0.45);
      updateHud();
    });
  });

  document.querySelectorAll('[data-pick-team]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chosenTeam = btn.dataset.pickTeam;
      document.querySelectorAll('[data-pick-team]').forEach((b) => b.classList.toggle('is-selected', b === btn));
      if (mpChannel) {
        mpChannel.send({ type: 'broadcast', event: 'roster', payload: { clientId: myClientId, name: myUsername, team: chosenTeam } });
        renderMpRoster();
      }
    });
  });

  document.getElementById('btn-play-solo').addEventListener('click', startMatch);
  document.getElementById('btn-rematch').addEventListener('click', startMatch);
  document.getElementById('btn-toggle-mp').addEventListener('click', () => {
    const b = document.getElementById('mp-box');
    b.hidden = !b.hidden;
  });
  document.getElementById('btn-mp-create').addEventListener('click', () => {
    const code = Math.random().toString(36).slice(2, 6).toUpperCase();
    document.getElementById('mp-code-input').value = code;
    joinMpRoom(code, true);
  });
  document.getElementById('btn-mp-join').addEventListener('click', () => {
    const code = document.getElementById('mp-code-input').value.trim().toUpperCase();
    if (code.length >= 2) joinMpRoom(code, false);
  });
  document.getElementById('btn-mp-start').addEventListener('click', () => {
    if (mpChannel && mpIsHost) {
      mpChannel.send({ type: 'broadcast', event: 'start_match', payload: {} });
      startMatch();
    }
  });

  // Boot & main loop
  (async () => {
    if (window.HQTGameShell && typeof window.HQTGameShell.initSession === 'function') {
      await window.HQTGameShell.initSession();
    }
    if (sb) {
      const { data } = await sb.auth.getSession();
      if (data && data.session) {
        const { data: prof } = await sb.from('profiles').select('username').eq('id', data.session.user.id).maybeSingle();
        if (prof && prof.username) myUsername = prof.username;
      }
    }
  })();

  let lastT = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    update(dt);
    render();
  }
  requestAnimationFrame(loop);
})();
