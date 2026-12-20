/* =========================================================
   CHARACTER REGISTRY — 64-BIT SURVIVAL HORROR ROSTER
   4 Survivors (base + repair + extra: run_back/run_front/death)
   + 3 Infected Hunters + No-Repeat Random Assignment
   + Subtle Tint Fallback for Extra Players/Bots
========================================================= */
'use strict';

window.EsquivaCharacterRegistry = (() => {
  const CHARACTERS = [
    // === 4 SURVIVORS ===
    {
      id: 'hooded_shadow',
      name: 'Sombra Encapuchada',
      role: 'survivor',
      sheetUrl: '../assets/sprites/survivors/hooded_shadow.png',
      atlasUrl: '../assets/sprites/survivors/hooded_shadow.atlas.json',
      repairSheetUrl: '../assets/sprites/survivors/hooded_shadow_repair.png',
      repairAtlasUrl: '../assets/sprites/survivors/hooded_shadow_repair.atlas.json',
      extraSheetUrl: '../assets/sprites/survivors/hooded_shadow_extra.png',
      extraAtlasUrl: '../assets/sprites/survivors/hooded_shadow_extra.atlas.json',
      hitboxRadius: 13,
      speedModifier: 1.0,
      visualHeight: 54,
      defaultFacing: 'right'
    },
    {
      id: 'cat_mech',
      name: 'Gato Mecha',
      role: 'survivor',
      sheetUrl: '../assets/sprites/survivors/cat_mech.png',
      atlasUrl: '../assets/sprites/survivors/cat_mech.atlas.json',
      repairSheetUrl: '../assets/sprites/survivors/cat_mech_repair.png',
      repairAtlasUrl: '../assets/sprites/survivors/cat_mech_repair.atlas.json',
      extraSheetUrl: '../assets/sprites/survivors/cat_mech_extra.png',
      extraAtlasUrl: '../assets/sprites/survivors/cat_mech_extra.atlas.json',
      hitboxRadius: 14,
      speedModifier: 0.98,
      visualHeight: 60,
      defaultFacing: 'right'
    },
    {
      id: 'fur_jacket',
      name: 'Chaqueta Urbana',
      role: 'survivor',
      sheetUrl: '../assets/sprites/survivors/fur_jacket.png',
      atlasUrl: '../assets/sprites/survivors/fur_jacket.atlas.json',
      repairSheetUrl: '../assets/sprites/survivors/fur_jacket_repair.png',
      repairAtlasUrl: '../assets/sprites/survivors/fur_jacket_repair.atlas.json',
      extraSheetUrl: '../assets/sprites/survivors/fur_jacket_extra.png',
      extraAtlasUrl: '../assets/sprites/survivors/fur_jacket_extra.atlas.json',
      hitboxRadius: 13,
      speedModifier: 1.02,
      visualHeight: 56,
      defaultFacing: 'right'
    },
    {
      id: 'sky_cap',
      name: 'Boina Celeste',
      role: 'survivor',
      sheetUrl: '../assets/sprites/survivors/sky_cap.png',
      atlasUrl: '../assets/sprites/survivors/sky_cap.atlas.json',
      repairSheetUrl: '../assets/sprites/survivors/sky_cap_repair.png',
      repairAtlasUrl: '../assets/sprites/survivors/sky_cap_repair.atlas.json',
      extraSheetUrl: '../assets/sprites/survivors/sky_cap_extra.png',
      extraAtlasUrl: '../assets/sprites/survivors/sky_cap_extra.atlas.json',
      hitboxRadius: 13,
      speedModifier: 1.01,
      visualHeight: 56,
      defaultFacing: 'right'
    },

    // === 3 INFECTED HUNTERS ===
    {
      id: 'plague_doctor',
      name: 'Doctor Plaga',
      role: 'hunter',
      sheetUrl: '../assets/sprites/hunters/plague_doctor.png',
      atlasUrl: '../assets/sprites/hunters/plague_doctor.atlas.json',
      hitboxRadius: 15,
      speedModifier: 1.0,
      visualHeight: 68,
      defaultFacing: 'right'
    },
    {
      id: 'flame_fiend',
      name: 'Espectro Ígneo',
      role: 'hunter',
      sheetUrl: '../assets/sprites/hunters/flame_fiend.png',
      atlasUrl: '../assets/sprites/hunters/flame_fiend.atlas.json',
      hitboxRadius: 15,
      speedModifier: 1.02,
      visualHeight: 68,
      defaultFacing: 'right'
    },
    {
      id: 'crt_stalker',
      name: 'Acechador CRT',
      role: 'hunter',
      sheetUrl: '../assets/sprites/hunters/crt_stalker.png',
      atlasUrl: '../assets/sprites/hunters/crt_stalker.atlas.json',
      hitboxRadius: 15,
      speedModifier: 0.99,
      visualHeight: 68,
      defaultFacing: 'right'
    }
  ];

  const EXTRA_TINTS = [null, '#5CE1E6', '#FFD65A', '#FF4FD8', '#4DFF88'];

  const loadedSheets = new Map();
  const loadedAtlases = new Map();

  function getById(id) {
    return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
  }

  function getByRole(role) {
    return CHARACTERS.filter((c) => c.role === role);
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function assignMatchCharacters(playersList, useAIHunter) {
    const survPool = shuffle(getByRole('survivor'));
    const huntPool = shuffle(getByRole('hunter'));
    const assignments = {};

    let sIdx = 0;
    let hIdx = 0;
    playersList.forEach((p) => {
      if (p.role === 'hunter') {
        const ch = huntPool[hIdx % huntPool.length];
        assignments[p.id] = { characterId: ch.id, tint: null };
        hIdx += 1;
      } else {
        const ch = survPool[sIdx % survPool.length];
        const tintIdx = Math.floor(sIdx / survPool.length);
        assignments[p.id] = {
          characterId: ch.id,
          tint: tintIdx > 0 ? EXTRA_TINTS[tintIdx % EXTRA_TINTS.length] : null
        };
        sIdx += 1;
      }
    });

    const aiHunterCharacterId = useAIHunter ? huntPool[0].id : null;
    return { assignments, aiHunterCharacterId };
  }

  function loadImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function loadJson(url) {
    try {
      const res = await fetch(url);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  async function preloadAll(onProgress) {
    const tasks = [];
    CHARACTERS.forEach((c) => {
      tasks.push({ key: c.id, imgUrl: c.sheetUrl, atlasUrl: c.atlasUrl });
      if (c.repairSheetUrl && c.repairAtlasUrl) {
        tasks.push({ key: `${c.id}_repair`, imgUrl: c.repairSheetUrl, atlasUrl: c.repairAtlasUrl });
      }
      if (c.extraSheetUrl && c.extraAtlasUrl) {
        tasks.push({ key: `${c.id}_extra`, imgUrl: c.extraSheetUrl, atlasUrl: c.extraAtlasUrl });
      }
    });

    let done = 0;
    const total = tasks.length;
    await Promise.all(
      tasks.map(async (t) => {
        if (!loadedSheets.has(t.key)) {
          const img = await loadImage(t.imgUrl);
          if (img) loadedSheets.set(t.key, img);
        }
        if (!loadedAtlases.has(t.key)) {
          const json = await loadJson(t.atlasUrl);
          if (json) loadedAtlases.set(t.key, json);
        }
        done += 1;
        if (onProgress) onProgress(done, total);
      })
    );
  }

  function getAssets(characterId) {
    return {
      def: getById(characterId),
      image: loadedSheets.get(characterId) || null,
      atlas: loadedAtlases.get(characterId) || null,
      repairImage: loadedSheets.get(`${characterId}_repair`) || null,
      repairAtlas: loadedAtlases.get(`${characterId}_repair`) || null,
      extraImage: loadedSheets.get(`${characterId}_extra`) || null,
      extraAtlas: loadedAtlases.get(`${characterId}_extra`) || null
    };
  }

  return {
    CHARACTERS,
    getById,
    getByRole,
    assignMatchCharacters,
    preloadAll,
    getAssets
  };
})();
