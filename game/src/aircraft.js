// aircraft.js — flight model for the little Aurora Skies seaplane "Ember Kite",
// plus the hand-drawn vector aircraft the chase camera looks at.
'use strict';
const SkyAircraft = (() => {
  function newFlightState() {
    return {
      x: 0, y: SkyConfig.PLANE.startAltitude, z: -260,
      heading: 0, pitch: 0.02, bank: 0,
      speed: SkyConfig.PLANE.startSpeed, throttle: SkyConfig.PLANE.cruiseThrottle,
      fuel: 100, damage: 0, stalled: false, grounded: false,
    };
  }

  // One physics step. controls: {pitch, roll, rudder, throttleDelta, boost}
  function stepFlight(plane, controls, dt) {
    const P = SkyConfig.PLANE;
    plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt, 0, 1);
    const targetBank = controls.roll * P.maxBank;
    plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 3.4);
    plane.pitch = clamp(plane.pitch + controls.pitch * P.pitchRate * dt, -P.maxPitch, P.maxPitch);
    if (Math.abs(controls.pitch) < 0.01) plane.pitch += (0.015 - plane.pitch) * dt * 0.55;

    const boost = controls.boost && plane.fuel > 1 ? P.boostMultiplier : 1;
    const thrustSpeed = (14 + plane.throttle * (P.maxSpeed - 14)) * boost;
    // Climbing trades speed for height; diving gives it back.
    const gravityTrade = -Math.sin(plane.pitch) * 34;
    plane.speed += ((thrustSpeed + gravityTrade) - plane.speed) * Math.min(1, dt * 0.55);
    plane.speed = clamp(plane.speed, 8, 165);

    plane.stalled = plane.speed < P.stallSpeed && plane.y > SkyWorld.terrainHeightAt(plane.x, plane.z) + 12;
    if (plane.stalled) plane.pitch = Math.max(-0.5, plane.pitch - dt * 0.9);

    const turn = Math.sin(plane.bank) * P.turnFromBank * clamp(plane.speed / 60, 0.45, 1.25);
    plane.heading += (turn + controls.rudder * 0.22) * dt;

    const climb = Math.sin(plane.pitch) * plane.speed - (plane.stalled ? 13 : 0);
    plane.x += Math.sin(plane.heading) * Math.cos(plane.pitch) * plane.speed * dt;
    plane.z += Math.cos(plane.heading) * Math.cos(plane.pitch) * plane.speed * dt;
    plane.y += climb * dt;
    if (plane.y > SkyConfig.WORLD.ceiling) plane.y = SkyConfig.WORLD.ceiling;

    // Soft world wall: bank the nose gently back toward the archipelago.
    const distHome = Math.hypot(plane.x, plane.z - 1400);
    if (distHome > SkyConfig.WORLD.boundRadius) {
      const homeHeading = Math.atan2(-plane.x, 1400 - plane.z);
      let diff = homeHeading - plane.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      plane.heading += diff * dt * 0.5;
    }

    const burn = P.fuelBurnPerSecond * (0.35 + plane.throttle) * (boost > 1 ? 2.4 : 1);
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
    if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
    return plane;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Draw the Ember Kite from behind-above: fuselage, swept wings, tail,
  // spinning prop disc, jet glow, blinking nav lights, floats and shadow blob.
  function drawAircraft(ctx, cx, cy, scale, bank, pitch, time, throttle, boost) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bank * 0.92);
    const s = scale;
    // Slipstream shimmer behind the wingtips.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.4 * s;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 118 * s, 6 * s);
      ctx.quadraticCurveTo(side * 128 * s, 42 * s, side * 112 * s, 86 * s);
      ctx.stroke();
    }
    // Main wing: swept, ember-orange with cream tips.
    const wingGrad = ctx.createLinearGradient(-130 * s, 0, 130 * s, 0);
    wingGrad.addColorStop(0, '#c7431f'); wingGrad.addColorStop(0.5, '#ff7a2f'); wingGrad.addColorStop(1, '#c7431f');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-128 * s, 14 * s); ctx.lineTo(-34 * s, -16 * s); ctx.lineTo(34 * s, -16 * s);
    ctx.lineTo(128 * s, 14 * s); ctx.lineTo(120 * s, 30 * s); ctx.lineTo(30 * s, 8 * s);
    ctx.lineTo(-30 * s, 8 * s); ctx.lineTo(-120 * s, 30 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff1d6';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 128 * s, 14 * s); ctx.lineTo(side * 104 * s, 8 * s);
      ctx.lineTo(side * 98 * s, 24 * s); ctx.lineTo(side * 120 * s, 30 * s); ctx.closePath(); ctx.fill();
    }
    // Tailplane and fin.
    ctx.fillStyle = '#e85d24';
    ctx.beginPath();
    ctx.moveTo(-52 * s, 74 * s); ctx.lineTo(52 * s, 74 * s); ctx.lineTo(44 * s, 88 * s);
    ctx.lineTo(-44 * s, 88 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b83a1c';
    ctx.beginPath();
    ctx.moveTo(-5 * s, 46 * s); ctx.lineTo(0, 8 * s); ctx.lineTo(6 * s, 46 * s);
    ctx.lineTo(6 * s, 82 * s); ctx.lineTo(-5 * s, 82 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(0, 34 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill();
    // Fuselage: teardrop body with a cream spine stripe.
    const bodyGrad = ctx.createLinearGradient(0, -72 * s, 0, 92 * s);
    bodyGrad.addColorStop(0, '#ffb03a'); bodyGrad.addColorStop(0.55, '#ff7a2f'); bodyGrad.addColorStop(1, '#d94f1e');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -78 * s);
    ctx.bezierCurveTo(19 * s, -58 * s, 22 * s, -18 * s, 18 * s, 26 * s);
    ctx.bezierCurveTo(14 * s, 62 * s, 7 * s, 84 * s, 0, 90 * s);
    ctx.bezierCurveTo(-7 * s, 84 * s, -14 * s, 62 * s, -18 * s, 26 * s);
    ctx.bezierCurveTo(-22 * s, -18 * s, -19 * s, -58 * s, 0, -78 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,241,214,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -74 * s); ctx.lineTo(5 * s, -30 * s); ctx.lineTo(4 * s, 40 * s);
    ctx.lineTo(-4 * s, 40 * s); ctx.lineTo(-5 * s, -30 * s); ctx.closePath(); ctx.fill();
    // Glass canopy with a sky reflection slash.
    const glass = ctx.createLinearGradient(0, -52 * s, 0, 2 * s);
    glass.addColorStop(0, '#bfeaff'); glass.addColorStop(1, '#1c5f8f');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.ellipse(0, -26 * s, 12.5 * s, 27 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(-7 * s, -46 * s); ctx.lineTo(3 * s, -14 * s); ctx.stroke();
    // Twin floats on struts (she lands on water or runway alike).
    ctx.strokeStyle = '#7a3a20'; ctx.lineWidth = 3.4 * s;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 14 * s, 18 * s); ctx.lineTo(side * 34 * s, 44 * s); ctx.stroke();
      ctx.fillStyle = '#2a7f8f';
      ctx.beginPath(); ctx.ellipse(side * 36 * s, 52 * s, 8 * s, 30 * s, side * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.ellipse(side * 36 * s, 30 * s, 7 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Propeller disc at the nose, blurred blades + hub.
    ctx.save(); ctx.translate(0, -80 * s);
    ctx.fillStyle = 'rgba(30,30,40,0.20)';
    ctx.beginPath(); ctx.ellipse(0, 0, 46 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,44,0.75)'; ctx.lineWidth = 4.5 * s;
    const blade = time * (14 + throttle * 30);
    for (let i = 0; i < 3; i++) {
      const a = blade + i * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 44 * s, Math.sin(a) * 9 * s); ctx.stroke();
    }
    ctx.fillStyle = '#33303c';
    ctx.beginPath(); ctx.arc(0, 0, 6.5 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Exhaust glow; a proper flame tongue on boost.
    const glow = ctx.createRadialGradient(0, 92 * s, 1, 0, 92 * s, (boost ? 52 : 26) * s);
    glow.addColorStop(0, boost ? 'rgba(140,220,255,0.95)' : 'rgba(255,190,90,0.8)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(0, 98 * s, 13 * s, (boost ? 46 : 24) * s, 0, 0, Math.PI * 2); ctx.fill();
    // Antenna mast + wire to the fin, and a pitot tube under the left wing.
    ctx.strokeStyle = 'rgba(40,36,44,0.8)'; ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(0, 6 * s); ctx.lineTo(0, -6 * s); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,36,44,0.45)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(0, -6 * s); ctx.lineTo(0, 26 * s); ctx.stroke();
    ctx.strokeStyle = '#dfe8f4'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(-72 * s, 16 * s); ctx.lineTo(-72 * s, 30 * s); ctx.stroke();
    // Navigation lights: red port, green starboard, white strobe on the tail.
    const blink = (time % 1.1) < 0.62;
    navLight(ctx, -126 * s, 20 * s, '#ff3b30', blink ? 1 : 0.25, s);
    navLight(ctx, 126 * s, 20 * s, '#2eff7a', blink ? 1 : 0.25, s);
    navLight(ctx, 0, 88 * s, '#ffffff', (time % 1.1) < 0.09 ? 1 : 0.15, s);
    ctx.restore();
  }

  function navLight(ctx, x, y, colour, strength, s) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 15 * s);
    g.addColorStop(0, colour); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha = strength; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 15 * s, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  return { newFlightState, stepFlight, drawAircraft, clamp };
})();
