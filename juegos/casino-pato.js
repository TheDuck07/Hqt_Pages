/* =========================================================
   CASINO DEL PATO — FIRST-PERSON PIXEL-ART BLACKJACK & SLOTS
   - Full pixel-art first-person casino scene (480x270 canvas)
   - Animated Tuxedo Duck Dealer + perspective felt table
   - Win Blackjack -> Optional Double-or-Nothing 3-Duck Slots!
   - Integrated Radio Jukebox (ONLY unlocked songs from Supabase)
========================================================= */
(() => {
  'use strict';

  // Temporary maintenance lock while Temática #2 is being improved
  (() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === '1' || params.get('admin') === '1') return;
    const mount = () => {
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:999999;background:radial-gradient(circle at top,#1f2937,#090d14 70%);color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;font-family:"Space Grotesk",system-ui,sans-serif;';
      ov.innerHTML = '<div style="font-size:3rem;">🔧</div><h1 style="font-size:clamp(1.6rem,4vw,2.4rem);color:#ffd65a;margin:0;">CASINO EN MANTENIMIENTO</h1><p style="max-width:460px;color:#cbd5e1;margin:0;">Los juegos están desactivados temporalmente mientras mejoramos la Temática #2.</p><a href="../index.html" style="margin-top:8px;padding:12px 26px;background:#ffd65a;color:#0f172a;font-weight:800;text-decoration:none;border-radius:8px;">← VOLVER A NAVIDAD</a>';
      document.body.appendChild(ov);
    };
    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount);
  })();

  const canvas = document.getElementById('casino-canvas');
  const ctx = canvas.getContext('2d');
  const W = 480;
  const H = 270;
  canvas.width = W;
  canvas.height = H;

  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v5';

  /* ================= SFX ================= */
  function playSfx(name, vol = 0.5) {
    try {
      const a = new Audio(`../assets/effects/${encodeURIComponent(name)}`);
      a._hqtChannel = 'sfx';
      a.volume = vol;
      a.play().catch(() => {});
    } catch { /* ignore */ }
  }

  /* ================= RADIO JUKEBOX (UNLOCKED SONGS ONLY) ================= */
  const jbAudio = new Audio();
  jbAudio._hqtChannel = 'music';
  jbAudio.volume = 0.4;
  let unlockedSongs = [];
  let jbIdx = -1;

  function normalizeCode(raw) {
    return String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, '').trim();
  }
  function cleanTitle(raw) {
    return String(raw || 'Tema HQT')
      .replace(/\s*\(\s*\d+\s*kbit[^)]*\)/gi, '')
      .replace(/\s*\d+\s*kbits?/gi, '')
      .replace(/\.(mp3|m4a|ogg|wav)$/i, '')
      .trim();
  }
  function getUnlockedCodes() {
    try {
      const p = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      return Array.isArray(p.unlockedCodes) ? p.unlockedCodes : [];
    } catch { return []; }
  }
  function isSongUnlocked(song, codes) {
    if (!song || !song.secret_code) return true;
    const variants = String(song.secret_code).split(/[,;|]+/).map(normalizeCode).filter(Boolean);
    if (!variants.length) return true;
    return variants.some((v) => codes.includes(v));
  }

  async function initJukebox() {
    if (!sb) return;
    const { data } = await sb.from('songs').select('*').order('created_at', { ascending: true });
    const codes = getUnlockedCodes();
    unlockedSongs = (data || []).filter((s) => isSongUnlocked(s, codes));

    const sel = document.getElementById('jb-select');
    if (!unlockedSongs.length) {
      sel.innerHTML = '<option value="">Sin temas desbloqueados</option>';
      return;
    }
    sel.innerHTML = unlockedSongs.map((s, i) => `<option value="${i}">${cleanTitle(s.title)}</option>`).join('');

    function playJb(index) {
      if (!unlockedSongs.length) return;
      jbIdx = ((index % unlockedSongs.length) + unlockedSongs.length) % unlockedSongs.length;
      const song = unlockedSongs[jbIdx];
      sel.value = String(jbIdx);
      jbAudio.src = song.audio_url;
      jbAudio.play().catch(() => {});
      document.getElementById('jb-play').textContent = '⏸';
    }

    sel.addEventListener('change', () => {
      const v = Number(sel.value);
      if (!Number.isNaN(v)) playJb(v);
    });
    document.getElementById('jb-play').addEventListener('click', () => {
      if (jbIdx < 0) { playJb(0); return; }
      if (jbAudio.paused) { jbAudio.play().catch(() => {}); document.getElementById('jb-play').textContent = '⏸'; }
      else { jbAudio.pause(); document.getElementById('jb-play').textContent = '▶'; }
    });
    document.getElementById('jb-prev').addEventListener('click', () => playJb(jbIdx - 1));
    document.getElementById('jb-next').addEventListener('click', () => playJb(jbIdx + 1));
    jbAudio.addEventListener('ended', () => playJb(jbIdx + 1));
  }

  /* ================= REAL USER POINTS SYNC (SUPABASE + LOCAL) ================= */
  let authUser = null;
  let userProfile = null;
  let eggBasePts = 0;

  async function loadUserPoints() {
    if (sb) {
      const { data: sess } = await sb.auth.getSession();
      authUser = sess && sess.session ? sess.session.user : null;
      if (authUser) {
        const { data: prof } = await sb.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
        if (prof) {
          userProfile = prof;
          eggBasePts = (Array.isArray(prof.found_eggs) ? prof.found_eggs.length : 0) * 30;
          state.chips = Math.max(0, eggBasePts + (Number(prof.extra_pts) || 0));
          return;
        }
      }
    }
    try {
      const p = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      eggBasePts = (Array.isArray(p.guestEggs) ? p.guestEggs.length : 0) * 30;
      state.chips = Math.max(0, eggBasePts + (Number(p.guestExtraPts) || 0));
    } catch {
      state.chips = 0;
    }
  }

  async function adjustUserPoints(delta) {
    state.chips = Math.max(0, state.chips + delta);
    const newExtra = state.chips - eggBasePts;
    if (sb && authUser && userProfile) {
      userProfile.extra_pts = newExtra;
      await sb.from('profiles').update({ extra_pts: newExtra }).eq('id', authUser.id);
    } else {
      try {
        const p = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
        p.guestExtraPts = newExtra;
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(p));
      } catch { /* ignore */ }
    }
  }

  /* ================= GAME STATE ================= */
  const state = {
    mode: 'blackjack', // blackjack | slots
    phase: 'bet',      // bet | playerTurn | dealerTurn | winOffer | slotReady | slotSpin | slotResult
    chips: 0,
    bet: 0,
    pendingWin: 0,
    deck: [],
    playerHand: [],
    dealerHand: [],
    hideDealerHole: true,
    duckMood: 'idle', // idle | smug | sweat | laugh | shocked
    msg: 'Elige cuántos de tus PUNTOS quieres apostar contra El Pato.',
    // Slots state
    reels: [0, 0, 0], // 0:duck, 1:cherry, 2:diamond, 3:seven, 4:bell
    reelSpinTimers: [0, 0, 0],
    leverPull: 0,
    coins: []
  };

  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SLOT_SYMS = ['duck', 'cherry', 'diamond', 'seven', 'bell'];

  function buildDeck() {
    const d = [];
    for (const s of SUITS) {
      for (const r of RANKS) d.push({ s, r });
    }
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function handValue(hand) {
    let total = 0, aces = 0;
    for (const c of hand) {
      if (c.r === 'A') { total += 11; aces += 1; }
      else if (['K', 'Q', 'J'].includes(c.r)) total += 10;
      else total += Number(c.r);
    }
    while (total > 21 && aces > 0) { total -= 10; aces -= 1; }
    return total;
  }

  function spawnCoinBurst() {
    for (let i = 0; i < 42; i++) {
      state.coins.push({
        x: W / 2 + (Math.random() - 0.5) * 100,
        y: 165,
        vx: (Math.random() - 0.5) * 140,
        vy: -70 - Math.random() * 120,
        life: 1.8 + Math.random() * 0.8
      });
    }
  }

  const MAX_CASINO_BET = 50;

  /* ================= BLACKJACK & SLOTS FLOW ================= */
  function startHand(amount) {
    if (state.phase !== 'bet') return;
    const clamped = Math.min(MAX_CASINO_BET, Math.max(0, Math.floor(Number(amount) || 0)));
    if (clamped <= 0 || clamped > state.chips) return;
    state.mode = 'blackjack';
    state.bet = clamped;
    adjustUserPoints(-clamped);
    state.pendingWin = 0;
    state.deck = buildDeck();
    state.playerHand = [state.deck.pop(), state.deck.pop()];
    state.dealerHand = [state.deck.pop(), state.deck.pop()];
    state.hideDealerHole = true;
    state.duckMood = 'idle';
    state.phase = 'playerTurn';
    playSfx('seleccion.mp3', 0.45);

    const pv = handValue(state.playerHand);
    if (pv === 21) {
      state.msg = '¡BLACKJACK NATURAL (21)! El Pato está sudando...';
      state.duckMood = 'sweat';
      standHand();
      return;
    }
    state.msg = `Tu mano suma ${pv}. ¿Pedir carta o plantarse?`;
    syncUI();
  }

  function hitHand() {
    if (state.phase !== 'playerTurn') return;
    state.playerHand.push(state.deck.pop());
    playSfx('seleccion.mp3', 0.45);
    const pv = handValue(state.playerHand);
    if (pv > 21) {
      state.hideDealerHole = false;
      state.duckMood = 'laugh';
      state.msg = `Te pasaste (${pv}). El Pato se queda con tus ${state.bet} PTS.`;
      state.bet = 0;
      state.phase = 'bet';
      playSfx('Error.mp3', 0.48);
    } else if (pv === 21) {
      standHand();
      return;
    } else {
      state.msg = `Tu mano suma ${pv}. ¿Otra carta?`;
    }
    syncUI();
  }

  function doubleHand() {
    if (state.phase !== 'playerTurn' || state.playerHand.length > 2) return;
    if (state.bet * 2 > MAX_CASINO_BET * 2 || state.chips < state.bet) return;
    adjustUserPoints(-state.bet);
    state.bet *= 2;
    state.playerHand.push(state.deck.pop());
    playSfx('jump.mp3', 0.5);
    if (handValue(state.playerHand) > 21) {
      state.hideDealerHole = false;
      state.duckMood = 'laugh';
      state.msg = `Doblaste y te pasaste (${handValue(state.playerHand)}). Perdiste ${state.bet} PTS.`;
      state.bet = 0;
      state.phase = 'bet';
      playSfx('Error.mp3', 0.48);
      syncUI();
    } else {
      standHand();
    }
  }

  function standHand() {
    if (state.phase !== 'playerTurn') return;
    state.phase = 'dealerTurn';
    state.hideDealerHole = false;
    syncUI();

    const stepDealer = () => {
      const dv = handValue(state.dealerHand);
      if (dv < 17) {
        state.dealerHand.push(state.deck.pop());
        playSfx('seleccion.mp3', 0.4);
        setTimeout(stepDealer, 520);
        return;
      }
      const pv = handValue(state.playerHand);
      if (dv > 21 || pv > dv) {
        state.pendingWin = state.bet * 2;
        state.duckMood = 'sweat';
        state.phase = 'winOffer';
        state.msg = `¡GANASTE (${pv} vs ${dv})! Premio: ${state.pendingWin} PTS. ¿Cobras o arriesgas TODO en la TRAGAPERRAS x2?`;
        playSfx('Win_2.mp3', 0.5);
      } else if (pv === dv) {
        adjustUserPoints(state.bet);
        state.bet = 0;
        state.duckMood = 'idle';
        state.phase = 'bet';
        state.msg = `Empate (${pv} vs ${dv}). Recuperas tus puntos.`;
      } else {
        state.bet = 0;
        state.duckMood = 'smug';
        state.phase = 'bet';
        state.msg = `El Pato gana (${dv} vs ${pv}).`;
        playSfx('Error.mp3', 0.45);
      }
      syncUI();
    };
    setTimeout(stepDealer, 420);
  }

  function collectSafeWin() {
    if ((state.phase !== 'winOffer' && state.phase !== 'slotReady') || state.pendingWin <= 0) return;
    const payout = state.pendingWin;
    state.pendingWin = 0;
    state.bet = 0;
    state.mode = 'blackjack';
    state.phase = 'bet';
    adjustUserPoints(payout);
    state.duckMood = 'idle';
    state.msg = `¡Puntos guardados! Ahora tienes ${state.chips} PTS.`;
    playSfx('jump.mp3', 0.5);
    syncUI();
  }

  function enterSlotGamble() {
    if (state.phase !== 'winOffer' || state.pendingWin <= 0) return;
    state.mode = 'slots';
    state.phase = 'slotReady';
    state.reels = [0, 0, 0];
    state.leverPull = 0;
    state.msg = `🎰 DOBLE O NADA (${state.pendingWin} → ${state.pendingWin * 2} PTS): ¡Saca 3 PATOS para doblar o pierde todo!`;
    playSfx('seleccion.mp3', 0.5);
    syncUI();
  }

  function pullSlotLever() {
    if (state.mode !== 'slots' || state.phase !== 'slotReady') return;
    state.phase = 'slotSpin';
    state.leverPull = 1.0;
    playSfx('jump.mp3', 0.55);

    // Small realistic probability (~6%) to hit Triple Duck jackpot
    const winTripleDuck = Math.random() < 0.06;
    const finalReels = winTripleDuck
      ? [0, 0, 0]
      : [
          Math.floor(Math.random() * SLOT_SYMS.length),
          Math.floor(Math.random() * SLOT_SYMS.length),
          Math.floor(Math.random() * SLOT_SYMS.length)
        ];
    if (!winTripleDuck && finalReels[0] === 0 && finalReels[1] === 0 && finalReels[2] === 0) {
      finalReels[2] = 1 + Math.floor(Math.random() * (SLOT_SYMS.length - 1));
    }

    state.reelSpinTimers = [1.1, 1.75, 2.4];
    state.targetReels = finalReels;
    state.msg = '🎰 Girando rodillos... ¡Vamos 3 PATOS!';
    syncUI();
  }

  function resolveSlots() {
    if (state.phase !== 'slotSpin') return;
    const isJackpot = state.reels[0] === 0 && state.reels[1] === 0 && state.reels[2] === 0;
    if (isJackpot) {
      const doubled = state.pendingWin * 2;
      adjustUserPoints(doubled);
      state.pendingWin = 0;
      state.bet = 0;
      state.duckMood = 'shocked';
      state.msg = `🦆🦆🦆 ¡TRIPLE PATO! ¡DOBLASTE TU APUESTA (+${doubled} PTS)!`;
      spawnCoinBurst();
      playSfx('Win_2.mp3', 0.6);
    } else {
      const lost = state.pendingWin;
      state.pendingWin = 0;
      state.bet = 0;
      state.duckMood = 'laugh';
      state.msg = `💀 No salieron 3 Patos... Perdiste los ${lost} PTS de esta ronda.`;
      playSfx('Error.mp3', 0.55);
    }
    state.phase = 'slotResult';
    syncUI();
  }

  /* ================= UI DOCK SYNC ================= */
  function syncUI() {
    document.getElementById('hud-chips').textContent = String(state.chips);
    document.getElementById('hud-bet').textContent = String(state.bet || state.pendingWin);
    document.getElementById('casino-msg').textContent = state.msg;

    const act = document.getElementById('casino-actions');
    act.innerHTML = '';

    const addBtn = (label, cls, fn, disabled = false) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `c-btn ${cls}`;
      b.textContent = label;
      b.disabled = disabled;
      b.addEventListener('click', fn);
      act.appendChild(b);
    };

    if (state.phase === 'bet') {
      if (state.chips < 10) {
        document.getElementById('casino-msg').textContent = 'Necesitas al menos 10 PTS disponibles. Gana puntos en los otros minijuegos para apostar.';
      } else {
        [10, 25, 50].forEach((amt) => {
          addBtn(`APOSTAR ${amt} PTS`, 'is-gold', () => startHand(amt), state.chips < amt);
        });
      }
    } else if (state.phase === 'playerTurn') {
      addBtn('🃏 PEDIR CARTA', 'is-green', hitHand);
      addBtn('✋ PLANTARSE', 'is-gold', standHand);
      addBtn('⚡ DOBLAR', '', doubleHand, state.chips < state.bet || state.playerHand.length > 2);
    } else if (state.phase === 'winOffer') {
      addBtn(`💰 COBRAR ${state.pendingWin}`, 'is-green', collectSafeWin);
      addBtn(`🎰 TRAGAPERRAS x2 (${state.pendingWin * 2})`, 'is-gold', enterSlotGamble);
    } else if (state.phase === 'slotReady') {
      addBtn('🎰 TIRAR PALANCA [ESPACIO]', 'is-gold', pullSlotLever);
      addBtn('↩ CANCELAR Y COBRAR', '', collectSafeWin);
    } else if (state.phase === 'slotResult') {
      addBtn('🃏 VOLVER AL BLACKJACK', 'is-green', () => {
        state.mode = 'blackjack';
        state.phase = 'bet';
        state.msg = 'Elige tu apuesta para otra mano contra El Pato.';
        syncUI();
      });
    }
  }

  /* ================= FIRST-PERSON PIXEL-ART RENDERER ================= */
  function drawPixelDuck(cx, cy, scale, mood, t) {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy + Math.sin(t * 2.6) * 2));
    ctx.scale(scale, scale);

    // Tuxedo shoulders
    ctx.fillStyle = '#111827';
    ctx.fillRect(-30, 16, 60, 28);
    // White shirt V
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-10, 16, 20, 18);
    ctx.fillRect(-6, 34, 12, 8);
    // Red bowtie
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-9, 20, 7, 6);
    ctx.fillRect(2, 20, 7, 6);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-2, 21, 4, 4);

    // Duck head
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-18, -18, 36, 34);
    ctx.fillRect(-14, -22, 28, 4);
    // Shading
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-18, 8, 36, 8);

    // Green dealer visor
    ctx.fillStyle = '#15803d';
    ctx.fillRect(-20, -16, 40, 6);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(-18, -12, 36, 4);
    ctx.fillStyle = '#111827';
    ctx.fillRect(-20, -18, 40, 2);

    // Eyes
    const blink = Math.sin(t * 1.4) > 0.96;
    ctx.fillStyle = '#0f172a';
    if (blink) {
      ctx.fillRect(-10, -4, 6, 2);
      ctx.fillRect(4, -4, 6, 2);
    } else if (mood === 'laugh') {
      ctx.fillRect(-10, -5, 6, 2); ctx.fillRect(-10, -3, 2, 2); ctx.fillRect(-6, -3, 2, 2);
      ctx.fillRect(4, -5, 6, 2); ctx.fillRect(4, -3, 2, 2); ctx.fillRect(8, -3, 2, 2);
    } else {
      ctx.fillRect(-9, -6, 5, 6);
      ctx.fillRect(4, -6, 5, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -5, 2, 2);
      ctx.fillRect(5, -5, 2, 2);
    }

    // Sweat drop if player winning
    if (mood === 'sweat' || mood === 'shocked') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(14, -6 + Math.floor((t * 12) % 8), 3, 5);
    }

    // Orange beak
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-9, 3, 18, 7);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(-7, 8, 14, 3);
    if (mood === 'laugh' || mood === 'shocked') {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-5, 6, 10, 4);
    }

    ctx.restore();
  }

  function drawPixelCard(x, y, card, faceDown = false) {
    const cw = 34, ch = 48;
    // Drop shadow on felt
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(x + 2, y + 3, cw, ch);

    if (faceDown) {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = '#ffd65a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
      ctx.fillStyle = '#ffd65a';
      ctx.fillRect(x + 11, y + 18, 12, 12);
      return;
    }

    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);

    const isRed = card.s === '♥' || card.s === '♦';
    ctx.fillStyle = isRed ? '#dc2626' : '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(card.r, x + 4, y + 12);
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(card.s, x + cw / 2, y + 33);
  }

  function drawSlotSymbol(sym, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    if (sym === 'duck') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-14, -12, 28, 24);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-7, 2, 14, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-8, -6, 4, 4);
      ctx.fillRect(4, -6, 4, 4);
    } else if (sym === 'cherry') {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-2, -14, 4, 10);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-13, -2, 11, 11);
      ctx.fillRect(2, 0, 11, 11);
    } else if (sym === 'diamond') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-6, -12, 12, 6);
      ctx.fillRect(-12, -6, 24, 8);
      ctx.fillRect(-6, 2, 12, 6);
      ctx.fillRect(-2, 8, 4, 4);
    } else if (sym === 'seven') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-12, -12, 24, 6);
      ctx.fillRect(4, -6, 6, 8);
      ctx.fillRect(-2, 2, 6, 10);
    } else {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-10, -10, 20, 16);
      ctx.fillRect(-14, 6, 28, 4);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-3, 10, 6, 4);
    }
    ctx.restore();
  }

  function drawCasinoBackdrop(t) {
    // Rich dark burgundy casino walls
    ctx.fillStyle = '#240b12';
    ctx.fillRect(0, 0, W, H);

    // Velvet curtains on sides
    for (let x = 0; x < 72; x += 12) {
      ctx.fillStyle = (x / 12) % 2 === 0 ? '#4c0f1d' : '#380a14';
      ctx.fillRect(x, 0, 12, 165);
      ctx.fillRect(W - x - 12, 0, 12, 165);
    }

    // Neon Casino Sign on back wall
    const glow = 0.75 + Math.sin(t * 4) * 0.25;
    ctx.fillStyle = `rgba(255, 214, 90, ${glow.toFixed(2)})`;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('★ CASINO DEL PATO ★', W / 2, 40);

    // Warm overhead brass lamp glow cone
    const lamp = ctx.createRadialGradient(W / 2, 20, 12, W / 2, 150, 220);
    lamp.addColorStop(0, 'rgba(255, 232, 150, 0.28)');
    lamp.addColorStop(1, 'rgba(255, 232, 150, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, W, H);
  }

  function renderBlackjackScene(t) {
    drawCasinoBackdrop(t);

    // Tuxedo Duck Dealer behind table
    drawPixelDuck(W / 2, 82, 1.15, state.duckMood, t);

    // Perspective Mahogany Rail & Emerald Felt Table (First-Person POV)
    ctx.fillStyle = '#4a2511';
    ctx.beginPath();
    ctx.moveTo(42, 114);
    ctx.lineTo(W - 42, 114);
    ctx.lineTo(W + 30, H);
    ctx.lineTo(-30, H);
    ctx.closePath();
    ctx.fill();

    // Gold trim
    ctx.strokeStyle = '#e4ae39';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Emerald green felt surface
    ctx.fillStyle = '#0f5c36';
    ctx.beginPath();
    ctx.moveTo(56, 120);
    ctx.lineTo(W - 56, 120);
    ctx.lineTo(W + 8, H);
    ctx.lineTo(-8, H);
    ctx.closePath();
    ctx.fill();

    // Felt arc line
    ctx.strokeStyle = 'rgba(255, 214, 90, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(W / 2, 128, 130, 34, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Card shoe on left
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(68, 124, 30, 18);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(72, 127, 22, 12);

    // Stacked pixel chips in foreground right
    const chipColors = ['#dc2626', '#2563eb', '#eab308'];
    for (let s = 0; s < 3; s++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = chipColors[s];
        ctx.fillRect(368 + s * 22, 198 - c * 4, 16, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(374 + s * 22, 198 - c * 4, 4, 2);
      }
    }

    // Dealer cards
    if (state.dealerHand.length) {
      const startX = W / 2 - (state.dealerHand.length * 38) / 2;
      state.dealerHand.forEach((c, i) => {
        drawPixelCard(startX + i * 38, 118, c, state.hideDealerHole && i === 1);
      });
      const dLabel = state.hideDealerHole ? '?' : handValue(state.dealerHand);
      ctx.fillStyle = '#ffd65a';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`PATO: ${dLabel}`, W / 2, 113);
    }

    // Player cards (closer in first-person foreground!)
    if (state.playerHand.length) {
      const startX = W / 2 - (state.playerHand.length * 40) / 2;
      state.playerHand.forEach((c, i) => {
        drawPixelCard(startX + i * 40, 174, c, false);
      });
      ctx.fillStyle = '#4dff88';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`TÚ: ${handValue(state.playerHand)}`, W / 2, 170);
    }
  }

  function renderSlotsScene(t) {
    drawCasinoBackdrop(t);

    // Chunky Pixel-Art Slot Machine Cabinet (First-Person)
    const mx = 104, my = 46, mw = 272, mh = 180;
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#ffd65a';
    ctx.lineWidth = 4;
    ctx.strokeRect(mx, my, mw, mh);

    // Marquee top lights
    ctx.fillStyle = '#1c0c12';
    ctx.fillRect(mx + 12, my + 10, mw - 24, 28);
    for (let i = 0; i < 12; i++) {
      const lit = Math.floor(t * 6 + i) % 2 === 0;
      ctx.fillStyle = lit ? '#fef08a' : '#78350f';
      ctx.fillRect(mx + 16 + i * 21, my + 12, 6, 4);
    }
    ctx.fillStyle = '#ffd65a';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🦆 TRIPLE PATO = x2 🦆', W / 2, my + 31);

    // 3 Recessed Reel Windows
    for (let r = 0; r < 3; r++) {
      const rx = mx + 22 + r * 80;
      const ry = my + 52;
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(rx, ry, 68, 72);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx, ry, 68, 72);

      const symIdx = state.reelSpinTimers[r] > 0
        ? Math.floor(t * 22 + r * 2) % SLOT_SYMS.length
        : state.reels[r];
      drawSlotSymbol(SLOT_SYMS[symIdx], rx + 34, ry + 36);
    }

    // Payline bar
    ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.fillRect(mx + 14, my + 87, mw - 28, 3);

    // Pull Lever on right side of cabinet
    const lx = mx + mw + 4;
    const ly = my + 110;
    const tipY = ly - 46 + state.leverPull * 74;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(lx, ly - 8, 14, 16);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx + 12, ly);
    ctx.lineTo(lx + 24, tipY);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(lx + 24, tipY, 10, 0, Math.PI * 2);
    ctx.fill();

    // Coin tray at bottom
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(mx + 44, my + 142, mw - 88, 22);

    // Golden coin particles on jackpot
    state.coins.forEach((c) => {
      ctx.fillStyle = '#ffd65a';
      ctx.fillRect(Math.round(c.x), Math.round(c.y), 6, 6);
    });
  }

  /* ================= MAIN LOOP ================= */
  let lastT = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const t = now * 0.001;

    if (state.leverPull > 0) state.leverPull = Math.max(0, state.leverPull - dt * 2.2);

    if (state.phase === 'slotSpin') {
      let anySpinning = false;
      for (let i = 0; i < 3; i++) {
        if (state.reelSpinTimers[i] > 0) {
          state.reelSpinTimers[i] -= dt;
          if (state.reelSpinTimers[i] <= 0) {
            state.reels[i] = state.targetReels[i];
            playSfx('seleccion.mp3', 0.45);
          } else {
            anySpinning = true;
          }
        }
      }
      if (!anySpinning) resolveSlots();
    }

    for (let i = state.coins.length - 1; i >= 0; i--) {
      const c = state.coins[i];
      c.life -= dt;
      c.vy += 260 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.life <= 0) state.coins.splice(i, 1);
    }

    ctx.imageSmoothingEnabled = false;
    if (state.mode === 'slots') renderSlotsScene(t);
    else renderBlackjackScene(t);
  }

  /* ================= EVENTS & BOOT ================= */
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && state.mode === 'slots' && state.phase === 'slotReady') {
      e.preventDefault();
      pullSlotLever();
    }
  });

  document.getElementById('btn-enter-casino').addEventListener('click', () => {
    document.getElementById('casino-intro').hidden = true;
    document.getElementById('casino-dock').hidden = false;
    playSfx('seleccion.mp3', 0.5);
    syncUI();
  });

  (async () => {
    if (window.HQTGameShell && typeof window.HQTGameShell.initSession === 'function') {
      await window.HQTGameShell.initSession();
    }
    await loadUserPoints();
    await initJukebox();
    syncUI();
    requestAnimationFrame(loop);
  })();
})();
