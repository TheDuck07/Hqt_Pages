/* =========================================================
   ESTACIONES — VOL. 01 · NAVIDAD EN EL CAOS
   Live Supabase Backend: Auth (Google + Email + ADMIN),
   Postgres Realtime, Storage (.mp3/.mov/.ogg & Images),
   Multi-Player Leaderboard & 6 Playable Minigames
========================================================= */
(() => {
  'use strict';

  const THEME_SLUG = 'navidad';
  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v6';
  const sb = window.getSupabaseClient();

  /* =========================================================
     TEMPLATES (SHOWN ONLY WHEN DB TABLES ARE EMPTY)
  ========================================================= */
  const TEMPLATE_EVENTS = [
    {
      id: 'tpl-ev-10',
      day: 'DÍA 10',
      num: '10',
      date_label: '★ JUEVES 10 DE DICIEMBRE ★',
      title: 'NOCHE DE LUCES Y VILLANCICOS',
      description: 'Plantilla de evento. Inicia sesión como ADMIN para agregar eventos reales con título, imagen, descripción, URL y hora.',
      time_label: '19:00 HRS',
      event_url: '',
      image_url: '',
      isTemplate: true
    }
  ];

  const TEMPLATE_WISHES = [
    {
      id: 'tpl-w-1',
      author: 'PLANTILLA · SOFÍA M.',
      message: '¡QUE ESTA NAVIDAD TRAIGA SALUD, MÚSICA Y PROYECTOS INCREÍBLES PARA TODOS!',
      pinned: true,
      approved: true,
      isTemplate: true
    },
    {
      id: 'tpl-w-2',
      author: 'PLANTILLA · VALENTINA G.',
      message: '¡FELICES FIESTAS A TODOS! YA QUIERO VER LA 2° TEMÁTICA.',
      pinned: false,
      approved: true,
      isTemplate: true
    }
  ];

  const TEMPLATE_TRACKS = [
    {
      id: 'tpl-trk-1',
      title: 'NOCHE DE PAZ (PLANTILLA)',
      subtitle: 'PLANTILLA DEMO · SUBE TUS .MP3/.MOV/.OGG EN ADMIN',
      bpm: 108,
      audio_url: null,
      secret_code: null,
      isTemplate: true,
      notes: [392, 440, 392, 329.63, 0, 392, 440, 392, 329.63, 0, 587.33, 587.33, 493.88, 0, 523.25, 392]
    },
    {
      id: 'tpl-trk-2',
      title: 'TEMA SECRETO (PLANTILLA)',
      subtitle: 'PLANTILLA BLOQUEADA · PALABRA: MOLESTARAPATO',
      bpm: 128,
      audio_url: null,
      secret_code: 'MOLESTARAPATO',
      isTemplate: true,
      notes: [440, 523.25, 659.25, 880, 783.99, 659.25, 587.33, 659.25, 440, 523.25, 783.99, 880, 1046.5, 880, 783.99, 659.25]
    }
  ];

  /* =========================================================
     LOCAL + REMOTE STATE
  ========================================================= */
  function loadLocalPrefs() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveLocalPrefs() {
    try {
      localStorage.setItem(
        LOCAL_CACHE_KEY,
        JSON.stringify({
          unlockedCodes: state.unlockedCodes,
          guestEggs: state.guestEggs,
          guestExtraPts: state.guestExtraPts,
          guestBestScores: state.guestBestScores,
          guestIslandItems: state.guestIslandItems,
          prankCount: state.prankCount,
          pranksUsed: state.pranksUsed
        })
      );
    } catch {
      // ignore
    }
  }

  const localPrefs = loadLocalPrefs();

  const state = {
    authUser: null,
    profile: null, // row from public.profiles when logged in
    isAdmin: false,
    events: [],
    currentEventIndex: 0,
    songs: [],
    wishes: [],
    profiles: [], // global leaderboard from public.profiles
    eggsConfig: [],
    themesConfig: [],
    unlockedCodes: Array.isArray(localPrefs.unlockedCodes) ? localPrefs.unlockedCodes : [],
    guestEggs: Array.isArray(localPrefs.guestEggs) ? localPrefs.guestEggs : [],
    guestExtraPts: Number(localPrefs.guestExtraPts) || 0,
    guestBestScores: localPrefs.guestBestScores || { rapidos: 0, isla: 0, adivina: 0, esquiva: 0, encuentra: 0, gay: 0 },
    guestIslandItems: Array.isArray(localPrefs.guestIslandItems) ? localPrefs.guestIslandItems : [],
    prankCount: Number(localPrefs.prankCount) || 0,
    pranksUsed: Array.isArray(localPrefs.pranksUsed) ? localPrefs.pranksUsed : []
  };

  function getActiveEvents() {
    return state.events.length ? state.events : TEMPLATE_EVENTS;
  }

  function getActiveSongs() {
    return state.songs.length ? state.songs : TEMPLATE_TRACKS;
  }

  function formatCleanSongTitle(str) {
    return String(str || '')
      .replace(/\s*[(\[]\s*\d+\s*(kbit|kbps|kb\/s)[^)\]]*[)\]]\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeSecretWord(str) {
    return String(str || '')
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
    return variants.some((v) => state.unlockedCodes.includes(v));
  }

  function getMyFoundEggs() {
    if (state.profile && Array.isArray(state.profile.found_eggs)) return state.profile.found_eggs;
    return state.guestEggs;
  }

  function getMyExtraPts() {
    if (state.profile) return Number(state.profile.extra_pts) || 0;
    return state.guestExtraPts;
  }

  function getMyBestScores() {
    if (state.profile && state.profile.best_scores) return state.profile.best_scores;
    return state.guestBestScores;
  }

  function getMyTotalPoints() {
    return getMyFoundEggs().length * 30 + getMyExtraPts();
  }

  /* =========================================================
     AUDIO SFX & UI HELPERS
  ========================================================= */
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration = 0.14, type = 'triangle', vol = 0.15) {
    const ctx = getAudioCtx();
    if (!ctx || !freq) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playEggChime() {
    playTone(523.25, 0.12, 'triangle', 0.16);
    setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.16), 90);
    setTimeout(() => playTone(783.99, 0.14, 'triangle', 0.18), 180);
    setTimeout(() => playTone(1046.5, 0.26, 'sine', 0.2), 270);
  }

  function showToast(title, body, icon = '✨', isEgg = false) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${isEgg ? 'toast-egg' : ''}`;
    el.innerHTML = `<span class="toast-icon">${icon}</span><div><div class="toast-title">${title}</div><div class="toast-body">${body}</div></div>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(30px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  }

  /* =========================================================
     SUPABASE DATA SYNC & REALTIME
  ========================================================= */
  async function syncProfileToDb(patch) {
    if (!sb || !state.authUser) return;
    const { data, error } = await sb
      .from('profiles')
      .update(patch)
      .eq('id', state.authUser.id)
      .select()
      .single();
    if (!error && data) {
      state.profile = data;
      state.isAdmin = Boolean(data.is_admin);
    }
  }

  async function loadUserProfile(user) {
    state.authUser = user;
    if (!user || !sb) {
      state.profile = null;
      state.isAdmin = false;
      updateNavbarAuth();
      updateHudAndScores();
      renderAdminView();
      return;
    }

    let { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();

    // Ensure profile exists if trigger hadn't run
    if (!data) {
      const fallbackName =
        (user.user_metadata && (user.user_metadata.username || user.user_metadata.full_name || user.user_metadata.name)) ||
        (user.email ? user.email.split('@')[0] : 'Participante');
      const res = await sb
        .from('profiles')
        .insert({ id: user.id, username: fallbackName })
        .select()
        .single();
      data = res.data;
    }

    state.profile = data;
    state.isAdmin = Boolean(data && data.is_admin);

    // Merge guest progress into newly logged-in account once
    if (data && (state.guestEggs.length || state.guestExtraPts > 0)) {
      const mergedEggs = Array.from(new Set([...(data.found_eggs || []), ...state.guestEggs]));
      const mergedPts = (Number(data.extra_pts) || 0) + state.guestExtraPts;
      state.guestEggs = [];
      state.guestExtraPts = 0;
      saveLocalPrefs();
      await syncProfileToDb({ found_eggs: mergedEggs, extra_pts: mergedPts });
    }

    updateNavbarAuth();
    updateHudAndScores();
    renderProfile();
    renderAdminView();
    await fetchWishes(); // Admin sees hidden wishes too
  }

  async function fetchEvents() {
    if (!sb) return;
    const { data } = await sb.from('events').select('*').eq('theme_slug', THEME_SLUG).order('created_at', { ascending: true });
    state.events = data || [];
    renderCurrentEvent();
    if (state.isAdmin) renderAdminEvents();
  }

  async function fetchSongs() {
    if (!sb) return;
    const { data } = await sb.from('songs').select('*').eq('theme_slug', THEME_SLUG).order('created_at', { ascending: true });
    state.songs = data || [];
    renderPlaylist();
    if (!isMusicPlaying) {
      const songs = getActiveSongs();
      const firstUnlocked = songs.findIndex((s) => isSongUnlocked(s));
      if (firstUnlocked >= 0) selectTrack(firstUnlocked, false);
    }
    if (state.isAdmin) renderAdminSongs();
  }

  async function fetchWishes() {
    if (!sb) return;
    const { data } = await sb
      .from('wishes')
      .select('*')
      .eq('theme_slug', THEME_SLUG)
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false });
    state.wishes = data || [];
    renderWishes();
    if (state.isAdmin) renderAdminWishes();
  }

  async function fetchLeaderboard() {
    if (!sb) return;
    const { data } = await sb.from('profiles').select('id, username, avatar, avatar_url, extra_pts, found_eggs, is_admin, code_fragments, equipped_theme, equipped_title');
    state.profiles = data || [];
    renderLeaderboard();
  }

  async function fetchEggsConfig() {
    if (!sb) return;
    const { data } = await sb.from('easter_eggs_config').select('*').order('sort_order', { ascending: true });
    state.eggsConfig = data || [];
    if (state.isAdmin) renderAdminEggs();
    renderProfile();
    renderLeaderboard();
  }

  async function fetchThemesConfig() {
    if (!sb) return;
    const { data } = await sb.from('themes_config').select('*').order('sort_order', { ascending: true });
    state.themesConfig = data || [];
    renderThemesGallery();
    if (state.isAdmin) renderAdminThemes();
  }

  function renderThemesGallery() {
    const t2 = state.themesConfig.find((t) => t.slug === 'tematica-2');
    const t3 = state.themesConfig.find((t) => t.slug === 'tematica-3');

    const t2Enabled = Boolean(t2 && t2.enabled);
    const t2Badge = document.getElementById('theme-2-badge');
    const t2Sym = document.getElementById('theme-2-symbol');
    const t2Title = document.getElementById('theme-2-title');
    const t2Sub = document.getElementById('theme-2-sub');
    const t2Btn = document.getElementById('theme-2-btn');
    if (t2Badge && t2Btn) {
      t2Badge.textContent = t2Enabled ? '● HABILITADA' : 'PRÓXIMAMENTE';
      t2Sym.textContent = t2Enabled ? 'CS' : '?';
      t2Title.textContent = t2Enabled ? '2° TEMÁTICA: CS:GO' : '2° TEMÁTICA';
      t2Sub.textContent = t2Enabled ? 'Edición Counter-Strike · Activa' : 'Bloqueada hasta que Admin la habilite';
      t2Btn.hidden = !t2Enabled;
    }

    const t3Enabled = Boolean(t3 && t3.enabled);
    const t3Badge = document.getElementById('theme-3-badge');
    const t3Sym = document.getElementById('theme-3-symbol');
    const t3Title = document.getElementById('theme-3-title');
    const t3Sub = document.getElementById('theme-3-sub');
    const t3Btn = document.getElementById('theme-3-btn');
    if (t3Badge && t3Btn) {
      t3Badge.textContent = t3Enabled ? '● HABILITADA' : 'MUY PRONTO';
      t3Sym.textContent = t3Enabled ? '✦' : '?';
      t3Title.textContent = t3Enabled ? '3° TEMÁTICA: ROSADO' : '3° TEMÁTICA';
      t3Sub.textContent = t3Enabled ? 'Edición Brutalista Rosado · Activa' : 'Bloqueada hasta que Admin la habilite';
      t3Btn.hidden = !t3Enabled;
    }
  }

  async function fetchAllData() {
    await Promise.all([fetchEvents(), fetchSongs(), fetchWishes(), fetchLeaderboard(), fetchEggsConfig(), fetchThemesConfig()]);
  }

  function initRealtime() {
    if (!sb) return;
    sb.channel('estaciones-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, fetchEvents)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'songs' }, fetchSongs)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wishes' }, fetchWishes)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, fetchLeaderboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'easter_eggs_config' }, fetchEggsConfig)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'themes_config' }, fetchThemesConfig)
      .subscribe();
  }

  /* =========================================================
     NAVIGATION
  ========================================================= */
  function switchView(viewName, scrollTargetId = null) {
    document.querySelectorAll('.app-view').forEach((v) => v.classList.remove('is-active'));
    const targetView = document.getElementById(`view-${viewName}`);
    if (targetView) targetView.classList.add('is-active');

    document.querySelectorAll('.nav-link').forEach((link) => {
      const isMatch = link.dataset.view === viewName && (!scrollTargetId || link.dataset.scroll === scrollTargetId);
      link.classList.toggle('is-active', isMatch);
    });

    document.getElementById('nav-links').classList.remove('is-open');

    if (viewName === 'landing' && scrollTargetId) {
      setTimeout(() => {
        const el = document.getElementById(scrollTargetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (viewName === 'profile') renderProfile();
    if (viewName === 'admin') renderAdminView();
  }

  function initNavigation() {
    document.querySelectorAll('[data-view]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (el.tagName === 'A') e.preventDefault();
        const view = el.dataset.view;
        const scrollId = el.dataset.scroll || null;
        if (el.id === 'nav-auth-btn' && state.authUser) {
          switchView(state.isAdmin ? 'admin' : 'profile');
          return;
        }
        switchView(view, scrollId);
      });
    });

    document.querySelectorAll('[data-scroll]:not([data-view])').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        switchView('landing', el.dataset.scroll);
      });
    });

    document.getElementById('nav-mobile-toggle').addEventListener('click', () => {
      document.getElementById('nav-links').classList.toggle('is-open');
    });
  }

  function isImageAvatarVal(v) {
    const s = String(v || '').trim();
    return s.startsWith('data:image/') || s.startsWith('http://') || s.startsWith('https://');
  }

  function getProfileAvatarImage(prof) {
    if (!prof) return null;
    if (isImageAvatarVal(prof.avatar_url)) return String(prof.avatar_url).trim();
    if (isImageAvatarVal(prof.avatar)) return String(prof.avatar).trim();
    return null;
  }

  function updateNavbarAuth() {
    const label = document.getElementById('nav-auth-label');
    const adminNavBtn = document.getElementById('nav-admin-btn');
    if (adminNavBtn) adminNavBtn.hidden = !state.isAdmin;

    if (window.HQTPrestige && state.profile) {
      const info = window.HQTPrestige.getDisplayPrestige(state.profile, getMyTotalPoints());
      window.HQTPrestige.applyEquippedTheme(info.theme, info.isUnverified);
      window.HQTPrestige.notifyUnseenEggRewards(Array.isArray(state.profile.found_eggs) ? state.profile.found_eggs : []);
    }

    if (state.isAdmin) {
      label.textContent = '★ ADMIN ACTIVO';
    } else if (state.profile) {
      const imgUrl = getProfileAvatarImage(state.profile);
      const uname = escapeHtml((state.profile.username || 'AGENTE').toUpperCase());
      if (imgUrl) {
        label.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="" style="width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:6px;border:1.5px solid rgba(0,0,0,0.3);" /><span>${uname}</span>`;
      } else {
        const em = escapeHtml(state.profile.avatar || '🎅');
        label.innerHTML = `<span>${em} ${uname}</span>`;
      }
    } else {
      label.textContent = 'INICIAR SESIÓN →';
    }
  }

  /* =========================================================
     POINTS & EASTER EGGS
  ========================================================= */
  function updateHudAndScores() {
    const scores = getMyBestScores();
    Object.entries(scores).forEach(([game, score]) => {
      const el = document.querySelector(`[data-best="${game}"]`);
      if (el) el.textContent = score;
    });

    renderLeaderboard();
  }

  async function addPoints(pts, gameKey = null, gameScore = null) {
    if (state.profile) {
      const nextPts = (Number(state.profile.extra_pts) || 0) + pts;
      const nextBest = { ...(state.profile.best_scores || {}) };
      if (gameKey && gameScore !== null && gameScore > (nextBest[gameKey] || 0)) {
        nextBest[gameKey] = gameScore;
      }
      state.profile.extra_pts = nextPts;
      state.profile.best_scores = nextBest;
      updateHudAndScores();
      await syncProfileToDb({ extra_pts: nextPts, best_scores: nextBest });
      fetchLeaderboard();
    } else {
      state.guestExtraPts += pts;
      if (gameKey && gameScore !== null && gameScore > (state.guestBestScores[gameKey] || 0)) {
        state.guestBestScores[gameKey] = gameScore;
      }
      saveLocalPrefs();
      updateHudAndScores();
    }
  }

  async function triggerEasterEgg(eggId) {
    const egg = state.eggsConfig.find((e) => e.id === eggId);
    if (!egg) return;
    if (!egg.active) {
      showToast('Easter Egg Desactivado', 'El administrador desactivó este Easter Egg.', '🔒');
      return;
    }
    const foundList = getMyFoundEggs();
    if (foundList.includes(eggId)) {
      showToast('Ya encontrado', `${egg.icon} ${egg.title} ya está en tu colección.`, egg.icon);
      return;
    }

    const updated = [...foundList, eggId];
    if (state.profile) {
      state.profile.found_eggs = updated;
      await syncProfileToDb({ found_eggs: updated });
      fetchLeaderboard();
    } else {
      state.guestEggs = updated;
      saveLocalPrefs();
    }

    playEggChime();
    showToast('¡EASTER EGG ENCONTRADO! +30 PTS', `${egg.icon} Desbloqueaste: ${egg.title}`, '🥚', true);
    updateHudAndScores();
  }

  function initEasterEggHotspots() {
    document.querySelectorAll('[data-egg-id]').forEach((btn) => {
      btn.addEventListener('click', () => triggerEasterEgg(btn.dataset.eggId));
    });
  }

  /* =========================================================
     04 - COUNTDOWN
  ========================================================= */
  function initCountdown() {
    const target = new Date('2026-12-25T00:00:00').getTime();
    const dEl = document.getElementById('cd-days');
    const hEl = document.getElementById('cd-hours');
    const mEl = document.getElementById('cd-minutes');
    const sEl = document.getElementById('cd-seconds');

    function tick() {
      let diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / 86400000); diff %= 86400000;
      const hours = Math.floor(diff / 3600000); diff %= 3600000;
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      dEl.textContent = String(days).padStart(2, '0');
      hEl.textContent = String(hours).padStart(2, '0');
      mEl.textContent = String(mins).padStart(2, '0');
      sEl.textContent = String(secs).padStart(2, '0');
    }
    tick();
    setInterval(tick, 1000);
  }

  /* =========================================================
     05 - STAGE EVENT SHOWCASE
  ========================================================= */
  let eventCountdownTimer = null;

  function parseEventTargetBoliviaMs(ev) {
    if (!ev) return null;
    const monthsMap = {
      ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6,
      JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12,
      ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, SEP: 9, OCT: 10, NOV: 11, DIC: 12
    };
    const dateStr = (ev.date_label || '').toUpperCase();
    let month = 12;
    for (const [k, v] of Object.entries(monthsMap)) {
      if (dateStr.includes(k)) { month = v; break; }
    }
    const dayMatch = dateStr.match(/\b(\d{1,2})\b/);
    const day = dayMatch ? Number(dayMatch[1]) : (Number(String(ev.num || '').replace(/\D/g, '')) || 24);

    // Parse time_label (e.g. "15:00HRS", "19:30 HRS", "7:00PM", "15H")
    const timeStr = (ev.time_label || '19:00').toUpperCase();
    const tm = timeStr.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/);
    let hh = tm ? Number(tm[1]) : 19;
    const mm = tm && tm[2] ? Number(tm[2]) : 0;
    const ampm = tm && tm[3];
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;

    const year = new Date().getFullYear();
    const pad = (n) => String(n).padStart(2, '0');
    // Bolivia Time is UTC-04:00 (America/La_Paz)
    const iso = `${year}-${pad(month)}-${pad(day)}T${pad(hh)}:${pad(mm)}:00-04:00`;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? null : ms;
  }

  function updateEventCountdownDisplay(ev) {
    const el = document.getElementById('event-reward');
    if (!el) return;
    const targetMs = parseEventTargetBoliviaMs(ev);
    if (!targetMs) {
      el.textContent = 'PRÓXIMAMENTE';
      return;
    }
    const diff = targetMs - Date.now();
    if (diff <= 0) {
      el.textContent = diff > -3 * 3600 * 1000 ? '¡EN CURSO AHORA!' : 'FINALIZADO';
      return;
    }
    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    el.textContent = d > 0 ? `${d}D ${pad(h)}H ${pad(m)}M ${pad(s)}S` : `${pad(h)}H ${pad(m)}M ${pad(s)}S`;
  }

  function renderCurrentEvent() {
    const events = getActiveEvents();
    if (!events.length) return;
    if (state.currentEventIndex >= events.length) state.currentEventIndex = 0;
    if (state.currentEventIndex < 0) state.currentEventIndex = events.length - 1;

    const ev = events[state.currentEventIndex];
    const prevEv = events[(state.currentEventIndex - 1 + events.length) % events.length];
    const nextEv = events[(state.currentEventIndex + 1) % events.length];

    document.getElementById('event-day-stamp').textContent = ev.day || `DÍA ${state.currentEventIndex + 1}`;
    document.getElementById('event-bg-num').textContent = ev.num || (ev.day || '').replace(/\D/g, '') || '10';
    document.getElementById('event-prev-btn').textContent = `← ${prevEv.day || 'ANTERIOR'}`;
    document.getElementById('event-date-pill').textContent = ev.date_label || '★ EVENTO NAVIDEÑO ★';
    document.getElementById('event-next-btn').textContent = `${nextEv.day || 'SIGUIENTE'} →`;
    document.getElementById('event-title').textContent = ev.title;
    document.getElementById('event-desc').textContent = ev.description || '';
    document.getElementById('event-time').textContent = ev.time_label || '19:00 HRS';

    // Live Bolivian Time (UTC-4) Countdown
    updateEventCountdownDisplay(ev);
    if (eventCountdownTimer) clearInterval(eventCountdownTimer);
    eventCountdownTimer = setInterval(() => updateEventCountdownDisplay(ev), 1000);

    const locEl = document.getElementById('event-location');
    if (locEl) locEl.textContent = ev.event_url ? 'ABRIR ENLACE ↗' : 'EN ESCENA';

    const rsvpBtn = document.getElementById('btn-event-rsvp');
    rsvpBtn.textContent = ev.event_url ? 'IR AL ENLACE DEL EVENTO ↗' : 'UNIRME AL ACTO DE HOY →';

    const imgEl = document.getElementById('event-stage-img');
    if (ev.image_url) {
      imgEl.src = ev.image_url;
      imgEl.classList.add('is-custom-cover');
    } else {
      imgEl.src = './assets/reindeer.png';
      imgEl.classList.remove('is-custom-cover');
    }
  }

  function initEventShowcase() {
    renderCurrentEvent();
    document.getElementById('event-prev-btn').addEventListener('click', () => {
      const events = getActiveEvents();
      state.currentEventIndex = (state.currentEventIndex - 1 + events.length) % events.length;
      renderCurrentEvent();
    });
    document.getElementById('event-next-btn').addEventListener('click', () => {
      const events = getActiveEvents();
      state.currentEventIndex = (state.currentEventIndex + 1) % events.length;
      renderCurrentEvent();
    });
    document.getElementById('btn-event-rsvp').addEventListener('click', () => {
      const ev = getActiveEvents()[state.currentEventIndex];
      if (ev && ev.event_url) {
        window.open(ev.event_url, '_blank', 'noopener,noreferrer');
        return;
      }
      playTone(659.25, 0.14, 'triangle', 0.14);
      showToast('¡Inscrito al Acto de Hoy!', `Te esperamos en "${ev.title}" (${ev.time_label}).`, '🎄');
    });
  }

  /* =========================================================
     06 - BENTO WISH WALL (LIVE SUPABASE REALTIME)
  ========================================================= */
  function renderWishes() {
    const approvedReal = state.wishes.filter((w) => w.approved !== false);
    const displayList = [...approvedReal];
    if (displayList.length === 0) displayList.push(...TEMPLATE_WISHES);
    else if (displayList.length === 1) displayList.push(TEMPLATE_WISHES[1]);

    const featured = displayList[0];
    const secondary = displayList[1];

    if (featured) {
      const tag = featured.isTemplate ? 'PLANTILLA · ' : '★ DESEO DESTACADO · ';
      document.getElementById('featured-wish-author').textContent = `${tag}${featured.author.toUpperCase()}`;
      document.getElementById('featured-wish-text').textContent = `“${featured.message.toUpperCase()}”`;
    }
    if (secondary) {
      const tag = secondary.isTemplate ? 'PLANTILLA · ' : 'DESEO · ';
      document.getElementById('secondary-wish-author').textContent = `${tag}${secondary.author.toUpperCase()}`;
      document.getElementById('secondary-wish-text').textContent = `“${secondary.message.toUpperCase()}”`;
    }

    document.getElementById('bento-wish-count').textContent = approvedReal.length
      ? `${approvedReal.length} DESEO${approvedReal.length === 1 ? '' : 'S'} EN VIVO`
      : 'PLANTILLA DE MURO · ¡SÉ EL PRIMERO!';

    // Show ALL approved community wishes in the live grid so everyone sees every wish immediately!
    document.getElementById('wishes-grid').innerHTML = approvedReal
      .map(
        (w) => `
      <div class="community-wish-mini ${w.pinned ? 'is-pinned' : ''}">
        <span class="mono-label">${w.pinned ? '★ FIJADO' : 'MURO EN VIVO'}</span>
        <p>“${escapeHtml(w.message)}”</p>
        <strong>— ${escapeHtml(w.author)}</strong>
      </div>
    `
      )
      .join('');
  }

  function initWishWall() {
    renderWishes();
    document.getElementById('wish-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const authorEl = document.getElementById('wish-author');
      const messageEl = document.getElementById('wish-message');
      const author = (authorEl.value.trim() || (state.profile && state.profile.username) || 'INVITADO').slice(0, 40);
      const message = messageEl.value.trim().slice(0, 220);
      if (!message || !sb) return;

      const { error } = await sb.from('wishes').insert({
        theme_slug: THEME_SLUG,
        user_id: state.authUser ? state.authUser.id : null,
        author,
        message,
        pinned: false,
        approved: true
      });

      if (error) {
        showToast('Error al publicar', error.message, '⚠️');
        return;
      }

      e.target.reset();
      await addPoints(25);
      await fetchWishes();
      playTone(783.99, 0.16, 'triangle', 0.15);
      showToast('¡Deseo publicado en vivo! +25 PTS', 'Todos los visitantes ya pueden ver tu deseo.', '🎁');
    });

    document.getElementById('btn-open-advent').addEventListener('click', () => {
      playEggChime();
      showToast('Puerta #10 Abierta 🎄', 'Explora la web, encuentra los 12 Easter Eggs y desbloquea canciones secretas.', '🚪');
    });
  }

  /* =========================================================
     07 - MOLESTAR A PATO
  ========================================================= */
  function initMolestarPato() {
    const monitor = document.getElementById('pato-cam-monitor');
    const fxLayer = document.getElementById('pato-cam-fx');
    const speech = document.getElementById('pato-speech');
    const counterEl = document.getElementById('pato-prank-counter');
    const moodEl = document.getElementById('pato-mood-label');
    if (counterEl) counterEl.textContent = state.prankCount;

    const prankMap = {
      broma: {
        msg: '"¡EY! ¿Quién mandó esa broma en vivo a mi pantalla?! 😂"',
        mood: 'ASUSTADO',
        emojis: ['😂', '🚨', '🦆', '💥'],
        sound: () => { playTone(320, 0.12, 'sawtooth', 0.14); setTimeout(() => playTone(220, 0.2, 'sawtooth', 0.14), 120); }
      },
      sonido: {
        msg: '"¡CUAC! ¡Bajen el volumen de esos sonidos sorpresa! 🔔"',
        mood: 'ATURDIDO',
        emojis: ['🔔', '📣', '🎵', '🦆'],
        sound: () => { playTone(880, 0.1, 'square', 0.12); setTimeout(() => playTone(1174, 0.16, 'square', 0.12), 100); }
      },
      reto: {
        msg: '"¡Reto con cámara aceptado! 10 segundos de baile navideño 🎅"',
        mood: 'BAILANDO',
        emojis: ['🎅', '🕺', '⭐', '🎄'],
        sound: () => { playTone(523.25, 0.1, 'triangle', 0.15); setTimeout(() => playTone(659.25, 0.15, 'triangle', 0.15), 100); }
      },
      especial: {
        msg: '"¡ACCIONES ESPECIALES ACTIVADAS! ¡Modo disco en #molestar-a-pato! ❄️"',
        mood: 'MODO CAOS',
        emojis: ['❄️', '🎉', '✨', '🔥'],
        disco: true,
        sound: () => { playTone(440, 0.1, 'sawtooth', 0.12); setTimeout(() => playTone(659, 0.1, 'sawtooth', 0.12), 90); setTimeout(() => playTone(880, 0.18, 'sawtooth', 0.14), 180); }
      }
    };

    const runPrank = (key) => {
      const cfg = prankMap[key];
      if (!cfg || !monitor || !counterEl || !speech || !moodEl || !fxLayer) return;
      state.prankCount += 1;
      if (!state.pranksUsed.includes(key)) state.pranksUsed.push(key);
      saveLocalPrefs();

      if (counterEl) counterEl.textContent = state.prankCount;
      speech.textContent = cfg.msg;
      moodEl.textContent = cfg.mood;
      cfg.sound();

      monitor.classList.remove('is-shaking');
      void monitor.offsetWidth;
      monitor.classList.add('is-shaking');
      if (cfg.disco) {
        monitor.classList.add('is-disco');
        setTimeout(() => monitor.classList.remove('is-disco'), 2400);
      }

      for (let i = 0; i < 8; i++) {
        const span = document.createElement('span');
        span.className = 'fx-burst-emoji';
        span.textContent = cfg.emojis[i % cfg.emojis.length];
        span.style.left = `${12 + Math.random() * 76}%`;
        span.style.bottom = `${10 + Math.random() * 35}%`;
        fxLayer.appendChild(span);
        setTimeout(() => span.remove(), 1450);
      }
    };

    document.querySelectorAll('[data-prank]').forEach((btn) => {
      btn.addEventListener('click', () => runPrank(btn.dataset.prank));
    });

    const randomPrankBtn = document.getElementById('btn-trigger-random-prank');
    if (randomPrankBtn) {
      randomPrankBtn.addEventListener('click', () => {
        const keys = Object.keys(prankMap);
        runPrank(keys[Math.floor(Math.random() * keys.length)]);
      });
    }

    const joinDiscordBtn = document.getElementById('btn-join-discord');
    if (joinDiscordBtn) {
      joinDiscordBtn.addEventListener('click', () => {
        playTone(659.25, 0.14, 'triangle', 0.15);
        showToast('Canal #molestar-a-pato', 'Conéctate de 7:00 PM a 23:00 PM en Discord con cámara.', '🎙️');
      });
    }
  }

  /* =========================================================
     08 - GLOBAL LIVE LEADERBOARD (FROM SUPABASE PROFILES)
  ========================================================= */
  function getSortedLeaderboard() {
    const badges = ['★ LÍDER NAVIDEÑO', '02 · CAZADOR DE EGGS', '03 · REY DE BROMAS', '04 · EXPLORADOR', '05 · ACTIVO', '06 · PARTICIPANTE'];
    const rows = state.profiles.map((p) => {
      const eggs = Array.isArray(p.found_eggs) ? p.found_eggs.length : 0;
      const pts = eggs * 30 + (Number(p.extra_pts) || 0);
      return {
        id: p.id,
        name: p.username || 'PARTICIPANTE',
        eggs,
        found_eggs: Array.isArray(p.found_eggs) ? p.found_eggs : [],
        pts,
        code_fragments: p.code_fragments,
        equipped_theme: p.equipped_theme,
        equipped_title: p.equipped_title,
        isMe: Boolean(state.authUser && p.id === state.authUser.id)
      };
    });

    // If guest, show their local preview row too
    if (!state.authUser) {
      rows.push({
        id: 'guest',
        name: 'TÚ (INVITADO)',
        eggs: getMyFoundEggs().length,
        pts: getMyTotalPoints(),
        isMe: true
      });
    }

    return rows
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 12)
      .map((r, i) => ({ ...r, badge: badges[i] || `TOP #${i + 1}` }));
  }

  function renderLeaderboard() {
    const container = document.getElementById('leaderboard-rows');
    const all = getSortedLeaderboard();

    if (!all.length) {
      container.innerHTML = `<div class="lb-row"><span class="mono-label">Aún no hay participantes registrados. ¡Crea tu cuenta para estrenar la tabla!</span></div>`;
      return;
    }

    const totalEggs = Math.max(1, state.eggsConfig.length);
    const P = window.HQTPrestige;
    container.innerHTML = all
      .map((p, idx) => {
        const rank = idx + 1;
        const pct = Math.min(100, Math.round((p.eggs / totalEggs) * 100));
        const info = P ? P.getDisplayPrestige(p, p.pts) : null;
        const isUnverified = Boolean(info && info.isUnverified);
        const titleTag = info && info.title && !isUnverified
          ? `<span class="hqt-title-tag">${escapeHtml(info.title)}</span>`
          : '';
        const eggBadges = P
          ? P.renderLeaderboardEggBadgesHtml(p.found_eggs, p.name, isUnverified, './')
          : '';
        const badgeHtml = info
          ? P.renderSecurityBadgeHtml(info.rank, isUnverified)
          : `<span class="lb-badge">${escapeHtml(p.badge)}</span>`;
        return `
        <div class="lb-row rank-${rank} ${p.isMe ? 'is-me' : ''} ${isUnverified ? 'is-unverified' : ''}">
          <span class="lb-pos-box">${String(rank).padStart(2, '0')}</span>
          <div class="lb-player">
            <span class="lb-dot"></span>
            <span class="lb-name">${escapeHtml(p.name.toUpperCase())}${eggBadges}${titleTag}${p.isMe ? '<span class="lb-tag-me">TÚ</span>' : ''}</span>
          </div>
          <div class="lb-eggs-col">
            <span class="mono-label">${String(p.eggs).padStart(2, '0')} / ${String(totalEggs).padStart(2, '0')} EGGS</span>
            <div class="lb-eggs-bar"><div class="lb-eggs-fill" style="width:${pct}%"></div></div>
          </div>
          <span class="lb-pts">${p.pts.toLocaleString('es-ES')} PTS</span>
          <div class="lb-badge-col">${badgeHtml}</div>
        </div>
      `;
      })
      .join('');
  }

  /* =========================================================
     10 - MÚSICA (SUPABASE STORAGE .MP3/.MOV/.OGG + HEAD BOB)
  ========================================================= */
  let currentTrackIdx = 0;
  let isMusicPlaying = false;
  let synthStepIdx = 0;
  let synthTimer = null;
  let rhythmCtx = null;
  let rhythmAnalyser = null;
  let rhythmSource = null;
  let rhythmRafId = null;
  let rhythmTiltDir = 1;
  let rhythmLastPeak = 0;

  function getRealAudioEl() {
    const el = document.getElementById('real-audio-player');
    if (el && !el.crossOrigin) el.crossOrigin = 'anonymous';
    return el;
  }

  function ensureRhythmAnalyser(audioEl) {
    if (!audioEl || rhythmAnalyser) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      rhythmCtx = new Ctx();
      rhythmAnalyser = rhythmCtx.createAnalyser();
      rhythmAnalyser.fftSize = 128;
      rhythmAnalyser.smoothingTimeConstant = 0.72;
      rhythmSource = rhythmCtx.createMediaElementSource(audioEl);
      rhythmSource.connect(rhythmAnalyser);
      rhythmAnalyser.connect(rhythmCtx.destination);
    } catch {
      rhythmAnalyser = null;
    }
  }

  function startLiveBeatDance() {
    if (rhythmRafId) cancelAnimationFrame(rhythmRafId);
    const charImg = document.querySelector('#rhythm-character-box .rhythm-reindeer-bob');
    const eqBars = document.querySelectorAll('#rhythm-character-box .rhythm-eq span');
    const freqData = rhythmAnalyser ? new Uint8Array(rhythmAnalyser.frequencyBinCount) : null;

    function tickBeat() {
      if (!isMusicPlaying) {
        if (charImg) charImg.style.transform = '';
        eqBars.forEach((b) => { b.style.height = ''; });
        rhythmRafId = null;
        return;
      }

      if (rhythmAnalyser && freqData) {
        rhythmAnalyser.getByteFrequencyData(freqData);
        // Bass / Kick energy (bins 0..6) drives the real-time head bob & squash-bounce!
        let bassSum = 0;
        for (let i = 0; i < 7; i++) bassSum += freqData[i];
        const bassNorm = bassSum / (7 * 255); // 0..1

        const now = performance.now();
        if (bassNorm > 0.56 && now - rhythmLastPeak > 210) {
          rhythmTiltDir *= -1;
          rhythmLastPeak = now;
        }

        if (charImg) {
          // Disable static CSS animation so live audio energy controls the exact beat!
          charImg.style.animation = 'none';
          const dropY = Math.round(bassNorm * 14);
          const scaleX = (1 + bassNorm * 0.11).toFixed(3);
          const scaleY = (1 - bassNorm * 0.10).toFixed(3);
          const rot = (rhythmTiltDir * bassNorm * 11).toFixed(2);
          charImg.style.transform = `translateY(${dropY}px) rotate(${rot}deg) scale(${scaleX}, ${scaleY})`;
        }

        // Live 6-band frequency equalizer bars
        const bandBins = [1, 3, 6, 10, 16, 24];
        eqBars.forEach((bar, idx) => {
          bar.style.animation = 'none';
          const v = freqData[bandBins[idx] || 2] / 255;
          bar.style.height = `${Math.max(4, Math.round(4 + v * 18))}px`;
        });
      }

      rhythmRafId = requestAnimationFrame(tickBeat);
    }

    rhythmRafId = requestAnimationFrame(tickBeat);
  }

  function updateRhythmVisuals() {
    const songs = getActiveSongs();
    const song = songs[currentTrackIdx] || songs[0];
    const box = document.getElementById('rhythm-character-box');
    const bpmTag = document.getElementById('rhythm-bpm-tag');
    const playBtn = document.getElementById('btn-play-pause');
    const bpm = (song && song.bpm) || 120;

    box.style.setProperty('--beat-duration', `${(60 / bpm).toFixed(3)}s`);
    box.classList.toggle('is-playing', isMusicPlaying);
    bpmTag.textContent = isMusicPlaying ? 'LIVE BEAT' : `${bpm} BPM`;
    playBtn.textContent = isMusicPlaying ? 'PAUSA' : 'PLAY';

    if (!isMusicPlaying) {
      if (rhythmRafId) { cancelAnimationFrame(rhythmRafId); rhythmRafId = null; }
      const charImg = document.querySelector('#rhythm-character-box .rhythm-reindeer-bob');
      if (charImg) { charImg.style.transform = ''; charImg.style.animation = ''; }
      document.querySelectorAll('#rhythm-character-box .rhythm-eq span').forEach((b) => {
        b.style.height = '';
        b.style.animation = '';
      });
    }
  }

  function stopPlayback() {
    if (synthTimer) { clearInterval(synthTimer); synthTimer = null; }
    const audioEl = getRealAudioEl();
    if (audioEl) audioEl.pause();
    isMusicPlaying = false;
    updateRhythmVisuals();
    renderPlaylist();
  }

  async function startPlayback() {
    const songs = getActiveSongs();
    const song = songs[currentTrackIdx];
    if (!song || !isSongUnlocked(song)) return;

    stopPlayback();

    const progressEl = document.getElementById('player-progress-fill');
    const timeReadout = document.getElementById('player-time-readout');

    // Real audio file hosted on Supabase Storage!
    if (song.audio_url) {
      const audioEl = getRealAudioEl();
      audioEl.crossOrigin = 'anonymous';
      if (audioEl.dataset.songId !== song.id) {
        audioEl.src = song.audio_url;
        audioEl.dataset.songId = song.id;
      }
      try {
        ensureRhythmAnalyser(audioEl);
        if (rhythmCtx && rhythmCtx.state === 'suspended') {
          await rhythmCtx.resume();
        }
        await audioEl.play();
        isMusicPlaying = true;
        updateRhythmVisuals();
        startLiveBeatDance();
        renderPlaylist();
      } catch {
        showToast('No se pudo reproducir', 'Verifica que tu navegador soporte este formato de audio.', '⚠️');
      }
      return;
    }

    // Template synth fallback
    isMusicPlaying = true;
    updateRhythmVisuals();
    renderPlaylist();

    const stepMs = (60 / (song.bpm || 120) / 2) * 1000;
    const notes = song.notes || [523.25, 659.25, 783.99, 659.25];
    const playStep = () => {
      const freq = notes[synthStepIdx % notes.length];
      if (freq > 0) {
        playTone(freq, (stepMs / 1000) * 0.85, 'triangle', 0.14);
        if (synthStepIdx % 4 === 0) playTone(freq / 4, (stepMs / 1000) * 0.9, 'sine', 0.08);
      }
      synthStepIdx = (synthStepIdx + 1) % notes.length;
      const pct = ((synthStepIdx + 1) / notes.length) * 100;
      progressEl.style.width = `${pct}%`;
      timeReadout.textContent = `${formatTime(Math.floor((pct / 100) * 165))} / 02:45`;
    };
    playStep();
    synthTimer = setInterval(playStep, stepMs);
  }

  function selectTrack(idx, autoPlay = true) {
    const songs = getActiveSongs();
    if (!songs.length) return;
    if (idx < 0 || idx >= songs.length) idx = 0;
    const song = songs[idx];
    if (!song || !isSongUnlocked(song)) return;

    currentTrackIdx = idx;
    synthStepIdx = 0;
    document.getElementById('current-track-title').textContent = formatCleanSongTitle(song.title);
    document.getElementById('current-track-artist').textContent = song.subtitle || (song.isTemplate ? 'PLANTILLA DEMO' : 'SOUNDTRACK OFICIAL · EN VIVO');
    document.getElementById('player-progress-fill').style.width = '0%';
    document.getElementById('player-time-readout').textContent = `00:00 / ${song.duration_label || '--:--'}`;

    renderPlaylist();
    if (autoPlay) startPlayback();
    else stopPlayback();
  }

  function renderPlaylist() {
    const songs = getActiveSongs();
    const list = document.getElementById('playlist-list');
    const unlockedEntries = songs
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => isSongUnlocked(s));
    const lockedCount = songs.length - unlockedEntries.length;

    const rowsHtml = unlockedEntries
      .map(({ s, idx }, visibleIdx) => {
        const isActive = idx === currentTrackIdx;
        const statusText = isActive && isMusicPlaying
          ? '● SONANDO'
          : s.isTemplate
          ? 'PLANTILLA'
          : 'DESBLOQUEADO';
        return `
        <button type="button" class="track-item ${isActive ? 'is-active' : ''}" data-track-idx="${idx}">
          <div class="track-left-group">
            <span class="track-num">${String(visibleIdx + 1).padStart(2, '0')}</span>
            <span class="track-item-title">${escapeHtml(formatCleanSongTitle(s.title))}</span>
          </div>
          <div class="track-right-group">
            <span class="track-dur">${s.duration_label || `${s.bpm || 120} BPM`}</span>
            <span class="track-status-pill">${statusText}</span>
          </div>
        </button>
      `;
      })
      .join('');

    const mysteryHtml = lockedCount > 0
      ? `<div class="track-item is-locked" style="cursor:default; justify-content:center; opacity:0.78;">
           <span class="mono-label">🔒 +${lockedCount} TEMA${lockedCount === 1 ? '' : 'S'} SECRETO${lockedCount === 1 ? '' : 'S'} OCULTO${lockedCount === 1 ? '' : 'S'} · TOCA "?" PARA RECIBIR PISTAS</span>
         </div>`
      : '';

    list.innerHTML = rowsHtml + mysteryHtml;

    list.querySelectorAll('[data-track-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.trackIdx);
        selectTrack(idx, true);
      });
    });
  }

  function initMusicPlayer() {
    const audioEl = getRealAudioEl();
    audioEl.addEventListener('timeupdate', () => {
      if (!audioEl.duration) return;
      document.getElementById('player-progress-fill').style.width = `${(audioEl.currentTime / audioEl.duration) * 100}%`;
      document.getElementById('player-time-readout').textContent = `${formatTime(audioEl.currentTime)} / ${formatTime(audioEl.duration)}`;
    });
    audioEl.addEventListener('ended', () => {
      const unlocked = getActiveSongs().map((s, i) => (isSongUnlocked(s) ? i : -1)).filter((i) => i >= 0);
      if (unlocked.length > 1) selectTrack(unlocked[(unlocked.indexOf(currentTrackIdx) + 1) % unlocked.length], true);
      else stopPlayback();
    });

    document.getElementById('btn-play-pause').addEventListener('click', () => {
      if (isMusicPlaying) stopPlayback();
      else startPlayback();
    });

    document.getElementById('btn-next-track').addEventListener('click', () => {
      const unlocked = getActiveSongs().map((s, i) => (isSongUnlocked(s) ? i : -1)).filter((i) => i >= 0);
      if (!unlocked.length) return;
      selectTrack(unlocked[(unlocked.indexOf(currentTrackIdx) + 1) % unlocked.length], isMusicPlaying);
    });

    document.getElementById('btn-prev-track').addEventListener('click', () => {
      const unlocked = getActiveSongs().map((s, i) => (isSongUnlocked(s) ? i : -1)).filter((i) => i >= 0);
      if (!unlocked.length) return;
      selectTrack(unlocked[(unlocked.indexOf(currentTrackIdx) - 1 + unlocked.length) % unlocked.length], isMusicPlaying);
    });

    document.getElementById('secret-code-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('secret-code-input');
      const feedback = document.getElementById('secret-code-feedback');
      const entered = normalizeSecretWord(input.value);
      if (!entered) return;

      const list = getActiveSongs();
      const idx = list.findIndex((s) => getSongCodeVariants(s).includes(entered));
      if (idx === -1) {
        feedback.textContent = '✕ Palabra incorrecta. Toca "?" para ver una pista.';
        playTone(220, 0.16, 'sawtooth', 0.1);
        return;
      }

      const matchedSong = list[idx];
      const allVariants = getSongCodeVariants(matchedSong);
      const primaryCode = allVariants[0] || entered;
      const alreadyHad = allVariants.some((v) => state.unlockedCodes.includes(v));
      if (!alreadyHad) {
        state.unlockedCodes.push(primaryCode);
        saveLocalPrefs();
        addExtraPoints(30);
        feedback.textContent = `★ ¡DESBLOQUEADO! ${matchedSong.title} (+30 PTS)`;
        showToast('¡Canción desbloqueada! +30 PTS', `Reproduciendo "${matchedSong.title}".`, '🎵');
      } else {
        feedback.textContent = `★ ¡DESBLOQUEADO! ${matchedSong.title}`;
        showToast('¡Canción desbloqueada!', `Reproduciendo "${matchedSong.title}".`, '🎵');
      }
      selectTrack(idx, true);
      input.value = '';
    });

    // Random Hint ("?") button for locked songs
    let lastHintSongId = null;
    const hintBtn = document.getElementById('btn-music-hint');
    const hintDisplay = document.getElementById('music-hint-display');
    if (hintBtn && hintDisplay) {
      hintBtn.addEventListener('click', () => {
        const list = getActiveSongs();
        const withHints = list
          .map((s, idx) => ({ song: s, idx }))
          .filter(({ song }) => song.hint && song.hint.trim());

        const lockedWithHints = withHints.filter(({ song }) => !isSongUnlocked(song));
        const pool = lockedWithHints.length ? lockedWithHints : withHints;

        if (!pool.length) {
          hintDisplay.textContent = 'PISTA // AÚN NO HAY PISTAS CARGADAS · ¡PRUEBA PALABRAS NAVIDEÑAS O DE PATO!';
          playTone(340, 0.08, 'triangle', 0.08);
          return;
        }

        const filtered = pool.length > 1 ? pool.filter((x) => x.song.id !== lastHintSongId) : pool;
        const pick = filtered[Math.floor(Math.random() * filtered.length)];
        lastHintSongId = pick.song.id;

        const trackNum = String(pick.idx + 1).padStart(2, '0');
        hintDisplay.textContent = `💡 PISTA (TEMA #${trackNum}): “${pick.song.hint.trim()}”`;
        playTone(620, 0.09, 'triangle', 0.1);
      });
    }
  }

  /* =========================================================
     09 - 6 PLAYABLE MINIGAMES
  ========================================================= */
  let activeGameCleanup = null;

  function closeMinigameModal() {
    if (activeGameCleanup) { activeGameCleanup(); activeGameCleanup = null; }
    const modal = document.getElementById('minigame-modal');
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  async function finishMinigame(gameKey, score, message) {
    if (activeGameCleanup) { activeGameCleanup(); activeGameCleanup = null; }
    const prevBest = getMyBestScores()[gameKey] || 0;
    const isRecord = score > prevBest;
    await addPoints(score, gameKey, score);

    const stage = document.getElementById('modal-game-stage');
    document.getElementById('mg-live-status').textContent = 'PARTIDA TERMINADA';
    stage.innerHTML = `
      <div style="text-align:center; max-width:420px;">
        <div style="font-size:3rem; margin-bottom:10px;">🏆</div>
        <h3 style="font-family:var(--font-display); font-size:2.4rem; color:var(--brand-gold);">${score} PUNTOS GANADOS</h3>
        <p style="margin:10px 0 22px; color:#d6dcd4;">${message} ${isRecord ? '<strong>¡Nuevo récord!</strong>' : ''}</p>
        <div style="display:flex; gap:10px; justify-content:center;">
          <button type="button" class="btn-pill btn-gold btn-sm" id="mg-replay-btn">JUGAR OTRA VEZ</button>
          <button type="button" class="btn-pill btn-outline-light btn-sm" id="mg-done-btn">CERRAR</button>
        </div>
      </div>
    `;
    document.getElementById('mg-replay-btn').addEventListener('click', () => openMinigame(gameKey));
    document.getElementById('mg-done-btn').addEventListener('click', closeMinigameModal);
    playEggChime();
  }

  function openMinigame(gameKey) {
    if (activeGameCleanup) { activeGameCleanup(); activeGameCleanup = null; }
    const modal = document.getElementById('minigame-modal');
    const titleEl = document.getElementById('modal-game-title');
    const scoreEl = document.getElementById('mg-live-score');
    const statusEl = document.getElementById('mg-live-status');
    const timerEl = document.getElementById('mg-live-timer');
    const stage = document.getElementById('modal-game-stage');

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    scoreEl.textContent = '0';
    timerEl.textContent = '--';

    if (gameKey === 'rapidos') {
      titleEl.textContent = '01 · RÁPIDOS PERO TONOTOS';
      if (typeof window.launchRapidosPeroTonotos === 'function') {
        activeGameCleanup = window.launchRapidosPeroTonotos({
          stage,
          scoreEl,
          statusEl,
          timerEl,
          playTone,
          finishMinigame
        });
      }
      return;
    }

    if (gameKey === 'isla') {
      titleEl.textContent = '02 · ISLA NAVIDEÑA';
      statusEl.textContent = 'CONSTRUYE TU CASA NAVIDEÑA';
      const catalog = [
        { id: 'cabana', icon: '🏠', name: 'Cabaña Base' },
        { id: 'arbol', icon: '🎄', name: 'Árbol Gigante' },
        { id: 'nieve', icon: '⛄', name: 'Muñeco Nieve' },
        { id: 'luces', icon: '✨', name: 'Luces LED' },
        { id: 'reno', icon: '🦌', name: 'Reno Guardián' },
        { id: 'regalos', icon: '🎁', name: 'Montaña Regalos' }
      ];
      const existing = state.profile && Array.isArray(state.profile.island_items) ? state.profile.island_items : state.guestIslandItems;
      let built = new Set(existing);

      function renderIsland() {
        const icons = catalog.filter((c) => built.has(c.id)).map((c) => c.icon).join(' ') || '🏝️ (Isla vacía)';
        const pts = built.size * 30;
        scoreEl.textContent = pts;
        stage.innerHTML = `<div style="width:100%; max-width:500px; text-align:center;"><div class="island-preview">${icons}</div><div class="island-grid">${catalog.map((c) => `<button type="button" class="island-item-btn ${built.has(c.id) ? 'is-bought' : ''}" data-item="${c.id}"><span style="font-size:1.8rem;">${c.icon}</span><span class="mono-label">${c.name}</span></button>`).join('')}</div><button type="button" class="btn-pill btn-gold btn-sm" id="btn-save-island" style="margin-top:18px;">GUARDAR MI ISLA (+${pts} PTS)</button></div>`;
        stage.querySelectorAll('[data-item]').forEach((btn) => {
          btn.addEventListener('click', () => { const id = btn.dataset.item; if (built.has(id)) built.delete(id); else built.add(id); playTone(660, 0.09, 'triangle', 0.12); renderIsland(); });
        });
        document.getElementById('btn-save-island').addEventListener('click', async () => {
          if (state.profile) await syncProfileToDb({ island_items: [...built] });
          else { state.guestIslandItems = [...built]; saveLocalPrefs(); }
          finishMinigame('isla', built.size * 30, `Construiste tu Isla Navideña con ${built.size}/6 elementos.`);
        });
      }
      renderIsland();
      return;
    }

    if (gameKey === 'adivina') {
      titleEl.textContent = '03 · ADIVINA EL TEMA';
      const songs = [
        { name: 'Jingle Bells', notes: [659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659], opts: ['Noche de Paz', 'Jingle Bells', 'Campana sobre Campana', 'Rodolfo el Reno'] },
        { name: 'Noche de Paz', notes: [392, 440, 392, 329, 0, 392, 440, 392, 329], opts: ['Noche de Paz', 'Feliz Navidad', 'Jingle Bells', 'Los Peces en el Río'] },
        { name: 'We Wish You a Merry Christmas', notes: [392, 523, 523, 587, 523, 494, 440, 440], opts: ['Burrito Sabanero', 'Noche de Paz', 'We Wish You a Merry Christmas', 'Blanca Navidad'] }
      ];
      let idx = 0, score = 0;
      const playSnippet = (notes) => notes.forEach((f, i) => { if (f > 0) setTimeout(() => playTone(f, 0.2, 'triangle', 0.16), i * 210); });
      function renderSong() {
        const s = songs[idx];
        statusEl.textContent = `CANCIÓN ${idx + 1} DE ${songs.length}`;
        stage.innerHTML = `<div class="trivia-box"><button type="button" class="btn-pill btn-gold btn-sm" id="btn-replay-melody" style="margin-bottom:18px;">🔊 ESCUCHAR MELODÍA</button><div class="trivia-opts">${s.opts.map((o) => `<button type="button" class="trivia-opt" data-song="${o}">${o}</button>`).join('')}</div></div>`;
        playSnippet(s.notes);
        document.getElementById('btn-replay-melody').addEventListener('click', () => playSnippet(s.notes));
        stage.querySelectorAll('[data-song]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.dataset.song === s.name) { score += 70; playTone(880, 0.12, 'triangle', 0.14); }
            else playTone(210, 0.14, 'sawtooth', 0.12);
            scoreEl.textContent = score; idx += 1;
            if (idx < songs.length) renderSong(); else finishMinigame('adivina', score, '¡Buen oído navideño!');
          });
        });
      }
      renderSong();
      return;
    }

    if (gameKey === 'esquiva') {
      titleEl.textContent = '04 · ESQUIVA A PATO';
      statusEl.textContent = 'USA ← → O LOS BOTONES';
      stage.innerHTML = `<div class="mg-arena" id="dodge-arena"><div class="dodge-player" id="dodge-player" style="left:45%;">🎅</div></div><div class="dodge-controls"><button type="button" class="btn-pill btn-obsidian btn-sm" id="dodge-left">← IZQUIERDA</button><button type="button" class="btn-pill btn-obsidian btn-sm" id="dodge-right">DERECHA →</button></div>`;
      const arena = document.getElementById('dodge-arena');
      const player = document.getElementById('dodge-player');
      let px = 45, score = 0, timeLeft = 16;
      timerEl.textContent = `${timeLeft}s`;
      const move = (dx) => { px = Math.max(4, Math.min(86, px + dx)); player.style.left = `${px}%`; };
      const keyHandler = (e) => { if (e.key === 'ArrowLeft') move(-10); if (e.key === 'ArrowRight') move(10); };
      window.addEventListener('keydown', keyHandler);
      document.getElementById('dodge-left').addEventListener('click', () => move(-12));
      document.getElementById('dodge-right').addEventListener('click', () => move(12));
      const balls = [];
      const spawner = setInterval(() => {
        const b = document.createElement('div'); b.className = 'falling-item'; b.textContent = Math.random() < 0.4 ? '🦆' : '❄️';
        const bx = 6 + Math.random() * 84; b.style.left = `${bx}%`; b.style.top = '-30px'; arena.appendChild(b);
        balls.push({ el: b, x: bx, y: -30, speed: 4.5 + Math.random() * 2.5 });
      }, 480);
      const loop = setInterval(() => {
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i]; b.y += b.speed; b.el.style.top = `${b.y}px`;
          if (b.y > 200 && b.y < 260 && Math.abs(b.x - px) < 12) { b.el.remove(); balls.splice(i, 1); score = Math.max(0, score - 25); playTone(180, 0.14, 'sawtooth', 0.14); scoreEl.textContent = score; continue; }
          if (b.y > 295) { b.el.remove(); balls.splice(i, 1); score += 15; scoreEl.textContent = score; }
        }
      }, 30);
      const clock = setInterval(() => { timeLeft -= 1; timerEl.textContent = `${timeLeft}s`; if (timeLeft <= 0) finishMinigame('esquiva', score, '¡Sobreviviste a los obstáculos de Pato!'); }, 1000);
      activeGameCleanup = () => { window.removeEventListener('keydown', keyHandler); clearInterval(spawner); clearInterval(loop); clearInterval(clock); };
      return;
    }

    if (gameKey === 'encuentra') {
      titleEl.textContent = '05 · ENCUENTRA A PATO';
      let round = 1, score = 0, patoPos = 0, canClick = false, hideTimeout = null;
      function startRound() {
        canClick = false; patoPos = Math.floor(Math.random() * 9);
        statusEl.textContent = `RONDA ${round}/4 · ¡MEMORIZA DÓNDE ESTÁ PATO!`;
        stage.innerHTML = `<div class="memory-grid">${Array.from({ length: 9 }, (_, i) => `<button type="button" class="mem-tile ${i === patoPos ? 'is-flipped' : ''}" data-pos="${i}">${i === patoPos ? '🦆' : '🎄'}</button>`).join('')}</div>`;
        hideTimeout = setTimeout(() => { stage.querySelectorAll('.mem-tile').forEach((t) => { t.classList.remove('is-flipped'); t.textContent = '?'; }); statusEl.textContent = `RONDA ${round}/4 · ¿DÓNDE ESTABA PATO?`; canClick = true; }, Math.max(550, 1200 - round * 150));
        stage.querySelectorAll('.mem-tile').forEach((tile) => {
          tile.addEventListener('click', () => {
            if (!canClick) return; canClick = false;
            if (Number(tile.dataset.pos) === patoPos) { tile.textContent = '🦆'; tile.classList.add('is-flipped'); score += 55; playTone(880, 0.12, 'triangle', 0.14); }
            else { tile.textContent = '✕'; playTone(210, 0.14, 'sawtooth', 0.12); }
            scoreEl.textContent = score;
            setTimeout(() => { round += 1; if (round <= 4) startRound(); else finishMinigame('encuentra', score, '¡Gran memoria encontrando a Pato!'); }, 650);
          });
        });
      }
      startRound();
      activeGameCleanup = () => clearTimeout(hideTimeout);
      return;
    }

    if (gameKey === 'gay') {
      titleEl.textContent = '06 · GAY';
      statusEl.textContent = '¡ATRAPA LOS ARCOÍRIS 🌈 EN 12s!';
      stage.innerHTML = '<div class="mg-arena" id="rainbow-arena"></div>';
      const arena = document.getElementById('rainbow-arena');
      let score = 0, timeLeft = 12;
      timerEl.textContent = `${timeLeft}s`;
      const spawner = setInterval(() => {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'falling-item'; btn.textContent = Math.random() < 0.5 ? '🌈' : '🦄';
        btn.style.left = `${10 + Math.random() * 78}%`; btn.style.top = `${10 + Math.random() * 72}%`; arena.appendChild(btn);
        const ttl = setTimeout(() => btn.remove(), 1100);
        btn.addEventListener('click', () => { clearTimeout(ttl); btn.remove(); score += 25; scoreEl.textContent = score; playTone(520 + Math.random() * 440, 0.09, 'sine', 0.14); });
      }, 420);
      const clock = setInterval(() => { timeLeft -= 1; timerEl.textContent = `${timeLeft}s`; if (timeLeft <= 0) finishMinigame('gay', score, '¡Modo arcoíris navideño completado!'); }, 1000);
      activeGameCleanup = () => { clearInterval(spawner); clearInterval(clock); };
    }
  }

  function initMinigames() {
    document.querySelectorAll('[data-play-game]').forEach((btn) => {
      btn.addEventListener('click', () => openMinigame(btn.dataset.playGame));
    });
    document.getElementById('modal-close-btn').addEventListener('click', closeMinigameModal);
    document.getElementById('minigame-modal').addEventListener('click', (e) => {
      if (e.target.id === 'minigame-modal') closeMinigameModal();
    });
  }

  /* =========================================================
     VIEW 2 & 3: SUPABASE AUTH (GOOGLE + EMAIL + ADMIN) & PROFILE
  ========================================================= */
  function initAuthView() {
    let mode = 'login';
    const submitBtn = document.getElementById('auth-submit-btn');

    document.querySelectorAll('[data-auth-mode]').forEach((tab) => {
      tab.addEventListener('click', () => {
        mode = tab.dataset.authMode;
        document.querySelectorAll('[data-auth-mode]').forEach((t) => t.classList.toggle('is-active', t === tab));
        submitBtn.textContent = mode === 'login' ? 'ENTRAR A LA TEMPORADA →' : 'CREAR CUENTA →';
      });
    });

    // Real Google OAuth via Supabase
    document.getElementById('btn-google-login').addEventListener('click', async () => {
      if (!sb) return;
      const redirectUrl = window.location.origin + '/';
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: { prompt: 'select_account' }
        }
      });
      if (error) {
        showToast('Error con Google Auth', error.message || 'Verifica Google Provider en Supabase Auth.', '⚠️');
      }
    });

    // Surface OAuth callback errors if redirected back with ?error_description=...
    const urlParams = new URLSearchParams(window.location.search);
    const oauthErr = urlParams.get('error_description') || urlParams.get('error');
    if (oauthErr) {
      showToast('Google Auth', decodeURIComponent(oauthErr.replace(/\+/g, ' ')), '⚠️');
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!sb) return;
      const username = document.getElementById('auth-username').value.trim();
      const emailInput = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-password').value;

      // Single exclusive Admin account: ADMIN / PatoDuck -> real Supabase Auth JWT
      if (username.toUpperCase() === window.ESTACIONES_CONFIG.ADMIN_USERNAME) {
        const { data, error } = await sb.auth.signInWithPassword({
          email: window.ESTACIONES_CONFIG.ADMIN_EMAIL,
          password
        });
        if (error || !data.user) {
          playTone(210, 0.16, 'sawtooth', 0.12);
          showToast('Acceso denegado', 'Contraseña incorrecta para la cuenta ADMIN.', '🔒');
          return;
        }
        e.target.reset();
        await loadUserProfile(data.user);
        showToast('Sesión ADMIN verificada', 'Conectado a Supabase con permisos de administrador.', '🔐');
        switchView('admin');
        return;
      }

      if (!emailInput) {
        showToast('Correo requerido', 'Ingresa tu correo electrónico para iniciar sesión o registrarte.', '⚠️');
        return;
      }

      if (mode === 'register') {
        if (password.length < 6) {
          showToast('Contraseña muy corta', 'Usa al menos 6 caracteres.', '⚠️');
          return;
        }
        const displayName = username || emailInput.split('@')[0];
        submitBtn.disabled = true;
        submitBtn.textContent = 'CREANDO CUENTA...';
        try {
          // Instant account creation via Edge Function (email_confirm: true, NO verification email sent!)
          const { data: fnData, error: fnErr } = await sb.functions.invoke('instant-signup', {
            body: { email: emailInput, password, username: displayName }
          });

          if (fnErr || (fnData && fnData.error)) {
            const msg = (fnData && fnData.error) || (fnErr && fnErr.message) || 'No se pudo crear la cuenta.';
            showToast('Error al crear cuenta', msg, '⚠️');
            return;
          }

          // Sign in immediately right after creating the confirmed account
          const { data: signInData, error: signInErr } = await sb.auth.signInWithPassword({
            email: emailInput,
            password
          });
          if (signInErr || !signInData.user) {
            showToast('Cuenta creada', 'Ahora inicia sesión con tu correo y contraseña.', '🎅');
            return;
          }
          await loadUserProfile(signInData.user);
          showToast('¡Cuenta creada!', `Bienvenido/a ${displayName}.`, '🎅');
          switchView('profile');
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = mode === 'login' ? 'ENTRAR A LA TEMPORADA →' : 'CREAR CUENTA →';
        }
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email: emailInput, password });
        if (error) {
          showToast('Error al iniciar sesión', 'Correo o contraseña incorrectos.', '🔒');
          return;
        }
        await loadUserProfile(data.user);
        showToast('¡Bienvenido de vuelta!', `Sesión iniciada correctamente.`, '🎅');
        switchView(state.isAdmin ? 'admin' : 'profile');
      }
      e.target.reset();
    });
  }

  function renderProfile() {
    const preview = document.getElementById('profile-avatar-preview');
    const avatarImg = getProfileAvatarImage(state.profile);
    const avatarEmoji = (state.profile && !isImageAvatarVal(state.profile.avatar) && state.profile.avatar) || '🎅';

    if (avatarImg) preview.innerHTML = `<img src="${escapeHtml(avatarImg)}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;" />`;
    else preview.textContent = avatarEmoji;

    document.getElementById('profile-username').value = (state.profile && state.profile.username) || 'Invitado';
    document.getElementById('profile-email').value = (state.authUser && state.authUser.email) || 'Inicia sesión para guardar en la nube';
    document.getElementById('profile-status').value = (state.profile && state.profile.status) || '';

    const foundList = getMyFoundEggs();
    const totalEggs = Math.max(1, state.eggsConfig.length);
    const sorted = getSortedLeaderboard();
    const myRank = Math.max(1, sorted.findIndex((p) => p.isMe) + 1);
    document.getElementById('profile-rank-num').textContent = `#${String(myRank).padStart(2, '0')}`;
    document.getElementById('profile-total-pts').textContent = `${getMyTotalPoints().toLocaleString('es-ES')} PTS`;
    document.getElementById('profile-eggs-ratio').textContent = `${String(foundList.length).padStart(2, '0')} / ${String(totalEggs).padStart(2, '0')}`;
    document.getElementById('profile-eggs-badge').textContent = `${foundList.length} / ${totalEggs} DESBLOQUEADOS`;

    if (window.HQTPrestige) {
      const P = window.HQTPrestige;
      const info = P.getDisplayPrestige(state.profile || { found_eggs: foundList }, getMyTotalPoints());
      P.applyEquippedTheme(info.theme, info.isUnverified);
      const secRankEl = document.getElementById('profile-security-rank');
      const secSubEl = document.getElementById('profile-prestige-sub');
      if (secRankEl) secRankEl.textContent = info.isUnverified ? '⚠ SIN VERIFICAR' : `${info.rank.badge} ${info.rank.code}`;
      if (secSubEl) {
        secSubEl.textContent = info.isUnverified
          ? 'SELLO DE DESCONOCIDO · 0 SECRETOS'
          : `${info.rank.short} · ❖ ${P.getCodeFragments(state.profile)} · ×${info.multiplier.toFixed(2)}`;
      }
    }

    document.getElementById('profile-achievements-grid').innerHTML = state.eggsConfig
      .map((egg, i) => {
        const isFound = foundList.includes(egg.id);
        return `
        <div class="ach-card ${isFound ? 'is-unlocked' : ''} ${!egg.active ? 'is-disabled' : ''}">
          <span class="mono-label" style="font-size:0.65rem; color:var(--brand-gold);">EGG #${String(i + 1).padStart(2, '0')}</span>
          <span class="ach-icon">${isFound ? egg.icon : '🔒'}</span>
          <div class="ach-title">${isFound ? escapeHtml(egg.title) : '???'}</div>
          <div class="ach-hint">${isFound ? `${escapeHtml(egg.hint)} · ✓ +30 PTS` : !egg.active ? 'NO DISPONIBLE' : 'SECRETO SIN DESCUBRIR'}</div>
        </div>
      `;
      })
      .join('');
  }

  function initProfileView() {
    document.querySelectorAll('[data-avatar]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!state.authUser) {
          showToast('Inicia sesión primero', 'Crea una cuenta para guardar tu avatar en la nube.', '🔒');
          return;
        }
        await syncProfileToDb({ avatar: btn.dataset.avatar, avatar_url: null });
        renderProfile();
        updateNavbarAuth();
      });
    });

    document.getElementById('avatar-file-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file || !sb || !state.authUser) {
        showToast('Inicia sesión primero', 'Debes iniciar sesión para subir tu foto de perfil.', '🔒');
        return;
      }
      const ext = (file.name.split('.').pop() || 'png').toLowerCase();
      const path = `${state.authUser.id}/avatar-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from('avatars').upload(path, file, { upsert: true });
      if (error) {
        showToast('Error subiendo foto', error.message, '⚠️');
        return;
      }
      const { data } = sb.storage.from('avatars').getPublicUrl(path);
      await syncProfileToDb({ avatar_url: data.publicUrl });
      renderProfile();
      showToast('Foto guardada en la nube', 'Tu nueva foto de perfil ya está activa.', '📸');
    });

    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.authUser) {
        showToast('Inicia sesión primero', 'Entra con Google o crea una cuenta para guardar tu perfil.', '🔒');
        switchView('login');
        return;
      }
      const username = document.getElementById('profile-username').value.trim();
      const status = document.getElementById('profile-status').value.trim();
      await syncProfileToDb({ username, status });
      updateNavbarAuth();
      fetchLeaderboard();
      showToast('Perfil guardado', 'Tus cambios ya se sincronizaron en tiempo real.', '★');
    });

    document.getElementById('btn-logout').addEventListener('click', async () => {
      if (sb) await sb.auth.signOut();
      await loadUserProfile(null);
      showToast('Sesión cerrada', 'Volviste al modo invitado.', '👋');
      switchView('login');
    });
  }

  /* =========================================================
     VIEW 4: PANEL DE ADMINISTRACIÓN (SUPABASE RLS PROTECTED)
  ========================================================= */
  function renderAdminView() {
    const gate = document.getElementById('admin-auth-gate');
    const dash = document.getElementById('admin-dashboard-content');

    if (!state.isAdmin) {
      gate.hidden = false;
      dash.hidden = true;
      return;
    }

    gate.hidden = true;
    dash.hidden = false;
    renderAdminEvents();
    renderAdminSongs();
    renderAdminWishes();
    renderAdminEggs();
    renderAdminThemes();
  }

  function renderAdminEvents() {
    const list = document.getElementById('admin-events-list');
    if (!state.events.length) {
      list.innerHTML = `<div class="admin-row"><div class="admin-row-sub">No hay eventos reales en la base de datos (en la Landing se muestra la plantilla). Agrega el primero arriba.</div></div>`;
      return;
    }

    list.innerHTML = state.events
      .map(
        (ev) => `
      <div class="admin-row">
        <div class="admin-row-info">
          <img src="${escapeHtml(ev.image_url || './assets/reindeer.png')}" alt="" class="admin-thumb" />
          <div>
            <div class="admin-row-title">${escapeHtml(ev.day)} · ${escapeHtml(ev.title)}</div>
            <div class="admin-row-sub">${escapeHtml(ev.date_label || '')} · ${escapeHtml(ev.time_label)}${ev.event_url ? ` · <a href="${escapeHtml(ev.event_url)}" target="_blank" style="color:var(--brand-gold);text-decoration:underline;">URL ↗</a>` : ''}</div>
          </div>
        </div>
        <div class="admin-row-actions">
          <button type="button" class="btn-mini" data-edit-ev="${ev.id}">EDITAR</button>
          <button type="button" class="btn-mini is-danger" data-del-ev="${ev.id}">QUITAR</button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('[data-edit-ev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ev = state.events.find((x) => x.id === btn.dataset.editEv);
        if (!ev) return;
        document.getElementById('admin-event-id').value = ev.id;
        document.getElementById('admin-event-title').value = ev.title;
        document.getElementById('admin-event-time').value = ev.time_label;
        document.getElementById('admin-event-day').value = ev.day || '';
        document.getElementById('admin-event-date').value = ev.date_label || '';
        document.getElementById('admin-event-url').value = ev.event_url || '';
        document.getElementById('admin-event-img-url').value = ev.image_url || '';
        document.getElementById('admin-event-desc').value = ev.description || '';
        document.getElementById('admin-event-submit').textContent = 'GUARDAR EDICIÓN ✓';
      });
    });

    list.querySelectorAll('[data-del-ev]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!state.isAdmin || !sb) return;
        await sb.from('events').delete().eq('id', btn.dataset.delEv);
        fetchEvents();
        showToast('Evento eliminado', 'Eliminado de la base de datos en tiempo real.', '🗑️');
      });
    });
  }

  function renderAdminSongs() {
    const list = document.getElementById('admin-songs-list');
    if (!state.songs.length) {
      list.innerHTML = `<div class="admin-row"><div class="admin-row-sub">No hay canciones subidas en la nube (se muestran las plantillas). Sube un .mp3, .mov u .ogg arriba.</div></div>`;
      return;
    }

    list.innerHTML = state.songs
      .map(
        (s) => `
      <div class="admin-row">
        <div>
          <div class="admin-row-title">🎵 ${escapeHtml(s.title)}${s.duration_label ? ` <span class="template-tag">${escapeHtml(s.duration_label)}</span>` : ''}</div>
          <div class="admin-row-sub">
            ${s.secret_code ? `🔒 Palabras clave: <strong style="color:var(--brand-gold);">${escapeHtml(s.secret_code)}</strong>` : '🔓 Libre (sin palabra clave)'} · ${s.bpm || 120} BPM${s.hint ? ` · 💡 Pista: “${escapeHtml(s.hint)}”` : ''}
          </div>
        </div>
        <div class="admin-row-actions">
          <button type="button" class="btn-mini is-danger" data-del-song="${s.id}">ELIMINAR</button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('[data-del-song]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!state.isAdmin || !sb) return;
        stopPlayback();
        await sb.from('songs').delete().eq('id', btn.dataset.delSong);
        currentTrackIdx = 0;
        fetchSongs();
        showToast('Canción eliminada', 'Se actualizó la playlist global.', '🗑️');
      });
    });
  }

  function renderAdminWishes() {
    const list = document.getElementById('admin-wishes-list');
    if (!state.wishes.length) {
      list.innerHTML = `<div class="admin-row"><div class="admin-row-sub">Aún no hay deseos enviados por la comunidad (se muestran las plantillas).</div></div>`;
      return;
    }

    list.innerHTML = state.wishes
      .map(
        (w) => `
      <div class="admin-row">
        <div>
          <div class="admin-row-title">
            ${escapeHtml(w.author)}
            <span class="template-tag">${w.approved === false ? 'OCULTO' : w.pinned ? '★ FIJADO' : 'VISIBLE'}</span>
          </div>
          <div class="admin-row-sub">“${escapeHtml(w.message)}”</div>
        </div>
        <div class="admin-row-actions">
          <button type="button" class="btn-mini ${w.approved === false ? 'is-off' : 'is-on'}" data-approve-wish="${w.id}">
            ${w.approved === false ? 'APROBAR' : 'OCULTAR'}
          </button>
          <button type="button" class="btn-mini ${w.pinned ? 'is-on' : ''}" data-pin-wish="${w.id}">
            ${w.pinned ? 'DESFIJAR' : 'FIJAR ★'}
          </button>
          <button type="button" class="btn-mini is-danger" data-del-wish="${w.id}">ELIMINAR</button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('[data-approve-wish]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const w = state.wishes.find((x) => x.id === btn.dataset.approveWish);
        if (!w || !sb) return;
        await sb.from('wishes').update({ approved: w.approved === false }).eq('id', w.id);
        fetchWishes();
      });
    });

    list.querySelectorAll('[data-pin-wish]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const w = state.wishes.find((x) => x.id === btn.dataset.pinWish);
        if (!w || !sb) return;
        await sb.from('wishes').update({ pinned: !w.pinned }).eq('id', w.id);
        fetchWishes();
      });
    });

    list.querySelectorAll('[data-del-wish]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!sb) return;
        await sb.from('wishes').delete().eq('id', btn.dataset.delWish);
        fetchWishes();
      });
    });
  }

  function renderAdminEggs() {
    const list = document.getElementById('admin-eggs-list');
    list.innerHTML = state.eggsConfig
      .map(
        (egg, i) => `
      <div class="admin-row">
        <div>
          <div class="admin-row-title">EGG #${String(i + 1).padStart(2, '0')} · ${escapeHtml(egg.title)}</div>
          <div class="admin-row-sub">${escapeHtml(egg.hint)}</div>
        </div>
        <button type="button" class="btn-mini ${egg.active ? 'is-on' : 'is-off'}" data-toggle-egg="${egg.id}">
          ${egg.active ? 'ACTIVO' : 'DESACTIVADO'}
        </button>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('[data-toggle-egg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const egg = state.eggsConfig.find((x) => x.id === btn.dataset.toggleEgg);
        if (!egg || !sb) return;
        await sb.from('easter_eggs_config').update({ active: !egg.active }).eq('id', egg.id);
        fetchEggsConfig();
      });
    });
  }

  function renderAdminThemes() {
    const list = document.getElementById('admin-themes-list');
    if (!list) return;
    const toggleable = state.themesConfig.filter((t) => t.slug !== 'navidad');
    list.innerHTML = toggleable
      .map(
        (t) => `
      <div class="admin-row">
        <div>
          <div class="admin-row-title">${escapeHtml(t.title)}</div>
          <div class="admin-row-sub">${escapeHtml(t.subtitle)} · ${t.enabled ? 'Visible y accesible en la Landing' : 'Bloqueada para todos los visitantes'}</div>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <a href="${escapeHtml(t.href || './' + t.slug + '.html')}?preview=1" target="_blank" rel="noopener noreferrer" class="btn-mini" style="text-decoration:none; background:#1b1d24; color:#ffd65a; border:1px solid #ffd65a;">
            👁 VISTA PREVIA
          </a>
          <button type="button" class="btn-mini ${t.enabled ? 'is-on' : 'is-off'}" data-toggle-theme="${t.slug}">
            ${t.enabled ? 'HABILITADA' : 'BLOQUEADA'}
          </button>
        </div>
      </div>
    `
      )
      .join('');

    list.querySelectorAll('[data-toggle-theme]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const theme = state.themesConfig.find((x) => x.slug === btn.dataset.toggleTheme);
        if (!theme || !sb) return;
        await sb.from('themes_config').update({ enabled: !theme.enabled }).eq('slug', theme.slug);
        await fetchThemesConfig();
        showToast(
          theme.enabled ? 'Temática bloqueada' : '¡Temática habilitada!',
          `${theme.title} ahora está ${theme.enabled ? 'bloqueada' : 'abierta para todos'}.`,
          theme.enabled ? '🔒' : '✨'
        );
      });
    });
  }

  function initPatoBugTrigger() {
    const btn = document.getElementById('pato-bug-trigger');
    const overlay = document.getElementById('glitch-transition-overlay');
    const logEl = document.getElementById('glitch-code-log');
    if (!btn || !overlay) return;

    let lastHoverSfx = 0;
    function playBugSfx(filename, vol = 0.22) {
      try {
        const a = new Audio(`./assets/effects/${encodeURIComponent(filename)}`);
        a.volume = vol;
        a.play().catch(() => {});
      } catch { /* ignore */ }
    }

    btn.addEventListener('mouseenter', () => {
      const now = Date.now();
      if (now - lastHoverSfx > 1400) {
        lastHoverSfx = now;
        playBugSfx('glitch.mp3', 0.14);
      }
    });

    btn.addEventListener('click', () => {
      document.body.classList.add('is-glitching');
      overlay.classList.add('is-active');

      // Real glitch + bug distortion audio (subtle volume)
      playBugSfx('Bug.mp3', 0.26);
      setTimeout(() => playBugSfx('distorsion.mp3', 0.2), 360);

      setTimeout(() => {
        if (logEl) {
          logEl.innerHTML = '<span>0xP4T0 // SEÑAL INTERCEPTADA</span><span>CAMBIANDO A CANAL SECRETO AV-1...</span>';
        }
      }, 480);

      // CRT TV shutdown collapse beam right before redirect
      setTimeout(() => {
        overlay.classList.add('is-shutdown');
      }, 1050);

      setTimeout(() => {
        window.location.href = './secreto.html?boot=1';
      }, 1520);
    });
  }

  function initAdminView() {
    // Admin Login Gate -> Real Supabase Auth signInWithPassword
    document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!sb) return;
      const user = document.getElementById('admin-login-user').value.trim();
      const pass = document.getElementById('admin-login-pass').value;
      const errEl = document.getElementById('admin-login-error');

      if (user !== window.ESTACIONES_CONFIG.ADMIN_USERNAME) {
        errEl.textContent = '✕ Solo la cuenta ADMIN puede acceder aquí.';
        return;
      }

      const { data, error } = await sb.auth.signInWithPassword({
        email: window.ESTACIONES_CONFIG.ADMIN_EMAIL,
        password: pass
      });

      if (error || !data.user) {
        errEl.textContent = '✕ Contraseña incorrecta.';
        playTone(210, 0.16, 'sawtooth', 0.12);
        return;
      }

      errEl.textContent = '';
      e.target.reset();
      await loadUserProfile(data.user);
      showToast('Sesión ADMIN activa', 'Todos los cambios se guardan en Supabase en tiempo real.', '🔐');
    });

    document.getElementById('btn-admin-logout').addEventListener('click', async () => {
      if (sb) await sb.auth.signOut();
      await loadUserProfile(null);
      showToast('Sesión ADMIN cerrada', 'El panel quedó bloqueado.', '🔒');
    });

    // Event Form (Title, Date Picker, Image file/URL, Description, URL, Time) -> Supabase Storage + DB
    const evImgFile = document.getElementById('admin-event-img-file');
    const evImgLabel = document.getElementById('admin-event-img-label');
    const evDatePicker = document.getElementById('admin-event-date-picker');
    const evDayInput = document.getElementById('admin-event-day');
    const evDateInput = document.getElementById('admin-event-date');

    function formatSpanishEventDate(isoDate) {
      if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
      const [y, m, d] = isoDate.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const days = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
      const months = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
      const dd = String(d).padStart(2, '0');
      return {
        day: `DÍA ${dd}`,
        num: dd,
        dateLabel: `★ ${days[dt.getDay()]} ${dd} DE ${months[m - 1]} ★`
      };
    }

    if (evDatePicker) {
      evDatePicker.addEventListener('change', () => {
        const parsed = formatSpanishEventDate(evDatePicker.value);
        if (!parsed) return;
        if (evDayInput) evDayInput.value = parsed.day;
        if (evDateInput) evDateInput.value = parsed.dateLabel;
      });
    }

    evImgFile.addEventListener('change', () => {
      const f = evImgFile.files[0];
      evImgLabel.textContent = f ? `✓ ${f.name.slice(0, 22)}` : 'SUBIR IMAGEN (PNG/JPG)';
      evImgLabel.parentElement.classList.toggle('has-file', Boolean(f));
    });

    document.getElementById('admin-event-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fbEl = document.getElementById('admin-event-feedback');
      const setFb = (msg, isErr = false) => {
        if (!fbEl) return;
        fbEl.textContent = msg;
        fbEl.style.color = isErr ? '#ff8a8a' : 'var(--brand-gold)';
      };

      if (!sb) {
        setFb('✕ Error: Supabase no está conectado.', true);
        return;
      }

      // Ensure admin session is up to date even right after reload
      if (!state.isAdmin) {
        const { data: sd } = await sb.auth.getSession();
        if (sd && sd.session && sd.session.user) {
          await loadUserProfile(sd.session.user);
        }
      }
      if (!state.isAdmin) {
        setFb('✕ Inicia sesión con la cuenta ADMIN primero para guardar eventos.', true);
        showToast('Sesión ADMIN requerida', 'Inicia sesión como ADMIN para publicar eventos.', '🔒');
        return;
      }

      const rawTitle = document.getElementById('admin-event-title').value.trim();
      const rawTime = document.getElementById('admin-event-time').value.trim();
      const rawDesc = document.getElementById('admin-event-desc').value.trim();
      if (!rawTitle || !rawTime || !rawDesc) {
        setFb('⚠️ Completa al menos Título, Hora y Descripción del evento.', true);
        return;
      }

      const submitBtn = document.getElementById('admin-event-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'GUARDANDO...';
      setFb('Guardando evento en Supabase...');

      const withTimeout = (promise, ms, label) =>
        Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error(`Tiempo agotado (${label}). Intenta de nuevo.`)), ms))
        ]);

      try {
        const idField = document.getElementById('admin-event-id');
        let imageUrl = document.getElementById('admin-event-img-url').value.trim();
        let eventUrl = document.getElementById('admin-event-url').value.trim();
        if (eventUrl && !/^https?:\/\//i.test(eventUrl)) eventUrl = 'https://' + eventUrl;
        if (imageUrl && !/^https?:\/\//i.test(imageUrl) && !imageUrl.startsWith('./') && !imageUrl.startsWith('/')) {
          imageUrl = 'https://' + imageUrl;
        }

        const uploadedImg = evImgFile.files[0];
        if (uploadedImg) {
          setFb('Subiendo imagen del evento...');
          const ext = (uploadedImg.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
          const path = `events/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
          const { error: upErr } = await withTimeout(
            sb.storage.from('estaciones-media').upload(path, uploadedImg, { upsert: true }),
            20000,
            'subiendo imagen'
          );
          if (upErr) throw upErr;
          imageUrl = sb.storage.from('estaciones-media').getPublicUrl(path).data.publicUrl;
        }

        setFb('Guardando evento en base de datos...');
        const pickedDate = formatSpanishEventDate(evDatePicker ? evDatePicker.value : '');
        const dayRaw = document.getElementById('admin-event-day').value.trim().toUpperCase() || (pickedDate ? pickedDate.day : `DÍA ${state.events.length + 1}`);
        const payload = {
          theme_slug: THEME_SLUG,
          title: rawTitle.toUpperCase(),
          time_label: rawTime.toUpperCase(),
          day: dayRaw,
          num: (pickedDate && pickedDate.num) || dayRaw.replace(/\D/g, '') || String(state.events.length + 1),
          date_label: document.getElementById('admin-event-date').value.trim().toUpperCase() || (pickedDate ? pickedDate.dateLabel : `★ ${dayRaw} · DICIEMBRE ★`),
          event_url: eventUrl || null,
          image_url: imageUrl || null,
          description: rawDesc
        };

        if (idField.value) {
          const { error } = await withTimeout(sb.from('events').update(payload).eq('id', idField.value), 15000, 'actualizando evento');
          if (error) throw error;
          setFb(`✓ Evento "${payload.title}" actualizado correctamente.`);
          showToast('Evento actualizado', 'Cambios publicados en tiempo real.', '✅');
        } else {
          const { error } = await withTimeout(sb.from('events').insert(payload), 15000, 'guardando evento');
          if (error) throw error;
          setFb(`✓ Evento "${payload.title}" publicado en vivo.`);
          showToast('Evento publicado', `"${payload.title}" ya está visible para todos.`, '🎄');
        }

        idField.value = '';
        evImgLabel.textContent = 'SUBIR IMAGEN (PNG/JPG)';
        evImgLabel.parentElement.classList.remove('has-file');
        e.target.reset();
        await fetchEvents();
      } catch (err) {
        console.error('Event save error:', err);
        setFb(`✕ Error al guardar: ${err.message || err}`, true);
        showToast('Error al guardar evento', err.message || 'Intenta de nuevo.', '⚠️');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '+ AGREGAR EVENTO';
      }
    });

    // Song Upload (.mp3, .m4a, .ogg, .wav, .mov) -> Auto-detect Title & Duration + Supabase Storage + DB
    const songFileInput = document.getElementById('admin-song-file');
    const songFileLabel = document.getElementById('admin-song-file-label');
    const songTitleInput = document.getElementById('admin-song-title');
    const songDurInput = document.getElementById('admin-song-duration');
    let detectedSongDuration = '';

    function formatSecsToMMSS(sec) {
      if (!Number.isFinite(sec) || sec <= 0) return '';
      const total = Math.round(sec);
      const m = String(Math.floor(total / 60)).padStart(2, '0');
      const s = String(total % 60).padStart(2, '0');
      return `${m}:${s}`;
    }

    function cleanTitleFromFilename(fname) {
      return formatCleanSongTitle(
        String(fname || '')
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
      );
    }

    songFileInput.addEventListener('change', () => {
      const f = songFileInput.files[0];
      detectedSongDuration = '';
      if (songDurInput) songDurInput.value = '';
      if (!f) {
        songFileLabel.textContent = 'SUBIR AUDIO (.MP3 / .M4A / .OGG / .WAV / .MOV) *';
        songFileLabel.parentElement.classList.remove('has-file');
        return;
      }

      // Auto-fill song title from filename if user hasn't typed one yet
      const autoTitle = cleanTitleFromFilename(f.name);
      if (songTitleInput && !songTitleInput.value.trim() && autoTitle) {
        songTitleInput.value = autoTitle;
      }

      songFileLabel.textContent = `✓ ${f.name.slice(0, 22)} (leyendo duración...)`;
      songFileLabel.parentElement.classList.add('has-file');

      // Read exact audio duration in browser using HTMLAudioElement metadata
      const objUrl = URL.createObjectURL(f);
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.src = objUrl;
      const cleanup = () => { try { URL.revokeObjectURL(objUrl); } catch { /* ignore */ } };
      probe.addEventListener('loadedmetadata', () => {
        const durStr = formatSecsToMMSS(probe.duration);
        detectedSongDuration = durStr;
        if (songDurInput) songDurInput.value = durStr || '';
        songFileLabel.textContent = durStr ? `✓ ${f.name.slice(0, 20)} · ${durStr}` : `✓ ${f.name.slice(0, 24)}`;
        cleanup();
      }, { once: true });
      probe.addEventListener('error', () => {
        songFileLabel.textContent = `✓ ${f.name.slice(0, 24)}`;
        cleanup();
      }, { once: true });
    });

    document.getElementById('admin-song-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fbEl = document.getElementById('admin-song-feedback');
      const setFb = (msg, isErr = false) => {
        if (!fbEl) return;
        fbEl.textContent = msg;
        fbEl.style.color = isErr ? '#ff8a8a' : 'var(--brand-gold)';
      };

      if (!sb) {
        setFb('✕ Error: Supabase no está conectado.', true);
        return;
      }

      if (!state.isAdmin) {
        const { data: sd } = await sb.auth.getSession();
        if (sd && sd.session && sd.session.user) {
          await loadUserProfile(sd.session.user);
        }
      }
      if (!state.isAdmin) {
        setFb('✕ Inicia sesión con la cuenta ADMIN primero para subir canciones.', true);
        return;
      }

      const file = songFileInput.files[0];
      if (!file) {
        setFb('⚠️ Selecciona un archivo de audio primero.', true);
        showToast('Falta archivo', 'Selecciona un archivo .mp3, .m4a, .ogg, .wav o .mov.', '⚠️');
        return;
      }

      const rawTitle = (songTitleInput ? songTitleInput.value.trim() : '') || cleanTitleFromFilename(file.name) || 'TEMA SIN TÍTULO';
      const submitBtn = document.getElementById('admin-song-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'SUBIENDO AUDIO...';
      setFb('Subiendo archivo de audio a Supabase...');

      const withTimeout = (promise, ms, label) =>
        Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error(`Tiempo agotado (${label}). Intenta de nuevo.`)), ms))
        ]);

      try {
        const ext = (file.name.split('.').pop() || 'mp3').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp3';
        const path = `songs/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error: upErr } = await withTimeout(
          sb.storage.from('estaciones-media').upload(path, file, { upsert: true, contentType: file.type || undefined }),
          45000,
          'subiendo audio'
        );
        if (upErr) throw upErr;

        setFb('Guardando tema en la playlist...');
        const audioUrl = sb.storage.from('estaciones-media').getPublicUrl(path).data.publicUrl;
        const title = rawTitle.toUpperCase();
        const rawCodes = document.getElementById('admin-song-code').value
          .split(/[,;|]+/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean);
        const secretCode = rawCodes.length ? rawCodes.join(', ') : null;
        const hintEl = document.getElementById('admin-song-hint');
        const hint = hintEl ? hintEl.value.trim() || null : null;
        const bpm = Math.max(60, Math.min(200, Number(document.getElementById('admin-song-bpm').value) || 120));
        const durationLabel = (songDurInput && songDurInput.value.trim()) || detectedSongDuration || null;

        const { error } = await withTimeout(
          sb.from('songs').insert({
            theme_slug: THEME_SLUG,
            title,
            audio_url: audioUrl,
            file_name: file.name,
            secret_code: secretCode,
            hint,
            bpm,
            duration_label: durationLabel
          }),
          15000,
          'guardando canción'
        );
        if (error) throw error;

        detectedSongDuration = '';
        songFileLabel.textContent = 'SUBIR AUDIO (.MP3 / .M4A / .OGG / .WAV / .MOV) *';
        songFileLabel.parentElement.classList.remove('has-file');
        e.target.reset();
        document.getElementById('admin-song-bpm').value = '120';
        await fetchSongs();
        setFb(`✓ "${title}"${durationLabel ? ` (${durationLabel})` : ''} subida a la playlist.`);
        showToast(
          '¡Canción subida a la nube!',
          secretCode ? `"${title}" se desbloquea con "${secretCode}".` : `"${title}" ya se puede escuchar globalmente.`,
          '🎵'
        );
      } catch (err) {
        console.error('Song upload error:', err);
        setFb(`✕ Error al subir canción: ${err.message || err}`, true);
        showToast('Error al subir canción', err.message || 'Verifica el archivo.', '⚠️');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '+ SUBIR CANCIÓN A PLAYLIST';
      }
    });

    // Clear all real data back to templates
    document.getElementById('btn-reset-demo-data').addEventListener('click', async () => {
      if (!state.isAdmin || !sb) return;
      if (!window.confirm('¿Seguro que deseas borrar todos los eventos, canciones y deseos de la base de datos para volver a las plantillas?')) return;
      await Promise.all([
        sb.from('events').delete().eq('theme_slug', THEME_SLUG),
        sb.from('songs').delete().eq('theme_slug', THEME_SLUG),
        sb.from('wishes').delete().eq('theme_slug', THEME_SLUG)
      ]);
      await fetchAllData();
      showToast('Plantillas restauradas', 'La base de datos quedó limpia.', '🔄');
    });
  }

  /* =========================================================
     SCROLL REVEAL + SNOWFALL
  ========================================================= */
  function initScrollReveal() {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  }

  function initSnowCanvas() {
    const canvas = document.getElementById('snow-canvas');
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakes = Array.from({ length: 60 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.6,
      vx: -0.4 + Math.random() * 0.8,
      vy: 0.5 + Math.random() * 1.1,
      a: 0.22 + Math.random() * 0.5
    }));

    window.addEventListener('resize', () => { width = canvas.width = window.innerWidth; height = canvas.height = window.innerHeight; });

    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.a})`;
        ctx.fill();
        f.x += f.vx; f.y += f.vy;
        if (f.y > height + 6) { f.y = -6; f.x = Math.random() * width; }
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;
      }
      requestAnimationFrame(draw);
    }
    draw();
  }

  /* =========================================================
     BOOT
  ========================================================= */
  document.addEventListener('DOMContentLoaded', async () => {
    initNavigation();
    initCountdown();
    initEventShowcase();
    initWishWall();
    initMolestarPato();
    initMusicPlayer();
    initAuthView();
    initProfileView();
    initAdminView();
    initPatoBugTrigger();
    initScrollReveal();
    initSnowCanvas();

    await fetchAllData();

    const urlParams = new URLSearchParams(window.location.search);
    const isAdminRoute = urlParams.get('admin') === '1' || window.location.pathname === '/admin';

    function applyAdminRouteView() {
      if (!isAdminRoute) return;
      const navLinks = document.getElementById('nav-links');
      if (navLinks) navLinks.style.display = 'none';
      if (window.HQTPrestige && state.profile) {
      const info = window.HQTPrestige.getDisplayPrestige(state.profile, getMyTotalPoints());
      window.HQTPrestige.applyEquippedTheme(info.theme, info.isUnverified);
      window.HQTPrestige.notifyUnseenEggRewards(Array.isArray(state.profile.found_eggs) ? state.profile.found_eggs : []);
    }

    if (state.isAdmin) {
        switchView('admin');
      } else {
        switchView('login');
      }
    }

    if (sb) {
      const { data: sessionData } = await sb.auth.getSession();
      await loadUserProfile(sessionData && sessionData.session ? sessionData.session.user : null);
      applyAdminRouteView();

      // IMPORTANT: Never await Supabase calls synchronously inside onAuthStateChange (causes navigator.locks deadlock!)
      sb.auth.onAuthStateChange((_event, session) => {
        setTimeout(async () => {
          await loadUserProfile(session ? session.user : null);
          applyAdminRouteView();
        }, 0);
      });

      initRealtime();
    } else {
      applyAdminRouteView();
    }

    const firstUnlocked = getActiveSongs().findIndex((s) => isSongUnlocked(s));
    if (firstUnlocked >= 0) selectTrack(firstUnlocked, false);
    updateHudAndScores();
  });
})();
