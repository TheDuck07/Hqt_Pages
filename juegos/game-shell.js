/* =========================================================
   HQT ARCADE — SHARED SUPABASE SCORE & AUDIO HELPER
========================================================= */
'use strict';

window.HQTGameShell = (() => {
  const GAMES_MAINTENANCE_MODE = false;
  const LOCKED_GAME_PAGES = [
    'rapidos', 'isla', 'adivina', 'esquiva.html', 'encuentra',
    'hqt-kart', 'cs-melee', 'casino-pato'
  ];

  (function enforceGamesMaintenance() {
    if (!GAMES_MAINTENANCE_MODE) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === '1' || params.get('admin') === '1') return;
    const path = String(window.location.pathname || '').toLowerCase();
    const isLocked = LOCKED_GAME_PAGES.some((slug) => path.includes(slug));
    if (!isLocked) return;

    const mountLock = () => {
      if (document.getElementById('hqt-games-lock')) return;
      const overlay = document.createElement('div');
      overlay.id = 'hqt-games-lock';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:radial-gradient(circle at top,#1f2937,#090d14 70%);color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;font-family:"Space Grotesk",system-ui,sans-serif;';
      overlay.innerHTML = `
        <div style="font-size:3rem;">🔧</div>
        <h1 style="font-size:clamp(1.6rem,4vw,2.4rem);letter-spacing:0.06em;color:#ffd65a;margin:0;">MINIJUEGOS EN MANTENIMIENTO</h1>
        <p style="max-width:460px;color:#cbd5e1;font-size:0.98rem;line-height:1.5;margin:0;">Los juegos están desactivados temporalmente mientras mejoramos la Temática #2. ¡Volverán muy pronto!</p>
        <a href="../index.html" style="margin-top:8px;padding:12px 26px;background:#ffd65a;color:#0f172a;font-weight:800;text-decoration:none;border-radius:8px;letter-spacing:0.05em;">← VOLVER A NAVIDAD</a>
      `;
      document.body.appendChild(overlay);
    };
    if (document.body) mountLock();
    else document.addEventListener('DOMContentLoaded', mountLock);
  })();

  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v6';
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  let authUser = null;
  let userProfile = null;
  let audioCtx = null;
  let bgmAudio = null;
  let currentBgmName = '';
  let pendingBgm = null;
  let audioMuted = false;
  let activeSfxList = [];

  function stopAllSfx() {
    activeSfxList.forEach((a) => {
      try {
        a.pause();
        a.currentTime = 0;
      } catch { /* ignore */ }
    });
    activeSfxList = [];
  }

  function isMuted() {
    return audioMuted;
  }

  function updateAudioButton() {
    const btn = document.getElementById('arcade-audio-toggle');
    if (!btn) return;
    btn.textContent = audioMuted ? 'AUDIO: OFF' : 'AUDIO: ON';
    btn.style.opacity = audioMuted ? '0.65' : '1';
  }

  function setMuted(flag) {
    audioMuted = !!flag;
    if (bgmAudio) {
      bgmAudio.muted = audioMuted;
      if (!audioMuted && bgmAudio.paused && currentBgmName) {
        bgmAudio.play().catch(() => {});
      }
    }
    updateAudioButton();
  }

  function playSfx(filename, vol = 0.55) {
    if (audioMuted || !filename) return null;
    try {
      const a = new Audio(`../assets/effects/${encodeURIComponent(filename)}`);
      a.volume = Math.max(0, Math.min(1, vol));
      activeSfxList.push(a);
      a.addEventListener('ended', () => {
        activeSfxList = activeSfxList.filter((x) => x !== a);
      });
      a.play().catch(() => {});
      return a;
    } catch {
      return null;
    }
  }

  function playBgm(filename, vol = 0.34, loop = true) {
    if (!filename) return;
    if (bgmAudio && currentBgmName === filename) {
      bgmAudio.volume = Math.max(0, Math.min(1, vol));
      bgmAudio.muted = audioMuted;
      if (bgmAudio.paused && !audioMuted) {
        bgmAudio.play().catch(() => { pendingBgm = { filename, vol, loop }; });
      }
      return;
    }
    stopBgm();
    currentBgmName = filename;
    bgmAudio = new Audio(`../assets/sound_musics/${encodeURIComponent(filename)}`);
    bgmAudio.loop = loop;
    bgmAudio.volume = Math.max(0, Math.min(1, vol));
    bgmAudio.muted = audioMuted;
    bgmAudio.play().catch(() => {
      pendingBgm = { filename, vol, loop };
    });
  }

  function stopBgm() {
    pendingBgm = null;
    currentBgmName = '';
    if (bgmAudio) {
      try {
        bgmAudio.pause();
        bgmAudio.currentTime = 0;
      } catch { /* ignore */ }
      bgmAudio = null;
    }
  }

  function unlockPendingBgm() {
    if (!pendingBgm || audioMuted) return;
    const p = pendingBgm;
    pendingBgm = null;
    if (bgmAudio && currentBgmName === p.filename && bgmAudio.paused) {
      bgmAudio.play().catch(() => {});
    }
  }
  window.addEventListener('pointerdown', unlockPendingBgm, { passive: true });
  window.addEventListener('keydown', unlockPendingBgm, { passive: true });

  function playTone(freq, duration = 0.14, type = 'triangle', vol = 0.15) {
    if (audioMuted) return;
    const sfxMult = window.HQTAudioMixer ? window.HQTAudioMixer.getSfxGain() : 1;
    const effVol = vol * sfxMult;
    if (effVol <= 0.001) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || !freq) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(effVol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  function playWinFanfare() {
    if (audioMuted) return;
    playSfx('Win_2.mp3', 0.55);
  }

  function loadLocalPrefs() {
    try { return JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}'); }
    catch { return {}; }
  }

  function saveLocalPrefs(prefs) {
    try { localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(prefs)); }
    catch { /* ignore */ }
  }

  function mountFestiveChrome() {
    if (document.getElementById('arcade-bg-decor')) return;
    const decor = document.createElement('div');
    decor.id = 'arcade-bg-decor';
    decor.className = 'arcade-bg-decor';
    decor.setAttribute('aria-hidden', 'true');
    decor.innerHTML = `
      <div class="arcade-geo-dome"></div>
      <div class="arcade-geo-disc"></div>
      <div class="arcade-lights-strip">
        <img src="../assets/lights.png" alt="" /><img src="../assets/lights.png" alt="" /><img src="../assets/lights.png" alt="" /><img src="../assets/lights.png" alt="" /><img src="../assets/lights.png" alt="" />
      </div>
      <div class="arcade-bottom-firs">
        <img src="../assets/fir-trees.png" alt="" /><img src="../assets/fir-trees.png" alt="" /><img src="../assets/fir-trees.png" alt="" />
      </div>
    `;
    document.body.prepend(decor);

    const topbar = document.querySelector('.arcade-topbar');
    if (topbar && !document.getElementById('arcade-audio-toggle') && !window.HQTAudioMixer) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'arcade-audio-toggle';
      btn.className = 'arcade-back-btn';
      btn.style.cursor = 'pointer';
      btn.textContent = 'AUDIO: ON';
      btn.addEventListener('click', () => setMuted(!audioMuted));
      topbar.appendChild(btn);
    }

    const card = document.getElementById('arcade-stage');
    if (card && !card.querySelector('.arcade-stage-holly-tl')) {
      const h1 = document.createElement('img');
      h1.src = '../assets/holly.png';
      h1.alt = '';
      h1.className = 'arcade-stage-holly-tl';
      h1.setAttribute('aria-hidden', 'true');
      const h2 = document.createElement('img');
      h2.src = '../assets/holly.png';
      h2.alt = '';
      h2.className = 'arcade-stage-holly-br';
      h2.setAttribute('aria-hidden', 'true');
      card.appendChild(h1);
      card.appendChild(h2);
    }
  }

  async function initSession() {
    mountFestiveChrome();
    const pill = document.getElementById('arcade-user-pill');
    if (sb) {
      const { data } = await sb.auth.getSession();
      authUser = data && data.session ? data.session.user : null;
      if (authUser) {
        const { data: prof } = await sb.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
        userProfile = prof;
        if (pill && prof) {
          pill.textContent = `${prof.avatar || '🎅'} ${prof.username.toUpperCase()}`;
        }
      }
    }
    return { authUser, userProfile };
  }

  function getBestScore(gameKey) {
    if (userProfile && userProfile.best_scores) {
      return Number(userProfile.best_scores[gameKey]) || 0;
    }
    const prefs = loadLocalPrefs();
    return Number((prefs.guestBestScores && prefs.guestBestScores[gameKey]) || 0);
  }

  function getIslandItems() {
    if (userProfile && Array.isArray(userProfile.island_items)) return userProfile.island_items;
    const prefs = loadLocalPrefs();
    return Array.isArray(prefs.guestIslandItems) ? prefs.guestIslandItems : [];
  }

  async function saveIslandItems(items) {
    if (sb && authUser && userProfile) {
      const { data } = await sb
        .from('profiles')
        .update({ island_items: items })
        .eq('id', authUser.id)
        .select()
        .single();
      if (data) userProfile = data;
    } else {
      const prefs = loadLocalPrefs();
      prefs.guestIslandItems = items;
      saveLocalPrefs(prefs);
    }
  }

  function normalizeGameReward(gameKey, rawScore, outcome) {
    const n = Math.max(0, Number(rawScore) || 0);
    if (gameKey === 'adivina') {
      return Math.max(0, Math.min(150, Math.round(n)));
    }
    // Scale legacy high-number minigame scores into a balanced 10..100 pts range
    const scaleMax = gameKey === 'esquiva' ? 950
      : gameKey === 'rapidos' ? 750
        : gameKey === 'encuentra' ? 850
          : 100;
    let scaled;
    if (n <= 0) {
      scaled = 10;
    } else if (scaleMax > 100) {
      const ratio = Math.min(1, n / scaleMax);
      scaled = Math.round(10 + ratio * 90);
    } else {
      scaled = Math.round(n);
    }
    if (outcome === 'lose') {
      scaled = Math.min(scaled, 65);
    }
    return Math.max(10, Math.min(100, scaled));
  }

  const lastSaveByGame = new Map();

  async function saveScore(gameKey, score) {
    const key = String(gameKey || 'unknown');
    const now = Date.now();
    if (now - (lastSaveByGame.get(key) || 0) < 3000) {
      return { isRecord: false, best: getBestScore(key), earned: 0, skipped: true };
    }
    lastSaveByGame.set(key, now);

    if (sb && (!authUser || !userProfile)) {
      await initSession();
    }

    const rawPts = key === 'adivina'
      ? Math.max(0, Math.min(150, Math.round(Number(score) || 0)))
      : Math.max(10, Math.min(100, Math.round(Number(score) || 10)));

    // Role-based Easter Egg Prestige Multiplier:
    // NVL-0 (0): +0% | NVL-1 (1-2): +10% | NVL-2 (3-5): +30% | NVL-3 (6+): +50%
    const eggCount = (userProfile && Array.isArray(userProfile.found_eggs))
      ? userProfile.found_eggs.length
      : (Array.isArray(loadLocalPrefs().guestEggs) ? loadLocalPrefs().guestEggs.length : 0);
    const mult = window.HQTPrestige
      ? window.HQTPrestige.getMinigameMultiplier(eggCount)
      : (eggCount >= 6 ? 1.5 : eggCount >= 3 ? 1.3 : eggCount >= 1 ? 1.1 : 1.0);
    const pts = Math.min(key === 'adivina' ? 225 : 150, Math.round(rawPts * mult));
    const prevBest = getBestScore(key);
    const isRecord = pts > prevBest;

    if (sb && authUser) {
      const { data: fresh } = await sb
        .from('profiles')
        .select('extra_pts, best_scores, points_audit_log')
        .eq('id', authUser.id)
        .maybeSingle();
      const baseExtra = Number((fresh && fresh.extra_pts) ?? (userProfile && userProfile.extra_pts) ?? 0) || 0;
      const baseBest = (fresh && fresh.best_scores) || (userProfile && userProfile.best_scores) || {};
      const prevLog = Array.isArray(fresh && fresh.points_audit_log) ? fresh.points_audit_log : [];
      const nextLog = [
        ...prevLog.slice(-19),
        { source: `game:${key}`, raw: rawPts, mult, awarded: pts, ts: new Date().toISOString() }
      ];
      const nextPts = baseExtra + pts;
      const nextBest = { ...baseBest };
      if (isRecord) nextBest[key] = pts;
      const { data } = await sb
        .from('profiles')
        .update({ extra_pts: nextPts, best_scores: nextBest, points_audit_log: nextLog })
        .eq('id', authUser.id)
        .select()
        .single();
      if (data) userProfile = data;
    } else {
      const prefs = loadLocalPrefs();
      prefs.guestExtraPts = (Number(prefs.guestExtraPts) || 0) + pts;
      prefs.guestBestScores = { ...(prefs.guestBestScores || {}) };
      if (isRecord) prefs.guestBestScores[key] = pts;
      saveLocalPrefs(prefs);
    }

    return { isRecord, best: Math.max(prevBest, pts), earned: pts, basePts: rawPts, multiplier: mult, eggCount };
  }

  async function renderFinishScreen({ stage, statusEl, gameKey, score, message, onReplay, outcome = 'win' }) {
    const baseEarnedPts = normalizeGameReward(gameKey, score, outcome);
    const saveRes = await saveScore(gameKey, baseEarnedPts);
    const { isRecord, earned: finalEarnedPts, multiplier = 1, eggCount = 0 } = saveRes;
    const earnedPts = finalEarnedPts || baseEarnedPts;
    const multBadge = multiplier > 1
      ? `<div style="font-family:'DM Mono',monospace;font-size:0.78rem;color:#5ce1e6;margin-top:-6px;">⚡ BONO M.P.C. ×${multiplier.toFixed(2)} (+${Math.round((multiplier - 1) * 100)}% por ${eggCount} secretos)</div>`
      : '';
    if (statusEl) statusEl.textContent = outcome === 'lose' ? 'GAME OVER' : '¡PARTIDA COMPLETADA!';
    // Stop all BGM and overlapping SFX so ONLY the Win or Game Over theme plays
    stopBgm();
    stopAllSfx();
    if (!audioMuted) {
      playSfx(outcome === 'lose' ? 'lose.mp3' : 'Win_2.mp3', 0.55);
    }

    const isWin = outcome !== 'lose';
    let badge = 'PARTIDA FINALIZADA';
    let title = isWin ? '¡VICTORIA!' : 'GAME OVER';
    let visual = `<div class="arcade-finish-trophy">${isWin ? '🏆' : '💀'}</div>`;

    if (gameKey === 'rapidos') {
      badge = '01 · WARIOWARE CHAOS';
      title = isWin ? '¡SOBREVIVISTE AL CAOS!' : '¡DEMASIADO TONOTO!';
      visual = `<div class="arcade-finish-trophy">${isWin ? '⚡' : '💥'}</div>`;
    } else if (gameKey === 'adivina') {
      badge = '03 · DJ BOOTH SESSION';
      title = isWin ? '¡SET COMPLETADO, DJ!' : 'FIN DEL SET';
      visual = '<div class="finish-vinyl-disc" aria-hidden="true"></div>';
    } else if (gameKey === 'esquiva') {
      badge = '64-BIT SURVIVAL HORROR // TAPE END';
      title = isWin ? 'ESCAPASTE DE PATO' : 'HAS SIDO ATRAPADO';
      visual = `<div class="arcade-finish-trophy">${isWin ? '🚪' : '🦆'}</div>`;
    } else if (gameKey === 'encuentra') {
      badge = '05 · SHOW DE VASOS POU';
      title = isWin ? '¡OJO DE ÁGUILA!' : '¡PATO SE ESCAPÓ!';
      visual = `<div class="arcade-finish-trophy">${isWin ? '🦆' : '🥤'}</div>`;
    }

    stage.innerHTML = `
      <div class="arcade-finish-box finish-${gameKey || 'default'} ${isWin ? 'is-win' : 'is-lose'}">
        <span class="arcade-finish-badge">${badge}</span>
        ${visual}
        <h2 class="arcade-finish-title">${title}</h2>
        <div class="arcade-finish-score">+${earnedPts} PUNTOS</div>
        ${multBadge}
        <p class="arcade-finish-msg">${message} ${isRecord ? '<strong>¡Nuevo récord guardado!</strong>' : ''}</p>
        <div class="arcade-finish-actions">
          <button type="button" class="arcade-btn arcade-btn-gold" id="arcade-replay-btn">JUGAR OTRA VEZ</button>
          <a href="../tematica-2.html" class="arcade-btn arcade-btn-outline">← VOLVER AL MENÚ</a>
        </div>
      </div>
    `;
    document.getElementById('arcade-replay-btn').addEventListener('click', onReplay);
  }

  return {
    initSession,
    playTone,
    playSfx,
    stopAllSfx,
    playBgm,
    stopBgm,
    setMuted,
    isMuted,
    playWinFanfare,
    getBestScore,
    getIslandItems,
    saveIslandItems,
    saveScore,
    submitScore: saveScore,
    renderFinishScreen
  };
})();
