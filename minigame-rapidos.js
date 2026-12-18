/* =========================================================
   01 · RÁPIDOS PERO TONOTOS — WARIOWARE / WARIOLAND ENGINE
   3-2-1 Countdown -> Ringing Alarm Clock -> Escalating Microgames
   (Navidad, Datos Generales, Peak, Left 4 Dead, Minecraft,
    R.E.P.O., Among Us + Discord Mute, Find the Pair, etc.)
========================================================= */
'use strict';

window.launchRapidosPeroTonotos = function launchRapidosPeroTonotos({
  stage,
  scoreEl,
  statusEl,
  timerEl,
  playTone,
  finishMinigame
}) {
  const TOTAL_ROUNDS = 10;
  let round = 0;
  let score = 0;
  let lives = 3;
  let speedLevel = 1;
  let activeTimers = [];
  let destroyed = false;

  function setTimeoutSafe(fn, ms) {
    const id = setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    activeTimers.push({ type: 'timeout', id });
    return id;
  }

  function setIntervalSafe(fn, ms) {
    const id = setInterval(() => {
      if (!destroyed) fn();
    }, ms);
    activeTimers.push({ type: 'interval', id });
    return id;
  }

  function clearRoundTimers() {
    activeTimers.forEach((t) => {
      if (t.type === 'timeout') clearTimeout(t.id);
      else clearInterval(t.id);
    });
    activeTimers = [];
  }

  function playSfx(name, vol = 0.55) {
    if (window.HQTGameShell && window.HQTGameShell.playSfx) {
      window.HQTGameShell.playSfx(name, vol);
    }
  }

  function playAlarmRing() {
    playSfx('Alert.mp3', 0.65);
    setTimeoutSafe(() => playSfx('aviso.mp3', 0.6), 240);
  }

  function playWinSfx() {
    playSfx('Confirmado.mp3', 0.65);
  }

  function playFailSfx() {
    playSfx('Error.mp3', 0.65);
  }

  function renderLives() {
    return '❤️'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives));
  }

  /* =========================================================
     TRIVIA BANK (NAVIDAD + DATOS GENERALES + VIDEOJUEGOS)
  ========================================================= */
  const TRIVIA_POOL = [
    // Navidad
    { tag: '🎄 NAVIDAD', q: '¿Cómo se llama el reno de nariz roja?', opts: ['Cometa', 'Rodolfo', 'Trueno', 'Pato'], ans: 1 },
    { tag: '🎄 NAVIDAD', q: '¿Qué planta navideña invita a darse un beso debajo?', opts: ['Pino', 'Muérdago', 'Cactus', 'Trébol'], ans: 1 },
    { tag: '🎄 NAVIDAD', q: '¿Qué día se celebra la Nochebuena?', opts: ['24 de Dic', '25 de Dic', '31 de Dic', '6 de Ene'], ans: 0 },
    // Datos Generales
    { tag: '🌍 GENERAL', q: '¿Cuál es el planeta rojo del sistema solar?', opts: ['Venus', 'Marte', 'Júpiter', 'Saturno'], ans: 1 },
    { tag: '🌍 GENERAL', q: '¿Cuál es el océano más grande del mundo?', opts: ['Atlántico', 'Índico', 'Pacífico', 'Ártico'], ans: 2 },
    { tag: '🌍 GENERAL', q: '¿Cuál es la capital de Japón?', opts: ['Seúl', 'Kioto', 'Tokio', 'Osaka'], ans: 2 },
    // Peak
    { tag: '⛰️ PEAK', q: 'En el juego PEAK, ¿cuál es el objetivo principal?', opts: ['Escalar hasta la cima', 'Construir autos', 'Cocinar pizzas', 'Pescar tiburones'], ans: 0 },
    { tag: '⛰️ PEAK', q: 'En PEAK, ¿qué debes cuidar para no caer mientras escalas?', opts: ['Tu gasolina', 'Tu estamina/energía', 'Tu munición', 'Tu Wi-Fi'], ans: 1 },
    // Left 4 Dead
    { tag: '🧟 LEFT 4 DEAD', q: 'En Left 4 Dead, ¿qué infectada llora y te derriba si la molestas?', opts: ['Tank', 'Hunter', 'Witch', 'Smoker'], ans: 2 },
    { tag: '🧟 LEFT 4 DEAD', q: '¿Cuántos sobrevivientes forman un equipo en Left 4 Dead?', opts: ['2', '4', '6', '8'], ans: 1 },
    // Minecraft
    { tag: '⛏️ MINECRAFT', q: 'En Minecraft, ¿qué mob verde explota al acercarte?', opts: ['Enderman', 'Creeper', 'Skeleton', 'Slime'], ans: 1 },
    { tag: '⛏️ MINECRAFT', q: '¿Qué pico necesitas en Minecraft para picar Obsidiana?', opts: ['Madera', 'Piedra', 'Hierro', 'Diamante'], ans: 3 },
    // R.E.P.O.
    { tag: '🤖 R.E.P.O.', q: 'En R.E.P.O., ¿qué debes hacer con los objetos valiosos?', opts: ['Romperlos', 'Llevarlos sin dañarlos', 'Comértelos', 'Enterrarlos'], ans: 1 },
    { tag: '🤖 R.E.P.O.', q: 'En R.E.P.O., ¿qué pasa si golpeas un objeto frágil contra la pared?', opts: ['Pierde valor', 'Se duplica', 'Se vuelve oro', 'Nada'], ans: 0 },
    // Among Us
    { tag: '🚀 AMONG US', q: 'En Among Us, ¿quién puede usar las alcantarillas (vents) por defecto?', opts: ['Tripulante', 'Impostor', 'Fantasma', 'Nadie'], ans: 1 },
    { tag: '🚀 AMONG US', q: 'En Among Us, ¿dónde convocas una reunión sin cuerpo?', opts: ['En Electricidad', 'Botón de Emergencia', 'En la Vent', 'En el Mapa'], ans: 1 }
  ];

  // Shuffle trivia pool for this session
  const shuffledTrivia = [...TRIVIA_POOL].sort(() => Math.random() - 0.5);
  let triviaCursor = 0;

  /* =========================================================
     MICROGAME BUILDERS
  ========================================================= */
  function buildTriviaMicrogame() {
    const item = shuffledTrivia[triviaCursor % shuffledTrivia.length];
    triviaCursor += 1;
    return {
      command: `¡RESPONDE! · ${item.tag}`,
      theme: 'wario-purple',
      baseSeconds: 6.2,
      mount(body, onWin, onFail) {
        body.innerHTML = `
          <div class="wario-trivia-q">${item.q}</div>
          <div class="wario-opts-grid">
            ${item.opts.map((o, i) => `<button type="button" class="wario-opt-btn" data-opt="${i}">${o}</button>`).join('')}
          </div>
        `;
        body.querySelectorAll('.wario-opt-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (Number(btn.dataset.opt) === item.ans) onWin('¡RESPUESTA CORRECTA!');
            else onFail('¡ESA NO ERA!');
          });
        });
      }
    };
  }

  function buildDiscordMuteMicrogame() {
    return {
      command: '¡MUTÉATE EN DISCORD!',
      theme: 'wario-discord',
      baseSeconds: 4.5,
      mount(body, onWin, onFail) {
        body.innerHTML = `
          <div class="wario-discord-sim">
            <div class="dc-sim-alert">⚠️ ¡TU MAMÁ ENTRÓ AL CUARTO CON EL MIC PRENDIDO!</div>
            <div class="dc-sim-voice-bar">
              <div class="dc-sim-user">
                <span class="dc-sim-avatar">🦆</span>
                <div>
                  <strong>TÚ (EN VIVO)</strong>
                  <div class="dc-sim-wave"><span></span><span></span><span></span><span></span><span></span></div>
                </div>
              </div>
              <div class="dc-sim-controls">
                <button type="button" class="dc-sim-btn dc-btn-mic" id="dc-mic-btn" title="Mutear micrófono">🎤</button>
                <button type="button" class="dc-sim-btn" id="dc-deaf-btn" title="Ensordecer">🎧</button>
                <button type="button" class="dc-sim-btn" id="dc-cam-btn" title="Cámara">📹</button>
              </div>
            </div>
          </div>
        `;
        body.querySelector('#dc-mic-btn').addEventListener('click', () => onWin('¡MUTEADO A TIEMPO!'));
        body.querySelector('#dc-deaf-btn').addEventListener('click', () => onFail('¡ESO ES ENSORDECER, NO MUTEAR!'));
        body.querySelector('#dc-cam-btn').addEventListener('click', () => onFail('¡PRENDISTE LA CÁMARA!'));
      }
    };
  }

  function buildFindPairMicrogame() {
    return {
      command: '¡ENCUENTRA EL PAR!',
      theme: 'wario-gold',
      baseSeconds: 5.2,
      mount(body, onWin, onFail) {
        const pairIcon = ['🎄', '🦆', '⛏️', '🚀', '🎁'][Math.floor(Math.random() * 5)];
        const decoys = ['⛄', '🔥', '💀', '🔔', '⭐', '🍕'].filter((x) => x !== pairIcon).slice(0, 4);
        const cards = [pairIcon, pairIcon, ...decoys].sort(() => Math.random() - 0.5);
        let firstIdx = null;

        body.innerHTML = `
          <div class="wario-pair-grid">
            ${cards.map((ic, i) => `<button type="button" class="wario-pair-card" data-idx="${i}">${ic}</button>`).join('')}
          </div>
        `;

        body.querySelectorAll('.wario-pair-card').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.idx);
            if (idx === firstIdx) return;
            if (firstIdx === null) {
              firstIdx = idx;
              btn.classList.add('is-selected');
              playTone(620, 0.06, 'triangle', 0.12);
            } else {
              if (cards[idx] === cards[firstIdx]) {
                btn.classList.add('is-selected');
                onWin('¡PAR ENCONTRADO!');
              } else {
                onFail('¡NO SON IGUALES!');
              }
            }
          });
        });
      }
    };
  }

  function buildStopAlarmMicrogame() {
    return {
      command: '¡APAGA EL DESPERTADOR!',
      theme: 'wario-red',
      baseSeconds: 4.3,
      mount(body, onWin) {
        body.innerHTML = `
          <div class="wario-bounce-arena">
            <button type="button" class="wario-moving-alarm" id="wario-alarm-target">⏰</button>
          </div>
        `;
        const target = body.querySelector('#wario-alarm-target');
        const moveRandom = () => {
          target.style.left = `${10 + Math.random() * 72}%`;
          target.style.top = `${10 + Math.random() * 62}%`;
        };
        moveRandom();
        setIntervalSafe(moveRandom, Math.max(480, 820 - speedLevel * 90));
        target.addEventListener('click', () => onWin('¡ALARMA APAGADA!'));
      }
    };
  }

  function buildDontTouchWitchMicrogame() {
    return {
      command: '¡AGARRA EL BOTIQUÍN, NO LA WITCH!',
      theme: 'wario-pine',
      baseSeconds: 4.4,
      mount(body, onWin, onFail) {
        const items = [
          { icon: '🩹', label: 'BOTIQUÍN', ok: true },
          { icon: '🧟‍♀️', label: 'WITCH', ok: false },
          { icon: '💣', label: 'CREEPER', ok: false }
        ].sort(() => Math.random() - 0.5);

        body.innerHTML = `
          <div class="wario-trio-row">
            ${items
              .map(
                (it, i) => `
              <button type="button" class="wario-trio-btn" data-ok="${it.ok ? '1' : '0'}" data-idx="${i}">
                <span class="wario-trio-icon">${it.icon}</span>
                <span class="mono-label">${it.label}</span>
              </button>
            `
              )
              .join('')}
          </div>
        `;
        body.querySelectorAll('.wario-trio-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.dataset.ok === '1') onWin('¡SOBREVIVISTE!');
            else onFail('¡TE ATACÓ!');
          });
        });
      }
    };
  }

  function buildEjectImpostorMicrogame() {
    return {
      command: '¡EXPULSA AL IMPOSTOR!',
      theme: 'wario-obsidian',
      baseSeconds: 4.6,
      mount(body, onWin, onFail) {
        const susIdx = Math.floor(Math.random() * 4);
        const crew = [
          { color: '#EA5252', name: 'ROJO' },
          { color: '#5ce1e6', name: 'CIAN' },
          { color: '#FFD65A', name: 'AMARILLO' },
          { color: '#5B7E3C', name: 'VERDE' }
        ];
        body.innerHTML = `
          <div class="wario-opts-grid">
            ${crew
              .map(
                (c, i) => `
              <button type="button" class="wario-opt-btn" style="border-color:${c.color};" data-sus="${i === susIdx ? '1' : '0'}">
                ${i === susIdx ? '😈' : '🧑‍🚀'} ${c.name} ${i === susIdx ? '(EN VENT)' : '(TAREAS)'}
              </button>
            `
              )
              .join('')}
          </div>
        `;
        body.querySelectorAll('.wario-opt-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.dataset.sus === '1') onWin('¡IMPOSTOR EXPULSADO!');
            else onFail('¡ERA INOCENTE!');
          });
        });
      }
    };
  }

  const ACTION_BUILDERS = [
    buildDiscordMuteMicrogame,
    buildFindPairMicrogame,
    buildStopAlarmMicrogame,
    buildDontTouchWitchMicrogame,
    buildEjectImpostorMicrogame
  ];

  function pickNextMicrogame(roundNum) {
    // Alternate between Trivia (Navidad/General/Games) and Wario-style Action Microgames
    if (roundNum % 2 === 1) return buildTriviaMicrogame();
    const builder = ACTION_BUILDERS[Math.floor(Math.random() * ACTION_BUILDERS.length)];
    return builder();
  }

  /* =========================================================
     GAME FLOW: 3-2-1 -> ALARM CLOCK -> WARIO MICROGAME LOOP
  ========================================================= */
  function runIntroCountdown() {
    statusEl.textContent = 'PREPÁRATE...';
    timerEl.textContent = '3-2-1';
    const steps = ['3', '2', '1'];
    let idx = 0;

    function showNum() {
      const n = steps[idx];
      playSfx('seleccion.mp3', 0.55);
      stage.innerHTML = `
        <div class="wario-intro-screen">
          <div class="wario-count-num">${n}</div>
          <div class="mono-label text-gold">RÁPIDOS PERO TONOTOS</div>
        </div>
      `;
      idx += 1;
      if (idx < steps.length) {
        setTimeoutSafe(showNum, 750);
      } else {
        setTimeoutSafe(runAlarmTransition, 750);
      }
    }
    showNum();
  }

  function runAlarmTransition() {
    statusEl.textContent = '¡SONÓ EL RELOJ!';
    timerEl.textContent = '⏰';
    playAlarmRing();
    if (window.HQTGameShell && window.HQTGameShell.playBgm) {
      window.HQTGameShell.playBgm('SonicMania_MirageSaloon.m4a', 0.34);
    }
    stage.innerHTML = `
      <div class="wario-intro-screen wario-alarm-flash">
        <div class="wario-alarm-clock">⏰</div>
        <div class="wario-shout-banner">¡A JUGAR!</div>
      </div>
    `;
    setTimeoutSafe(nextRound, 950);
  }

  function showSpeedUpBanner(cb) {
    playSfx('up.mp3', 0.65);
    stage.innerHTML = `
      <div class="wario-intro-screen wario-speedup-flash">
        <div class="wario-shout-banner">⚡ ¡MÁS RÁPIDO! ⚡</div>
        <div class="mono-label">VELOCIDAD x${speedLevel}</div>
      </div>
    `;
    setTimeoutSafe(cb, 850);
  }

  function nextRound() {
    clearRoundTimers();
    if (lives <= 0 || round >= TOTAL_ROUNDS) {
      if (window.HQTGameShell && window.HQTGameShell.stopBgm) {
        window.HQTGameShell.stopBgm();
      }
      playSfx(lives > 0 ? 'orchestral-win.mp3' : 'lose.mp3', 0.6);
      finishMinigame(
        'rapidos',
        score,
        lives > 0 ? `¡Completaste las ${TOTAL_ROUNDS} pruebas estilo WarioWare!` : `Aguantaste ${round} rondas a toda velocidad.`
      );
      return;
    }

    round += 1;
    const prevSpeed = speedLevel;
    speedLevel = 1 + Math.floor((round - 1) / 3);
    if (speedLevel > prevSpeed) {
      showSpeedUpBanner(() => launchMicrogame(pickNextMicrogame(round)));
      return;
    }
    launchMicrogame(pickNextMicrogame(round));
  }

  function launchMicrogame(game) {
    let resolved = false;
    const durationSec = Math.max(2.6, game.baseSeconds - (speedLevel - 1) * 0.65);
    const startTs = performance.now();

    statusEl.textContent = `RONDA ${round}/${TOTAL_ROUNDS} · ${renderLives()}`;

    stage.innerHTML = `
      <div class="wario-frame ${game.theme}">
        <div class="wario-command-banner">${game.command}</div>
        <div class="wario-micro-body" id="wario-micro-body"></div>
        <div class="wario-fuse-bar">
          <div class="wario-fuse-fill" id="wario-fuse-fill"></div>
          <span class="wario-fuse-bomb">💣</span>
        </div>
      </div>
    `;

    const fuseFill = stage.querySelector('#wario-fuse-fill');
    const body = stage.querySelector('#wario-micro-body');

    function resolve(won, msg) {
      if (resolved) return;
      resolved = true;
      clearRoundTimers();

      if (won) {
        score += 40 + speedLevel * 15;
        scoreEl.textContent = score;
        playWinSfx();
      } else {
        lives -= 1;
        playFailSfx();
      }

      statusEl.textContent = `RONDA ${round}/${TOTAL_ROUNDS} · ${renderLives()}`;
      stage.innerHTML = `
        <div class="wario-intro-screen ${won ? 'wario-win-stamp' : 'wario-fail-stamp'}">
          <div class="wario-shout-banner">${won ? '✓ ¡BIEN!' : '✕ ¡TONOTO!'}</div>
          <div class="mono-label">${msg}</div>
        </div>
      `;
      setTimeoutSafe(nextRound, 780);
    }

    game.mount(
      body,
      (msg) => resolve(true, msg || '¡PERFECTO!'),
      (msg) => resolve(false, msg || '¡FALLASTE!')
    );

    setIntervalSafe(() => {
      const elapsed = (performance.now() - startTs) / 1000;
      const left = Math.max(0, durationSec - elapsed);
      timerEl.textContent = `${left.toFixed(1)}s`;
      const pct = Math.max(0, (left / durationSec) * 100);
      if (fuseFill) fuseFill.style.width = `${pct}%`;
      if (left <= 0) resolve(false, '¡SE ACABÓ EL TIEMPO!');
    }, 50);
  }

  runIntroCountdown();

  return () => {
    destroyed = true;
    clearRoundTimers();
  };
};
