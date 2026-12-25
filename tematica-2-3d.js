/* =========================================================
   CS★HQT — 3D FBX OPERATOR SHOWCASE (Three.js + FBXLoader)
   - Random pool: Angry, Pointing_Forward, Arm_Stretching
   - Pre-registered (NOT in random pool): Silly_Dancing, Swing_Dancing
     Trigger later via window.HQTCSCharacter.playDance('Silly_Dancing' | 'Swing_Dancing')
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

function initCharacterStage() {
  const container = document.getElementById('cs-operator-3d');
  const loaderLabel = document.getElementById('cs-operator-loading');
  if (!container) return;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 1.32, 4.35);
  camera.lookAt(0, 1.05, 0);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Nuke-style 3-point tactical lighting
  const hemi = new THREE.HemisphereLight(0xd9ecff, 0x3b4434, 1.25);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
  keyLight.position.set(2.8, 5.2, 4.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7cc4ff, 1.25);
  rimLight.position.set(-3.4, 3.2, -2.6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xe4ae39, 0.45);
  fillLight.position.set(-2.2, 1.4, 3.0);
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
    const w = Math.max(240, container.clientWidth || 360);
    const h = Math.max(360, container.clientHeight || 520);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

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

  fbxLoader.load(
    `${BASE_PATH}${initialEntry.file}`,
    (fbx) => {
      // Fix shadows & material encoding
      fbx.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!m) return;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            m.needsUpdate = true;
          });
        }
      });

      // Auto-normalize scale & center feet at y = 0
      const box = new THREE.Box3().setFromObject(fbx);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetHeight = 2.15;
      const scale = size.y > 0.001 ? targetHeight / size.y : 0.012;
      fbx.scale.setScalar(scale);

      const scaledBox = new THREE.Box3().setFromObject(fbx);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      fbx.position.x -= scaledCenter.x;
      fbx.position.z -= scaledCenter.z;
      fbx.position.y -= scaledBox.min.y;

      modelRoot = new THREE.Group();
      modelRoot.add(fbx);
      modelRoot.rotation.y = currentRotY;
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
      }

      if (loaderLabel) loaderLabel.remove();

      // Preload remaining non-dancing lobby animations in background
      LOBBY_ANIMS.forEach((entry) => {
        if (entry.key !== initialEntry.key) loadExtraClip(entry);
      });
      scheduleNextRandomLobbyAnim();
    },
    undefined,
    (err) => {
      console.error('Error cargando FBX:', err);
      if (loaderLabel) loaderLabel.textContent = 'OPERADOR 3D NO DISPONIBLE';
    }
  );

  // Public API for future Dance Easter Egg
  window.HQTCSCharacter = {
    lobbyAnims: LOBBY_ANIMS.map((a) => a.key),
    danceAnims: DANCE_ANIMS.map((a) => a.key),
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
