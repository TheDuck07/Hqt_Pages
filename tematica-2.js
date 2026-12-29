/* =========================================================
   CS★HQT — 2° TEMÁTICA: COUNTER-STRIKE PANORAMA UI
   Shares Supabase Auth, Events, Songs, Wishes, Leaderboard
========================================================= */
(() => {
  'use strict';

  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v5';

  const GAMES = [
    {
      id: 'rapidos',
      tag: 'MODO ARCADE · INFINITO',
      title: 'Rápidos pero Tonotos',
      desc: 'Microjuegos relámpago estilo WarioWare con trivias, Discord y retos hasta quedarte sin vidas.',
      emoji: '⚡',
      href: './juegos/rapidos.html',
      status: '10–100 PTS · En línea'
    },
    {
      id: 'encuentra',
      tag: 'MODO REFLEJOS · x4 DISCO',
      title: 'Encuentra al Pato',
      desc: 'Sigue al pato bajo los vasos desde 2 hasta 6 vasos con aceleración discoteca.',
      emoji: '🦆',
      href: './juegos/encuentra.html',
      status: 'Sin fallos · En línea'
    },
    {
      id: 'adivina',
      tag: 'MODO OST · SIN AYUDA · 30 PTS',
      title: 'Adivina el Tema',
      desc: 'Escucha fragmentos de soundtracks y OST de videojuegos sin pistas ni ayuda antes de quedarte sin intentos.',
      emoji: '🎧',
      href: './juegos/adivina.html',
      status: 'Solo OST Videojuegos · En línea'
    },
    {
      id: 'isla',
      tag: 'MODO SANDBOX · PIXEL ART',
      title: 'Isla HQT',
      desc: 'Personaliza tu personaje, decora tu casa con muebles desbloqueables, baila y envía cartas.',
      emoji: '🏝️',
      href: './juegos/isla.html',
      status: 'Mundo abierto · En línea'
    },
    {
      id: 'esquiva',
      tag: 'MODO SURVIVAL · 1–6 JUGADORES',
      title: 'Esquiva al Pato',
      desc: 'Repara 5 generadores en mapas oscuros de 64-bit, escapa del cazador y abre la salida.',
      emoji: '🔦',
      href: './juegos/esquiva.html',
      status: 'Modo espectador · En línea'
    },
    {
      id: 'kart',
      tag: 'EXCLUSIVO CS:GO · 1–7 JUGADORES',
      title: 'HQT Kart DS',
      desc: 'Carreras estilo Mario Kart DS con 7 pilotos pixel art, drift con mini-turbo, objetos y multijugador online.',
      emoji: '🏎️',
      href: './juegos/hqt-kart.html',
      status: '10–100 PTS · Exclusivo Temática 02'
    },
    {
      id: 'cs_melee',
      tag: 'EXCLUSIVO CS:GO · 3v3 T vs CT',
      title: 'CS:HQT Cuchillo & Zeus',
      desc: 'Combate táctico cuerpo a cuerpo con cuchillo, Tazer Zeus, Molotov, Humo y Flashbang. Primero a 13 rondas o empate 12–12.',
      emoji: '🔪',
      href: './juegos/cs-melee.html',
      status: 'Solo / Online · Exclusivo Temática 02'
    },
    {
      id: 'casino',
      tag: 'EXCLUSIVO CS:GO · PIXEL ART 1° PERSONA',
      title: 'Casino del Pato',
      desc: 'Blackjack en primera persona contra El Pato + Tragaperras Doble o Nada (3 Patos) y Jukebox con tus temas desbloqueados.',
      emoji: '🎰',
      href: './juegos/casino-pato.html',
      status: '10–100 PTS · Exclusivo Temática 02'
    }
  ];

  const state = {
    user: null,
    profile: null,
    isAdmin: false,
    events: [],
    songs: [],
    wishes: [],
    themes: [],
    eggsConfig: [],
    leaderboard: [],
    selectedGameIdx: 0,
    eventPage: 0,
    newsIdx: 0,
    storeTab: 'juegos',
    selectedRarity: { color: '#e4ae39', label: '★ ESPECIAL DORADO' },
    currentTrackIdx: -1,
    audio: new Audio(),
    menuBgm: new Audio('./assets/csgo/csgo-theme.m4a'),
    menuBgmStarted: false,
    unlockedCodes: []
  };

  function loadUnlockedCodes() {
    try {
      const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      state.unlockedCodes = Array.isArray(prefs.unlockedCodes) ? prefs.unlockedCodes : [];
    } catch {
      state.unlockedCodes = [];
    }
  }
  loadUnlockedCodes();

  function saveUnlockedCodes() {
    try {
      const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      prefs.unlockedCodes = state.unlockedCodes;
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(prefs));
    } catch { /* ignore */ }
  }

  function normalizeSecretWord(raw) {
    return String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/\s+/g, '')
      .trim();
  }

  function getSongCodeVariants(song) {
    if (!song || !song.secret_code) return [];
    return String(song.secret_code)
      .split(/[,;|]+/)
      .map(normalizeSecretWord)
      .filter(Boolean);
  }

  function isSongUnlocked(song) {
    const variants = getSongCodeVariants(song);
    if (!variants.length) return true;
    if (variants.includes('33') && state.profile && Array.isArray(state.profile.found_eggs) && state.profile.found_eggs.includes('egg-33')) {
      return true;
    }
    return variants.some((v) => state.unlockedCodes.includes(v));
  }

  function computeProfilePoints(prof) {
    if (!prof) return 0;
    const eggs = Array.isArray(prof.found_eggs) ? prof.found_eggs.length : 0;
    const extra = Number(prof.extra_pts) || 0;
    return eggs * 30 + extra;
  }

  state.menuBgm.loop = true;
  state.menuBgm._hqtChannel = 'music';
  state.menuBgm.volume = 0.45;

  function playUiButtonSfx() {
    try {
      const a = new Audio('./assets/csgo/button.mp3');
      a._hqtChannel = 'sfx';
      a.volume = 0.65;
      a.play().catch(() => {});
    } catch { /* ignore */ }
  }

  function startMenuBgm() {
    if (!state.audio.paused) return;
    state.menuBgmStarted = true;
    state.menuBgm.play().catch(() => {});
  }

  function pauseMenuBgm() {
    try { state.menuBgm.pause(); } catch { /* ignore */ }
  }

  let dataReadyFlag = false;
  let model3dReadyFlag = false;
  let introEntered = false;

  function enterLobbyAutomatically() {
    if (introEntered) return;
    introEntered = true;
    const intro = document.getElementById('cs-unlock-intro');
    startMenuBgm();
    // Unlock audio cleanly on first interaction if browser blocked autoplay
    const unlockBgmOnGesture = () => {
      if (state.menuBgm.paused && state.audio.paused) startMenuBgm();
    };
    window.addEventListener('pointerdown', unlockBgmOnGesture, { once: true, passive: true });
    window.addEventListener('keydown', unlockBgmOnGesture, { once: true, passive: true });

    if (window.HQTCSCharacter && typeof window.HQTCSCharacter.forceResize === 'function') {
      window.HQTCSCharacter.forceResize();
    }
    if (intro) {
      intro.classList.add('is-closing');
      setTimeout(() => intro.remove(), 580);
    }
  }

  function updateUnlockGateUI(pct, label) {
    const bar = document.getElementById('cs-unlock-bar-fill');
    const status = document.getElementById('cs-unlock-status');
    if (bar && typeof pct === 'number') {
      bar.style.transition = 'width 0.25s ease';
      bar.style.width = `${Math.max(5, Math.min(100, pct))}%`;
    }
    if (status && label) status.textContent = label;

    if (dataReadyFlag && model3dReadyFlag && !introEntered) {
      if (bar) bar.style.width = '100%';
      if (status) status.textContent = '✓ OPERACIÓN 02 LISTA · ENTRANDO...';
      setTimeout(enterLobbyAutomatically, 550);
    }
  }

  function initUnlockIntro() {
    const intro = document.getElementById('cs-unlock-intro');
    if (!intro) {
      startMenuBgm();
      return;
    }

    // Listen to real 3D FBX progress
    if (window.__hqt3dLoadState) {
      model3dReadyFlag = Boolean(window.__hqt3dLoadState.ready);
      updateUnlockGateUI(window.__hqt3dLoadState.progress, window.__hqt3dLoadState.label);
    }
    window.addEventListener('hqt-3d-progress', (ev) => {
      const d = ev.detail || {};
      if (d.ready) model3dReadyFlag = true;
      const combinedPct = Math.round((Number(d.progress) || 0) * 0.8 + (dataReadyFlag ? 20 : 8));
      updateUnlockGateUI(combinedPct, d.label);
    });

    // Safety fallback timeout (12s) so a slow CDN never traps the user
    setTimeout(() => {
      if (!introEntered) {
        dataReadyFlag = true;
        model3dReadyFlag = true;
        updateUnlockGateUI(100, '✓ OPERACIÓN 02 LISTA · ENTRANDO...');
      }
    }, 12000);
  }

  function initPowerSecretTrigger() {
    const btn = document.getElementById('cs-power-secret-btn');
    if (!btn) return;
    let triggered = false;
    btn.addEventListener('click', () => {
      if (triggered) return;
      triggered = true;
      pauseMenuBgm();
      try { state.audio.pause(); } catch { /* ignore */ }
      document.body.classList.add('is-secret-glitching');

      try {
        const g1 = new Audio('./assets/effects/glitch_2.mp3');
        g1._hqtChannel = 'sfx';
        g1.volume = 0.55;
        g1.play().catch(() => {});
        const g2 = new Audio('./assets/effects/Static.mp3');
        g2._hqtChannel = 'sfx';
        g2.volume = 0.4;
        g2.play().catch(() => {});
      } catch { /* ignore */ }

      setTimeout(() => {
        const curtain = document.getElementById('cs-glitch-curtain');
        if (curtain) curtain.style.background = '#000000';
      }, 1150);

      setTimeout(() => {
        window.location.href = './secreto.html';
      }, 1450);
    });
  }

  function initGlobalButtonSfx() {
    document.addEventListener('click', (e) => {
      if (e.target.closest('#hqt-volume-widget')) return;
      if (e.target.closest('#cs-unlock-intro')) return;
      if (e.target.closest('#cs-power-secret-btn')) return;
      const interactive = e.target.closest(
        'button, .cs-rail-btn, .cs-mm-card, .cs-store-tile, .cs-track-tile, .cs-drawer-link-btn, .cs-skill-strip, .cs-go-btn, .cs-op-btn'
      );
      if (interactive) {
        playUiButtonSfx();
      }
    });
  }

  function cleanSongTitle(raw) {
    return String(raw || 'Tema sin título')
      .replace(/\s*\(\s*\d+\s*kbit[^)]*\)/gi, '')
      .replace(/\s*\d+\s*kbits?/gi, '')
      .replace(/\.(mp3|m4a|ogg|wav)$/i, '')
      .trim();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('cs-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 3200);
  }

  function getUnlockedSongIds() {
    if (state.profile && Array.isArray(state.profile.unlocked_songs)) {
      return state.profile.unlocked_songs;
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      return Array.isArray(prefs.guestSongs) ? prefs.guestSongs : [];
    } catch {
      return [];
    }
  }

  /* ================= ACCESS GUARD (?preview=1 or admin or enabled or >=23:00 BO) ================= */
  async function checkAccessGuard() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === '1';
    // Temática #2 is officially live
    let isEnabled = true;

    if (sb) {
      const { data: theme } = await sb.from('themes_config').select('enabled').eq('slug', 'tematica-2').maybeSingle();
      if (theme && theme.enabled === false) isEnabled = false;

      const { data: sess } = await sb.auth.getSession();
      if (sess && sess.session) {
        state.user = sess.session.user;
        const { data: prof } = await sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle();
        if (prof) {
          state.profile = prof;
          state.isAdmin = Boolean(prof.is_admin);
        }
      }
    }

    if (isEnabled) return true;
    if (isPreview || state.isAdmin) {
      const banner = document.createElement('div');
      banner.style.cssText = 'position:fixed;bottom:10px;left:50%;transform:translateX(-50%);z-index:9400;background:rgba(14,19,24,0.92);color:#e4ae39;border:1px solid #e4ae39;padding:5px 14px;font-family:"Share Tech Mono",monospace;font-size:11px;letter-spacing:0.08em;pointer-events:none;';
      banner.textContent = '👁 VISTA PREVIA · 2° TEMÁTICA BLOQUEADA PARA VISITANTES';
      document.body.appendChild(banner);
      return true;
    }

    window.location.replace('./index.html');
    return false;
  }

  /* ================= NAVIGATION ================= */
  function switchView(viewName) {
    document.querySelectorAll('.cs-view').forEach((v) => v.classList.remove('is-active'));
    document.querySelectorAll('.cs-rail-btn[data-view]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.view === viewName);
    });
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add('is-active');
  }

  function initNavigation() {
    document.querySelectorAll('.cs-rail-btn[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.querySelectorAll('.cs-store-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.storeTab = tab.dataset.storeTab;
        document.querySelectorAll('.cs-store-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
        renderStoreStrip();
      });
    });

    document.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const isOps = btn.dataset.invTab === 'operaciones';
        document.querySelectorAll('[data-inv-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.getElementById('cs-inv-deseos-pane').hidden = isOps;
        document.getElementById('cs-inv-ops-pane').hidden = !isOps;
      });
    });

    document.getElementById('cs-theme-strip').addEventListener('click', () => {
      switchView('inventario');
      const opsBtn = document.querySelector('[data-inv-tab="operaciones"]');
      if (opsBtn) opsBtn.click();
    });
  }

  /* ================= COUNTDOWN ================= */
  function initCountdown() {
    const targetDate = new Date('2026-12-31T23:59:59-04:00').getTime();
    function tick() {
      if (document.hidden) return;
      const diff = Math.max(0, targetDate - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      document.getElementById('cs-cd-d').textContent = String(d).padStart(2, '0');
      document.getElementById('cs-cd-h').textContent = String(h).padStart(2, '0');
      document.getElementById('cs-cd-m').textContent = String(m).padStart(2, '0');
      document.getElementById('cs-cd-s').textContent = String(s).padStart(2, '0');
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ================= LOBBY NEWS CAROUSEL & STORE STRIP ================= */
  function getNewsSlides() {
    const slides = [
      {
        date: 'OPERACIÓN 02 · CS:GO PANORAMA',
        title: 'Bienvenidos a la 2° Temática: Counter-Strike',
        desc: 'Explora el nuevo menú táctico de HQT con acceso directo a los minijuegos, eventos en vivo, Radio Music Kits y el muro de deseos.',
        img: ''
      }
    ];
    state.events.slice(0, 3).forEach((ev) => {
      const dateStamp = [ev.day, ev.date_label, ev.time_label].filter(Boolean).join(' · ') || 'EVENTO HQT';
      slides.push({
        date: dateStamp,
        title: ev.title || 'Evento de la Comunidad',
        desc: ev.description || 'Participa con la comunidad de HQT y suma puntos para el ranking oficial.',
        img: ev.image_url || ''
      });
    });
    return slides;
  }

  function renderNews() {
    const slides = getNewsSlides();
    const idx = ((state.newsIdx % slides.length) + slides.length) % slides.length;
    const item = slides[idx];
    document.getElementById('cs-news-date').textContent = `${item.date}  ·  [ ${idx + 1} / ${slides.length} ]`;
    document.getElementById('cs-news-title').textContent = item.title;
    document.getElementById('cs-news-desc').textContent = item.desc;

    const vis = document.getElementById('cs-news-visual');
    if (item.img) {
      vis.innerHTML = `<img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.title)}" />`;
    } else {
      vis.innerHTML = `
        <div class="cs-news-visual-fallback">
          <span class="cs-op-tag">OPERACIÓN 02 // PANORAMA UI</span>
          <span class="cs-op-stamp">COUNTER-STRIKE</span>
        </div>`;
    }
  }

  function renderStoreStrip() {
    const box = document.getElementById('cs-store-items');
    if (!box) return;

    if (state.storeTab === 'juegos') {
      box.innerHTML = GAMES.slice(0, 4).map((g, i) => `
        <div class="cs-store-tile" data-quick-game="${i}">
          <div class="cs-store-icon">${i === 0 ? '<span class="cs-stattrak">StatTrak™</span>' : ''}${g.emoji}</div>
          <div class="cs-store-tile-name">${escapeHtml(g.title)}</div>
          <div class="cs-store-tile-sub">▶ Jugar ahora</div>
        </div>
      `).join('');
      box.querySelectorAll('[data-quick-game]').forEach((el) => {
        el.addEventListener('click', () => {
          state.selectedGameIdx = Number(el.dataset.quickGame);
          renderGames();
          switchView('juegos');
        });
      });
      return;
    }

    if (state.storeTab === 'eventos') {
      const list = state.events.slice(0, 4);
      box.innerHTML = list.length ? list.map((ev) => `
        <div class="cs-store-tile" data-go-view="eventos">
          <div class="cs-store-icon">${ev.image_url ? `<img src="${escapeHtml(ev.image_url)}" style="width:100%;height:100%;object-fit:cover;" />` : '📅'}</div>
          <div class="cs-store-tile-name">${escapeHtml(ev.title)}</div>
          <div class="cs-store-tile-sub">${escapeHtml(ev.date_label || ev.day || formatBolivianCountdown(ev))}</div>
        </div>
      `).join('') : '<div style="grid-column:1/-1;font-size:12px;color:#9db0c4;">Sin eventos activos todavía.</div>';
    } else if (state.storeTab === 'radio') {
      const visible = getVisibleSongs().slice(0, 4);
      box.innerHTML = visible.length ? visible.map((s) => `
        <div class="cs-store-tile" data-go-view="radio">
          <div class="cs-store-icon"><span class="cs-stattrak">Music Kit</span>💿</div>
          <div class="cs-store-tile-name">${escapeHtml(cleanSongTitle(s.title))}</div>
          <div class="cs-store-tile-sub">♪ Escuchar</div>
        </div>
      `).join('') : '<div style="grid-column:1/-1;font-size:12px;color:#9db0c4;">Abre la Radio para desbloquear Music Kits.</div>';
    } else {
      box.innerHTML = (state.themes.length ? state.themes : [
        { title: '1° Navidad', slug: 'navidad', enabled: true },
        { title: '2° Counter-Strike', slug: 'tematica-2', enabled: false },
        { title: '3° Brutalista', slug: 'tematica-3', enabled: false }
      ]).map((t) => `
        <div class="cs-store-tile" data-go-ops="1">
          <div class="cs-store-icon">${t.slug === 'navidad' ? '🎄' : (t.slug === 'tematica-2' ? '🎯' : '✦')}</div>
          <div class="cs-store-tile-name">${escapeHtml(t.title)}</div>
          <div class="cs-store-tile-sub">${t.enabled ? 'ACTIVA' : 'CLASIFICADA'}</div>
        </div>
      `).join('');
    }

    box.querySelectorAll('[data-go-view]').forEach((el) => {
      el.addEventListener('click', () => switchView(el.dataset.goView));
    });
    box.querySelectorAll('[data-go-ops]').forEach((el) => {
      el.addEventListener('click', () => {
        switchView('inventario');
        const opsBtn = document.querySelector('[data-inv-tab="operaciones"]');
        if (opsBtn) opsBtn.click();
      });
    });
  }

  /* ================= JUEGOS VIEW ================= */
  function renderGames() {
    const grid = document.getElementById('cs-games-grid');
    if (!grid) return;
    grid.innerHTML = GAMES.map((g, i) => `
      <article class="cs-mm-card ${i === state.selectedGameIdx ? 'is-selected' : ''}" data-game-idx="${i}">
        <div class="cs-mm-card-head">${i === state.selectedGameIdx ? '★ ' : ''}${escapeHtml(g.tag)}</div>
        <div class="cs-mm-card-art"><span class="cs-mm-emoji">${g.emoji}</span></div>
        <div class="cs-mm-card-foot">
          <h3>${escapeHtml(g.title)}</h3>
          <p>${escapeHtml(g.desc)}</p>
          <div class="cs-mm-status">${escapeHtml(g.status)}</div>
        </div>
      </article>
    `).join('');

    grid.querySelectorAll('[data-game-idx]').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedGameIdx = Number(card.dataset.gameIdx);
        renderGames();
      });
    });

    const sel = GAMES[state.selectedGameIdx] || GAMES[0];
    document.getElementById('cs-selected-game-info').textContent = `Modo seleccionado: ${sel.title} · ${sel.status}`;
    const goBtn = document.getElementById('cs-play-go-btn');
    if (sel.locked || !sel.href) {
      goBtn.classList.add('is-disabled');
      goBtn.textContent = 'PRÓXIMAMENTE';
      goBtn.removeAttribute('href');
    } else {
      goBtn.classList.remove('is-disabled');
      goBtn.textContent = 'JUGAR / GO';
      goBtn.href = sel.href;
    }
  }

  /* ================= EVENTOS VIEW (Bolivian UTC-4 Countdown) ================= */
  function parseEventTargetBoliviaMs(ev) {
    if (!ev) return null;
    const monthsMap = {
      ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6,
      JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12,
      ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, SEP: 9, OCT: 10, NOV: 11, DIC: 12
    };
    const dateStr = String(ev.date_label || '').toUpperCase();
    let month = 12;
    for (const [k, v] of Object.entries(monthsMap)) {
      if (dateStr.includes(k)) { month = v; break; }
    }
    const dayMatch = dateStr.match(/\b(\d{1,2})\b/);
    const day = dayMatch ? Number(dayMatch[1]) : (Number(String(ev.num || ev.day || '').replace(/\D/g, '')) || 24);

    const timeStr = String(ev.time_label || '19:00').toUpperCase();
    const tm = timeStr.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/);
    let hh = tm ? Number(tm[1]) : 19;
    const mm = tm && tm[2] ? Number(tm[2]) : 0;
    const ampm = tm && tm[3];
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;

    const year = new Date().getFullYear();
    const pad = (n) => String(n).padStart(2, '0');
    const iso = `${year}-${pad(month)}-${pad(day)}T${pad(hh)}:${pad(mm)}:00-04:00`;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? null : ms;
  }

  function formatBolivianCountdown(ev) {
    const targetMs = parseEventTargetBoliviaMs(ev);
    if (!targetMs) return (ev && ev.time_label) || 'Horario por confirmar';
    const diff = targetMs - Date.now();
    if (diff <= 0) {
      return diff > -3 * 3600 * 1000 ? '¡EN CURSO AHORA!' : 'Evento finalizado';
    }
    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return d > 0 ? `Faltan ${d}d ${h}h ${m}m (Bolivia)` : `Faltan ${h}h ${m}m (Bolivia)`;
  }

  function renderEvents() {
    const grid = document.getElementById('cs-events-grid');
    const info = document.getElementById('cs-selected-event-info');
    const counter = document.getElementById('cs-ev-counter');
    if (!grid) return;

    if (!state.events.length) {
      grid.innerHTML = `<div style="grid-column:1/-1; padding:32px; text-align:center; color:#cfd8e2; background:#161d24;">No hay eventos programados en este momento.</div>`;
      info.textContent = 'Sin eventos programados en la base de datos.';
      counter.textContent = '0 Eventos';
      return;
    }

    const perPage = 3;
    const maxPage = Math.max(0, Math.ceil(state.events.length / perPage) - 1);
    state.eventPage = Math.max(0, Math.min(maxPage, state.eventPage));
    const slice = state.events.slice(state.eventPage * perPage, state.eventPage * perPage + perPage);
    counter.textContent = `★ Página ${state.eventPage + 1} / ${maxPage + 1} (${state.events.length})`;

    grid.innerHTML = slice.map((ev, idx) => {
      const headLabel = [ev.day, ev.date_label].filter(Boolean).join(' · ') || 'EVENTO HQT';
      const timeBadge = ev.time_label ? `🕒 ${ev.time_label} (UTC-4)` : '';
      return `
      <article class="cs-mm-card ${idx === 0 ? 'is-selected' : ''}">
        <div class="cs-mm-card-head">${escapeHtml(headLabel)}</div>
        <div class="cs-mm-card-art">
          ${ev.image_url ? `<img src="${escapeHtml(ev.image_url)}" alt="${escapeHtml(ev.title)}" />` : '<span class="cs-mm-emoji">🎯</span>'}
        </div>
        <div class="cs-mm-card-foot">
          <h3>${escapeHtml(ev.title || 'Evento HQT')}</h3>
          <p>${escapeHtml(ev.description || 'Evento especial de la comunidad.')}</p>
          ${timeBadge ? `<div style="font-family:'Share Tech Mono',monospace; font-size:11px; color:#e4ae39; margin-top:4px;">${escapeHtml(timeBadge)}</div>` : ''}
          <div class="cs-mm-status">⏱ ${escapeHtml(formatBolivianCountdown(ev))}</div>
        </div>
      </article>
    `;
    }).join('');

    info.textContent = `Mostrando ${slice.length} de ${state.events.length} eventos · Hora oficial Bolivia (UTC-4)`;
  }

  /* ================= RADIO VIEW (Music Kits) ================= */
  function getVisibleSongs() {
    return state.songs.filter((s) => isSongUnlocked(s));
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function isEz4EnceSong(song) {
    if (!song) return false;
    return String(song.file_name || '').toLowerCase().includes('ez4ence') ||
      String(song.audio_url || '').toLowerCase().includes('ez4ence') ||
      getSongCodeVariants(song).includes('33');
  }

  function playTrack(index) {
    const list = getVisibleSongs();
    if (!list.length) return;
    const idx = ((index % list.length) + list.length) % list.length;
    const song = list[idx];
    if (!song || !isSongUnlocked(song)) return;
    state.currentTrackIdx = idx;
    pauseMenuBgm();
    state.audio._hqtChannel = 'music';
    state.audio.src = song.audio_url;
    state.audio.play().catch(() => {});
    document.getElementById('cs-radio-now-title').textContent = cleanSongTitle(song.title);
    document.getElementById('cs-radio-play').textContent = '⏸ PAUSA';
    document.getElementById('cs-radio-disc').classList.add('is-playing');
    if (isEz4EnceSong(song)) {
      if (window.HQTCSCharacter && typeof window.HQTCSCharacter.playDance === 'function') {
        const dances = window.HQTCSCharacter.danceAnims || ['Silly_Dancing', 'Swing_Dancing'];
        const pick = dances[Math.floor(Math.random() * dances.length)];
        window.HQTCSCharacter.playDance(pick);
      }
    } else if (window.HQTCSCharacter && typeof window.HQTCSCharacter.stopDance === 'function') {
      window.HQTCSCharacter.stopDance();
    }
    renderRadioTracks();
  }

  function renderRadioTracks() {
    const box = document.getElementById('cs-radio-tracks');
    if (!box) return;
    const visible = getVisibleSongs();
    const lockedCount = state.songs.length - visible.length;

    if (!visible.length && lockedCount === 0) {
      box.innerHTML = `<div style="grid-column:1/-1; padding:24px; background:#161d24; color:#cfd8e2;">Aún no hay Music Kits cargados en el servidor.</div>`;
      return;
    }

    const cardsHtml = visible.map((s, i) => `
      <div class="cs-track-tile ${i === state.currentTrackIdx ? 'is-playing' : ''}" data-track-idx="${i}">
        <div class="cs-track-rarity">${getSongCodeVariants(s).length ? '★ MUSIC KIT DESBLOQUEADO' : 'MUSIC KIT · BASE'}</div>
        <div class="cs-track-title">${escapeHtml(cleanSongTitle(s.title))}</div>
        <div class="cs-track-meta">${escapeHtml(s.duration_label || 'AUDIO HQT')}</div>
      </div>
    `).join('');

    const lockedHtml = lockedCount > 0 ? `
      <div class="cs-track-tile" style="opacity:0.72; border-bottom-color:#4b5563; cursor:default;">
        <div class="cs-track-rarity" style="color:#9db0c4;">🔒 CLASIFICADO</div>
        <div class="cs-track-title">+${lockedCount} tema${lockedCount === 1 ? '' : 's'} oculto${lockedCount === 1 ? '' : 's'}</div>
        <div class="cs-track-meta">Descifra las palabras secretas</div>
      </div>
    ` : '';

    box.innerHTML = cardsHtml + lockedHtml;

    box.querySelectorAll('[data-track-idx]').forEach((el) => {
      el.addEventListener('click', () => playTrack(Number(el.dataset.trackIdx)));
    });
  }

  function initRadioControls() {
    const playBtn = document.getElementById('cs-radio-play');
    const prevBtn = document.getElementById('cs-radio-prev');
    const nextBtn = document.getElementById('cs-radio-next');
    const prog = document.getElementById('cs-radio-progress');
    const disc = document.getElementById('cs-radio-disc');

    playBtn.addEventListener('click', () => {
      if (state.currentTrackIdx < 0) {
        playTrack(0);
        return;
      }
      if (state.audio.paused) {
        pauseMenuBgm();
        state.audio.play().catch(() => {});
        playBtn.textContent = '⏸ PAUSA';
        disc.classList.add('is-playing');
      } else {
        state.audio.pause();
        playBtn.textContent = '▶ PLAY';
        disc.classList.remove('is-playing');
        if (window.HQTCSCharacter && typeof window.HQTCSCharacter.stopDance === 'function') {
          window.HQTCSCharacter.stopDance();
        }
        if (state.menuBgmStarted) startMenuBgm();
      }
    });
    prevBtn.addEventListener('click', () => playTrack(state.currentTrackIdx - 1));
    nextBtn.addEventListener('click', () => playTrack(state.currentTrackIdx + 1));

    state.audio.addEventListener('timeupdate', () => {
      const cur = state.audio.currentTime || 0;
      const dur = state.audio.duration || 0;
      if (dur > 0) prog.value = String(Math.round((cur / dur) * 100));
      document.getElementById('cs-radio-now-time').textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
    });
    state.audio.addEventListener('ended', () => playTrack(state.currentTrackIdx + 1));
    prog.addEventListener('input', () => {
      if (state.audio.duration) {
        state.audio.currentTime = (Number(prog.value) / 100) * state.audio.duration;
      }
    });

    document.getElementById('cs-radio-hint-btn').addEventListener('click', () => {
      const lockedWithHints = state.songs.filter((s) => !isSongUnlocked(s) && s.hint && String(s.hint).trim());
      const hintBox = document.getElementById('cs-radio-hint-box');
      if (!lockedWithHints.length) {
        hintBox.textContent = 'No hay pistas pendientes por desbloquear.';
        return;
      }
      const pick = lockedWithHints[Math.floor(Math.random() * lockedWithHints.length)];
      hintBox.textContent = `💡 Pista: ${pick.hint}`;
    });

    document.getElementById('cs-radio-unlock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = document.getElementById('cs-radio-code-input');
      const norm = normalizeSecretWord(inp.value);
      inp.value = '';
      if (!norm) return;

      const match = state.songs.find((s) => getSongCodeVariants(s).includes(norm));
      if (!match) {
        showToast('Código incorrecto. Usa el botón de pista aleatoria.');
        return;
      }
      if (isSongUnlocked(match)) {
        showToast(`Ya tenías desbloqueado: ${cleanSongTitle(match.title)}`);
        return;
      }

      const primaryCode = getSongCodeVariants(match)[0];
      state.unlockedCodes.push(primaryCode);
      saveUnlockedCodes();

      if (sb && state.user && state.profile) {
        const newExtra = (Number(state.profile.extra_pts) || 0) + 30;
        const { data } = await sb.from('profiles').update({ extra_pts: newExtra }).eq('id', state.user.id).select().single();
        if (data) state.profile = data;
      }

      renderProfileDrawer();
      renderRadioTracks();
      renderStoreStrip();
      showToast(`★ ¡Music Kit desbloqueado! ${cleanSongTitle(match.title)} (+30 PTS)`);
    });
  }

  /* ================= WISHES & OPERATIONS ================= */
  function renderWishes() {
    const grid = document.getElementById('cs-wish-grid');
    if (!grid) return;
    if (!state.wishes.length) {
      grid.innerHTML = `<div style="grid-column:1/-1; padding:24px; background:#161d24; color:#cfd8e2;">Sé el primero en publicar un mensaje en el inventario.</div>`;
      return;
    }
    const palette = [
      { color: '#e4ae39', label: '★ ESPECIAL DORADO' },
      { color: '#eb4b4b', label: 'SECRETO (COVERT)' },
      { color: '#d32ce6', label: 'CLASIFICADO' },
      { color: '#8847ff', label: 'RESTRINGIDO' },
      { color: '#4b69ff', label: 'GRADO MILITAR' }
    ];
    grid.innerHTML = state.wishes.map((w, idx) => {
      const r = palette[idx % palette.length];
      return `
        <article class="cs-wish-tile" style="border-bottom-color:${r.color};">
          <div>
            <div class="cs-wish-rarity" style="color:${r.color};">${r.label}</div>
            <div class="cs-wish-author">${escapeHtml(w.author || 'Agente HQT')}</div>
          </div>
          <p class="cs-wish-msg">"${escapeHtml(w.message || '')}"</p>
          <div class="cs-wish-col">COLECCIÓN HQT 2026</div>
        </article>
      `;
    }).join('');
  }

  function initWishForm() {
    document.querySelectorAll('#cs-rarity-picker .cs-rarity-swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        document.querySelectorAll('#cs-rarity-picker .cs-rarity-swatch').forEach((x) => x.classList.remove('is-selected'));
        sw.classList.add('is-selected');
        state.selectedRarity = { color: sw.dataset.color, label: sw.dataset.label };
      });
    });

    document.getElementById('cs-wish-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const authorEl = document.getElementById('cs-wish-author');
      const textEl = document.getElementById('cs-wish-text');
      const author = authorEl.value.trim();
      const message = textEl.value.trim();
      if (!author || !message) return;

      if (sb) {
        const { error } = await sb.from('wishes').insert([{ author, message }]);
        if (error) {
          showToast('Error al publicar: ' + error.message);
          return;
        }
        textEl.value = '';
        await fetchWishes();
        showToast('★ Deseo publicado en el inventario.');
      }
    });
  }

  function renderOperations() {
    const pane = document.getElementById('cs-inv-ops-pane');
    if (!pane) return;
    const ops = state.themes.length ? state.themes : [
      { slug: 'navidad', title: '1° Temática: Navidad', subtitle: 'Diciembre 2026 · Activa', href: './index.html', enabled: true },
      { slug: 'tematica-2', title: '2° Temática: Counter-Strike', subtitle: 'Edición CS:GO Panorama', href: './tematica-2.html', enabled: false },
      { slug: 'tematica-3', title: '3° Temática: Brutalista Rosado', subtitle: 'Expediente sellado · Muy pronto', href: './tematica-3.html', enabled: false }
    ];

    pane.innerHTML = ops.map((t, i) => {
      const isCurrent = t.slug === 'tematica-2';
      const emblem = t.slug === 'navidad' ? '★' : (t.slug === 'tematica-2' ? 'CS' : '?');
      const isDisabledNavidad = t.slug === 'navidad' && !t.enabled;
      const openHref = (!isDisabledNavidad && (t.enabled || state.isAdmin)) ? t.href : '';
      const badgeState = isCurrent ? 'EN PANTALLA' : (isDisabledNavidad ? 'FINALIZADA' : (t.enabled ? 'ACTIVA' : 'CLASIFICADA'));
      return `
        <article class="cs-op-card ${isCurrent ? 'is-current' : ''}">
          <div class="cs-op-badge">OPERACIÓN 0${i + 1} · ${badgeState}</div>
          <div class="cs-op-emblem">${emblem}</div>
          <div>
            <h3>${escapeHtml(t.title)}</h3>
            <p>${escapeHtml(t.subtitle)}</p>
          </div>
          ${isCurrent
            ? '<span class="cs-op-btn is-active">OPERACIÓN ACTUAL</span>'
            : (openHref
              ? `<a href="${escapeHtml(openHref)}" class="cs-op-btn is-active">ENTRAR A OPERACIÓN</a>`
              : `<span class="cs-op-btn">${isDisabledNavidad ? 'DESHABILITADA' : 'BLOQUEADO'}</span>`)}
        </article>
      `;
    }).join('');
  }

  /* ================= RIGHT DRAWER PROFILE & AUTH MODAL ================= */
  async function reloadCurrentUser(user) {
    state.user = user || null;
    state.profile = null;
    state.isAdmin = false;
    if (sb && state.user) {
      const { data: prof } = await sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle();
      if (prof) {
        state.profile = prof;
        state.isAdmin = Boolean(prof.is_admin);
      }
    }
    renderProfileDrawer();
    renderOperations();
    renderRadioTracks();
    renderAuthModalState();
  }

  const AVATAR_EMOJIS = ['🎯', '🦆', '🔥', '💀', '🦊', '🐱', '👑', '⚡', '🎮', '🕵️', '🤖', '🎄'];
  let pendingAvatarVal = '';

  function renderAvatarContent(el, avatarVal) {
    if (!el) return;
    const val = String(avatarVal || '🎯');
    if (val.startsWith('data:image/') || val.startsWith('http://') || val.startsWith('https://')) {
      el.innerHTML = `<img src="${escapeHtml(val)}" alt="Avatar" class="cs-avatar-img" />`;
    } else {
      el.textContent = val;
    }
  }

  function renderAvatarPicker() {
    const box = document.getElementById('cs-avatar-picker');
    if (!box) return;
    box.innerHTML = AVATAR_EMOJIS.map((em) => `
      <button type="button" class="cs-av-opt ${pendingAvatarVal === em ? 'is-selected' : ''}" data-pick-av="${em}">${em}</button>
    `).join('');
    box.querySelectorAll('[data-pick-av]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingAvatarVal = btn.dataset.pickAv;
        renderAvatarContent(document.getElementById('cs-prof-avatar'), pendingAvatarVal);
        renderAvatarPicker();
      });
    });
  }

  function renderAuthModalState() {
    const outBox = document.getElementById('cs-auth-logged-out');
    const inBox = document.getElementById('cs-auth-logged-in');
    const title = document.getElementById('cs-modal-title');
    if (!outBox || !inBox) return;

    if (state.user && state.profile) {
      outBox.hidden = true;
      inBox.hidden = false;
      title.textContent = 'MI PERFIL DE OPERADOR // HQT';
      const pts = computeProfilePoints(state.profile);
      pendingAvatarVal = state.profile.avatar || '🎯';
      renderAvatarContent(document.getElementById('cs-prof-avatar'), pendingAvatarVal);
      document.getElementById('cs-prof-name').textContent = state.profile.username || 'Operador HQT';
      document.getElementById('cs-prof-pts').textContent = `${pts} PTS TOTALES`;
      const nameInp = document.getElementById('cs-prof-name-input');
      if (nameInp) nameInp.value = state.profile.username || '';
      renderAvatarPicker();

      const adminLink = document.getElementById('cs-prof-admin-link');
      if (adminLink) adminLink.hidden = !state.isAdmin;

      const eggsBox = document.getElementById('cs-prof-eggs');
      const eggsHeader = document.getElementById('cs-prof-eggs-header');
      const found = Array.isArray(state.profile.found_eggs) ? state.profile.found_eggs : [];
      const totalEggs = state.eggsConfig.length || 21;
      if (eggsHeader) eggsHeader.textContent = `EASTER EGGS DESBLOQUEADOS (${found.length} / ${totalEggs}):`;

      if (!found.length) {
        eggsBox.innerHTML = '<span style="font-size:12px; color:#8b9bb0;">Aún no descubriste secretos. Explora la Zona Secreta (los secretos bloqueados permanecen ocultos).</span>';
      } else {
        eggsBox.innerHTML = found.map((id) => {
          const cfg = state.eggsConfig.find((e) => e.id === id);
          const label = cfg ? cfg.title : id.replace('egg-', '').toUpperCase();
          return `<div class="cs-egg-chip"><span>★ ${escapeHtml(label)}</span><span style="color:#4dff88; font-size:10px;">+30 PTS</span></div>`;
        }).join('');
      }
    } else {
      outBox.hidden = false;
      inBox.hidden = true;
      title.textContent = 'CUENTA DE OPERADOR // HQT';
    }
  }

  function openAuthModal() {
    const modal = document.getElementById('cs-auth-modal');
    if (!modal) return;
    renderAuthModalState();
    modal.hidden = false;
  }

  function closeAuthModal() {
    const modal = document.getElementById('cs-auth-modal');
    if (modal) modal.hidden = true;
  }

  function initAuthModal() {
    const railBtn = document.getElementById('cs-rail-account-btn');
    const drawerBtn = document.getElementById('cs-drawer-auth-btn');
    const closeBtn = document.getElementById('cs-modal-close');
    const modal = document.getElementById('cs-auth-modal');
    if (railBtn) railBtn.addEventListener('click', openAuthModal);
    if (drawerBtn) drawerBtn.addEventListener('click', openAuthModal);
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeAuthModal(); });

    let authMode = 'login';
    const submitBtn = document.getElementById('cs-auth-submit');
    document.querySelectorAll('[data-cs-auth-mode]').forEach((tab) => {
      tab.addEventListener('click', () => {
        authMode = tab.dataset.csAuthMode;
        document.querySelectorAll('[data-cs-auth-mode]').forEach((t) => t.classList.toggle('is-active', t === tab));
        if (submitBtn) submitBtn.textContent = authMode === 'login' ? 'ENTRAR A LA OPERACIÓN' : 'CREAR CUENTA AL INSTANTE';
      });
    });

    const gBtn = document.getElementById('cs-btn-google');
    if (gBtn) {
      gBtn.addEventListener('click', async () => {
        if (!sb) return;
        const { error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin + '/tematica-2.html',
            queryParams: { prompt: 'select_account' }
          }
        });
        if (error) showToast('Error Google: ' + error.message);
      });
    }

    const form = document.getElementById('cs-auth-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb) return;
        const username = document.getElementById('cs-auth-username').value.trim();
        const email = document.getElementById('cs-auth-email').value.trim();
        const password = document.getElementById('cs-auth-password').value;

        if (window.ESTACIONES_CONFIG && username.toUpperCase() === window.ESTACIONES_CONFIG.ADMIN_USERNAME) {
          const { data, error } = await sb.auth.signInWithPassword({
            email: window.ESTACIONES_CONFIG.ADMIN_EMAIL,
            password
          });
          if (error || !data.user) {
            showToast('Contraseña incorrecta para ADMIN.');
            return;
          }
          form.reset();
          await reloadCurrentUser(data.user);
          showToast('★ Sesión ADMIN iniciada.');
          closeAuthModal();
          return;
        }

        if (!email) {
          showToast('Ingresa tu correo electrónico.');
          return;
        }

        if (authMode === 'register') {
          if (password.length < 6) {
            showToast('Usa una contraseña de al menos 6 caracteres.');
            return;
          }
          submitBtn.disabled = true;
          submitBtn.textContent = 'CREANDO CUENTA...';
          try {
            const displayName = username || email.split('@')[0];
            const { data: fnData, error: fnErr } = await sb.functions.invoke('instant-signup', {
              body: { email, password, username: displayName }
            });
            if (fnErr || (fnData && fnData.error)) {
              showToast((fnData && fnData.error) || (fnErr && fnErr.message) || 'Error creando cuenta.');
              return;
            }
            const { data: sData, error: sErr } = await sb.auth.signInWithPassword({ email, password });
            if (sErr || !sData.user) {
              showToast('Cuenta creada. Ahora inicia sesión.');
              return;
            }
            form.reset();
            await reloadCurrentUser(sData.user);
            await fetchLeaderboard();
            showToast('★ ¡Cuenta creada y conectada!');
            closeAuthModal();
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'CREAR CUENTA AL INSTANTE';
          }
          return;
        }

        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          showToast('Correo o contraseña incorrectos.');
          return;
        }
        form.reset();
        await reloadCurrentUser(data.user);
        showToast('★ ¡Sesión iniciada!');
        closeAuthModal();
      });
    }

    const logoutBtn = document.getElementById('cs-btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        if (!sb) return;
        await sb.auth.signOut();
        await reloadCurrentUser(null);
        showToast('Sesión cerrada.');
        closeAuthModal();
      });
    }

    // Upload custom profile photo (resized to 128x128 JPEG dataURL)
    const photoInp = document.getElementById('cs-prof-photo-input');
    if (photoInp) {
      photoInp.addEventListener('change', (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = 128; c.height = 128;
            const g = c.getContext('2d');
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            g.drawImage(img, sx, sy, side, side, 0, 0, 128, 128);
            pendingAvatarVal = c.toDataURL('image/jpeg', 0.82);
            renderAvatarContent(document.getElementById('cs-prof-avatar'), pendingAvatarVal);
            renderAvatarPicker();
            showToast('Foto lista. Presiona GUARDAR para aplicar.');
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
        photoInp.value = '';
      });
    }

    // Save edited username & avatar to Supabase
    const editForm = document.getElementById('cs-prof-edit-form');
    if (editForm) {
      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb || !state.user) return;
        const newName = document.getElementById('cs-prof-name-input').value.trim();
        if (!newName) return;
        const saveBtn = document.getElementById('cs-prof-save-btn');
        saveBtn.disabled = true;
        saveBtn.textContent = 'GUARDANDO...';
        try {
          const { data, error } = await sb
            .from('profiles')
            .update({ username: newName, avatar: pendingAvatarVal || '🎯' })
            .eq('id', state.user.id)
            .select()
            .single();
          if (error) {
            showToast('Error al guardar perfil: ' + error.message);
            return;
          }
          if (data) state.profile = data;
          renderProfileDrawer();
          renderAuthModalState();
          await fetchLeaderboard();
          showToast('★ ¡Perfil actualizado!');
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = '💾 GUARDAR';
        }
      });
    }

    if (sb) {
      sb.auth.onAuthStateChange((_ev, sess) => {
        setTimeout(() => {
          reloadCurrentUser(sess ? sess.user : null);
        }, 0);
      });
    }
  }

  function renderProfileDrawer() {
    const nameEl = document.getElementById('cs-user-name');
    const avEl = document.getElementById('cs-user-avatar');
    const rankEl = document.getElementById('cs-user-rank');
    const xpEl = document.getElementById('cs-user-xp');
    const authBtn = document.getElementById('cs-drawer-auth-btn');

    if (state.profile) {
      const pts = computeProfilePoints(state.profile);
      const lvl = Math.max(1, Math.floor(pts / 100) + 1);
      const pct = Math.min(100, pts % 100);
      nameEl.textContent = state.profile.username || 'Agente HQT';
      renderAvatarContent(avEl, state.profile.avatar || '🎯');
      if (window.HQTPrestige) {
        const P = window.HQTPrestige;
        const info = P.getDisplayPrestige(state.profile, pts);
        P.applyEquippedTheme(info.theme, info.isUnverified);
        rankEl.textContent = info.isUnverified
          ? `⚠ SIN VERIFICAR · ${pts} PTS`
          : `${info.rank.badge} ${info.rank.code} ${info.rank.short} · ${pts} PTS · ×${info.multiplier.toFixed(2)}`;
      } else {
        rankEl.textContent = `Rango ${lvl} · ${pts} PTS`;
      }
      xpEl.style.width = `${Math.max(8, pct)}%`;
      if (authBtn) {
        authBtn.textContent = '👤 VER MI PERFIL';
        authBtn.classList.add('secondary');
      }
      const authorInp = document.getElementById('cs-wish-author');
      if (authorInp && !authorInp.value) authorInp.value = state.profile.username || '';
    } else {
      nameEl.textContent = 'Invitado CS';
      avEl.textContent = '🎯';
      rankEl.textContent = 'Sin sesión · 0 PTS';
      xpEl.style.width = '10%';
      if (authBtn) {
        authBtn.textContent = '🔑 INICIAR SESIÓN';
        authBtn.classList.remove('secondary');
      }
    }
  }

  function renderLeaderboardAvatarHtml(avatarVal, rankIdx) {
    const val = String(avatarVal || '🎯').trim();
    const topClass = rankIdx === 0 ? ' is-top1' : (rankIdx === 1 ? ' is-top2' : (rankIdx === 2 ? ' is-top3' : ''));
    const isImage = val.startsWith('data:image/') || val.startsWith('http://') || val.startsWith('https://');
    if (isImage) {
      return `<div class="cs-lb-avatar${topClass}"><img src="${escapeHtml(val)}" alt="Avatar" loading="lazy" decoding="async" onerror="this.replaceWith(document.createTextNode('🎯'))" /></div>`;
    }
    return `<div class="cs-lb-avatar${topClass}">${escapeHtml(val || '🎯')}</div>`;
  }

  function renderLeaderboard() {
    const list = document.getElementById('cs-leaderboard-list');
    if (!list) return;
    if (!state.leaderboard.length) {
      list.innerHTML = `<div class="cs-player-row"><div><strong>Sin puntajes aún</strong><small>Juega para entrar al Top</small></div></div>`;
      return;
    }
    const P = window.HQTPrestige;
    list.innerHTML = state.leaderboard.slice(0, 6).map((p, idx) => {
      const info = P ? P.getDisplayPrestige(p, p.points) : null;
      const isUnverified = Boolean(info && info.isUnverified);
      const titleTag = info && info.title && !isUnverified
        ? ` <span class="hqt-title-tag" style="margin-left:4px;">${escapeHtml(info.title)}</span>`
        : '';
      const eggBadges = P
        ? P.renderLeaderboardEggBadgesHtml(p.found_eggs, p.username, isUnverified, './')
        : '';
      const subLine = info
        ? (isUnverified
            ? '<span style="color:#94a3b8;">⚠ SIN VERIFICAR · Sello de Desconocido</span>'
            : `<span style="color:${info.rank.color};">${info.rank.badge} ${info.rank.code} ${info.rank.short}</span> · ${info.eggCount} secretos`)
        : 'En línea · HQT CS:GO';
      return `
      <div class="cs-player-row ${isUnverified ? 'is-unverified' : ''}">
        <div class="cs-player-left">
          ${renderLeaderboardAvatarHtml(p.avatar, idx)}
          <div class="cs-player-meta">
            <strong>#${idx + 1} ${escapeHtml(p.username || 'Agente')}${eggBadges}${titleTag}</strong>
            <small>${subLine}</small>
          </div>
        </div>
        <span class="cs-player-pts">${Number(p.points) || 0} PTS</span>
      </div>
    `;
    }).join('');
  }

  /* ================= SUPABASE FETCHERS ================= */
  async function fetchEvents() {
    if (!sb) return;
    const { data } = await sb.from('events').select('*').order('created_at', { ascending: false });
    state.events = data || [];
    renderNews();
    renderEvents();
    renderStoreStrip();
  }

  async function fetchSongs() {
    if (!sb) return;
    const { data } = await sb.from('songs').select('*').order('created_at', { ascending: true });
    state.songs = data || [];
    renderRadioTracks();
    renderStoreStrip();
  }

  async function fetchWishes() {
    if (!sb) return;
    const { data } = await sb.from('wishes').select('*').order('created_at', { ascending: false }).limit(24);
    state.wishes = data || [];
    renderWishes();
  }

  async function fetchThemes() {
    if (!sb) return;
    const { data } = await sb.from('themes_config').select('*').order('sort_order', { ascending: true });
    state.themes = data || [];
    renderOperations();
    renderStoreStrip();
  }

  async function fetchEggsConfig() {
    if (!sb) return;
    const { data } = await sb.from('easter_eggs_config').select('id, title, sort_order').order('sort_order', { ascending: true });
    state.eggsConfig = data || [];
    renderAuthModalState();
  }

  async function fetchLeaderboard() {
    if (!sb) return;
    const { data } = await sb.from('profiles').select('username, found_eggs, extra_pts, avatar, code_fragments, equipped_theme, equipped_title');
    const ranked = (data || [])
      .map((p) => ({ ...p, points: computeProfilePoints(p) }))
      .sort((a, b) => b.points - a.points)
      .slice(0, 8);
    state.leaderboard = ranked;
    renderLeaderboard();
  }

  /* ================= EASTER EGG "33" (33 CLICKS AL OPERADOR 3D) ================= */
  function playEz4EnceImmediately() {
    pauseMenuBgm();
    const visible = getVisibleSongs();
    const ezIdx = visible.findIndex((s) => isEz4EnceSong(s));
    const ezUrl = (ezIdx >= 0 && visible[ezIdx].audio_url) ? visible[ezIdx].audio_url : './assets/csgo/ez4ence.m4a';
    const ezTitle = (ezIdx >= 0 && visible[ezIdx].title) ? cleanSongTitle(visible[ezIdx].title) : 'EZ4ENCE — The Verkkars';

    if (ezIdx >= 0) state.currentTrackIdx = ezIdx;
    state.audio._hqtChannel = 'music';
    const alreadyLoaded = String(state.audio.src || '').toLowerCase().includes('ez4ence');
    if (!alreadyLoaded) {
      state.audio.src = ezUrl;
      state.audio.currentTime = 0;
    }
    state.audio.play().catch(() => {});

    const titleEl = document.getElementById('cs-radio-now-title');
    const playBtn = document.getElementById('cs-radio-play');
    const disc = document.getElementById('cs-radio-disc');
    if (titleEl) titleEl.textContent = ezTitle;
    if (playBtn) playBtn.textContent = '⏸ PAUSA';
    if (disc) disc.classList.add('is-playing');
  }

  function initOperator33EasterEgg() {
    window.addEventListener('hqt-operator-dance-play', () => {
      if (state.audio.paused || !String(state.audio.src || '').toLowerCase().includes('ez4ence')) {
        playEz4EnceImmediately();
      }
    });

    window.addEventListener('hqt-easter-egg-33', async () => {
      // 1) Desbloquear código "33" para la Radio (EZ4ENCE)
      if (!state.unlockedCodes.includes('33')) {
        state.unlockedCodes.push('33');
        saveUnlockedCodes();
      }

      // 2) Reproducir EZ4ENCE INMEDIATAMENTE dentro del gesto del clic (antes de cualquier await)
      playEz4EnceImmediately();
      renderRadioTracks();
      renderStoreStrip();

      // 3) Registrar Easter Egg "egg-33" en el perfil de Supabase (+30 PTS automáticos)
      let newlyUnlockedEgg = false;
      if (sb && state.user && state.profile) {
        const curEggs = Array.isArray(state.profile.found_eggs) ? [...state.profile.found_eggs] : [];
        if (!curEggs.includes('egg-33')) {
          curEggs.push('egg-33');
          newlyUnlockedEgg = true;
          const { data } = await sb
            .from('profiles')
            .update({ found_eggs: curEggs })
            .eq('id', state.user.id)
            .select()
            .single();
          if (data) state.profile = data;
        }
      }

      // 4) Actualizar Perfil y Leaderboard
      renderProfileDrawer();
      renderAuthModalState();
      fetchLeaderboard();

      showToast(
        newlyUnlockedEgg
          ? '★ EASTER EGG "33" DESBLOQUEADO (+30 PTS) · 💃 ¡EZ4ENCE sonando y añadido a la Radio!'
          : '💃 ¡EASTER EGG "33" ACTIVADO · EZ4ENCE sonando y disponible en la Radio!'
      );
      if (window.HQTPrestige && newlyUnlockedEgg) {
        window.HQTPrestige.showEggAchievementToast('egg-33');
      }
    });
  }

  /* ================= BOOT ================= */
  document.addEventListener('DOMContentLoaded', async () => {
    const allowed = await checkAccessGuard();
    if (!allowed) return;

    initUnlockIntro();
    initPowerSecretTrigger();
    initGlobalButtonSfx();
    initNavigation();
    initAuthModal();
    initCountdown();
    initRadioControls();
    initWishForm();
    initOperator33EasterEgg();

    document.getElementById('cs-news-prev').addEventListener('click', () => { state.newsIdx -= 1; renderNews(); });
    document.getElementById('cs-news-next').addEventListener('click', () => { state.newsIdx += 1; renderNews(); });
    document.getElementById('cs-ev-prev').addEventListener('click', () => { state.eventPage -= 1; renderEvents(); });
    document.getElementById('cs-ev-next').addEventListener('click', () => { state.eventPage += 1; renderEvents(); });

    renderProfileDrawer();
    renderGames();
    renderNews();
    renderStoreStrip();

    await Promise.all([fetchEvents(), fetchSongs(), fetchWishes(), fetchThemes(), fetchEggsConfig(), fetchLeaderboard()]);
    dataReadyFlag = true;
    const p3d = window.__hqt3dLoadState ? window.__hqt3dLoadState.progress : 15;
    updateUnlockGateUI(Math.round(p3d * 0.8 + 20), window.__hqt3dLoadState ? window.__hqt3dLoadState.label : 'CARGANDO OPERADOR 3D...');
  });
})();
