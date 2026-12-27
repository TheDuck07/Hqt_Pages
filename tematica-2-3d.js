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

function buildSasPbrMaterial(orig) {
  const name = String((orig && orig.name) || '').toLowerCase();
  const hasRealMap = Boolean(orig && orig.map && orig.map.image);

  if (hasRealMap) {
    orig.map.colorSpace = THREE.SRGBColorSpace;
    orig.map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      name: orig.name,
      map: orig.map,
      normalMap: orig.normalMap || null,
      color: new THREE.Color(0xffffff),
      roughness: 0.68,
      metalness: 0.14,
      side: THREE.DoubleSide
    });
  }

  // Authentic CS:GO SAS Counter-Terrorist PBR palette when FBX has no embedded image textures
  if (name.includes('lenses') || name.includes('glass')) {
    return new THREE.MeshStandardMaterial({
      name: orig ? orig.name : 'lenses',
      color: new THREE.Color('#78b4e6'),
      emissive: new THREE.Color('#1a3954'),
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.85,
      side: THREE.DoubleSide
    });
  }
  if (name.includes('gasmask') || name.includes('head')) {
    return new THREE.MeshStandardMaterial({
      name: orig ? orig.name : 'gasmask',
      color: new THREE.Color('#343d47'),
      roughness: 0.48,
      metalness: 0.24,
      side: THREE.DoubleSide
    });
  }
  if (name.includes('glove')) {
    return new THREE.MeshStandardMaterial({
      name: orig ? orig.name : 'glove',
      color: new THREE.Color('#39414a'),
      roughness: 0.56,
      metalness: 0.22,
      side: THREE.DoubleSide
    });
  }
  if (name.includes('legs')) {
    return new THREE.MeshStandardMaterial({
      name: orig ? orig.name : 'legs',
      color: new THREE.Color('#36495c'),
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide
    });
  }
  // ctm_sas_body & default tactical gear
  return new THREE.MeshStandardMaterial({
    name: orig ? orig.name : 'body',
    color: new THREE.Color('#425a70'),
    roughness: 0.72,
    metalness: 0.12,
    side: THREE.DoubleSide
  });
}

function fixMixamoMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.visible = true;

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => buildSasPbrMaterial(m));
    } else {
      obj.material = buildSasPbrMaterial(obj.material);
    }
  });
}

function createSoftContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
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

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  // Nuke-style 3-point tactical lighting (no expensive per-frame shadowMap pass)
  const hemi = new THREE.HemisphereLight(0xe4f1ff, 0x444e3c, 1.45);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff2de, 2.3);
  keyLight.position.set(2.8, 5.2, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7cc4ff, 1.35);
  rimLight.position.set(-3.4, 3.2, -2.6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xe4ae39, 0.55);
  fillLight.position.set(-2.2, 1.5, 3.2);
  scene.add(fillLight);

  // Lightweight baked contact shadow disc under feet (0 extra render passes)
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 24),
    new THREE.MeshBasicMaterial({
      map: createSoftContactShadowTexture(),
      transparent: true,
      depthWrite: false
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.005;
  scene.add(ground);

  const fbxLoader = new FBXLoader();
  let modelRoot = null;
  let mixer = null;
  const actions = new Map();
  let activeKey = null;
  let randomTimer = null;
  let isDancingMode = false;

  // Interactive drag-to-rotate + 33-click Dance Easter Egg
  let isDragging = false;
  let lastPointerX = 0;
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let operatorClicks = 0;
  let egg33Unlocked = false;
  let danceCycleTimer = null;
  let clickBounce = 0;
  let targetRotY = -0.18;
  let currentRotY = -0.18;

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', (e) => {
    isDragging = true;
    lastPointerX = e.clientX;
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
    renderer.domElement.style.cursor = 'grabbing';
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    targetRotY += dx * 0.011;
  });
  const handleOperatorTap = async () => {
    if (!modelRoot) return;
    clickBounce = 1.0;
    if (egg33Unlocked && isDancingMode) {
      // Clicking again after unlock alternates between the two dances and keeps EZ4ENCE playing
      window.dispatchEvent(new CustomEvent('hqt-operator-dance-play'));
      const other = DANCE_ANIMS.find((d) => d.key !== activeKey) || DANCE_ANIMS[0];
      await window.HQTCSCharacter.playDance(other.key);
      return;
    }
    operatorClicks += 1;
    if (operatorClicks >= 33 && !egg33Unlocked) {
      egg33Unlocked = true;
      const pick = DANCE_ANIMS[Math.floor(Math.random() * DANCE_ANIMS.length)];
      // Dispatch synchronously inside pointerup gesture so browser allows EZ4ENCE audio immediately
      window.dispatchEvent(new CustomEvent('hqt-easter-egg-33', { detail: { dance: pick.key } }));
      await window.HQTCSCharacter.playDance(pick.key);
      // Preload the second dance clip and cycle dances while active
      const other = DANCE_ANIMS.find((d) => d.key !== pick.key);
      if (other) {
        loadExtraClip(other).then(() => {
          clearInterval(danceCycleTimer);
          danceCycleTimer = setInterval(() => {
            if (!isDancingMode) return;
            const next = DANCE_ANIMS.find((d) => d.key !== activeKey) || DANCE_ANIMS[0];
            if (actions.has(next.key)) switchAction(next.key, 0.45);
          }, 12000);
        });
      }
    }
  };
  const endDrag = (e) => {
    if (isDragging && e && typeof e.clientX === 'number') {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const elapsed = performance.now() - downTime;
      if (dist <= 8 && elapsed < 450) {
        handleOperatorTap();
      }
    }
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

  emitLoadState(15, false, 'DESCARGANDO MODELO 3D...');

  fbxLoader.load(
    `${BASE_PATH}${initialEntry.file}`,
    (fbx) => {
      emitLoadState(82, false, 'CALIBRANDO ANIMACIONES Y LUCES...');

      fixMixamoMaterials(fbx);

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

      // Lazily preload remaining non-dancing lobby animations sequentially to avoid CPU spikes
      const remaining = LOBBY_ANIMS.filter((entry) => entry.key !== initialEntry.key);
      (async () => {
        for (const entry of remaining) {
          await new Promise((r) => setTimeout(r, 2500));
          await loadExtraClip(entry);
        }
      })();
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

  // Optimized render loop:
  // - Pauses when tab is hidden, when Lobby view is inactive, or when a modal covers the screen
  // - Throttled to ~30 FPS idle (~60 FPS while dragging) to save CPU/GPU
  const lobbyView = document.getElementById('view-lobby');
  const authModal = document.getElementById('cs-auth-modal');
  let lastRenderTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    if (document.hidden) {
      lastRenderTime = now;
      return;
    }
    if (lobbyView && !lobbyView.classList.contains('is-active')) {
      lastRenderTime = now;
      return;
    }
    if (authModal && !authModal.hidden) {
      lastRenderTime = now;
      return;
    }

    const minFrameMs = isDragging ? 16 : 33; // 60 FPS while rotating, 30 FPS idle
    const elapsedMs = now - lastRenderTime;
    if (elapsedMs < minFrameMs) return;
    lastRenderTime = now;

    const dt = Math.min(elapsedMs / 1000, 0.08);
    if (mixer) mixer.update(dt);
    if (modelRoot) {
      currentRotY += (targetRotY - currentRotY) * (isDragging ? 0.25 : 0.14);
      modelRoot.rotation.y = currentRotY;
      if (clickBounce > 0.01) {
        clickBounce *= 0.82;
        modelRoot.position.y = Math.sin(clickBounce * Math.PI) * 0.06;
      } else if (modelRoot.position.y !== 0) {
        modelRoot.position.y = 0;
      }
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
