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
     CHARACTER CUSTOMIZATION OPTIONS (HUMAN PIXEL AVATAR)
  ========================================================= */
  const CHAR_OPTIONS = {
    skinColor: [
      { id: '#FFE3CC', label: 'MUY CLARO' },
      { id: '#F6D2B5', label: 'CLARO' },
      { id: '#E0AC80', label: 'TRIGUEÑO' },
      { id: '#B87643', label: 'MORENO' },
      { id: '#7D4B27', label: 'OSCURO' }
    ],
    hair: [
      { id: 'largo', label: 'CABELLO LARGO' },
      { id: 'gorro_azul', label: 'GORRO AZUL' },
      { id: 'navideno', label: 'GORRO NAVIDEÑO' },
      { id: 'punk', label: 'PUNK' },
      { id: 'pelon', label: 'PELÓN' },
      { id: 'redbull', label: 'GORRO REDBULL' },
      { id: 'casco_trooper', label: '★ CASCO TROOPER', reqFc: true },
      { id: 'sombrero_copa', label: '🎩 SOMBRERO DE COPA', reqEgg: 'egg-finos' }
    ],
    face: [
      { id: 'kawaii', label: 'OJOS KAWAII' },
      { id: 'cicatriz', label: 'CICATRIZ' },
      { id: 'parche', label: 'PARCHE' },
      { id: 'lentes', label: 'LENTES NEGROS' }
    ],
    outfit: [
      { id: 'f1', label: 'TRAJE FÓRMULA 1' },
      { id: 'chaqueta_azul', label: 'CHAQUETA AZUL' },
      { id: 'polera_pato', label: 'POLERA PATOS' },
      { id: 'polera_blanca', label: 'POLERA BLANCA' },
      { id: 'santa', label: 'TRAJE SANTA' },
      { id: 'gnomo', label: 'GNOMO' },
      { id: 'armadura_trooper', label: '★ ARMADURA TROOPER', reqFc: true }
    ],
    pants: [
      { id: 'jean', label: 'JEAN' },
      { id: 'shorts', label: 'SHORTS' },
      { id: 'botas_santa', label: 'BOTAS SANTA' },
      { id: 'pantalon_azul', label: 'PANTALÓN AZUL' },
      { id: 'falda', label: 'FALDA' }
    ]
  };

  const DEFAULT_CHARACTER = {
    skinColor: '#F6D2B5',
    hair: 'navideno',
    face: 'kawaii',
    outfit: 'polera_pato',
    pants: 'jean'
  };

  /* =========================================================
     PIXEL ART CATALOG (UNLOCKED BY ACCUMULATED POINTS)
  ========================================================= */
  const CATALOG = [
    // Muebles y Zona VIP
    { id: 'alfombra', name: 'Alfombra Roja', cat: 'muebles', reqPts: 0, w: 36, h: 18, isRug: true },
    { id: 'alfombra_grande', name: 'Alfombra Grande', cat: 'muebles', reqPts: 100, w: 64, h: 34, isRug: true },
    { id: 'mesa', name: 'Mesa Madera', cat: 'muebles', reqPts: 0, w: 26, h: 18 },
    { id: 'cama', name: 'Cama Navideña', cat: 'muebles', reqPts: 100, w: 32, h: 22 },
    { id: 'sofa', name: 'Sofá Festivo', cat: 'muebles', reqPts: 150, w: 36, h: 20 },
    { id: 'chimenea', name: 'Chimenea', cat: 'muebles', reqPts: 250, w: 30, h: 28 },
    { id: 'silla_rey', name: 'Silla de Rey', cat: 'muebles', reqPts: 400, w: 24, h: 28 },
    { id: 'bocinas', name: 'Bocinas', cat: 'muebles', reqPts: 200, w: 30, h: 24 },
    { id: 'dj_booth', name: 'Sitio de DJ', cat: 'muebles', reqPts: 500, w: 44, h: 24 },
    { id: 'corolla', name: 'Toyota Corolla', cat: 'muebles', reqPts: 800, w: 50, h: 24 },
    { id: 'cuadro_dibujos', name: 'Dibujos..', cat: 'muebles', reqPts: 0, reqFc: true, w: 28, h: 26 },
    { id: 'servidor_arreglado', name: 'Servidor Arreglado', cat: 'muebles', reqPts: 0, reqTurbio: true, w: 22, h: 32 },
    { id: 'cuadro_hqt', name: 'Cuadro "HQT!"', cat: 'muebles', reqPts: 0, reqEgg: 'egg-200', w: 28, h: 20 },
    { id: 'altar_totem', name: 'Altar Tótem', cat: 'muebles', reqPts: 0, reqEgg: 'egg-totem', w: 22, h: 30 },
    { id: 'tele_estatica', name: 'Tele Estática', cat: 'muebles', reqPts: 0, reqEgg: 'egg-4', w: 24, h: 22 },
    { id: 'marco_sniper', name: 'Marco Sniper', cat: 'muebles', reqPts: 0, reqEgg: 'egg-33', w: 34, h: 18 },

    // Navidad y Decoración Pared/Luz
    { id: 'calcetines', name: 'Calcetines', cat: 'navidad', reqPts: 0, w: 20, h: 14 },
    { id: 'corona', name: 'Corona Verde', cat: 'navidad', reqPts: 50, w: 18, h: 18 },
    { id: 'arbol', name: 'Árbol Pixel', cat: 'navidad', reqPts: 100, w: 26, h: 30 },
    { id: 'luces_led', name: 'Luces LED', cat: 'navidad', reqPts: 150, w: 34, h: 10 },
    { id: 'luces', name: 'Lámpara Pie', cat: 'navidad', reqPts: 200, w: 14, h: 24 },
    { id: 'banderin_peak', name: 'Banderín Peak', cat: 'navidad', reqPts: 200, w: 22, h: 26 },
    { id: 'posters', name: 'Posters Juegos', cat: 'navidad', reqPts: 250, w: 36, h: 18 },
    { id: 'muneco', name: 'Muñeco Nieve', cat: 'navidad', reqPts: 350, w: 20, h: 26 },

    // Gaming y Consolas
    { id: 'portatil', name: 'Game Boy', cat: 'consolas', reqPts: 150, w: 14, h: 18 },
    { id: 'ps4', name: 'PS4', cat: 'consolas', reqPts: 250, w: 26, h: 16 },
    { id: 'switch', name: 'Nintendo Switch', cat: 'consolas', reqPts: 300, w: 26, h: 16 },
    { id: 'consola64', name: 'Consola + TV', cat: 'consolas', reqPts: 400, w: 28, h: 24 },
    { id: 'computadora', name: 'Computadora', cat: 'consolas', reqPts: 500, w: 34, h: 24 },
    { id: 'pcgamer', name: 'PC Gamer RGB', cat: 'consolas', reqPts: 750, w: 32, h: 24 },

    // Juguetes y Coleccionables
    { id: 'regalos', name: 'Regalos', cat: 'juguetes', reqPts: 0, w: 24, h: 18 },
    { id: 'osito', name: 'Osito Peluche', cat: 'juguetes', reqPts: 100, w: 16, h: 20 },
    { id: 'tren', name: 'Tren Juguete', cat: 'juguetes', reqPts: 250, w: 32, h: 16 },
    { id: 'patopeluche', name: 'Pato Peluche G.', cat: 'juguetes', reqPts: 350, w: 32, h: 30 },
    { id: 'pokemones', name: 'Pokémones', cat: 'juguetes', reqPts: 450, w: 34, h: 22 },

    // Mascotas
    { id: 'perro', name: 'Perro', cat: 'mascotas', reqPts: 150, w: 22, h: 18 },
    { id: 'gato', name: 'Gato', cat: 'mascotas', reqPts: 150, w: 20, h: 18 },
    { id: 'pato_mascota', name: 'Pato', cat: 'mascotas', reqPts: 200, w: 18, h: 18 },
    { id: 'nyan_cat', name: 'Nyan Cat', cat: 'mascotas', reqPts: 0, reqEgg: 'egg-nya', w: 26, h: 16 }
  ];

  function getCatalogItem(id) {
    return CATALOG.find((c) => c.id === id) || CATALOG[0];
  }

  const cuadroDibujosImg = new Image();
  cuadroDibujosImg.src = '../assets/fnf-unbeatable/rewards/cuadro-dibujos.png';

  function hasFnfFcUnlocked() {
    try {
      if (localStorage.getItem('hqt_fnf_fc_unlocked') === '1') return true;
    } catch { /* ignore */ }
    return Boolean(state.myProfile && state.myProfile.best_scores && state.myProfile.best_scores.fnf_fc);
  }

  function getMyFoundEggsList() {
    const out = new Set();
    if (state.myProfile && Array.isArray(state.myProfile.found_eggs)) {
      state.myProfile.found_eggs.forEach((e) => out.add(e));
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      if (Array.isArray(prefs.guestEggs)) prefs.guestEggs.forEach((e) => out.add(e));
    } catch { /* ignore */ }
    return Array.from(out);
  }

  function hasEggUnlocked(eggId) {
    if (!eggId) return true;
    return getMyFoundEggsList().includes(eggId);
  }

  function hasTurbioWon() {
    try {
      if (localStorage.getItem('hqt_turbio_won') === '1') return true;
    } catch { /* ignore */ }
    return Boolean(state.myProfile && state.myProfile.best_scores && state.myProfile.best_scores.turbio_won);
  }

  function maybeShowFcUnlockModal() {
    if (!hasFnfFcUnlocked()) return;
    try {
      if (localStorage.getItem('hqt_fnf_fc_noticed') === '1') return;
    } catch { /* ignore */ }
    const modal = document.getElementById('isla-fc-unlock-modal');
    if (modal) modal.hidden = false;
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
      case 'cuadro_dibujos':
        // Framed 8-bit painting "Dibujos.."
        px(ctx, ox - 14, oy - 13, 28, 26, '#0C0D0C');
        px(ctx, ox - 13, oy - 12, 26, 24, '#8D5524');
        px(ctx, ox - 12, oy - 11, 24, 22, '#FFD65A');
        px(ctx, ox - 11, oy - 10, 22, 20, '#ECEAE4');
        if (cuadroDibujosImg.complete && cuadroDibujosImg.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(cuadroDibujosImg, ox - 11, oy - 10, 22, 20);
        } else {
          px(ctx, ox - 5, oy - 8, 10, 7, '#4B5563');
          px(ctx, ox - 4, oy - 7, 8, 5, '#0C0D0C');
          px(ctx, ox - 2, oy - 5, 4, 1, '#4DFF88');
          px(ctx, ox - 5, oy, 10, 8, '#00A8FF');
        }
        break;
      case 'servidor_arreglado': {
        // 8-bit Repaired Monochrome Server Rack (unlocked by beating Esquiva Turbio!)
        px(ctx, ox - 11, oy - 18, 22, 32, '#0C0D0C');
        px(ctx, ox - 10, oy - 17, 20, 30, '#3F444A');
        px(ctx, ox - 9, oy - 16, 18, 28, '#26292E');
        // Top vents
        px(ctx, ox - 7, oy - 15, 14, 1, '#525860');
        px(ctx, ox - 7, oy - 13, 14, 1, '#525860');
        // Glowing cold CRT screen
        const crtGlow = Math.floor(tick / 14) % 2 === 0 ? '#D4E6EA' : '#B8D4DC';
        px(ctx, ox - 7, oy - 10, 14, 9, '#111317');
        px(ctx, ox - 6, oy - 9, 12, 7, crtGlow);
        px(ctx, ox - 5, oy - 8, 8, 1, '#FFFFFF');
        px(ctx, ox - 5, oy - 6, 10, 1, '#7A9AA6');
        // Server drive bays & blinking LEDs
        px(ctx, ox - 7, oy + 1, 14, 3, '#181A1F');
        px(ctx, ox - 7, oy + 5, 14, 3, '#181A1F');
        px(ctx, ox - 7, oy + 9, 14, 3, '#181A1F');
        const ledA = Math.floor(tick / 10) % 2 === 0 ? '#4DFF88' : '#1E3A2A';
        const ledB = Math.floor(tick / 15) % 2 === 0 ? '#5CE1E6' : '#1E343A';
        px(ctx, ox + 4, oy + 2, 2, 1, ledA);
        px(ctx, ox + 4, oy + 6, 2, 1, ledB);
        px(ctx, ox + 4, oy + 10, 2, 1, '#4DFF88');
        break;
      }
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
      case 'patopeluche':
        // Pato Peluche Grande (32x30)
        px(ctx, ox - 14, oy - 3, 28, 16, '#FFD65A');
        px(ctx, ox - 16, oy - 6, 6, 9, '#F5C02E');
        px(ctx, ox - 4, oy - 16, 16, 15, '#FFD65A');
        px(ctx, ox - 2, oy - 14, 12, 11, '#FFE68A');
        px(ctx, ox + 10, oy - 10, 6, 5, '#FF7A1A');
        px(ctx, ox + 5, oy - 12, 3, 3, '#0C0D0C');
        px(ctx, ox + 6, oy - 12, 1, 1, '#FFFFFF');
        px(ctx, ox + 3, oy - 8, 3, 2, '#FF8DA1');
        // Red plush ribbon bow
        px(ctx, ox - 3, oy - 3, 7, 3, '#EA5252');
        px(ctx, ox - 1, oy - 2, 3, 4, '#B02A2A');
        break;

      case 'alfombra_grande':
        px(ctx, ox - 32, oy - 17, 64, 34, '#7A1C1C');
        px(ctx, ox - 29, oy - 14, 58, 28, '#EA5252');
        px(ctx, ox - 26, oy - 11, 52, 22, '#FFD65A');
        px(ctx, ox - 23, oy - 8, 46, 16, '#2E5C1E');
        px(ctx, ox - 18, oy - 5, 36, 10, '#EA5252');
        px(ctx, ox - 6, oy - 3, 12, 6, '#FFD65A');
        break;

      case 'ps4':
        // Matte-black slanted PS4 + glowing blue LED strip + DualShock controller
        px(ctx, ox - 13, oy - 5, 26, 10, '#181A1F');
        px(ctx, ox - 11, oy - 7, 22, 4, '#2A2E37');
        px(ctx, ox - 11, oy - 3, 22, 2, '#00A8FF');
        // DualShock 4
        px(ctx, ox - 6, oy + 5, 12, 5, '#23262B');
        px(ctx, ox - 4, oy + 6, 2, 2, '#5CE1E6');
        px(ctx, ox + 2, oy + 6, 2, 2, '#FF4FD8');
        break;

      case 'switch':
        // Nintendo Switch with Neon Blue & Neon Red Joy-Cons
        px(ctx, ox - 13, oy - 7, 5, 14, '#00C3E3');
        px(ctx, ox + 8, oy - 7, 5, 14, '#FF4554');
        px(ctx, ox - 8, oy - 7, 16, 14, '#141614');
        px(ctx, ox - 6, oy - 5, 12, 10, Math.floor(tick / 12) % 2 ? '#4DFF88' : '#FFD65A');
        px(ctx, ox - 11, oy - 4, 2, 2, '#0C0D0C');
        px(ctx, ox + 9, oy + 1, 2, 2, '#0C0D0C');
        break;

      case 'bocinas': {
        // Pair of black party speaker towers with pulsing cones
        const pulse = Math.floor(tick / 6) % 2;
        [-11, 3].forEach((sx) => {
          px(ctx, ox + sx, oy - 12, 10, 24, '#181A1F');
          px(ctx, ox + sx + 1, oy - 11, 8, 22, '#2B2F36');
          px(ctx, ox + sx + 2, oy - 9, 6, 6, '#0C0D0C');
          px(ctx, ox + sx + 3, oy - 8, 4, 4, pulse ? '#5CE1E6' : '#FFD65A');
          px(ctx, ox + sx + 2, oy + 0, 6, 8, '#0C0D0C');
          px(ctx, ox + sx + 3, oy + 1 + pulse, 4, 5 - pulse, '#EA5252');
        });
        break;
      }

      case 'dj_booth': {
        // DJ Booth with turntables & animated RGB equalizer bars
        px(ctx, ox - 22, oy - 6, 44, 18, '#141614');
        px(ctx, ox - 20, oy - 10, 40, 8, '#2C3038');
        // Left & Right Turntables
        px(ctx, ox - 18, oy - 9, 10, 6, '#0C0D0C');
        px(ctx, ox - 15, oy - 8, 4, 4, '#FFD65A');
        px(ctx, ox + 8, oy - 9, 10, 6, '#0C0D0C');
        px(ctx, ox + 11, oy - 8, 4, 4, '#5CE1E6');
        // Mixer center
        px(ctx, ox - 5, oy - 9, 10, 6, '#1C1F24');
        px(ctx, ox - 3, oy - 7, 2, 3, '#EA5252');
        px(ctx, ox + 1, oy - 7, 2, 3, '#4DFF88');
        // Equalizer bars on front
        const colors = ['#FF4FD8', '#5CE1E6', '#FFD65A', '#4DFF88', '#EA5252'];
        for (let i = 0; i < 5; i++) {
          const bh = 3 + ((Math.floor(tick / 5) + i * 2) % 6);
          px(ctx, ox - 16 + i * 7, oy + 9 - bh, 5, bh, colors[i]);
        }
        break;
      }

      case 'perro': {
        const wag = Math.floor(tick / 8) % 2;
        px(ctx, ox - 9, oy - 3, 14, 9, '#C68642');
        px(ctx, ox + 2, oy - 9, 9, 8, '#D99B52');
        px(ctx, ox + 1, oy - 8, 3, 5, '#7A4922'); // floppy ear
        px(ctx, ox + 9, oy - 5, 3, 2, '#0C0D0C'); // nose
        px(ctx, ox + 6, oy - 7, 2, 2, '#0C0D0C'); // eye
        px(ctx, ox + 1, oy - 2, 5, 2, '#EA5252'); // collar
        px(ctx, ox - 11, oy - 4 - wag, 3, 3, '#C68642'); // wagging tail
        px(ctx, ox - 8, oy + 6, 3, 4, '#8D5524');
        px(ctx, ox + 1, oy + 6, 3, 4, '#8D5524');
        break;
      }

      case 'gato': {
        const sway = Math.floor(tick / 10) % 2;
        px(ctx, ox - 7, oy - 2, 12, 8, '#FF9D23');
        px(ctx, ox + 1, oy - 9, 8, 7, '#FFB347');
        px(ctx, ox + 1, oy - 11, 2, 3, '#FF9D23'); // ear L
        px(ctx, ox + 7, oy - 11, 2, 3, '#FF9D23'); // ear R
        px(ctx, ox + 3, oy - 7, 2, 2, '#2E5C1E'); // eye L
        px(ctx, ox + 6, oy - 7, 2, 2, '#2E5C1E'); // eye R
        px(ctx, ox + 5, oy - 5, 2, 1, '#FF8DA1'); // nose
        px(ctx, ox - 10 + sway, oy - 7, 3, 7, '#FF9D23'); // upright tail
        px(ctx, ox - 6, oy + 6, 3, 3, '#FFFFFF');
        px(ctx, ox + 1, oy + 6, 3, 3, '#FFFFFF');
        break;
      }

      case 'pato_mascota': {
        const bobD = Math.floor(tick / 10) % 2;
        px(ctx, ox - 6, oy - 2 + bobD, 12, 7, '#FFFFFF');
        px(ctx, ox - 4, oy - 1 + bobD, 6, 4, '#E2E8F0');
        px(ctx, ox + 1, oy - 8 + bobD, 7, 7, '#FFFFFF');
        px(ctx, ox + 7, oy - 5 + bobD, 4, 2, '#FF7A1A'); // beak
        px(ctx, ox + 5, oy - 7 + bobD, 2, 2, '#0C0D0C'); // eye
        px(ctx, ox - 3, oy + 5, 3, 3, '#FF7A1A');
        px(ctx, ox + 2, oy + 5, 3, 3, '#FF7A1A');
        break;
      }

      case 'silla_rey':
        // Ornate Golden Royal Throne
        px(ctx, ox - 10, oy - 16, 20, 26, '#FFD65A');
        px(ctx, ox - 8, oy - 14, 16, 18, '#B02A2A');
        px(ctx, ox - 12, oy - 2, 4, 12, '#D9A726');
        px(ctx, ox + 8, oy - 2, 4, 12, '#D9A726');
        px(ctx, ox - 8, oy + 2, 16, 8, '#EA5252');
        // Crown finial on top
        px(ctx, ox - 5, oy - 20, 10, 4, '#FFD65A');
        px(ctx, ox - 5, oy - 22, 2, 2, '#FFD65A');
        px(ctx, ox - 1, oy - 22, 2, 2, '#EA5252');
        px(ctx, ox + 3, oy - 22, 2, 2, '#FFD65A');
        break;

      case 'corolla':
        // Toyota Corolla Sedan Pixel Art (50x24)
        px(ctx, ox - 24, oy - 2, 48, 10, '#E2E8F0'); // lower body
        px(ctx, ox - 14, oy - 10, 26, 9, '#CBD5E1'); // cabin roof
        px(ctx, ox - 11, oy - 8, 9, 6, '#38BDF8'); // rear window
        px(ctx, ox + 0, oy - 8, 10, 6, '#38BDF8'); // front window
        px(ctx, ox + 20, oy - 1, 4, 4, '#FFD65A'); // headlight
        px(ctx, ox - 24, oy - 1, 4, 4, '#EA5252'); // taillight
        px(ctx, ox - 24, oy + 5, 48, 2, '#475569'); // trim
        // Wheels
        px(ctx, ox - 16, oy + 5, 8, 7, '#0C0D0C');
        px(ctx, ox - 14, oy + 7, 4, 3, '#94A3B8');
        px(ctx, ox + 10, oy + 5, 8, 7, '#0C0D0C');
        px(ctx, ox + 12, oy + 7, 4, 3, '#94A3B8');
        break;

      case 'banderin_peak':
        // Banderín de PEAK (climbing pennant flag with mountain peak)
        px(ctx, ox - 10, oy - 13, 2, 26, '#8D5524'); // pole
        px(ctx, ox - 8, oy - 12, 18, 14, '#1B8EF2');
        px(ctx, ox + 6, oy - 10, 5, 10, '#1B8EF2');
        // Mountain Peak inside flag
        px(ctx, ox - 5, oy - 2, 12, 3, '#2E5C1E');
        px(ctx, ox - 3, oy - 6, 8, 5, '#64748B');
        px(ctx, ox - 1, oy - 10, 4, 4, '#FFFFFF'); // snowy peak
        px(ctx, ox + 1, oy - 11, 2, 2, '#EA5252'); // mini summit flag
        break;

      case 'posters':
        // 3 Framed Game Posters (Minecraft, Among Us, Peak/L4D)
        // Poster 1: Creeper
        px(ctx, ox - 18, oy - 9, 10, 14, '#4DFF88');
        px(ctx, ox - 16, oy - 6, 2, 2, '#0C0D0C');
        px(ctx, ox - 12, oy - 6, 2, 2, '#0C0D0C');
        px(ctx, ox - 14, oy - 4, 2, 3, '#0C0D0C');
        // Poster 2: Among Us
        px(ctx, ox - 5, oy - 9, 10, 14, '#141614');
        px(ctx, ox - 3, oy - 6, 6, 8, '#EA5252');
        px(ctx, ox - 1, oy - 5, 4, 3, '#5CE1E6');
        // Poster 3: Peak / Sunset
        px(ctx, ox + 8, oy - 9, 10, 14, '#FF9D23');
        px(ctx, ox + 9, oy - 2, 8, 6, '#1B3358');
        px(ctx, ox + 11, oy - 6, 4, 4, '#FFFFFF');
        break;

      case 'luces_led': {
        // Animated RGB LED Wall Strip Bar
        px(ctx, ox - 17, oy - 4, 34, 8, '#141614');
        const ledCols = ['#FF4FD8', '#5CE1E6', '#4DFF88', '#FFD65A', '#EA5252', '#9B5DE5'];
        const shift = Math.floor(tick / 6);
        for (let i = 0; i < 6; i++) {
          px(ctx, ox - 15 + i * 5, oy - 2, 4, 4, ledCols[(i + shift) % ledCols.length]);
        }
        break;
      }

      case 'computadora':
        // Desktop Computer Setup
        px(ctx, ox - 17, oy + 2, 34, 8, '#8D5524');
        px(ctx, ox - 12, oy - 13, 18, 13, '#1E293B');
        px(ctx, ox - 10, oy - 11, 14, 9, '#38BDF8');
        px(ctx, ox - 5, oy, 4, 3, '#64748B');
        px(ctx, ox + 8, oy - 11, 7, 13, '#334155');
        px(ctx, ox + 10, oy - 9, 3, 2, '#4DFF88');
        px(ctx, ox - 11, oy + 4, 12, 3, '#E2E8F0');
        px(ctx, ox + 3, oy + 4, 3, 3, '#CBD5E1');
        break;

      case 'pokemones':
        // Pikachu + Pokéball + Mini Squirtle Display
        // Pikachu (left)
        px(ctx, ox - 15, oy - 4, 10, 11, '#FFD65A');
        px(ctx, ox - 15, oy - 9, 2, 5, '#FFD65A');
        px(ctx, ox - 15, oy - 10, 2, 2, '#0C0D0C');
        px(ctx, ox - 7, oy - 9, 2, 5, '#FFD65A');
        px(ctx, ox - 7, oy - 10, 2, 2, '#0C0D0C');
        px(ctx, ox - 13, oy - 2, 2, 2, '#0C0D0C');
        px(ctx, ox - 9, oy - 2, 2, 2, '#0C0D0C');
        px(ctx, ox - 14, oy + 1, 2, 2, '#EA5252');
        px(ctx, ox - 8, oy + 1, 2, 2, '#EA5252');
        // Pokéball (center)
        px(ctx, ox - 2, oy - 1, 8, 4, '#EA5252');
        px(ctx, ox - 2, oy + 3, 8, 4, '#FFFFFF');
        px(ctx, ox - 2, oy + 2, 8, 2, '#0C0D0C');
        px(ctx, ox + 1, oy + 2, 2, 2, '#FFFFFF');
        // Squirtle (right)
        px(ctx, ox + 8, oy - 3, 8, 10, '#5CE1E6');
        px(ctx, ox + 10, oy - 1, 2, 2, '#0C0D0C');
        px(ctx, ox + 13, oy - 1, 2, 2, '#0C0D0C');
        px(ctx, ox + 9, oy + 2, 6, 4, '#FFD65A');
        break;

      case 'cuadro_hqt':
        // Framed Golden/Wood Painting with "HQT!"
        px(ctx, ox - 14, oy - 10, 28, 20, '#5C3415');
        px(ctx, ox - 13, oy - 9, 26, 18, '#FFD65A');
        px(ctx, ox - 11, oy - 7, 22, 14, '#111827');
        ctx.fillStyle = '#FFD65A';
        ctx.font = 'bold 7px "DM Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('HQT!', ox, oy + 2);
        break;

      case 'altar_totem':
        // Stone Pedestal Altar with Glowing Yellow Totem
        px(ctx, ox - 10, oy + 4, 20, 8, '#475569');
        px(ctx, ox - 8, oy - 2, 16, 6, '#64748B');
        px(ctx, ox - 9, oy - 3, 18, 2, '#94A3B8');
        // Yellow Totem of Undying on altar
        px(ctx, ox - 4, oy - 14, 8, 10, '#FACC15');
        px(ctx, ox - 7, oy - 11, 14, 4, '#EAB308');
        px(ctx, ox - 3, oy - 12, 2, 2, '#22C55E'); // emerald eyes
        px(ctx, ox + 1, oy - 12, 2, 2, '#22C55E');
        px(ctx, ox - 2, oy - 7, 4, 3, '#FEF08A');
        if (Math.floor(tick / 10) % 2 === 0) {
          px(ctx, ox - 7, oy - 15, 2, 2, '#4DFF88');
          px(ctx, ox + 6, oy - 14, 2, 2, '#FEF08A');
        }
        break;

      case 'tele_estatica': {
        // Old Retro CRT TV with animated static
        px(ctx, ox - 5, oy - 14, 2, 5, '#64748B'); // left antenna
        px(ctx, ox + 3, oy - 14, 2, 5, '#64748B'); // right antenna
        px(ctx, ox - 12, oy - 9, 24, 18, '#3B2314'); // wood cabinet
        px(ctx, ox - 10, oy - 7, 16, 13, '#111827'); // CRT screen
        px(ctx, ox + 7, oy - 6, 3, 3, '#CBD5E1'); // dial 1
        px(ctx, ox + 7, oy - 1, 3, 3, '#94A3B8'); // dial 2
        // Animated static pixels
        const seed = Math.floor(tick / 3);
        for (let sy = 0; sy < 11; sy += 2) {
          for (let sx = 0; sx < 14; sx += 2) {
            const v = ((sx * 17 + sy * 31 + seed * 13) % 7);
            const col = v < 2 ? '#FFFFFF' : (v < 4 ? '#94A3B8' : '#1E293B');
            px(ctx, ox - 9 + sx, oy - 6 + sy, 2, 2, col);
          }
        }
        px(ctx, ox - 9, oy + 9, 4, 2, '#1E293B'); // legs
        px(ctx, ox + 5, oy + 9, 4, 2, '#1E293B');
        break;
      }

      case 'marco_sniper':
        // Wall Frame displaying an AWP Tactical Sniper Rifle
        px(ctx, ox - 17, oy - 9, 34, 18, '#3B2314');
        px(ctx, ox - 15, oy - 7, 30, 14, '#18222D');
        px(ctx, ox - 16, oy - 8, 32, 1, '#E4AE39');
        px(ctx, ox - 16, oy + 7, 32, 1, '#E4AE39');
        // AWP Sniper silhouette (olive green body + black barrel & scope)
        px(ctx, ox - 13, oy - 1, 14, 4, '#4D7C0F'); // stock & receiver
        px(ctx, ox - 13, oy + 1, 5, 3, '#3F6212'); // buttstock
        px(ctx, ox + 1, oy - 1, 12, 2, '#0F172A'); // long barrel
        px(ctx, ox + 12, oy - 2, 2, 3, '#334155'); // muzzle brake
        px(ctx, ox - 6, oy - 4, 8, 2, '#0F172A'); // scope
        px(ctx, ox - 4, oy - 2, 1, 2, '#475569'); // scope mount
        px(ctx, ox - 1, oy - 2, 1, 2, '#475569');
        px(ctx, ox - 5, oy + 3, 3, 2, '#1E293B'); // mag
        break;

      case 'nyan_cat': {
        // Pixel-art Nyan Cat with rainbow trail
        const wave = Math.floor(tick / 6) % 2;
        const rCols = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
        for (let i = 0; i < rCols.length; i++) {
          px(ctx, ox - 13, oy - 5 + i * 2 + (wave ? 0 : 1), 10, 2, rCols[i]);
        }
        // Pop-tart body
        px(ctx, ox - 4, oy - 6, 12, 10, '#FDBA74');
        px(ctx, ox - 3, oy - 5, 10, 8, '#F472B6');
        px(ctx, ox - 1, oy - 3, 2, 2, '#EC4899');
        px(ctx, ox + 3, oy - 1, 2, 2, '#EC4899');
        // Grey cat head
        px(ctx, ox + 5, oy - 4, 7, 7, '#6B7280');
        px(ctx, ox + 5, oy - 6, 2, 2, '#6B7280');
        px(ctx, ox + 10, oy - 6, 2, 2, '#6B7280');
        px(ctx, ox + 7, oy - 2, 1, 1, '#0C0D0C');
        px(ctx, ox + 10, oy - 2, 1, 1, '#0C0D0C');
        px(ctx, ox + 6, oy, 1, 1, '#FB7185');
        px(ctx, ox + 11, oy, 1, 1, '#FB7185');
        break;
      }
    }

    ctx.restore();
  }

  function drawPixelNote(ctx, nx, ny, color) {
    px(ctx, nx, ny + 3, 3, 2, color);
    px(ctx, nx + 2, ny, 1, 4, color);
    px(ctx, nx + 2, ny, 3, 1, color);
  }

  function drawSpeechBubble(ctx, x, y, text) {
    if (!text) return;
    const clean = text.trim().slice(0, 72);
    if (!clean) return;

    // Wrap into max 2 lines (~24 chars per line)
    const lines = [];
    const words = clean.split(/\s+/);
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length <= 24) {
        cur = (cur + ' ' + w).trim();
      } else {
        if (cur) lines.push(cur);
        cur = w.slice(0, 24);
      }
      if (lines.length === 2) break;
    }
    if (cur && lines.length < 2) lines.push(cur);

    ctx.font = 'bold 6px "DM Mono", monospace';
    ctx.textAlign = 'center';
    const maxLen = Math.max(...lines.map((l) => l.length));
    const bw = Math.max(38, Math.min(136, Math.round(maxLen * 4.3 + 12)));
    const bh = lines.length === 2 ? 20 : 12;

    const cx = Math.max(bw / 2 + 4, Math.min(W - bw / 2 - 4, Math.round(x)));
    const topY = Math.max(4, Math.round(y - bh - 4));

    // Pixel border + white fill
    px(ctx, cx - bw / 2 - 1, topY - 1, bw + 2, bh + 2, '#0C0D0C');
    px(ctx, cx - bw / 2, topY, bw, bh, '#FFFFFF');
    // Speech bubble tail
    const tailX = Math.max(cx - bw / 2 + 4, Math.min(cx + bw / 2 - 6, Math.round(x) - 2));
    px(ctx, tailX, topY + bh, 5, 2, '#0C0D0C');
    px(ctx, tailX + 1, topY + bh, 3, 2, '#FFFFFF');
    px(ctx, tailX + 1, topY + bh + 2, 2, 2, '#0C0D0C');

    ctx.fillStyle = '#0C0D0C';
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, topY + 8 + idx * 8);
    });
  }

  function drawPixelAvatar(ctx, x, y, facing, walking, tick, label, charCfg, showLabel = true, dancing = false, chatText = '') {
    const raw = charCfg || {};
    const skin = CHAR_OPTIONS.skinColor.some((s) => s.id === raw.skinColor) ? raw.skinColor : DEFAULT_CHARACTER.skinColor;
    const hair = CHAR_OPTIONS.hair.some((h) => h.id === raw.hair) ? raw.hair : DEFAULT_CHARACTER.hair;
    const face = CHAR_OPTIONS.face.some((f) => f.id === raw.face) ? raw.face : DEFAULT_CHARACTER.face;
    const outfit = CHAR_OPTIONS.outfit.some((o) => o.id === raw.outfit) ? raw.outfit : DEFAULT_CHARACTER.outfit;
    const pants = CHAR_OPTIONS.pants.some((p) => p.id === raw.pants) ? raw.pants : DEFAULT_CHARACTER.pants;

    const danceBeat = dancing ? Math.floor(tick / 7) % 4 : 0;
    const danceShiftX = dancing ? (danceBeat === 1 ? -1 : danceBeat === 3 ? 1 : 0) : 0;
    const effFacing = dancing ? (Math.floor(tick / 14) % 2 === 0 ? 1 : -1) : facing;

    const ox = Math.round(x) + danceShiftX;
    const oy = Math.round(y);
    const bob = dancing
      ? (danceBeat % 2 === 0 ? -2 : 0)
      : (walking ? (Math.floor(tick / 7) % 2 ? -1 : 0) : 0);
    const step = dancing
      ? (danceBeat % 2 === 0 ? 1 : -1)
      : (walking ? (Math.floor(tick / 7) % 2 ? 1 : -1) : 0);

    // Disco floor glow when dancing
    if (dancing) {
      const glowC = danceBeat % 2 === 0 ? 'rgba(255, 214, 90, 0.36)' : 'rgba(92, 225, 230, 0.32)';
      px(ctx, ox - 10, oy + 4, 20, 6, glowC);
    }

    // Ground shadow
    px(ctx, ox - 6, oy + 6, 12, 3, 'rgba(12,13,12,0.34)');

    // ===== LEGS & PANTS =====
    const legLY = oy + 0 + (step > 0 ? -1 : 0);
    const legRY = oy + 0 + (step < 0 ? -1 : 0);
    if (pants === 'jean') {
      px(ctx, ox - 4, legLY, 3, 5, '#3B6AA0');
      px(ctx, ox + 1, legRY, 3, 5, '#3B6AA0');
      px(ctx, ox - 4, legLY + 5, 3, 2, '#FFFFFF');
      px(ctx, ox + 1, legRY + 5, 3, 2, '#FFFFFF');
    } else if (pants === 'shorts') {
      px(ctx, ox - 4, oy - 1 + bob, 8, 3, '#475569');
      px(ctx, ox - 4, legLY + 2, 3, 3, skin);
      px(ctx, ox + 1, legRY + 2, 3, 3, skin);
      px(ctx, ox - 4, legLY + 5, 3, 2, '#1E293B');
      px(ctx, ox + 1, legRY + 5, 3, 2, '#1E293B');
    } else if (pants === 'botas_santa') {
      px(ctx, ox - 4, legLY, 3, 3, '#EA5252');
      px(ctx, ox + 1, legRY, 3, 3, '#EA5252');
      px(ctx, ox - 4, legLY + 2, 3, 1, '#FFFFFF');
      px(ctx, ox + 1, legRY + 2, 3, 1, '#FFFFFF');
      px(ctx, ox - 5, legLY + 3, 4, 4, '#141614');
      px(ctx, ox + 1, legRY + 3, 4, 4, '#141614');
      px(ctx, ox - 3, legLY + 4, 1, 1, '#FFD65A');
      px(ctx, ox + 2, legRY + 4, 1, 1, '#FFD65A');
    } else if (pants === 'pantalon_azul') {
      px(ctx, ox - 4, legLY, 3, 5, '#1D4ED8');
      px(ctx, ox + 1, legRY, 3, 5, '#1D4ED8');
      px(ctx, ox - 4, legLY + 5, 3, 2, '#0C0D0C');
      px(ctx, ox + 1, legRY + 5, 3, 2, '#0C0D0C');
    } else if (pants === 'falda') {
      px(ctx, ox - 5, oy - 1 + bob, 10, 4, '#EA5252');
      px(ctx, ox - 5, oy + 2 + bob, 10, 1, '#FFD65A');
      px(ctx, ox - 3, legLY + 3, 2, 2, skin);
      px(ctx, ox + 1, legRY + 3, 2, 2, skin);
      px(ctx, ox - 3, legLY + 5, 2, 2, '#141614');
      px(ctx, ox + 1, legRY + 5, 2, 2, '#141614');
    }

    // ===== TORSO & ARMS (OUTFIT) =====
    const armSwing = dancing ? (danceBeat % 2 === 0 ? -4 : 0) : (walking ? step : 0);
    const armSwingR = dancing ? (danceBeat % 2 === 0 ? 0 : -4) : (walking ? -step : 0);
    if (outfit === 'f1') {
      // Formula 1 Racing Suit (Navy + Red + Yellow stripes)
      px(ctx, ox - 5, oy - 10 + bob, 10, 10, '#14244B');
      px(ctx, ox - 5, oy - 7 + bob, 10, 2, '#EA5252');
      px(ctx, ox - 2, oy - 9 + bob, 4, 2, '#FFD65A');
      px(ctx, ox - 7, oy - 9 + bob + armSwing, 2, 7, '#14244B');
      px(ctx, ox + 5, oy - 9 + bob + armSwingR, 2, 7, '#14244B');
      px(ctx, ox - 7, oy - 3 + bob + armSwing, 2, 2, '#EA5252');
      px(ctx, ox + 5, oy - 3 + bob + armSwingR, 2, 2, '#EA5252');
    } else if (outfit === 'chaqueta_azul') {
      px(ctx, ox - 5, oy - 10 + bob, 10, 10, '#1D6FE2');
      px(ctx, ox - 2, oy - 9 + bob, 4, 9, '#FFFFFF');
      px(ctx, ox - 7, oy - 9 + bob + armSwing, 2, 7, '#1D6FE2');
      px(ctx, ox + 5, oy - 9 + bob + armSwingR, 2, 7, '#1D6FE2');
      px(ctx, ox - 7, oy - 2 + bob + armSwing, 2, 2, skin);
      px(ctx, ox + 5, oy - 2 + bob + armSwingR, 2, 2, skin);
    } else if (outfit === 'armadura_trooper') {
      // 8-bit White Trooper Barrel Torso + Floating Round Hands
      px(ctx, ox - 6, oy - 10 + bob, 12, 10, '#0C0D0C');
      px(ctx, ox - 5, oy - 9 + bob, 10, 8, '#FFFFFF');
      px(ctx, ox - 5, oy - 9 + bob, 3, 8, '#D7D4E6'); // subtle left shade
      px(ctx, ox - 4, oy - 2 + bob, 8, 1, '#E5E7EB');
      // Floating round left hand
      px(ctx, ox - 10, oy - 5 + bob + armSwing, 4, 4, '#0C0D0C');
      px(ctx, ox - 9, oy - 4 + bob + armSwing, 2, 2, '#FFFFFF');
      px(ctx, ox - 9, oy - 4 + bob + armSwing, 1, 2, '#D7D4E6');
      // Floating round right hand
      px(ctx, ox + 6, oy - 5 + bob + armSwingR, 4, 4, '#0C0D0C');
      px(ctx, ox + 7, oy - 4 + bob + armSwingR, 2, 2, '#FFFFFF');
      px(ctx, ox + 7, oy - 4 + bob + armSwingR, 1, 2, '#D7D4E6');
    } else if (outfit === 'polera_pato') {
      // Polera Amante de Patos (dark tee with cute yellow pixel duck on chest)
      px(ctx, ox - 5, oy - 10 + bob, 10, 10, '#222629');
      px(ctx, ox - 2, oy - 7 + bob, 4, 4, '#FFD65A'); // mini duck body
      px(ctx, ox + 2, oy - 6 + bob, 2, 1, '#FF7A1A'); // mini duck beak
      px(ctx, ox - 7, oy - 9 + bob + armSwing, 2, 4, '#222629');
      px(ctx, ox + 5, oy - 9 + bob + armSwingR, 2, 4, '#222629');
      px(ctx, ox - 7, oy - 5 + bob + armSwing, 2, 4, skin);
      px(ctx, ox + 5, oy - 5 + bob + armSwingR, 2, 4, skin);
    } else if (outfit === 'polera_blanca') {
      px(ctx, ox - 5, oy - 10 + bob, 10, 10, '#FFFFFF');
      px(ctx, ox - 5, oy - 2 + bob, 10, 2, '#E2E8F0');
      px(ctx, ox - 7, oy - 9 + bob + armSwing, 2, 4, '#FFFFFF');
      px(ctx, ox + 5, oy - 9 + bob + armSwingR, 2, 4, '#FFFFFF');
      px(ctx, ox - 7, oy - 5 + bob + armSwing, 2, 4, skin);
      px(ctx, ox + 5, oy - 5 + bob + armSwingR, 2, 4, skin);
    } else if (outfit === 'santa') {
      px(ctx, ox - 5, oy - 10 + bob, 10, 10, '#EA5252');
      px(ctx, ox - 1, oy - 10 + bob, 2, 10, '#FFFFFF');
      px(ctx, ox - 5, oy - 4 + bob, 10, 2, '#141614');
      px(ctx, ox - 1, oy - 4 + bob, 2, 2, '#FFD65A');
      px(ctx, ox - 7, oy - 9 + bob + armSwing, 2, 7, '#EA5252');
      px(ctx, ox + 5, oy - 9 + bob + armSwingR, 2, 7, '#EA5252');
      px(ctx, ox - 7, oy - 3 + bob + armSwing, 2, 2, '#FFFFFF');
      px(ctx, ox + 5, oy - 3 + bob + armSwingR, 2, 2, '#FFFFFF');
    } else if (outfit === 'gnomo') {
      px(ctx, ox - 5, oy - 10 + bob, 10, 10, '#3B7A28');
      px(ctx, ox - 5, oy - 4 + bob, 10, 2, '#6B3E26');
      px(ctx, ox - 1, oy - 4 + bob, 2, 2, '#FFD65A');
      px(ctx, ox - 3, oy - 10 + bob, 6, 2, '#FFFFFF'); // gnome collar/beard hint
      px(ctx, ox - 7, oy - 9 + bob + armSwing, 2, 7, '#3B7A28');
      px(ctx, ox + 5, oy - 9 + bob + armSwingR, 2, 7, '#3B7A28');
      px(ctx, ox - 7, oy - 2 + bob + armSwing, 2, 2, skin);
      px(ctx, ox + 5, oy - 2 + bob + armSwingR, 2, 2, skin);
    } else if (outfit === 'armadura_trooper') {
      // 8-bit White Trooper Barrel Torso + Floating Round Hands
      px(ctx, ox - 6, oy - 10 + bob, 12, 10, '#0C0D0C');
      px(ctx, ox - 5, oy - 9 + bob, 10, 8, '#FFFFFF');
      px(ctx, ox - 5, oy - 9 + bob, 3, 8, '#D7D4E6'); // subtle left shade
      px(ctx, ox - 4, oy - 2 + bob, 8, 1, '#E5E7EB');
      // Floating round left hand
      px(ctx, ox - 10, oy - 5 + bob + armSwing, 4, 4, '#0C0D0C');
      px(ctx, ox - 9, oy - 4 + bob + armSwing, 2, 2, '#FFFFFF');
      px(ctx, ox - 9, oy - 4 + bob + armSwing, 1, 2, '#D7D4E6');
      // Floating round right hand
      px(ctx, ox + 6, oy - 5 + bob + armSwingR, 4, 4, '#0C0D0C');
      px(ctx, ox + 7, oy - 4 + bob + armSwingR, 2, 2, '#FFFFFF');
      px(ctx, ox + 7, oy - 4 + bob + armSwingR, 1, 2, '#D7D4E6');
    }

    // ===== HUMAN HEAD (with crisp 1px dark outline + cheek shading) =====
    px(ctx, ox - 6, oy - 20 + bob, 12, 11, '#0C0D0C');
    px(ctx, ox - 5, oy - 19 + bob, 10, 9, skin);
    px(ctx, ox - 6, oy - 16 + bob, 1, 3, skin); // ear L
    px(ctx, ox + 5, oy - 16 + bob, 1, 3, skin); // ear R

    // ===== FACE EXPRESSIONS =====
    const dirShift = effFacing >= 0 ? 1 : 0;
    if (face === 'kawaii') {
      px(ctx, ox - 4 + dirShift, oy - 16 + bob, 2, 3, '#0C0D0C');
      px(ctx, ox + 1 + dirShift, oy - 16 + bob, 2, 3, '#0C0D0C');
      px(ctx, ox - 4 + dirShift, oy - 16 + bob, 1, 1, '#FFFFFF'); // sparkle L
      px(ctx, ox + 1 + dirShift, oy - 16 + bob, 1, 1, '#FFFFFF'); // sparkle R
      px(ctx, ox - 5 + dirShift, oy - 13 + bob, 2, 1, '#FF8DA1'); // blush L
      px(ctx, ox + 2 + dirShift, oy - 13 + bob, 2, 1, '#FF8DA1'); // blush R
      px(ctx, ox - 1 + dirShift, oy - 12 + bob, 2, 1, '#8D4A3B'); // cute mouth
    } else if (face === 'cicatriz') {
      px(ctx, ox - 4 + dirShift, oy - 15 + bob, 2, 2, '#0C0D0C');
      px(ctx, ox + 1 + dirShift, oy - 15 + bob, 2, 2, '#0C0D0C');
      // Reddish scar across right eye/cheek
      px(ctx, ox + 1 + dirShift, oy - 17 + bob, 1, 5, '#C93838');
      px(ctx, ox + 2 + dirShift, oy - 13 + bob, 1, 2, '#C93838');
      px(ctx, ox - 1 + dirShift, oy - 12 + bob, 3, 1, '#7A4922');
    } else if (face === 'parche') {
      // Diagonal strap + black eyepatch
      px(ctx, ox - 5, oy - 17 + bob, 10, 1, '#0C0D0C');
      px(ctx, ox - 4 + dirShift, oy - 16 + bob, 3, 3, '#0C0D0C'); // eyepatch
      px(ctx, ox + 1 + dirShift, oy - 15 + bob, 2, 2, '#0C0D0C'); // normal eye
      px(ctx, ox - 1 + dirShift, oy - 12 + bob, 2, 1, '#7A4922');
    } else if (face === 'lentes') {
      px(ctx, ox - 5, oy - 16 + bob, 10, 3, '#0C0D0C');
      px(ctx, ox - 4, oy - 15 + bob, 3, 1, '#38BDF8');
      px(ctx, ox + 1, oy - 15 + bob, 3, 1, '#38BDF8');
      px(ctx, ox - 1 + dirShift, oy - 12 + bob, 2, 1, '#7A4922');
    }

    // ===== HAIR & HATS =====
    if (hair === 'largo') {
      px(ctx, ox - 6, oy - 21 + bob, 12, 4, '#5C3415');
      px(ctx, ox - 7, oy - 18 + bob, 2, 10, '#5C3415');
      px(ctx, ox + 5, oy - 18 + bob, 2, 10, '#5C3415');
      px(ctx, ox - 4, oy - 20 + bob, 4, 1, '#8D5524');
    } else if (hair === 'gorro_azul') {
      px(ctx, ox - 6, oy - 23 + bob, 12, 4, '#1D6FE2');
      px(ctx, ox - 6, oy - 20 + bob, 12, 2, '#60A5FA');
      px(ctx, ox - 2, oy - 25 + bob, 4, 2, '#60A5FA');
    } else if (hair === 'navideno') {
      px(ctx, ox - 5, oy - 24 + bob, 10, 4, '#EA5252');
      px(ctx, ox - 6, oy - 21 + bob, 12, 2, '#FFFFFF');
      px(ctx, ox + (effFacing >= 0 ? -7 : 4), oy - 25 + bob, 3, 3, '#FFFFFF');
    } else if (hair === 'punk') {
      px(ctx, ox - 2, oy - 26 + bob, 4, 7, '#FF4FD8');
      px(ctx, ox - 4, oy - 23 + bob, 8, 4, '#FF4FD8');
      px(ctx, ox - 1, oy - 26 + bob, 2, 3, '#FFD65A');
    } else if (hair === 'pelon') {
      // Shiny bald head highlight
      px(ctx, ox - 3, oy - 18 + bob, 2, 1, '#FFFFFF');
    } else if (hair === 'redbull') {
      // Red Bull Cap (Navy + Red/Gold emblem + visor)
      px(ctx, ox - 6, oy - 23 + bob, 12, 4, '#14244B');
      px(ctx, ox + (effFacing >= 0 ? 1 : -8), oy - 20 + bob, 7, 2, '#14244B'); // brim
      px(ctx, ox - 2, oy - 22 + bob, 4, 2, '#FFD65A'); // sun
      px(ctx, ox - 3, oy - 21 + bob, 6, 1, '#EA5252'); // bull red
    } else if (hair === 'casco_trooper') {
      // 8-bit White Stormtrooper Helmet (covers head cleanly with visor, grey eyes & vents)
      px(ctx, ox - 6, oy - 22 + bob, 12, 12, '#0C0D0C');
      px(ctx, ox - 5, oy - 21 + bob, 10, 10, '#FFFFFF');
      px(ctx, ox - 5, oy - 21 + bob, 2, 10, '#D7D4E6'); // left helmet shade
      px(ctx, ox - 4, oy - 22 + bob, 8, 1, '#FFFFFF'); // top dome highlight
      // Black brow & visor
      px(ctx, ox - 4 + dirShift, oy - 18 + bob, 8, 1, '#0C0D0C');
      px(ctx, ox - 4 + dirShift, oy - 17 + bob, 3, 2, '#6B7280'); // left eye lens
      px(ctx, ox + 1 + dirShift, oy - 17 + bob, 3, 2, '#6B7280'); // right eye lens
      px(ctx, ox - 1 + dirShift, oy - 17 + bob, 2, 1, '#0C0D0C'); // bridge
      // Mouth frown & cheek aerator vents
      px(ctx, ox - 2 + dirShift, oy - 14 + bob, 4, 1, '#0C0D0C');
      px(ctx, ox - 5, oy - 13 + bob, 2, 2, '#6B7280');
      px(ctx, ox + 3, oy - 13 + bob, 2, 2, '#6B7280');
    } else if (hair === 'sombrero_copa') {
      // Gentleman's Black Top Hat with Gold Band ("Finos")
      px(ctx, ox - 8, oy - 21 + bob, 16, 2, '#111827'); // wide brim
      px(ctx, ox - 5, oy - 29 + bob, 10, 8, '#111827'); // tall crown
      px(ctx, ox - 4, oy - 29 + bob, 2, 7, '#374151'); // silk highlight
      px(ctx, ox - 5, oy - 23 + bob, 10, 2, '#FFD65A'); // golden ribbon
    }

    if (dancing) {
      const floatY = (tick % 24) / 3;
      drawPixelNote(ctx, ox - 14, oy - 18 - floatY, '#FFD65A');
      drawPixelNote(ctx, ox + 10, oy - 22 - ((tick + 12) % 24) / 3, '#5CE1E6');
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

    if (chatText) {
      drawSpeechBubble(ctx, ox, oy - 37 + bob, chatText);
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
    player: { x: 200, y: 148, tx: 200, ty: 148, facing: 1, dancing: false, chatText: '', chatUntil: 0 },
    myClientId: 'u_' + Math.random().toString(36).slice(2, 9),
    remotePlayers: {}, // { clientId: { clientId, name, room, x, y, facing, walking, dancing, character, chatText, chatUntil } }
    catalogOpen: false,
    lastNetSync: 0,
    danceBeatTimer: null,
    danceStepIdx: 0,
    liveChannel: null,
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
      return eggs * 30 + (Number(state.myProfile.extra_pts) || 0);
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || '{}');
      const eggs = Array.isArray(prefs.guestEggs) ? prefs.guestEggs.length : 0;
      return eggs * 30 + (Number(prefs.guestExtraPts) || 0);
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
      .select('id, username, extra_pts, found_eggs, island_items, best_scores')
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
    if (window.HQTPrestige) {
      window.HQTPrestige.notifyUnseenEggRewards(getMyFoundEggsList());
    }
    maybeShowFcUnlockModal();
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
    // Rich snowy ground with icy blue snowdrift shading
    px(ctx, 0, 0, W, H, '#DCE8F5');
    px(ctx, 0, 38, W, 12, '#C8D9EC');
    px(ctx, 18, 212, 74, 14, '#C8D9EC');
    px(ctx, 290, 214, 90, 14, '#C8D9EC');

    // Starry winter twilight horizon + layered pine forest
    px(ctx, 0, 0, W, 38, '#132418');
    for (let sx = 12; sx < W; sx += 37) {
      px(ctx, sx, 4 + (sx % 7), 2, 2, (Math.floor(state.tick / 20) + sx) % 2 ? '#FFD65A' : '#FFFFFF');
    }
    for (let tx = 6; tx < W; tx += 20) {
      px(ctx, tx, 22, 16, 16, '#1F4718');
      px(ctx, tx + 2, 14, 12, 10, '#3D6B2A');
      px(ctx, tx + 5, 9, 6, 6, '#FFFFFF');
    }

    // Cobblestone cross-paths with snow rims
    px(ctx, 180, 38, 40, H - 38, '#A9BACB');
    px(ctx, 36, 124, W - 72, 34, '#A9BACB');
    px(ctx, 184, 40, 32, H - 42, '#C9D7E5');
    px(ctx, 40, 128, W - 80, 26, '#C9D7E5');
    for (let py = 44; py < H - 8; py += 12) px(ctx, 188, py, 24, 1, '#9EB1C4');
    for (let cx = 46; cx < W - 46; cx += 14) px(ctx, cx, 132, 1, 18, '#9EB1C4');

    // Central Festive Square with red/gold holiday carpet border
    px(ctx, 160, 102, 80, 68, '#FFFFFF');
    px(ctx, 164, 106, 72, 60, '#EBF3FA');
    px(ctx, 168, 110, 64, 52, '#DCE8F5');

    // Twinkling overhead Christmas light garlands between plaza lamps
    const bulbCols = ['#EA5252', '#FFD65A', '#4DFF88', '#5CE1E6'];
    const shift = Math.floor(state.tick / 14);
    for (let lx = 152; lx <= 248; lx += 8) {
      const sag = Math.round(Math.sin(((lx - 152) / 96) * Math.PI) * 7);
      px(ctx, lx, 96 + sag, 3, 3, bulbCols[(lx + shift) % bulbCols.length]);
    }

    // Central Giant Tree + Gifts + Snowman + Street Lamps + Candy Canes
    drawItemSprite(ctx, 'arbol', 200, 132, state.tick, 0);
    drawItemSprite(ctx, 'regalos', 180, 148, state.tick, 0);
    drawItemSprite(ctx, 'regalos', 220, 148, state.tick, 0);
    drawItemSprite(ctx, 'muneco', 148, 142, state.tick, 0);
    drawItemSprite(ctx, 'luces', 152, 108, state.tick, 0);
    drawItemSprite(ctx, 'luces', 248, 108, state.tick, 0);

    // Candy-cane markers near plaza corners
    [130, 270].forEach((ccx) => {
      px(ctx, ccx, 112, 3, 12, '#FFFFFF');
      px(ctx, ccx, 112, 3, 2, '#EA5252');
      px(ctx, ccx, 116, 3, 2, '#EA5252');
      px(ctx, ccx, 120, 3, 2, '#EA5252');
      px(ctx, ccx + 2, 110, 3, 2, '#EA5252');
    });

    // Mailbox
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
      // Rising cozy chimney smoke puff
      const smY = (state.tick / 2 + h.x) % 18;
      px(ctx, h.x + 12, h.y - 24 - smY, 4, 3, 'rgba(255,255,255,0.65)');

      // Easter Egg House Exterior Rewards (retroactive from owner's found_eggs)
      const ownerEggs = h.isMine
        ? getMyFoundEggsList()
        : (h.owner && Array.isArray(h.owner.found_eggs) ? h.owner.found_eggs : []);

      // "Pato" -> Rubber duck right by the front door
      if (ownerEggs.includes('egg-pato')) {
        const dx = Math.round(h.x + 9);
        const dy = Math.round(h.y + 15);
        px(ctx, dx - 3, dy, 6, 4, '#FACC15');
        px(ctx, dx - 2, dy - 3, 4, 3, '#FDE047');
        px(ctx, dx + 2, dy - 2, 2, 1, '#F97316'); // beak
        px(ctx, dx, dy - 2, 1, 1, '#0C0D0C'); // eye
      }

      // "Héroes del servidor" -> Minecraft Grass/Dirt block outside the house
      if (ownerEggs.includes('egg-hs')) {
        const bx = Math.round(h.x - 19);
        const by = Math.round(h.y + 10);
        px(ctx, bx, by, 10, 10, '#78492A'); // dirt
        px(ctx, bx, by, 10, 3, '#4ADE80'); // grass top
        px(ctx, bx + 2, by + 3, 2, 2, '#22C55E');
        px(ctx, bx + 6, by + 3, 2, 1, '#22C55E');
        px(ctx, bx + 2, by + 6, 2, 2, '#5C3415');
        px(ctx, bx + 6, by + 7, 2, 2, '#925B36');
        px(ctx, bx, by + 9, 10, 1, '#3B2314');
      }
    });
  }

  function drawHouseInterior(ctx) {
    // Festive Red & Pine Striped Cabin Wall
    px(ctx, 0, 0, W, 64, '#5C3415');
    for (let wy = 8; wy < 64; wy += 12) px(ctx, 0, wy, W, 2, '#47260D');
    // Hanging Christmas Garland + Twinkling Fairy Lights along top wall
    px(ctx, 0, 4, W, 6, '#2E5C1E');
    const lCols = ['#EA5252', '#FFD65A', '#5CE1E6', '#4DFF88'];
    const lShift = Math.floor(state.tick / 12);
    for (let gx = 8; gx < W; gx += 16) {
      px(ctx, gx, 8, 4, 4, lCols[(gx + lShift) % lCols.length]);
    }
    px(ctx, 0, 62, W, 4, '#FFD65A');

    // Snowy Starry Window
    px(ctx, 168, 14, 64, 34, '#3B2314');
    px(ctx, 172, 18, 56, 26, '#1B3358');
    px(ctx, 199, 18, 2, 26, '#3B2314');
    px(ctx, 172, 30, 56, 2, '#3B2314');
    px(ctx, 182, 22, 2, 2, '#FFD65A');
    px(ctx, 214, 24, 2, 2, '#FFFFFF');
    px(ctx, 172, 41, 56, 3, '#FFFFFF'); // windowsill snow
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
      stopDance();
      p.tx = p.x + kx * speed * 4;
      p.ty = p.y + ky * speed * 4;
    }

    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 1.4) {
      stopDance();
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

  function stopDance() {
    if (!state.player.dancing) return;
    state.player.dancing = false;
    if (state.danceBeatTimer) {
      clearInterval(state.danceBeatTimer);
      state.danceBeatTimer = null;
    }
    const btn = document.getElementById('btn-dance');
    if (btn) {
      btn.classList.remove('is-active');
      btn.textContent = 'BAILAR [B]';
    }
  }

  function toggleDance() {
    if (state.player.dancing) {
      stopDance();
      return;
    }
    state.player.dancing = true;
    state.player.tx = state.player.x;
    state.player.ty = state.player.y;
    const btn = document.getElementById('btn-dance');
    if (btn) {
      btn.classList.add('is-active');
      btn.textContent = 'BAILANDO...';
    }
  }

  function getCurrentRoomKey() {
    if (state.mode === 'plaza') return 'plaza';
    const ownerId = (state.visitingOwner && state.visitingOwner.id) || 'guest';
    return 'house:' + ownerId;
  }

  function broadcastMyPresence(force = false) {
    if (!state.liveChannel) return;
    const now = Date.now();
    if (!force && now - state.lastNetSync < 65) return;
    state.lastNetSync = now;

    const p = state.player;
    const walking = Math.hypot(p.tx - p.x, p.ty - p.y) > 1.4;
    const payload = {
      clientId: state.myClientId,
      name: getMyName(),
      room: getCurrentRoomKey(),
      x: Math.round(p.x),
      y: Math.round(p.y),
      facing: p.facing,
      walking,
      dancing: p.dancing,
      character: state.myCharacter
    };
    state.liveChannel.send({ type: 'broadcast', event: 'player_sync', payload });
    if (force) {
      state.liveChannel.track(payload).catch(() => {});
    }
  }

  function sayInIsland(text) {
    const clean = (text || '').trim().slice(0, 72);
    if (!clean) return;
    state.player.chatText = clean;
    state.player.chatUntil = Date.now() + 5500;
    window.HQTGameShell.playSfx('seleccion.mp3', 0.4);
    if (state.liveChannel) {
      state.liveChannel.send({
        type: 'broadcast',
        event: 'island_chat',
        payload: { clientId: state.myClientId, sender: getMyName(), room: getCurrentRoomKey(), text: clean }
      });
    }
  }

  function renderLoop() {
    const canvas = document.getElementById('pixel-world-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    state.tick += 1;
    const walking = updatePlayer();
    const activeChat = Date.now() < state.player.chatUntil ? state.player.chatText : '';
    const roomKey = getCurrentRoomKey();

    if (walking || state.player.dancing || state.tick % 45 === 0) {
      broadcastMyPresence(false);
    }

    if (state.mode === 'plaza') drawPlaza(ctx);
    else drawHouseInterior(ctx);

    // Collect local player + all remote players in the SAME room (Plaza or same House), sorted by Y
    const avatars = [
      {
        x: state.player.x,
        y: state.player.y,
        facing: state.player.facing,
        walking,
        name: getMyName(),
        character: state.myCharacter,
        dancing: state.player.dancing,
        chatText: activeChat
      }
    ];

    const now = Date.now();
    Object.values(state.remotePlayers).forEach((rp) => {
      if (!rp || rp.room !== roomKey) return;
      // Smoothly interpolate remote position for silky movement
      rp.rx = typeof rp.rx === 'number' ? rp.rx + (rp.x - rp.rx) * 0.28 : rp.x;
      rp.ry = typeof rp.ry === 'number' ? rp.ry + (rp.y - rp.ry) * 0.28 : rp.y;
      avatars.push({
        x: rp.rx,
        y: rp.ry,
        facing: rp.facing || 1,
        walking: !!rp.walking,
        name: rp.name || 'VECINO',
        character: rp.character || DEFAULT_CHARACTER,
        dancing: !!rp.dancing,
        chatText: rp.chatUntil && now < rp.chatUntil ? rp.chatText : ''
      });
    });

    avatars.sort((a, b) => a.y - b.y);
    avatars.forEach((av) => {
      drawPixelAvatar(ctx, av.x, av.y, av.facing, av.walking, state.tick, av.name, av.character, true, av.dancing, av.chatText);
    });

    // Live Nyan Cat Pet following the player when Easter Egg "NYA" is unlocked
    if (hasEggUnlocked('egg-nya')) {
      if (typeof state.nyanPetX !== 'number') {
        state.nyanPetX = state.player.x - 22;
        state.nyanPetY = state.player.y - 4;
      }
      const targetX = state.player.x - state.player.facing * 22;
      const targetY = state.player.y - 4 + Math.sin(state.tick * 0.14) * 3;
      state.nyanPetX += (targetX - state.nyanPetX) * 0.08;
      state.nyanPetY += (targetY - state.nyanPetY) * 0.08;
      drawItemSprite(ctx, 'nyan_cat', Math.round(state.nyanPetX), Math.round(state.nyanPetY), state.tick, 0);
    }

    if (state.mode === 'plaza') drawSnowParticles(ctx);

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
    state.catalogOpen = false;
    updateHud();
    renderCatalog();
    broadcastMyPresence(true);
  }

  function goToPlaza() {
    state.mode = 'plaza';
    state.visitingOwner = null;
    state.placingItemId = null;
    state.selectedPlacedIdx = -1;
    state.catalogOpen = false;
    state.player.x = 200;
    state.player.y = 160;
    state.player.tx = 200;
    state.player.ty = 160;
    updateHud();
    renderCatalog();
    broadcastMyPresence(true);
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
          window.HQTGameShell.playSfx('unlock.mp3', 0.5);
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
      window.HQTGameShell.playSfx('unlock.mp3', 0.45);
      goToPlaza();
      return;
    }

    // Inside MY OWN HOUSE: Placing a selected catalog item
    if (isInMyOwnHouse() && state.placingItemId) {
      const gx = snapCoord(cx);
      const gy = snapCoord(cy);
      if (hasCollision(state.placingItemId, gx, gy, state.placingRot)) {
        window.HQTGameShell.playSfx('Error.mp3', 0.55);
        document.getElementById('mg-live-status').textContent = 'NO PUEDES PONER UN OBJETO ENCIMA DE OTRO';
        return;
      }
      state.myItems.push({ id: state.placingItemId, x: gx, y: gy, rot: state.placingRot });
      window.HQTGameShell.playSfx('Confirmado.mp3', 0.55);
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
          window.HQTGameShell.playSfx('seleccion.mp3', 0.45);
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
    document.getElementById('mg-live-timer').textContent = `${state.myItems.length}`;

    const statusEl = document.getElementById('mg-live-status');
    const decoratorPanel = document.getElementById('house-decorator-panel');
    const toggleCatBtn = document.getElementById('btn-toggle-catalog');
    const visitBar = document.getElementById('visiting-bar');
    const selBar = document.getElementById('selected-item-bar');

    if (state.mode === 'plaza') {
      statusEl.textContent = 'LA PLAZA · CLIC PARA CAMINAR O ENTRAR A UNA CASA';
      state.catalogOpen = false;
      decoratorPanel.hidden = true;
      if (toggleCatBtn) toggleCatBtn.hidden = true;
      visitBar.hidden = true;
      selBar.hidden = true;
    } else if (isInMyOwnHouse()) {
      if (toggleCatBtn) {
        toggleCatBtn.hidden = false;
        toggleCatBtn.textContent = state.catalogOpen ? 'CERRAR CATÁLOGO' : 'DECORAR';
      }
      decoratorPanel.hidden = !state.catalogOpen;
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
        statusEl.textContent = 'MI CASA · TOCA "DECORAR" PARA PONER MUEBLES';
      }
    } else {
      const ownerName = (state.visitingOwner && state.visitingOwner.username) || 'VECINO';
      statusEl.textContent = `VISITANDO CASA DE ${ownerName.toUpperCase()}`;
      state.catalogOpen = false;
      decoratorPanel.hidden = true;
      if (toggleCatBtn) toggleCatBtn.hidden = true;
      visitBar.hidden = false;
      selBar.hidden = true;
      document.getElementById('visiting-owner-name').textContent = ownerName.toUpperCase();
    }
  }

  function renderCatalog() {
    const grid = document.getElementById('pixel-catalog-grid');
    if (!grid) return;
    const pts = getMyTotalPoints();
    const fcUnlocked = hasFnfFcUnlocked();
    const turbioWon = hasTurbioWon();
    const filtered = CATALOG.filter((c) =>
      c.cat === state.selectedCat &&
      (!c.reqFc || fcUnlocked) &&
      (!c.reqTurbio || turbioWon) &&
      (!c.reqEgg || hasEggUnlocked(c.reqEgg))
    );

    grid.innerHTML = '';
    filtered.forEach((item) => {
      const unlocked = item.reqFc
        ? fcUnlocked
        : item.reqTurbio
          ? turbioWon
          : item.reqEgg
            ? hasEggUnlocked(item.reqEgg)
            : pts >= item.reqPts;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px-cat-item ${!unlocked ? 'is-locked' : ''} ${state.placingItemId === item.id ? 'is-selected' : ''}`;
      btn.disabled = !unlocked;

      const miniCanvas = document.createElement('canvas');
      miniCanvas.width = 48;
      miniCanvas.height = 48;
      miniCanvas.className = 'px-mini-sprite';
      const mctx = miniCanvas.getContext('2d');
      mctx.imageSmoothingEnabled = false;
      const scale = Math.min(1, 40 / Math.max(item.w || 24, item.h || 24));
      mctx.save();
      mctx.translate(24, 26);
      mctx.scale(scale, scale);
      drawItemSprite(mctx, item.id, 0, 0, 0, 0);
      mctx.restore();

      const label = document.createElement('span');
      label.className = 'mono-label';
      label.textContent = item.name;

      const req = document.createElement('span');
      req.className = 'px-req-tag';
      req.textContent = item.reqFc ? '★ 100% FC' : (item.reqTurbio || item.reqEgg) ? '★ SECRETO' : (unlocked ? 'LISTO' : `${item.reqPts} PTS`);

      btn.appendChild(miniCanvas);
      btn.appendChild(label);
      btn.appendChild(req);

      btn.addEventListener('click', () => {
        state.selectedPlacedIdx = -1;
        state.placingRot = 0;
        state.placingItemId = state.placingItemId === item.id ? null : item.id;
        // Auto-collapse catalog once an item is picked so the house floor is completely clear!
        if (state.placingItemId) state.catalogOpen = false;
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
    const raw = state.myCharacter || {};
    state.draftCharacter = {
      skinColor: CHAR_OPTIONS.skinColor.some((s) => s.id === raw.skinColor) ? raw.skinColor : DEFAULT_CHARACTER.skinColor,
      hair: CHAR_OPTIONS.hair.some((h) => h.id === raw.hair) ? raw.hair : DEFAULT_CHARACTER.hair,
      face: CHAR_OPTIONS.face.some((f) => f.id === raw.face) ? raw.face : DEFAULT_CHARACTER.face,
      outfit: CHAR_OPTIONS.outfit.some((o) => o.id === raw.outfit) ? raw.outfit : DEFAULT_CHARACTER.outfit,
      pants: CHAR_OPTIONS.pants.some((p) => p.id === raw.pants) ? raw.pants : DEFAULT_CHARACTER.pants
    };
    const modal = document.getElementById('customizer-modal');
    const col = document.getElementById('char-options-col');
    modal.hidden = false;

    const groups = [
      { key: 'skinColor', title: 'TONO DE PIEL' },
      { key: 'hair', title: 'CABELLO / GORRO' },
      { key: 'face', title: 'CARA' },
      { key: 'outfit', title: 'CUERPO' },
      { key: 'pants', title: 'PANTALONES' }
    ];

    const fcUnlocked = hasFnfFcUnlocked();
    function renderOpts() {
      col.innerHTML = groups
        .map(
          (g) => `
        <div class="char-opt-group">
          <span class="mono-label text-gold">${g.title}</span>
          <div class="char-opt-row">
            ${CHAR_OPTIONS[g.key]
              .filter((opt) => (!opt.reqFc || fcUnlocked) && (!opt.reqEgg || hasEggUnlocked(opt.reqEgg)))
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
          window.HQTGameShell.playSfx('seleccion.mp3', 0.42);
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
    window.HQTGameShell.playBgm('Friday Theme.m4a', 0.26);

    const canvas = document.getElementById('pixel-world-canvas');
    canvas.addEventListener('click', handleCanvasClick);
    canvas.addEventListener('mousemove', (e) => {
      const pos = getCanvasCoords(e);
      state.hoverPos = { x: pos.x, y: pos.y, inside: true };
    });
    canvas.addEventListener('mouseleave', () => { state.hoverPos.inside = false; });

    window.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      state.keys[e.key] = true;
      if (e.key === 'b' || e.key === 'B') {
        toggleDance();
      }
      if ((e.key === 'r' || e.key === 'R') && isInMyOwnHouse()) {
        if (state.placingItemId) {
          state.placingRot = (state.placingRot + 1) % 4;
          window.HQTGameShell.playSfx('up.mp3', 0.45);
        } else if (state.selectedPlacedIdx >= 0) {
          rotateSelectedPlacedItem();
        }
      }
    });
    window.addEventListener('keyup', (e) => { state.keys[e.key] = false; });

    // Club Penguin Chat & Dance Listeners
    document.getElementById('btn-dance').addEventListener('click', toggleDance);
    document.getElementById('isla-chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('isla-chat-input');
      sayInIsland(input.value);
      input.value = '';
      input.blur();
    });
    document.querySelectorAll('[data-quick-chat]').forEach((chip) => {
      chip.addEventListener('click', () => sayInIsland(chip.dataset.quickChat));
    });

    document.getElementById('btn-go-plaza').addEventListener('click', goToPlaza);
    document.getElementById('btn-go-myhouse').addEventListener('click', () => {
      enterHouse(state.myProfile || { id: 'guest', username: getMyName(), island_items: { items: state.myItems, character: state.myCharacter } });
    });
    const nbBtn = document.getElementById('btn-toggle-neighbors');
    const nbPop = document.getElementById('neighbors-popover');
    if (nbBtn && nbPop) {
      nbBtn.addEventListener('click', () => { nbPop.hidden = !nbPop.hidden; });
    }
    const muteBtn = document.getElementById('btn-local-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const next = !window.HQTGameShell.isMuted();
        window.HQTGameShell.setMuted(next);
        muteBtn.textContent = next ? 'AUDIO: OFF' : 'AUDIO: ON';
      });
    }
    document.getElementById('btn-open-customizer').addEventListener('click', openCustomizerModal);
    document.getElementById('btn-close-customizer').addEventListener('click', () => {
      document.getElementById('customizer-modal').hidden = true;
    });
    document.getElementById('btn-save-character').addEventListener('click', async () => {
      state.myCharacter = { ...state.draftCharacter };
      await saveMyIslandPayload();
      document.getElementById('customizer-modal').hidden = true;
      window.HQTGameShell.playSfx('recolectado.mp3', 0.55);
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
        window.HQTGameShell.playSfx('up.mp3', 0.45);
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
        window.HQTGameShell.playSfx('Error.mp3', 0.5);
        document.getElementById('mg-live-status').textContent = 'SIN ESPACIO PARA ROTAR AQUÍ · MUÉVELO PRIMERO';
        return;
      }
      it.rot = nextRot;
      window.HQTGameShell.playSfx('up.mp3', 0.48);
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
      window.HQTGameShell.playSfx('Error.mp3', 0.38);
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
      window.HQTGameShell.playSfx('recolectado.mp3', 0.6);
      feedback.textContent = 'Carta enviada al buzón de tu vecino.';
      document.getElementById('letter-message').value = '';
    });

    const closeFcUnlockBtn = document.getElementById('btn-close-fc-unlock');
    if (closeFcUnlockBtn) {
      closeFcUnlockBtn.addEventListener('click', () => {
        const m = document.getElementById('isla-fc-unlock-modal');
        if (m) m.hidden = true;
        try { localStorage.setItem('hqt_fnf_fc_noticed', '1'); } catch { /* ignore */ }
        window.HQTGameShell.playSfx('seleccion.mp3', 0.45);
      });
    }

    const closeTutBtn = document.getElementById('btn-close-isla-tutorial');
    if (closeTutBtn) {
      closeTutBtn.addEventListener('click', () => {
        maybeShowFcUnlockModal();
      });
    }

    const toggleCatBtn = document.getElementById('btn-toggle-catalog');
    if (toggleCatBtn) {
      toggleCatBtn.addEventListener('click', () => {
        state.catalogOpen = !state.catalogOpen;
        updateHud();
      });
    }
    const closeCatBtn = document.getElementById('btn-close-catalog');
    if (closeCatBtn) {
      closeCatBtn.addEventListener('click', () => {
        state.catalogOpen = false;
        updateHud();
      });
    }

    if (sb) {
      state.liveChannel = sb.channel('isla-live', {
        config: { presence: { key: state.myClientId } }
      })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'island_letters' }, loadLetters)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, loadWorldData)
        .on('presence', { event: 'sync' }, () => {
          const pres = state.liveChannel.presenceState();
          const activeIds = new Set();
          Object.entries(pres).forEach(([cid, arr]) => {
            if (cid === state.myClientId || !arr || !arr[0]) return;
            activeIds.add(cid);
            const p = arr[0];
            state.remotePlayers[cid] = { ...(state.remotePlayers[cid] || {}), ...p };
          });
          Object.keys(state.remotePlayers).forEach((cid) => {
            if (!activeIds.has(cid)) delete state.remotePlayers[cid];
          });
        })
        .on('broadcast', { event: 'player_sync' }, ({ payload }) => {
          if (!payload || payload.clientId === state.myClientId) return;
          state.remotePlayers[payload.clientId] = {
            ...(state.remotePlayers[payload.clientId] || {}),
            ...payload
          };
        })
        .on('broadcast', { event: 'island_chat' }, ({ payload }) => {
          if (!payload || !payload.text || payload.clientId === state.myClientId) return;
          if (payload.clientId && state.remotePlayers[payload.clientId]) {
            state.remotePlayers[payload.clientId].chatText = payload.text;
            state.remotePlayers[payload.clientId].chatUntil = Date.now() + 5500;
          }
          const statusEl = document.getElementById('mg-live-status');
          if (statusEl && payload.room === getCurrentRoomKey()) {
            statusEl.textContent = `${payload.sender.toUpperCase()} DICE: "${payload.text.slice(0, 48)}"`;
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') broadcastMyPresence(true);
        });
    }

    requestAnimationFrame(renderLoop);
  });
})();
