// main.js — Aurora Skies game loop: sorties, ring scoring, crashes, landings,
// camera modes and the four deterministic ?shot= scenes used for screenshots.
'use strict';
const SkyGame = (() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const shotParam = new URLSearchParams(location.search).get('shot');
  const game = {
    mode: 'title',            // title | flying | paused | ended
    plane: SkyAircraft.newFlightState(),
    camera: 'chase',
    paletteName: 'sunset',
    sunAzimuth: 0.55,
    score: 0, best: 0, ringsDone: 0,
    timeLeft: SkyConfig.RACE.startSeconds,
    banner: '', bannerTimer: 0,
    missionText: 'Thread ring 1 of 12 — follow the golden arrow',
    particles: [], boosting: false,
    won: false, endTitle: '', endText: '', grade: '—',
    time: 0, stallBeepAt: 0, prevRingSide: null, shot: shotParam ? Number(shotParam) : 0,
  };
  try { game.best = Number(localStorage.getItem('aurora-skies-best') || 0) || 0; } catch (err) { game.best = 0; }

  function resizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function resetSortie() {
    game.plane = SkyAircraft.newFlightState();
    game.score = 0; game.ringsDone = 0;
    game.timeLeft = SkyConfig.RACE.startSeconds;
    game.banner = ''; game.bannerTimer = 0;
    game.particles = []; game.won = false; game.grade = '—';
    game.prevRingSide = null;
    game.missionText = 'Thread ring 1 of 12 — follow the golden arrow';
  }
  function startSortie() {
    SkyAudio.ensureAudio(); SkyAudio.uiClick();
    if (game.mode === 'title' || game.mode === 'ended') { resetSortie(); game.mode = 'flying'; }
  }
  function restartSortie() { SkyAudio.ensureAudio(); resetSortie(); game.mode = 'flying'; }

  SkyInput.attach(canvas, {
    onStart: startSortie,
    onRestart: () => { if (game.mode !== 'title') restartSortie(); },
    onPause: () => {
      if (game.mode === 'flying') game.mode = 'paused';
      else if (game.mode === 'paused') game.mode = 'flying';
    },
    onCamera: () => { game.camera = game.camera === 'chase' ? 'cockpit' : 'chase'; },
    onMute: () => { SkyAudio.ensureAudio(); flashBanner(SkyAudio.toggleMute() ? 'Sound off' : 'Sound on'); },
    onPointer: () => SkyAudio.ensureAudio(),
    onTap: () => { if (game.mode === 'title' || game.mode === 'ended') startSortie(); },
    onWheel: (delta) => { game.plane.throttle = SkyAircraft.clamp(game.plane.throttle + delta, 0, 1); },
  });

  function flashBanner(text) { game.banner = text; game.bannerTimer = 2.4; }

  function spawnParticles(x, y, z, count, colour, spread, life) {
    for (let i = 0; i < count; i++) {
      game.particles.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        z: z + (Math.random() - 0.5) * spread,
        vx: (Math.random() - 0.5) * 9, vy: Math.random() * 7, vz: (Math.random() - 0.5) * 9,
        life: life * (0.6 + Math.random() * 0.7), size: 1.6 + Math.random() * 2.6, colour,
      });
    }
  }
  function stepParticles(dt) {
    for (const pt of game.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      pt.vy -= 3.5 * dt; pt.life -= dt;
    }
    game.particles = game.particles.filter((pt) => pt.life > 0);
  }

  function checkRingPass(previous) {
    if (game.ringsDone >= SkyConfig.RACE.ringCount) return;
    const ring = SkyWorld.RING_COURSE[game.ringsDone];
    const plane = game.plane;
    // Rings face along the course; a pass is crossing the ring plane near centre.
    const next = SkyWorld.RING_COURSE[Math.min(game.ringsDone + 1, 11)];
    let nx = next.x - ring.x, nz = next.z - ring.z;
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const sideNow = (plane.x - ring.x) * nx + (plane.z - ring.z) * nz;
    const sideBefore = (previous.x - ring.x) * nx + (previous.z - ring.z) * nz;
    const distCentre = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    const crossed = sideBefore < 0 && sideNow >= 0;
    if ((crossed && distCentre < SkyConfig.RACE.ringRadius + 14) || distCentre < 20) {
      const centred = distCentre < SkyConfig.RACE.ringRadius * 0.45;
      const gained = SkyConfig.RACE.ringScore + (centred ? SkyConfig.RACE.centreBonus : 0);
      game.score += gained;
      game.timeLeft += SkyConfig.RACE.timeBonusSeconds;
      game.ringsDone += 1;
      SkyAudio.ringChime(centred);
      spawnParticles(ring.x, ring.y, ring.z, centred ? 46 : 28, centred ? '#ffd76a' : '#7dff9a', 46, 1.15);
      if (game.ringsDone >= 12) {
        flashBanner('ALL RINGS! Land on Emberholm runway');
        game.missionText = 'All rings threaded — land northbound on the Emberholm runway';
      } else {
        flashBanner((centred ? 'CENTRE HIT +' : 'RING ') + gained + '  ·  +' + SkyConfig.RACE.timeBonusSeconds + 's');
        game.missionText = 'Thread ring ' + (game.ringsDone + 1) + ' of 12 — follow the golden arrow';
      }
    } else if (crossed && distCentre < SkyConfig.RACE.ringRadius + 70) {
      flashBanner('Missed the ring — circle back!');
    }
  }

  function endSortie(won, title, text) {
    game.mode = 'ended'; game.won = won; game.endTitle = title; game.endText = text;
    if (won) {
      game.score += SkyConfig.RACE.landingScore +
        Math.round(game.plane.fuel) * SkyConfig.RACE.fuelScorePerPercent +
        Math.ceil(game.timeLeft) * 20;
      SkyAudio.fanfare();
    }
    game.grade = game.score >= 19000 ? 'S' : game.score >= 15500 ? 'A' :
      game.score >= 11500 ? 'B' : game.score >= 7000 ? 'C' : 'D';
    if (game.score > game.best) {
      game.best = game.score;
      try { localStorage.setItem('aurora-skies-best', String(game.best)); } catch (err) { /* private mode */ }
    }
  }

  function checkGroundContact() {
    const plane = game.plane;
    const groundY = Math.max(0, SkyWorld.terrainHeightAt(plane.x, plane.z));
    if (plane.y > groundY + 4) return;
    const overRunway = SkyWorld.isOverRunway(plane.x, plane.z);
    const gentle = Math.abs(plane.pitch) < 0.16 && Math.abs(plane.bank) < 0.35;
    const headingOk = Math.abs(((plane.heading % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.5 ||
      Math.abs(plane.heading % (Math.PI * 2)) < 0.5;
    if (overRunway && gentle && plane.speed < 58 && headingOk) {
      plane.y = SkyWorld.RUNWAY.elevation + 4;
      SkyAudio.touchdownThump();
      spawnParticles(plane.x, plane.y, plane.z, 30, '#ffffff', 24, 0.8);
      if (game.ringsDone >= 12) {
        endSortie(true, 'SAFE LANDING!', 'Every ring threaded and the Ember Kite home for supper.');
      } else {
        endSortie(false, 'LANDED EARLY', 'A tidy touchdown, but ' + (12 - game.ringsDone) + ' rings still glow out there.');
      }
    } else if (groundY <= 1 && gentle && plane.speed < 46) {
      endSortie(false, 'DITCHED!', 'The floats saved the day — the harbour boat tows you home.');
      SkyAudio.touchdownThump();
    } else {
      spawnParticles(plane.x, plane.y + 6, plane.z, 70, '#ff8a4a', 40, 1.5);
      spawnParticles(plane.x, plane.y + 6, plane.z, 40, '#3a3f4a', 34, 1.9);
      SkyAudio.crashNoise();
      endSortie(false, 'CRASHED!', overRunway ? 'Too fast or too steep for the strip.' : 'The Ember Isles are unforgiving at that angle.');
    }
  }

  function stepGame(dt) {
    game.time += dt;
    if (game.bannerTimer > 0) game.bannerTimer -= dt;
    stepParticles(dt);
    if (game.mode === 'title') {
      // Attract mode: the Kite cruises itself toward ring one behind the title.
      game.plane.x = Math.sin(game.time * 0.05) * 130;
      game.plane.z = -60 + Math.sin(game.time * 0.021) * 90;
      game.plane.y = 212 + Math.sin(game.time * 0.4) * 9;
      game.plane.bank = Math.sin(game.time * 0.35) * 0.22;
      game.plane.heading = Math.sin(game.time * 0.05) * 0.24;
      return;
    }
    if (game.mode !== 'flying') return;
    const controls = SkyInput.sampleControls();
    game.boosting = controls.boost && game.plane.fuel > 1;
    const previous = { x: game.plane.x, y: game.plane.y, z: game.plane.z };
    SkyAircraft.stepFlight(game.plane, controls, dt);
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      endSortie(false, 'OUT OF TIME', 'The lanterns are lit and the course is closed for the night.');
      return;
    }
    checkRingPass(previous);
    checkGroundContact();
    if (game.plane.stalled && game.time > game.stallBeepAt) {
      SkyAudio.stallWarning(); game.stallBeepAt = game.time + 1.1;
    }
    // Wingtip vapour trails when pulling hard.
    if (Math.abs(game.plane.bank) > 0.55 && Math.random() < 0.65) {
      const side = game.plane.bank > 0 ? 1 : -1;
      spawnParticles(
        game.plane.x + Math.cos(game.plane.heading) * side * 13, game.plane.y,
        game.plane.z - Math.sin(game.plane.heading) * side * 13, 1, '#ffffff', 2, 0.85);
    }
    SkyAudio.updateEngine(game.plane.throttle, game.plane.speed, true);
  }

  function drawCockpitNose(w, h) {
    // From the pilot seat: orange nose, spinning prop, canopy frame pillars.
    const cx = w / 2, baseY = h - 118;
    ctx.fillStyle = '#e85d24';
    ctx.beginPath();
    ctx.moveTo(cx - 118, baseY + 40);
    ctx.quadraticCurveTo(cx - 46, baseY - 66, cx, baseY - 74);
    ctx.quadraticCurveTo(cx + 46, baseY - 66, cx + 118, baseY + 40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff1d6';
    ctx.beginPath(); ctx.ellipse(cx, baseY - 52, 13, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(cx, baseY - 80);
    ctx.fillStyle = 'rgba(30,30,40,0.16)';
    ctx.beginPath(); ctx.ellipse(0, 0, 150, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,44,0.7)'; ctx.lineWidth = 7;
    const blade = game.time * 26;
    for (let i = 0; i < 3; i++) {
      const a = blade + i * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 146, Math.sin(a) * 24); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(16,20,30,0.92)'; ctx.lineWidth = 26;
    ctx.beginPath(); ctx.moveTo(-14, h); ctx.quadraticCurveTo(70, h * 0.34, w * 0.30, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w + 14, h); ctx.quadraticCurveTo(w - 70, h * 0.34, w * 0.70, -16); ctx.stroke();
    ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(w * 0.30, -8); ctx.quadraticCurveTo(w / 2, 34, w * 0.70, -8); ctx.stroke();
  }

  function drawFrame() {
    const w = canvas.width, h = canvas.height;
    const palette = SkyConfig.paletteNamed(game.paletteName);
    SkyRender.beginView(ctx, w, h, game.plane, palette, game.time, game.camera);
    SkyRender.drawScene(ctx, game);
    if (game.camera === 'chase') {
      const planeScale = Math.max(0.72, Math.min(1.3, w / 1280)) * 1.12;
      SkyAircraft.drawAircraft(ctx, w / 2, h * 0.615, planeScale,
        game.plane.bank, game.plane.pitch, game.time, game.plane.throttle, game.boosting);
    } else {
      drawCockpitNose(w, h);
    }
    SkyHud.drawTargetArrow(ctx, w, h, game);
    SkyHud.drawTopHud(ctx, w, game);
    SkyHud.drawCockpitPanel(ctx, w, h, game);
    if (game.mode === 'title') SkyHud.drawTitleScreen(ctx, w, h, game);
    if (game.mode === 'paused') SkyHud.drawPaused(ctx, w, h);
    if (game.mode === 'ended') SkyHud.drawEndScreen(ctx, w, h, game);
  }

  // Deterministic screenshot scenes: ?shot=1..4 pins light, place and progress.
  function applyShotScene(n) {
    const P = game.plane;
    game.mode = 'flying';
    if (n === 1) {          // COVER: sunset chase, ring + runway + isles ahead
      game.paletteName = 'sunset'; game.camera = 'chase'; game.sunAzimuth = 0.42;
      Object.assign(P, { x: -222, y: 218, z: 150, heading: 0.16, pitch: 0.03, bank: -0.13, speed: 74, throttle: 0.72, fuel: 86 });
      game.ringsDone = 0; game.score = 0; game.timeLeft = 142;
      game.missionText = 'Thread ring 1 of 12 — follow the golden arrow';
      flashBanner('Ring Runner — Ember Isles sunset sortie');
    } else if (n === 2) {   // cockpit over the harbour town at noon
      game.paletteName = 'noon'; game.camera = 'cockpit'; game.sunAzimuth = -0.5;
      Object.assign(P, { x: -760, y: 262, z: -40, heading: -0.32, pitch: 0.01, bank: 0.14, speed: 68, throttle: 0.64, fuel: 74 });
      game.ringsDone = 2; game.score = 2500; game.timeLeft = 118;
      game.missionText = 'Thread ring 3 of 12 — over Lantern Cay harbour';
      flashBanner('CENTRE HIT +1500  ·  +9s');
    } else if (n === 3) {   // hard bank through a ring beside Mount Vesper
      game.paletteName = 'alpine'; game.camera = 'chase'; game.sunAzimuth = 0.8;
      Object.assign(P, { x: 238, y: 388, z: 1490, heading: 0.64, pitch: 0.08, bank: 0.58, speed: 96, throttle: 0.88, fuel: 58 });
      game.ringsDone = 5; game.score = 7500; game.timeLeft = 96;
      game.missionText = 'Thread ring 6 of 12 — mind Mount Vesper';
      flashBanner('RING 1000  ·  +9s');
    } else if (n === 4) {   // dusk final approach, runway lights lit
      game.paletteName = 'dusk'; game.camera = 'chase'; game.sunAzimuth = 0.18;
      Object.assign(P, { x: -96, y: 152, z: 196, heading: 0.07, pitch: -0.05, bank: 0.06, speed: 44, throttle: 0.34, fuel: 31 });
      game.ringsDone = 12; game.score = 14800; game.timeLeft = 47;
      game.missionText = 'All rings threaded — land northbound on the Emberholm runway';
      flashBanner('ALL RINGS! Land on Emberholm runway');
    }
    game.bannerTimer = 99; // keep the banner up for the still
    game.time = 12.35;     // fixed blink/prop phase in every shot
  }
  if (game.shot >= 1 && game.shot <= 4) applyShotScene(game.shot);

  let lastStamp = performance.now();
  function frame(stamp) {
    const dt = Math.min(0.05, (stamp - lastStamp) / 1000 || 0.016);
    lastStamp = stamp;
    if (game.shot) {
      // Screenshot scenes drift very slowly so the still stays composed.
      game.time += dt * 0.12;
      if (game.bannerTimer > 0 && game.bannerTimer < 90) game.bannerTimer -= dt;
    } else {
      stepGame(dt);
    }
    drawFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { game, startSortie, restartSortie };
})();
