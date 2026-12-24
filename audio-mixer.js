/* =========================================================
   HQT GLOBAL AUDIO MIXER (TEMAS + SONIDOS)
   Persisted across all games & secreto.html
========================================================= */
(() => {
  'use strict';
  if (window.HQTAudioMixer) return;

  const STORAGE_KEY = 'hqt_audio_mixer_v1';
  const state = {
    music: 0.75,
    sfx: 0.8,
    muted: false
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (typeof saved.music === 'number' && !Number.isNaN(saved.music)) {
      state.music = Math.max(0, Math.min(1, saved.music));
    }
    if (typeof saved.sfx === 'number' && !Number.isNaN(saved.sfx)) {
      state.sfx = Math.max(0, Math.min(1, saved.sfx));
    }
    if (typeof saved.muted === 'boolean') {
      state.muted = saved.muted;
    }
  } catch { /* ignore */ }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* ignore */ }
  }

  const trackedMedia = new Set();
  const volDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
  const nativePlay = HTMLMediaElement.prototype.play;

  function classifyChannel(el) {
    if (el._hqtChannel === 'music' || el._hqtChannel === 'sfx') return el._hqtChannel;
    const src = String(el.currentSrc || el.src || '').toLowerCase();
    if (el.tagName === 'VIDEO') return 'music';
    if (
      src.includes('sound_musics') ||
      src.includes('music') ||
      src.includes('dating_start') ||
      src.includes('home.mp3') ||
      src.includes('musica-caballeros') ||
      src.includes('mr-sandman') ||
      src.includes('vacio') ||
      src.includes('atrapado') ||
      src.includes('fnf-unbeatable') ||
      src.includes('cazador') ||
      src.includes('inst.ogg') ||
      src.includes('voices.ogg') ||
      src.endsWith('.m4a') ||
      el.loop === true
    ) {
      return 'music';
    }
    return 'sfx';
  }

  function applyMediaVolume(el) {
    if (!volDesc || !volDesc.set) return;
    const base = typeof el._hqtBaseVol === 'number' ? el._hqtBaseVol : 1;
    const channel = classifyChannel(el);
    const mult = state.muted ? 0 : (channel === 'music' ? state.music : state.sfx);
    const finalVol = Math.max(0, Math.min(1, base * mult));
    try {
      volDesc.set.call(el, finalVol);
    } catch { /* ignore */ }
  }

  function refreshAllMedia() {
    trackedMedia.forEach((el) => {
      if (el.ended && !el.loop && !document.contains(el)) {
        trackedMedia.delete(el);
        return;
      }
      applyMediaVolume(el);
    });
    document.querySelectorAll('audio, video').forEach((el) => {
      trackedMedia.add(el);
      applyMediaVolume(el);
    });
  }

  if (volDesc && volDesc.get && volDesc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
      configurable: true,
      enumerable: true,
      get() {
        return typeof this._hqtBaseVol === 'number' ? this._hqtBaseVol : volDesc.get.call(this);
      },
      set(val) {
        const clamped = Math.max(0, Math.min(1, Number(val)));
        this._hqtBaseVol = Number.isNaN(clamped) ? 1 : clamped;
        trackedMedia.add(this);
        applyMediaVolume(this);
      }
    });
  }

  HTMLMediaElement.prototype.play = function patchedPlay(...args) {
    if (typeof this._hqtBaseVol !== 'number') {
      this._hqtBaseVol = volDesc && volDesc.get ? volDesc.get.call(this) : 1;
    }
    trackedMedia.add(this);
    applyMediaVolume(this);
    return nativePlay.apply(this, args);
  };

  const listeners = new Set();
  function notifyListeners() {
    listeners.forEach((fn) => {
      try { fn({ ...state }); } catch { /* ignore */ }
    });
  }

  function setMusicVolume(v) {
    state.music = Math.max(0, Math.min(1, Number(v) || 0));
    if (state.music > 0 && state.muted) state.muted = false;
    saveState();
    refreshAllMedia();
    syncUI();
    notifyListeners();
  }

  function setSfxVolume(v) {
    state.sfx = Math.max(0, Math.min(1, Number(v) || 0));
    if (state.sfx > 0 && state.muted) state.muted = false;
    saveState();
    refreshAllMedia();
    syncUI();
    notifyListeners();
  }

  function setMuted(flag) {
    state.muted = Boolean(flag);
    saveState();
    refreshAllMedia();
    syncUI();
    notifyListeners();
  }

  let uiToggleBtn = null;
  let uiPanel = null;
  let uiMusicRange = null;
  let uiMusicVal = null;
  let uiSfxRange = null;
  let uiSfxVal = null;
  let uiMuteBtn = null;

  function syncUI() {
    const mPct = Math.round(state.music * 100);
    const sPct = Math.round(state.sfx * 100);
    if (uiMusicRange) uiMusicRange.value = String(mPct);
    if (uiMusicVal) uiMusicVal.textContent = `${mPct}%`;
    if (uiSfxRange) uiSfxRange.value = String(sPct);
    if (uiSfxVal) uiSfxVal.textContent = `${sPct}%`;
    if (uiMuteBtn) {
      uiMuteBtn.textContent = state.muted ? '🔇 SILENCIADO (ACTIVAR)' : '🔊 SILENCIAR TODO';
      uiMuteBtn.classList.toggle('is-muted', state.muted);
    }
    if (uiToggleBtn) {
      uiToggleBtn.textContent = state.muted || (mPct === 0 && sPct === 0) ? '🔇' : '🔊';
      uiToggleBtn.title = `Volumen · Temas ${mPct}% / Sonidos ${sPct}%`;
    }
  }

  function mountUI() {
    if (document.getElementById('hqt-volume-widget')) return;

    const style = document.createElement('style');
    style.textContent = `
      #hqt-volume-widget {
        position: fixed;
        top: 56px;
        right: 16px;
        z-index: 9500;
        font-family: 'DM Mono', 'VT323', monospace, sans-serif;
        user-select: none;
      }
      .hqt-vol-fab {
        width: 40px;
        height: 40px;
        border-radius: 10px;
        border: 2px solid rgba(255, 214, 90, 0.78);
        background: rgba(10, 12, 16, 0.86);
        color: #ffd65a;
        font-size: 1.15rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
        transition: transform 0.14s ease, background 0.14s ease;
      }
      .hqt-vol-fab:hover {
        background: rgba(26, 30, 40, 0.96);
        transform: scale(1.06);
      }
      .hqt-vol-panel {
        position: absolute;
        top: 48px;
        right: 0;
        width: 248px;
        background: rgba(11, 13, 18, 0.96);
        border: 2px solid #ffd65a;
        border-radius: 12px;
        padding: 12px 14px;
        color: #f8fafc;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.75);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .hqt-vol-panel[hidden] { display: none !important; }
      .hqt-vol-title {
        font-size: 0.78rem;
        letter-spacing: 0.1em;
        color: #ffd65a;
        font-weight: 700;
        border-bottom: 1px solid rgba(255, 214, 90, 0.25);
        padding-bottom: 6px;
      }
      .hqt-vol-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .hqt-vol-row-head {
        display: flex;
        justify-content: space-between;
        font-size: 0.76rem;
        color: #e2e8f0;
      }
      .hqt-vol-row input[type="range"] {
        width: 100%;
        accent-color: #ffd65a;
        cursor: pointer;
      }
      .hqt-vol-mute-btn {
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
        border: 1px solid rgba(255, 255, 255, 0.28);
        border-radius: 7px;
        padding: 6px 10px;
        font-family: inherit;
        font-size: 0.74rem;
        letter-spacing: 0.05em;
        cursor: pointer;
      }
      .hqt-vol-mute-btn.is-muted {
        background: rgba(255, 71, 87, 0.35);
        border-color: #ff4757;
        color: #ffd8dc;
      }
      @media (max-width: 600px) {
        #hqt-volume-widget { top: 50px; right: 10px; }
        .hqt-vol-fab { width: 36px; height: 36px; font-size: 1rem; }
        .hqt-vol-panel { width: 224px; }
      }
    `;
    document.head.appendChild(style);

    const wrap = document.createElement('div');
    wrap.id = 'hqt-volume-widget';
    wrap.innerHTML = `
      <button type="button" class="hqt-vol-fab" id="hqt-vol-fab" aria-label="Control de volumen">🔊</button>
      <div class="hqt-vol-panel" id="hqt-vol-panel" hidden>
        <div class="hqt-vol-title">CONTROL DE VOLUMEN</div>
        <div class="hqt-vol-row">
          <div class="hqt-vol-row-head">
            <span>🎵 TEMAS / MÚSICA</span>
            <span id="hqt-vol-music-val">75%</span>
          </div>
          <input type="range" id="hqt-vol-music" min="0" max="100" step="1" value="75" />
        </div>
        <div class="hqt-vol-row">
          <div class="hqt-vol-row-head">
            <span>🔔 SONIDOS / EFECTOS</span>
            <span id="hqt-vol-sfx-val">80%</span>
          </div>
          <input type="range" id="hqt-vol-sfx" min="0" max="100" step="1" value="80" />
        </div>
        <button type="button" class="hqt-vol-mute-btn" id="hqt-vol-mute-btn">🔊 SILENCIAR TODO</button>
      </div>
    `;
    document.body.appendChild(wrap);

    uiToggleBtn = document.getElementById('hqt-vol-fab');
    uiPanel = document.getElementById('hqt-vol-panel');
    uiMusicRange = document.getElementById('hqt-vol-music');
    uiMusicVal = document.getElementById('hqt-vol-music-val');
    uiSfxRange = document.getElementById('hqt-vol-sfx');
    uiSfxVal = document.getElementById('hqt-vol-sfx-val');
    uiMuteBtn = document.getElementById('hqt-vol-mute-btn');

    uiToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      uiPanel.hidden = !uiPanel.hidden;
      uiToggleBtn.blur();
    });
    uiPanel.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => {
      if (uiPanel && !uiPanel.hidden) uiPanel.hidden = true;
    });

    uiMusicRange.addEventListener('input', (e) => {
      setMusicVolume(Number(e.target.value) / 100);
    });
    uiMusicRange.addEventListener('change', () => uiMusicRange.blur());

    uiSfxRange.addEventListener('input', (e) => {
      setSfxVolume(Number(e.target.value) / 100);
    });
    uiSfxRange.addEventListener('change', () => uiSfxRange.blur());

    uiMuteBtn.addEventListener('click', () => {
      setMuted(!state.muted);
      uiMuteBtn.blur();
    });

    syncUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI, { once: true });
  } else {
    mountUI();
  }

  window.HQTAudioMixer = {
    getMusicGain: () => (state.muted ? 0 : state.music),
    getSfxGain: () => (state.muted ? 0 : state.sfx),
    isMuted: () => state.muted,
    setMusicVolume,
    setSfxVolume,
    setMuted,
    refreshAllMedia,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
})();
