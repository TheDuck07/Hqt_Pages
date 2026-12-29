/* =========================================================
   HQT FNF WEB ENGINE — UNBEATABLE (SYNCED VIDEO BACKGROUND MODE)
   - Direct launch after 5-second controls title (no lobby menu)
   - Note-accurate HUD hide/show windows calculated from chart.json
   - Game Over: violent tab glitch -> CRT static + vacio.mp3 +
     "esto nunca debio pasar..." -> redirect to landing page
   - Victory: CRT static + win_ornot.mp3 -> random downloadable wallpaper
========================================================= */
'use strict';

(() => {
  const ASSET_BASE = '../assets/fnf-unbeatable';
  const EFFECTS_BASE = '../assets/effects';
  const W = 1280;
  const H = 720;

  const REWARD_WALLPAPERS = [
    {
      file: `${ASSET_BASE}/rewards/fondo-hqt-amongus.jpg`,
      downloadName: 'HQT-200Subs-AmongUs.jpg',
      label: 'FONDO #01 · AMONG US CON AMIGOS 5'
    },
    {
      file: `${ASSET_BASE}/rewards/fondo-hqt-plaza.jpg`,
      downloadName: 'HQT-200Subs-PlazaNevada.jpg',
      label: 'FONDO #02 · LA PLAZA NEVADA'
    },
    {
      file: `${ASSET_BASE}/rewards/fondo-hqt-minecraft.jpg`,
      downloadName: 'HQT-200Subs-ServerMinecraft.jpg',
      label: 'FONDO #03 · NOCHE EN EL SERVER'
    }
  ];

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
    noteSkins: {},
    icons: {},
    introSounds: {},
    ready: false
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
    videoEl: null,
    hideHudWindows: [],
    hideHud: false,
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
    activeOpponent: 'mrSYS',
    activeNoteSkin: 'default',
    curStep: 0,
    lastStep: -1,
    judgement: { text: '', color: '#FFD65A', timer: 0 }
  };

  let staticAnimId = null;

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
        h: Number(el.getAttribute('height')) || 0
      };
    });
    return frames;
  }

  async function loadNoteSkin(name, imgPath, xmlPath) {
    const [img, frames] = await Promise.all([loadImage(imgPath), loadSparrowXml(xmlPath)]);
    assets.noteSkins[name] = { img, frames };
  }

  async function preloadAll() {
    const [chartRes] = await Promise.all([
      fetch(`${ASSET_BASE}/chart.json`),
      loadNoteSkin('default', `${ASSET_BASE}/NOTE_assets.png`, `${ASSET_BASE}/NOTE_assets.xml`),
      loadNoteSkin('red', `${ASSET_BASE}/noteSkins/red.png`, `${ASSET_BASE}/noteSkins/red.xml`),
      loadNoteSkin('Pixel', `${ASSET_BASE}/noteSkins/Pixel.png`, `${ASSET_BASE}/noteSkins/Pixel.xml`),
      loadNoteSkin('redPixel', `${ASSET_BASE}/noteSkins/redPixel.png`, `${ASSET_BASE}/noteSkins/redPixel.xml`),
      loadNoteSkin('Walter', `${ASSET_BASE}/noteSkins/Walter.png`, `${ASSET_BASE}/noteSkins/Walter.xml`),
      loadImage(`${ASSET_BASE}/icons/icon-sys.png`).then((i) => { assets.icons.mrSYS = i; }),
      loadImage(`${ASSET_BASE}/icons/icon-bfcommercial.png`).then((i) => { assets.icons.bf = i; }),
      loadImage(`${ASSET_BASE}/icons/icon-hunt.png`).then((i) => { assets.icons.dog = i; }),
      loadImage(`${ASSET_BASE}/icons/icon-bowser.png`).then((i) => { assets.icons.bowser = i; })
    ]);
    assets.chart = await chartRes.json();
    assets.noteImg = assets.noteSkins.default.img;
    assets.noteFrames = assets.noteSkins.default.frames;

    ['intro3', 'intro2', 'intro1', 'introGo'].forEach((k) => {
      const a = new Audio(`${ASSET_BASE}/sounds/${k}.ogg`);
      a.preload = 'auto';
      assets.introSounds[k] = a;
    });

    const vid = document.getElementById('fnf-bg-video');
    if (vid) {
      vid.src = `${ASSET_BASE}/gameplay-bg.mp4`;
      vid.muted = true;
      vid.load();
    }

    assets.ready = true;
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
        if (rawLane < 0 || rawLane > 7) return;
        const isPlayer = mustHit ? (rawLane < 4) : (rawLane >= 4);
        const lane = rawLane % 4;
        out.push({
          time,
          lane,
          isPlayer,
          sustain,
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

  // Exact note-driven HUD hide windows:
  // Arrows ALWAYS reappear at least 1,500ms BEFORE the next note hits!
  function buildHideHudWindows(notes) {
    const LEAD_IN_MS = 1500;
    const windows = [];
    if (!notes || !notes.length) return windows;

    // 1. Opening intro cutscene before first note
    const firstTime = notes[0].time;
    if (firstTime > LEAD_IN_MS + 400) {
      windows.push({ start: 0, end: firstTime - LEAD_IN_MS });
    }

    // 2. Final phase transition cutscene (long silence > 9s in second half of song)
    for (let i = 1; i < notes.length; i++) {
      const prevEnd = notes[i - 1].time + (notes[i - 1].sustain || 0);
      const nextTime = notes[i].time;
      const gap = nextTime - prevEnd;
      if (prevEnd > 180000 && gap >= 9000) {
        const winStart = prevEnd + 650;
        const winEnd = nextTime - LEAD_IN_MS;
        if (winEnd > winStart + 500) {
          windows.push({ start: winStart, end: winEnd });
        }
      }
    }

    // 3. Outro after the very last note finishes
    const lastNote = notes[notes.length - 1];
    const lastEnd = lastNote.time + (lastNote.sustain || 0);
    windows.push({ start: lastEnd + 1100, end: 99999999 });

    return windows;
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
    if (state.videoEl) {
      try { state.videoEl.pause(); state.videoEl.currentTime = 0; } catch { /* ignore */ }
    }
  }

  function playEffect(fileName, vol = 0.72) {
    if (window.HQTGameShell && window.HQTGameShell.isMuted()) return null;
    try {
      const a = new Audio(`${EFFECTS_BASE}/${encodeURIComponent(fileName)}`);
      a.volume = Math.max(0, Math.min(1, vol));
      a.play().catch(() => {});
      return a;
    } catch {
      return null;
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

  function startStaticNoise() {
    const canvas = document.getElementById('fnf-static-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const sw = (canvas.width = 240);
    const sh = (canvas.height = 150);
    const img = ctx.createImageData(sw, sh);
    const buf = new Uint32Array(img.data.buffer);
    let tick = 0;

    if (staticAnimId) cancelAnimationFrame(staticAnimId);
    function step() {
      tick += 1;
      if (tick % 2 === 0) {
        for (let i = 0; i < buf.length; i++) {
          const v = (Math.random() * 255) | 0;
          buf[i] = (255 << 24) | (v << 16) | (v << 8) | v;
        }
        ctx.putImageData(img, 0, 0);
      }
      staticAnimId = requestAnimationFrame(step);
    }
    staticAnimId = requestAnimationFrame(step);
  }

  function launchMediaWithAutoplayFallback() {
    if (!state.inst) return;
    const playPromise = state.inst.play();
    if (state.voices) state.voices.play().catch(() => {});
    if (state.videoEl) {
      state.videoEl.currentTime = 0;
      state.videoEl.play().catch(() => {});
    }

    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser blocked unmuted autoplay without a click on this document
        const gate = document.getElementById('fnf-autoplay-gate');
        if (!gate) return;
        state.playing = false;
        if (state.voices) state.voices.pause();
        if (state.videoEl) state.videoEl.pause();
        gate.hidden = false;

        const resumeNow = () => {
          gate.hidden = true;
          window.removeEventListener('keydown', resumeNow);
          gate.removeEventListener('pointerdown', resumeNow);
          state.playing = true;
          if (state.inst) { state.inst.currentTime = 0; state.inst.play().catch(() => {}); }
          if (state.voices) { state.voices.currentTime = 0; state.voices.play().catch(() => {}); }
          if (state.videoEl) { state.videoEl.currentTime = 0; state.videoEl.play().catch(() => {}); }
        };
        window.addEventListener('keydown', resumeNow, { once: true });
        gate.addEventListener('pointerdown', resumeNow, { once: true });
      });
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
    state.activeOpponent = 'mrSYS';
    state.activeNoteSkin = 'default';
    state.curStep = 0;
    state.lastStep = -1;
    state.hideHudWindows = buildHideHudWindows(state.notes);
    state.hideHud = false;
    state.judgement = { text: '', color: '#FFD65A', timer: 0 };

    const muted = window.HQTGameShell && window.HQTGameShell.isMuted();
    state.inst = new Audio(`${ASSET_BASE}/Inst.ogg`);
    state.voices = new Audio(`${ASSET_BASE}/voices.ogg`);
    state.inst.preload = 'auto';
    state.voices.preload = 'auto';
    state.inst.volume = muted ? 0 : 0.75;
    state.voices.volume = muted ? 0 : 0.88;

    state.videoEl = document.getElementById('fnf-bg-video');
    if (state.videoEl) {
      if (!state.videoEl.src.includes('gameplay-bg.mp4')) {
        state.videoEl.src = `${ASSET_BASE}/gameplay-bg.mp4`;
      }
      state.videoEl.muted = true;
      state.videoEl.pause();
      state.videoEl.currentTime = 0;
    }

    state.inst.addEventListener('ended', () => {
      if (state.playing && !state.finished) finishSong(true);
    });

    const splash = document.getElementById('fnf-controls-splash');
    if (splash) splash.hidden = true;
    document.getElementById('fnf-stage-wrap').hidden = false;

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
        launchMediaWithAutoplayFallback();
      }
    }, beatMs);
  }

  function triggerLoseSequence() {
    const overlay = document.getElementById('fnf-ending-overlay');
    const loseView = document.getElementById('fnf-lose-view');
    const winView = document.getElementById('fnf-win-view');
    if (winView) winView.hidden = true;

    // 1. Violent tab glitch + glitch audio
    document.body.classList.add('is-fnf-glitching');
    document.title = 'EЯR0R // N0 D3B10 P4S4R';
    playEffect('glitch.mp3', 0.65);

    if (overlay) {
      overlay.classList.remove('is-calm-static');
      overlay.hidden = false;
      startStaticNoise();
    }

    // 2. After glitch burst, play vacio.mp3 + static + "esto nunca debio pasar..."
    setTimeout(() => {
      document.body.classList.remove('is-fnf-glitching');
      document.title = 'esto nunca debio pasar...';
      if (loseView) loseView.hidden = false;

      const vacioAudio = playEffect('vacio.mp3', 0.85);
      let redirected = false;
      const goHome = () => {
        if (redirected) return;
        redirected = true;
        window.location.href = '../tematica-2.html';
      };

      if (vacioAudio) {
        vacioAudio.addEventListener('ended', () => setTimeout(goHome, 700));
      }
      // Guarantee redirect back to landing page even if audio is muted or long
      setTimeout(goHome, 5500);
    }, 900);
  }

  const FC_REWARD = {
    file: `${ASSET_BASE}/rewards/fondo-hqt-fc-100.jpg`,
    downloadName: 'HQT-100-Perfecto-Legendario.jpg',
    label: 'RECOMPENSA 100% SIN FALLOS · PANTALLAS HQT',
    video: `${ASSET_BASE}/rewards/frase.mp4`
  };

  async function savePerfectFCUnlock() {
    try {
      localStorage.setItem('hqt_fnf_fc_unlocked', '1');
      // Clear noticed flag only if not previously unlocked so Isla shows the celebration modal!
      if (!localStorage.getItem('hqt_fnf_fc_noticed')) {
        localStorage.setItem('hqt_fnf_fc_pending_notice', '1');
      }
    } catch { /* ignore */ }

    try {
      const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
      if (!sb) return;
      const { data: sess } = await sb.auth.getSession();
      const user = sess && sess.session ? sess.session.user : null;
      if (!user) return;
      const { data: prof } = await sb.from('profiles').select('best_scores').eq('id', user.id).maybeSingle();
      const nextBest = { ...((prof && prof.best_scores) || {}), fnf_fc: 1 };
      await sb.from('profiles').update({ best_scores: nextBest }).eq('id', user.id);
    } catch { /* ignore */ }
  }

  function wireDownloadButton(dlBtn, fileUrl, downloadName) {
    if (!dlBtn) return;
    dlBtn.href = fileUrl;
    dlBtn.setAttribute('download', downloadName);
    dlBtn.onclick = async (e) => {
      e.preventDefault();
      try {
        const res = await fetch(fileUrl);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = downloadName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } catch {
        window.open(fileUrl, '_blank');
      }
    };
  }

  async function unlockEgg200() {
    try {
      const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
      if (sb && window.HQTPrestige) {
        const { data: sess } = await sb.auth.getSession();
        const user = sess && sess.session ? sess.session.user : null;
        const res = await window.HQTPrestige.claimEggDiscovery(sb, user, null, 'egg-200');
        if (res && res.firstTime) {
          window.HQTPrestige.showEggAchievementToast('egg-200');
        }
        return;
      }
      if (sb) {
        const { data: sess } = await sb.auth.getSession();
        const user = sess && sess.session ? sess.session.user : null;
        if (user) {
          const { data: prof } = await sb.from('profiles').select('found_eggs').eq('id', user.id).maybeSingle();
          const existing = Array.isArray(prof && prof.found_eggs) ? prof.found_eggs : [];
          if (!existing.includes('egg-200')) {
            await sb.from('profiles').update({ found_eggs: [...existing, 'egg-200'] }).eq('id', user.id);
          }
          return;
        }
      }
    } catch { /* ignore */ }

    try {
      const key = 'estaciones_navidad_local_v5';
      const prefs = JSON.parse(localStorage.getItem(key) || '{}');
      const guestEggs = Array.isArray(prefs.guestEggs) ? prefs.guestEggs : [];
      if (!guestEggs.includes('egg-200')) {
        guestEggs.push('egg-200');
        prefs.guestEggs = guestEggs;
        localStorage.setItem(key, JSON.stringify(prefs));
        if (window.HQTPrestige) window.HQTPrestige.showEggAchievementToast('egg-200');
      }
    } catch { /* ignore */ }
  }

  function triggerPerfectFCSequence(acc, normalizedScore) {
    const overlay = document.getElementById('fnf-ending-overlay');
    const loseView = document.getElementById('fnf-lose-view');
    const winView = document.getElementById('fnf-win-view');
    const fcVidWrap = document.getElementById('fnf-fc-video-wrap');
    const fcVid = document.getElementById('fnf-fc-video');
    const skipBtn = document.getElementById('btn-fc-skip');
    if (loseView) loseView.hidden = true;
    if (winView) winView.hidden = true;

    unlockEgg200();
    savePerfectFCUnlock();
    if (window.HQTGameShell && typeof window.HQTGameShell.saveScore === 'function') {
      window.HQTGameShell.saveScore('fnf', normalizedScore).catch(() => {});
    }

    if (overlay) {
      overlay.classList.remove('is-calm-static');
      overlay.hidden = false;
      startStaticNoise();
    }

    let revealed = false;
    const showFcRewardCard = () => {
      if (revealed) return;
      revealed = true;
      if (fcVid) {
        try { fcVid.pause(); } catch { /* ignore */ }
      }
      if (fcVidWrap) fcVidWrap.hidden = true;
      if (overlay) overlay.classList.add('is-calm-static');

      const kickerEl = document.getElementById('fnf-win-kicker');
      const titleEl = document.getElementById('fnf-win-title');
      const statsEl = document.getElementById('fnf-win-stats');
      const bonusEl = document.getElementById('fnf-fc-bonus-banner');
      const imgEl = document.getElementById('fnf-reward-img');
      const capEl = document.getElementById('fnf-reward-caption');
      const dlBtn = document.getElementById('btn-download-reward');

      if (kickerEl) kickerEl.textContent = '★ 100% PERFECTO · 0 FALLOS · FULL COMBO ★';
      if (titleEl) titleEl.textContent = '¡IMPOSIBLE COMPLETADO!';
      if (statsEl) statsEl.textContent = `PRECISIÓN: ${acc}% · COMBO MÁX: ${state.maxCombo} · 0 MISSES · +${normalizedScore} PTS`;
      if (bonusEl) bonusEl.hidden = false;
      if (imgEl) imgEl.src = FC_REWARD.file;
      if (capEl) capEl.textContent = FC_REWARD.label;
      if (dlBtn) {
        dlBtn.textContent = '⬇ DESCARGAR IMAGEN 100%';
        wireDownloadButton(dlBtn, FC_REWARD.file, FC_REWARD.downloadName);
      }
      if (winView) winView.hidden = false;
    };

    if (fcVid && fcVidWrap) {
      fcVidWrap.hidden = false;
      fcVid.src = FC_REWARD.video;
      fcVid.muted = !!(window.HQTGameShell && window.HQTGameShell.isMuted());
      fcVid.currentTime = 0;
      fcVid.onended = showFcRewardCard;
      fcVid.onerror = showFcRewardCard;
      if (skipBtn) skipBtn.onclick = showFcRewardCard;
      fcVid.play().catch(() => {
        // Fallback: try muted if browser blocks unmuted video
        fcVid.muted = true;
        fcVid.play().catch(showFcRewardCard);
      });
    } else {
      showFcRewardCard();
    }
  }

  function triggerWinSequence(acc, normalizedScore) {
    const overlay = document.getElementById('fnf-ending-overlay');
    const loseView = document.getElementById('fnf-lose-view');
    const winView = document.getElementById('fnf-win-view');
    const bonusEl = document.getElementById('fnf-fc-bonus-banner');
    if (loseView) loseView.hidden = true;
    if (bonusEl) bonusEl.hidden = true;

    // Unlock Easter Egg #2 ("200") ONLY upon completing the FNF song
    unlockEgg200();

    // Save score silently in Supabase/localStorage
    if (window.HQTGameShell && typeof window.HQTGameShell.saveScore === 'function') {
      window.HQTGameShell.saveScore('fnf', normalizedScore).catch(() => {});
    }

    // 1. Static + win_ornot.mp3
    playEffect('win_ornot.mp3', 0.85);
    if (overlay) {
      overlay.classList.remove('is-calm-static');
      overlay.hidden = false;
      startStaticNoise();
    }

    // 2. Reveal random downloadable background wallpaper
    const pick = REWARD_WALLPAPERS[Math.floor(Math.random() * REWARD_WALLPAPERS.length)];
    const imgEl = document.getElementById('fnf-reward-img');
    const capEl = document.getElementById('fnf-reward-caption');
    const statsEl = document.getElementById('fnf-win-stats');
    const dlBtn = document.getElementById('btn-download-reward');

    if (imgEl) imgEl.src = pick.file;
    if (capEl) capEl.textContent = `${pick.label} · ESPECIAL 100 SUBS`;
    if (statsEl) {
      statsEl.textContent = `PRECISIÓN: ${acc}% · COMBO MÁX: ${state.maxCombo} · MISSES: ${state.misses} · +${normalizedScore} PTS`;
    }
    wireDownloadButton(dlBtn, pick.file, pick.downloadName);

    setTimeout(() => {
      if (overlay) overlay.classList.add('is-calm-static');
      if (winView) winView.hidden = false;
    }, 2000);
  }

  function finishSong(won) {
    if (state.finished) return;
    state.finished = true;
    state.playing = false;
    stopAudio();

    const acc = state.hits + state.misses > 0
      ? Math.round((state.ratingSum / (state.hits + state.misses)) * 100)
      : 100;
    const normalizedScore = won
      ? Math.max(40, Math.min(100, Math.round(30 + acc * 0.7)))
      : 10;

    if (won && state.misses === 0) {
      triggerPerfectFCSequence(acc, normalizedScore);
    } else if (won) {
      triggerWinSequence(acc, normalizedScore);
    } else {
      triggerLoseSequence();
    }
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
        state.voices.volume = 0.88;
      }
    }
  }

  function updateGame() {
    if (!state.playing) return;

    const beatMs = 60000 / state.bpm;
    if (state.countdownPhase > 0) {
      state.songTimeMs = -beatMs * 4 + (performance.now() - state.countdownStart);
      state.hideHud = false;
    } else if (state.inst) {
      const masterSec = state.inst.currentTime;
      state.songTimeMs = masterSec * 1000;

      if (state.voices && !state.voices.paused && Math.abs(state.voices.currentTime - masterSec) > 0.045) {
        state.voices.currentTime = masterSec;
      }
      if (state.videoEl && state.videoEl.readyState >= 1) {
        if (state.videoEl.paused && !state.inst.paused) state.videoEl.play().catch(() => {});
        const drift = state.videoEl.currentTime - masterSec;
        if (Math.abs(drift) > 0.09) {
          state.videoEl.currentTime = masterSec;
        }
      }
      state.hideHud = state.hideHudWindows.some((w) => state.songTimeMs >= w.start && state.songTimeMs <= w.end);
    }

    const t = state.songTimeMs;
    const stepMs = beatMs / 4;
    state.curStep = Math.max(0, Math.floor(t / stepMs));

    // Dynamic NoteSkin switches matching YOUCANNOTBEATUS.lua
    if (state.curStep !== state.lastStep && state.curStep >= 0) {
      for (let st = Math.max(0, state.lastStep + 1); st <= state.curStep; st++) {
        if ([448, 512, 704, 1279, 1331, 1408, 1776, 1891, 1968, 2160, 2780, 3424].includes(st)) state.activeNoteSkin = 'red';
        else if (st === 880) state.activeNoteSkin = 'Pixel';
        else if (st === 1290) state.activeNoteSkin = 'redPixel';
        else if ([1952, 2032, 2256, 2784].includes(st)) state.activeNoteSkin = 'Walter';
        else if ([64, 1152, 1435, 1840].includes(st)) state.activeNoteSkin = 'default';
      }
      state.lastStep = state.curStep;
    }

    // Active opponent icon on healthbar
    if (state.curStep < 868) state.activeOpponent = 'mrSYS';
    else if (state.curStep < 1472) state.activeOpponent = 'dog';
    else if (state.curStep < 2184) state.activeOpponent = 'bowser';
    else state.activeOpponent = 'mrSYS';

    for (let i = 0; i < 4; i++) {
      if (state.playerConfirm[i] > 0) state.playerConfirm[i] -= 1;
      if (state.oppConfirm[i] > 0) state.oppConfirm[i] -= 1;
    }
    if (state.judgement.timer > 0) state.judgement.timer -= 1;

    // Process notes (opponent auto-hit, botplay, player misses & sustains)
    for (let i = 0; i < state.notes.length; i++) {
      const n = state.notes[i];
      if (!n.isPlayer) {
        if (!n.hit && t >= n.time) {
          n.hit = true;
          state.oppConfirm[n.lane] = 10;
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
            state.playerConfirm[n.lane] = 4;
            state.health = Math.min(2.0, state.health + 0.002);
          }
        }
      }
    }
  }

  function drawNoteFrame(ctx, name, cx, cy, size) {
    const skin = assets.noteSkins[state.activeNoteSkin] || assets.noteSkins.default;
    const img = (skin && skin.img) || assets.noteImg;
    const frames = (skin && skin.frames) || assets.noteFrames;
    const fr = frames[name] || assets.noteFrames[name];
    if (!img || !fr) return false;
    const isPixelSkin = state.activeNoteSkin === 'Pixel' || state.activeNoteSkin === 'redPixel';
    const baseRef = isPixelSkin ? Math.max(fr.w, fr.h) : 160;
    const scale = size / Math.max(1, baseRef);
    const dw = fr.w * scale;
    const dh = fr.h * scale;
    ctx.save();
    if (isPixelSkin) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, fr.x, fr.y, fr.w, fr.h, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
    return true;
  }

  function render(ctx) {
    ctx.clearRect(0, 0, W, H);

    // 1. Full-screen 0ms-synced recorded Psych Engine gameplay video
    if (state.videoEl && state.videoEl.readyState >= 2) {
      ctx.drawImage(state.videoEl, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#07040a';
      ctx.fillRect(0, 0, W, H);
    }

    // Countdown overlay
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

    if (state.hideHud) return;

    const beatPulse = Math.max(0, 1 - ((state.songTimeMs % (60000 / state.bpm)) / (60000 / state.bpm)));

    // 2. Strumlines (Opponent left, Player right)
    const strumY = cfg.downscroll ? 575 : 108;
    const dirMult = cfg.downscroll ? -1 : 1;
    const noteSize = 94;
    const spacing = 104;
    const oppStartX = 108;
    const plyStartX = 760;

    ctx.fillStyle = 'rgba(5, 4, 10, 0.28)';
    ctx.fillRect(plyStartX - 58, 0, spacing * 4 + 16, H);

    for (let l = 0; l < 4; l++) {
      const dir = LANE_DIRS[l];
      const ox = oppStartX + l * spacing;
      const px = plyStartX + l * spacing;

      const oppFrame = state.oppConfirm[l] > 0 ? `${dir} confirm0000` : `arrow${dir.toUpperCase()}0000`;
      if (!drawNoteFrame(ctx, oppFrame, ox, strumY, noteSize)) {
        ctx.strokeStyle = LANE_HEX[l]; ctx.strokeRect(ox - 34, strumY - 34, 68, 68);
      }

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

    // 5. Health Bar + BPM Icons + Score HUD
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
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#050308';
    const hudLine = `SCORE: ${state.score}  |  MISSES: ${state.misses}  |  PRECISIÓN: ${acc}%  |  COMBO: ${state.combo}  |  ${mm}:${ss} / 05:36`;
    ctx.strokeText(hudLine, W / 2, cfg.downscroll ? 30 : 704);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(hudLine, W / 2, cfg.downscroll ? 30 : 704);
  }

  function loop() {
    if (state.playing) {
      updateGame();
      const canvas = document.getElementById('fnf-canvas');
      if (canvas) render(canvas.getContext('2d'));
    }
    requestAnimationFrame(loop);
  }

  function runFiveSecondSplashAndStart() {
    const statusEl = document.getElementById('fnf-load-status');
    const barEl = document.getElementById('fnf-splash-bar');
    const TOTAL_MS = 5000;
    const startedAt = performance.now();

    const timer = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const remainingMs = Math.max(0, TOTAL_MS - elapsed);
      const secLeft = Math.ceil(remainingMs / 1000);
      if (barEl) barEl.style.width = `${Math.max(0, (remainingMs / TOTAL_MS) * 100)}%`;

      if (remainingMs > 0) {
        if (statusEl) statusEl.textContent = `COMENZANDO EN ${secLeft}...`;
      } else if (!assets.ready) {
        if (statusEl) statusEl.textContent = 'SINCRONIZANDO SEÑAL...';
      } else {
        clearInterval(timer);
        startSong();
      }
    }, 80);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (window.HQTGameShell) await window.HQTGameShell.initSession();

    // Start preloading and 5-second controls intro immediately (no menu)
    preloadAll().catch((err) => {
      const statusEl = document.getElementById('fnf-load-status');
      if (statusEl) statusEl.textContent = `ERROR: ${err.message}`;
    });
    runFiveSecondSplashAndStart();

    document.getElementById('btn-fnf-mute').addEventListener('click', () => {
      const next = !window.HQTGameShell.isMuted();
      window.HQTGameShell.setMuted(next);
      document.getElementById('btn-fnf-mute').textContent = next ? 'AUDIO: OFF' : 'AUDIO: ON';
      if (state.inst) state.inst.volume = next ? 0 : 0.75;
      if (state.voices) state.voices.volume = next ? 0 : 0.88;
    });

    window.addEventListener('keydown', (e) => {
      if (!state.playing) return;
      if (e.code === 'Escape') {
        state.playing = false;
        stopAudio();
        window.location.href = '../tematica-2.html';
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
