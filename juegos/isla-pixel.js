/* =========================================================
   02 · ISLA NAVIDEÑA — PIXEL ART OPEN-WORLD SANDBOX (v2)
   + Character Customizer (Color, Hair/Hat, Face, Outfit)
   + Relaxed Club Penguin walking speed
   + Live Ghost Placement Preview + Rotation (R) + Anti-Overlap
   + Select Existing Placed Objects to Rotate / Move / Delete
========================================================= */
'use strict';

(() => {
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  const LOCAL_CACHE_KEY = 'estaciones_navidad_local_v5';

  const W = 400;
  const H = 240;
  const SNAP = 6;

  /* =========================================================
     CHARACTER CUSTOMIZATION OPTIONS
  ========================================================= */
  const CHAR_OPTIONS = {
    bodyColor: [
      { id: '#1B8EF2', label: 'AZUL' },
      { id: '#5B7E3C', label: 'VERDE' },
      { id: '#FFD65A', label: 'PATO' },
      { id: '#FF4FD8', label: 'ROSA' },
      { id: '#EA5252', label: 'ROJO' },
      { id: '#2B2F36', label: 'OSCURO' }
    ],
    hair: [
      { id: 'santa', label: 'GORRO SANTA' },
      { id: 'punk', label: 'CABELLO PUNK' },
      { id: 'largo', label: 'PELO LARGO' },
      { id: 'gorro', label: 'GORRO LANA' },
      { id: 'corona', label: 'CORONA ORO' },
      { id: 'ninguno', label: 'SIN CABELLO' }
    ],
    face: [
      { id: 'normal', label: 'NORMAL' },
      { id: 'lentes', label: 'LENTES PRO' },
      { id: 'feliz', label: 'FELIZ' },
      { id: 'bigote', label: 'BIGOTE' },
      { id: 'serio', label: 'SERIO' }
    ],
    outfit: [
      { id: 'bufanda', label: 'BUFANDA ROJA' },
      { id: 'sueter', label: 'SUÉTER NAVIDAD' },
      { id: 'chaqueta', label: 'CHAQUETA NEGRA' },
      { id: 'capa', label: 'CAPA REAL' },
      { id: 'chaleco', label: 'CHALECO PINO' }
    ]
  };

  const DEFAULT_CHARACTER = {
    bodyColor: '#1B8EF2',
    hair: 'santa',
    face: 'normal',
    outfit: 'bufanda'
  };

  /* =========================================================
     PIXEL ART CATALOG (UNLOCKED BY ACCUMULATED POINTS)
  ========================================================= */
  const CATALOG = [
    // Muebles
    { id: 'alfombra', name: 'Alfombra Roja', cat: 'muebles', reqPts: 0, w: 36, h: 18, isRug: true },
    { id: 'mesa', name: 'Mesa Madera', cat: 'muebles', reqPts: 0, w: 26, h: 18 },
    { id: 'cama', name: 'Cama Navideña', cat: 'muebles', reqPts: 100, w: 32, h: 22 },
    { id: 'sofa', name: 'Sofá Festivo', cat: 'muebles', reqPts: 200, w: 36, h: 20 },
    { id: 'chimenea', name: 'Chimenea', cat: 'muebles', reqPts: 350, w: 30, h: 28 },
    // Accesorios Navideños
    { id: 'calcetines', name: 'Calcetines', cat: 'navidad', reqPts: 0, w: 20, h: 14 },
    { id: 'corona', name: 'Corona Verde', cat: 'navidad', reqPts: 50, w: 18, h: 18 },
    { id: 'arbol', name: 'Árbol Pixel', cat: 'navidad', reqPts: 150, w: 26, h: 30 },
    { id: 'luces', name: 'Lámpara LED', cat: 'navidad', reqPts: 250, w: 14, h: 24 },
    { id: 'muneco', name: 'Muñeco Nieve', cat: 'navidad', reqPts: 400, w: 20, h: 26 },
    // Consolas
    { id: 'portatil', name: 'Game Boy', cat: 'consolas', reqPts: 300, w: 14, h: 18 },
    { id: 'consola64', name: 'Consola + TV', cat: 'consolas', reqPts: 500, w: 28, h: 24 },
    { id: 'pcgamer', name: 'PC Gamer RGB', cat: 'consolas', reqPts: 900, w: 32, h: 24 },
    // Juguetes y Regalos
    { id: 'regalos', name: 'Regalos', cat: 'juguetes', reqPts: 50, w: 24, h: 18 },
    { id: 'osito', name: 'Osito Peluche', cat: 'juguetes', reqPts: 150, w: 16, h: 20 },
    { id: 'tren', name: 'Tren Juguete', cat: 'juguetes', reqPts: 450, w: 32, h: 16 },
    { id: 'patogigante', name: 'Pato de Hule', cat: 'juguetes', reqPts: 750, w: 22, h: 22 }
  ];

  function getCatalogItem(id) {
    return CATALOG.find((c) => c.id === id) || CATALOG[0];
  }

  /* =========================================================
     PIXEL ART DRAWING PRIMITIVES
  ========================================================= */
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Supports rot: 0 (normal), 1 (90°/side), 2 (flipped H), 3 (270°/side flipped)
  function drawItemSprite(ctx, id, x, y, tick, rot = 0) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    const r = ((Number(rot) || 0) % 4 + 4) % 4;
    if (r === 1) ctx.scale(-1, 1);
    else if (r === 2) ctx.rotate(Math.PI / 2);
    else if (r === 3) { ctx.rotate(-Math.PI / 2); ctx.scale(-1, 1); }

    const ox = 0;
    const oy = 0;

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

    ctx.restore();
  }

  function drawPixelAvatar(ctx, x, y, facing, walking, tick, label, charCfg, showLabel = true) {
    const cfg = { ...DEFAULT_CHARACTER, ...(charCfg || {}) };
    const ox = Math.round(x);
    const oy = Math.round(y);
    const bob = walking ? (Math.floor(tick / 7) % 2 ? -2 : 0) : 0;

    // Ground shadow
    px(ctx, ox - 7, oy + 5, 14, 4, 'rgba(12,13,12,0.32)');

    // Feet
    const step = walking ? (Math.floor(tick / 7) % 2 ? 2 : -2) : 0;
    px(ctx, ox - 5, oy + 3 + (step > 0 ? 1 : 0), 4, 3, '#FF7A1A');
    px(ctx, ox + 1, oy + 3 + (step < 0 ? 1 : 0), 4, 3, '#FF7A1A');

    // Cape behind body if outfit === 'capa'
    if (cfg.outfit === 'capa') {
      px(ctx, ox - 9, oy - 9 + bob, 18, 13, '#8E1E1E');
    }

    // Body
    px(ctx, ox - 7, oy - 9 + bob, 14, 13, cfg.bodyColor);
    px(ctx, ox - 4, oy - 6 + bob, 8, 9, '#FFFFFF');

    // Outfits
    if (cfg.outfit === 'bufanda') {
      px(ctx, ox - 7, oy - 8 + bob, 14, 3, '#EA5252');
      px(ctx, ox + (facing >= 0 ? 3 : -6), oy - 5 + bob, 3, 4, '#EA5252');
    } else if (cfg.outfit === 'sueter') {
      px(ctx, ox - 7, oy - 8 + bob, 14, 11, '#EA5252');
      px(ctx, ox - 7, oy - 4 + bob, 14, 2, '#FFD65A');
      px(ctx, ox - 2, oy - 7 + bob, 4, 4, '#5B7E3C');
    } else if (cfg.outfit === 'chaqueta') {
      px(ctx, ox - 7, oy - 8 + bob, 5, 11, '#1C1F24');
      px(ctx, ox + 2, oy - 8 + bob, 5, 11, '#1C1F24');
      px(ctx, ox - 2, oy - 7 + bob, 4, 9, '#FFD65A');
    } else if (cfg.outfit === 'chaleco') {
      px(ctx, ox - 7, oy - 8 + bob, 14, 10, '#5B7E3C');
      px(ctx, ox - 2, oy - 8 + bob, 4, 10, '#FFFFFF');
    } else if (cfg.outfit === 'capa') {
      px(ctx, ox - 7, oy - 8 + bob, 14, 2, '#FFD65A');
    }

    // Head
    px(ctx, ox - 6, oy - 18 + bob, 12, 10, cfg.bodyColor);

    // Face Expressions
    const ex = facing >= 0 ? ox + 1 : ox - 4;
    if (cfg.face === 'lentes') {
      px(ctx, ox - 5, oy - 16 + bob, 10, 3, '#0C0D0C');
      px(ctx, ox - 4, oy - 15 + bob, 3, 1, '#5CE1E6');
      px(ctx, ox + 1, oy - 15 + bob, 3, 1, '#5CE1E6');
    } else if (cfg.face === 'feliz') {
      px(ctx, ex, oy - 15 + bob, 3, 1, '#0C0D0C');
      px(ctx, ex - 1, oy - 14 + bob, 1, 1, '#0C0D0C');
      px(ctx, ex + 3, oy - 14 + bob, 1, 1, '#0C0D0C');
    } else if (cfg.face === 'serio') {
      px(ctx, ex, oy - 15 + bob, 2, 2, '#FFFFFF');
      px(ctx, ex + (facing >= 0 ? 1 : 0), oy - 15 + bob, 1, 2, '#0C0D0C');
      px(ctx, ex - 1, oy - 17 + bob, 4, 1, '#0C0D0C');
    } else {
      px(ctx, ex, oy - 15 + bob, 2, 2, '#FFFFFF');
      px(ctx, ex + (facing >= 0 ? 1 : 0), oy - 15 + bob, 1, 2, '#0C0D0C');
    }

    // Beak / Mouth + optional mustache
    px(ctx, facing >= 0 ? ox + 5 : ox - 9, oy - 13 + bob, 4, 3, '#FFD65A');
    if (cfg.face === 'bigote') {
      px(ctx, ox - 3, oy - 11 + bob, 8, 2, '#4A2810');
    }

    // Hair / Hat
    if (cfg.hair === 'santa') {
      px(ctx, ox - 6, oy - 23 + bob, 12, 4, '#EA5252');
      px(ctx, ox - 7, oy - 20 + bob, 14, 2, '#FFFFFF');
      px(ctx, ox + (facing >= 0 ? -7 : 5), oy - 24 + bob, 3, 3, '#FFFFFF');
    } else if (cfg.hair === 'punk') {
      px(ctx, ox - 3, oy - 24 + bob, 6, 6, '#FF4FD8');
      px(ctx, ox - 5, oy - 21 + bob, 10, 3, '#FF4FD8');
    } else if (cfg.hair === 'largo') {
      px(ctx, ox - 7, oy - 20 + bob, 14, 4, '#5C3415');
      px(ctx, ox - 8, oy - 17 + bob, 3, 10, '#5C3415');
      px(ctx, ox + 5, oy - 17 + bob, 3, 10, '#5C3415');
    } else if (cfg.hair === 'gorro') {
      px(ctx, ox - 6, oy - 22 + bob, 12, 4, '#5B7E3C');
      px(ctx, ox - 7, oy - 19 + bob, 14, 2, '#FFD65A');
      px(ctx, ox - 2, oy - 24 + bob, 4, 2, '#FFD65A');
    } else if (cfg.hair === 'corona') {
      px(ctx, ox - 6, oy - 22 + bob, 12, 4, '#FFD65A');
      px(ctx, ox - 6, oy - 24 + bob, 2, 2, '#FFD65A');
      px(ctx, ox - 1, oy - 24 + bob, 2, 2, '#FFD65A');
      px(ctx, ox + 4, oy - 24 + bob, 2, 2, '#FFD65A');
    }

    if (showLabel) {
      ctx.font = 'bold 6px "DM Mono", monospace';
      ctx.textAlign = 'center';
      const text = (label || 'JUGADOR').slice(0, 12).toUpperCase();
      const tw = Math.max(26, text.length * 4.4 + 6);
      px(ctx, ox - tw / 2, oy - 35 + bob, tw, 8, '#0C0D0C');
      ctx.fillStyle = '#FFD65A';
      ctx.fillText(text, ox, oy - 29 + bob);
    }
  }

  function drawPixelCabin(ctx, x, y, roofColor, label, isMine, hasUnread) {
    const ox = Math.round(x);
    const oy = Math.round(y);
    px(ctx, ox - 24, oy + 14, 48, 6, 'rgba(12,13,12,0.22)');
    px(ctx, ox - 20, oy - 8, 40, 24, '#8D5524');
    px(ctx, ox - 18, oy - 6, 36, 20, '#B5743B');
    px(ctx, ox - 24, oy - 16, 48, 9, roofColor);
    px(ctx, ox - 18, oy - 22, 36, 7, roofColor);
    px(ctx, ox - 22, oy - 17, 44, 3, '#FFFFFF');
    px(ctx, ox - 15, oy - 23, 30, 3, '#FFFFFF');
    px(ctx, ox - 5, oy + 2, 10, 14, '#4A2810');
    px(ctx, ox + 2, oy + 9, 2, 2, '#FFD65A');
    px(ctx, ox - 15, oy - 2, 7, 7, '#FFD65A');
    px(ctx, ox + 8, oy - 2, 7, 7, '#FFD65A');
    px(ctx, ox + 22, oy + 8, 2, 8, '#4A2810');
    px(ctx, ox + 20, oy + 5, 7, 4, hasUnread ? '#FFD65A' : '#EA5252');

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
    visitingOwner: null,
    myItems: [], // [{ id, x, y, rot }]
    myCharacter: { ...DEFAULT_CHARACTER },
    draftCharacter: { ...DEFAULT_CHARACTER },
    letters: [],
    selectedCat: 'muebles',
    placingItemId: null,
    placingRot: 0,
    selectedPlacedIdx: -1, // index in state.myItems for editing placed object
    hoverPos: { x: 200, y: 140, inside: false },
    tick: 0,
    player: { x: 200, y: 148, tx: 200, ty: 148, facing: 1 },
    keys: {},
    snow: Array.from({ length: 46 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vy: 0.35 + Math.random() * 0.55
    }))
  };

  function unpackIslandData(raw) {
    if (!raw) return { items: [], character: { ...DEFAULT_CHARACTER } };
    if (Array.isArray(raw)) {
      const items = raw
        .map((entry, i) => {
          if (typeof entry === 'string' && CATALOG.some((c) => c.id === entry)) {
            return { id: entry, x: 96 + (i % 5) * 54, y: 118 + Math.floor(i / 5) * 44, rot: 0 };
          }
          if (entry && entry.id && CATALOG.some((c) => c.id === entry.id)) {
            return { id: entry.id, x: Number(entry.x) || 200, y: Number(entry.y) || 140, rot: Number(entry.rot) || 0 };
          }
          return null;
        })
        .filter(Boolean);
      return { items, character: { ...DEFAULT_CHARACTER } };
    }
    const items = Array.isArray(raw.items) ? unpackIslandData(raw.items).items : [];
    const character = { ...DEFAULT_CHARACTER, ...(raw.character || {}) };
    return { items, character };
  }

  function getItemBox(id, x, y, rot = 0) {
    const meta = getCatalogItem(id);
    const sideways = rot % 2 === 1 && (rot === 2 || rot === 3);
    const bw = sideways ? meta.h : meta.w;
    const bh = sideways ? meta.w : meta.h;
    return {
      left: x - bw / 2,
      right: x + bw / 2,
      top: y - bh / 2,
      bottom: y + bh / 2,
      w: bw,
      h: bh,
      isRug: Boolean(meta.isRug)
    };
  }

  function hasCollision(id, x, y, rot, ignoreIdx = -1) {
    const box = getItemBox(id, x, y, rot);
    // Keep inside cabin floor bounds
    if (box.left < 10 || box.right > W - 10 || box.top < 70 || box.bottom > H - 20) {
      return true;
    }
    for (let i = 0; i < state.myItems.length; i++) {
      if (i === ignoreIdx) continue;
      const other = state.myItems[i];
      const oBox = getItemBox(other.id, other.x, other.y, other.rot || 0);
      // Rugs only collide with other rugs; solid furniture never overlaps solid furniture!
      if (box.isRug !== oBox.isRug) continue;
      const pad = 2;
      const overlaps =
        box.left + pad < oBox.right &&
        box.right - pad > oBox.left &&
        box.top + pad < oBox.bottom &&
        box.bottom - pad > oBox.top;
      if (overlaps) return true;
    }
    return false;
  }

  function snapCoord(v) {
    return Math.round(v / SNAP) * SNAP;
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
    return unpackIslandData(state.visitingOwner && state.visitingOwner.island_items).items;
  }

  async function saveMyIslandPayload() {
    const payload = { items: state.myItems, character: state.myCharacter };
    if (sb && state.authUser && state.myProfile) {
      const { data } = await sb
        .from('profiles')
        .update({ island_items: payload })
        .eq('id', state.authUser.id)
        .select()
        .single();
      if (data) state.myProfile = data;
    } else {
      try {
        const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
        prefs.guestIslandItems = payload;
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(prefs));
      } catch { /* ignore */ }
    }
  }

  /* =========================================================
     SUPABASE DATA LOADING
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
      const unpacked = unpackIslandData(state.myProfile && state.myProfile.island_items);
      state.myItems = unpacked.items;
      state.myCharacter = unpacked.character;
    } else {
      try {
        const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
        const unpacked = unpackIslandData(prefs.guestIslandItems);
        state.myItems = unpacked.items;
        state.myCharacter = unpacked.character;
      } catch { /* ignore */ }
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

  function getPlazaHouses() {
    const list = [
      {
        ...PLAZA_SPOTS[0],
        label: 'MI CASA',
        isMine: true,
        owner: state.myProfile || { id: 'guest', username: getMyName(), island_items: { items: state.myItems, character: state.myCharacter } }
      }
    ];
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
     RENDERING
  ========================================================= */
  function drawPlaza(ctx) {
    px(ctx, 0, 0, W, H, '#DCE7F2');
    px(ctx, 0, 0, W, 38, '#1F3618');
    for (let tx = 8; tx < W; tx += 22) {
      px(ctx, tx, 22, 16, 16, '#2E5C1E');
      px(ctx, tx + 3, 14, 10, 10, '#5B7E3C');
      px(ctx, tx + 6, 9, 4, 6, '#FFFFFF');
    }

    px(ctx, 182, 38, 36, H - 38, '#B8C6D4');
    px(ctx, 40, 126, W - 80, 30, '#B8C6D4');
    px(ctx, 186, 42, 28, H - 46, '#CBD7E3');
    px(ctx, 44, 130, W - 88, 22, '#CBD7E3');

    px(ctx, 168, 108, 64, 56, '#E8F0F8');
    drawItemSprite(ctx, 'arbol', 200, 136, state.tick, 0);
    drawItemSprite(ctx, 'muneco', 152, 142, state.tick, 0);
    drawItemSprite(ctx, 'luces', 152, 110, state.tick, 0);
    drawItemSprite(ctx, 'luces', 248, 110, state.tick, 0);

    px(ctx, 240, 146, 3, 12, '#4A2810');
    px(ctx, 236, 138, 12, 9, '#EA5252');
    px(ctx, 238, 140, 8, 2, '#FFD65A');
    ctx.font = 'bold 5px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0C0D0C';
    ctx.fillText('CORREO', 242, 135);

    const unread = state.letters.some((l) => !l.is_read);
    getPlazaHouses().forEach((h) => {
      drawPixelCabin(ctx, h.x, h.y, h.roof, h.label, h.isMine, h.isMine && unread);
    });
  }

  function drawHouseInterior(ctx) {
    px(ctx, 0, 0, W, 64, '#5C3415');
    for (let wy = 8; wy < 64; wy += 12) px(ctx, 0, wy, W, 2, '#47260D');
    px(ctx, 0, 62, W, 4, '#FFD65A');

    px(ctx, 168, 14, 64, 34, '#3B2314');
    px(ctx, 172, 18, 56, 26, '#1B3358');
    px(ctx, 199, 18, 2, 26, '#3B2314');
    px(ctx, 172, 30, 56, 2, '#3B2314');
    px(ctx, 182, 22, 2, 2, '#FFD65A');
    px(ctx, 214, 24, 2, 2, '#FFFFFF');
    px(ctx, 172, 38, 56, 6, '#DCE7F2');

    px(ctx, 0, 66, W, H - 66, '#A97142');
    for (let fy = 66; fy < H; fy += 14) px(ctx, 0, fy, W, 1, '#8C5930');

    // Subtle placement grid when placing an item
    if (isInMyOwnHouse() && state.placingItemId) {
      ctx.fillStyle = 'rgba(255, 214, 90, 0.08)';
      for (let gx = 12; gx < W - 12; gx += 18) ctx.fillRect(gx, 66, 1, H - 86);
      for (let gy = 72; gy < H - 20; gy += 18) ctx.fillRect(10, gy, W - 20, 1);
    }

    // Exit Mat
    px(ctx, 176, H - 18, 48, 14, '#5B7E3C');
    px(ctx, 180, H - 15, 40, 8, '#FFD65A');
    ctx.font = 'bold 6px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0C0D0C';
    ctx.fillText('SALIR', 200, H - 9);

    // Draw rugs first, then solid items sorted by Y
    const items = getCurrentHouseItems().map((it, idx) => ({ ...it, _idx: idx }));
    const rugs = items.filter((it) => getCatalogItem(it.id).isRug);
    const solids = items.filter((it) => !getCatalogItem(it.id).isRug).sort((a, b) => a.y - b.y);

    [...rugs, ...solids].forEach((it) => {
      drawItemSprite(ctx, it.id, it.x, it.y, state.tick, it.rot || 0);
      if (isInMyOwnHouse() && it._idx === state.selectedPlacedIdx) {
        const b = getItemBox(it.id, it.x, it.y, it.rot || 0);
        ctx.strokeStyle = '#FFD65A';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(Math.round(b.left) - 2, Math.round(b.top) - 2, Math.round(b.w) + 4, Math.round(b.h) + 4);
        ctx.setLineDash([]);
      }
    });

    // Live Ghost Preview when placing an item!
    if (isInMyOwnHouse() && state.placingItemId && state.hoverPos.inside) {
      const gx = snapCoord(state.hoverPos.x);
      const gy = snapCoord(state.hoverPos.y);
      const blocked = hasCollision(state.placingItemId, gx, gy, state.placingRot);
      const b = getItemBox(state.placingItemId, gx, gy, state.placingRot);

      ctx.save();
      ctx.globalAlpha = 0.65;
      drawItemSprite(ctx, state.placingItemId, gx, gy, state.tick, state.placingRot);
      ctx.restore();

      ctx.fillStyle = blocked ? 'rgba(234, 82, 82, 0.28)' : 'rgba(77, 255, 136, 0.22)';
      ctx.fillRect(Math.round(b.left), Math.round(b.top), Math.round(b.w), Math.round(b.h));
      ctx.strokeStyle = blocked ? '#EA5252' : '#4DFF88';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.round(b.left), Math.round(b.top), Math.round(b.w), Math.round(b.h));
    }
  }

  function drawSnowParticles(ctx) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const f of state.snow) {
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2);
      f.y += f.vy;
      if (f.y > H) { f.y = 0; f.x = Math.random() * W; }
    }
  }

  function updatePlayer() {
    const p = state.player;
    // Relaxed Club Penguin walking speed!
    const speed = 1.12;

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

    if (dist > 1.4) {
      p.x += (dx / dist) * speed;
      p.y += (dy / dist) * speed;
      if (Math.abs(dx) > 0.25) p.facing = dx >= 0 ? 1 : -1;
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
      drawPixelAvatar(ctx, state.player.x, state.player.y, state.player.facing, walking, state.tick, getMyName(), state.myCharacter, true);
      drawSnowParticles(ctx);
    } else {
      drawHouseInterior(ctx);
      drawPixelAvatar(ctx, state.player.x, state.player.y, state.player.facing, walking, state.tick, getMyName(), state.myCharacter, true);
    }

    requestAnimationFrame(renderLoop);
  }

  /* =========================================================
     INTERACTION
  ========================================================= */
  function enterHouse(ownerObj) {
    state.mode = 'house';
    state.visitingOwner = ownerObj;
    state.player.x = 200;
    state.player.y = 204;
    state.player.tx = 200;
    state.player.ty = 186;
    state.placingItemId = null;
    state.placingRot = 0;
    state.selectedPlacedIdx = -1;
    updateHud();
    renderCatalog();
  }

  function goToPlaza() {
    state.mode = 'plaza';
    state.visitingOwner = null;
    state.placingItemId = null;
    state.selectedPlacedIdx = -1;
    state.player.x = 200;
    state.player.y = 160;
    state.player.tx = 200;
    state.player.ty = 160;
    updateHud();
    renderCatalog();
  }

  function getCanvasCoords(e) {
    const canvas = document.getElementById('pixel-world-canvas');
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  async function handleCanvasClick(e) {
    const { x: cx, y: cy } = getCanvasCoords(e);

    if (state.mode === 'plaza') {
      if (Math.hypot(cx - 242, cy - 144) < 18) {
        openMailboxModal();
        return;
      }
      for (const h of getPlazaHouses()) {
        if (Math.abs(cx - h.x) < 26 && Math.abs(cy - h.y) < 24) {
          window.HQTGameShell.playTone(660, 0.08, 'triangle', 0.12);
          enterHouse(h.owner);
          return;
        }
      }
      state.player.tx = cx;
      state.player.ty = Math.max(46, cy);
      return;
    }

    // Exit Mat
    if (cx > 172 && cx < 228 && cy > H - 22) {
      window.HQTGameShell.playTone(520, 0.08, 'triangle', 0.12);
      goToPlaza();
      return;
    }

    // Inside MY OWN HOUSE: Placing a selected catalog item
    if (isInMyOwnHouse() && state.placingItemId) {
      const gx = snapCoord(cx);
      const gy = snapCoord(cy);
      if (hasCollision(state.placingItemId, gx, gy, state.placingRot)) {
        window.HQTGameShell.playTone(180, 0.12, 'sawtooth', 0.12);
        document.getElementById('mg-live-status').textContent = 'NO PUEDES PONER UN OBJETO ENCIMA DE OTRO';
        return;
      }
      state.myItems.push({ id: state.placingItemId, x: gx, y: gy, rot: state.placingRot });
      window.HQTGameShell.playTone(780, 0.09, 'triangle', 0.14);
      await saveMyIslandPayload();
      updateHud();
      return;
    }

    // Inside MY OWN HOUSE: Click an already-placed item to select it (Rotate / Move / Delete)
    if (isInMyOwnHouse()) {
      for (let i = state.myItems.length - 1; i >= 0; i--) {
        const it = state.myItems[i];
        const b = getItemBox(it.id, it.x, it.y, it.rot || 0);
        if (cx >= b.left - 3 && cx <= b.right + 3 && cy >= b.top - 3 && cy <= b.bottom + 3) {
          state.selectedPlacedIdx = i;
          window.HQTGameShell.playTone(620, 0.07, 'triangle', 0.12);
          updateHud();
          return;
        }
      }
      state.selectedPlacedIdx = -1;
      updateHud();
    }

    // Walk inside cabin
    state.player.tx = cx;
    state.player.ty = Math.max(74, cy);
  }

  /* =========================================================
     UI RENDERERS (HUD, CATALOG, CHARACTER CUSTOMIZER, MAILBOX)
  ========================================================= */
  function updateHud() {
    const pts = getMyTotalPoints();
    document.getElementById('mg-live-score').textContent = pts;
    document.getElementById('mg-live-timer').textContent = `${state.myItems.length} ITEMS`;

    const statusEl = document.getElementById('mg-live-status');
    const decoratorPanel = document.getElementById('house-decorator-panel');
    const visitBar = document.getElementById('visiting-bar');
    const selBar = document.getElementById('selected-item-bar');

    if (state.mode === 'plaza') {
      statusEl.textContent = 'LA PLAZA · CLIC PARA CAMINAR O ENTRAR A UNA CASA';
      decoratorPanel.hidden = true;
      visitBar.hidden = true;
      selBar.hidden = true;
    } else if (isInMyOwnHouse()) {
      decoratorPanel.hidden = false;
      visitBar.hidden = true;
      if (state.placingItemId) {
        statusEl.textContent = `COLOCANDO ${getCatalogItem(state.placingItemId).name.toUpperCase()} · [R] ROTAR · CLIC PARA PONER`;
        selBar.hidden = true;
      } else if (state.selectedPlacedIdx >= 0 && state.myItems[state.selectedPlacedIdx]) {
        const sel = state.myItems[state.selectedPlacedIdx];
        document.getElementById('selected-item-name').textContent = getCatalogItem(sel.id).name.toUpperCase();
        selBar.hidden = false;
        statusEl.textContent = 'OBJETO SELECCIONADO · ROTA, MUEVE O ELIMINA';
      } else {
        selBar.hidden = true;
        statusEl.textContent = 'MI CASA · ELIGE UN OBJETO O TOCA UNO YA PUESTO';
      }
    } else {
      const ownerName = (state.visitingOwner && state.visitingOwner.username) || 'VECINO';
      statusEl.textContent = `VISITANDO CASA DE ${ownerName.toUpperCase()}`;
      decoratorPanel.hidden = true;
      visitBar.hidden = false;
      selBar.hidden = true;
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
      btn.className = `px-cat-item ${!unlocked ? 'is-locked' : ''} ${state.placingItemId === item.id ? 'is-selected' : ''}`;
      btn.disabled = !unlocked;

      const miniCanvas = document.createElement('canvas');
      miniCanvas.width = 44;
      miniCanvas.height = 44;
      miniCanvas.className = 'px-mini-sprite';
      const mctx = miniCanvas.getContext('2d');
      mctx.imageSmoothingEnabled = false;
      drawItemSprite(mctx, item.id, 22, 28, 0, 0);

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
        state.selectedPlacedIdx = -1;
        state.placingRot = 0;
        state.placingItemId = state.placingItemId === item.id ? null : item.id;
        renderCatalog();
        updateHud();
      });

      grid.appendChild(btn);
    });
  }

  function renderCharacterPreview() {
    const c = document.getElementById('char-preview-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    px(ctx, 0, 0, c.width, c.height, '#162611');
    drawPixelAvatar(ctx, 28, 40, 1, false, state.tick, '', state.draftCharacter, false);
  }

  function openCustomizerModal() {
    state.draftCharacter = { ...state.myCharacter };
    const modal = document.getElementById('customizer-modal');
    const col = document.getElementById('char-options-col');
    modal.hidden = false;

    const groups = [
      { key: 'bodyColor', title: 'COLOR DEL PERSONAJE' },
      { key: 'hair', title: 'CABELLO / GORRO' },
      { key: 'face', title: 'CARA / EXPRESIÓN' },
      { key: 'outfit', title: 'VESTIDURA / OUTFIT' }
    ];

    function renderOpts() {
      col.innerHTML = groups
        .map(
          (g) => `
        <div class="char-opt-group">
          <span class="mono-label text-gold">${g.title}</span>
          <div class="char-opt-row">
            ${CHAR_OPTIONS[g.key]
              .map(
                (opt) => `
              <button type="button" class="char-chip ${state.draftCharacter[g.key] === opt.id ? 'is-active' : ''}" data-ckey="${g.key}" data-cval="${opt.id}">
                ${opt.label}
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      `
        )
        .join('');

      col.querySelectorAll('[data-ckey]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.draftCharacter[btn.dataset.ckey] = btn.dataset.cval;
          window.HQTGameShell.playTone(620, 0.06, 'triangle', 0.1);
          renderOpts();
          renderCharacterPreview();
        });
      });
    }

    renderOpts();
    renderCharacterPreview();
  }

  function renderNeighborsList() {
    const box = document.getElementById('neighbors-list');
    if (!box) return;
    if (!state.neighbors.length) {
      box.innerHTML = '<span class="mono-label" style="color:var(--stage-muted);">Aún no hay otros vecinos registrados. ¡Invita a tus amigos!</span>';
      return;
    }
    box.innerHTML = state.neighbors
      .map((n) => `<button type="button" class="neighbor-chip mono-label" data-visit-id="${n.id}">CASA DE ${(n.username || 'VECINO').toUpperCase()}</button>`)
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

    const sel = document.getElementById('letter-recipient');
    if (state.neighbors.length) {
      sel.innerHTML = state.neighbors.map((n) => `<option value="${n.id}">${(n.username || 'Vecino').toUpperCase()}</option>`).join('');
      if (state.visitingOwner && !isInMyOwnHouse()) sel.value = state.visitingOwner.id;
    } else {
      sel.innerHTML = '<option value="">No hay vecinos todavía</option>';
    }

    const inbox = document.getElementById('mailbox-inbox-list');
    if (!state.authUser) {
      inbox.innerHTML = '<div class="mono-label" style="color:var(--stage-muted);">Inicia sesión en Navidad para recibir y enviar cartas.</div>';
    } else if (!state.letters.length) {
      inbox.innerHTML = '<div class="mono-label" style="color:var(--stage-muted);">Tu buzón está vacío por ahora.</div>';
    } else {
      inbox.innerHTML = state.letters
        .map((l) => `<div class="letter-card ${l.is_read ? '' : 'is-unread'}"><div class="mono-label" style="color:var(--brand-gold);">DE: ${l.sender_name.toUpperCase()}</div><p>${l.message.replace(/</g, '&lt;')}</p></div>`)
        .join('');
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
    canvas.addEventListener('mousemove', (e) => {
      const pos = getCanvasCoords(e);
      state.hoverPos = { x: pos.x, y: pos.y, inside: true };
    });
    canvas.addEventListener('mouseleave', () => { state.hoverPos.inside = false; });

    window.addEventListener('keydown', (e) => {
      state.keys[e.key] = true;
      if ((e.key === 'r' || e.key === 'R') && isInMyOwnHouse()) {
        if (state.placingItemId) {
          state.placingRot = (state.placingRot + 1) % 4;
          window.HQTGameShell.playTone(540, 0.06, 'triangle', 0.1);
        } else if (state.selectedPlacedIdx >= 0) {
          rotateSelectedPlacedItem();
        }
      }
    });
    window.addEventListener('keyup', (e) => { state.keys[e.key] = false; });

    document.getElementById('btn-go-plaza').addEventListener('click', goToPlaza);
    document.getElementById('btn-go-myhouse').addEventListener('click', () => {
      enterHouse(state.myProfile || { id: 'guest', username: getMyName(), island_items: { items: state.myItems, character: state.myCharacter } });
    });
    document.getElementById('btn-open-customizer').addEventListener('click', openCustomizerModal);
    document.getElementById('btn-close-customizer').addEventListener('click', () => {
      document.getElementById('customizer-modal').hidden = true;
    });
    document.getElementById('btn-save-character').addEventListener('click', async () => {
      state.myCharacter = { ...state.draftCharacter };
      await saveMyIslandPayload();
      document.getElementById('customizer-modal').hidden = true;
      window.HQTGameShell.playWinFanfare();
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

    document.getElementById('btn-rotate-preview').addEventListener('click', () => {
      if (state.placingItemId) {
        state.placingRot = (state.placingRot + 1) % 4;
        window.HQTGameShell.playTone(540, 0.06, 'triangle', 0.1);
      } else if (state.selectedPlacedIdx >= 0) {
        rotateSelectedPlacedItem();
      }
    });

    document.getElementById('btn-cancel-place').addEventListener('click', () => {
      state.placingItemId = null;
      state.selectedPlacedIdx = -1;
      renderCatalog();
      updateHud();
    });

    async function rotateSelectedPlacedItem() {
      const idx = state.selectedPlacedIdx;
      if (idx < 0 || !state.myItems[idx]) return;
      const it = state.myItems[idx];
      const nextRot = ((it.rot || 0) + 1) % 4;
      if (hasCollision(it.id, it.x, it.y, nextRot, idx)) {
        window.HQTGameShell.playTone(180, 0.12, 'sawtooth', 0.12);
        document.getElementById('mg-live-status').textContent = 'SIN ESPACIO PARA ROTAR AQUÍ · MUÉVELO PRIMERO';
        return;
      }
      it.rot = nextRot;
      window.HQTGameShell.playTone(600, 0.07, 'triangle', 0.12);
      await saveMyIslandPayload();
      updateHud();
    }

    document.getElementById('btn-placed-rotate').addEventListener('click', rotateSelectedPlacedItem);

    document.getElementById('btn-placed-move').addEventListener('click', async () => {
      const idx = state.selectedPlacedIdx;
      if (idx < 0 || !state.myItems[idx]) return;
      const [picked] = state.myItems.splice(idx, 1);
      state.selectedPlacedIdx = -1;
      state.placingItemId = picked.id;
      state.placingRot = picked.rot || 0;
      await saveMyIslandPayload();
      renderCatalog();
      updateHud();
    });

    document.getElementById('btn-placed-delete').addEventListener('click', async () => {
      const idx = state.selectedPlacedIdx;
      if (idx < 0 || !state.myItems[idx]) return;
      state.myItems.splice(idx, 1);
      state.selectedPlacedIdx = -1;
      window.HQTGameShell.playTone(250, 0.1, 'square', 0.12);
      await saveMyIslandPayload();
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
