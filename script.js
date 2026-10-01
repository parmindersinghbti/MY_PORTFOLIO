(function () {
  'use strict';

  /* =========================================================
   *  STATE
   * ========================================================= */
  let audioCtx = null;
  let matrixAnimId = null;
  let matrixRunning = false;
  let projects = [];
  let resumes = [];
  let adminLoggedIn = false;
  let editingProjectId = null;
  let projectImageData = null;
  let currentDetailProjectId = null;
  let lightboxImages = [];
  let lightboxIndex = 0;

  /* =========================================================
   *  1. AUDIO ENGINE (Web Audio API)
   * ========================================================= */
  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function playBeep(freq, duration, vol, type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.value = vol || 0.1;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
  }

  function playKeyClick() {
    playBeep(1800, 0.04, 0.06, 'square');
  }

  function playAmbientHum() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.03;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 9);
    osc.stop(audioCtx.currentTime + 9);
  }

  function playDataStream() {
    if (!audioCtx) return;
    for (let i = 0; i < 12; i++) {
      const freq = 300 + Math.random() * 2000;
      const delay = i * 0.15 + Math.random() * 0.1;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + delay + 0.08);
      osc.stop(audioCtx.currentTime + delay + 0.1);
    }
  }

  function playBurstExplosion() {
    if (!audioCtx) return;

    // noise buffer
    const bufferSize = audioCtx.sampleRate * 0.5;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseGain = audioCtx.createGain();
    noiseGain.gain.value = 0.15;
    noise.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);
    noise.start(audioCtx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5);
    noise.stop(audioCtx.currentTime + 0.5);

    // low boom oscillator
    const boom = audioCtx.createOscillator();
    const boomGain = audioCtx.createGain();
    boom.type = 'sine';
    boom.frequency.value = 60;
    boomGain.gain.value = 0.2;
    boom.connect(boomGain);
    boomGain.connect(audioCtx.destination);
    boom.start(audioCtx.currentTime);
    boom.frequency.exponentialRampToValueAtTime(20, audioCtx.currentTime + 0.6);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.6);
    boom.stop(audioCtx.currentTime + 0.7);

    // high shatter beeps
    for (let i = 0; i < 6; i++) {
      const freq = 2000 + Math.random() * 4000;
      const delay = Math.random() * 0.3;
      playBeep(freq, 0.06, 0.05, 'square');
    }
  }

  function playAccessGranted() {
    if (!audioCtx) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach(function (freq, i) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.1;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.15 + 0.3);
      osc.stop(audioCtx.currentTime + i * 0.15 + 0.35);
    });
  }

  /* =========================================================
   *  2. MATRIX RAIN
   * ========================================================= */
  const katakana = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
  const hexChars = '0123456789ABCDEF';
  const symbols = '!@#$%^&*()_+-=[]{}|;:<>?/~';
  const cyberWords = ['BREACH', 'NMAP', 'EXPLOIT', 'ROOTKIT', 'PAYLOAD', 'SHELL', 'DDOS', 'PHISH', 'TROJAN', 'CIPHER', 'PROXY', 'DAEMON', 'KERNEL', 'VECTOR', 'INJECT'];
  const allChars = katakana + hexChars + symbols;

  let matrixCanvas, matrixCtx, columns;

  function getRandomChar() {
    if (Math.random() < 0.03) {
      return cyberWords[Math.floor(Math.random() * cyberWords.length)];
    }
    return allChars[Math.floor(Math.random() * allChars.length)];
  }

  function initMatrix() {
    matrixCanvas = document.getElementById('matrix-canvas');
    if (!matrixCanvas) return;
    matrixCtx = matrixCanvas.getContext('2d');
    matrixCanvas.width = window.innerWidth;
    matrixCanvas.height = window.innerHeight;

    const fontSize = 14;
    const colCount = Math.floor(matrixCanvas.width / fontSize);
    columns = [];
    for (let i = 0; i < colCount; i++) {
      columns.push({
        x: i * fontSize,
        y: Math.random() * matrixCanvas.height,
        speed: 0.5 + Math.random() * 1.5,
        brightness: 0.5 + Math.random() * 0.5,
        fontSize: fontSize
      });
    }
  }

  function drawMatrix() {
    if (!matrixCtx) return;
    matrixCtx.fillStyle = 'rgba(0, 0, 0, 0.06)';
    matrixCtx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);

    columns.forEach(function (col) {
      var ch = getRandomChar();
      var red = Math.floor(200 * col.brightness + 55);
      matrixCtx.fillStyle = 'rgba(' + red + ', ' + Math.floor(30 * col.brightness) + ', ' + Math.floor(60 * col.brightness) + ', ' + col.brightness + ')';
      matrixCtx.font = col.fontSize + 'px monospace';
      matrixCtx.fillText(ch, col.x, col.y);

      // brighter head
      matrixCtx.fillStyle = 'rgba(255, 120, 150, ' + (col.brightness * 0.9) + ')';
      matrixCtx.fillText(ch, col.x, col.y);

      col.y += col.speed * col.fontSize * 0.6;
      if (col.y > matrixCanvas.height && Math.random() > 0.975) {
        col.y = 0;
        col.speed = 0.5 + Math.random() * 1.5;
        col.brightness = 0.5 + Math.random() * 0.5;
      }
    });
  }

  function startMatrix() {
    initMatrix();
    matrixRunning = true;
    (function loop() {
      if (!matrixRunning) return;
      drawMatrix();
      matrixAnimId = requestAnimationFrame(loop);
    })();
  }

  function stopMatrix() {
    matrixRunning = false;
    if (matrixAnimId) cancelAnimationFrame(matrixAnimId);
  }

  /* =========================================================
   *  3. TERMINAL TYPING
   * ========================================================= */
  var terminalCommands = [
    { text: '$ nmap -sV -A -T4 192.168.1.0/24', type: 'cmd', delay: 40, pause: 400 },
    { text: 'Starting Nmap 7.94 ( https://nmap.org )', type: 'result', delay: 10, pause: 200 },
    { text: 'Discovered open port 22/tcp on 192.168.1.105', type: 'result', delay: 10, pause: 150 },
    { text: 'Discovered open port 80/tcp on 192.168.1.105', type: 'result', delay: 10, pause: 150 },
    { text: 'Discovered open port 443/tcp on 192.168.1.105', type: 'result', delay: 10, pause: 300 },
    { text: '$ msfconsole -q', type: 'cmd', delay: 40, pause: 500 },
    { text: 'msf6 > use exploit/multi/handler', type: 'cmd', delay: 35, pause: 300 },
    { text: '[*] Using configured payload generic/shell_reverse_tcp', type: 'result', delay: 10, pause: 200 },
    { text: '$ hydra -l admin -P /usr/share/wordlists/rockyou.txt ssh://192.168.1.105', type: 'cmd', delay: 35, pause: 400 },
    { text: '[DATA] attacking ssh://192.168.1.105:22/', type: 'result', delay: 10, pause: 200 },
    { text: '[WARNING] Brute-force detected — switching to stealth mode', type: 'warning', delay: 10, pause: 300 },
    { text: '[22][ssh] host: 192.168.1.105   login: admin   password: ********', type: 'result', delay: 10, pause: 300 },
    { text: '$ python3 exploit.py --target 192.168.1.105 --payload reverse_shell', type: 'cmd', delay: 35, pause: 400 },
    { text: '[*] Sending payload...', type: 'result', delay: 10, pause: 300 },
    { text: '[*] Meterpreter session 1 opened at 192.168.1.10:4444', type: 'result', delay: 10, pause: 200 },
    { text: '[+] ACCESS GRANTED — Welcome, Operator.', type: 'success', delay: 10, pause: 0 }
  ];

  function typeCommand(cmd) {
    return new Promise(function (resolve) {
      var terminalOutput = document.getElementById('terminal-output');
      if (!terminalOutput) { resolve(); return; }

      var line = document.createElement('div');
      line.classList.add('terminal-line', 'type-' + cmd.type);
      terminalOutput.appendChild(line);
      terminalOutput.scrollTop = terminalOutput.scrollHeight;

      var idx = 0;
      function typeNext() {
        if (idx < cmd.text.length) {
          line.textContent += cmd.text[idx];
          if (cmd.type === 'cmd') playKeyClick();
          idx++;
          terminalOutput.scrollTop = terminalOutput.scrollHeight;
          setTimeout(typeNext, cmd.delay);
        } else {
          setTimeout(resolve, cmd.pause);
        }
      }
      typeNext();
    });
  }

  async function runTerminal() {
    for (var i = 0; i < terminalCommands.length; i++) {
      await typeCommand(terminalCommands[i]);
    }
  }

  /* =========================================================
   *  4. INTRO SEQUENCE
   * ========================================================= */
  function startIntro() {
    var startPrompt = document.getElementById('start-prompt');
    if (startPrompt) startPrompt.classList.add('hidden');

    initAudio();
    startMatrix();
    playAmbientHum();
    playDataStream();

    // 0.5s — run terminal
    setTimeout(function () {
      runTerminal();
    }, 500);

    // 3.5s — glitch overlay
    setTimeout(function () {
      var glitch = document.getElementById('glitch-overlay');
      if (glitch) glitch.classList.add('active');
      for (var i = 0; i < 5; i++) {
        setTimeout(function () {
          playBeep(100 + Math.random() * 3000, 0.08, 0.06, 'sawtooth');
        }, i * 150);
      }
    }, 3500);

    // 4.5s — explosion, flash, transition
    setTimeout(function () {
      playBurstExplosion();
      playAccessGranted();

      // white flash
      var flash = document.createElement('div');
      flash.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:99999;opacity:1;transition:opacity 0.6s ease;';
      document.body.appendChild(flash);
      setTimeout(function () { flash.style.opacity = '0'; }, 50);
      setTimeout(function () { flash.remove(); }, 700);

      stopMatrix();

      var intro = document.getElementById('intro-screen');
      if (intro) {
        intro.style.transition = 'opacity 1s ease';
        intro.style.opacity = '0';
        setTimeout(function () {
          intro.classList.add('hidden');
          intro.style.display = 'none';
        }, 1000);
      }

      var portfolio = document.getElementById('portfolio');
      if (portfolio) {
        portfolio.classList.remove('hidden');
        portfolio.style.opacity = '0';
        portfolio.style.transition = 'opacity 1s ease';
        setTimeout(function () { portfolio.style.opacity = '1'; }, 50);
      }

      initPortfolio();
    }, 4500);
  }

  /* =========================================================
   *  5. PORTFOLIO INIT
   * ========================================================= */
  function initPortfolio() {
    initParticles();
    initTypingAnimation();
    initCounters();
    initScrollAnimations();
    loadSavedImages();
    loadProjects();
    loadResumes();
    loadSavedBio();
    loadSavedAbout();
    initNavScroll();
    initAdminAuth();
    initImageCrop();
    initImageEditOverlays();
    initBioEdit();
    initAboutEdit();
    initProjectEditModal();
    initResumeAdd();
    initModalCloseHandlers();
    initLightbox();
    initMobileNav();
    initMouseGlow();
    initEventGallery();
  }

  /* =========================================================
   *  5a. 3D ORBIT & BACKGROUND ANIMATION ENGINE
   * ========================================================= */
  let particleCanvas, particleCtx, particles, particleAnimId;
  let bgMode = localStorage.getItem('portfolio_bg_mode') || 'orbit'; // 'orbit', 'particles', 'off'

  function initParticles() {
    particleCanvas = document.getElementById('particle-canvas');
    if (!particleCanvas) return;
    particleCtx = particleCanvas.getContext('2d');

    function resize() {
      particleCanvas.width = particleCanvas.parentElement.clientWidth || window.innerWidth;
      particleCanvas.height = particleCanvas.parentElement.clientHeight || window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    // Initialize 2D Particles fallback array
    particles = [];
    var count = 60;
    for (var i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * particleCanvas.width,
        y: Math.random() * particleCanvas.height,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.6,
        r: 1.2 + Math.random() * 1.2
      });
    }

    // ---------------------------------------------------------
    // 3D Orbit Engine Configuration & Data Structures
    // ---------------------------------------------------------
    let time = 0;
    let mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };

    window.addEventListener('mousemove', function (e) {
      mouse.targetX = (e.clientX - window.innerWidth / 2) * 0.0004;
      mouse.targetY = (e.clientY - window.innerHeight / 2) * 0.0004;
    });

    // 5 Tilted 3D Orbit Line Rings with vibrant multi-color glowing palettes
    const orbitRings = [
      {
        r: 240,
        tiltX: 1.1, tiltY: 0.5, tiltZ: 0.2,
        speed: 0.008,
        color: 'rgba(255, 45, 85, opacity)',
        glowColor: '#ff2d55',
        width: 2.4,
        dashed: false,
        nodes: [0.1, 0.45, 0.8]
      },
      {
        r: 380,
        tiltX: -0.7, tiltY: 1.2, tiltZ: -0.4,
        speed: -0.006,
        color: 'rgba(0, 243, 255, opacity)',
        glowColor: '#00f3ff',
        width: 2.2,
        dashed: true,
        nodes: [0.2, 0.6, 0.9]
      },
      {
        r: 560,
        tiltX: 1.35, tiltY: -0.3, tiltZ: 0.8,
        speed: 0.004,
        color: 'rgba(255, 187, 0, opacity)',
        glowColor: '#ffbb00',
        width: 2.8,
        dashed: false,
        nodes: [0.05, 0.35, 0.7]
      },
      {
        r: 750,
        tiltX: -0.45, tiltY: 0.75, tiltZ: 1.1,
        speed: -0.003,
        color: 'rgba(0, 255, 160, opacity)',
        glowColor: '#00ffc8',
        width: 2.0,
        dashed: false,
        nodes: [0.15, 0.5, 0.85]
      },
      {
        r: 950,
        tiltX: 0.9, tiltY: -0.9, tiltZ: -0.5,
        speed: 0.002,
        color: 'rgba(168, 85, 247, opacity)',
        glowColor: '#a855f7',
        width: 1.8,
        dashed: true,
        nodes: [0.3, 0.75]
      }
    ];

    // 3D Wireframe Globe Definition (Latitude/Longitude Circles)
    const wireframeGlobes = [
      {
        ringIndex: 1, // Attached to Ring 2
        radius: 80,
        orbitSpeed: 0.006,
        selfRotSpeed: 0.015,
        latLines: 7,
        lonLines: 10,
        color: 'rgba(0, 243, 255, opacity)',
        glowColor: '#00f3ff'
      },
      {
        ringIndex: 0, // Attached to Ring 1
        radius: 55,
        orbitSpeed: -0.008,
        selfRotSpeed: 0.02,
        latLines: 6,
        lonLines: 8,
        color: 'rgba(255, 45, 85, opacity)',
        glowColor: '#ff2d55'
      },
      {
        ringIndex: 3, // Attached to Ring 4
        radius: 105,
        orbitSpeed: 0.003,
        selfRotSpeed: 0.01,
        latLines: 8,
        lonLines: 12,
        color: 'rgba(255, 187, 0, opacity)',
        glowColor: '#ffbb00'
      }
    ];

    // 3D Projection Matrix Transformation Function
    function project3D(x, y, z, rotX, rotY, rotZ, cx, cy) {
      let cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      let y1 = y * cosX - z * sinX;
      let z1 = y * sinX + z * cosX;

      let cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      let x2 = x * cosY + z1 * sinY;
      let z2 = -x * sinY + z1 * cosY;

      let cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);
      let x3 = x2 * cosZ - y1 * sinZ;
      let y3 = x2 * sinZ + y1 * cosZ;

      const focalLength = 750;
      const zOffset = z2 + focalLength;
      const scale = focalLength / Math.max(zOffset, 10);
      const px = cx + x3 * scale;
      const py = cy + y3 * scale;

      return { x: px, y: py, z: z2, scale: scale };
    }

    // Render Function for 3D Orbit Mode
    function draw3DOrbit() {
      const cx = particleCanvas.width / 2;
      const cy = particleCanvas.height / 2;
      time += 1;

      mouse.x += (mouse.targetX - mouse.x) * 0.05;
      mouse.y += (mouse.targetY - mouse.y) * 0.05;

      const baseRotX = 0.35 + mouse.y;
      const baseRotY = time * 0.0015 + mouse.x;
      const baseRotZ = 0.15;

      const activeGlobePos = [];

      // 1. Draw 3D Orbit Line Rings
      for (let rIdx = 0; rIdx < orbitRings.length; rIdx++) {
        const ring = orbitRings[rIdx];
        const rotX = baseRotX + ring.tiltX;
        const rotY = baseRotY + ring.tiltY;
        const rotZ = baseRotZ + ring.tiltZ;

        const segments = 120;
        const ringPoints = [];

        for (let s = 0; s <= segments; s++) {
          const theta = (s / segments) * Math.PI * 2;
          const rx = Math.cos(theta) * ring.r;
          const ry = Math.sin(theta) * ring.r;
          const rz = 0;
          const p = project3D(rx, ry, rz, rotX, rotY, rotZ, cx, cy);
          ringPoints.push(p);
        }

        // Draw Ring Segments with Vibrant 3D Depth Alpha & Glowing Lines
        particleCtx.lineWidth = ring.width;
        particleCtx.shadowBlur = 12;
        particleCtx.shadowColor = ring.glowColor;

        if (ring.dashed) {
          particleCtx.setLineDash([12, 10]);
        } else {
          particleCtx.setLineDash([]);
        }

        for (let i = 0; i < ringPoints.length - 1; i++) {
          const p1 = ringPoints[i];
          const p2 = ringPoints[i + 1];

          // Compute bright depth factor (lines in front are vivid, lines in back remain clearly visible)
          const depthAlpha = Math.min(Math.max((p1.scale - 0.35) * 0.95, 0.28), 0.88);
          particleCtx.strokeStyle = ring.color.replace('opacity', depthAlpha.toFixed(2));

          particleCtx.beginPath();
          particleCtx.moveTo(p1.x, p1.y);
          particleCtx.lineTo(p2.x, p2.y);
          particleCtx.stroke();
        }
        particleCtx.setLineDash([]);
        particleCtx.shadowBlur = 0;

        // Draw Orbiting Nodes & Light Pulses along Ring
        for (let n = 0; n < ring.nodes.length; n++) {
          const progress = (ring.nodes[n] + time * ring.speed) % 1;
          const nodeAngle = progress * Math.PI * 2;
          const nx = Math.cos(nodeAngle) * ring.r;
          const ny = Math.sin(nodeAngle) * ring.r;
          const np = project3D(nx, ny, 0, rotX, rotY, rotZ, cx, cy);

          const nodeAlpha = Math.min(Math.max((np.scale - 0.3) * 0.9, 0.35), 0.95);

          // Glowing Node Dot
          particleCtx.shadowBlur = 15;
          particleCtx.shadowColor = ring.glowColor;
          particleCtx.beginPath();
          particleCtx.arc(np.x, np.y, 4.5 * np.scale, 0, Math.PI * 2);
          particleCtx.fillStyle = ring.color.replace('opacity', nodeAlpha.toFixed(2));
          particleCtx.fill();

          // Outer Glow Pulse Circle
          particleCtx.beginPath();
          particleCtx.arc(np.x, np.y, (9 + Math.sin(time * 0.1 + n) * 4) * np.scale, 0, Math.PI * 2);
          particleCtx.strokeStyle = ring.color.replace('opacity', (nodeAlpha * 0.6).toFixed(2));
          particleCtx.lineWidth = 1.4;
          particleCtx.stroke();
          particleCtx.shadowBlur = 0;

          // Collect position for telemetry crosshairs
          if (n === 0) {
            activeGlobePos.push({ x: np.x, y: np.y, alpha: nodeAlpha });
          }
        }
      }

      // 2. Draw 3D Wireframe Globes / Spheres
      for (let gIdx = 0; gIdx < wireframeGlobes.length; gIdx++) {
        const g = wireframeGlobes[gIdx];
        const ring = orbitRings[g.ringIndex];
        const rotX = baseRotX + ring.tiltX;
        const rotY = baseRotY + ring.tiltY;
        const rotZ = baseRotZ + ring.tiltZ;

        const globeProgress = (time * g.orbitSpeed) % 1;
        const globeAngle = globeProgress * Math.PI * 2;
        const gCenterLocalX = Math.cos(globeAngle) * ring.r;
        const gCenterLocalY = Math.sin(globeAngle) * ring.r;
        const gCenterLocalZ = 0;

        const gCenterProj = project3D(gCenterLocalX, gCenterLocalY, gCenterLocalZ, rotX, rotY, rotZ, cx, cy);
        const selfRotY = time * g.selfRotSpeed;

        particleCtx.shadowBlur = 10;
        particleCtx.shadowColor = g.glowColor;

        // Draw Globe Latitude Lines (Horizontal Rings)
        for (let lat = 1; lat < g.latLines; lat++) {
          const phi = (lat / g.latLines) * Math.PI - Math.PI / 2;
          const latR = Math.cos(phi) * g.radius;
          const latY = Math.sin(phi) * g.radius;

          const latSegments = 30;
          particleCtx.beginPath();
          for (let s = 0; s <= latSegments; s++) {
            const theta = (s / latSegments) * Math.PI * 2 + selfRotY;
            const lx = Math.cos(theta) * latR;
            const lz = Math.sin(theta) * latR;

            const gp = project3D(gCenterLocalX + lx, gCenterLocalY + latY, gCenterLocalZ + lz, rotX, rotY, rotZ, cx, cy);
            if (s === 0) particleCtx.moveTo(gp.x, gp.y);
            else particleCtx.lineTo(gp.x, gp.y);
          }
          const globeAlpha = Math.min(Math.max((gCenterProj.scale - 0.35) * 0.85, 0.25), 0.75);
          particleCtx.strokeStyle = g.color.replace('opacity', globeAlpha.toFixed(2));
          particleCtx.lineWidth = 1.2;
          particleCtx.stroke();
        }

        // Draw Globe Longitude Lines (Vertical Meridian Rings)
        for (let lon = 0; lon < g.lonLines; lon++) {
          const lonAngle = (lon / g.lonLines) * Math.PI + selfRotY;
          const lonSegments = 30;
          particleCtx.beginPath();
          for (let s = 0; s <= lonSegments; s++) {
            const theta = (s / lonSegments) * Math.PI * 2;
            const lx = Math.cos(lonAngle) * Math.cos(theta) * g.radius;
            const ly = Math.sin(theta) * g.radius;
            const lz = Math.sin(lonAngle) * Math.cos(theta) * g.radius;

            const gp = project3D(gCenterLocalX + lx, gCenterLocalY + ly, gCenterLocalZ + lz, rotX, rotY, rotZ, cx, cy);
            if (s === 0) particleCtx.moveTo(gp.x, gp.y);
            else particleCtx.lineTo(gp.x, gp.y);
          }
          const globeAlpha = Math.min(Math.max((gCenterProj.scale - 0.35) * 0.8, 0.22), 0.70);
          particleCtx.strokeStyle = g.color.replace('opacity', globeAlpha.toFixed(2));
          particleCtx.lineWidth = 1.1;
          particleCtx.stroke();
        }
        particleCtx.shadowBlur = 0;
      }

      // 3. Draw Telemetry Connecting Lines between Nodes
      if (activeGlobePos.length >= 2) {
        particleCtx.setLineDash([6, 6]);
        particleCtx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
        particleCtx.lineWidth = 1.0;
        particleCtx.beginPath();
        particleCtx.moveTo(activeGlobePos[0].x, activeGlobePos[0].y);
        for (let i = 1; i < activeGlobePos.length; i++) {
          particleCtx.lineTo(activeGlobePos[i].x, activeGlobePos[i].y);
        }
        particleCtx.stroke();
        particleCtx.setLineDash([]);
      }
    }

    // Main Canvas Render Loop
    function renderLoop() {
      particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);

      if (bgMode === 'orbit') {
        draw3DOrbit();
      } else if (bgMode === 'particles') {
        // Original Particle Network logic
        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > particleCanvas.width) p.vx *= -1;
          if (p.y < 0 || p.y > particleCanvas.height) p.vy *= -1;

          particleCtx.beginPath();
          particleCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          particleCtx.fillStyle = 'rgba(255, 45, 85, 0.4)';
          particleCtx.fill();

          for (var j = i + 1; j < particles.length; j++) {
            var q = particles[j];
            var dx = p.x - q.x;
            var dy = p.y - q.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 140) {
              particleCtx.beginPath();
              particleCtx.moveTo(p.x, p.y);
              particleCtx.lineTo(q.x, q.y);
              particleCtx.strokeStyle = 'rgba(255, 45, 85, ' + (1 - dist / 140) * 0.2 + ')';
              particleCtx.lineWidth = 0.5;
              particleCtx.stroke();
            }
          }
        }
      }

      particleAnimId = requestAnimationFrame(renderLoop);
    }

    // Initialize & Bind Toggle Button
    const toggleBtn = document.getElementById('bg-orbit-toggle-btn');
    function updateBtnState() {
      if (!toggleBtn) return;
      const textSpan = toggleBtn.querySelector('.orbit-text');
      const iconSpan = toggleBtn.querySelector('.orbit-icon');

      toggleBtn.classList.remove('mode-particles', 'mode-off');
      if (bgMode === 'orbit') {
        if (textSpan) textSpan.textContent = '3D ORBIT';
        if (iconSpan) iconSpan.textContent = '🌐';
      } else if (bgMode === 'particles') {
        toggleBtn.classList.add('mode-particles');
        if (textSpan) textSpan.textContent = 'PARTICLES';
        if (iconSpan) iconSpan.textContent = '✨';
      } else {
        toggleBtn.classList.add('mode-off');
        if (textSpan) textSpan.textContent = 'BG OFF';
        if (iconSpan) iconSpan.textContent = '🚫';
      }
    }

    if (toggleBtn) {
      updateBtnState();
      toggleBtn.addEventListener('click', function () {
        if (bgMode === 'orbit') bgMode = 'particles';
        else if (bgMode === 'particles') bgMode = 'off';
        else bgMode = 'orbit';

        localStorage.setItem('portfolio_bg_mode', bgMode);
        updateBtnState();
      });
    }

    renderLoop();
  }

  /* =========================================================
   *  5b. TYPING ANIMATION
   * ========================================================= */
  function initTypingAnimation() {
    var titles = [
      'Cyber Security Professional',
      'Penetration Tester',
      'SOC Analyst',
      'Ethical Hacker',
      'Threat Hunter'
    ];
    var el = document.getElementById('typed-title');
    if (!el) return;

    var titleIdx = 0;
    var charIdx = 0;
    var deleting = false;

    function tick() {
      var current = titles[titleIdx];
      if (!deleting) {
        el.textContent = current.substring(0, charIdx + 1);
        charIdx++;
        if (charIdx === current.length) {
          deleting = true;
          setTimeout(tick, 1800);
          return;
        }
        setTimeout(tick, 100);
      } else {
        el.textContent = current.substring(0, charIdx);
        charIdx--;
        if (charIdx < 0) {
          deleting = false;
          charIdx = 0;
          titleIdx = (titleIdx + 1) % titles.length;
          setTimeout(tick, 400);
          return;
        }
        setTimeout(tick, 50);
      }
    }
    tick();
  }

  /* =========================================================
   *  5c. COUNTERS
   * ========================================================= */
  function initCounters() {
    var counters = document.querySelectorAll('.stat-number');
    counters.forEach(function (el) {
      var target = parseInt(el.getAttribute('data-target'), 10) || 0;
      var duration = 2000;
      var start = 0;
      var startTime = null;

      function step(timestamp) {
        if (!startTime) startTime = timestamp;
        var progress = Math.min((timestamp - startTime) / duration, 1);
        el.textContent = Math.floor(progress * target);
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          el.textContent = target;
        }
      }
      requestAnimationFrame(step);
    });
  }

  /* =========================================================
   *  5d. SKILL BARS
   * ========================================================= */
  function initSkillBars() {
    var fills = document.querySelectorAll('.skill-fill');
    fills.forEach(function (el) {
      var level = el.getAttribute('data-level') || 0;
      setTimeout(function () {
        el.style.width = level + '%';
      }, 300);
    });
  }

  /* =========================================================
   *  5e. SCROLL ANIMATIONS
   * ========================================================= */
  function initScrollAnimations() {
    var sections = document.querySelectorAll('section');
    if (!sections.length) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    }, { threshold: 0.1 });
    sections.forEach(function (s) { observer.observe(s); });
  }

  /* =========================================================
   *  5f. PROFILE PIC
   * ========================================================= */
  function loadSavedImages() {
    var dp = localStorage.getItem('portfolio_dp');
    if (dp) { var el = document.getElementById('profile-photo'); if (el) el.src = dp; }
    var ab = localStorage.getItem('portfolio_about_img');
    if (ab) { var el2 = document.getElementById('about-photo'); if (el2) el2.src = ab; }
    var ct = localStorage.getItem('portfolio_contact_img');
    if (ct) { var el3 = document.getElementById('contact-photo'); if (el3) el3.src = ct; }
  }

  /* =========================================================
   *  6. DEFAULT PROJECTS DATA
   * ========================================================= */
  var defaultProjects = [
    {
      id: 'p1',
      title: 'Keystroke Dynamics Authentication',
      short: 'Behavioral security layer using typing rhythm analysis with 90%+ anomaly detection accuracy. Patent Filed.',
      desc: 'Built a passive, zero-interaction security layer for servers and enterprise endpoints that continuously profiles each user\u2019s typing rhythm, dwell time, and flight time. Creates a per-user behavioral baseline and flags or blocks sessions with deviating patterns \u2014 defending against credential theft and insider threats. This project has been filed for a patent recognizing its innovative approach to behavioral biometric authentication.',
      tech: ['Python', 'ML', 'Isolation Forest', 'AES-256'],
      features: ['90%+ anomaly detection accuracy', 'Per-user behavioral baseline profiling', 'AES-256 encrypted biometric templates', 'Adaptive drift detection & re-enrollment', 'Real-time session monitoring', 'Patent Filed \u2014 Innovative behavioral authentication'],
      patentFiled: true,
      screenshots: [],
      howItWorks: [
        { img: 'PICTURES/KEYSTRock/1 main page .png', caption: 'Main Dashboard', desc: 'The landing interface of the Keystroke Dynamics system — providing access to enrollment, testing, and model training modules.' },
        { img: 'PICTURES/KEYSTRock/2 capture .png', caption: 'Typing Capture', desc: 'User types a passphrase while the system captures keystroke timing data including dwell time, flight time, and typing rhythm patterns.' },
        { img: 'PICTURES/KEYSTRock/3 captured .png', caption: 'Data Captured', desc: 'Raw biometric data successfully captured — keystroke features extracted and stored for baseline profiling.' },
        { img: 'PICTURES/KEYSTRock/4 model train .png', caption: 'Model Training', desc: 'Isolation Forest ML model trains on the captured behavioral data to build a unique per-user authentication baseline.' },
        { img: 'PICTURES/KEYSTRock/5 Wrong .png', caption: 'Authentication Failed', desc: 'When typing patterns deviate from the baseline — the system detects anomalous behavior and denies access.' },
        { img: 'PICTURES/KEYSTRock/6 RIGHT .png', caption: 'Authentication Passed', desc: 'Typing patterns match the enrolled baseline — identity verified successfully through behavioral biometrics.' }
      ],
      link: 'https://github.com/parmindersinghbti',
      img: 'PICTURES/KEYSTRock/1 main page .png'
    },
    {
      id: 'p2',
      title: 'CyberNet Scanner',
      short: 'Unified 5 security tools into one automated pipeline, cutting manual reporting time by 60%.',
      desc: 'Unified Nmap, Nessus, OpenVAS, Nikto, Nuclei into a single automated pipeline with real-time alerting. Added an intelligent suggestion engine for system hardening and integrated a historical attack database for predictive risk scoring.',
      tech: ['Python', 'Nmap', 'Nessus', 'Nikto', 'Nuclei', 'OpenVAS'],
      features: ['5 tools unified into single pipeline', 'Real-time alerting system', 'Intelligent hardening suggestions', 'Historical attack database', '60% reduction in manual reporting'],
      screenshots: [],
      link: 'https://github.com/parmindersinghbti',
      img: ''
    },
    {
      id: 'p3',
      title: 'SMS Kavach',
      short: 'Android app to detect and auto-delete fraudulent SMS using ML and NLP.',
      desc: 'Built an Android app to detect and auto-delete fraudulent SMS messages. Trained a supervised ML model on labeled real/spam data using NLP techniques, enabling real-time classification and automatic deletion to protect users from phishing and scam threats.',
      tech: ['Python', 'ML', 'NLP', 'scikit-learn', 'Android'],
      features: ['Real-time SMS classification', 'Auto-delete fraudulent messages', 'NLP-powered text analysis', 'Supervised ML model', 'Anti-phishing protection'],
      screenshots: [],
      link: 'https://github.com/parmindersinghbti',
      img: ''
    }
  ];

  /* =========================================================
   *  7. ACCESS GRANTED/DENIED POPUP (Sudo Login Feedback)
   * ========================================================= */
  function showAccessPopup(granted) {
    var popup = document.getElementById('access-result-popup');
    var textEl = document.getElementById('access-popup-text');
    if (!popup || !textEl) return;

    textEl.innerHTML = '';
    popup.classList.remove('denied');
    if (!granted) popup.classList.add('denied');
    popup.classList.remove('hidden');

    var lines = granted
      ? [
        { text: '> Verifying credentials...', cls: '' },
        { text: '> Authentication successful', cls: '' },
        { text: '> Elevating privileges to root...', cls: '' },
        { text: '> [\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588] 100%', cls: '' },
        { text: '> ACCESS GRANTED', cls: 'success' }
      ]
      : [
        { text: '> Verifying credentials...', cls: '' },
        { text: '> Authentication failed', cls: '' },
        { text: '> [ERROR] Invalid username or password', cls: '' },
        { text: '> ACCESS DENIED', cls: 'failed' }
      ];

    var lineIdx = 0;
    function typeLine() {
      if (lineIdx >= lines.length) {
        if (granted) playAccessGranted();
        setTimeout(function () {
          popup.classList.add('hidden');
        }, granted ? 1200 : 1500);
        return;
      }

      var lineData = lines[lineIdx];
      var div = document.createElement('div');
      if (lineData.cls) div.classList.add(lineData.cls);
      textEl.appendChild(div);

      var ci = 0;
      function typeChar() {
        if (ci < lineData.text.length) {
          div.textContent += lineData.text[ci];
          ci++;
          setTimeout(typeChar, 20);
        } else {
          lineIdx++;
          setTimeout(typeLine, 150);
        }
      }
      typeChar();
    }
    typeLine();
  }

  /* =========================================================
   *  8. RENDER PROJECTS
   * ========================================================= */
  function loadProjects() {
    var stored = localStorage.getItem('portfolio_projects');
    if (stored) {
      try { projects = JSON.parse(stored); } catch (e) { projects = defaultProjects.slice(); }
    } else {
      projects = defaultProjects.slice();
    }
    renderProjectCards();
  }

  function renderProjectCards() {
    var container = document.getElementById('project-cards');
    if (!container) return;
    container.innerHTML = '';

    projects.forEach(function (proj) {
      var card = document.createElement('div');
      card.classList.add('project-card');
      card.setAttribute('data-id', proj.id);

      var html = '';
      if (proj.img) {
        html += '<div class="project-card-img-wrap">';
        html += '<img src="' + escHtml(proj.img) + '" alt="' + escHtml(proj.title) + '" class="project-card-img">';
        if (proj.patentFiled) {
          html += '<div class="patent-badge-card"><span class="patent-icon">📜</span> PATENT FILED</div>';
        }
        html += '</div>';
      } else if (proj.patentFiled) {
        html += '<div class="project-card-img-wrap no-img"><div class="patent-badge-card"><span class="patent-icon">📜</span> PATENT FILED</div></div>';
      }
      html += '<div class="project-card-body">';
      html += '<h3>' + escHtml(proj.title) + '</h3>';
      if (proj.patentFiled) {
        html += '<div class="patent-inline-badge"><span>📜</span> Patent Filed</div>';
      }
      html += '<div class="project-card-tech">';
      proj.tech.forEach(function (t) {
        html += '<span class="tech-tag">' + escHtml(t) + '</span>';
      });
      html += '</div>';
      html += '<p>' + escHtml(proj.short) + '</p>';
      html += '</div>';
      // Admin edit/delete buttons
      html += '<div class="project-card-admin">';
      html += '<button class="btn btn-sm proj-edit-btn" data-id="' + proj.id + '">✏️ Edit</button>';
      html += '<button class="btn btn-sm btn-danger proj-del-btn" data-id="' + proj.id + '">🗑️ Delete</button>';
      html += '</div>';

      card.innerHTML = html;

      card.querySelector('.project-card-body').addEventListener('click', function () {
        openProjectDetail(proj);
      });
      var editBtn = card.querySelector('.proj-edit-btn');
      if (editBtn) editBtn.addEventListener('click', function (e) { e.stopPropagation(); openEditProject(proj.id); });
      var delBtn = card.querySelector('.proj-del-btn');
      if (delBtn) delBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (confirm('Delete "' + proj.title + '"?')) {
          projects = projects.filter(function (p) { return p.id !== proj.id; });
          localStorage.setItem('portfolio_projects', JSON.stringify(projects));
          renderProjectCards();
        }
      });
      container.appendChild(card);
    });

    // Add project card (admin only)
    var addCard = document.createElement('div');
    addCard.classList.add('project-card-add');
    addCard.innerHTML = '<span class="add-icon">+</span><span>ADD PROJECT</span>';
    addCard.addEventListener('click', function () { openEditProject(null); });
    container.appendChild(addCard);
  }

  /* =========================================================
   *  9. PROJECT DETAIL MODAL
   * ========================================================= */
  function openProjectDetail(proj) {
    var modal = document.getElementById('project-detail-modal');
    if (!modal) return;

    currentDetailProjectId = proj.id;

    var detailHero = document.getElementById('detail-hero');
    var detailImg = document.getElementById('detail-img');
    var detailTitle = document.getElementById('detail-title');
    var detailTech = document.getElementById('detail-tech');
    var detailDesc = document.getElementById('detail-desc');
    var detailLink = document.getElementById('detail-link');
    var detailFeatures = document.getElementById('detail-features');
    var detailFeaturesSection = document.getElementById('detail-features-section');
    var detailScreenshots = document.getElementById('detail-screenshots');
    var detailScreenshotsSection = document.getElementById('detail-screenshots-section');
    var detailEditBtn = document.getElementById('detail-edit-btn');
    var detailAddSsBtn = document.getElementById('detail-add-ss-btn');
    var detailHeroBadge = document.getElementById('detail-hero-badge');

    // Hero image
    if (detailHero && detailImg) {
      if (proj.img) {
        detailImg.src = proj.img;
        detailImg.style.display = 'block';
        detailHero.classList.remove('no-image');
      } else {
        detailImg.style.display = 'none';
        detailHero.classList.add('no-image');
      }
    }

    // Hero badge (tech count)
    if (detailHeroBadge) {
      detailHeroBadge.innerHTML = '';
      var badgeSpan = document.createElement('span');
      badgeSpan.className = 'tech-tag';
      badgeSpan.textContent = proj.tech.length + ' TECHNOLOGIES';
      detailHeroBadge.appendChild(badgeSpan);
    }

    // Title
    if (detailTitle) detailTitle.textContent = proj.title;

    // Patent badge in detail
    var existingPatentBadge = document.getElementById('detail-patent-badge');
    if (existingPatentBadge) existingPatentBadge.remove();
    if (proj.patentFiled && detailTitle) {
      var patentBadge = document.createElement('div');
      patentBadge.id = 'detail-patent-badge';
      patentBadge.className = 'detail-patent-badge';
      patentBadge.innerHTML = '<span class="patent-glow-icon">📜</span><span>PATENT FILED</span>';
      detailTitle.insertAdjacentElement('afterend', patentBadge);
    }

    // Tech tags
    if (detailTech) {
      detailTech.innerHTML = '';
      proj.tech.forEach(function (t) {
        var span = document.createElement('span');
        span.classList.add('tech-tag');
        span.textContent = t;
        detailTech.appendChild(span);
      });
    }

    // Description
    if (detailDesc) detailDesc.textContent = proj.desc || 'No description available.';

    // How It Works flow section
    var existingHIW = document.getElementById('detail-how-it-works');
    if (existingHIW) existingHIW.remove();
    var howItWorks = proj.howItWorks || [];
    if (howItWorks.length > 0) {
      var hiwSection = document.createElement('div');
      hiwSection.className = 'detail-section';
      hiwSection.id = 'detail-how-it-works';
      var hiwHeader = document.createElement('div');
      hiwHeader.className = 'detail-section-header';
      hiwHeader.innerHTML = '<span class="detail-section-icon">🔄</span><span>HOW IT WORKS</span>';
      hiwSection.appendChild(hiwHeader);

      var flowContainer = document.createElement('div');
      flowContainer.className = 'hiw-flow';

      howItWorks.forEach(function (step, idx) {
        var stepEl = document.createElement('div');
        stepEl.className = 'hiw-step';
        stepEl.innerHTML =
          '<div class="hiw-step-number"><span>' + (idx + 1) + '</span></div>' +
          '<div class="hiw-step-img-wrap">' +
            '<img src="' + escHtml(step.img) + '" alt="' + escHtml(step.caption) + '" class="hiw-step-img">' +
          '</div>' +
          '<div class="hiw-step-info">' +
            '<h4 class="hiw-step-caption">' + escHtml(step.caption) + '</h4>' +
            '<p class="hiw-step-desc">' + escHtml(step.desc) + '</p>' +
          '</div>';

        // Clicking the image opens lightbox
        stepEl.querySelector('.hiw-step-img').addEventListener('click', (function (i) {
          return function () {
            var imgs = howItWorks.map(function (s) { return s.img; });
            openLightbox(imgs, i);
          };
        })(idx));

        flowContainer.appendChild(stepEl);

        // Add connector arrow between steps
        if (idx < howItWorks.length - 1) {
          var connector = document.createElement('div');
          connector.className = 'hiw-connector';
          connector.innerHTML = '<div class="hiw-connector-line"></div><div class="hiw-connector-arrow">▼</div>';
          flowContainer.appendChild(connector);
        }
      });

      hiwSection.appendChild(flowContainer);

      // Insert after description section, before features
      var detailFeaturesSection2 = document.getElementById('detail-features-section');
      if (detailFeaturesSection2 && detailFeaturesSection2.parentNode) {
        detailFeaturesSection2.parentNode.insertBefore(hiwSection, detailFeaturesSection2);
      }
    }

    // Features
    var features = proj.features || [];
    if (detailFeatures) {
      detailFeatures.innerHTML = '';
      features.forEach(function (f) {
        var li = document.createElement('li');
        li.textContent = f;
        detailFeatures.appendChild(li);
      });
    }
    if (detailFeaturesSection) {
      detailFeaturesSection.style.display = features.length > 0 ? 'block' : 'none';
    }

    // Screenshots
    var screenshots = proj.screenshots || [];
    if (detailScreenshots) {
      detailScreenshots.innerHTML = '';
      if (screenshots.length === 0) {
        var emptyDiv = document.createElement('div');
        emptyDiv.className = 'detail-ss-empty';
        emptyDiv.textContent = 'No screenshots yet';
        detailScreenshots.appendChild(emptyDiv);
      } else {
        screenshots.forEach(function (ssData, idx) {
          var item = document.createElement('div');
          item.className = 'detail-ss-item';
          var img = document.createElement('img');
          img.src = ssData;
          img.alt = 'Screenshot ' + (idx + 1);
          img.addEventListener('click', function () {
            openLightbox(screenshots, idx);
          });
          item.appendChild(img);

          // Admin delete button
          var delBtn = document.createElement('button');
          delBtn.className = 'detail-ss-delete';
          delBtn.innerHTML = '\u00d7';
          delBtn.title = 'Delete screenshot';
          delBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (confirm('Delete this screenshot?')) {
              deleteProjectScreenshot(proj.id, idx);
            }
          });
          item.appendChild(delBtn);
          detailScreenshots.appendChild(item);
        });
      }
    }

    // Link
    if (detailLink) {
      if (proj.link) {
        detailLink.href = proj.link;
        detailLink.classList.remove('hidden');
        detailLink.style.display = 'inline-flex';
      } else {
        detailLink.classList.add('hidden');
        detailLink.style.display = 'none';
      }
    }

    // Admin edit button
    if (detailEditBtn) {
      detailEditBtn.onclick = function () {
        modal.classList.add('hidden');
        openEditProject(proj.id);
      };
    }

    // Admin add screenshot button
    if (detailAddSsBtn) {
      detailAddSsBtn.onclick = function () {
        addProjectScreenshot(proj.id);
      };
    }

    modal.classList.remove('hidden');
  }

  /* =========================================================
   *  9b. SCREENSHOT MANAGEMENT
   * ========================================================= */
  function addProjectScreenshot(projectId) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.addEventListener('change', function (e) {
      var files = Array.from(e.target.files);
      if (!files.length) return;

      var proj = projects.find(function (p) { return p.id === projectId; });
      if (!proj) return;
      if (!proj.screenshots) proj.screenshots = [];

      var loaded = 0;
      files.forEach(function (file) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          proj.screenshots.push(ev.target.result);
          loaded++;
          if (loaded === files.length) {
            localStorage.setItem('portfolio_projects', JSON.stringify(projects));
            // Refresh the detail modal
            openProjectDetail(proj);
          }
        };
        reader.readAsDataURL(file);
      });
    });
    input.click();
  }

  function deleteProjectScreenshot(projectId, index) {
    var proj = projects.find(function (p) { return p.id === projectId; });
    if (!proj || !proj.screenshots) return;
    proj.screenshots.splice(index, 1);
    localStorage.setItem('portfolio_projects', JSON.stringify(projects));
    openProjectDetail(proj);
  }

  /* =========================================================
   *  9c. SCREENSHOT LIGHTBOX
   * ========================================================= */
  function openLightbox(images, startIndex) {
    var lightbox = document.getElementById('screenshot-lightbox');
    var img = document.getElementById('lightbox-img');
    var counter = document.getElementById('lightbox-counter');
    if (!lightbox || !img) return;

    lightboxImages = images;
    lightboxIndex = startIndex || 0;
    updateLightboxImage();
    lightbox.classList.remove('hidden');
  }

  function closeLightbox() {
    var lightbox = document.getElementById('screenshot-lightbox');
    if (lightbox) lightbox.classList.add('hidden');
  }

  function updateLightboxImage() {
    var img = document.getElementById('lightbox-img');
    var counter = document.getElementById('lightbox-counter');
    if (!img || !lightboxImages.length) return;
    img.src = lightboxImages[lightboxIndex];
    if (counter) {
      counter.textContent = (lightboxIndex + 1) + ' / ' + lightboxImages.length;
    }
    // Show/hide nav buttons
    var prevBtn = document.getElementById('lightbox-prev');
    var nextBtn = document.getElementById('lightbox-next');
    if (prevBtn) prevBtn.style.display = lightboxImages.length > 1 ? 'flex' : 'none';
    if (nextBtn) nextBtn.style.display = lightboxImages.length > 1 ? 'flex' : 'none';
  }

  function initLightbox() {
    var closeBtn = document.getElementById('lightbox-close');
    var prevBtn = document.getElementById('lightbox-prev');
    var nextBtn = document.getElementById('lightbox-next');
    var backdrop = document.querySelector('#screenshot-lightbox .lightbox-backdrop');

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (backdrop) backdrop.addEventListener('click', closeLightbox);
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        lightboxIndex = (lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length;
        updateLightboxImage();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        lightboxIndex = (lightboxIndex + 1) % lightboxImages.length;
        updateLightboxImage();
      });
    }

    // Keyboard navigation
    document.addEventListener('keydown', function (e) {
      var lightbox = document.getElementById('screenshot-lightbox');
      if (!lightbox || lightbox.classList.contains('hidden')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft' && prevBtn) prevBtn.click();
      if (e.key === 'ArrowRight' && nextBtn) nextBtn.click();
    });
  }

  /* =========================================================
   *  10. RENDER RESUMES
   * ========================================================= */
  var defaultResumes = [
    { id: 'r1', title: 'Cybersecurity Resume', data: null, filename: 'Resume.pdf', localPath: 'RESUME/Resume.pdf' }
  ];

  function loadResumes() {
    var stored = localStorage.getItem('portfolio_resumes');
    if (stored) {
      try { resumes = JSON.parse(stored); } catch (e) { resumes = defaultResumes.slice(); }
    } else {
      resumes = defaultResumes.slice();
    }
    renderResumeCards();
  }

  function renderResumeCards() {
    var container = document.getElementById('resume-cards');
    if (!container) return;
    container.innerHTML = '';

    if (!resumes.length) {
      container.innerHTML = '<p class="empty-msg">No resumes uploaded yet</p>';
      return;
    }

    resumes.forEach(function (r) {
      var card = document.createElement('div');
      card.classList.add('resume-card');

      var downloadHref = '';
      var downloadAttr = '';
      if (r.data) {
        downloadHref = r.data;
        downloadAttr = r.filename || 'resume.pdf';
      } else if (r.localPath) {
        downloadHref = r.localPath;
        downloadAttr = r.filename || 'resume.pdf';
      }

      var html = '<div class="resume-icon">\uD83D\uDCC4</div>';
      html += '<h4>' + escHtml(r.title) + '</h4>';
      html += '<div class="resume-actions">';
      html += '<a class="btn btn-sm" href="' + escHtml(downloadHref) + '" download="' + escHtml(downloadAttr) + '">Download</a>';
      html += '<button class="btn btn-sm btn-danger resume-delete-btn" data-id="' + r.id + '">Delete</button>';
      html += '</div>';

      card.innerHTML = html;
      container.appendChild(card);
    });

    container.querySelectorAll('.resume-delete-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-id');
        if (confirm('Delete this resume?')) {
          resumes = resumes.filter(function (r) { return r.id !== id; });
          localStorage.setItem('portfolio_resumes', JSON.stringify(resumes));
          renderResumeCards();
          renderAdminResumes();
        }
      });
    });
  }

  /* =========================================================
   *  11. ADMIN AUTH (SUDO USER)
   * ========================================================= */
  var ADMIN_USER = 'vortex';
  var ADMIN_PASS = 'Vortex120';

  function enableAdminMode() {
    adminLoggedIn = true;
    sessionStorage.setItem('admin_logged_in', 'true');
    document.body.classList.add('admin-mode');
    var bar = document.getElementById('admin-mode-bar');
    if (bar) bar.classList.remove('hidden');
    var sudoBtn = document.getElementById('sudo-user-btn');
    if (sudoBtn) sudoBtn.classList.add('active');
    renderProjectCards();
  }

  function disableAdminMode() {
    adminLoggedIn = false;
    sessionStorage.removeItem('admin_logged_in');
    document.body.classList.remove('admin-mode');
    var bar = document.getElementById('admin-mode-bar');
    if (bar) bar.classList.add('hidden');
    var sudoBtn = document.getElementById('sudo-user-btn');
    if (sudoBtn) sudoBtn.classList.remove('active');
    renderProjectCards();
  }

  function initAdminAuth() {
    if (sessionStorage.getItem('admin_logged_in') === 'true') {
      enableAdminMode();
    }

    var sudoBtn = document.getElementById('sudo-user-btn');
    var loginModal = document.getElementById('sudo-login-modal');
    var loginForm = document.getElementById('sudo-login-form');
    var loginError = document.getElementById('sudo-login-error');
    var loginClose = document.getElementById('sudo-login-close');
    var logoutBtn = document.getElementById('admin-logout-btn');

    if (sudoBtn) {
      sudoBtn.addEventListener('click', function () {
        if (adminLoggedIn) {
          disableAdminMode();
        } else {
          if (loginModal) loginModal.classList.remove('hidden');
          if (loginError) loginError.classList.add('hidden');
        }
      });
    }

    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var user = document.getElementById('sudo-username');
        var pass = document.getElementById('sudo-password');
        if (user && pass && user.value === ADMIN_USER && pass.value === ADMIN_PASS) {
          if (loginModal) loginModal.classList.add('hidden');
          loginForm.reset();
          showAccessPopup(true);
          setTimeout(function () { enableAdminMode(); }, 2500);
        } else {
          if (loginModal) loginModal.classList.add('hidden');
          loginForm.reset();
          showAccessPopup(false);
        }
      });
    }

    if (loginClose) {
      loginClose.addEventListener('click', function () {
        if (loginModal) loginModal.classList.add('hidden');
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        disableAdminMode();
      });
    }
  }

  /* =========================================================
   *  12. IMAGE CROP/PREVIEW SYSTEM
   * ========================================================= */
  var cropState = {
    targetImgId: null,
    imgData: null,
    zoom: 100,
    offsetX: 0,
    offsetY: 0,
    dragging: false,
    startX: 0,
    startY: 0,
    shape: 'circle',
    baseScale: 1,       // scale to fit image into container (cover)
    naturalW: 0,
    naturalH: 0
  };

  function initImageCrop() {
    var container = document.getElementById('crop-container');
    var cropImg = document.getElementById('crop-image');
    var zoomSlider = document.getElementById('crop-zoom');
    var zoomVal = document.getElementById('crop-zoom-val');
    var saveBtn = document.getElementById('crop-save');
    var cancelBtn = document.getElementById('crop-cancel');
    var closeBtn = document.getElementById('crop-close');
    var modal = document.getElementById('image-crop-modal');

    // Shape buttons
    document.querySelectorAll('.crop-shape-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.crop-shape-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        cropState.shape = btn.getAttribute('data-shape');
        if (container) {
          container.classList.remove('square', 'wide');
          if (cropState.shape !== 'circle') container.classList.add(cropState.shape);
        }
        // Recalculate base scale for new container dimensions
        recalcBaseScale();
        cropState.offsetX = 0;
        cropState.offsetY = 0;
        applyCropTransform();
      });
    });

    if (zoomSlider) {
      zoomSlider.addEventListener('input', function () {
        cropState.zoom = parseInt(zoomSlider.value);
        if (zoomVal) zoomVal.textContent = cropState.zoom + '%';
        applyCropTransform();
      });
    }

    // Drag to pan (mouse)
    if (container) {
      container.addEventListener('mousedown', function (e) {
        cropState.dragging = true;
        cropState.startX = e.clientX - cropState.offsetX;
        cropState.startY = e.clientY - cropState.offsetY;
        e.preventDefault();
      });
      window.addEventListener('mousemove', function (e) {
        if (!cropState.dragging) return;
        cropState.offsetX = e.clientX - cropState.startX;
        cropState.offsetY = e.clientY - cropState.startY;
        applyCropTransform();
      });
      window.addEventListener('mouseup', function () { cropState.dragging = false; });

      // Touch support for mobile
      container.addEventListener('touchstart', function (e) {
        if (e.touches.length === 1) {
          cropState.dragging = true;
          cropState.startX = e.touches[0].clientX - cropState.offsetX;
          cropState.startY = e.touches[0].clientY - cropState.offsetY;
          e.preventDefault();
        }
      }, { passive: false });
      window.addEventListener('touchmove', function (e) {
        if (!cropState.dragging || e.touches.length !== 1) return;
        cropState.offsetX = e.touches[0].clientX - cropState.startX;
        cropState.offsetY = e.touches[0].clientY - cropState.startY;
        applyCropTransform();
      });
      window.addEventListener('touchend', function () { cropState.dragging = false; });

      // Scroll to zoom
      container.addEventListener('wheel', function (e) {
        e.preventDefault();
        cropState.zoom = Math.max(50, Math.min(300, cropState.zoom + (e.deltaY < 0 ? 10 : -10)));
        if (zoomSlider) zoomSlider.value = cropState.zoom;
        if (zoomVal) zoomVal.textContent = cropState.zoom + '%';
        applyCropTransform();
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d');
        var containerEl = document.getElementById('crop-container');
        var contW = containerEl ? containerEl.offsetWidth : 300;
        var contH = containerEl ? containerEl.offsetHeight : 300;

        // Output canvas matches container dimensions
        canvas.width = contW;
        canvas.height = contH;

        var img = new Image();
        img.src = cropState.imgData;
        img.onload = function () {
          var totalScale = cropState.baseScale * (cropState.zoom / 100);
          var drawW = img.naturalWidth * totalScale;
          var drawH = img.naturalHeight * totalScale;
          // Center the image, then apply offset
          var dx = (contW - drawW) / 2 + cropState.offsetX;
          var dy = (contH - drawH) / 2 + cropState.offsetY;

          // For circle shape, clip to circle
          if (cropState.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(contW / 2, contH / 2, Math.min(contW, contH) / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
          }

          ctx.drawImage(img, dx, dy, drawW, drawH);
          var result = canvas.toDataURL('image/jpeg', 0.92);
          var target = document.getElementById(cropState.targetImgId);
          if (target) target.src = result;
          if (cropState.targetImgId === 'profile-photo') localStorage.setItem('portfolio_dp', result);
          if (cropState.targetImgId === 'about-photo') localStorage.setItem('portfolio_about_img', result);
          if (cropState.targetImgId === 'contact-photo') localStorage.setItem('portfolio_contact_img', result);
          if (modal) modal.classList.add('hidden');
        };
      });
    }

    function closeCrop() { if (modal) modal.classList.add('hidden'); }
    if (cancelBtn) cancelBtn.addEventListener('click', closeCrop);
    if (closeBtn) closeBtn.addEventListener('click', closeCrop);
  }

  function recalcBaseScale() {
    var container = document.getElementById('crop-container');
    if (!container || !cropState.naturalW || !cropState.naturalH) return;
    var contW = container.offsetWidth;
    var contH = container.offsetHeight;
    // "Cover" mode: scale so image fully covers the container
    cropState.baseScale = Math.max(contW / cropState.naturalW, contH / cropState.naturalH);
  }

  function applyCropTransform() {
    var cropImg = document.getElementById('crop-image');
    if (!cropImg || !cropState.naturalW) return;
    var totalScale = cropState.baseScale * (cropState.zoom / 100);
    var displayW = cropState.naturalW * totalScale;
    var displayH = cropState.naturalH * totalScale;
    cropImg.style.width = displayW + 'px';
    cropImg.style.height = displayH + 'px';
    cropImg.style.transform = 'translate(calc(-50% + ' + cropState.offsetX + 'px), calc(-50% + ' + cropState.offsetY + 'px))';
  }

  function openCropModal(targetImgId, file) {
    var modal = document.getElementById('image-crop-modal');
    var cropImg = document.getElementById('crop-image');
    var zoomSlider = document.getElementById('crop-zoom');
    var zoomVal = document.getElementById('crop-zoom-val');
    var container = document.getElementById('crop-container');
    if (!modal || !cropImg) return;

    cropState.targetImgId = targetImgId;
    cropState.zoom = 100;
    cropState.offsetX = 0;
    cropState.offsetY = 0;
    if (zoomSlider) zoomSlider.value = 100;
    if (zoomVal) zoomVal.textContent = '100%';
    if (container) { container.classList.remove('square', 'wide'); }
    document.querySelectorAll('.crop-shape-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-shape') === 'circle');
    });
    cropState.shape = 'circle';

    var reader = new FileReader();
    reader.onload = function (ev) {
      cropState.imgData = ev.target.result;
      // Load the image to get natural dimensions before displaying
      var tempImg = new Image();
      tempImg.onload = function () {
        cropState.naturalW = tempImg.naturalWidth;
        cropState.naturalH = tempImg.naturalHeight;
        cropImg.src = cropState.imgData;
        // Show the modal first so container has dimensions
        modal.classList.remove('hidden');
        // Use rAF to ensure layout is computed
        requestAnimationFrame(function () {
          recalcBaseScale();
          applyCropTransform();
        });
      };
      tempImg.src = cropState.imgData;
    };
    reader.readAsDataURL(file);
  }

  function initImageEditOverlays() {
    document.querySelectorAll('.img-edit-overlay').forEach(function (overlay) {
      overlay.addEventListener('click', function () {
        var targetId = overlay.getAttribute('data-target');
        var input = document.createElement('input');
        input.type = 'file'; input.accept = 'image/*';
        input.addEventListener('change', function (e) {
          var file = e.target.files[0];
          if (file) openCropModal(targetId, file);
        });
        input.click();
      });
    });
  }

  /* =========================================================
   *  13. EDITABLE BIO
   * ========================================================= */
  function loadSavedBio() {
    var saved = localStorage.getItem('portfolio_hero_bio');
    if (saved) {
      var el = document.getElementById('hero-bio');
      if (el) el.textContent = saved;
    }
  }

  function initBioEdit() {
    var btn = document.getElementById('edit-bio-btn');
    var modal = document.getElementById('bio-edit-modal');
    var form = document.getElementById('bio-edit-form');
    var cancelBtn = document.getElementById('bio-edit-cancel');
    if (!btn || !modal || !form) return;

    btn.addEventListener('click', function () {
      var current = document.getElementById('hero-bio');
      var ta = document.getElementById('bio-hero-text');
      if (ta && current) ta.value = current.textContent;
      modal.classList.remove('hidden');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ta = document.getElementById('bio-hero-text');
      if (ta) {
        var el = document.getElementById('hero-bio');
        if (el) el.textContent = ta.value;
        localStorage.setItem('portfolio_hero_bio', ta.value);
      }
      modal.classList.add('hidden');
    });

    if (cancelBtn) cancelBtn.addEventListener('click', function () { modal.classList.add('hidden'); });
  }

  /* =========================================================
   *  14. EDITABLE ABOUT
   * ========================================================= */
  function loadSavedAbout() {
    var saved = localStorage.getItem('portfolio_about_text');
    if (saved) {
      var el = document.getElementById('about-bio-text');
      if (el) el.textContent = saved;
    }
    var specs = localStorage.getItem('portfolio_about_specs');
    if (specs) {
      try {
        var arr = JSON.parse(specs);
        var container = document.getElementById('about-terminal-body');
        if (container) {
          var specEls = container.querySelectorAll('.cmd-output.highlight');
          specEls.forEach(function (el) { el.remove(); });
          var insertBefore = container.querySelector('p:last-of-type');
          arr.forEach(function (s) {
            var p = document.createElement('p');
            p.className = 'cmd-output highlight';
            p.textContent = '\u2192 ' + s;
            if (insertBefore) container.insertBefore(p, insertBefore);
            else container.appendChild(p);
          });
        }
      } catch (e) { }
    }
  }

  function initAboutEdit() {
    var btn = document.getElementById('edit-about-btn');
    var modal = document.getElementById('about-edit-modal');
    var form = document.getElementById('about-edit-form');
    var cancelBtn = document.getElementById('about-edit-cancel');
    if (!btn || !modal || !form) return;

    btn.addEventListener('click', function () {
      var aboutText = document.getElementById('about-bio-text');
      var ta = document.getElementById('about-edit-text');
      if (ta && aboutText) ta.value = aboutText.textContent;
      var specEls = document.querySelectorAll('#about-terminal-body .cmd-output.highlight');
      var specTa = document.getElementById('about-edit-specs');
      if (specTa) {
        var lines = [];
        specEls.forEach(function (el) { lines.push(el.textContent.replace(/^\u2192\s*/, '')); });
        specTa.value = lines.join('\n');
      }
      modal.classList.remove('hidden');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ta = document.getElementById('about-edit-text');
      if (ta) {
        var el = document.getElementById('about-bio-text');
        if (el) el.textContent = ta.value;
        localStorage.setItem('portfolio_about_text', ta.value);
      }
      var specTa = document.getElementById('about-edit-specs');
      if (specTa) {
        var lines = specTa.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        localStorage.setItem('portfolio_about_specs', JSON.stringify(lines));
        loadSavedAbout();
      }
      modal.classList.add('hidden');
    });

    if (cancelBtn) cancelBtn.addEventListener('click', function () { modal.classList.add('hidden'); });
  }

  /* =========================================================
   *  15. PROJECT EDIT MODAL
   * ========================================================= */
  function openEditProject(id) {
    var modal = document.getElementById('project-edit-modal');
    var heading = document.getElementById('project-edit-heading');
    var form = document.getElementById('project-edit-form');
    var preview = document.getElementById('pe-image-preview');
    if (!modal || !form) return;

    form.reset();
    projectImageData = null;
    if (preview) { preview.src = ''; preview.classList.add('hidden'); }

    if (id) {
      editingProjectId = id;
      var proj = projects.find(function (p) { return p.id === id; });
      if (!proj) return;
      if (heading) heading.textContent = '\u270f\ufe0f EDIT PROJECT';
      var t = document.getElementById('pe-title'); if (t) t.value = proj.title;
      var s = document.getElementById('pe-short'); if (s) s.value = proj.short;
      var d = document.getElementById('pe-desc'); if (d) d.value = proj.desc;
      var tc = document.getElementById('pe-tech'); if (tc) tc.value = proj.tech.join(', ');
      var ft = document.getElementById('pe-features'); if (ft) ft.value = (proj.features || []).join('\n');
      var l = document.getElementById('pe-link'); if (l) l.value = proj.link || '';
      if (proj.img && preview) { preview.src = proj.img; preview.classList.remove('hidden'); }
    } else {
      editingProjectId = null;
      if (heading) heading.textContent = '\u2795 ADD PROJECT';
    }
    modal.classList.remove('hidden');
  }

  function initProjectEditModal() {
    var form = document.getElementById('project-edit-form');
    var modal = document.getElementById('project-edit-modal');
    var cancelBtn = document.getElementById('pe-cancel');
    var imageInput = document.getElementById('pe-image');
    var preview = document.getElementById('pe-image-preview');

    if (imageInput) {
      imageInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
          projectImageData = ev.target.result;
          if (preview) { preview.src = projectImageData; preview.classList.remove('hidden'); }
        };
        reader.readAsDataURL(file);
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = (document.getElementById('pe-title') || {}).value || '';
        var short = (document.getElementById('pe-short') || {}).value || '';
        var desc = (document.getElementById('pe-desc') || {}).value || '';
        var techStr = (document.getElementById('pe-tech') || {}).value || '';
        var featuresStr = (document.getElementById('pe-features') || {}).value || '';
        var link = (document.getElementById('pe-link') || {}).value || '';
        var tech = techStr.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        var features = featuresStr.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);

        if (editingProjectId) {
          var idx = projects.findIndex(function (p) { return p.id === editingProjectId; });
          if (idx > -1) {
            projects[idx].title = title;
            projects[idx].short = short;
            projects[idx].desc = desc;
            projects[idx].tech = tech;
            projects[idx].features = features;
            projects[idx].link = link;
            if (projectImageData) projects[idx].img = projectImageData;
          }
        } else {
          projects.push({ id: 'p' + Date.now(), title: title, short: short, desc: desc, tech: tech, features: features, screenshots: [], link: link, img: projectImageData || '' });
        }

        localStorage.setItem('portfolio_projects', JSON.stringify(projects));
        renderProjectCards();
        if (modal) modal.classList.add('hidden');
        form.reset();
        projectImageData = null;
        editingProjectId = null;
      });
    }

    if (cancelBtn) cancelBtn.addEventListener('click', function () { if (modal) modal.classList.add('hidden'); });
  }

  /* =========================================================
   *  16. RESUME ADD
   * ========================================================= */
  function initResumeAdd() {
    var addBtn = document.getElementById('add-resume-btn');
    var modal = document.getElementById('resume-add-modal');
    var form = document.getElementById('resume-add-form');
    var cancelBtn = document.getElementById('ra-cancel');

    if (addBtn && modal) {
      addBtn.addEventListener('click', function () { modal.classList.remove('hidden'); });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var titleInput = document.getElementById('ra-title');
        var fileInput = document.getElementById('ra-file');
        if (!titleInput || !fileInput) return;
        var file = fileInput.files[0];
        var title = titleInput.value.trim();
        if (!file || !title) { alert('Please provide title and file.'); return; }

        var reader = new FileReader();
        reader.onload = function (ev) {
          resumes.push({ id: 'r' + Date.now(), title: title, data: ev.target.result, filename: file.name, localPath: '' });
          localStorage.setItem('portfolio_resumes', JSON.stringify(resumes));
          renderResumeCards();
          form.reset();
          if (modal) modal.classList.add('hidden');
        };
        reader.readAsDataURL(file);
      });
    }

    if (cancelBtn) cancelBtn.addEventListener('click', function () { if (modal) modal.classList.add('hidden'); });
  }

  /* =========================================================
   *  16. NAV SCROLL
   * ========================================================= */
  function initNavScroll() {
    var navLinks = document.querySelectorAll('.nav-link');
    if (!navLinks.length) return;

    window.addEventListener('scroll', function () {
      var scrollPos = window.scrollY + 120;
      navLinks.forEach(function (link) {
        var href = link.getAttribute('href');
        if (!href || href.charAt(0) !== '#') return;
        var section = document.querySelector(href);
        if (!section) return;
        if (section.offsetTop <= scrollPos && section.offsetTop + section.offsetHeight > scrollPos) {
          navLinks.forEach(function (l) { l.classList.remove('active'); });
          link.classList.add('active');
        }
      });
    });
  }

  /* =========================================================
   *  17. MODAL CLOSE HANDLERS
   * ========================================================= */
  function initModalCloseHandlers() {
    // all .modal-close buttons
    document.querySelectorAll('.modal-close').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var modal = btn.closest('.modal');
        if (modal) modal.classList.add('hidden');
      });
    });

    // all .modal-backdrop clicks
    document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
      bd.addEventListener('click', function () {
        var modal = bd.closest('.modal');
        if (modal) modal.classList.add('hidden');
      });
    });

    // specific close buttons by ID
    var detailClose = document.getElementById('detail-close');
    if (detailClose) {
      detailClose.addEventListener('click', function () {
        var modal = document.getElementById('project-detail-modal');
        if (modal) modal.classList.add('hidden');
      });
    }
  }

  /* =========================================================
   *  UTILITY
   * ========================================================= */
  function escHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str || ''));
    return div.innerHTML;
  }

  /* =========================================================
   *  MOBILE NAVIGATION
   * ========================================================= */
  function initMobileNav() {
    var menuBtn = document.getElementById('mobile-menu-btn');
    var overlay = document.getElementById('mobile-nav-overlay');
    if (!menuBtn || !overlay) return;

    var mobileLinks = overlay.querySelectorAll('.mobile-nav-link');

    function openMenu() {
      menuBtn.classList.add('active');
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    }

    function closeMenu() {
      menuBtn.classList.remove('active');
      overlay.classList.remove('open');
      document.body.style.overflow = '';
    }

    menuBtn.addEventListener('click', function () {
      if (overlay.classList.contains('open')) {
        closeMenu();
      } else {
        openMenu();
      }
    });

    mobileLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        closeMenu();
        // Update active state
        mobileLinks.forEach(function (l) { l.classList.remove('active'); });
        link.classList.add('active');
      });
    });

    // Sync mobile nav active state with scroll
    window.addEventListener('scroll', function () {
      var scrollPos = window.scrollY + 120;
      mobileLinks.forEach(function (link) {
        var href = link.getAttribute('href');
        if (!href || href.charAt(0) !== '#') return;
        var section = document.querySelector(href);
        if (!section) return;
        if (section.offsetTop <= scrollPos && section.offsetTop + section.offsetHeight > scrollPos) {
          mobileLinks.forEach(function (l) { l.classList.remove('active'); });
          link.classList.add('active');
        }
      });
    });
  }

  /* =========================================================
   *  MOUSE GLOW EFFECT
   * ========================================================= */
  function initMouseGlow() {
    if (window.innerWidth < 768) return;
    var glow = document.createElement('div');
    glow.classList.add('mouse-glow');
    document.body.appendChild(glow);

    var mouseX = 0, mouseY = 0;
    var glowX = 0, glowY = 0;

    document.addEventListener('mousemove', function (e) {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    function animate() {
      glowX += (mouseX - glowX) * 0.08;
      glowY += (mouseY - glowY) * 0.08;
      glow.style.left = glowX + 'px';
      glow.style.top = glowY + 'px';
      requestAnimationFrame(animate);
    }
    animate();
  }

  /* =========================================================
   *  BOOT — attach start-prompt click
   * ========================================================= */
  document.addEventListener('DOMContentLoaded', function () {
    var startPrompt = document.getElementById('start-prompt');
    if (startPrompt) {
      startPrompt.addEventListener('click', startIntro);
    }

    if (location.search.includes('skipintro=1')) {
      var introScreen = document.getElementById('intro-screen');
      if (introScreen) introScreen.style.display = 'none';
      var portfolioElem = document.getElementById('portfolio');
      if (portfolioElem) {
        portfolioElem.classList.remove('hidden');
        portfolioElem.style.opacity = '1';
      }
      initPortfolio();
    }

    // resize handler for matrix
    window.addEventListener('resize', function () {
      if (matrixCanvas && matrixRunning) {
        matrixCanvas.width = window.innerWidth;
        matrixCanvas.height = window.innerHeight;
      }
    });
  });

  /* =========================================================
   *  AI CHATBOT — Parminder Singh's Personal AI Assistant
   * ========================================================= */

  // Knowledge base about Parminder Singh
  var chatbotKnowledge = {
    identity: {
      name: 'Parminder Singh',
      title: 'Cyber Security Professional',
      roles: ['Penetration Tester', 'SOC Analyst', 'Ethical Hacker', 'Threat Hunter'],
      location: 'Bathinda, Punjab, India',
      summary: 'Parminder Singh is a motivated CSE student specializing in Cybersecurity & Networking. He is proficient in Python, Linux, and Penetration Testing with hands-on internship and Bug Bounty experience. He has built real-world security systems including behavioral authentication, automated vulnerability scanning, and SMS fraud detection.'
    },
    education: {
      degree: 'B.Tech in Computer Science & Engineering',
      specialization: 'IoT, Cybersecurity & Blockchain Technology',
      expectedGraduation: '2026',
      highlights: [
        'Specializing in IoT, Cybersecurity & Blockchain Technology',
        'Strong foundation in networking, operating systems, and security concepts',
        'Active participant in CTF competitions and cybersecurity labs',
        'Hands-on experience with real-world security projects during studies'
      ]
    },
    experience: {
      internship: {
        role: 'Cybersecurity Intern',
        company: 'Solitaire Infosys Pvt. Ltd.',
        location: 'Mohali',
        duration: 'Jun–Aug 2025',
        highlights: [
          'Executed threat detection across 10+ systems',
          'Performed network scanning and vulnerability analysis',
          'Conducted 5+ penetration testing exercises',
          'Worked on real-world security infrastructure'
        ]
      },
      bugBounty: 'Active Bug Bounty Hunter with practical experience in finding and reporting vulnerabilities'
    },
    skills: {
      tools: ['Nmap', 'Wireshark', 'Kali Linux', 'Wazuh SIEM', 'Nessus', 'OpenVAS', 'Nikto', 'Nuclei', 'Metasploit'],
      programming: ['Python', 'Bash Scripting'],
      domains: [
        'Penetration Testing & Vulnerability Assessment',
        'Network Scanning & Threat Detection',
        'SIEM & SOC (Wazuh, Log Analysis)',
        'Bug Bounty Hunting',
        'Machine Learning for Security',
        'Behavioral Biometrics'
      ],
      proficiencyHighlights: [
        { skill: 'Kali Linux', level: '92%' },
        { skill: 'Nmap', level: '90%' },
        { skill: 'Wireshark', level: '88%' },
        { skill: 'Networking', level: '87%' },
        { skill: 'Python', level: '85%' },
        { skill: 'Wazuh SIEM', level: '82%' },
        { skill: 'Nessus/OpenVAS', level: '80%' },
        { skill: 'Bash Scripting', level: '78%' }
      ]
    },
    projects: [
      {
        name: 'Keystroke Dynamics Authentication',
        description: 'A passive, zero-interaction behavioral security layer that profiles typing rhythm, dwell time, and flight time. Achieves 90%+ anomaly detection accuracy and uses AES-256 encrypted biometric templates. Patent Filed for this innovative approach.',
        tech: ['Python', 'Machine Learning', 'Isolation Forest', 'AES-256'],
        patentFiled: true
      },
      {
        name: 'CyberNet Scanner',
        description: 'Unified 5 security tools (Nmap, Nessus, OpenVAS, Nikto, Nuclei) into one automated pipeline. Features real-time alerting, intelligent hardening suggestions, and cut manual reporting time by 60%.',
        tech: ['Python', 'Nmap', 'Nessus', 'Nikto', 'Nuclei', 'OpenVAS']
      },
      {
        name: 'SMS Kavach',
        description: 'Android app that detects and auto-deletes fraudulent SMS messages using ML and NLP. Trained on labeled real/spam data for real-time classification and anti-phishing protection.',
        tech: ['Python', 'ML', 'NLP', 'scikit-learn', 'Android']
      }
    ],
    contact: {
      email: 'Parmindersinghbti@gmail.com',
      phone: '+91 84379 87989',
      linkedin: 'linkedin.com/in/parminder-singh-511757346',
      github: 'github.com/parmindersinghbti',
      location: 'Bathinda, Punjab, India'
    },
    languages: ['Punjabi', 'Hindi', 'English'],
    stats: {
      systemsTested: '10+',
      pentestExercises: '5+',
      securityProjects: '3'
    }
  };

  // Intent matching patterns
  var chatbotIntents = [
    {
      patterns: ['who is', 'about parminder', 'tell me about', 'introduce', 'who are you', 'about you', 'about him', 'parminder singh', 'who is he', 'yourself', 'about yourself'],
      response: function () {
        return '👋 <strong>Parminder Singh</strong> is a ' + chatbotKnowledge.identity.title + ' based in <strong>' + chatbotKnowledge.identity.location + '</strong>.\n\n' +
          chatbotKnowledge.identity.summary + '\n\n' +
          'He specializes in: <strong>' + chatbotKnowledge.identity.roles.join(', ') + '</strong>.';
      }
    },
    {
      patterns: ['education', 'study', 'studied', 'college', 'university', 'degree', 'qualification', 'academic', 'school', 'btech', 'b.tech', 'background'],
      response: function () {
        var edu = chatbotKnowledge.education;
        var text = '🎓 <strong>Education Background:</strong>\n\n';
        text += '• <strong>Degree:</strong> ' + edu.degree + '\n';
        text += '• <strong>Specialization:</strong> ' + edu.specialization + '\n';
        text += '• <strong>Expected Graduation:</strong> ' + edu.expectedGraduation + '\n\n';
        text += '<strong>Highlights:</strong>\n';
        edu.highlights.forEach(function (h) {
          text += '→ ' + h + '\n';
        });
        return text;
      }
    },
    {
      patterns: ['skill', 'tools', 'technologies', 'tech stack', 'expertise', 'proficient', 'what can he do', 'arsenal', 'capabilities', 'specialization'],
      response: function () {
        var s = chatbotKnowledge.skills;
        var text = '🛡️ <strong>Parminder\'s Skill Arsenal:</strong>\n\n';
        text += '<strong>Security Tools:</strong>\n';
        text += s.tools.join(' • ') + '\n\n';
        text += '<strong>Programming:</strong> ' + s.programming.join(', ') + '\n\n';
        text += '<strong>Top Proficiencies:</strong>\n';
        s.proficiencyHighlights.slice(0, 5).forEach(function (p) {
          text += '▸ ' + p.skill + ' — ' + p.level + '\n';
        });
        return text;
      }
    },
    {
      patterns: ['project', 'work', 'built', 'portfolio', 'what has he built', 'creations', 'showcase'],
      response: function () {
        var text = '📂 <strong>Featured Projects:</strong>\n\n';
        chatbotKnowledge.projects.forEach(function (p, i) {
          text += '<strong>' + (i + 1) + '. ' + p.name + '</strong>\n';
          text += p.description + '\n';
          text += '🔧 Tech: ' + p.tech.join(', ') + '\n\n';
        });
        text += '💡 Scroll to the <strong>Projects</strong> section for more details!';
        return text;
      }
    },
    {
      patterns: ['contact', 'reach', 'email', 'phone', 'connect', 'hire', 'message', 'get in touch', 'talk', 'call'],
      response: function () {
        var c = chatbotKnowledge.contact;
        var text = '📬 <strong>Contact Parminder Singh:</strong>\n\n';
        text += '📧 <strong>Email:</strong> ' + c.email + '\n';
        text += '📱 <strong>Phone:</strong> ' + c.phone + '\n';
        text += '💼 <strong>LinkedIn:</strong> ' + c.linkedin + '\n';
        text += '🐙 <strong>GitHub:</strong> ' + c.github + '\n';
        text += '📍 <strong>Location:</strong> ' + c.location + '\n\n';
        text += 'Feel free to reach out — Parminder is always open to new opportunities and collaborations! 🤝';
        return text;
      }
    },
    {
      patterns: ['experience', 'intern', 'work experience', 'job', 'career', 'professional', 'solitaire'],
      response: function () {
        var exp = chatbotKnowledge.experience;
        var text = '💼 <strong>Professional Experience:</strong>\n\n';
        text += '<strong>' + exp.internship.role + '</strong> at <strong>' + exp.internship.company + '</strong>\n';
        text += '📍 ' + exp.internship.location + ' | 📅 ' + exp.internship.duration + '\n\n';
        text += '<strong>Key Achievements:</strong>\n';
        exp.internship.highlights.forEach(function (h) {
          text += '→ ' + h + '\n';
        });
        text += '\n🏆 ' + exp.bugBounty;
        return text;
      }
    },
    {
      patterns: ['language', 'speak', 'tongue', 'punjabi', 'hindi', 'english'],
      response: function () {
        return '🌐 <strong>Languages Parminder speaks:</strong>\n\n' +
          chatbotKnowledge.languages.map(function (l) { return '• ' + l; }).join('\n') +
          '\n\nHe is fluent in all three languages! 🗣️';
      }
    },
    {
      patterns: ['location', 'where', 'city', 'from', 'based', 'live', 'bathinda', 'punjab'],
      response: function () {
        return '📍 Parminder Singh is based in <strong>' + chatbotKnowledge.identity.location + '</strong>.\n\nHe is originally from Punjab, India and is currently pursuing his B.Tech degree while building his career in cybersecurity.';
      }
    },
    {
      patterns: ['stats', 'numbers', 'achievements', 'accomplish'],
      response: function () {
        var st = chatbotKnowledge.stats;
        return '📊 <strong>Parminder\'s Key Stats:</strong>\n\n' +
          '🛡️ <strong>' + st.systemsTested + '</strong> Systems Tested\n' +
          '🔓 <strong>' + st.pentestExercises + '</strong> Pentest Exercises\n' +
          '📊 <strong>' + st.securityProjects + '</strong> Security Projects\n\n' +
          'These numbers are growing as he continues to expand his expertise! 🚀';
      }
    },
    {
      patterns: ['pentest', 'penetration test', 'ethical hack', 'hacking', 'vulnerability'],
      response: function () {
        return '🔓 <strong>Penetration Testing Expertise:</strong>\n\n' +
          'Parminder has conducted <strong>5+ penetration testing exercises</strong> and tested <strong>10+ systems</strong> during his internship at Solitaire Infosys.\n\n' +
          'His toolkit includes Nmap, Metasploit, Nikto, Nuclei, and more. He specializes in:\n\n' +
          '→ Network Penetration Testing\n' +
          '→ Vulnerability Assessment\n' +
          '→ Web Application Security\n' +
          '→ Automated Security Scanning\n\n' +
          'He also created <strong>CyberNet Scanner</strong>, unifying 5 tools into one automated pipeline!';
      }
    },
    {
      patterns: ['hello', 'hi', 'hey', 'greetings', 'sup', 'good morning', 'good evening', 'good afternoon'],
      response: function () {
        var greetings = [
          '👋 Hey there! I\'m Parminder Singh\'s personal AI assistant. How can I help you learn more about him?',
          '🤖 Hello! Welcome to Parminder\'s portfolio. Ask me anything about his skills, projects, or experience!',
          '👋 Hi! I\'m here to help you know more about Parminder Singh — cybersecurity professional extraordinaire. What would you like to know?'
        ];
        return greetings[Math.floor(Math.random() * greetings.length)];
      }
    },
    {
      patterns: ['thank', 'thanks', 'thx', 'appreciate'],
      response: function () {
        return '😊 You\'re welcome! If you have more questions about Parminder, don\'t hesitate to ask. Have a great day! 🚀';
      }
    },
    {
      patterns: ['bye', 'goodbye', 'see you', 'later', 'cya'],
      response: function () {
        return '👋 Goodbye! Thanks for visiting Parminder\'s portfolio. Feel free to come back anytime. Stay secure! 🔒';
      }
    },
    {
      patterns: ['resume', 'cv', 'download'],
      response: function () {
        return '📄 <strong>Parminder\'s Resume:</strong>\n\nYou can download his resume from the <strong>Resumes</strong> section of this portfolio. Scroll down or click "Resumes" in the navigation bar.\n\nThe resume covers his education, internship experience, projects, and technical skills in cybersecurity.';
      }
    },
    {
      patterns: ['github', 'code', 'repository', 'open source'],
      response: function () {
        return '🐙 <strong>GitHub Profile:</strong>\n\nCheck out Parminder\'s work on GitHub:\n<strong>' + chatbotKnowledge.contact.github + '</strong>\n\nYou\'ll find repositories for his security projects including Keystroke Dynamics Authentication, CyberNet Scanner, and SMS Kavach!';
      }
    },
    {
      patterns: ['linkedin', 'professional network', 'social'],
      response: function () {
        return '💼 <strong>LinkedIn Profile:</strong>\n\nConnect with Parminder on LinkedIn:\n<strong>' + chatbotKnowledge.contact.linkedin + '</strong>\n\nFeel free to send a connection request — he\'s always open to networking with fellow cybersecurity enthusiasts!';
      }
    },
    {
      patterns: ['soc', 'security operations', 'wazuh', 'siem', 'log analysis', 'monitoring'],
      response: function () {
        return '📊 <strong>SOC & SIEM Expertise:</strong>\n\nParminder has experience with:\n\n→ <strong>Wazuh SIEM</strong> — Log analysis and threat detection\n→ Security Operations Center workflows\n→ Real-time monitoring and alerting\n→ Incident response procedures\n\nHis proficiency in Wazuh SIEM is rated at <strong>82%</strong>!';
      }
    }
  ];

  var chatbotDefaultResponses = [
    'Hmm, I\'m not sure I understand that one. Try asking about Parminder\'s <strong>education</strong>, <strong>skills</strong>, <strong>projects</strong>, or <strong>experience</strong>!',
    'I\'m best at answering questions about Parminder Singh. Try asking: <strong>"Who is Parminder?"</strong> or <strong>"What are his skills?"</strong>',
    'I didn\'t quite catch that. You can ask me about Parminder\'s <strong>background</strong>, <strong>contact info</strong>, <strong>projects</strong>, or <strong>technical expertise</strong>! 🤖',
    'That\'s a bit outside my knowledge! I specialize in answering questions about <strong>Parminder Singh</strong> — his education, career, and cybersecurity skills. Give it a try!'
  ];

  function matchChatbotIntent(input) {
    var lower = input.toLowerCase().trim();
    for (var i = 0; i < chatbotIntents.length; i++) {
      for (var j = 0; j < chatbotIntents[i].patterns.length; j++) {
        if (lower.indexOf(chatbotIntents[i].patterns[j]) !== -1) {
          return chatbotIntents[i].response();
        }
      }
    }
    return chatbotDefaultResponses[Math.floor(Math.random() * chatbotDefaultResponses.length)];
  }

  function getTimestamp() {
    var now = new Date();
    var h = now.getHours();
    var m = now.getMinutes();
    var ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    m = m < 10 ? '0' + m : m;
    return h + ':' + m + ' ' + ampm;
  }

  function addChatMessage(type, content) {
    var container = document.getElementById('chatbot-messages');
    if (!container) return;

    var msg = document.createElement('div');
    msg.classList.add('chatbot-msg', type);

    var avatar = document.createElement('div');
    avatar.classList.add('chatbot-msg-avatar');
    avatar.textContent = type === 'bot' ? '🤖' : '👤';

    var bubbleWrap = document.createElement('div');
    bubbleWrap.style.display = 'flex';
    bubbleWrap.style.flexDirection = 'column';

    var bubble = document.createElement('div');
    bubble.classList.add('chatbot-msg-bubble');
    bubble.innerHTML = content.replace(/\n/g, '<br>');

    var time = document.createElement('div');
    time.classList.add('chatbot-msg-time');
    time.textContent = getTimestamp();

    bubbleWrap.appendChild(bubble);
    bubbleWrap.appendChild(time);
    msg.appendChild(avatar);
    msg.appendChild(bubbleWrap);
    container.appendChild(msg);

    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
  }

  function showTypingIndicator() {
    var container = document.getElementById('chatbot-messages');
    if (!container) return;

    var msg = document.createElement('div');
    msg.classList.add('chatbot-msg', 'bot');
    msg.id = 'chatbot-typing-msg';

    var avatar = document.createElement('div');
    avatar.classList.add('chatbot-msg-avatar');
    avatar.textContent = '🤖';

    var bubble = document.createElement('div');
    bubble.classList.add('chatbot-msg-bubble');

    var typing = document.createElement('div');
    typing.classList.add('chatbot-typing');
    for (var i = 0; i < 3; i++) {
      var dot = document.createElement('div');
      dot.classList.add('chatbot-typing-dot');
      typing.appendChild(dot);
    }
    bubble.appendChild(typing);
    msg.appendChild(avatar);
    msg.appendChild(bubble);
    container.appendChild(msg);
    container.scrollTop = container.scrollHeight;
  }

  function removeTypingIndicator() {
    var el = document.getElementById('chatbot-typing-msg');
    if (el) el.remove();
  }

  function initChatbot() {
    var fab = document.getElementById('ai-chatbot-btn');
    var window_ = document.getElementById('ai-chatbot-window');
    var closeBtn = document.getElementById('chatbot-close');
    var form = document.getElementById('chatbot-form');
    var input = document.getElementById('chatbot-input');
    var suggestionsContainer = document.getElementById('chatbot-suggestions');
    var chatOpened = false;

    if (!fab || !window_) return;

    // Open chat
    fab.addEventListener('click', function () {
      window_.classList.remove('hidden');
      fab.classList.add('chatbot-open');
      if (input) input.focus();

      // Welcome message on first open
      if (!chatOpened) {
        chatOpened = true;
        setTimeout(function () {
          addChatMessage('bot', '👋 <strong>Hi there!</strong> I\'m <strong>Parminder Singh\'s personal AI assistant</strong>.\n\nI can help you learn about Parminder\'s <strong>education</strong>, <strong>skills</strong>, <strong>projects</strong>, <strong>experience</strong>, and more.\n\nJust type your question or click a suggestion below! 🚀');
        }, 400);
      }
    });

    // Close chat
    function closeChat() {
      window_.classList.add('closing');
      setTimeout(function () {
        window_.classList.add('hidden');
        window_.classList.remove('closing');
        fab.classList.remove('chatbot-open');
      }, 280);
    }

    if (closeBtn) closeBtn.addEventListener('click', closeChat);

    // Send message
    function handleSend() {
      var text = input ? input.value.trim() : '';
      if (!text) return;

      addChatMessage('user', escHtml(text));
      if (input) input.value = '';

      // Hide suggestions after first user message
      if (suggestionsContainer) suggestionsContainer.style.display = 'none';

      // Show typing, then respond
      showTypingIndicator();

      var responseTime = 600 + Math.random() * 800;
      setTimeout(function () {
        removeTypingIndicator();
        var response = matchChatbotIntent(text);
        addChatMessage('bot', response);
      }, responseTime);
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        handleSend();
      });
    }

    // Suggestion chips
    if (suggestionsContainer) {
      suggestionsContainer.addEventListener('click', function (e) {
        var chip = e.target.closest('.chatbot-suggestion-chip');
        if (!chip) return;
        var question = chip.getAttribute('data-q');
        if (input) input.value = question;
        handleSend();
      });
    }

    // Close on Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !window_.classList.contains('hidden')) {
        closeChat();
      }
    });
  }

  // Initialize chatbot when portfolio loads
  var origInitPortfolio = initPortfolio;
  initPortfolio = function () {
    origInitPortfolio();
    initChatbot();
  };

  /* =========================================================
   *  EVENT GALLERY — Click images to open lightbox
   * ========================================================= */
  function initEventGallery() {
    var eventCards = document.querySelectorAll('.event-card');
    eventCards.forEach(function (card) {
      var imgs = card.querySelectorAll('.event-img');
      imgs.forEach(function (img, idx) {
        img.addEventListener('click', function () {
          var allSrcs = [];
          card.querySelectorAll('.event-img').forEach(function (i) {
            allSrcs.push(i.src);
          });
          openLightbox(allSrcs, idx);
        });
      });
    });
  }

})();
