/* =========================================================
   CS★HQT — 3D FBX OPERATOR SHOWCASE (Three.js + FBXLoader)
   - Fixes Mixamo FBX opacity/frustumCulling/bounding-box quirks
   - Emits real load progress & ready event for Unlock Intro gate
   - Random pool: Angry, Pointing_Forward, Arm_Stretching
   - Pre-registered (NOT in random pool): Silly_Dancing, Swing_Dancing
========================================================= */
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const BASE_PATH = './assets/csgo/character/';
const TEX_PATH = './assets/textures/';

const SAS_TEXTURES = {
  body: {
    color: 'ctm_sas_body_color_psd_d02da1ae_8.png',
    normal: 'ctm_sas_body_normal_psd_5a88fc4b_6.png',
    roughness: 'ctm_sas_body_ao_psd_4476562_orm_494401633_7@channels=G.png'
  },
  legs: {
    color: 'ctm_sas_legs_color_psd_ae899bf2_5.png',
    normal: 'ctm_sas_legs_normal_psd_fd33a172_3.png',
    roughness: 'ctm_sas_legs_ao_psd_526cc0d3_orm_2499892785_4@channels=G.png'
  },
  gasmask: {
    color: 'ctm_sas_head_gasmask_color_psd_52d38e2c_11.png',
    normal: 'ctm_sas_head_gasmask_normal_psd_4086d072_9.png'
  },
  glove: {
    color: 'glove_hardknuckle_black_color_psd_8f00aa00_2.png',
    normal: 'glove_hardknuckle_normal_tga_a8df881b_0.png'
  }
};

const texLoader = new THREE.TextureLoader();

function loadTex(filename, isColor = false) {
  return new Promise((resolve) => {
    if (!filename) { resolve(null); return; }
    texLoader.load(
      `${TEX_PATH}${encodeURIComponent(filename)}`,
      (tex) => {
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = true;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

async function preloadSasTextureSet() {
  const [
    bodyColor, bodyNormal, bodyRough,
    legsColor, legsNormal, legsRough,
    maskColor, maskNormal,
    gloveColor, gloveNormal
  ] = await Promise.all([
    loadTex(SAS_TEXTURES.body.color, true),
    loadTex(SAS_TEXTURES.body.normal, false),
    loadTex(SAS_TEXTURES.body.roughness, false),
    loadTex(SAS_TEXTURES.legs.color, true),
    loadTex(SAS_TEXTURES.legs.normal, false),
    loadTex(SAS_TEXTURES.legs.roughness, false),
    loadTex(SAS_TEXTURES.gasmask.color, true),
    loadTex(SAS_TEXTURES.gasmask.normal, false),
    loadTex(SAS_TEXTURES.glove.color, true),
    loadTex(SAS_TEXTURES.glove.normal, false)
  ]);

  return {
    body: { map: bodyColor, normalMap: bodyNormal, roughnessMap: bodyRough },
    legs: { map: legsColor, normalMap: legsNormal, roughnessMap: legsRough },
    gasmask: { map: maskColor, normalMap: maskNormal },
    glove: { map: gloveColor, normalMap: gloveNormal }
  };
}

const LOBBY_ANIMS = [
  { key: 'Angry', file: 'Angry.fbx' },
  { key: 'Pointing_Forward', file: 'Pointing_Forward.fbx' },
  { key: 'Arm_Stretching', file: 'Arm_Stretching.fbx' }
];

const DANCE_ANIMS = [
  { key: 'Silly_Dancing', file: 'Silly_Dancing.fbx' },
  { key: 'Swing_Dancing', file: 'Swing_Dancing.fbx' }
];

function emitLoadState(progress, ready, label) {
  window.__hqt3dLoadState = { progress, ready, label };
  window.dispatchEvent(new CustomEvent('hqt-3d-progress', {
    detail: { progress, ready, label }
  }));
}

function buildSasPbrMaterial(orig, texSet) {
  const name = String((orig && orig.name) || '').toLowerCase();

  if (name.includes('lenses') || name.includes('glass')) {
    return new THREE.MeshStandardMaterial({
      name: orig ? orig.name : 'lenses',
      color: new THREE.Color('#6ba9dc'),
      emissive: new THREE.Color('#132c42'),
      emissiveIntensity: 0.4,
      roughness: 0.12,
      metalness: 0.88,
      side: THREE.DoubleSide
    });
  }

  let slot = texSet.body;
  let fallbackHex = '#425a70';
  let rough = 0.72;
  let metal = 0.12;

  if (name.includes('gasmask') || name.includes('head')) {
    slot = texSet.gasmask;
    fallbackHex = '#343d47';
    rough = 0.55;
    metal = 0.18;
  } else if (name.includes('glove')) {
    slot = texSet.glove;
    fallbackHex = '#39414a';
    rough = 0.62;
    metal = 0.16;
  } else if (name.includes('legs')) {
    slot = texSet.legs;
    fallbackHex = '#36495c';
    rough = 0.82;
    metal = 0.08;
  }

  return new THREE.MeshStandardMaterial({
    name: orig ? orig.name : 'sas_mat',
    color: new THREE.Color(slot && slot.map ? '#ffffff' : fallbackHex),
    map: (slot && slot.map) || null,
    normalMap: (slot && slot.normalMap) || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: (slot && slot.roughnessMap) || null,
    roughness: slot && slot.roughnessMap ? 1.0 : rough,
    metalness: metal,
    side: THREE.DoubleSide
  });
}

function fixMixamoMaterials(root, texSet) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.visible = true;

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => buildSasPbrMaterial(m, texSet));
    } else {
      obj.material = buildSasPbrMaterial(obj.material, texSet);
    }
  });
}

function computeReliableBounds(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const s = new THREE.Vector3();
    box.getSize(s);
    if (Number.isFinite(s.y) && s.y > 0.01 && s.y < 10000) {
      return box;
    }
  }
  // Fallback: compute bounds from bone world positions
  const boneBox = new THREE.Box3();
  const pos = new THREE.Vector3();
  root.traverse((o) => {
    if (o.isBone) {
      o.getWorldPosition(pos);
      boneBox.expandByPoint(pos);
    }
  });
  return boneBox;
}

function initCharacterStage() {
  const container = document.getElementById('cs-operator-3d');
  const loaderLabel = document.getElementById('cs-operator-loading');
  if (!container) {
    emitLoadState(100, true, 'LISTO');
    return;
  }

  emitLoadState(8, false, 'INICIALIZANDO MOTOR 3D...');

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 200);
  camera.position.set(0, 1.28, 3.85);
  camera.lookAt(0, 1.05, 0);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Nuke-style 3-point tactical lighting
  const hemi = new THREE.HemisphereLight(0xe4f1ff, 0x444e3c, 1.45);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff2de, 2.3);
  keyLight.position.set(2.8, 5.2, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7cc4ff, 1.35);
  rimLight.position.set(-3.4, 3.2, -2.6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xe4ae39, 0.55);
  fillLight.position.set(-2.2, 1.5, 3.2);
  scene.add(fillLight);

  // Subtle shadow catcher disc under feet
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1.35, 36),
    new THREE.ShadowMaterial({ opacity: 0.34 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  const fbxLoader = new FBXLoader();
  let modelRoot = null;
  let mixer = null;
  const actions = new Map();
  let activeKey = null;
  let randomTimer = null;
  let isDancingMode = false;

  // Interactive drag-to-rotate (like real CS:GO Panorama)
  let isDragging = false;
  let lastPointerX = 0;
  let targetRotY = -0.18;
  let currentRotY = -0.18;

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', (e) => {
    isDragging = true;
    lastPointerX = e.clientX;
    renderer.domElement.style.cursor = 'grabbing';
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    targetRotY += dx * 0.011;
  });
  const endDrag = () => {
    isDragging = false;
    renderer.domElement.style.cursor = 'grab';
  };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointercancel', endDrag);

  function resize() {
    const w = Math.max(260, container.clientWidth || 420);
    const h = Math.max(380, container.clientHeight || 540);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  window.addEventListener('resize', resize);

  function switchAction(key, fadeSec = 0.45) {
    const next = actions.get(key);
    if (!next || key === activeKey) return;
    const prev = activeKey ? actions.get(activeKey) : null;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    activeKey = key;
  }

  function scheduleNextRandomLobbyAnim() {
    clearTimeout(randomTimer);
    if (isDancingMode) return;
    const delay = 7000 + Math.random() * 4500;
    randomTimer = setTimeout(() => {
      if (isDancingMode) return;
      const loadedLobbyKeys = LOBBY_ANIMS.map((a) => a.key).filter((k) => actions.has(k));
      if (loadedLobbyKeys.length > 1) {
        const candidates = loadedLobbyKeys.filter((k) => k !== activeKey);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        switchAction(pick, 0.5);
      }
      scheduleNextRandomLobbyAnim();
    }, delay);
  }

  function loadExtraClip(entry) {
    return new Promise((resolve) => {
      if (!mixer || actions.has(entry.key)) {
        resolve(actions.get(entry.key) || null);
        return;
      }
      fbxLoader.load(
        `${BASE_PATH}${entry.file}`,
        (fbx) => {
          if (fbx.animations && fbx.animations.length > 0) {
            const clip = fbx.animations[0].clone();
            clip.name = entry.key;
            const action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            actions.set(entry.key, action);
            resolve(action);
          } else {
            resolve(null);
          }
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  // Pick a random initial non-dancing animation
  const initialIndex = Math.floor(Math.random() * LOBBY_ANIMS.length);
  const initialEntry = LOBBY_ANIMS[initialIndex];

  // Start loading SAS textures in parallel with FBX model
  const texPromise = preloadSasTextureSet();

  emitLoadState(15, false, 'DESCARGANDO MODELO 3D Y TEXTURAS...');

  fbxLoader.load(
    `${BASE_PATH}${initialEntry.file}`,
    async (fbx) => {
      emitLoadState(78, false, 'APLICANDO TEXTURAS HD DEL OPERADOR...');
      const texSet = await texPromise;
      emitLoadState(90, false, 'CALIBRANDO ANIMACIONES Y LUCES...');

      fixMixamoMaterials(fbx, texSet);

      modelRoot = new THREE.Group();
      modelRoot.add(fbx);
      scene.add(modelRoot);

      mixer = new THREE.AnimationMixer(fbx);
      if (fbx.animations && fbx.animations.length > 0) {
        const clip = fbx.animations[0];
        clip.name = initialEntry.key;
        const action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.play();
        actions.set(initialEntry.key, action);
        activeKey = initialEntry.key;
        // Advance 1 frame so SkinnedMesh pose is evaluated before measuring bounds
        mixer.update(0.016);
      }

      // Normalize height to ~2.15 units and align feet cleanly on y = 0
      const box = computeReliableBounds(fbx);
      const size = new THREE.Vector3();
      box.getSize(size);
      const targetHeight = 2.15;
      const scale = size.y > 0.01 ? targetHeight / size.y : 0.012;
      fbx.scale.setScalar(scale);

      const scaledBox = computeReliableBounds(fbx);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      fbx.position.x -= scaledCenter.x;
      fbx.position.z -= scaledCenter.z;
      fbx.position.y -= scaledBox.min.y;

      modelRoot.rotation.y = currentRotY;
      resize();
      renderer.compile(scene, camera);
      renderer.render(scene, camera);

      if (loaderLabel) loaderLabel.remove();
      emitLoadState(100, true, '✓ OPERACIÓN 02 LISTA · OPERADOR 3D DESPLEGADO');

      // Preload remaining non-dancing lobby animations in background
      LOBBY_ANIMS.forEach((entry) => {
        if (entry.key !== initialEntry.key) loadExtraClip(entry);
      });
      scheduleNextRandomLobbyAnim();
    },
    (xhr) => {
      if (xhr && xhr.total > 0) {
        const pct = Math.min(78, Math.round(15 + (xhr.loaded / xhr.total) * 63));
        emitLoadState(pct, false, `CARGANDO OPERADOR 3D... ${pct}%`);
      }
    },
    (err) => {
      console.error('Error cargando FBX:', err);
      if (loaderLabel) loaderLabel.textContent = 'OPERADOR 3D NO DISPONIBLE';
      emitLoadState(100, true, '✓ OPERACIÓN 02 LISTA');
    }
  );

  // Public API for future Dance Easter Egg
  window.HQTCSCharacter = {
    lobbyAnims: LOBBY_ANIMS.map((a) => a.key),
    danceAnims: DANCE_ANIMS.map((a) => a.key),
    forceResize: resize,
    async playDance(key = 'Silly_Dancing') {
      const entry = DANCE_ANIMS.find((d) => d.key === key) || DANCE_ANIMS[0];
      if (!entry || !mixer) return false;
      isDancingMode = true;
      clearTimeout(randomTimer);
      await loadExtraClip(entry);
      switchAction(entry.key, 0.35);
      return true;
    },
    stopDance() {
      isDancingMode = false;
      const fallback = LOBBY_ANIMS[Math.floor(Math.random() * LOBBY_ANIMS.length)].key;
      if (actions.has(fallback)) switchAction(fallback, 0.45);
      scheduleNextRandomLobbyAnim();
    }
  };

  // Render loop (pauses automatically when Lobby view is not active)
  const clock = new THREE.Clock();
  const lobbyView = document.getElementById('view-lobby');

  function animate() {
    requestAnimationFrame(animate);
    if (lobbyView && !lobbyView.classList.contains('is-active')) {
      clock.getDelta();
      return;
    }
    const dt = Math.min(clock.getDelta(), 0.05);
    if (mixer) mixer.update(dt);
    if (modelRoot) {
      currentRotY += (targetRotY - currentRotY) * 0.12;
      modelRoot.rotation.y = currentRotY;
    }
    renderer.render(scene, camera);
  }
  animate();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCharacterStage, { once: true });
} else {
  initCharacterStage();
}
