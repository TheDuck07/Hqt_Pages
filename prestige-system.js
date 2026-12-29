/* =========================================================
   HQT ESTACIONES — SISTEMA CENTRALIZADO DE PRESTIGIO M.P.C.
   - Rangos de Seguridad (Nivel 0..3) por Easter Eggs
   - Multiplicador pasivo de minijuegos (+10%/secreto, máx 2.0x)
   - Bono diario en terminal con cooldown de 24h
   - Moneda secundaria (code_fragments) y Mercado Negro
   - Sistema First Blood (1° +2000, 2° +1000, 3° +500) y Muro de Descubridores
   - Sello de Desconocido (Anti-farm visual para 0 secretos + puntos altos)
========================================================= */
'use strict';

window.HQTPrestige = (() => {
  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v5';

  const CONFIG = {
    EGG_BASE_POINTS: 30,
    MULT_PER_EGG: 0.10,
    MAX_MULTIPLIER: 2.0,
    DAILY_BASE_PTS: 40,
    DAILY_COOLDOWN_MS: 24 * 60 * 60 * 1000,
    ANTI_FARM_POINTS_THRESHOLD: 800,
    BLACK_MARKET_MIN_EGGS: 1,
    FIRST_BLOOD_BONUSES: { 1: 2000, 2: 1000, 3: 500 }
  };

  const MONIGOTE_NAMES = ['fire', 'hqt', 'doweeh', 'judaz', 'depercul', 'alice', 'kure', 'lolita', 'ninja'];

  const EGG_REWARDS = {
    'egg-pato': { icon: '🦆', title: '¡Logro desbloqueado!', desc: 'Pato de hule en la puerta de tu casa (Isla)' },
    'egg-200': { icon: '🖼️', title: '¡Logro desbloqueado!', desc: 'Cuadro "HQT!" desbloqueado para tu casa' },
    'egg-hs': { icon: '🟩', title: '¡Logro desbloqueado!', desc: 'Bloque de tierra Minecraft afuera de tu casa' },
    'egg-2023': { icon: '🕺', title: '¡Logro desbloqueado!', desc: 'Insignia Monigote 2023 en la tabla' },
    'egg-cita': { icon: '🌹', title: '¡Logro desbloqueado!', desc: 'Insignia Rosa 🌹 en la tabla' },
    'egg-totem': { icon: '🗿', title: '¡Logro desbloqueado!', desc: 'Altar con Tótem amarillo para tu casa' },
    'egg-finos': { icon: '🎩', title: '¡Logro desbloqueado!', desc: 'Sombrero de Copa para tu personaje (Isla)' },
    'egg-4': { icon: '📺', title: '¡Logro desbloqueado!', desc: 'Tele vieja con estática para tu casa' },
    'egg-33': { icon: '🎯', title: '¡Logro desbloqueado!', desc: 'Marco con Sniper para las paredes de tu casa' },
    'egg-nya': { icon: '🌈', title: '¡Logro desbloqueado!', desc: 'Mascota Nyan Cat desbloqueada en la Isla' }
  };

  function pickMonigoteForUser(username) {
    const s = String(username || 'hqt').toLowerCase();
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return MONIGOTE_NAMES[h % MONIGOTE_NAMES.length];
  }

  function renderLeaderboardEggBadgesHtml(foundEggs, username, isUnverified = false, assetPrefix = './') {
    if (isUnverified || !Array.isArray(foundEggs) || !foundEggs.length) return '';
    let html = '';
    if (foundEggs.includes('egg-2023')) {
      const m = pickMonigoteForUser(username);
      html += `<img src="${assetPrefix}assets/easter-eggs/monigotes/${m}.png" alt="2023" title="Insignia 2023 (${m})" class="hqt-egg-badge-img" />`;
    }
    if (foundEggs.includes('egg-cita')) {
      html += `<span class="hqt-egg-rose-badge" title="Insignia Cita con Doweeh">🌹</span>`;
    }
    return html;
  }

  const mcToastQueue = [];
  let mcToastActive = false;

  function processMcToastQueue() {
    if (mcToastActive || !mcToastQueue.length) return;
    injectThemeStyles();
    mcToastActive = true;
    const item = mcToastQueue.shift();

    let host = document.getElementById('hqt-mc-toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'hqt-mc-toast-host';
      document.body.appendChild(host);
    }

    const card = document.createElement('div');
    card.className = 'hqt-mc-toast';
    card.innerHTML = `
      <div class="hqt-mc-icon">${item.icon || '★'}</div>
      <div class="hqt-mc-body">
        <div class="hqt-mc-title">${item.title || '¡Logro desbloqueado!'}</div>
        <div class="hqt-mc-desc">${item.desc || ''}</div>
      </div>
    `;
    host.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-in'));

    setTimeout(() => {
      card.classList.remove('is-in');
      card.classList.add('is-out');
      setTimeout(() => {
        card.remove();
        mcToastActive = false;
        processMcToastQueue();
      }, 360);
    }, 4800);
  }

  function showEggAchievementToast(eggId) {
    const reward = EGG_REWARDS[eggId];
    if (!reward) return false;
    try {
      const seen = JSON.parse(localStorage.getItem('hqt_seen_egg_rewards_v1') || '[]');
      if (!seen.includes(eggId)) {
        seen.push(eggId);
        localStorage.setItem('hqt_seen_egg_rewards_v1', JSON.stringify(seen));
      }
    } catch { /* ignore */ }
    mcToastQueue.push(reward);
    processMcToastQueue();
    return true;
  }

  function notifyUnseenEggRewards(foundEggs) {
    if (!Array.isArray(foundEggs) || !foundEggs.length) return;
    let seen = [];
    try {
      seen = JSON.parse(localStorage.getItem('hqt_seen_egg_rewards_v1') || '[]');
      if (!Array.isArray(seen)) seen = [];
    } catch { seen = []; }

    const toShow = foundEggs.filter((id) => EGG_REWARDS[id] && !seen.includes(id));
    if (!toShow.length) return;
    toShow.forEach((id) => {
      seen.push(id);
      mcToastQueue.push(EGG_REWARDS[id]);
    });
    try {
      localStorage.setItem('hqt_seen_egg_rewards_v1', JSON.stringify(seen));
    } catch { /* ignore */ }
    processMcToastQueue();
  }

  const SECURITY_RANKS = [
    { level: 0, minEggs: 0, code: 'NVL-0', name: 'Invitado / Civil', short: 'CIVIL', badge: '○', color: '#94a3b8', bg: 'rgba(148,163,184,0.16)' },
    { level: 1, minEggs: 1, code: 'NVL-1', name: 'Curioso', short: 'CURIOSO', badge: '◈', color: '#5ce1e6', bg: 'rgba(92,225,230,0.16)' },
    { level: 2, minEggs: 3, code: 'NVL-2', name: 'Investigador', short: 'INVESTIGADOR', badge: '❖', color: '#ffd65a', bg: 'rgba(255,214,90,0.18)' },
    { level: 3, minEggs: 6, code: 'NVL-3', name: 'Agente M.P.C. / Clasificado', short: 'AGENTE M.P.C.', badge: '👁', color: '#ff4757', bg: 'rgba(255,71,87,0.20)' }
  ];

  const BLACK_MARKET_ITEMS = [
    // Visual Themes
    {
      id: 'theme-matrix',
      type: 'theme',
      name: 'Modo Matrix',
      cost: 2,
      icon: '🟩',
      desc: 'Fósforo verde CRT y trazos binarios M.P.C. en todo el hub y perfil.'
    },
    {
      id: 'theme-redalert',
      type: 'theme',
      name: 'Modo Rojo Alerta',
      cost: 3,
      icon: '🚨',
      desc: 'Protocolo de brecha de contención carmesí con alertas tácticas.'
    },
    {
      id: 'theme-glitch',
      type: 'theme',
      name: 'Modo Glitch',
      cost: 4,
      icon: '👁️',
      desc: 'Aberración cromática VHS inspirada en archivos prohibidos de El Libro de Bill.'
    },
    // Ranking Titles
    {
      id: 'title-archivado',
      type: 'title',
      name: '[ARCHIVADO]',
      cost: 1,
      icon: '📁',
      desc: 'Etiqueta clasificada visible junto a tu nombre en el ranking.'
    },
    {
      id: 'title-sabe',
      type: 'title',
      name: '[SABE DEMASIADO]',
      cost: 2,
      icon: '🔺',
      desc: 'Advertencia oficial de la asociación M.P.C. en tu tarjeta.'
    },
    {
      id: 'title-mpc',
      type: 'title',
      name: '[AGENTE M.P.C.]',
      cost: 3,
      icon: '🕶️',
      desc: 'Sello de autorización máxima en las tablas globales.'
    },
    {
      id: 'title-anomalia',
      type: 'title',
      name: '[ANOMALÍA]',
      cost: 4,
      icon: '⚡',
      desc: 'Para quienes rompieron el velo de la terminal retro.'
    }
  ];

  function loadLocalPrefs() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveLocalPrefs(prefs) {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(prefs));
    } catch { /* ignore */ }
  }

  function getSecurityRank(eggCount) {
    const n = Math.max(0, Number(eggCount) || 0);
    let current = SECURITY_RANKS[0];
    for (const r of SECURITY_RANKS) {
      if (n >= r.minEggs) current = r;
    }
    return current;
  }

  function getMinigameMultiplier(eggCount) {
    const n = Math.max(0, Number(eggCount) || 0);
    const raw = 1 + n * CONFIG.MULT_PER_EGG;
    return Math.round(Math.min(CONFIG.MAX_MULTIPLIER, raw) * 100) / 100;
  }

  function applyMinigameMultiplier(basePts, eggCount) {
    const base = Math.max(0, Math.round(Number(basePts) || 0));
    const mult = getMinigameMultiplier(eggCount);
    const boosted = Math.round(base * mult);
    const cap = Math.round(100 * CONFIG.MAX_MULTIPLIER);
    return {
      base,
      multiplier: mult,
      bonusPct: Math.round((mult - 1) * 100),
      total: Math.min(cap, boosted)
    };
  }

  function isUnverifiedFarm(points, eggCount) {
    const pts = Number(points) || 0;
    const eggs = Number(eggCount) || 0;
    return eggs === 0 && pts >= CONFIG.ANTI_FARM_POINTS_THRESHOLD;
  }

  function getOwnedCosmetics(prof) {
    if (prof && Array.isArray(prof.owned_cosmetics)) return prof.owned_cosmetics;
    const prefs = loadLocalPrefs();
    return Array.isArray(prefs.guestCosmetics) ? prefs.guestCosmetics : [];
  }

  function getCodeFragments(prof) {
    if (prof && typeof prof.code_fragments === 'number') return Math.max(0, prof.code_fragments);
    const prefs = loadLocalPrefs();
    if (typeof prefs.guestFragments === 'number') return Math.max(0, prefs.guestFragments);
    const guestEggs = Array.isArray(prefs.guestEggs) ? prefs.guestEggs.length : 0;
    return guestEggs;
  }

  function getEquippedTheme(prof) {
    if (prof && typeof prof.equipped_theme === 'string') return prof.equipped_theme || 'default';
    const prefs = loadLocalPrefs();
    return prefs.guestTheme || 'default';
  }

  function getEquippedTitle(prof) {
    if (prof && typeof prof.equipped_title === 'string') return prof.equipped_title || '';
    const prefs = loadLocalPrefs();
    return prefs.guestTitle || '';
  }

  function getDisplayPrestige(profOrRow, explicitPoints) {
    const eggsArr = profOrRow && Array.isArray(profOrRow.found_eggs) ? profOrRow.found_eggs : [];
    const eggCount = typeof profOrRow?.eggs === 'number' ? profOrRow.eggs : eggsArr.length;
    const extraPts = Number(profOrRow?.extra_pts) || 0;
    const points = typeof explicitPoints === 'number'
      ? explicitPoints
      : (typeof profOrRow?.pts === 'number' ? profOrRow.pts : (eggCount * CONFIG.EGG_BASE_POINTS + extraPts));
    const unverified = isUnverifiedFarm(points, eggCount);
    const rank = getSecurityRank(eggCount);
    const multiplier = getMinigameMultiplier(eggCount);
    const rawTitle = String(profOrRow?.equipped_title || '').trim();
    const rawTheme = String(profOrRow?.equipped_theme || 'default').trim();

    return {
      eggCount,
      points,
      rank,
      multiplier,
      bonusPct: Math.round((multiplier - 1) * 100),
      isUnverified: unverified,
      // Anti-farm visual: users flagged as unverified do not display prestige seals, titles, or themes
      title: unverified ? '' : rawTitle,
      theme: unverified ? 'default' : rawTheme,
      fragments: typeof profOrRow?.code_fragments === 'number' ? profOrRow.code_fragments : eggCount
    };
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m ${String(rem).padStart(2, '0')}s`;
    return `${rem}s`;
  }

  /* ================= VISUAL PRESTIGE THEMES (MATRIX / RED ALERT / GLITCH) ================= */
  function injectThemeStyles() {
    if (document.getElementById('hqt-prestige-themes-css')) return;
    const style = document.createElement('style');
    style.id = 'hqt-prestige-themes-css';
    style.textContent = `
      /* Prestige Badges & Anti-Farm Pill (shared across Hub & CS:GO UI) */
      .hqt-sec-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: 3px;
        font-family: 'DM Mono', 'Share Tech Mono', monospace;
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        border: 1px solid currentColor;
        vertical-align: middle;
        white-space: nowrap;
      }
      .hqt-title-tag {
        display: inline-block;
        margin-left: 6px;
        padding: 1px 6px;
        border-radius: 3px;
        font-family: 'DM Mono', 'Share Tech Mono', monospace;
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        color: #ffd65a;
        background: rgba(255, 214, 90, 0.14);
        border: 1px solid rgba(255, 214, 90, 0.45);
        vertical-align: middle;
      }
      .hqt-unverified-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-left: 6px;
        padding: 2px 6px;
        border-radius: 3px;
        font-family: 'DM Mono', 'Share Tech Mono', monospace;
        font-size: 0.64rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: #cbd5e1;
        background: rgba(100, 116, 139, 0.24);
        border: 1px dashed rgba(148, 163, 184, 0.55);
        vertical-align: middle;
      }
      .lb-row.is-unverified, .cs-player-row.is-unverified {
        opacity: 0.82;
        filter: saturate(0.45);
      }

      /* Leaderboard Easter Egg Badges (2023 Monigote & Cita Rose) */
      .hqt-egg-badge-img {
        width: 20px;
        height: 20px;
        object-fit: contain;
        image-rendering: pixelated;
        vertical-align: middle;
        margin-left: 5px;
        filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.65));
      }
      .hqt-egg-rose-badge {
        display: inline-block;
        margin-left: 4px;
        font-size: 0.92rem;
        line-height: 1;
        vertical-align: middle;
        filter: drop-shadow(0 1px 3px rgba(244, 63, 94, 0.55));
      }

      /* Minecraft-Style Top-Right Achievement Toast */
      #hqt-mc-toast-host {
        position: fixed;
        top: 16px;
        right: 16px;
        z-index: 1000002;
        display: flex;
        flex-direction: column;
        gap: 10px;
        pointer-events: none;
      }
      .hqt-mc-toast {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 270px;
        max-width: min(350px, 90vw);
        padding: 10px 13px;
        background: #212121;
        border: 3px solid #101010;
        box-shadow:
          inset 0 0 0 2px #585858,
          inset 0 0 0 4px #2c2c2c,
          0 10px 26px rgba(0, 0, 0, 0.68);
        font-family: 'DM Mono', 'Share Tech Mono', monospace;
        transform: translateX(125%);
        opacity: 0;
        transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
      }
      .hqt-mc-toast.is-in {
        transform: translateX(0);
        opacity: 1;
      }
      .hqt-mc-toast.is-out {
        transform: translateX(125%);
        opacity: 0;
      }
      .hqt-mc-icon {
        width: 38px;
        height: 38px;
        flex-shrink: 0;
        background: #141414;
        border: 2px solid #4a4a4a;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 22px;
      }
      .hqt-mc-body {
        min-width: 0;
        flex: 1;
      }
      .hqt-mc-title {
        color: #ffff55;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-shadow: 2px 2px 0 #3f3f00;
        margin-bottom: 2px;
      }
      .hqt-mc-desc {
        color: #ffffff;
        font-size: 0.74rem;
        line-height: 1.25;
        text-shadow: 1px 1px 0 #111111;
      }

      /* THEME: MODO MATRIX */
      html.hqt-theme-matrix {
        --brand-gold: #39ff14;
        --cs-gold: #39ff14;
        --cs-blue: #22c55e;
        --vhs-green: #39ff14;
        --vhs-amber: #4ade80;
      }
      html.hqt-theme-matrix body::after {
        content: '';
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 9998;
        background:
          repeating-linear-gradient(0deg, rgba(0, 255, 70, 0.03) 0px, rgba(0, 255, 70, 0.03) 1px, transparent 1px, transparent 3px),
          radial-gradient(circle at center, transparent 58%, rgba(0, 42, 12, 0.34) 100%);
      }

      /* THEME: MODO ROJO ALERTA */
      html.hqt-theme-redalert {
        --brand-gold: #ff4757;
        --cs-gold: #ff4757;
        --cs-blue: #ff6b81;
        --vhs-green: #ff4757;
        --vhs-amber: #ff6b6b;
      }
      html.hqt-theme-redalert body::after {
        content: '';
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 9998;
        box-shadow: inset 0 0 65px rgba(255, 36, 56, 0.32);
        background: radial-gradient(circle at center, transparent 62%, rgba(90, 0, 12, 0.28) 100%);
      }

      /* THEME: MODO GLITCH (EL LIBRO DE BILL) */
      html.hqt-theme-glitch {
        --brand-gold: #f5d300;
        --cs-gold: #f5d300;
        --cs-blue: #00f0ff;
        --vhs-green: #00f0ff;
        --vhs-amber: #ff2a85;
      }
      html.hqt-theme-glitch body::after {
        content: '';
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 9998;
        background:
          repeating-linear-gradient(0deg, rgba(0, 240, 255, 0.03) 0px, rgba(255, 42, 133, 0.03) 2px, transparent 2px, transparent 5px);
        box-shadow: inset 2px 0 0 rgba(0, 240, 255, 0.25), inset -2px 0 0 rgba(255, 42, 133, 0.25);
      }
    `;
    document.head.appendChild(style);
  }

  function applyEquippedTheme(themeId, isUnverified = false) {
    injectThemeStyles();
    const root = document.documentElement;
    root.classList.remove('hqt-theme-matrix', 'hqt-theme-redalert', 'hqt-theme-glitch');
    if (isUnverified || !themeId || themeId === 'default') return;
    if (themeId === 'theme-matrix') root.classList.add('hqt-theme-matrix');
    else if (themeId === 'theme-redalert') root.classList.add('hqt-theme-redalert');
    else if (themeId === 'theme-glitch') root.classList.add('hqt-theme-glitch');
  }

  /* ================= PERSISTENCE & RPC OPERATIONS ================= */
  async function claimEggDiscovery(sb, authUser, userProfile, eggId) {
    if (sb && authUser) {
      const { data, error } = await sb.rpc('claim_egg_discovery', { p_egg_id: eggId });
      if (!error && data && data.ok) {
        return {
          ok: true,
          firstTime: Boolean(data.first_time),
          discoveryRank: Number(data.discovery_rank) || 0,
          firstBloodBonus: Number(data.first_blood_bonus) || 0,
          codeFragments: Number(data.code_fragments) || 0,
          foundEggs: Array.isArray(data.found_eggs) ? data.found_eggs : null,
          extraPts: typeof data.extra_pts === 'number' ? data.extra_pts : null
        };
      }
    }

    // Guest local fallback
    const prefs = loadLocalPrefs();
    const guestEggs = Array.isArray(prefs.guestEggs) ? [...prefs.guestEggs] : [];
    if (guestEggs.includes(eggId)) {
      return {
        ok: true,
        firstTime: false,
        discoveryRank: 0,
        firstBloodBonus: 0,
        codeFragments: getCodeFragments(null),
        foundEggs: guestEggs
      };
    }
    guestEggs.push(eggId);
    prefs.guestEggs = guestEggs;
    prefs.guestFragments = (typeof prefs.guestFragments === 'number' ? prefs.guestFragments : (guestEggs.length - 1)) + 1;
    saveLocalPrefs(prefs);
    return {
      ok: true,
      firstTime: true,
      discoveryRank: 0,
      firstBloodBonus: 0,
      codeFragments: prefs.guestFragments,
      foundEggs: guestEggs
    };
  }

  async function claimDailyBonus(sb, authUser, userProfile) {
    if (sb && authUser) {
      const { data, error } = await sb.rpc('claim_daily_terminal_bonus');
      if (!error && data) {
        if (data.ok) {
          return {
            ok: true,
            awarded: Number(data.awarded) || CONFIG.DAILY_BASE_PTS,
            multiplier: Number(data.multiplier) || 1,
            eggCount: Number(data.egg_count) || 0
          };
        }
        return {
          ok: false,
          reason: data.reason || 'error',
          remainingSec: Number(data.remaining_sec) || 0
        };
      }
    }

    // Guest local fallback with 24h cooldown
    const prefs = loadLocalPrefs();
    const lastTs = Number(prefs.guestLastDailyTs) || 0;
    const elapsed = Date.now() - lastTs;
    if (lastTs > 0 && elapsed < CONFIG.DAILY_COOLDOWN_MS) {
      return {
        ok: false,
        reason: 'cooldown',
        remainingSec: Math.ceil((CONFIG.DAILY_COOLDOWN_MS - elapsed) / 1000)
      };
    }
    const eggCount = Array.isArray(prefs.guestEggs) ? prefs.guestEggs.length : 0;
    const mult = getMinigameMultiplier(eggCount);
    const awarded = Math.round(CONFIG.DAILY_BASE_PTS * mult);
    prefs.guestLastDailyTs = Date.now();
    prefs.guestExtraPts = (Number(prefs.guestExtraPts) || 0) + awarded;
    saveLocalPrefs(prefs);
    return { ok: true, awarded, multiplier: mult, eggCount };
  }

  async function purchaseBlackMarketItem(sb, authUser, userProfile, itemId) {
    const item = BLACK_MARKET_ITEMS.find((i) => i.id === itemId);
    if (!item) return { ok: false, error: 'Artículo inexistente.' };

    const owned = [...getOwnedCosmetics(userProfile)];
    if (owned.includes(item.id)) {
      return equipCosmetic(sb, authUser, userProfile, item.id);
    }

    const frags = getCodeFragments(userProfile);
    if (frags < item.cost) {
      return { ok: false, error: `Necesitas ${item.cost} fragmentos (tienes ${frags}).` };
    }

    const nextFrags = frags - item.cost;
    const nextOwned = [...owned, item.id];
    const patch = {
      code_fragments: nextFrags,
      owned_cosmetics: nextOwned
    };
    if (item.type === 'theme') patch.equipped_theme = item.id;
    if (item.type === 'title') patch.equipped_title = item.name;

    if (sb && authUser && userProfile) {
      const { data, error } = await sb
        .from('profiles')
        .update(patch)
        .eq('id', authUser.id)
        .select()
        .single();
      if (error) return { ok: false, error: error.message };
      if (item.type === 'theme') applyEquippedTheme(item.id, false);
      return { ok: true, profile: data, item, purchased: true };
    }

    const prefs = loadLocalPrefs();
    prefs.guestFragments = nextFrags;
    prefs.guestCosmetics = nextOwned;
    if (item.type === 'theme') {
      prefs.guestTheme = item.id;
      applyEquippedTheme(item.id, false);
    }
    if (item.type === 'title') prefs.guestTitle = item.name;
    saveLocalPrefs(prefs);
    return { ok: true, profile: null, item, purchased: true };
  }

  async function equipCosmetic(sb, authUser, userProfile, itemId) {
    const owned = getOwnedCosmetics(userProfile);
    let patch = {};
    if (itemId === 'default-theme') {
      patch = { equipped_theme: 'default' };
    } else if (itemId === 'none-title') {
      patch = { equipped_title: '' };
    } else {
      const item = BLACK_MARKET_ITEMS.find((i) => i.id === itemId);
      if (!item || !owned.includes(item.id)) {
        return { ok: false, error: 'Aún no has canjeado este artículo.' };
      }
      if (item.type === 'theme') patch = { equipped_theme: item.id };
      if (item.type === 'title') patch = { equipped_title: item.name };
    }

    if (sb && authUser && userProfile) {
      const { data, error } = await sb
        .from('profiles')
        .update(patch)
        .eq('id', authUser.id)
        .select()
        .single();
      if (error) return { ok: false, error: error.message };
      if (patch.equipped_theme !== undefined) applyEquippedTheme(patch.equipped_theme, false);
      return { ok: true, profile: data, equipped: true };
    }

    const prefs = loadLocalPrefs();
    if (patch.equipped_theme !== undefined) {
      prefs.guestTheme = patch.equipped_theme;
      applyEquippedTheme(patch.equipped_theme, false);
    }
    if (patch.equipped_title !== undefined) prefs.guestTitle = patch.equipped_title;
    saveLocalPrefs(prefs);
    return { ok: true, profile: null, equipped: true };
  }

  async function fetchDiscoverersWall(sb) {
    if (!sb) return [];
    const { data, error } = await sb
      .from('easter_egg_discoveries')
      .select('egg_id, username, discovery_rank, bonus_pts, discovered_at')
      .order('discovery_rank', { ascending: true })
      .order('discovered_at', { ascending: true })
      .limit(300);
    if (error || !Array.isArray(data)) return [];
    return data;
  }

  function renderSecurityBadgeHtml(rank, isUnverified = false) {
    if (isUnverified) {
      return `<span class="hqt-unverified-tag" title="Puntos altos sin secretos descubiertos (Sello de Desconocido)">⚠ SIN VERIFICAR</span>`;
    }
    return `<span class="hqt-sec-badge" style="color:${rank.color}; background:${rank.bg}; border-color:${rank.color};" title="${rank.name} (${rank.code})">${rank.badge} ${rank.code} · ${rank.short}</span>`;
  }

  // Inject shared CSS immediately on load
  if (document.head) injectThemeStyles();
  else document.addEventListener('DOMContentLoaded', injectThemeStyles);

  return {
    CONFIG,
    SECURITY_RANKS,
    BLACK_MARKET_ITEMS,
    EGG_REWARDS,
    getSecurityRank,
    getMinigameMultiplier,
    applyMinigameMultiplier,
    isUnverifiedFarm,
    getOwnedCosmetics,
    getCodeFragments,
    getEquippedTheme,
    getEquippedTitle,
    getDisplayPrestige,
    formatDuration,
    applyEquippedTheme,
    claimEggDiscovery,
    claimDailyBonus,
    purchaseBlackMarketItem,
    equipCosmetic,
    fetchDiscoverersWall,
    renderSecurityBadgeHtml,
    renderLeaderboardEggBadgesHtml,
    showEggAchievementToast,
    notifyUnseenEggRewards
  };
})();
