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
      tag: 'MODO DJ · 30 PTS / TEMA',
      title: 'Adivina el Tema',
      desc: 'Escucha fragmentos cortos y escribe el nombre del tema o autor antes de quedarte sin intentos.',
      emoji: '🎧',
      href: './juegos/adivina.html',
      status: 'Catálogo DJ · En línea'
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
      id: 'soon',
      tag: 'PRÓXIMA ACTUALIZACIÓN',
      title: 'Más Juegos Próximamente',
      desc: 'Nuevos modos tácticos en preparación para la comunidad de HQT.',
      emoji: '🔒',
      href: '',
      status: 'Bloqueado · Muy pronto',
      locked: true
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
    leaderboard: [],
    selectedGameIdx: 0,
    eventPage: 0,
    newsIdx: 0,
    storeTab: 'juegos',
    selectedRarity: { color: '#e4ae39', label: '★ ESPECIAL DORADO' },
    currentTrackIdx: -1,
    audio: new Audio(),
    menuBgm: new Audio('./assets/csgo/csgo-theme.m4a'),
    menuBgmStarted: false
  };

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
  let unlockEnterReady = false;

  function updateUnlockGateUI(pct, label) {
    const bar = document.getElementById('cs-unlock-bar-fill');
    const status = document.getElementById('cs-unlock-status');
    const btn = document.getElementById('cs-unlock-enter-btn');
    if (bar && typeof pct === 'number') {
      bar.style.transition = 'width 0.25s ease';
      bar.style.width = `${Math.max(5, Math.min(100, pct))}%`;
    }
    if (status && label) status.textContent = label;

    if (dataReadyFlag && model3dReadyFlag && !unlockEnterReady) {
      unlockEnterReady = true;
      if (bar) bar.style.width = '100%';
      if (status) status.textContent = '✓ OPERACIÓN 02 LISTA · TODO CARGADO';
      if (btn) {
        btn.disabled = false;
        btn.textContent = '▶ ENTRAR AL LOBBY / GO';
      }
    }
  }

  function initUnlockIntro() {
    const intro = document.getElementById('cs-unlock-intro');
    const btn = document.getElementById('cs-unlock-enter-btn');
    if (!intro || !btn) {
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
      if (!unlockEnterReady) {
        dataReadyFlag = true;
        model3dReadyFlag = true;
        updateUnlockGateUI(100, '✓ OPERACIÓN 02 LISTA');
      }
    }, 12000);

    let closed = false;
    function enterLobby() {
      if (closed || !unlockEnterReady) return;
      closed = true;
      playUiButtonSfx();
      startMenuBgm();
      if (window.HQTCSCharacter && typeof window.HQTCSCharacter.forceResize === 'function') {
        window.HQTCSCharacter.forceResize();
      }
      intro.classList.add('is-closing');
      setTimeout(() => intro.remove(), 580);
    }

    btn.addEventListener('click', enterLobby);
    window.addEventListener('keydown', (e) => {
      if (!closed && unlockEnterReady && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        enterLobby();
      }
    });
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

  /* ================= ACCESS GUARD (?preview=1 or admin or enabled) ================= */
  async function checkAccessGuard() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === '1';
    let isEnabled = false;

    if (sb) {
      const { data: theme } = await sb.from('themes_config').select('enabled').eq('slug', 'tematica-2').maybeSingle();
      if (theme && theme.enabled) isEnabled = true;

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
      slides.push({
        date: `EVENTO · ${ev.event_date || ev.day_label || 'PRÓXIMAMENTE'}`,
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
          <div class="cs-store-tile-sub">${escapeHtml(formatBolivianCountdown(ev.event_date))}</div>
        </div>
      `).join('') : '<div style="grid-column:1/-1;font-size:12px;color:#9db0c4;">Sin eventos activos todavía.</div>';
    } else if (state.storeTab === 'radio') {
      const unlocked = getUnlockedSongIds();
      const visible = state.songs.filter((s) => !s.locked || unlocked.includes(s.id)).slice(0, 4);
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
  function formatBolivianCountdown(eventDateStr) {
    if (!eventDateStr) return 'Fecha por confirmar';
    let target = new Date(eventDateStr);
    if (Number.isNaN(target.getTime())) {
      target = new Date(`${eventDateStr}T20:00:00-04:00`);
    }
    if (Number.isNaN(target.getTime())) return eventDateStr;
    const diff = target.getTime() - Date.now();
    if (diff <= 0) return 'Evento ya iniciado / finalizado';
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `Faltan ${d}d ${h}h ${m}m (Hora Bolivia)`;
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

    grid.innerHTML = slice.map((ev, idx) => `
      <article class="cs-mm-card ${idx === 0 ? 'is-selected' : ''}">
        <div class="cs-mm-card-head">${escapeHtml(ev.day_label || ev.event_date || 'EVENTO HQT')}</div>
        <div class="cs-mm-card-art">
          ${ev.image_url ? `<img src="${escapeHtml(ev.image_url)}" alt="${escapeHtml(ev.title)}" />` : '<span class="cs-mm-emoji">🎯</span>'}
        </div>
        <div class="cs-mm-card-foot">
          <h3>${escapeHtml(ev.title || 'Evento HQT')}</h3>
          <p>${escapeHtml(ev.description || 'Evento especial de la comunidad.')}</p>
          <div class="cs-mm-status">⏱ ${escapeHtml(formatBolivianCountdown(ev.event_date))}</div>
        </div>
      </article>
    `).join('');

    info.textContent = `Mostrando ${slice.length} de ${state.events.length} eventos · Hora oficial Bolivia (UTC-4)`;
  }

  /* ================= RADIO VIEW (Music Kits) ================= */
  function getVisibleSongs() {
    const unlocked = getUnlockedSongIds();
    return state.songs.filter((s) => !s.locked || unlocked.includes(s.id));
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function playTrack(index) {
    const list = getVisibleSongs();
    if (!list.length) return;
    const idx = ((index % list.length) + list.length) % list.length;
    const song = list[idx];
    state.currentTrackIdx = idx;
    pauseMenuBgm();
    state.audio._hqtChannel = 'music';
    state.audio.src = song.audio_url;
    state.audio.play().catch(() => {});
    document.getElementById('cs-radio-now-title').textContent = cleanSongTitle(song.title);
    document.getElementById('cs-radio-play').textContent = '⏸ PAUSA';
    document.getElementById('cs-radio-disc').classList.add('is-playing');
    renderRadioTracks();
  }

  function renderRadioTracks() {
    const box = document.getElementById('cs-radio-tracks');
    if (!box) return;
    const visible = getVisibleSongs();
    const lockedCount = state.songs.length - visible.length;

    if (!visible.length) {
      box.innerHTML = `<div style="grid-column:1/-1; padding:24px; background:#161d24; color:#cfd8e2;">Aún no tienes Music Kits desbloqueados. Usa el botón de pista aleatoria para descubrir la palabra secreta.</div>`;
      return;
    }

    box.innerHTML = visible.map((s, i) => `
      <div class="cs-track-tile ${i === state.currentTrackIdx ? 'is-playing' : ''}" data-track-idx="${i}">
        <div class="cs-track-rarity">${s.locked ? '★ MUSIC KIT DESBLOQUEADO' : 'MUSIC KIT · BASE'}</div>
        <div class="cs-track-title">${escapeHtml(cleanSongTitle(s.title))}</div>
        <div class="cs-track-meta">${escapeHtml(s.duration || 'AUDIO HQT')}</div>
      </div>
    `).join('') + (lockedCount > 0 ? `
      <div class="cs-track-tile" style="opacity:0.65; border-bottom-color:#4b5563; cursor:default;">
        <div class="cs-track-rarity" style="color:#9db0c4;">CLASIFICADO</div>
        <div class="cs-track-title">+${lockedCount} tema(s) oculto(s)</div>
        <div class="cs-track-meta">Descifra las palabras secretas</div>
      </div>
    ` : '');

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
      const unlocked = getUnlockedSongIds();
      const lockedWithHints = state.songs.filter((s) => s.locked && !unlocked.includes(s.id) && s.secret_hint);
      const hintBox = document.getElementById('cs-radio-hint-box');
      if (!lockedWithHints.length) {
        hintBox.textContent = 'No hay pistas pendientes por desbloquear.';
        return;
      }
      const pick = lockedWithHints[Math.floor(Math.random() * lockedWithHints.length)];
      hintBox.textContent = `💡 Pista: ${pick.secret_hint}`;
    });

    document.getElementById('cs-radio-unlock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = document.getElementById('cs-radio-code-input');
      const raw = inp.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      inp.value = '';
      if (!raw) return;

      const unlocked = getUnlockedSongIds();
      const match = state.songs.find((s) => {
        if (!s.locked || !s.secret_word) return false;
        const words = String(s.secret_word).split(/[,;\n|]+/).map((w) => w.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).filter(Boolean);
        return words.includes(raw);
      });

      if (!match) {
        showToast('Código incorrecto. Usa el botón de pista aleatoria.');
        return;
      }
      if (unlocked.includes(match.id)) {
        showToast(`Ya tenías desbloqueado: ${cleanSongTitle(match.title)}`);
        return;
      }

      if (sb && state.user && state.profile) {
        const updatedSongs = [...unlocked, match.id];
        const newPts = (Number(state.profile.points) || 0) + 30;
        const { data } = await sb.from('profiles').update({ unlocked_songs: updatedSongs, points: newPts }).eq('id', state.user.id).select().single();
        if (data) state.profile = data;
      } else {
        try {
          const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
          prefs.guestSongs = [...unlocked, match.id];
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(prefs));
        } catch { /* ignore */ }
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
      const openHref = t.enabled || state.isAdmin ? t.href : '';
      return `
        <article class="cs-op-card ${isCurrent ? 'is-current' : ''}">
          <div class="cs-op-badge">OPERACIÓN 0${i + 1} · ${isCurrent ? 'EN PANTALLA' : (t.enabled ? 'ACTIVA' : 'CLASIFICADA')}</div>
          <div class="cs-op-emblem">${emblem}</div>
          <div>
            <h3>${escapeHtml(t.title)}</h3>
            <p>${escapeHtml(t.subtitle)}</p>
          </div>
          ${isCurrent
            ? '<span class="cs-op-btn is-active">OPERACIÓN ACTUAL</span>'
            : (openHref
              ? `<a href="${escapeHtml(openHref)}" class="cs-op-btn is-active">ENTRAR A OPERACIÓN</a>`
              : '<span class="cs-op-btn">BLOQUEADO</span>')}
        </article>
      `;
    }).join('');
  }

  /* ================= RIGHT DRAWER PROFILE & LEADERBOARD ================= */
  function renderProfileDrawer() {
    const nameEl = document.getElementById('cs-user-name');
    const avEl = document.getElementById('cs-user-avatar');
    const rankEl = document.getElementById('cs-user-rank');
    const xpEl = document.getElementById('cs-user-xp');

    if (state.profile) {
      const pts = Number(state.profile.points) || 0;
      const lvl = Math.max(1, Math.floor(pts / 100) + 1);
      const pct = Math.min(100, pts % 100);
      nameEl.textContent = state.profile.username || 'Agente HQT';
      avEl.textContent = state.profile.avatar || '🎯';
      rankEl.textContent = `Rango ${lvl} · ${pts} PTS`;
      xpEl.style.width = `${Math.max(8, pct)}%`;
      const authorInp = document.getElementById('cs-wish-author');
      if (authorInp && !authorInp.value) authorInp.value = state.profile.username || '';
    } else {
      nameEl.textContent = 'Invitado CS';
      avEl.textContent = '🎯';
      rankEl.textContent = 'Sin sesión · 0 PTS';
      xpEl.style.width = '10%';
    }
  }

  function renderLeaderboard() {
    const list = document.getElementById('cs-leaderboard-list');
    if (!list) return;
    if (!state.leaderboard.length) {
      list.innerHTML = `<div class="cs-player-row"><div><strong>Sin puntajes aún</strong><small>Juega para entrar al Top</small></div></div>`;
      return;
    }
    list.innerHTML = state.leaderboard.slice(0, 6).map((p, idx) => `
      <div class="cs-player-row">
        <div>
          <strong>#${idx + 1} ${escapeHtml(p.username || 'Agente')}</strong>
          <small>En línea · HQT CS:GO</small>
        </div>
        <span class="cs-player-pts">${Number(p.points) || 0} PTS</span>
      </div>
    `).join('');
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

  async function fetchLeaderboard() {
    if (!sb) return;
    const { data } = await sb.from('profiles').select('username, points, avatar').order('points', { ascending: false }).limit(8);
    state.leaderboard = data || [];
    renderLeaderboard();
  }

  /* ================= BOOT ================= */
  document.addEventListener('DOMContentLoaded', async () => {
    const allowed = await checkAccessGuard();
    if (!allowed) return;

    initUnlockIntro();
    initPowerSecretTrigger();
    initGlobalButtonSfx();
    initNavigation();
    initCountdown();
    initRadioControls();
    initWishForm();

    document.getElementById('cs-news-prev').addEventListener('click', () => { state.newsIdx -= 1; renderNews(); });
    document.getElementById('cs-news-next').addEventListener('click', () => { state.newsIdx += 1; renderNews(); });
    document.getElementById('cs-ev-prev').addEventListener('click', () => { state.eventPage -= 1; renderEvents(); });
    document.getElementById('cs-ev-next').addEventListener('click', () => { state.eventPage += 1; renderEvents(); });

    renderProfileDrawer();
    renderGames();
    renderNews();
    renderStoreStrip();

    await Promise.all([fetchEvents(), fetchSongs(), fetchWishes(), fetchThemes(), fetchLeaderboard()]);
    dataReadyFlag = true;
    const p3d = window.__hqt3dLoadState ? window.__hqt3dLoadState.progress : 15;
    updateUnlockGateUI(Math.round(p3d * 0.8 + 20), window.__hqt3dLoadState ? window.__hqt3dLoadState.label : 'CARGANDO OPERADOR 3D...');
  });
})();
