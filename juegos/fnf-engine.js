/* =========================================================
   HQT FNF WEB ENGINE — PSYCH ENGINE CHART PLAYER
   Dedicated Single-Song Build: UNBEATABLE (VIP)
   - Reads official Psych Engine chart.json + NOTE_assets.xml
   - Synced Inst.ogg + voices.ogg with beat-bumping stage & icons
   - Compact Web Character Atlases (Mr. SYS, Duck Hunt Dog, Bowser, BF)
   - PC (Arrows / DFJK / ASWD) + Mobile 4-Lane Touch Pads
========================================================= */
'use strict';

(() => {
  const ASSET_BASE = '../assets/fnf-unbeatable';
  const W = 1280;
  const H = 720;

  const LANE_DIRS = ['left', 'down', 'up', 'right'];
  const LANE_COLORS = ['purple', 'blue', 'green', 'red'];
  const LANE_HEX = ['#c24b99', '#00ffff', '#12fa05', '#f9393f'];
  const KEY_TO_LANE = {
    ArrowLeft: 0, KeyD: 0, KeyA: 0,
    ArrowDown: 1, KeyF: 1, KeyS: 1,
    ArrowUp: 2, KeyJ: 2, KeyW: 2,
    ArrowRight: 3, KeyK: 3
  };

  const assets = {
    chart: null,
    noteImg: null,
    noteFrames: {},
    chars: {},
    icons: {},
    introSounds: {}
  };

  const cfg = {
    downscroll: false,
    botplay: false
  };

  const state = {
    playing: false,
    finished: false,
    countdownPhase: 0,
    countdownStart: 0,
    songTimeMs: 0,
    bpm: 148,
    scrollSpeed: 2.9,
    notes: [],
    sections: [],
    inst: null,
    voices: null,
    score: 0,
    combo: 0,
    maxCombo: 0,
    misses: 0,
    hits: 0,
    ratingSum: 0,
    health: 1.0, // 0..2
    heldLanes: [false, false, false, false],
    playerConfirm: [0, 0, 0, 0],
    oppConfirm: [0, 0, 0, 0],
    playerPose: { anim: 'idle', timer: 0 },
    oppPose: { anim: 'idle', timer: 0 },
    activeOpponent: 'mrSYS',
    camTarget: 0, // -1 opp, +1 bf
    camX: 0,
    camZoom: 1,
    lastBeat: -1,
    judgement: { text: '', color: '#FFD65A', timer: 0 }
  };

  function loadImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function loadSparrowXml(url) {
    const res = await fetch(url);
    const txt = await res.text();
    const doc = new DOMParser().parseFromString(txt, 'application/xml');
    const frames = {};
    doc.querySelectorAll('SubTexture').forEach((el) => {
      const name = el.getAttribute('name');
      frames[name] = {
        x: Number(el.getAttribute('x')) || 0,
        y: Number(el.getAttribute('y')) || 0,
        w: Number(el.getAttribute('width')) || 0,
        h: Number(el.getAttribute('height')) || 0,
        fx: Number(el.getAttribute('frameX')) || 0,
        fy: Number(el.getAttribute('frameY')) || 0
      };
    });
    return frames;
  }

  async function loadCharacter(id) {
    const [img, atlasRes] = await Promise.all([
      loadImage(`${ASSET_BASE}/chars/${id}.png`),
      fetch(`${ASSET_BASE}/chars/${id}.atlas.json`)
    ]);
    const atlas = atlasRes.ok ? await atlasRes.json() : null;
    assets.chars[id] = { img, atlas };
  }

  async function preloadAll() {
    const statusEl = document.getElementById('fnf-load-status');
    const startBtn = document.getElementById('btn-fnf-start');
    try {
      statusEl.textContent = 'CARGANDO CHART Y NOTE_ASSETS...';
      const [chartRes, noteImg, noteFrames] = await Promise.all([
        fetch(`${ASSET_BASE}/chart.json`),
        loadImage(`${ASSET_BASE}/NOTE_assets.png`),
        loadSparrowXml(`${ASSET_BASE}/NOTE_assets.xml`)
      ]);
      assets.chart = await chartRes.json();
      assets.noteImg = noteImg;
      assets.noteFrames = noteFrames;

      statusEl.textContent = 'CARGANDO PERSONAJES (MR. SYS, DOG, BOWSER, BF)...';
      await Promise.all([
        loadCharacter('mrSYS'),
        loadCharacter('bf'),
        loadCharacter('dog'),
        loadCharacter('bowser'),
        loadImage(`${ASSET_BASE}/icons/icon-sys.png`).then((i) => { assets.icons.mrSYS = i; }),
        loadImage(`${ASSET_BASE}/icons/icon-bfcommercial.png`).then((i) => { assets.icons.bf = i; }),
        loadImage(`${ASSET_BASE}/icons/icon-hunt.png`).then((i) => { assets.icons.dog = i; }),
        loadImage(`${ASSET_BASE}/icons/icon-bowser.png`).then((i) => { assets.icons.bowser = i; })
      ]);

      ['intro3', 'intro2', 'intro1', 'introGo'].forEach((k) => {
        const a = new Audio(`${ASSET_BASE}/sounds/${k}.ogg`);
        a.preload = 'auto';
        assets.introSounds[k] = a;
      });

      const song = assets.chart.song;
      statusEl.textContent = `✓ LISTO · ${song.song.toUpperCase()} (${song.bpm} BPM) · PRESIONA JUGAR`;
      startBtn.disabled = false;
    } catch (err) {
      console.error(err);
      statusEl.textContent = `ERROR CARGANDO ASSETS: ${err.message}`;
    }
  }

  function buildNotesFromChart() {
    const song = assets.chart.song;
    state.bpm = Number(song.bpm) || 148;
    state.scrollSpeed = Number(song.speed) || 2.9;
    state.sections = song.notes || [];

    const out = [];
    state.sections.forEach((sec, secIdx) => {
      const mustHit = !!sec.mustHitSection;
      (sec.sectionNotes || []).forEach((n) => {
        const time = Number(n[0]);
        const rawLane = Number(n[1]);
        const sustain = Number(n[2]) || 0;
        const noteType = n[3] || '';
        if (rawLane < 0 || rawLane > 7) return;
        const isPlayer = mustHit ? (rawLane < 4) : (rawLane >= 4);
        const lane = rawLane % 4;
        out.push({
          time,
          lane,
          isPlayer,
          sustain,
          noteType,
          secIdx,
          hit: false,
          missed: false,
          holdActive: false,
          holdDone: false
        });
      });
    });
    out.sort((a, b) => a.time - b.time);
    state.notes = out;
  }

  function stopAudio() {
    if (state.inst) {
      try { state.inst.pause(); state.inst.src = ''; } catch { /* ignore */ }
      state.inst = null;
    }
    if (state.voices) {
      try { state.voices.pause(); state.voices.src = ''; } catch { /* ignore */ }
      state.voices = null;
    }
  }

  function playIntroSound(key) {
    if (window.HQTGameShell && window.HQTGameShell.isMuted()) return;
    const a = assets.introSounds[key];
    if (a) {
      a.currentTime = 0;
      a.volume = 0.55;
      a.play().catch(() => {});
    }
  }

  function startSong() {
    stopAudio();
    buildNotesFromChart();

    state.playing = true;
    state.finished = false;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.misses = 0;
    state.hits = 0;
    state.ratingSum = 0;
    state.health = 1.0;
    state.heldLanes = [false, false, false, false];
    state.playerConfirm = [0, 0, 0, 0];
    state.oppConfirm = [0, 0, 0, 0];
    state.playerPose = { anim: 'idle', timer: 0 };
    state.oppPose = { anim: 'idle', timer: 0 };
    state.activeOpponent = 'mrSYS';
    state.lastBeat = -1;
    state.judgement = { text: '', color: '#FFD65A', timer: 0 };

    const muted = window.HQTGameShell && window.HQTGameShell.isMuted();
    state.inst = new Audio(`${ASSET_BASE}/Inst.ogg`);
    state.voices = new Audio(`${ASSET_BASE}/voices.ogg`);
    state.inst.preload = 'auto';
    state.voices.preload = 'auto';
    state.inst.volume = muted ? 0 : 0.72;
    state.voices.volume = muted ? 0 : 0.85;

    state.inst.addEventListener('ended', () => {
      if (state.playing && !state.finished) finishSong(true);
    });

    document.getElementById('fnf-lobby').hidden = true;
    document.getElementById('fnf-stage-wrap').hidden = false;

    // 3-2-1-GO countdown synced to BPM
    const beatMs = 60000 / state.bpm;
    state.countdownPhase = 4;
    state.songTimeMs = -beatMs * 4;
    state.countdownStart = performance.now();
    playIntroSound('intro3');

    let step = 0;
    const cdTimer = setInterval(() => {
      if (!state.playing) { clearInterval(cdTimer); return; }
      step += 1;
      if (step === 1) { state.countdownPhase = 3; playIntroSound('intro2'); }
      else if (step === 2) { state.countdownPhase = 2; playIntroSound('intro1'); }
      else if (step === 3) { state.countdownPhase = 1; playIntroSound('introGo'); }
      else {
        clearInterval(cdTimer);
        state.countdownPhase = 0;
        if (state.inst) state.inst.play().catch(() => {});
        if (state.voices) state.voices.play().catch(() => {});
      }
    }, beatMs);
  }

  function finishSong(won) {
    state.finished = true;
    state.playing = false;
    stopAudio();

    const acc = state.hits + state.misses > 0
      ? Math.round((state.ratingSum / (state.hits + state.misses)) * 100)
      : 0;
    const normalizedScore = won
      ? Math.max(35, Math.min(100, Math.round(30 + acc * 0.7)))
      : Math.max(10, Math.min(45, Math.round(10 + (state.hits / 40))));

    const stage = document.getElementById('arcade-stage');
    window.HQTGameShell.renderFinishScreen({
      stage,
      statusEl: null,
      gameKey: 'fnf',
      score: normalizedScore,
      outcome: won ? 'win' : 'lose',
      message: won
        ? `¡VENCISTE UNBEATABLE! Precisión: ${acc}% · Combo Máx: ${state.maxCombo} · Misses: ${state.misses}`
        : `WE ARE NINTENDO — YOU CANNOT BEAT US. Precisión: ${acc}% · Misses: ${state.misses}`,
      onReplay: () => window.location.reload()
    });
  }

  function triggerPlayerLane(lane) {
    if (!state.playing || state.countdownPhase > 0) return;
    const t = state.songTimeMs;
    const HIT_WINDOW = 165;

    let bestNote = null;
    let bestDiff = Infinity;
    for (let i = 0; i < state.notes.length; i++) {
      const n = state.notes[i];
      if (!n.isPlayer || n.hit || n.missed) continue;
      const diff = Math.abs(n.time - t);
      if (n.time - t > HIT_WINDOW) break;
      if (n.lane === lane && diff <= HIT_WINDOW && diff < bestDiff) {
        bestDiff = diff;
        bestNote = n;
      }
    }

    if (bestNote) {
      bestNote.hit = true;
      if (bestNote.sustain > 0) bestNote.holdActive = true;
      state.playerConfirm[lane] = 10;
      state.playerPose = { anim: LANE_DIRS[lane], timer: 24 };
      state.hits += 1;
      state.combo += 1;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;

      let judge = 'SICK!!', col = '#5CE1E6', pts = 350, weight = 1.0, hpGain = 0.045;
      if (bestDiff > 125) { judge = 'SHIT'; col = '#EA5252'; pts = 50; weight = 0.35; hpGain = 0.01; }
      else if (bestDiff > 85) { judge = 'BAD'; col = '#FF9D23'; pts = 100; weight = 0.65; hpGain = 0.02; }
      else if (bestDiff > 45) { judge = 'GOOD!'; col = '#4DFF88'; pts = 200; weight = 0.85; hpGain = 0.032; }

      state.score += pts;
      state.ratingSum += weight;
      state.health = Math.min(2.0, state.health + hpGain);
      state.judgement = { text: `${judge} ${state.combo > 2 ? state.combo + 'x' : ''}`, color: col, timer: 28 };
      if (state.voices && !(window.HQTGameShell && window.HQTGameShell.isMuted())) {
        state.voices.volume = 0.85;
      }
    }
  }

  function updateGame() {
    if (!state.playing) return;

    const beatMs = 60000 / state.bpm;
    if (state.countdownPhase > 0) {
      state.songTimeMs = -beatMs * 4 + (performance.now() - state.countdownStart);
    } else if (state.inst) {
      state.songTimeMs = state.inst.currentTime * 1000;
      if (state.voices && !state.voices.paused && Math.abs(state.voices.currentTime - state.inst.currentTime) > 0.05) {
        state.voices.currentTime = state.inst.currentTime;
      }
    }

    const t = state.songTimeMs;

    // Beat pulse & phase character switching (Mr. SYS -> Duck Hunt Dog -> Bowser -> Mr. SYS)
    const curBeat = Math.floor(t / beatMs);
    if (curBeat > state.lastBeat && curBeat >= 0) {
      state.lastBeat = curBeat;
      if (curBeat % 4 === 0) state.camZoom = 1.045;
    }
    state.camZoom += (1 - state.camZoom) * 0.1;

    if (t < 95000) state.activeOpponent = 'mrSYS';
    else if (t < 175000) state.activeOpponent = 'dog';
    else if (t < 255000) state.activeOpponent = 'bowser';
    else state.activeOpponent = 'mrSYS';

    // Camera target from current section
    const secIdx = Math.max(0, Math.min(state.sections.length - 1, Math.floor(t / (beatMs * 4))));
    const sec = state.sections[secIdx];
    state.camTarget = sec && sec.mustHitSection ? 1 : -1;
    state.camX += (state.camTarget * 45 - state.camX) * 0.08;

    // Update timers
    for (let i = 0; i < 4; i++) {
      if (state.playerConfirm[i] > 0) state.playerConfirm[i] -= 1;
      if (state.oppConfirm[i] > 0) state.oppConfirm[i] -= 1;
    }
    if (state.playerPose.timer > 0) {
      state.playerPose.timer -= 1;
      if (state.playerPose.timer <= 0) state.playerPose.anim = 'idle';
    }
    if (state.oppPose.timer > 0) {
      state.oppPose.timer -= 1;
      if (state.oppPose.timer <= 0) state.oppPose.anim = 'idle';
    }
    if (state.judgement.timer > 0) state.judgement.timer -= 1;

    // Process notes (opponent auto-hit, botplay, player misses & sustains)
    for (let i = 0; i < state.notes.length; i++) {
      const n = state.notes[i];
      if (!n.isPlayer) {
        if (!n.hit && t >= n.time) {
          n.hit = true;
          state.oppConfirm[n.lane] = 10;
          state.oppPose = { anim: LANE_DIRS[n.lane], timer: 24 };
          if (state.health > 0.28) state.health -= 0.012;
        }
      } else {
        if (cfg.botplay && !n.hit && t >= n.time) {
          triggerPlayerLane(n.lane);
        }
        if (!n.hit && !n.missed && t - n.time > 175) {
          n.missed = true;
          state.misses += 1;
          state.combo = 0;
          state.health = Math.max(0, state.health - 0.11);
          state.judgement = { text: 'MISS', color: '#EA5252', timer: 26 };
          if (state.voices) state.voices.volume = 0.15;
          if (!cfg.botplay && state.health <= 0) {
            finishSong(false);
            return;
          }
        }
        if (n.holdActive && !n.holdDone) {
          if (t >= n.time + n.sustain) {
            n.holdDone = true;
            n.holdActive = false;
          } else if (cfg.botplay || state.heldLanes[n.lane]) {
            state.playerPose = { anim: LANE_DIRS[n.lane], timer: 10 };
            state.playerConfirm[n.lane] = 4;
            state.health = Math.min(2.0, state.health + 0.002);
          }
        }
      }
    }
  }

  function drawCharacter(ctx, charId, pose, cx, footY, flipX) {
    const c = assets.chars[charId];
    if (!c || !c.img || !c.atlas || !c.atlas.animations) return;
    const frames = c.atlas.animations[pose.anim] || c.atlas.animations.idle;
    if (!frames || !frames.length) return;
    const fIdx = Math.floor(performance.now() / 110) % frames.length;
    const fr = frames[fIdx];
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(c.img, fr.x, fr.y, fr.w, fr.h, -Math.round(fr.w / 2), -fr.h, fr.w, fr.h);
    ctx.restore();
  }

  function drawNoteFrame(ctx, name, cx, cy, size) {
    const fr = assets.noteFrames[name];
    if (!assets.noteImg || !fr) return false;
    const scale = size / 160;
    const dw = fr.w * scale;
    const dh = fr.h * scale;
    ctx.drawImage(assets.noteImg, fr.x, fr.y, fr.w, fr.h, cx - dw / 2, cy - dh / 2, dw, dh);
    return true;
  }

  function render(ctx) {
    ctx.clearRect(0, 0, W, H);

    // 1. WE ARE NINTENDO Retro Crimson Commercial Stage
    const beatPulse = Math.max(0, 1 - ((state.songTimeMs % (60000 / state.bpm)) / (60000 / state.bpm)));
    const bgGrad = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, W * 0.65);
    bgGrad.addColorStop(0, `rgba(${130 + Math.round(beatPulse * 45)}, 14, 24, 1)`);
    bgGrad.addColorStop(0.65, '#1a060b');
    bgGrad.addColorStop(1, '#050206');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Perspective neon retro grid floor
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(state.camZoom, state.camZoom);
    ctx.translate(-W / 2 - state.camX, -H / 2);

    ctx.strokeStyle = 'rgba(255, 70, 90, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 460; y <= H; y += 34) {
      ctx.beginPath(); ctx.moveTo(-100, y); ctx.lineTo(W + 100, y); ctx.stroke();
    }
    for (let x = -100; x <= W + 100; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, 460); ctx.lineTo(W / 2 + (x - W / 2) * 1.9, H + 40); ctx.stroke();
    }

    // Giant watermark text behind characters
    ctx.font = '900 84px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 214, 90, ${(0.08 + beatPulse * 0.08).toFixed(2)})`;
    ctx.fillText('YOU CANNOT BEAT US', W / 2, 230);

    // Draw Opponent & Boyfriend
    drawCharacter(ctx, state.activeOpponent, state.oppPose, 310, 565, false);
    drawCharacter(ctx, 'bf', state.playerPose, 970, 565, false);
    ctx.restore();

    // 2. Strumlines (Opponent left, Player right)
    const strumY = cfg.downscroll ? 575 : 112;
    const dirMult = cfg.downscroll ? -1 : 1;
    const noteSize = 94;
    const spacing = 104;
    const oppStartX = 108;
    const plyStartX = 760;

    // Dark backing behind player lanes for crisp readability
    ctx.fillStyle = 'rgba(5, 4, 10, 0.42)';
    ctx.fillRect(plyStartX - 60, 0, spacing * 4 + 20, H);

    for (let l = 0; l < 4; l++) {
      const dir = LANE_DIRS[l];
      const ox = oppStartX + l * spacing;
      const px = plyStartX + l * spacing;

      // Opponent receptor
      const oppFrame = state.oppConfirm[l] > 0 ? `${dir} confirm0000` : `arrow${dir.toUpperCase()}0000`;
      if (!drawNoteFrame(ctx, oppFrame, ox, strumY, noteSize)) {
        ctx.strokeStyle = LANE_HEX[l]; ctx.strokeRect(ox - 34, strumY - 34, 68, 68);
      }

      // Player receptor
      const plyFrame = state.playerConfirm[l] > 0
        ? `${dir} confirm0000`
        : (state.heldLanes[l] ? `${dir} press0000` : `arrow${dir.toUpperCase()}0000`);
      if (!drawNoteFrame(ctx, plyFrame, px, strumY, noteSize)) {
        ctx.strokeStyle = LANE_HEX[l]; ctx.strokeRect(px - 34, strumY - 34, 68, 68);
      }
    }

    // 3. Scrolling Notes & Sustains
    const pxPerMs = 0.45 * state.scrollSpeed;
    const t = state.songTimeMs;

    for (let i = 0; i < state.notes.length; i++) {
      const n = state.notes[i];
      if (n.hit && !n.holdActive) continue;
      if (n.missed && t - n.time > 350) continue;

      const dt = n.time - t;
      if (dt > 1900) break;
      if (dt + n.sustain < -300) continue;

      const cx = (n.isPlayer ? plyStartX : oppStartX) + n.lane * spacing;
      const headY = strumY + dt * pxPerMs * dirMult;

      // Sustain tail
      if (n.sustain > 0) {
        const tailLen = n.sustain * pxPerMs;
        const startY = n.holdActive ? strumY : headY;
        const endY = headY + tailLen * dirMult;
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = LANE_HEX[n.lane];
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, startY);
        ctx.lineTo(cx, endY);
        ctx.stroke();
        ctx.restore();
      }

      // Note head
      if (!n.hit) {
        const colName = LANE_COLORS[n.lane];
        if (!drawNoteFrame(ctx, `${colName}0000`, cx, headY, noteSize)) {
          ctx.fillStyle = LANE_HEX[n.lane];
          ctx.beginPath(); ctx.arc(cx, headY, 34, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // 4. Judgement Popup
    if (state.judgement.timer > 0) {
      ctx.save();
      ctx.font = '900 44px "Barlow Condensed", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#050308';
      ctx.fillText(state.judgement.text, W / 2 + 3, H * 0.44 + 3);
      ctx.fillStyle = state.judgement.color;
      ctx.fillText(state.judgement.text, W / 2, H * 0.44);
      ctx.restore();
    }

    // 5. Countdown Overlay
    if (state.countdownPhase > 0) {
      const labels = ['', 'GO!!', '1', '2', '3'];
      ctx.save();
      ctx.font = '900 110px "Barlow Condensed", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#050308';
      ctx.fillText(labels[state.countdownPhase], W / 2 + 5, H / 2 + 5);
      ctx.fillStyle = state.countdownPhase === 1 ? '#4DFF88' : '#FFD65A';
      ctx.fillText(labels[state.countdownPhase], W / 2, H / 2);
      ctx.restore();
    }

    // 6. Health Bar + Character Icons + Score HUD
    const barY = cfg.downscroll ? 54 : 654;
    const barW = 540;
    const barX = (W - barW) / 2;
    const hpRatio = Math.max(0, Math.min(1, state.health / 2));

    ctx.fillStyle = '#050308';
    ctx.fillRect(barX - 4, barY - 4, barW + 8, 22);
    ctx.fillStyle = '#EA5252';
    ctx.fillRect(barX, barY, barW * (1 - hpRatio), 14);
    ctx.fillStyle = '#4DFF88';
    ctx.fillRect(barX + barW * (1 - hpRatio), barY, barW * hpRatio, 14);

    // Icons at health divider
    const divX = barX + barW * (1 - hpRatio);
    const iconScale = 1 + beatPulse * 0.1;
    const oppIcon = assets.icons[state.activeOpponent];
    const bfIcon = assets.icons.bf;
    if (oppIcon) {
      const iw = oppIcon.width >= 200 ? oppIcon.width / 2 : oppIcon.width;
      const ih = oppIcon.height;
      const sz = 68 * iconScale;
      ctx.drawImage(oppIcon, 0, 0, iw, ih, divX - sz + 4, barY - sz / 2 + 6, sz, sz);
    }
    if (bfIcon) {
      const iw = bfIcon.width >= 200 ? bfIcon.width / 2 : bfIcon.width;
      const ih = bfIcon.height;
      const sz = 68 * iconScale;
      ctx.save();
      ctx.translate(divX + sz / 2, barY + 6);
      ctx.scale(-1, 1);
      ctx.drawImage(bfIcon, 0, 0, iw, ih, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    const total = state.hits + state.misses;
    const acc = total > 0 ? ((state.ratingSum / total) * 100).toFixed(1) : '100.0';
    const curSec = Math.max(0, Math.floor(t / 1000));
    const mm = String(Math.floor(curSec / 60)).padStart(2, '0');
    const ss = String(curSec % 60).padStart(2, '0');

    ctx.font = '700 16px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      `SCORE: ${state.score}  |  MISSES: ${state.misses}  |  PRECISIÓN: ${acc}%  |  COMBO: ${state.combo}  |  ${mm}:${ss} / 05:36${cfg.botplay ? '  [BOTPLAY]' : ''}`,
      W / 2,
      cfg.downscroll ? 30 : 704
    );
  }

  function loop() {
    if (state.playing) {
      updateGame();
      const canvas = document.getElementById('fnf-canvas');
      if (canvas) render(canvas.getContext('2d'));
    }
    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (window.HQTGameShell) await window.HQTGameShell.initSession();
    preloadAll();

    const upBtn = document.getElementById('btn-scroll-up');
    const dnBtn = document.getElementById('btn-scroll-down');
    const botBtn = document.getElementById('btn-botplay');

    upBtn.addEventListener('click', () => {
      cfg.downscroll = false;
      upBtn.classList.add('is-active');
      dnBtn.classList.remove('is-active');
    });
    dnBtn.addEventListener('click', () => {
      cfg.downscroll = true;
      dnBtn.classList.add('is-active');
      upBtn.classList.remove('is-active');
    });
    botBtn.addEventListener('click', () => {
      cfg.botplay = !cfg.botplay;
      botBtn.classList.toggle('is-active', cfg.botplay);
      botBtn.textContent = cfg.botplay ? 'BOTPLAY: ON' : 'BOTPLAY: OFF';
    });

    document.getElementById('btn-fnf-mute').addEventListener('click', () => {
      const next = !window.HQTGameShell.isMuted();
      window.HQTGameShell.setMuted(next);
      document.getElementById('btn-fnf-mute').textContent = next ? 'AUDIO: OFF' : 'AUDIO: ON';
      if (state.inst) state.inst.volume = next ? 0 : 0.72;
      if (state.voices) state.voices.volume = next ? 0 : 0.85;
    });

    document.getElementById('btn-fnf-start').addEventListener('click', startSong);

    window.addEventListener('keydown', (e) => {
      if (!state.playing) return;
      if (e.code === 'Escape') {
        state.playing = false;
        stopAudio();
        document.getElementById('fnf-stage-wrap').hidden = true;
        document.getElementById('fnf-lobby').hidden = false;
        return;
      }
      const lane = KEY_TO_LANE[e.code];
      if (lane !== undefined) {
        e.preventDefault();
        if (!state.heldLanes[lane]) {
          state.heldLanes[lane] = true;
          triggerPlayerLane(lane);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const lane = KEY_TO_LANE[e.code];
      if (lane !== undefined) state.heldLanes[lane] = false;
    });

    // Mobile 4-lane touch pads
    document.querySelectorAll('.fnf-lane-pad').forEach((pad) => {
      const lane = Number(pad.dataset.lane);
      pad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        pad.classList.add('is-held');
        state.heldLanes[lane] = true;
        triggerPlayerLane(lane);
      });
      const rel = () => {
        pad.classList.remove('is-held');
        state.heldLanes[lane] = false;
      };
      pad.addEventListener('pointerup', rel);
      pad.addEventListener('pointerleave', rel);
      pad.addEventListener('pointercancel', rel);
    });

    requestAnimationFrame(loop);
  });
})();
