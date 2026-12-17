/* =========================================================
   02 · ISLA NAVIDEÑA — PIXEL ART OPEN-WORLD SANDBOX
   Club Penguin style click-to-walk plaza + Decoratable Houses
   + Points-unlocked Furniture/Consoles/Toys/Gifts + Neighbor Letters
   100% Pixel Art Canvas (Zero Emojis)
========================================================= */
'use strict';

(() => {
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v5';

  // Logical Pixel-Art Resolution (crisp 16-bit scaling)
  const W = 400;
  const H = 240;

  /* =========================================================
     PIXEL ART CATALOG (UNLOCKED BY ACCUMULATED POINTS)
  ========================================================= */
  const CATALOG = [
    // Muebles
    { id: 'alfombra', name: 'Alfombra Roja', cat: 'muebles', reqPts: 0, w: 36, h: 18 },
    { id: 'mesa', name: 'Mesa Madera', cat: 'muebles', reqPts: 0, w: 26, h: 18 },
    { id: 'cama', name: 'Cama Navideña', cat: 'muebles', reqPts: 100, w: 32, h: 22 },
    { id: 'sofa', name: 'Sofá Festivo', cat: 'muebles', reqPts: 200, w: 36, h: 20 },
    { id: 'chimenea', name: 'Chimenea', cat: 'muebles', reqPts: 350, w: 30, h: 32 },
    // Accesorios Navideños
    { id: 'calcetines', name: 'Calcetines', cat: 'navidad', reqPts: 0, w: 20, h: 14 },
    { id: 'corona', name: 'Corona Verde', cat: 'navidad', reqPts: 50, w: 18, h: 18 },
    { id: 'arbol', name: 'Árbol Pixel', cat: 'navidad', reqPts: 150, w: 26, h: 38 },
    { id: 'luces', name: 'Lámpara LED', cat: 'navidad', reqPts: 250, w: 14, h: 28 },
    { id: 'muneco', name: 'Muñeco Nieve', cat: 'navidad', reqPts: 400, w: 20, h: 28 },
    // Consolas
    { id: 'portatil', name: 'Game Boy', cat: 'consolas', reqPts: 300, w: 14, h: 18 },
    { id: 'consola64', name: 'Consola + TV', cat: 'consolas', reqPts: 500, w: 28, h: 28 },
    { id: 'pcgamer', name: 'PC Gamer RGB', cat: 'consolas', reqPts: 900, w: 32, h: 28 },
    // Juguetes y Regalos
    { id: 'regalos', name: 'Regalos', cat: 'juguetes', reqPts: 50, w: 24, h: 18 },
    { id: 'osito', name: 'Osito Peluche', cat: 'juguetes', reqPts: 150, w: 16, h: 20 },
    { id: 'tren', name: 'Tren Juguete', cat: 'juguetes', reqPts: 450, w: 32, h: 16 },
    { id: 'patogigante', name: 'Pato de Hule', cat: 'juguetes', reqPts: 750, w: 22, h: 22 }
  ];

  /* =========================================================
     PIXEL ART DRAWING PRIMITIVES
  ========================================================= */
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawItemSprite(ctx, id, x, y, tick) {
    const ox = Math.round(x);
    const oy = Math.round(y);

    switch (id) {
      case 'alfombra':
        px(ctx, ox - 18, oy - 9, 36, 18, '#9E2A2B');
        px(ctx, ox - 16, oy - 7, 32, 14, '#EA5252');
        px(ctx, ox - 14, oy - 5, 28, 10, '#FFD65A');
        px(ctx, ox - 12, oy - 3, 24, 6, '#EA5252');
        break;
      case 'mesa':
        px(ctx, ox - 13, oy - 8, 26, 10, '#8D5524');
        px(ctx, ox - 12, oy - 7, 24, 6, '#B5743B');
        px(ctx, ox - 11, oy + 2, 4, 8, '#5C3415');
        px(ctx, ox + 7, oy + 2, 4, 8, '#5C3415');
        px(ctx, ox - 4, oy - 6, 8, 4, '#FFFFFF');
        px(ctx, ox - 2, oy - 7, 4, 2, '#EA5252');
        break;
      case 'cama':
        px(ctx, ox - 16, oy - 12, 32, 22, '#5C3415');
        px(ctx, ox - 14, oy - 10, 10, 8, '#FFFFFF');
        px(ctx, ox - 4, oy - 10, 18, 18, '#EA5252');
        px(ctx, ox - 14, oy - 2, 28, 10, '#C93838');
        px(ctx, ox - 14, oy + 2, 28, 3, '#FFD65A');
        break;
      case 'sofa':
        px(ctx, ox - 18, oy - 12, 36, 14, '#B02A2A');
        px(ctx, ox - 18, oy - 4, 6, 12, '#8E1E1E');
        px(ctx, ox + 12, oy - 4, 6, 12, '#8E1E1E');
        px(ctx, ox - 12, oy - 3, 24, 10, '#EA5252');
        px(ctx, ox - 10, oy - 9, 8, 6, '#FFD65A');
        px(ctx, ox + 2, oy - 9, 8, 6, '#5B7E3C');
        break;
      case 'chimenea': {
        px(ctx, ox - 15, oy - 24, 30, 28, '#7A3E2D');
        px(ctx, ox - 17, oy - 26, 34, 4, '#5C3415');
        px(ctx, ox - 13, oy - 22, 26, 2, '#9E5440');
        px(ctx, ox - 9, oy - 14, 18, 18, '#141614');
        const flicker = Math.floor(tick / 8) % 2;
        px(ctx, ox - 6, oy - 6, 12, 8, '#FF7A1A');
        px(ctx, ox - 4, oy - 10 + flicker, 8, 10 - flicker, '#FFD65A');
        px(ctx, ox - 2, oy - 5, 4, 5, '#FFF5C4');
        break;
      }
      case 'calcetines':
        px(ctx, ox - 10, oy - 8, 20, 2, '#FFD65A');
        px(ctx, ox - 8, oy - 6, 5, 9, '#EA5252');
        px(ctx, ox - 8, oy - 6, 5, 2, '#FFFFFF');
        px(ctx, ox - 8, oy + 1, 7, 3, '#EA5252');
        px(ctx, ox + 2, oy - 6, 5, 9, '#5B7E3C');
        px(ctx, ox + 2, oy - 6, 5, 2, '#FFFFFF');
        px(ctx, ox + 2, oy + 1, 7, 3, '#5B7E3C');
        break;
      case 'corona':
        px(ctx, ox - 7, oy - 8, 14, 16, '#2E5C1E');
        px(ctx, ox - 9, oy - 6, 18, 12, '#5B7E3C');
        px(ctx, ox - 4, oy - 4, 8, 8, '#3B2314');
        px(ctx, ox - 3, oy + 4, 6, 4, '#EA5252');
        px(ctx, ox - 6, oy - 3, 2, 2, '#FFD65A');
        px(ctx, ox + 4, oy - 3, 2, 2, '#EA5252');
        break;
      case 'arbol': {
        px(ctx, ox - 3, oy + 4, 6, 8, '#6B3E26');
        px(ctx, ox - 13, oy - 2, 26, 8, '#2E5C1E');
        px(ctx, ox - 10, oy - 10, 20, 9, '#417A2B');
        px(ctx, ox - 7, oy - 18, 14, 9, '#5B7E3C');
        px(ctx, ox - 4, oy - 24, 8, 7, '#6D9948');
        px(ctx, ox - 2, oy - 28, 4, 4, '#FFD65A');
        const blink = Math.floor(tick / 15) % 2;
        px(ctx, ox - 6, oy - 1, 3, 3, blink ? '#EA5252' : '#FFD65A');
        px(ctx, ox + 4, oy - 7, 3, 3, blink ? '#5CE1E6' : '#EA5252');
        px(ctx, ox - 3, oy - 15, 3, 3, blink ? '#FFD65A' : '#FF79C6');
        px(ctx, ox + 2, oy - 1, 3, 3, '#FFD65A');
        break;
      }
      case 'luces': {
        px(ctx, ox - 4, oy + 8, 8, 3, '#2E332D');
        px(ctx, ox - 1, oy - 10, 2, 18, '#555E54');
        const glow = Math.floor(tick / 12) % 2 ? '#FFD65A' : '#FFF5C4';
        px(ctx, ox - 5, oy - 16, 10, 7, glow);
        px(ctx, ox - 6, oy - 18, 12, 2, '#EA5252');
        break;
      }
      case 'muneco':
        px(ctx, ox - 8, oy - 2, 16, 12, '#FFFFFF');
        px(ctx, ox - 6, oy - 12, 12, 10, '#F0F4F8');
        px(ctx, ox - 7, oy - 4, 14, 2, '#EA5252');
        px(ctx, ox - 5, oy - 17, 10, 5, '#141614');
        px(ctx, ox - 7, oy - 13, 14, 2, '#141614');
        px(ctx, ox - 3, oy - 9, 2, 2, '#0C0D0C');
        px(ctx, ox + 1, oy - 9, 2, 2, '#0C0D0C');
        px(ctx, ox, oy - 7, 5, 2, '#FF7A1A');
        break;
      case 'portatil':
        px(ctx, ox - 7, oy - 9, 14, 18, '#D9D9D9');
        px(ctx, ox - 5, oy - 7, 10, 7, '#5B7E3C');
        px(ctx, ox - 4, oy + 2, 3, 3, '#141614');
        px(ctx, ox + 2, oy + 2, 2, 2, '#EA5252');
        px(ctx, ox + 4, oy + 4, 2, 2, '#EA5252');
        break;
      case 'consola64': {
        // Stand + CRT TV + Retro Console
        px(ctx, ox - 14, oy + 2, 28, 8, '#5C3415');
        px(ctx, ox - 12, oy - 16, 24, 18, '#2C3038');
        const screenC = Math.floor(tick / 10) % 2 ? '#3B82F6' : '#5CE1E6';
        px(ctx, ox - 9, oy - 13, 18, 12, screenC);
        px(ctx, ox - 4, oy - 9, 6, 4, '#FFD65A');
        px(ctx, ox - 8, oy + 4, 10, 4, '#141614');
        px(ctx, ox + 4, oy + 4, 4, 4, '#EA5252');
        break;
      }
      case 'pcgamer': {
        px(ctx, ox - 16, oy + 2, 32, 8, '#23262B');
        px(ctx, ox - 14, oy - 14, 18, 14, '#141614');
        const rgb = ['#FF4FD8', '#5CE1E6', '#4DFF88', '#FFD65A'][Math.floor(tick / 8) % 4];
        px(ctx, ox - 12, oy - 12, 14, 10, '#1B2838');
        px(ctx, ox - 10, oy - 10, 10, 2, rgb);
        px(ctx, ox + 6, oy - 14, 9, 16, '#141614');
        px(ctx, ox + 8, oy - 12, 5, 12, rgb);
        px(ctx, ox - 12, oy + 4, 14, 2, rgb);
        break;
      }
      case 'regalos':
        px(ctx, ox - 12, oy - 4, 12, 12, '#EA5252');
        px(ctx, ox - 7, oy - 4, 2, 12, '#FFD65A');
        px(ctx, ox - 12, oy + 1, 12, 2, '#FFD65A');
        px(ctx, ox + 1, oy - 8, 11, 16, '#5B7E3C');
        px(ctx, ox + 5, oy - 8, 2, 16, '#EA5252');
        px(ctx, ox + 1, oy - 1, 11, 2, '#EA5252');
        break;
      case 'osito':
        px(ctx, ox - 6, oy - 10, 4, 4, '#8D5524');
        px(ctx, ox + 2, oy - 10, 4, 4, '#8D5524');
        px(ctx, ox - 6, oy - 8, 12, 10, '#B5743B');
        px(ctx, ox - 7, oy + 2, 14, 8, '#8D5524');
        px(ctx, ox - 3, oy - 5, 2, 2, '#0C0D0C');
        px(ctx, ox + 1, oy - 5, 2, 2, '#0C0D0C');
        px(ctx, ox - 3, oy + 2, 6, 2, '#EA5252');
        break;
      case 'tren':
        px(ctx, ox - 16, oy + 5, 32, 2, '#555E54');
        px(ctx, ox - 14, oy - 4, 12, 8, '#EA5252');
        px(ctx, ox - 12, oy - 8, 4, 4, '#141614');
        px(ctx, ox, oy - 2, 12, 6, '#5B7E3C');
        px(ctx, ox + 2, oy - 5, 8, 3, '#FFD65A');
        px(ctx, ox - 12, oy + 4, 3, 3, '#FFD65A');
        px(ctx, ox - 5, oy + 4, 3, 3, '#FFD65A');
        px(ctx, ox + 2, oy + 4, 3, 3, '#FFD65A');
        px(ctx, ox + 8, oy + 4, 3, 3, '#FFD65A');
        break;
      case 'patogigante':
        px(ctx, ox - 10, oy - 2, 20, 12, '#FFD65A');
        px(ctx, ox - 12, oy - 4, 4, 6, '#F5C02E');
        px(ctx, ox - 2, oy - 12, 12, 12, '#FFD65A');
        px(ctx, ox + 9, oy - 7, 5, 4, '#FF7A1A');
        px(ctx, ox + 5, oy - 9, 2, 2, '#0C0D0C');
        px(ctx, ox - 2, oy - 15, 10, 3, '#EA5252');
        px(ctx, ox - 3, oy - 13, 12, 2, '#FFFFFF');
        break;
    }
  }

  function drawPixelAvatar(ctx, x, y, facing, walking, tick, label, isMe) {
    const ox = Math.round(x);
    const oy = Math.round(y);
    const bob = walking ? (Math.floor(tick / 5) % 2 ? -2 : 0) : 0;

    // Ground shadow
    px(ctx, ox - 7, oy + 5, 14, 4, 'rgba(12,13,12,0.32)');

    // Feet (waddle)
    const step = walking ? (Math.floor(tick / 5) % 2 ? 2 : -2) : 0;
    px(ctx, ox - 5, oy + 3 + (step > 0 ? 1 : 0), 4, 3, '#FF7A1A');
    px(ctx, ox + 1, oy + 3 + (step < 0 ? 1 : 0), 4, 3, '#FF7A1A');

    // Penguin/Duck Body
    px(ctx, ox - 7, oy - 9 + bob, 14, 13, isMe ? '#1B8EF2' : '#5B7E3C');
    px(ctx, ox - 4, oy - 6 + bob, 8, 9, '#FFFFFF');
    // Scarf
    px(ctx, ox - 7, oy - 8 + bob, 14, 3, '#EA5252');
    px(ctx, ox + (facing >= 0 ? 3 : -6), oy - 5 + bob, 3, 4, '#EA5252');

    // Head
    px(ctx, ox - 6, oy - 18 + bob, 12, 10, isMe ? '#1B8EF2' : '#5B7E3C');
    // Eyes
    const ex = facing >= 0 ? ox + 1 : ox - 4;
    px(ctx, ex, oy - 15 + bob, 2, 2, '#FFFFFF');
    px(ctx, ex + (facing >= 0 ? 1 : 0), oy - 15 + bob, 1, 2, '#0C0D0C');
    // Beak
    px(ctx, facing >= 0 ? ox + 5 : ox - 9, oy - 13 + bob, 4, 3, '#FFD65A');

    // Santa Hat
    px(ctx, ox - 6, oy - 23 + bob, 12, 4, '#EA5252');
    px(ctx, ox - 7, oy - 20 + bob, 14, 2, '#FFFFFF');
    px(ctx, ox + (facing >= 0 ? -7 : 5), oy - 24 + bob, 3, 3, '#FFFFFF');

    // Nameplate
    ctx.font = 'bold 6px "DM Mono", monospace';
    ctx.textAlign = 'center';
    const text = (label || 'JUGADOR').slice(0, 12).toUpperCase();
    const tw = Math.max(26, text.length * 4.4 + 6);
    px(ctx, ox - tw / 2, oy - 34 + bob, tw, 8, isMe ? '#0C0D0C' : 'rgba(12,13,12,0.75)');
    ctx.fillStyle = isMe ? '#FFD65A' : '#FFFFFF';
    ctx.fillText(text, ox, oy - 28 + bob);
  }

  function drawPixelCabin(ctx, x, y, roofColor, label, isMine, hasUnread) {
    const ox = Math.round(x);
    const oy = Math.round(y);
    // Shadow
    px(ctx, ox - 24, oy + 14, 48, 6, 'rgba(12,13,12,0.22)');
    // Cabin walls
    px(ctx, ox - 20, oy - 8, 40, 24, '#8D5524');
    px(ctx, ox - 18, oy - 6, 36, 20, '#B5743B');
    // Roof + Snow Cap
    px(ctx, ox - 24, oy - 16, 48, 9, roofColor);
    px(ctx, ox - 18, oy - 22, 36, 7, roofColor);
    px(ctx, ox - 22, oy - 17, 44, 3, '#FFFFFF');
    px(ctx, ox - 15, oy - 23, 30, 3, '#FFFFFF');
    // Door
    px(ctx, ox - 5, oy + 2, 10, 14, '#4A2810');
    px(ctx, ox + 2, oy + 9, 2, 2, '#FFD65A');
    // Warm Glowing Windows
    px(ctx, ox - 15, oy - 2, 7, 7, '#FFD65A');
    px(ctx, ox + 8, oy - 2, 7, 7, '#FFD65A');
    // Mailbox outside house
    px(ctx, ox + 22, oy + 8, 2, 8, '#4A2810');
    px(ctx, ox + 20, oy + 5, 7, 4, hasUnread ? '#FFD65A' : '#EA5252');

    // House Sign
    ctx.font = 'bold 6px "DM Mono", monospace';
    ctx.textAlign = 'center';
    const txt = label.slice(0, 13).toUpperCase();
    const tw = Math.max(36, txt.length * 4.4 + 8);
    px(ctx, ox - tw / 2, oy - 34, tw, 9, isMine ? '#FFD65A' : '#0C0D0C');
    ctx.fillStyle = isMine ? '#0C0D0C' : '#FFFFFF';
    ctx.fillText(txt, ox, oy - 27);
  }

  /* =========================================================
     GAME STATE
  ========================================================= */
  const PLAZA_SPOTS = [
    { x: 64, y: 84, roof: '#EA5252' },
    { x: 162, y: 66, roof: '#5B7E3C' },
    { x: 252, y: 66, roof: '#1B8EF2' },
    { x: 338, y: 86, roof: '#9B5DE5' },
    { x: 68, y: 186, roof: '#FF9D23' },
    { x: 336, y: 186, roof: '#EA5252' }
  ];

  const state = {
    mode: 'plaza', // 'plaza' | 'house'
    authUser: null,
    myProfile: null,
    neighbors: [],
    visitingOwner: null, // profile object whose house we're inside
    myItems: [], // [{ id, x, y }]
    letters: [],
    selectedCat: 'muebles',
    selectedItemId: null,
    eraseMode: false,
    tick: 0,
    player: { x: 200, y: 148, tx: 200, ty: 148, facing: 1 },
    keys: {},
    snow: Array.from({ length: 46 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vy: 0.35 + Math.random() * 0.6
    }))
  };

  function normalizePlacedItems(raw) {
    if (!Array.isArray(raw)) return [];
    // Support both old string[] format and new { id, x, y }[] pixel-art format
    return raw
      .map((entry, i) => {
        if (typeof entry === 'string') {
          const valid = CATALOG.find((c) => c.id === entry);
          if (!valid) return null;
          return { id: entry, x: 95 + (i % 5) * 52, y: 118 + Math.floor(i / 5) * 44 };
        }
        if (entry && entry.id && CATALOG.some((c) => c.id === entry.id)) {
          return { id: entry.id, x: Number(entry.x) || 200, y: Number(entry.y) || 140 };
        }
        return null;
      })
      .filter(Boolean);
  }

  function getMyTotalPoints() {
    if (state.myProfile) {
      const eggs = Array.isArray(state.myProfile.found_eggs) ? state.myProfile.found_eggs.length : 0;
      return eggs * 150 + (Number(state.myProfile.extra_pts) || 0);
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      const eggs = Array.isArray(prefs.guestEggs) ? prefs.guestEggs.length : 0;
      return eggs * 150 + (Number(prefs.guestExtraPts) || 0);
    } catch {
      return 0;
    }
  }

  function getMyName() {
    return (state.myProfile && state.myProfile.username) || 'INVITADO';
  }

  function isInMyOwnHouse() {
    if (state.mode !== 'house') return false;
    if (!state.visitingOwner) return true;
    return Boolean(state.authUser && state.visitingOwner.id === state.authUser.id);
  }

  function getCurrentHouseItems() {
    if (isInMyOwnHouse()) return state.myItems;
    return normalizePlacedItems(state.visitingOwner && state.visitingOwner.island_items);
  }

  async function saveMyHouseItems() {
    if (sb && state.authUser && state.myProfile) {
      const { data } = await sb
        .from('profiles')
        .update({ island_items: state.myItems })
        .eq('id', state.authUser.id)
        .select()
        .single();
      if (data) state.myProfile = data;
    } else {
      try {
        const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
        prefs.guestIslandItems = state.myItems;
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(prefs));
      } catch { /* ignore */ }
    }
  }

  /* =========================================================
     SUPABASE DATA LOADING (NEIGHBORS & LETTERS)
  ========================================================= */
  async function loadWorldData() {
    if (!sb) return;
    const { data: sessionData } = await sb.auth.getSession();
    state.authUser = sessionData && sessionData.session ? sessionData.session.user : null;

    const { data: allProfiles } = await sb
      .from('profiles')
      .select('id, username, extra_pts, found_eggs, island_items')
      .order('updated_at', { ascending: false })
      .limit(12);

    const profiles = allProfiles || [];
    if (state.authUser) {
      state.myProfile = profiles.find((p) => p.id === state.authUser.id) || null;
      if (!state.myProfile) {
        const { data: mine } = await sb.from('profiles').select('*').eq('id', state.authUser.id).maybeSingle();
        state.myProfile = mine;
      }
      state.myItems = normalizePlacedItems(state.myProfile && state.myProfile.island_items);
    } else {
      try {
        const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
        state.myItems = normalizePlacedItems(prefs.guestIslandItems);
      } catch { state.myItems = []; }
    }

    state.neighbors = profiles.filter((p) => !state.authUser || p.id !== state.authUser.id);
    await loadLetters();
    updateHud();
    renderCatalog();
    renderNeighborsList();
  }

  async function loadLetters() {
    if (!sb || !state.authUser) {
      state.letters = [];
      updateMailboxBadge();
      return;
    }
    const { data } = await sb
      .from('island_letters')
      .select('*')
      .eq('recipient_id', state.authUser.id)
      .order('created_at', { ascending: false });
    state.letters = data || [];
    updateMailboxBadge();
  }

  function updateMailboxBadge() {
    const unread = state.letters.filter((l) => !l.is_read).length;
    const btn = document.getElementById('btn-open-mailbox');
    if (btn) btn.textContent = unread ? `BUZÓN (${unread} NUEVAS)` : `BUZÓN (${state.letters.length})`;
  }

  /* =========================================================
     PLAZA HOUSES MAPPING (YOUR HOUSE + REAL NEIGHBORS)
  ========================================================= */
  function getPlazaHouses() {
    const list = [];
    // Slot 0 is ALWAYS your own house
    list.push({
      ...PLAZA_SPOTS[0],
      label: 'MI CASA',
      isMine: true,
      owner: state.myProfile || { id: 'guest', username: getMyName(), island_items: state.myItems }
    });
    // Remaining slots filled with real Supabase neighbors!
    state.neighbors.slice(0, PLAZA_SPOTS.length - 1).forEach((n, i) => {
      list.push({
        ...PLAZA_SPOTS[i + 1],
        label: n.username || 'VECINO',
        isMine: false,
        owner: n
      });
    });
    return list;
  }

  /* =========================================================
     RENDERING (OPEN WORLD PLAZA + HOUSE INTERIOR)
  ========================================================= */
  function drawPlaza(ctx) {
    // Snowy Ground
    px(ctx, 0, 0, W, H, '#DCE7F2');
    // Upper Pine Forest Backdrop
    px(ctx, 0, 0, W, 38, '#1F3618');
    for (let tx = 8; tx < W; tx += 22) {
      px(ctx, tx, 22, 16, 16, '#2E5C1E');
      px(ctx, tx + 3, 14, 10, 10, '#5B7E3C');
      px(ctx, tx + 6, 9, 4, 6, '#FFFFFF');
    }

    // Snowy Village Cobblestone Cross Paths
    px(ctx, 182, 38, 36, H - 38, '#B8C6D4');
    px(ctx, 40, 126, W - 80, 30, '#B8C6D4');
    px(ctx, 186, 42, 28, H - 46, '#CBD7E3');
    px(ctx, 44, 130, W - 88, 22, '#CBD7E3');

    // Central Plaza Circle + Giant Pixel Christmas Tree
    px(ctx, 168, 108, 64, 56, '#E8F0F8');
    drawItemSprite(ctx, 'arbol', 200, 136, state.tick);

    // Plaza Snowman & Lamp Posts
    drawItemSprite(ctx, 'muneco', 152, 142, state.tick);
    drawItemSprite(ctx, 'luces', 152, 110, state.tick);
    drawItemSprite(ctx, 'luces', 248, 110, state.tick);

    // Central Post Office Mailbox
    px(ctx, 240, 146, 3, 12, '#4A2810');
    px(ctx, 236, 138, 12, 9, '#EA5252');
    px(ctx, 238, 140, 8, 2, '#FFD65A');
    ctx.font = 'bold 5px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0C0D0C';
    ctx.fillText('CORREO', 242, 135);

    // Draw Real User Houses
    const unread = state.letters.some((l) => !l.is_read);
    getPlazaHouses().forEach((h) => {
      drawPixelCabin(ctx, h.x, h.y, h.roof, h.label, h.isMine, h.isMine && unread);
    });
  }

  function drawHouseInterior(ctx) {
    // Warm Cabin Walls
    px(ctx, 0, 0, W, 64, '#5C3415');
    for (let wy = 8; wy < 64; wy += 12) {
      px(ctx, 0, wy, W, 2, '#47260D');
    }
    px(ctx, 0, 62, W, 4, '#FFD65A');

    // Snowy Pixel Window in Center Wall
    px(ctx, 168, 14, 64, 34, '#3B2314');
    px(ctx, 172, 18, 56, 26, '#1B3358');
    px(ctx, 199, 18, 2, 26, '#3B2314');
    px(ctx, 172, 30, 56, 2, '#3B2314');
    // Twinkling stars & snow outside window
    px(ctx, 182, 22, 2, 2, '#FFD65A');
    px(ctx, 214, 24, 2, 2, '#FFFFFF');
    px(ctx, 172, 38, 56, 6, '#DCE7F2');

    // Warm Wooden Plank Floor
    px(ctx, 0, 66, W, H - 66, '#A97142');
    for (let fy = 66; fy < H; fy += 14) {
      px(ctx, 0, fy, W, 1, '#8C5930');
    }

    // Exit Door Mat at Bottom Center
    px(ctx, 176, H - 18, 48, 14, '#5B7E3C');
    px(ctx, 180, H - 15, 40, 8, '#FFD65A');
    ctx.font = 'bold 6px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0C0D0C';
    ctx.fillText('SALIR', 200, H - 9);

    // Draw Placed Pixel Furniture / Consoles / Toys (sorted by Y for depth!)
    const items = [...getCurrentHouseItems()].sort((a, b) => a.y - b.y);
    items.forEach((it) => drawItemSprite(ctx, it.id, it.x, it.y, state.tick));
  }

  function drawSnowParticles(ctx) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const f of state.snow) {
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2);
      f.y += f.vy;
      if (f.y > H) {
        f.y = 0;
        f.x = Math.random() * W;
      }
    }
  }

  function updatePlayer() {
    const p = state.player;
    const speed = 2.1;

    // Keyboard WASD / Arrow movement
    let kx = 0, ky = 0;
    if (state.keys.ArrowLeft || state.keys.a || state.keys.A) kx -= 1;
    if (state.keys.ArrowRight || state.keys.d || state.keys.D) kx += 1;
    if (state.keys.ArrowUp || state.keys.w || state.keys.W) ky -= 1;
    if (state.keys.ArrowDown || state.keys.s || state.keys.S) ky += 1;

    if (kx !== 0 || ky !== 0) {
      p.tx = p.x + kx * speed * 4;
      p.ty = p.y + ky * speed * 4;
    }

    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 1.8) {
      p.x += (dx / dist) * speed;
      p.y += (dy / dist) * speed;
      if (Math.abs(dx) > 0.3) p.facing = dx >= 0 ? 1 : -1;
      // Clamp bounds
      const minY = state.mode === 'house' ? 74 : 46;
      p.x = Math.max(16, Math.min(W - 16, p.x));
      p.y = Math.max(minY, Math.min(H - 16, p.y));
      return true;
    }
    return false;
  }

  function renderLoop() {
    const canvas = document.getElementById('pixel-world-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    state.tick += 1;
    const walking = updatePlayer();

    if (state.mode === 'plaza') {
      drawPlaza(ctx);
      drawPixelAvatar(ctx, state.player.x, state.player.y, state.player.facing, walking, state.tick, getMyName(), true);
      drawSnowParticles(ctx);
    } else {
      drawHouseInterior(ctx);
      drawPixelAvatar(ctx, state.player.x, state.player.y, state.player.facing, walking, state.tick, getMyName(), true);
    }

    requestAnimationFrame(renderLoop);
  }

  /* =========================================================
     INTERACTION (CLICK TO WALK / ENTER HOUSE / PLACE PIXEL ITEMS)
  ========================================================= */
  function enterHouse(ownerObj) {
    state.mode = 'house';
    state.visitingOwner = ownerObj;
    state.player.x = 200;
    state.player.y = 205;
    state.player.tx = 200;
    state.player.ty = 185;
    state.selectedItemId = null;
    state.eraseMode = false;
    updateHud();
    renderCatalog();
  }

  function goToPlaza() {
    state.mode = 'plaza';
    state.visitingOwner = null;
    state.selectedItemId = null;
    state.eraseMode = false;
    state.player.x = 200;
    state.player.y = 160;
    state.player.tx = 200;
    state.player.ty = 160;
    updateHud();
    renderCatalog();
  }

  async function handleCanvasClick(e) {
    const canvas = document.getElementById('pixel-world-canvas');
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;

    if (state.mode === 'plaza') {
      // Check if clicked on Central Mailbox
      if (Math.hypot(cx - 242, cy - 144) < 18) {
        openMailboxModal();
        return;
      }
      // Check if clicked on a house
      for (const h of getPlazaHouses()) {
        if (Math.abs(cx - h.x) < 26 && Math.abs(cy - h.y) < 24) {
          window.HQTGameShell.playTone(660, 0.08, 'triangle', 0.12);
          enterHouse(h.owner);
          return;
        }
      }
      // Otherwise walk to clicked spot!
      state.player.tx = cx;
      state.player.ty = Math.max(46, cy);
      return;
    }

    // Inside House: click Exit Mat
    if (cx > 172 && cx < 228 && cy > H - 22) {
      window.HQTGameShell.playTone(520, 0.08, 'triangle', 0.12);
      goToPlaza();
      return;
    }

    // Inside MY OWN house: Erase mode
    if (isInMyOwnHouse() && state.eraseMode) {
      const idx = state.myItems.findIndex((it) => Math.hypot(it.x - cx, it.y - cy) < 22);
      if (idx >= 0) {
        state.myItems.splice(idx, 1);
        window.HQTGameShell.playTone(260, 0.09, 'square', 0.1);
        await saveMyHouseItems();
        updateHud();
      }
      return;
    }

    // Inside MY OWN house: Place selected catalog item
    if (isInMyOwnHouse() && state.selectedItemId && cy > 66 && cy < H - 22) {
      state.myItems.push({ id: state.selectedItemId, x: Math.round(cx), y: Math.round(cy) });
      window.HQTGameShell.playTone(780, 0.09, 'triangle', 0.14);
      await saveMyHouseItems();
      updateHud();
      return;
    }

    // Otherwise walk inside the cabin!
    state.player.tx = cx;
    state.player.ty = Math.max(74, cy);
  }

  /* =========================================================
     UI RENDERERS (HUD, PIXEL CATALOG, NEIGHBORS, MAILBOX)
  ========================================================= */
  function updateHud() {
    const pts = getMyTotalPoints();
    document.getElementById('mg-live-score').textContent = pts;
    document.getElementById('mg-live-timer').textContent = `${state.myItems.length} ITEMS`;

    const statusEl = document.getElementById('mg-live-status');
    const decoratorPanel = document.getElementById('house-decorator-panel');
    const visitBar = document.getElementById('visiting-bar');

    if (state.mode === 'plaza') {
      statusEl.textContent = 'LA PLAZA NAVIDEÑA · CLIC PARA CAMINAR O ENTRAR A UNA CASA';
      decoratorPanel.hidden = true;
      visitBar.hidden = true;
    } else if (isInMyOwnHouse()) {
      statusEl.textContent = state.eraseMode
        ? 'MI CASA · MODO QUITAR (CLIC EN UN OBJETO)'
        : state.selectedItemId
        ? 'MI CASA · CLIC EN EL PISO PARA COLOCAR'
        : 'MI CASA · ELIGE UN OBJETO ABAJO PARA DECORAR';
      decoratorPanel.hidden = false;
      visitBar.hidden = true;
    } else {
      const ownerName = (state.visitingOwner && state.visitingOwner.username) || 'VECINO';
      statusEl.textContent = `VISITANDO CASA DE ${ownerName.toUpperCase()}`;
      decoratorPanel.hidden = true;
      visitBar.hidden = false;
      document.getElementById('visiting-owner-name').textContent = ownerName.toUpperCase();
    }
  }

  function renderCatalog() {
    const grid = document.getElementById('pixel-catalog-grid');
    if (!grid) return;
    const pts = getMyTotalPoints();
    const filtered = CATALOG.filter((c) => c.cat === state.selectedCat);

    grid.innerHTML = '';
    filtered.forEach((item) => {
      const unlocked = pts >= item.reqPts;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px-cat-item ${!unlocked ? 'is-locked' : ''} ${state.selectedItemId === item.id ? 'is-selected' : ''}`;
      btn.disabled = !unlocked;

      const miniCanvas = document.createElement('canvas');
      miniCanvas.width = 44;
      miniCanvas.height = 44;
      miniCanvas.className = 'px-mini-sprite';
      const mctx = miniCanvas.getContext('2d');
      mctx.imageSmoothingEnabled = false;
      drawItemSprite(mctx, item.id, 22, 28, 0);

      const label = document.createElement('span');
      label.className = 'mono-label';
      label.textContent = item.name;

      const req = document.createElement('span');
      req.className = 'px-req-tag';
      req.textContent = unlocked ? 'LISTO' : `${item.reqPts} PTS`;

      btn.appendChild(miniCanvas);
      btn.appendChild(label);
      btn.appendChild(req);

      btn.addEventListener('click', () => {
        state.eraseMode = false;
        state.selectedItemId = state.selectedItemId === item.id ? null : item.id;
        document.getElementById('btn-erase-mode').classList.remove('is-active');
        renderCatalog();
        updateHud();
      });

      grid.appendChild(btn);
    });
  }

  function renderNeighborsList() {
    const box = document.getElementById('neighbors-list');
    if (!box) return;
    if (!state.neighbors.length) {
      box.innerHTML = '<span class="mono-label" style="color:var(--stage-muted);">Aún no hay otros vecinos registrados. ¡Invita a tus amigos!</span>';
      return;
    }
    box.innerHTML = state.neighbors
      .map(
        (n) => `
      <button type="button" class="neighbor-chip mono-label" data-visit-id="${n.id}">
        CASA DE ${(n.username || 'VECINO').toUpperCase()}
      </button>
    `
      )
      .join('');

    box.querySelectorAll('[data-visit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = state.neighbors.find((x) => x.id === btn.dataset.visitId);
        if (target) enterHouse(target);
      });
    });
  }

  async function openMailboxModal() {
    const modal = document.getElementById('mailbox-modal');
    modal.hidden = false;
    await loadLetters();

    // Populate recipient select for sending letters
    const sel = document.getElementById('letter-recipient');
    if (state.neighbors.length) {
      sel.innerHTML = state.neighbors
        .map((n) => `<option value="${n.id}">${(n.username || 'Vecino').toUpperCase()}</option>`)
        .join('');
      if (state.visitingOwner && !isInMyOwnHouse()) {
        sel.value = state.visitingOwner.id;
      }
    } else {
      sel.innerHTML = '<option value="">No hay vecinos todavía</option>';
    }

    // Render received letters
    const inbox = document.getElementById('mailbox-inbox-list');
    if (!state.authUser) {
      inbox.innerHTML = '<div class="mono-label" style="color:var(--stage-muted);">Inicia sesión en Navidad para recibir y enviar cartas a tus vecinos.</div>';
    } else if (!state.letters.length) {
      inbox.innerHTML = '<div class="mono-label" style="color:var(--stage-muted);">Tu buzón está vacío por ahora.</div>';
    } else {
      inbox.innerHTML = state.letters
        .map(
          (l) => `
        <div class="letter-card ${l.is_read ? '' : 'is-unread'}">
          <div class="mono-label" style="color:var(--brand-gold);">DE: ${l.sender_name.toUpperCase()}</div>
          <p>${l.message.replace(/</g, '&lt;')}</p>
        </div>
      `
        )
        .join('');

      // Mark unread letters as read
      if (sb && state.letters.some((l) => !l.is_read)) {
        await sb.from('island_letters').update({ is_read: true }).eq('recipient_id', state.authUser.id).eq('is_read', false);
        state.letters.forEach((l) => { l.is_read = true; });
        updateMailboxBadge();
      }
    }
  }

  /* =========================================================
     BOOT
  ========================================================= */
  document.addEventListener('DOMContentLoaded', async () => {
    await window.HQTGameShell.initSession();
    await loadWorldData();

    const canvas = document.getElementById('pixel-world-canvas');
    canvas.addEventListener('click', handleCanvasClick);

    window.addEventListener('keydown', (e) => { state.keys[e.key] = true; });
    window.addEventListener('keyup', (e) => { state.keys[e.key] = false; });

    document.getElementById('btn-go-plaza').addEventListener('click', goToPlaza);
    document.getElementById('btn-go-myhouse').addEventListener('click', () => {
      enterHouse(state.myProfile || { id: 'guest', username: getMyName(), island_items: state.myItems });
    });
    document.getElementById('btn-open-mailbox').addEventListener('click', openMailboxModal);
    document.getElementById('btn-visit-send-letter').addEventListener('click', openMailboxModal);
    document.getElementById('btn-close-mailbox').addEventListener('click', () => {
      document.getElementById('mailbox-modal').hidden = true;
    });

    document.querySelectorAll('[data-cat]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.selectedCat = tab.dataset.cat;
        document.querySelectorAll('[data-cat]').forEach((t) => t.classList.toggle('is-active', t === tab));
        renderCatalog();
      });
    });

    document.getElementById('btn-erase-mode').addEventListener('click', (e) => {
      state.eraseMode = !state.eraseMode;
      if (state.eraseMode) state.selectedItemId = null;
      e.target.classList.toggle('is-active', state.eraseMode);
      renderCatalog();
      updateHud();
    });

    document.getElementById('send-letter-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('letter-feedback');
      if (!sb || !state.authUser) {
        feedback.textContent = 'Debes iniciar sesión en la página principal para enviar cartas.';
        return;
      }
      const recipientId = document.getElementById('letter-recipient').value;
      const msg = document.getElementById('letter-message').value.trim();
      if (!recipientId || !msg) return;

      const { error } = await sb.from('island_letters').insert({
        sender_id: state.authUser.id,
        sender_name: getMyName(),
        recipient_id: recipientId,
        message: msg
      });

      if (error) {
        feedback.textContent = 'Error enviando carta: ' + error.message;
        return;
      }
      window.HQTGameShell.playWinFanfare();
      feedback.textContent = 'Carta enviada al buzón de tu vecino.';
      document.getElementById('letter-message').value = '';
    });

    if (sb) {
      sb.channel('isla-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'island_letters' }, loadLetters)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, loadWorldData)
        .subscribe();
    }

    requestAnimationFrame(renderLoop);
  });
})();
