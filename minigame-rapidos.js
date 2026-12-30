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
     TRIVIA BANK (AÑO NUEVO + VIDEOJUEGOS)
  ========================================================= */
  const TRIVIA_POOL = [
    // Año Nuevo
    { tag: '🎆 AÑO NUEVO', q: '¿Cuántas uvas se comen tradicionalmente a la medianoche de Año Nuevo?', opts: ['10 uvas', '12 uvas', '24 uvas', '7 uvas'], ans: 1 },
    { tag: '🎆 AÑO NUEVO', q: '¿Qué día se celebra la Nochevieja?', opts: ['24 de Dic', '30 de Dic', '31 de Dic', '1 de Ene'], ans: 2 },
    { tag: '🎆 AÑO NUEVO', q: '¿En qué famosa plaza de Nueva York baja la gran bola brillante en Año Nuevo?', opts: ['Central Park', 'Times Square', 'Wall Street', 'Brooklyn'], ans: 1 },
    { tag: '🎆 AÑO NUEVO', q: 'Según la tradición en Latinoamérica, ¿qué color de ropa interior atrae dinero?', opts: ['Verde', 'Amarillo', 'Azul', 'Negro'], ans: 1 },
    { tag: '🎆 AÑO NUEVO', q: '¿Qué hacen muchas personas con una maleta a medianoche para atraer viajes?', opts: ['La queman', 'Salen a dar una vuelta', 'La esconden', 'La llenan de agua'], ans: 1 },
    { tag: '🎆 AÑO NUEVO', q: '¿Cuál es uno de los primeros lugares del planeta en recibir el Año Nuevo?', opts: ['Kiribati / Samoa', 'México', 'España', 'Argentina'], ans: 0 },
    { tag: '🎆 AÑO NUEVO', q: '¿Qué país celebra el Año Nuevo con un espectáculo gigante en la Ópera de Sídney?', opts: ['Canadá', 'Australia', 'Japón', 'Francia'], ans: 1 },
    { tag: '🎆 AÑO NUEVO', q: '¿Cuántos campanazos marcan la llegada exacta del Año Nuevo?', opts: ['6', '10', '12', '24'], ans: 2 },
    { tag: '🎆 AÑO NUEVO', q: '¿Qué bebida espumosa es la más clásica para el brindis de medianoche?', opts: ['Champaña / Sidra', 'Café', 'Leche', 'Té verde'], ans: 0 },
    { tag: '🎆 AÑO NUEVO', q: '¿Qué tradición consiste en quemar un muñeco viejo para dejar atrás lo malo del año?', opts: ['Año Viejo', 'Piñata', 'Fogata de San Juan', 'Carnaval'], ans: 0 },

    // Counter-Strike
    { tag: '🎯 CS:GO', q: 'En Counter-Strike, ¿cuál es el rifle francotirador icónico que mata de 1 tiro al pecho?', opts: ['AK-47', 'AWP', 'P90', 'Glock-18'], ans: 1 },
    { tag: '🎯 CS:GO', q: 'En Counter-Strike, ¿qué mapa clásico del desierto es el más famoso de la historia?', opts: ['Dust 2', 'Rust', 'Nuketown', 'Shipment'], ans: 0 },
    { tag: '🎯 CS:GO', q: 'En Counter-Strike, ¿qué objeto reduce el tiempo para desactivar la bomba C4?', opts: ['Chaleco', 'Kit de Desactivación', 'Granada de humo', 'Tazer Zeus'], ans: 1 },
    { tag: '🎯 CS:GO', q: 'En Counter-Strike, ¿qué hace una granada Flashbang?', opts: ['Quema el suelo', 'Ciega temporalmente', 'Cura vida', 'Rompe paredes'], ans: 1 },

    // Peak
    { tag: '⛰️ PEAK', q: 'En el juego PEAK, ¿cuál es el objetivo principal?', opts: ['Escalar hasta la cima', 'Construir autos', 'Cocinar pizzas', 'Pescar tiburones'], ans: 0 },
    { tag: '⛰️ PEAK', q: 'En PEAK, ¿qué debes cuidar para no caer mientras escalas?', opts: ['Tu gasolina', 'Tu estamina/energía', 'Tu munición', 'Tu Wi-Fi'], ans: 1 },
    { tag: '⛰️ PEAK', q: 'En PEAK, ¿qué pasa si le tiras un coco a tu amigo desde arriba?', opts: ['Se cura', 'Lo noqueas / tiras', 'Le da alas', 'Nada'], ans: 1 },
    { tag: '⛰️ PEAK', q: 'En PEAK, ¿para qué sirve la cuerda que lanzas desde arriba?', opts: ['Para pescar', 'Ayudar a subir amigos', 'Hacer fuego', 'Decorar'], ans: 1 },

    // Left 4 Dead
    { tag: '🧟 LEFT 4 DEAD', q: 'En Left 4 Dead, ¿qué infectada llora y te derriba si la molestas?', opts: ['Tank', 'Hunter', 'Witch', 'Smoker'], ans: 2 },
    { tag: '🧟 LEFT 4 DEAD', q: '¿Cuántos sobrevivientes forman un equipo en Left 4 Dead?', opts: ['2', '4', '6', '8'], ans: 1 },
    { tag: '🧟 LEFT 4 DEAD', q: 'En Left 4 Dead, ¿qué infectado te atrapa con su lengua larga?', opts: ['Boomer', 'Smoker', 'Charger', 'Spitter'], ans: 1 },
    { tag: '🧟 LEFT 4 DEAD', q: 'En Left 4 Dead, ¿qué atrae a la horda si te vomita encima?', opts: ['Bilis de Boomer', 'Agua', 'Botiquín', 'Adrenalina'], ans: 0 },

    // Minecraft
    { tag: '⛏️ MINECRAFT', q: 'En Minecraft, ¿qué mob verde explota al acercarte?', opts: ['Enderman', 'Creeper', 'Skeleton', 'Slime'], ans: 1 },
    { tag: '⛏️ MINECRAFT', q: '¿Qué pico necesitas en Minecraft para picar Obsidiana?', opts: ['Madera', 'Piedra', 'Hierro', 'Diamante'], ans: 3 },
    { tag: '⛏️ MINECRAFT', q: '¿Qué pasa si duermes en una cama en el Nether?', opts: ['Guardas spawn', 'Explota', 'Llueve', 'Aparece Herobrine'], ans: 1 },
    { tag: '⛏️ MINECRAFT', q: '¿Cuántos bloques de obsidiana mínimo necesitas para un portal al Nether?', opts: ['6', '10', '20', '32'], ans: 1 },
    { tag: '⛏️ MINECRAFT', q: '¿Qué objeto te salva automáticamente de morir si lo llevas en la mano?', opts: ['Tótem de la Inmortalidad', 'Brújula', 'Reloj', 'Esmeralda'], ans: 0 },

    // R.E.P.O.
    { tag: '🤖 R.E.P.O.', q: 'En R.E.P.O., ¿qué debes hacer con los objetos valiosos?', opts: ['Romperlos', 'Llevarlos sin dañarlos', 'Comértelos', 'Enterrarlos'], ans: 1 },
    { tag: '🤖 R.E.P.O.', q: 'En R.E.P.O., ¿qué pasa si golpeas un objeto frágil contra la pared?', opts: ['Pierde valor', 'Se duplica', 'Se vuelve oro', 'Nada'], ans: 0 },
    { tag: '🤖 R.E.P.O.', q: 'En R.E.P.O., ¿dónde colocas el botín para cobrar el dinero?', opts: ['En el techo', 'Punto de extracción', 'En la basura', 'En el agua'], ans: 1 },

    // Among Us
    { tag: '🚀 AMONG US', q: 'En Among Us, ¿quién puede usar las alcantarillas (vents) por defecto?', opts: ['Tripulante', 'Impostor', 'Fantasma', 'Nadie'], ans: 1 },
    { tag: '🚀 AMONG US', q: 'En Among Us, ¿dónde convocas una reunión sin cuerpo?', opts: ['En Electricidad', 'Botón de Emergencia', 'En la Vent', 'En el Mapa'], ans: 1 },
    { tag: '🚀 AMONG US', q: 'En Among Us, ¿cuál es el mapa clásico de la nave espacial?', opts: ['The Skeld', 'Dust 2', 'Nuketown', 'Tilted Towers'], ans: 0 },

    // Videojuegos Clásicos & Cultura Gamer
    { tag: '🎮 VIDEOJUEGOS', q: 'En Undertale, ¿qué esqueleto tiene el famoso tema "Megalovania"?', opts: ['Papyrus', 'Sans', 'Toriel', 'Asgore'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En Mario Kart, ¿qué objeto persigue directamente al jugador en 1° lugar?', opts: ['Plátano', 'Caparazón Azul', 'Champiñón', 'Moneda'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En GTA San Andreas, ¿cómo se llama el protagonista?', opts: ['Tommy Vercetti', 'Carl "CJ" Johnson', 'Trevor Philips', 'Niko Bellic'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En Hollow Knight, ¿cómo se llama el arma principal del Caballero?', opts: ['Aguijón (Nail)', 'Espada Maestra', 'Katana', 'Hacha'], ans: 0 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En Portal, ¿qué inteligencia artificial te promete un pastel?', opts: ['Cortana', 'GLaDOS', 'JARVIS', 'Siri'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: '¿Qué empresa creó las sagas Super Mario, Zelda y Pokémon?', opts: ['Sony', 'Nintendo', 'Valve', 'EA'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En Five Nights at Freddy\'s, ¿qué debes vigilar para que no entren los animatrónicos?', opts: ['Las cámaras y puertas', 'El combustible', 'El clima', 'Las llantas'], ans: 0 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En The Legend of Zelda, ¿cómo se llama el héroe que vistes de verde?', opts: ['Zelda', 'Link', 'Ganon', 'Epona'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En Plants vs. Zombies, ¿qué planta produce soles para plantar más defensas?', opts: ['Lanzaguisantes', 'Girasol', 'Nuez', 'Repetidora'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: '¿Cómo se llama el personaje azul súper veloz mascota de SEGA?', opts: ['Knuckles', 'Sonic', 'Tails', 'Shadow'], ans: 1 },
    { tag: '🎮 VIDEOJUEGOS', q: 'En Terraria, ¿cuál suele ser el primer gran jefe ojo que enfrentas de noche?', opts: ['Ojo de Cthulhu', 'Ender Dragon', 'Bowser', 'Wither'], ans: 0 }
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

  function buildDiscordShareScreenMicrogame() {
    return {
      command: '¡COMPARTE PANTALLA EN DISCORD!',
      theme: 'wario-blue',
      baseSeconds: 5.5,
      mount(body, onWin) {
        let step = 0;
        function render() {
          if (step === 0) {
            body.innerHTML = `
              <div class="discord-sim-card">
                <div class="mono-label" style="color:#b5bac1; margin-bottom:10px;">🔊 CANAL DE VOZ · HQT NAVIDAD</div>
                <p style="margin-bottom:12px;">¡Tus amigos quieren ver tu partida! Paso 1/3:</p>
                <div class="discord-sim-actions">
                  <button type="button" class="wario-opt-btn" id="dc-wrong-1">🎤 Mutear</button>
                  <button type="button" class="wario-opt-btn" style="background:#5865F2; color:#fff;" id="dc-step-btn">🖥️ Compartir Pantalla</button>
                  <button type="button" class="wario-opt-btn" id="dc-wrong-2">📞 Colgar</button>
                </div>
              </div>
            `;
          } else if (step === 1) {
            body.innerHTML = `
              <div class="discord-sim-card">
                <div class="mono-label" style="color:#FFD65A; margin-bottom:10px;">ELIGE VENTANA (PASO 2/3)</div>
                <div class="discord-sim-actions">
                  <button type="button" class="wario-opt-btn">📄 Calculadora</button>
                  <button type="button" class="wario-opt-btn" style="background:#5B7E3C; color:#fff;" id="dc-step-btn">🎮 PEAK.EXE (60 FPS)</button>
                </div>
              </div>
            `;
          } else {
            body.innerHTML = `
              <div class="discord-sim-card">
                <div class="mono-label" style="color:#4DFF88; margin-bottom:10px;">LISTO PARA TRANSMITIR (PASO 3/3)</div>
                <button type="button" class="wario-opt-btn" style="background:#EA5252; color:#fff; font-size:1.3rem;" id="dc-step-btn">🔴 ¡TRANSMITIR EN VIVO!</button>
              </div>
            `;
          }
          const btn = body.querySelector('#dc-step-btn');
          if (btn) {
            btn.addEventListener('click', () => {
              playSfx('seleccion.mp3', 0.45);
              step += 1;
              if (step >= 3) onWin('¡YA ESTÁS EN VIVO EN DISCORD!');
              else render();
            });
          }
        }
        render();
      }
    };
  }

  function buildPeakCoconutMicrogame() {
    return {
      command: '¡SUELTA EL COCO EN TU COMPAÑERO DE PEAK!',
      theme: 'wario-gold',
      baseSeconds: 5.8,
      mount(body, onWin, onFail) {
        let pos = 10;
        let dir = 1;
        body.innerHTML = `
          <div style="width:100%; max-width:460px; background:#102333; border:3px solid #FFD65A; border-radius:14px; padding:16px; position:relative;">
            <div style="text-align:center; font-size:2.4rem; margin-bottom:26px;">🥥</div>
            <div style="position:relative; height:58px; background:#1c3b52; border-radius:8px; overflow:hidden; margin-bottom:14px;">
              <div style="position:absolute; left:38%; width:24%; top:0; bottom:0; background:rgba(77,255,136,0.22); border-left:2px dashed #4DFF88; border-right:2px dashed #4DFF88;"></div>
              <div id="peak-buddy" style="position:absolute; left:10%; top:8px; font-size:2rem; transform:translateX(-50%);">🧗</div>
            </div>
            <button type="button" class="wario-opt-btn" id="btn-drop-coco" style="width:100%; background:#FFD65A; color:#0c0d0c; font-size:1.2rem;">🥥 ¡SOLTAR COCO AHORA!</button>
          </div>
        `;
        const buddy = body.querySelector('#peak-buddy');
        setIntervalSafe(() => {
          pos += dir * (2.6 + speedLevel * 0.65);
          if (pos >= 90) { pos = 90; dir = -1; }
          if (pos <= 10) { pos = 10; dir = 1; }
          if (buddy) buddy.style.left = `${pos}%`;
        }, 30);

        body.querySelector('#btn-drop-coco').addEventListener('click', () => {
          if (pos >= 36 && pos <= 64) {
            playSfx('Explosion.mp3', 0.45);
            onWin('¡BONK! LE DISTE EN LA CABEZA EN PEAK');
          } else {
            onFail('¡FALLASTE EL COCO! SE CAYÓ AL VACÍO');
          }
        });
      }
    };
  }

  function buildRepoCarryMicrogame() {
    return {
      command: '¡SOSTÉN EL JARRÓN FRÁGIL EN R.E.P.O.!',
      theme: 'wario-purple',
      baseSeconds: 4.8,
      mount(body, onWin) {
        let taps = 0;
        const needed = 6;
        body.innerHTML = `
          <div style="text-align:center;">
            <div style="font-size:3rem; margin-bottom:8px;">🏺</div>
            <div class="mono-label" id="repo-status" style="color:#FFD65A; margin-bottom:12px;">VALOR: $12,000 · TOQUES: 0 / ${needed}</div>
            <button type="button" class="wario-opt-btn" id="btn-repo-hold" style="background:#4DFF88; color:#0c0d0c; font-size:1.25rem; padding:14px 28px;">🤲 ¡EQUILIBRAR!</button>
          </div>
        `;
        const st = body.querySelector('#repo-status');
        body.querySelector('#btn-repo-hold').addEventListener('click', () => {
          taps += 1;
          playSfx('seleccion.mp3', 0.4);
          if (st) st.textContent = `VALOR: $12,000 · TOQUES: ${taps} / ${needed}`;
          if (taps >= needed) onWin('¡JARRÓN ENTREGADO SIN RASGUÑOS!');
        });
      }
    };
  }

  const ACTION_BUILDERS = [
    buildDiscordShareScreenMicrogame,
    buildPeakCoconutMicrogame,
    buildRepoCarryMicrogame,
    buildDiscordMuteMicrogame,
    buildFindPairMicrogame,
    buildStopAlarmMicrogame,
    buildDontTouchWitchMicrogame,
    buildEjectImpostorMicrogame
  ];
  const shuffledActions = [...ACTION_BUILDERS].sort(() => Math.random() - 0.5);
  let actionCursor = 0;

  function pickNextMicrogame(roundNum) {
    // Alternate between Trivia (Navidad/General/Games) and Wario-style Action Microgames
    if (roundNum % 2 === 1) return buildTriviaMicrogame();
    const builder = shuffledActions[actionCursor % shuffledActions.length];
    actionCursor += 1;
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
    if (lives <= 0) {
      if (window.HQTGameShell && window.HQTGameShell.stopBgm) {
        window.HQTGameShell.stopBgm();
      }
      const reachedGood = round >= 10;
      finishMinigame(
        'rapidos',
        score,
        `¡Sobreviviste ${round} rondas en modo infinito hasta quedarte sin vidas!`,
        reachedGood ? 'win' : 'lose'
      );
      return;
    }

    round += 1;
    const prevSpeed = speedLevel;
    speedLevel = Math.min(6, 1 + Math.floor((round - 1) / 4));
    if (speedLevel > prevSpeed) {
      showSpeedUpBanner(() => launchMicrogame(pickNextMicrogame(round)));
      return;
    }
    launchMicrogame(pickNextMicrogame(round));
  }

  function launchMicrogame(game) {
    let resolved = false;
    const durationSec = Math.max(2.4, game.baseSeconds - (speedLevel - 1) * 0.55);
    const startTs = performance.now();

    statusEl.textContent = `RONDA ${round} · ∞ · ${renderLives()}`;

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

      statusEl.textContent = `RONDA ${round} · ∞ · ${renderLives()}`;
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
