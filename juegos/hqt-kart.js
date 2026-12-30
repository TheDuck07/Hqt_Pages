/* =========================================================
   HQT KART DS — MARIO KART DS STYLE 3D BILLBOARD RACER
   - Three.js DS-style low-poly track + pixel-art 4-pose sprites
   - 7 Racers (Corolla, Red Bull F1, Cat Mech, Fur Jacket,
     Miata, Shadow Bear, Winter Beret)
   - Solo (1P vs 6 Bots) + Online Multiplayer (Supabase Broadcast)
   - Drift Mini-Turbo, Boost Pads, Item Boxes (? -> 🍄🍌🐢⭐)
========================================================= */
import * as THREE from 'three';

const KART_ROSTER = [
  { id: 'corolla', name: 'Toyota Corolla', color: '#f8fafc', maxSpd: 62, accel: 34, turn: 2.35 },
  { id: 'redbull', name: 'Red Bull F1',    color: '#3b82f6', maxSpd: 66, accel: 33, turn: 2.20 },
  { id: 'catmech', name: 'Perroserio',     color: '#eab308', maxSpd: 61, accel: 37, turn: 2.40 },
  { id: 'jacket',  name: 'Ale',            color: '#60a5fa', maxSpd: 63, accel: 35, turn: 2.32 },
  { id: 'miata',   name: 'Mazda Miata',    color: '#ef4444', maxSpd: 62, accel: 36, turn: 2.45 },
  { id: 'shadow',  name: 'Ninjacr',        color: '#38bdf8', maxSpd: 64, accel: 34, turn: 2.30 },
  { id: 'winter',  name: 'Xray',           color: '#a5f3fc', maxSpd: 61, accel: 37, turn: 2.42 }
];

const TOTAL_LAPS = 5;
const ROAD_HALF_WIDTH = 13.5;
const TRACK_SAMPLES = 360;

// 3 Distinct Circuits: Classic DS, Futuristic Neon, Wild West Canyon
const TRACK_DEFS = {
  classic: {
    id: 'classic',
    name: '🌿 HQT Circuit DS',
    desc: 'Pradera clásica estilo Mario Kart DS con curvas amplias.',
    sky: '#6ec0ff',
    fog: '#8bd1ff',
    hemiTop: 0xdff3ff,
    hemiBot: 0x3b7a38,
    sunColor: 0xfff7dc,
    roadBg: '#3c414c',
    roadGrainA: '#464c58',
    roadGrainB: '#323741',
    curbA: '#ef4444',
    curbB: '#f8fafc',
    centerLine: '#ffd65a',
    groundA: '#3b8c38',
    groundB: '#479c43',
    groundDotA: '#2f752d',
    groundDotB: '#58b353',
    boostIndices: [42, 118, 215, 305],
    itemRows: [75, 170, 265],
    controlPts: [
      [0, 0, 0], [0, 0, -85], [45, 2, -155], [125, 4, -165],
      [185, 1, -110], [165, 0, -35], [115, 2, 15], [155, 4, 85],
      [115, 1, 155], [35, 0, 150], [-20, 0, 95], [-12, 0, 42]
    ]
  },
  futuristic: {
    id: 'futuristic',
    name: '🌆 Neon Cyberway 2099',
    desc: 'Autopista nocturna futurista con neones, arcos láser y velocidad.',
    sky: '#090d1f',
    fog: '#151236',
    hemiTop: 0x67e8f9,
    hemiBot: 0x1e1b4b,
    sunColor: 0xe0f2fe,
    roadBg: '#111827',
    roadGrainA: '#1e293b',
    roadGrainB: '#0b1020',
    curbA: '#06b6d4',
    curbB: '#ec4899',
    centerLine: '#38bdf8',
    groundA: '#0b1024',
    groundB: '#121833',
    groundDotA: '#1d4ed8',
    groundDotB: '#9333ea',
    boostIndices: [32, 96, 155, 220, 285, 330],
    itemRows: [65, 185, 260],
    controlPts: [
      [0, 0, 0], [0, 2, -115], [75, 6, -180], [175, 4, -150],
      [215, 0, -55], [150, 3, 10], [205, 6, 95], [140, 2, 175],
      [45, 0, 165], [-30, 3, 110], [-45, 1, 35], [-10, 0, 48]
    ]
  },
  wildwest: {
    id: 'wildwest',
    name: '🌵 Cañón del Lejano Oeste',
    desc: 'Pista polvorienta entre cactus, rocas rojas y atardecer vaquero.',
    sky: '#f97316',
    fog: '#fb923c',
    hemiTop: 0xfde68a,
    hemiBot: 0x9a3412,
    sunColor: 0xffedd5,
    roadBg: '#8c5a32',
    roadGrainA: '#9e683b',
    roadGrainB: '#734725',
    curbA: '#d97706',
    curbB: '#fef3c7',
    centerLine: '#fde68a',
    groundA: '#c26d3a',
    groundB: '#b56131',
    groundDotA: '#9a4f25',
    groundDotB: '#d98a52',
    boostIndices: [50, 140, 240, 310],
    itemRows: [85, 175, 275],
    controlPts: [
      [0, 0, 0], [-18, 1, -78], [32, 4, -150], [110, 6, -140],
      [150, 2, -70], [195, 4, -10], [170, 5, 75], [95, 2, 65],
      [110, 0, 145], [25, 2, 160], [-35, 1, 90], [-14, 0, 40]
    ]
  }
};

let selectedTrackId = 'classic';
let spline = null;
const trackPts = [];
const trackTangents = [];
const trackRights = [];
let mapBounds = { minX: -50, maxX: 220, minZ: -195, maxZ: 185 };

function computeTrackSpline(trackId) {
  const def = TRACK_DEFS[trackId] || TRACK_DEFS.classic;
  const pts = def.controlPts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  spline = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
  trackPts.length = 0;
  trackTangents.length = 0;
  trackRights.length = 0;

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const t = i / TRACK_SAMPLES;
    const p = spline.getPointAt(t);
    const tan = spline.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    trackPts.push(p);
    trackTangents.push(tan);
    trackRights.push(right);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  mapBounds = { minX: minX - 24, maxX: maxX + 24, minZ: minZ - 24, maxZ: maxZ + 24 };
}

/* ================= AUDIO HELPERS ================= */
function playKartSfx(name, vol = 0.5) {
  try {
    const a = new Audio(`../assets/effects/${encodeURIComponent(name)}`);
    a._hqtChannel = 'sfx';
    a.volume = vol;
    a.play().catch(() => {});
  } catch { /* ignore */ }
}

const RACE_TRACKS = [
  '../assets/kart/music/race_1.m4a',
  '../assets/kart/music/race_2.m4a',
  '../assets/kart/music/race_3.m4a',
  '../assets/kart/music/race_4.m4a'
];

let bgmAudio = null;
let lastTrackIdx = -1;
function startRaceMusic() {
  if (bgmAudio) {
    try { bgmAudio.pause(); } catch { /* ignore */ }
  }
  let idx = Math.floor(Math.random() * RACE_TRACKS.length);
  if (RACE_TRACKS.length > 1 && idx === lastTrackIdx) {
    idx = (idx + 1) % RACE_TRACKS.length;
  }
  lastTrackIdx = idx;
  bgmAudio = new Audio(RACE_TRACKS[idx]);
  bgmAudio.loop = true;
  bgmAudio._hqtChannel = 'music';
  bgmAudio.volume = 0.42;
  bgmAudio.play().catch(() => {});
}
function stopRaceMusic() {
  if (bgmAudio) {
    try { bgmAudio.pause(); bgmAudio.currentTime = 0; } catch { /* ignore */ }
  }
}

/* ================= PROCEDURAL DS PIXEL TEXTURES ================= */
function makeRoadTexture(def) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = def.roadBg;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = i % 2 === 0 ? def.roadGrainA : def.roadGrainB;
    g.fillRect(Math.floor(Math.random() * 128), Math.floor(Math.random() * 128), 2, 2);
  }
  for (let y = 0; y < 128; y += 32) {
    g.fillStyle = (y / 32) % 2 === 0 ? def.curbA : def.curbB;
    g.fillRect(0, y, 10, 32);
    g.fillRect(118, y, 10, 32);
  }
  g.fillStyle = def.curbB;
  g.fillRect(10, 0, 3, 128);
  g.fillRect(115, 0, 3, 128);
  g.fillStyle = def.centerLine;
  g.fillRect(62, 16, 4, 48);
  g.fillRect(62, 84, 4, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 58);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrassTexture(def) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = def.groundA;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = def.groundB;
  g.fillRect(0, 0, 32, 32);
  g.fillRect(32, 32, 32, 32);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 2 === 0 ? def.groundDotA : def.groundDotB;
    g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      g.fillRect(x * 8, y * 8, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBoostPadTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#0ea5e9';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#facc15';
  g.beginPath();
  g.moveTo(32, 6); g.lineTo(58, 34); g.lineTo(44, 34); g.lineTo(32, 22); g.lineTo(20, 34); g.lineTo(6, 34);
  g.closePath();
  g.fill();
  g.fillStyle = '#f97316';
  g.beginPath();
  g.moveTo(32, 30); g.lineTo(58, 58); g.lineTo(44, 58); g.lineTo(32, 46); g.lineTo(20, 58); g.lineTo(6, 58);
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeQuestionTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f59e0b';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#fef08a';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 58, 58);
  g.fillStyle = '#ffffff';
  g.font = 'bold 42px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', 32, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ================= LOAD KART ATLAS & POSE TEXTURES ================= */
let kartAtlas = null;
const kartPoseTextures = {}; // kartId -> { straight, left, right, crash }

async function loadAllKartSprites() {
  const res = await fetch('../assets/kart/atlas.json?v=2');
  kartAtlas = await res.json();

  await Promise.all(KART_ROSTER.map((k) => new Promise((resolve) => {
    const info = kartAtlas[k.id];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      kartPoseTextures[k.id] = {};
      ['straight', 'left', 'right', 'crash'].forEach((pose) => {
        const f = info.frames[pose];
        const c = document.createElement('canvas');
        const size = 256;
        c.width = size; c.height = size;
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        const scale = Math.min((size - 12) / f.w, (size - 12) / f.h);
        const dw = f.w * scale;
        const dh = f.h * scale;
        g.drawImage(img, f.x, f.y, f.w, f.h, (size - dw) / 2, size - dh - 6, dw, dh);
        const tex = new THREE.CanvasTexture(c);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
        kartPoseTextures[k.id][pose] = tex;
      });
      resolve();
    };
    img.onerror = resolve;
    img.src = `../assets/kart/${info.sheet}?v=2`;
  })));
}

/* ================= THREE.JS SCENE SETUP ================= */
const stage = document.getElementById('kart-stage');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#6ec0ff');
scene.fog = new THREE.Fog('#8bd1ff', 140, 390);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 600);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x3b7a38, 1.25);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xfff7dc, 1.35);
sun.position.set(80, 130, 50);
scene.add(sun);

let trackWorldGroup = new THREE.Group();
scene.add(trackWorldGroup);

const boostPads = [];
const itemBoxes = [];
const boostTex = makeBoostPadTexture();
const qTex = makeQuestionTexture();
const checkerTex = makeCheckerTexture();

function loadTrackWorld(trackId) {
  selectedTrackId = TRACK_DEFS[trackId] ? trackId : 'classic';
  const def = TRACK_DEFS[selectedTrackId];
  computeTrackSpline(selectedTrackId);

  // Clear previous track meshes
  scene.remove(trackWorldGroup);
  trackWorldGroup = new THREE.Group();
  scene.add(trackWorldGroup);
  boostPads.length = 0;
  itemBoxes.length = 0;

  // Sky, fog & lighting
  scene.background = new THREE.Color(def.sky);
  scene.fog = new THREE.Fog(def.fog, 140, 410);
  hemiLight.color.setHex(def.hemiTop);
  hemiLight.groundColor.setHex(def.hemiBot);
  sun.color.setHex(def.sunColor);

  // Ground plane
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshLambertMaterial({ map: makeGrassTexture(def) })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.35;
  trackWorldGroup.add(groundMesh);

  // Road Ribbon
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const idx = i % TRACK_SAMPLES;
    const p = trackPts[idx];
    const r = trackRights[idx];
    const v = i / TRACK_SAMPLES;
    const leftP = p.clone().addScaledVector(r, -ROAD_HALF_WIDTH);
    const rightP = p.clone().addScaledVector(r, ROAD_HALF_WIDTH);
    positions.push(leftP.x, leftP.y + 0.05, leftP.z, rightP.x, rightP.y + 0.05, rightP.z);
    uvs.push(0, v, 1, v);
    if (i < TRACK_SAMPLES) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: makeRoadTexture(def), side: THREE.DoubleSide }));
  trackWorldGroup.add(roadMesh);

  // Start/Finish Gantry Arch
  const sp = trackPts[0];
  const stan = trackTangents[0];
  const gantry = new THREE.Group();
  gantry.position.copy(sp);
  gantry.rotation.y = Math.atan2(stan.x, stan.z);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 5.2), new THREE.MeshBasicMaterial({ map: checkerTex }));
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.12;
  gantry.add(line);

  const pillarColor = selectedTrackId === 'futuristic' ? '#06b6d4' : (selectedTrackId === 'wildwest' ? '#78350f' : '#e2e8f0');
  const topColor = selectedTrackId === 'futuristic' ? '#ec4899' : (selectedTrackId === 'wildwest' ? '#92400e' : '#1e293b');
  const pillarMat = new THREE.MeshLambertMaterial({ color: pillarColor });
  const pL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 13, 1.8), pillarMat);
  pL.position.set(-ROAD_HALF_WIDTH - 1.2, 6.5, 0);
  const pR = pL.clone();
  pR.position.x = ROAD_HALF_WIDTH + 1.2;
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.5, 3.2, 1.8), new THREE.MeshLambertMaterial({ color: topColor }));
  topBar.position.set(0, 12.2, 0);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2 + 2, 2.4), new THREE.MeshBasicMaterial({ map: checkerTex, side: THREE.DoubleSide }));
  banner.position.set(0, 12.2, 0.95);
  gantry.add(pL, pR, topBar, banner);
  trackWorldGroup.add(gantry);

  // Boost Pads
  def.boostIndices.forEach((idx) => {
    const p = trackPts[idx];
    const tan = trackTangents[idx];
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 9.5), new THREE.MeshBasicMaterial({ map: boostTex }));
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = -Math.atan2(tan.x, tan.z);
    pad.position.set(p.x, p.y + 0.14, p.z);
    trackWorldGroup.add(pad);
    boostPads.push({ pos: p.clone(), radius: 5.5 });
  });

  // Item Boxes
  def.itemRows.forEach((idx) => {
    const p = trackPts[idx];
    const r = trackRights[idx];
    [-5.5, 0, 5.5].forEach((offset) => {
      const bp = p.clone().addScaledVector(r, offset);
      const cube = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), new THREE.MeshLambertMaterial({ map: qTex }));
      cube.position.set(bp.x, bp.y + 2.2, bp.z);
      trackWorldGroup.add(cube);
      itemBoxes.push({ mesh: cube, pos: bp, active: true, respawn: 0 });
    });
  });

  // Theme-Specific Scenery!
  if (selectedTrackId === 'futuristic') {
    // Glowing Neon Arches over track
    const archMatCyan = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const archMatPink = new THREE.MeshBasicMaterial({ color: '#f472b6' });
    for (let i = 28; i < TRACK_SAMPLES; i += 44) {
      const p = trackPts[i];
      const tan = trackTangents[i];
      const arch = new THREE.Group();
      arch.position.copy(p);
      arch.rotation.y = Math.atan2(tan.x, tan.z);
      const m = (i / 44) % 2 === 0 ? archMatCyan : archMatPink;
      const aL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 14, 1.0), m);
      aL.position.set(-ROAD_HALF_WIDTH - 1.5, 7, 0);
      const aR = aL.clone(); aR.position.x = ROAD_HALF_WIDTH + 1.5;
      const aT = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4, 1.0, 1.0), m);
      aT.position.set(0, 14, 0);
      arch.add(aL, aR, aT);
      trackWorldGroup.add(arch);
    }

    // Futuristic Cyber Skyscrapers with glowing strips
    const bldgMat = new THREE.MeshLambertMaterial({ color: '#111827' });
    for (let i = 0; i < TRACK_SAMPLES; i += 7) {
      const p = trackPts[i];
      const r = trackRights[i];
      [-1, 1].forEach((side) => {
        if (Math.random() < 0.35) return;
        const dist = ROAD_HALF_WIDTH + 12 + Math.random() * 38;
        const tp = p.clone().addScaledVector(r, side * dist);
        let tooClose = false;
        for (let j = 0; j < TRACK_SAMPLES; j += 4) {
          if (tp.distanceTo(trackPts[j]) < ROAD_HALF_WIDTH + 7) { tooClose = true; break; }
        }
        if (tooClose) return;
        const h = 18 + Math.random() * 44;
        const w = 7 + Math.random() * 8;
        const tower = new THREE.Group();
        tower.position.set(tp.x, -0.3, tp.z);
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bldgMat);
        body.position.y = h / 2;
        const neonStrip = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.4, 1.2, w + 0.4),
          Math.random() < 0.5 ? archMatCyan : archMatPink
        );
        neonStrip.position.y = h - 2.5;
        tower.add(body, neonStrip);
        trackWorldGroup.add(tower);
      });
    }
  } else if (selectedTrackId === 'wildwest') {
    // Wild West Cacti & Red Rock Canyon Mesas
    const cactusMat = new THREE.MeshLambertMaterial({ color: '#2e7d32' });
    const rockMat = new THREE.MeshLambertMaterial({ color: '#b45309' });
    const rockTopMat = new THREE.MeshLambertMaterial({ color: '#d97706' });
    for (let i = 0; i < TRACK_SAMPLES; i += 6) {
      const p = trackPts[i];
      const r = trackRights[i];
      [-1, 1].forEach((side) => {
        if (Math.random() < 0.3) return;
        const dist = ROAD_HALF_WIDTH + 8 + Math.random() * 36;
        const tp = p.clone().addScaledVector(r, side * dist);
        let tooClose = false;
        for (let j = 0; j < TRACK_SAMPLES; j += 4) {
          if (tp.distanceTo(trackPts[j]) < ROAD_HALF_WIDTH + 6) { tooClose = true; break; }
        }
        if (tooClose) return;

        if (Math.random() < 0.65) {
          // Saguaro Cactus
          const cactus = new THREE.Group();
          cactus.position.set(tp.x, -0.3, tp.z);
          const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.5, 1.4), cactusMat);
          trunk.position.y = 4.25;
          const armL = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 1.1), cactusMat);
          armL.position.set(-1.6, 5.2, 0);
          const armLUp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.0, 1.1), cactusMat);
          armLUp.position.set(-2.6, 6.4, 0);
          const armR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 1.1), cactusMat);
          armR.position.set(1.5, 4.0, 0);
          const armRUp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 1.1), cactusMat);
          armRUp.position.set(2.4, 5.1, 0);
          cactus.rotation.y = Math.random() * Math.PI;
          cactus.add(trunk, armL, armLUp, armR, armRUp);
          trackWorldGroup.add(cactus);
        } else {
          // Red Canyon Rock Mesa
          const mesa = new THREE.Group();
          mesa.position.set(tp.x, -0.3, tp.z);
          const h = 10 + Math.random() * 16;
          const base = new THREE.Mesh(new THREE.CylinderGeometry(5, 8, h, 6), rockMat);
          base.position.y = h / 2;
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.2, 2.2, 6), rockTopMat);
          cap.position.y = h + 1;
          mesa.add(base, cap);
          trackWorldGroup.add(mesa);
        }
      });
    }
  } else {
    // Classic DS Pine Trees & Clouds
    const trunkMat = new THREE.MeshLambertMaterial({ color: '#6b4423' });
    const leafMat = new THREE.MeshLambertMaterial({ color: '#1f6e33' });
    const leafMat2 = new THREE.MeshLambertMaterial({ color: '#2b8a3e' });
    for (let i = 0; i < TRACK_SAMPLES; i += 6) {
      const p = trackPts[i];
      const r = trackRights[i];
      [-1, 1].forEach((side) => {
        if (Math.random() < 0.32) return;
        const dist = ROAD_HALF_WIDTH + 8 + Math.random() * 34;
        const tp = p.clone().addScaledVector(r, side * dist);
        let tooClose = false;
        for (let j = 0; j < TRACK_SAMPLES; j += 4) {
          if (tp.distanceTo(trackPts[j]) < ROAD_HALF_WIDTH + 5) { tooClose = true; break; }
        }
        if (tooClose) return;
        const tree = new THREE.Group();
        tree.position.set(tp.x, -0.3, tp.z);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 3.2, 6), trunkMat);
        trunk.position.y = 1.6;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(3.8, 7.5, 6), leafMat);
        c1.position.y = 6.2;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.5, 6), leafMat2);
        c2.position.y = 9.4;
        tree.add(trunk, c1, c2);
        trackWorldGroup.add(tree);
      });
    }
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (let i = 0; i < 20; i++) {
      const cloud = new THREE.Group();
      cloud.position.set((Math.random() - 0.5) * 480 + 80, 62 + Math.random() * 25, (Math.random() - 0.5) * 480);
      for (let b = 0; b < 3; b++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(14 + Math.random() * 14, 5, 10 + Math.random() * 8), cloudMat);
        box.position.set((b - 1) * 9, (b === 1 ? 2.5 : 0), (Math.random() - 0.5) * 5);
        cloud.add(box);
      }
      trackWorldGroup.add(cloud);
    }
  }
}

loadTrackWorld('classic');

/* ================= TRACK PROJECTION HELPER ================= */
function findClosestTrackIndex(pos, hintIdx = 0) {
  let bestIdx = hintIdx;
  let bestDistSq = Infinity;
  // Local window search first
  for (let d = -24; d <= 24; d++) {
    const idx = (hintIdx + d + TRACK_SAMPLES) % TRACK_SAMPLES;
    const p = trackPts[idx];
    const dx = pos.x - p.x;
    const dz = pos.z - p.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = idx; }
  }
  if (bestDistSq > 900) {
    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const p = trackPts[i];
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = i; }
    }
  }
  return { idx: bestIdx, dist: Math.sqrt(bestDistSq) };
}

/* ================= RACERS, HAZARDS, EXPLOSIONS & PROJECTILES ================= */
const racers = [];
const bombs = [];
const rockets = [];
const homingCats = [];
const coneBarriers = [];
const wreckingBalls = [];
const crossingDucks = [];
let lap3ObstaclesActive = false;
let alertBannerTimer = 0;

function showKartAlert(text, durationSec = 2.8, color = '#ffd65a') {
  const el = document.getElementById('kart-event-alert');
  if (!el) return;
  el.textContent = text;
  el.style.color = color;
  el.style.borderColor = color;
  el.hidden = false;
  alertBannerTimer = durationSec;
}
const explosionParticles = [];
let cameraShakeTimer = 0;

const expPalette = ['#ff4500', '#ff8c00', '#ffd65a', '#ffffff', '#475569'];
function spawnCrashExplosion(pos, isPlayerHit = false) {
  playKartSfx('Explosion.mp3', isPlayerHit ? 0.65 : 0.35);
  if (isPlayerHit) cameraShakeTimer = 0.48;
  for (let i = 0; i < 24; i++) {
    const size = 0.55 + Math.random() * 0.95;
    const mat = new THREE.MeshBasicMaterial({
      color: expPalette[i % expPalette.length],
      transparent: true,
      opacity: 1
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
    cube.position.set(pos.x, pos.y + 2.0, pos.z);
    const angle = Math.random() * Math.PI * 2;
    const spd = 8 + Math.random() * 18;
    const vy = 6 + Math.random() * 14;
    scene.add(cube);
    explosionParticles.push({
      mesh: cube,
      vx: Math.cos(angle) * spd,
      vy,
      vz: Math.sin(angle) * spd,
      life: 0.75 + Math.random() * 0.45,
      maxLife: 1.15
    });
  }
}

function createKartEntity({ id, name, kartId, isPlayer, isRemote, remoteId, gridSlot }) {
  const spec = KART_ROSTER.find((k) => k.id === kartId) || KART_ROSTER[0];
  const startIdx = (TRACK_SAMPLES - 4 - Math.floor(gridSlot / 2) * 3) % TRACK_SAMPLES;
  const p = trackPts[startIdx].clone();
  const r = trackRights[startIdx];
  const tan = trackTangents[startIdx];
  const lateral = (gridSlot % 2 === 0 ? -4.2 : 4.2);
  p.addScaledVector(r, lateral);

  const group = new THREE.Group();
  group.position.set(p.x, p.y, p.z);

  const mat = new THREE.SpriteMaterial({
    map: kartPoseTextures[spec.id].straight,
    transparent: true,
    alphaTest: 0.15
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4, 5.4, 1);
  sprite.position.y = 2.4;
  group.add(sprite);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 16),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.12;
  group.add(shadow);

  scene.add(group);

  return {
    id,
    name,
    kartId: spec.id,
    color: spec.color,
    spec,
    isPlayer,
    isRemote,
    remoteId: remoteId || null,
    group,
    sprite,
    pos: p.clone(),
    heading: Math.atan2(tan.x, tan.z),
    speed: 0,
    steer: 0,
    pose: 'straight',
    trackIdx: startIdx,
    maxCheckpoint: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    boostTimer: 0,
    starTimer: 0,
    spinTimer: 0,
    offMapTimer: 0,
    offMapVel: new THREE.Vector3(),
    duckPenaltyTimer: 0,
    obstacleGraceTimer: 0,
    shrinkTimer: 0,
    catStunTimer: 0,
    baseSpriteScale: sprite.scale.clone(),
    item: null,
    aiLane: (Math.random() - 0.5) * 9,
    aiSpeedFactor: 0.88 + Math.random() * 0.14
  };
}

function dropBomb(pos) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 10, 8),
    new THREE.MeshLambertMaterial({ color: '#111827' })
  );
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.42, 0.45, 6),
    new THREE.MeshLambertMaterial({ color: '#475569' })
  );
  cap.position.y = 1.1;
  const spark = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 6, 6),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  spark.position.y = 1.5;
  group.add(body, cap, spark);
  group.position.set(pos.x, pos.y + 1.15, pos.z);
  scene.add(group);
  bombs.push({ mesh: group, spark, pos: pos.clone(), life: 35 });
}

function fireRocket(owner) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 2.5, 8),
    new THREE.MeshLambertMaterial({ color: '#f8fafc' })
  );
  body.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.56, 1.0, 8),
    new THREE.MeshLambertMaterial({ color: '#ef4444' })
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 1.7;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.1, 6),
    new THREE.MeshBasicMaterial({ color: '#f97316' })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -1.65;
  group.add(body, nose, flame);

  const dir = new THREE.Vector3(Math.sin(owner.heading), 0, Math.cos(owner.heading));
  const startPos = owner.pos.clone().addScaledVector(dir, 5.4);
  group.position.set(startPos.x, startPos.y + 1.4, startPos.z);
  group.rotation.y = owner.heading;
  scene.add(group);
  rockets.push({ mesh: group, flame, pos: startPos, dir, ownerId: owner.id, speed: 112, life: 6 });
}

function triggerLightning(owner) {
  const flash = document.getElementById('lightning-flash');
  if (flash) {
    flash.classList.add('is-on');
    setTimeout(() => flash.classList.remove('is-on'), 120);
  }
  playKartSfx('aviso.mp3', 0.65);
  playKartSfx('Explosion.mp3', 0.45);
  racers.forEach((r) => {
    if (r.id === owner.id) return;
    if (r.starTimer > 0) return;
    r.shrinkTimer = 7.0;
    r.speed *= 0.65;
  });
  showKartAlert(
    owner.isPlayer
      ? '⚡ ¡RAYO ACTIVADO! TODOS LOS RIVALES ENCOGIDOS'
      : `⚡ ¡${owner.name.toUpperCase()} LANZÓ UN RAYO! ERES PEQUEÑO POR 7s`,
    3.2,
    '#fde047'
  );
}

function fireHomingCat(owner) {
  // Lock onto the racer directly ahead of owner
  const sorted = [...racers].sort((a, b) => getRaceProgress(b) - getRaceProgress(a));
  const idx = sorted.findIndex((r) => r.id === owner.id);
  let target = idx > 0 ? sorted[idx - 1] : sorted.find((r) => r.id !== owner.id);
  if (!target) return;

  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.0, 1.8),
    new THREE.MeshLambertMaterial({ color: '#f97316' })
  );
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.05, 1.1),
    new THREE.MeshLambertMaterial({ color: '#fb923c' })
  );
  head.position.set(0, 0.55, 0.9);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4), new THREE.MeshLambertMaterial({ color: '#ea580c' }));
  earL.position.set(-0.4, 1.25, 0.9);
  const earR = earL.clone();
  earR.position.x = 0.4;
  group.add(body, head, earL, earR);

  const dir = new THREE.Vector3(Math.sin(owner.heading), 0, Math.cos(owner.heading));
  const startPos = owner.pos.clone().addScaledVector(dir, 4.5);
  group.position.set(startPos.x, startPos.y + 1.4, startPos.z);
  scene.add(group);
  homingCats.push({ mesh: group, pos: startPos, ownerId: owner.id, targetId: target.id, speed: 92, life: 9 });
  if (owner.isPlayer) {
    showKartAlert(`🐱 ¡GATO LANZADO CONTRA ${target.name.toUpperCase()}!`, 2.2, '#fb923c');
  }
}

/* ================= LAP 3+ OBSTACLES (CONES, WRECKING BALLS, CROSSING DUCKS) ================= */
function getTrackFrameAt(idx) {
  const i = ((idx % TRACK_SAMPLES) + TRACK_SAMPLES) % TRACK_SAMPLES;
  const p = trackPts[i];
  const next = trackPts[(i + 1) % TRACK_SAMPLES];
  const tangent = next.clone().sub(p).setY(0).normalize();
  const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
  return { pos: p, tangent, right };
}

function clearLap3Obstacles() {
  coneBarriers.forEach((c) => scene.remove(c.mesh));
  coneBarriers.length = 0;
  wreckingBalls.forEach((w) => scene.remove(w.root));
  wreckingBalls.length = 0;
  crossingDucks.forEach((d) => scene.remove(d.mesh));
  crossingDucks.length = 0;
  lap3ObstaclesActive = false;
}

function spawnLap3Obstacles() {
  if (lap3ObstaclesActive) return;
  lap3ObstaclesActive = true;
  showKartAlert('⚠️ ¡VUELTA 3! OBSTÁCULOS ACTIVOS: CONOS, BOLAS DE DEMOLICIÓN Y PATITOS', 4.0, '#ff6b81');
  playKartSfx('aviso.mp3', 0.65);

  // 1) Traffic Cones blocking half of the road at 3 sections
  const coneSpots = [
    { idx: 85, side: -1 },
    { idx: 195, side: 1 },
    { idx: 305, side: -1 }
  ];
  coneSpots.forEach(({ idx, side }) => {
    const { pos, right } = getTrackFrameAt(idx);
    for (let k = 0; k < 5; k++) {
      const lateral = side * (2.2 + k * 2.3);
      const cPos = pos.clone().addScaledVector(right, lateral);
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.25, 1.7), new THREE.MeshLambertMaterial({ color: '#ea580c' }));
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 8), new THREE.MeshLambertMaterial({ color: '#f97316' }));
      cone.position.y = 1.1;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.45, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      stripe.position.y = 1.25;
      g.add(base, cone, stripe);
      g.position.set(cPos.x, cPos.y + 0.15, cPos.z);
      scene.add(g);
      coneBarriers.push({ mesh: g, pos: cPos, radius: 1.85 });
    }
  });

  // 2) Giant Swinging Wrecking Balls at 2 sections
  [135, 255].forEach((idx, bIdx) => {
    const { pos, tangent, right } = getTrackFrameAt(idx);
    const root = new THREE.Group();
    root.position.copy(pos);
    const yaw = Math.atan2(tangent.x, tangent.z);
    root.rotation.y = yaw;

    // Steel overhead gantry arch
    const postMat = new THREE.MeshLambertMaterial({ color: '#334155' });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 15, 1.4), postMat);
    postL.position.set(-ROAD_HALF_WIDTH - 1.2, 7.5, 0);
    const postR = postL.clone();
    postR.position.x = ROAD_HALF_WIDTH + 1.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry((ROAD_HALF_WIDTH + 1.8) * 2, 1.4, 1.6), new THREE.MeshLambertMaterial({ color: '#eab308' }));
    beam.position.set(0, 14.8, 0);

    // Pivot & swinging chain + iron ball
    const pivot = new THREE.Group();
    pivot.position.set(0, 14.2, 0);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 11.2, 6), new THREE.MeshLambertMaterial({ color: '#94a3b8' }));
    chain.position.y = -5.6;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), new THREE.MeshLambertMaterial({ color: '#1e293b' }));
    ball.position.y = -11.4;
    const dangerBand = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.22, 6, 16), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    dangerBand.position.y = -11.4;
    dangerBand.rotation.x = Math.PI / 2;

    pivot.add(chain, ball, dangerBand);
    root.add(postL, postR, beam, pivot);
    scene.add(root);

    wreckingBalls.push({
      root,
      pivot,
      ball,
      basePos: pos.clone(),
      right: right.clone(),
      phase: bIdx * Math.PI,
      worldPos: new THREE.Vector3()
    });
  });

  // 3) Cute Crossing Ducklings waddling across the road at 3 sections
  [55, 165, 280].forEach((idx, dIdx) => {
    const { pos, right } = getTrackFrameAt(idx);
    for (let k = 0; k < 2; k++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.9), new THREE.MeshLambertMaterial({ color: '#facc15' }));
      body.position.y = 0.7;
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), new THREE.MeshLambertMaterial({ color: '#fde047' }));
      head.position.set(0, 1.55, 0.55);
      const beak = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.65), new THREE.MeshLambertMaterial({ color: '#f97316' }));
      beak.position.set(0, 1.45, 1.2);
      g.add(body, head, beak);
      scene.add(g);
      crossingDucks.push({
        mesh: g,
        basePos: pos.clone(),
        right: right.clone(),
        phase: dIdx * 2.1 + k * 0.65,
        speed: 0.95 + dIdx * 0.12,
        worldPos: new THREE.Vector3()
      });
    }
  });
}

/* ================= INPUT STATE ================= */
const keys = { up: false, down: false, left: false, right: false, drift: false, item: false };
const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') keys.drift = true;
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') keys.item = true;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') keys.drift = false;
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') keys.item = false;
});

function bindTouch(id, prop) {
  const el = document.getElementById(id);
  if (!el) return;
  const on = (e) => { e.preventDefault(); keys[prop] = true; el.classList.add('is-pressed'); };
  const off = (e) => { e.preventDefault(); keys[prop] = false; el.classList.remove('is-pressed'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
}
bindTouch('touch-left', 'left');
bindTouch('touch-right', 'right');
bindTouch('touch-drift', 'drift');
bindTouch('touch-item', 'item');

/* ================= MULTIPLAYER (SUPABASE REALTIME) ================= */
const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
const myClientId = 'r_' + Math.random().toString(36).slice(2, 9);
let myUsername = 'Piloto HQT';
let selectedKartId = 'corolla';
let mpChannel = null;
let mpRoomCode = '';
let mpIsHost = false;
const mpPeers = new Map(); // clientId -> { name, kartId, state }

function renderMpRoster() {
  const box = document.getElementById('mp-roster');
  if (!box) return;
  const list = [{ name: `${myUsername} (Tú)`, kartId: selectedKartId }, ...[...mpPeers.values()]];
  box.innerHTML = list.map((p) => `<span class="mp-player-chip">🏁 ${p.name} · ${p.kartId.toUpperCase()}</span>`).join('');
}

function joinMpRoom(code, asHost) {
  if (!sb) {
    document.getElementById('mp-status').textContent = 'Supabase no disponible para multijugador.';
    return;
  }
  if (mpChannel) { try { sb.removeChannel(mpChannel); } catch { /* ignore */ } }
  mpPeers.clear();
  mpRoomCode = code.toUpperCase();
  mpIsHost = asHost;

  mpChannel = sb.channel(`hqt-kart-${mpRoomCode}`, { config: { broadcast: { self: false } } });
  mpChannel
    .on('broadcast', { event: 'hello' }, ({ payload }) => {
      if (!payload || payload.clientId === myClientId) return;
      mpPeers.set(payload.clientId, { name: payload.name, kartId: payload.kartId, state: null });
      renderMpRoster();
      // Reply so new joiner sees us
      mpChannel.send({ type: 'broadcast', event: 'roster', payload: { clientId: myClientId, name: myUsername, kartId: selectedKartId } });
    })
    .on('broadcast', { event: 'roster' }, ({ payload }) => {
      if (!payload || payload.clientId === myClientId) return;
      mpPeers.set(payload.clientId, { name: payload.name, kartId: payload.kartId, state: null });
      renderMpRoster();
    })
    .on('broadcast', { event: 'start_race' }, ({ payload }) => {
      if (payload && Array.isArray(payload.grid)) {
        if (payload.trackId) loadTrackWorld(payload.trackId);
        beginRace(payload.grid);
      }
    })
    .on('broadcast', { event: 'kart_state' }, ({ payload }) => {
      if (!payload || payload.clientId === myClientId) return;
      const peer = mpPeers.get(payload.clientId);
      if (peer) peer.state = payload;
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        document.getElementById('mp-status').textContent = `SALA ${mpRoomCode} CONECTADA · Comparte el código con tus amigos.`;
        document.getElementById('btn-mp-launch').hidden = !mpIsHost;
        renderMpRoster();
        mpChannel.send({ type: 'broadcast', event: 'hello', payload: { clientId: myClientId, name: myUsername, kartId: selectedKartId } });
      }
    });
}

/* ================= RACE LIFECYCLE ================= */
let raceState = 'menu'; // menu | countdown | racing | finished
let raceClock = 0;
let myRacer = null;
let lastSyncTime = 0;

function clearRaceEntities() {
  racers.forEach((r) => scene.remove(r.group));
  racers.length = 0;
  bombs.forEach((b) => scene.remove(b.mesh));
  bombs.length = 0;
  rockets.forEach((s) => scene.remove(s.mesh));
  rockets.length = 0;
  homingCats.forEach((c) => scene.remove(c.mesh));
  homingCats.length = 0;
  clearLap3Obstacles();
  explosionParticles.forEach((ep) => scene.remove(ep.mesh));
  explosionParticles.length = 0;
  cameraShakeTimer = 0;
  alertBannerTimer = 0;
  const alEl = document.getElementById('kart-event-alert');
  if (alEl) alEl.hidden = true;
  itemBoxes.forEach((ib) => { ib.active = true; ib.respawn = 0; ib.mesh.visible = true; });
}

function buildSoloGrid() {
  const grid = [{ id: myClientId, name: myUsername, kartId: selectedKartId, isHuman: true }];
  const others = KART_ROSTER.filter((k) => k.id !== selectedKartId);
  others.forEach((k, idx) => {
    grid.push({ id: `bot_${idx}`, name: k.name, kartId: k.id, isHuman: false });
  });
  return grid;
}

function buildMpGrid() {
  const grid = [{ id: myClientId, name: myUsername, kartId: selectedKartId, isHuman: true }];
  mpPeers.forEach((peer, cid) => {
    grid.push({ id: cid, name: peer.name, kartId: peer.kartId, isHuman: true });
  });
  const usedIds = new Set(grid.map((g) => g.kartId));
  let botNum = 0;
  for (const k of KART_ROSTER) {
    if (grid.length >= 7) break;
    if (!usedIds.has(k.id)) {
      grid.push({ id: `bot_${botNum++}`, name: k.name, kartId: k.id, isHuman: false });
    }
  }
  return grid;
}

function beginRace(grid) {
  clearRaceEntities();
  document.getElementById('menu-overlay').hidden = true;
  document.getElementById('podium-overlay').hidden = true;
  document.getElementById('kart-hud').hidden = false;
  document.getElementById('mobile-controls').classList.add('is-racing');

  grid.forEach((entry, idx) => {
    const isMe = entry.id === myClientId;
    const isRemote = entry.isHuman && !isMe;
    const r = createKartEntity({
      id: entry.id,
      name: entry.name,
      kartId: entry.kartId,
      isPlayer: isMe,
      isRemote,
      remoteId: isRemote ? entry.id : null,
      gridSlot: idx
    });
    racers.push(r);
    if (isMe) myRacer = r;
  });

  raceState = 'countdown';
  raceClock = 0;
  const cdEl = document.getElementById('countdown-banner');
  cdEl.hidden = false;
  let step = 3;
  cdEl.textContent = '3';
  playKartSfx('seleccion.mp3', 0.5);

  const cdTimer = setInterval(() => {
    step -= 1;
    if (step > 0) {
      cdEl.textContent = String(step);
      playKartSfx('seleccion.mp3', 0.5);
    } else if (step === 0) {
      cdEl.textContent = 'GO!';
      cdEl.style.color = '#4dff88';
      raceState = 'racing';
      playKartSfx('aviso.mp3', 0.65);
      startRaceMusic();
    } else {
      clearInterval(cdTimer);
      cdEl.hidden = true;
      cdEl.style.color = '#ffd65a';
    }
  }, 950);
}

function useItem(r) {
  if (!r.item) return;
  const item = r.item;
  r.item = null;
  if (item === 'mushroom') {
    r.boostTimer = 1.65;
    if (r.isPlayer) playKartSfx('jump.mp3', 0.45);
  } else if (item === 'star') {
    r.starTimer = 5.0;
    r.boostTimer = 5.0;
    if (r.isPlayer) playKartSfx('jump.mp3', 0.5);
  } else if (item === 'bomb') {
    const back = r.pos.clone().addScaledVector(new THREE.Vector3(Math.sin(r.heading), 0, Math.cos(r.heading)), -5.2);
    dropBomb(back);
    if (r.isPlayer) playKartSfx('seleccion.mp3', 0.45);
  } else if (item === 'rocket') {
    fireRocket(r);
    if (r.isPlayer) playKartSfx('jump.mp3', 0.5);
  } else if (item === 'lightning') {
    triggerLightning(r);
  } else if (item === 'cat') {
    fireHomingCat(r);
    if (r.isPlayer) playKartSfx('seleccion.mp3', 0.5);
  }
}

function getRaceProgress(r) {
  return (r.lap - 1) * TRACK_SAMPLES + r.trackIdx;
}

function finishRace() {
  if (raceState === 'finished') return;
  raceState = 'finished';
  stopRaceMusic();
  document.getElementById('mobile-controls').classList.remove('is-racing');

  const sorted = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return getRaceProgress(b) - getRaceProgress(a);
  });

  const myRank = sorted.findIndex((r) => r.isPlayer) + 1;
  const ptsTable = [100, 75, 55, 40, 30, 20, 10];
  const earned = ptsTable[Math.min(ptsTable.length - 1, Math.max(0, myRank - 1))];

  document.getElementById('podium-title').textContent = myRank === 1 ? '🏆 ¡1° LUGAR! CAMPEÓN' : `🏁 TERMINASTE EN ${myRank}° LUGAR`;
  document.getElementById('podium-pts').textContent = `+${earned} PTS`;
  document.getElementById('podium-list').innerHTML = sorted.map((r, i) => `
    <div class="podium-row ${r.isPlayer ? 'is-me' : ''}">
      <span><strong>${i + 1}°</strong> · ${r.name} (${r.spec.name})</span>
      <span style="color:#ffd65a; font-weight:700;">${r.finished ? r.finishTime.toFixed(1) + 's' : 'Vuelta ' + r.lap}</span>
    </div>
  `).join('');

  document.getElementById('podium-overlay').hidden = false;
  playKartSfx(myRank <= 3 ? 'Win_2.mp3' : 'Error.mp3', 0.55);

  if (window.HQTGameShell && typeof window.HQTGameShell.saveScore === 'function') {
    window.HQTGameShell.saveScore('hqt_kart', earned).then((res) => {
      if (res && res.earned > 0) {
        const ptsEl = document.getElementById('podium-pts');
        if (ptsEl) {
          ptsEl.textContent = res.multiplier > 1
            ? `+${res.earned} PTS GUARDADOS (⚡ ×${res.multiplier.toFixed(2)} M.P.C.)`
            : `+${res.earned} PTS GUARDADOS`;
        }
      }
    }).catch(() => {});
  }
}

/* ================= UPDATE LOOP ================= */
function updateRacerPhysics(r, dt) {
  if (r.isRemote) {
    const peer = mpPeers.get(r.remoteId);
    if (peer && peer.state) {
      const st = peer.state;
      r.pos.lerp(new THREE.Vector3(st.x, st.y, st.z), Math.min(1, dt * 12));
      r.heading = st.heading;
      r.pose = st.pose || 'straight';
      r.lap = st.lap || 1;
      r.trackIdx = st.trackIdx || r.trackIdx;
    }
    return;
  }

  if (r.shrinkTimer > 0) r.shrinkTimer = Math.max(0, r.shrinkTimer - dt);
  if (r.obstacleGraceTimer > 0) r.obstacleGraceTimer = Math.max(0, r.obstacleGraceTimer - dt);

  // 1) Knocked off map by Wrecking Ball -> 3s flight + respawn a bit behind the obstacle
  if (r.offMapTimer > 0) {
    r.offMapTimer -= dt;
    r.pos.addScaledVector(r.offMapVel, dt);
    r.offMapVel.y -= 26 * dt;
    r.pose = 'crash';
    if (r.offMapTimer <= 0) {
      const safeIdx = (r.trackIdx - 8 + TRACK_SAMPLES) % TRACK_SAMPLES;
      r.trackIdx = safeIdx;
      const roadPt = trackPts[safeIdx];
      const nextPt = trackPts[(safeIdx + 1) % TRACK_SAMPLES];
      r.pos.copy(roadPt);
      r.heading = Math.atan2(nextPt.x - roadPt.x, nextPt.z - roadPt.z);
      r.speed = 0;
      r.offMapVel.set(0, 0, 0);
      r.obstacleGraceTimer = 2.2;
      if (r.isPlayer) showKartAlert('✅ REINCORPORADO UN POCO ATRÁS · ¡AHORA PASA!', 2.0, '#4dff88');
    }
    return;
  }

  // 2) Duckling penalty (5s completely still, then brief grace so you never loop)
  if (r.duckPenaltyTimer > 0) {
    r.duckPenaltyTimer = Math.max(0, r.duckPenaltyTimer - dt);
    r.speed = 0;
    r.pose = 'straight';
    if (r.duckPenaltyTimer <= 0) {
      r.obstacleGraceTimer = 2.5;
    }
    return;
  }

  // 3) Homing Cat attack stun (2s immobile)
  if (r.catStunTimer > 0) {
    r.catStunTimer = Math.max(0, r.catStunTimer - dt);
    r.speed = 0;
    r.pose = 'crash';
    return;
  }

  if (r.spinTimer > 0) {
    r.spinTimer -= dt;
    r.speed *= Math.pow(0.25, dt);
    r.pose = 'crash';
  } else {
    let accelIn = 0;
    let steerIn = 0;
    let driftHeld = false;

    if (r.isPlayer) {
      accelIn = (keys.up || isCoarsePointer) ? 1 : (keys.down ? -0.6 : 0);
      steerIn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
      driftHeld = keys.drift;
      if (keys.item) {
        keys.item = false;
        useItem(r);
      }
    } else {
      // AI Bot navigation along spline
      const lookAheadIdx = (r.trackIdx + 10) % TRACK_SAMPLES;
      const targetPt = trackPts[lookAheadIdx].clone().addScaledVector(trackRights[lookAheadIdx], r.aiLane);
      const desiredHeading = Math.atan2(targetPt.x - r.pos.x, targetPt.z - r.pos.z);
      let diff = desiredHeading - r.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steerIn = Math.max(-1, Math.min(1, diff * 2.4));
      accelIn = 1;
      if (r.item && Math.random() < dt * 0.45) useItem(r);
    }

    // Drift & Mini-Turbo
    if (driftHeld && Math.abs(steerIn) > 0.2 && r.speed > 26) {
      if (!r.drifting) { r.drifting = true; r.driftDir = Math.sign(steerIn); r.driftCharge = 0; }
      r.driftCharge += dt;
      steerIn = r.driftDir * 1.25 + steerIn * 0.35;
    } else if (r.drifting) {
      if (r.driftCharge >= 0.85) {
        r.boostTimer = Math.max(r.boostTimer, r.driftCharge > 1.6 ? 1.35 : 0.85);
        if (r.isPlayer) playKartSfx('aviso.mp3', 0.4);
      }
      r.drifting = false;
      r.driftCharge = 0;
    }

    const boostMult = (r.boostTimer > 0 || r.starTimer > 0) ? 1.38 : 1.0;
    if (r.boostTimer > 0) r.boostTimer -= dt;
    if (r.starTimer > 0) r.starTimer -= dt;

    const proj = findClosestTrackIndex(r.pos, r.trackIdx);
    const offRoad = proj.dist > ROAD_HALF_WIDTH + 0.8;
    const offRoadMult = (offRoad && r.starTimer <= 0 && r.boostTimer <= 0) ? 0.62 : 1.0;

    // Gentle rubber-banding for AI bots so races stay exciting
    let aiMult = r.isPlayer ? 1.0 : r.aiSpeedFactor;
    if (!r.isPlayer && myRacer) {
      const gap = getRaceProgress(myRacer) - getRaceProgress(r);
      if (gap > 35) aiMult *= 1.12;
      else if (gap < -45) aiMult *= 0.88;
    }

    const shrinkMult = r.shrinkTimer > 0 ? 0.68 : 1.0;
    const maxSpd = r.spec.maxSpd * boostMult * offRoadMult * aiMult * shrinkMult;
    if (accelIn > 0) {
      r.speed = Math.min(maxSpd, r.speed + r.spec.accel * boostMult * dt);
    } else if (accelIn < 0) {
      r.speed = Math.max(-16, r.speed - 45 * dt);
    } else {
      r.speed *= Math.pow(0.45, dt);
    }

    const turnRate = r.spec.turn * (0.45 + 0.55 * Math.min(1, Math.abs(r.speed) / 30));
    r.heading += steerIn * turnRate * dt * (r.speed >= -0.5 ? 1 : -1);

    r.pos.x += Math.sin(r.heading) * r.speed * dt;
    r.pos.z += Math.cos(r.heading) * r.speed * dt;

    // Keep inside outer world boundary & snap Y smoothly to road height
    const afterProj = findClosestTrackIndex(r.pos, r.trackIdx);
    const roadPt = trackPts[afterProj.idx];
    if (afterProj.dist > ROAD_HALF_WIDTH + 14) {
      const pull = roadPt.clone().sub(r.pos).setY(0).normalize();
      r.pos.addScaledVector(pull, afterProj.dist - (ROAD_HALF_WIDTH + 14));
      r.speed *= 0.78;
    }
    r.pos.y += (roadPt.y - r.pos.y) * Math.min(1, dt * 14);

    // Lap & checkpoint progression
    const prevIdx = r.trackIdx;
    r.trackIdx = afterProj.idx;
    if (r.trackIdx > TRACK_SAMPLES * 0.4 && r.trackIdx < TRACK_SAMPLES * 0.7) {
      r.maxCheckpoint = Math.max(r.maxCheckpoint, 1);
    }
    if (prevIdx > TRACK_SAMPLES * 0.82 && r.trackIdx < TRACK_SAMPLES * 0.18 && r.maxCheckpoint >= 1) {
      r.lap += 1;
      r.maxCheckpoint = 0;
      if (r.lap >= 3 && !lap3ObstaclesActive) {
        spawnLap3Obstacles();
      }
      if (r.lap > TOTAL_LAPS && !r.finished) {
        r.finished = true;
        r.finishTime = raceClock;
        if (r.isPlayer) finishRace();
      }
    }

    r.pose = steerIn > 0.22 ? 'left' : (steerIn < -0.22 ? 'right' : 'straight');
  }

  // Boost pad collision
  for (const bp of boostPads) {
    if (r.pos.distanceTo(bp.pos) < bp.radius) {
      r.boostTimer = Math.max(r.boostTimer, 1.35);
      if (r.isPlayer) playKartSfx('seleccion.mp3', 0.45);
    }
  }

  // Item box collision
  for (const ib of itemBoxes) {
    if (ib.active && r.pos.distanceTo(ib.pos) < 3.4) {
      ib.active = false;
      ib.respawn = 5.0;
      ib.mesh.visible = false;
      if (!r.item) {
        const pool = ['mushroom', 'bomb', 'rocket', 'star', 'lightning', 'cat'];
        r.item = pool[Math.floor(Math.random() * pool.length)];
        if (r.isPlayer) playKartSfx('jump.mp3', 0.62);
      }
    }
  }
}

/* ================= MINIMAP RENDERER ================= */
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;

function renderMinimap() {
  if (!miniCtx) return;
  const w = miniCanvas.width;
  const h = miniCanvas.height;
  miniCtx.clearRect(0, 0, w, h);

  const spanX = Math.max(1, mapBounds.maxX - mapBounds.minX);
  const spanZ = Math.max(1, mapBounds.maxZ - mapBounds.minZ);
  const mapX = (x) => ((x - mapBounds.minX) / spanX) * (w - 24) + 12;
  const mapY = (z) => ((z - mapBounds.minZ) / spanZ) * (h - 24) + 12;

  miniCtx.strokeStyle = 'rgba(255,255,255,0.45)';
  miniCtx.lineWidth = 7;
  miniCtx.beginPath();
  trackPts.forEach((p, i) => {
    const mx = mapX(p.x);
    const my = mapY(p.z);
    if (i === 0) miniCtx.moveTo(mx, my);
    else miniCtx.lineTo(mx, my);
  });
  miniCtx.closePath();
  miniCtx.stroke();

  racers.forEach((r) => {
    miniCtx.fillStyle = r.isPlayer ? '#ffd65a' : r.color;
    miniCtx.beginPath();
    miniCtx.arc(mapX(r.pos.x), mapY(r.pos.z), r.isPlayer ? 5.5 : 3.5, 0, Math.PI * 2);
    miniCtx.fill();
    if (r.isPlayer) {
      miniCtx.strokeStyle = '#000';
      miniCtx.lineWidth = 1.5;
      miniCtx.stroke();
    }
  });
}

/* ================= MAIN RENDER LOOP ================= */
const clock = new THREE.Clock();
const ITEM_ICONS = { mushroom: '🍄', bomb: '💣', rocket: '🚀', star: '⭐', lightning: '⚡', cat: '🐱' };
const ITEM_NAMES = { mushroom: 'TURBO', bomb: 'BOMBA', rocket: 'COHETE', star: 'ESTRELLA', lightning: 'RAYO', cat: 'GATO' };

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Spin item boxes
  itemBoxes.forEach((ib) => {
    if (ib.active) {
      ib.mesh.rotation.y += dt * 2.2;
      ib.mesh.rotation.x += dt * 1.1;
    } else {
      ib.respawn -= dt;
      if (ib.respawn <= 0) { ib.active = true; ib.mesh.visible = true; }
    }
  });

  if (alertBannerTimer > 0) {
    alertBannerTimer -= dt;
    if (alertBannerTimer <= 0) {
      const alEl = document.getElementById('kart-event-alert');
      if (alEl) alEl.hidden = true;
    }
  }

  if (raceState === 'racing') {
    raceClock += dt;
    racers.forEach((r) => updateRacerPhysics(r, dt));

    // Update Bombs (replaced Banana) & check collisions
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      b.life -= dt;
      if (b.spark) b.spark.scale.setScalar(0.85 + Math.sin(raceClock * 16 + i) * 0.35);
      let hit = false;
      for (const r of racers) {
        if (r.offMapTimer <= 0 && r.starTimer <= 0 && r.spinTimer <= 0 && r.pos.distanceTo(b.pos) < 3.1) {
          r.spinTimer = 1.5;
          hit = true;
          spawnCrashExplosion(r.pos, r.isPlayer);
          break;
        }
      }
      if (hit || b.life <= 0) {
        scene.remove(b.mesh);
        bombs.splice(i, 1);
      }
    }

    // Update Rockets (replaced Shell) & check collisions
    for (let i = rockets.length - 1; i >= 0; i--) {
      const s = rockets[i];
      s.life -= dt;
      s.pos.addScaledVector(s.dir, s.speed * dt);
      s.mesh.position.set(s.pos.x, s.pos.y + 1.4, s.pos.z);
      if (s.flame) s.flame.scale.setScalar(0.8 + Math.random() * 0.5);
      let hit = false;
      for (const r of racers) {
        if (r.id !== s.ownerId && r.offMapTimer <= 0 && r.starTimer <= 0 && r.spinTimer <= 0 && r.pos.distanceTo(s.pos) < 3.5) {
          r.spinTimer = 1.7;
          hit = true;
          spawnCrashExplosion(r.pos, r.isPlayer);
          break;
        }
      }
      if (hit || s.life <= 0) {
        scene.remove(s.mesh);
        rockets.splice(i, 1);
      }
    }

    // Update Homing Cats (locks onto racer ahead & freezes them for 2s)
    for (let i = homingCats.length - 1; i >= 0; i--) {
      const c = homingCats[i];
      c.life -= dt;
      const target = racers.find((r) => r.id === c.targetId);
      let hit = false;
      if (target && target.offMapTimer <= 0) {
        const toTarget = target.pos.clone().sub(c.pos);
        toTarget.y = 0;
        const dist = toTarget.length();
        if (dist < 3.4) {
          if (target.starTimer <= 0) {
            target.catStunTimer = 2.0;
            target.speed = 0;
            spawnCrashExplosion(target.pos, target.isPlayer);
            if (target.isPlayer) {
              showKartAlert('🐱 ¡UN GATO TE ATACÓ! INMOVILIZADO POR 2s', 2.2, '#fb923c');
              playKartSfx('Error.mp3', 0.6);
            }
          }
          hit = true;
        } else {
          toTarget.normalize();
          c.pos.addScaledVector(toTarget, c.speed * dt);
          c.pos.y = target.pos.y + 1.3 + Math.abs(Math.sin(raceClock * 14 + i)) * 0.9;
          c.mesh.position.copy(c.pos);
          c.mesh.rotation.y = Math.atan2(toTarget.x, toTarget.z);
        }
      }
      if (hit || c.life <= 0 || !target) {
        scene.remove(c.mesh);
        homingCats.splice(i, 1);
      }
    }

    // Update Lap 3+ Obstacles (Traffic Cones, Wrecking Balls, Crossing Ducks)
    if (lap3ObstaclesActive) {
      // A. Traffic Cones: solid barrier pushing karts out
      for (const cone of coneBarriers) {
        for (const r of racers) {
          if (r.offMapTimer > 0) continue;
          const dx = r.pos.x - cone.pos.x;
          const dz = r.pos.z - cone.pos.z;
          const dist = Math.hypot(dx, dz);
          const minDist = cone.radius + 1.4;
          if (dist < minDist && dist > 0.001) {
            const push = minDist - dist;
            r.pos.x += (dx / dist) * push;
            r.pos.z += (dz / dist) * push;
            r.speed *= 0.45;
            if (r.isPlayer) playKartSfx('Error.mp3', 0.3);
          }
        }
      }

      // B. Swinging Wrecking Balls: knocks kart off the map for 3s
      for (const wb of wreckingBalls) {
        const swingAngle = Math.sin(raceClock * 2.1 + wb.phase) * 0.72;
        wb.pivot.rotation.z = swingAngle;
        wb.ball.getWorldPosition(wb.worldPos);
        for (const r of racers) {
          if (r.offMapTimer > 0 || r.starTimer > 0 || r.obstacleGraceTimer > 0) continue;
          const d = Math.hypot(r.pos.x - wb.worldPos.x, r.pos.z - wb.worldPos.z);
          if (d < 3.6 && Math.abs(r.pos.y - wb.worldPos.y) < 4.5) {
            r.offMapTimer = 3.0;
            const knockDir = wb.right.clone().multiplyScalar(Math.cos(raceClock * 2.1 + wb.phase) >= 0 ? 1 : -1);
            r.offMapVel.set(knockDir.x * 36, 26, knockDir.z * 36);
            spawnCrashExplosion(r.pos, r.isPlayer);
            if (r.isPlayer) {
              showKartAlert('💥 ¡BOLA DE DEMOLICIÓN! SACADO DEL MAPA (3s)', 3.0, '#ff4757');
            }
          }
        }
      }

      // C. Crossing Ducklings: stepping on one pushes kart slightly back + freezes for 5s!
      for (const duck of crossingDucks) {
        const lat = Math.sin(raceClock * duck.speed + duck.phase) * (ROAD_HALF_WIDTH - 1.6);
        const dirSign = Math.cos(raceClock * duck.speed + duck.phase) >= 0 ? 1 : -1;
        duck.worldPos.copy(duck.basePos).addScaledVector(duck.right, lat);
        duck.mesh.position.set(duck.worldPos.x, duck.worldPos.y + Math.abs(Math.sin(raceClock * 10 + duck.phase)) * 0.35, duck.worldPos.z);
        duck.mesh.rotation.y = Math.atan2(duck.right.x * dirSign, duck.right.z * dirSign);

        for (const r of racers) {
          if (r.offMapTimer > 0 || r.starTimer > 0 || r.duckPenaltyTimer > 0 || r.obstacleGraceTimer > 0) continue;
          const d = Math.hypot(r.pos.x - duck.worldPos.x, r.pos.z - duck.worldPos.z);
          if (d < 2.6) {
            r.duckPenaltyTimer = 5.0;
            r.speed = 0;
            // Push kart a bit backward behind the duck crossing so it never loops
            const backIdx = (r.trackIdx - 6 + TRACK_SAMPLES) % TRACK_SAMPLES;
            r.trackIdx = backIdx;
            const backPt = trackPts[backIdx];
            const nextPt = trackPts[(backIdx + 1) % TRACK_SAMPLES];
            r.pos.copy(backPt);
            r.heading = Math.atan2(nextPt.x - backPt.x, nextPt.z - backPt.z);
            if (r.isPlayer) {
              playKartSfx('Error.mp3', 0.65);
              showKartAlert('🦆 ¡PISASTE UN PATITO! RETROCEDES Y ESPERAS 5s', 4.8, '#facc15');
            }
          }
        }
      }
    }

    // Update 3D crash explosion particles
    for (let i = explosionParticles.length - 1; i >= 0; i--) {
      const ep = explosionParticles[i];
      ep.life -= dt;
      ep.vy -= 28 * dt;
      ep.mesh.position.x += ep.vx * dt;
      ep.mesh.position.y += ep.vy * dt;
      ep.mesh.position.z += ep.vz * dt;
      ep.mesh.rotation.x += dt * 7;
      ep.mesh.rotation.y += dt * 9;
      ep.mesh.material.opacity = Math.max(0, ep.life / ep.maxLife);
      if (ep.life <= 0) {
        scene.remove(ep.mesh);
        explosionParticles.splice(i, 1);
      }
    }

    // Broadcast player state in Multiplayer (20Hz)
    if (mpChannel && myRacer && performance.now() - lastSyncTime > 50) {
      lastSyncTime = performance.now();
      mpChannel.send({
        type: 'broadcast',
        event: 'kart_state',
        payload: {
          clientId: myClientId,
          x: myRacer.pos.x,
          y: myRacer.pos.y,
          z: myRacer.pos.z,
          heading: myRacer.heading,
          pose: myRacer.pose,
          lap: myRacer.lap,
          trackIdx: myRacer.trackIdx
        }
      });
    }
  }

  // Sync visual sprites & HUD
  racers.forEach((r) => {
    r.group.position.copy(r.pos);
    const tex = kartPoseTextures[r.kartId] && kartPoseTextures[r.kartId][r.pose];
    if (tex && r.sprite.material.map !== tex) {
      r.sprite.material.map = tex;
      r.sprite.material.needsUpdate = true;
    }
    if (r.baseSpriteScale) {
      const sMult = r.shrinkTimer > 0 ? 0.52 : 1.0;
      r.sprite.scale.set(r.baseSpriteScale.x * sMult, r.baseSpriteScale.y * sMult, 1);
      r.sprite.position.y = r.shrinkTimer > 0 ? 1.55 : 2.9;
    }
    if (r.starTimer > 0) {
      r.sprite.material.color.setHSL((performance.now() * 0.002) % 1, 0.85, 0.72);
    } else if (r.duckPenaltyTimer > 0 || r.catStunTimer > 0) {
      r.sprite.material.color.setHex(Math.floor(performance.now() / 120) % 2 ? 0xff7b7b : 0xffffff);
    } else {
      r.sprite.material.color.setHex(0xffffff);
    }
  });

  if (myRacer) {
    // Chase camera smoothly behind kart
    const camBack = 14.5;
    const camHeight = 6.2;
    const desiredCam = new THREE.Vector3(
      myRacer.pos.x - Math.sin(myRacer.heading) * camBack,
      myRacer.pos.y + camHeight,
      myRacer.pos.z - Math.cos(myRacer.heading) * camBack
    );
    camera.position.lerp(desiredCam, Math.min(1, dt * 8.5));
    if (cameraShakeTimer > 0) {
      cameraShakeTimer -= dt;
      camera.position.x += (Math.random() - 0.5) * 1.4;
      camera.position.y += (Math.random() - 0.5) * 1.1;
    }
    const lookTarget = new THREE.Vector3(
      myRacer.pos.x + Math.sin(myRacer.heading) * 14,
      myRacer.pos.y + 2.2,
      myRacer.pos.z + Math.cos(myRacer.heading) * 14
    );
    camera.lookAt(lookTarget);

    // Dynamic FOV on boost
    const targetFov = (myRacer.boostTimer > 0 || myRacer.starTimer > 0) ? 74 : 62;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();

    // Update HUD
    const sorted = [...racers].sort((a, b) => getRaceProgress(b) - getRaceProgress(a));
    const pos = sorted.indexOf(myRacer) + 1;
    document.getElementById('hud-pos').textContent = `${pos}°`;
    document.getElementById('hud-lap').textContent = `VUELTA ${Math.min(TOTAL_LAPS, myRacer.lap)}/${TOTAL_LAPS}`;
    document.getElementById('hud-speed').textContent = `${Math.round(Math.abs(myRacer.speed) * 2.4)} KM/H`;
    document.getElementById('hud-item-icon').textContent = myRacer.item ? ITEM_ICONS[myRacer.item] : '—';
    const itemNameEl = document.getElementById('hud-item-name');
    if (itemNameEl) itemNameEl.textContent = myRacer.item ? ITEM_NAMES[myRacer.item] : 'SIN OBJETO';
    const itemSlotEl = document.getElementById('hud-item-slot');
    if (itemSlotEl) itemSlotEl.classList.toggle('has-item', Boolean(myRacer.item));
    const driftEl = document.getElementById('hud-drift-bar');
    if (driftEl) {
      driftEl.classList.toggle('is-active', myRacer.drifting && myRacer.driftCharge > 0.35);
      driftEl.style.color = myRacer.driftCharge > 1.6 ? '#f97316' : (myRacer.driftCharge > 0.85 ? '#5ce1e6' : '#ffd65a');
      driftEl.textContent = myRacer.driftCharge > 1.6 ? 'SUPER TURBO!' : (myRacer.driftCharge > 0.85 ? 'MINI-TURBO LISTO!' : 'DRIFT...');
    }
    renderMinimap();
  } else {
    // Scenic orbit camera on menu
    const t = (performance.now() * 0.00004) % 1;
    const p = spline.getPointAt(t);
    const p2 = spline.getPointAt((t + 0.03) % 1);
    camera.position.set(p.x, p.y + 14, p.z);
    camera.lookAt(p2.x, p2.y + 2, p2.z);
  }

  renderer.render(scene, camera);
}

/* ================= MENU UI & BOOT ================= */
function buildRacerPicker() {
  const grid = document.getElementById('racer-grid');
  grid.innerHTML = '';
  KART_ROSTER.forEach((k) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `racer-tile ${k.id === selectedKartId ? 'is-selected' : ''}`;

    const cv = document.createElement('canvas');
    cv.width = 96; cv.height = 96;
    cv.className = 'racer-preview-canvas';
    const tex = kartPoseTextures[k.id] && kartPoseTextures[k.id].straight;
    if (tex && tex.image) {
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tex.image, 0, 0, 96, 96);
    }

    const name = document.createElement('span');
    name.className = 'racer-name';
    name.textContent = k.name;

    tile.append(cv, name);
    tile.addEventListener('click', () => {
      selectedKartId = k.id;
      playKartSfx('seleccion.mp3', 0.4);
      document.querySelectorAll('.racer-tile').forEach((el) => el.classList.remove('is-selected'));
      tile.classList.add('is-selected');
      if (mpChannel) {
        mpChannel.send({ type: 'broadcast', event: 'roster', payload: { clientId: myClientId, name: myUsername, kartId: selectedKartId } });
        renderMpRoster();
      }
    });
    grid.appendChild(tile);
  });
}

function buildTrackPicker() {
  const grid = document.getElementById('track-grid');
  if (!grid) return;
  grid.innerHTML = '';
  Object.values(TRACK_DEFS).forEach((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `track-tile ${t.id === selectedTrackId ? 'is-selected' : ''}`;
    btn.innerHTML = `<strong>${t.name}</strong><small>${t.desc}</small>`;
    btn.addEventListener('click', () => {
      playKartSfx('seleccion.mp3', 0.4);
      loadTrackWorld(t.id);
      document.querySelectorAll('.track-tile').forEach((el) => el.classList.remove('is-selected'));
      btn.classList.add('is-selected');
    });
    grid.appendChild(btn);
  });
}

async function boot() {
  if (window.HQTGameShell && typeof window.HQTGameShell.initSession === 'function') {
    await window.HQTGameShell.initSession();
  }
  if (sb) {
    const { data } = await sb.auth.getSession();
    if (data && data.session) {
      const { data: prof } = await sb.from('profiles').select('username').eq('id', data.session.user.id).maybeSingle();
      if (prof && prof.username) myUsername = prof.username;
    }
  }

  await loadAllKartSprites();
  buildRacerPicker();
  buildTrackPicker();

  document.getElementById('hud-item-slot').addEventListener('click', () => {
    if (raceState === 'racing' && myRacer) useItem(myRacer);
  });

  document.getElementById('btn-start-solo').addEventListener('click', () => {
    beginRace(buildSoloGrid());
  });
  document.getElementById('btn-toggle-mp').addEventListener('click', () => {
    const p = document.getElementById('mp-panel');
    p.hidden = !p.hidden;
  });
  document.getElementById('btn-mp-create').addEventListener('click', () => {
    const code = Math.random().toString(36).slice(2, 6).toUpperCase();
    document.getElementById('mp-room-input').value = code;
    joinMpRoom(code, true);
  });
  document.getElementById('btn-mp-join').addEventListener('click', () => {
    const code = document.getElementById('mp-room-input').value.trim().toUpperCase();
    if (code.length >= 2) joinMpRoom(code, false);
  });
  document.getElementById('btn-mp-launch').addEventListener('click', () => {
    if (!mpChannel || !mpIsHost) return;
    const grid = buildMpGrid();
    mpChannel.send({ type: 'broadcast', event: 'start_race', payload: { grid, trackId: selectedTrackId } });
    beginRace(grid);
  });
  document.getElementById('btn-race-again').addEventListener('click', () => {
    document.getElementById('podium-overlay').hidden = true;
    document.getElementById('menu-overlay').hidden = false;
    document.getElementById('kart-hud').hidden = true;
    raceState = 'menu';
    myRacer = null;
  });

  tick();
}

boot();
