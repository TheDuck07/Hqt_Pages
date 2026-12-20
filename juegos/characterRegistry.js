/* =========================================================
   CHARACTER REGISTRY — 64-BIT SURVIVAL HORROR ROSTER
   4 Survivors + 3 Infected Hunters + No-Repeat Random Assignment
   + Subtle Tint Fallback for Extra Players/Bots
========================================================= */
'use strict';

window.EsquivaCharacterRegistry = (() => {
  /** @type {Array<{id:string, name:string, role:'survivor'|'hunter', sheetUrl:string, atlasUrl:string, hitboxRadius:number, speedModifier:number, visualHeight:number, defaultFacing:'right'|'left'}>} */
  const CHARACTERS = [
    // === 4 SURVIVORS ===
    {
      id: 'hooded_shadow',
      name: 'Sombra Encapuchada',
      role: 'survivor',
      sheetUrl: '../assets/sprites/survivors/hooded_shadow.png',
      atlasUrl: '../assets/sprites/survivors/hooded_shadow.atlas.json',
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

  /**
   * Assigns random non-repeating characterIds for a match roster:
   * - 1 hunter chosen from the 3 infected hunters
   * - up to 4 survivors chosen without repeat from the 4 base survivors
   * - extra players/bots reuse a base survivor with a subtle tint filter
   */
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

  async function preloadAll(onProgress) {
    let done = 0;
    const total = CHARACTERS.length;
    await Promise.all(
      CHARACTERS.map(async (c) => {
        if (!loadedSheets.has(c.id)) {
          const img = await loadImage(c.sheetUrl);
          if (img) loadedSheets.set(c.id, img);
        }
        if (!loadedAtlases.has(c.id)) {
          try {
            const res = await fetch(c.atlasUrl);
            if (res.ok) {
              const json = await res.json();
              loadedAtlases.set(c.id, json);
            }
          } catch { /* fallback handled in renderer */ }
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
      atlas: loadedAtlases.get(characterId) || null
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
