// hud.js — flight HUD, lit cockpit instruments, minimap, banners and screens.
// Big type and hard contrast: every number must read when shrunk to a thumbnail.
'use strict';
const SkyHud = (() => {
  function panel(ctx, x, y, w, h, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
  function readout(ctx, x, y, label, value, accent) {
    panel(ctx, x, y, 168, 66, 12);
    ctx.fillStyle = 'rgba(8,16,34,0.78)'; ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = accent; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(label, x + 14, y + 22);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 31px system-ui, sans-serif';
    ctx.fillText(value, x + 13, y + 56);
  }

  function drawTopHud(ctx, w, game) {
    const plane = game.plane;
    const altFt = Math.max(0, Math.round(plane.y * 3.281));
    const spdKt = Math.round(plane.speed * 1.944);
    const hdg = Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
    readout(ctx, 16, 14, 'ALTITUDE', altFt + ' ft', '#57d7ff');
    readout(ctx, 196, 14, 'AIRSPEED', spdKt + ' kt', '#7dff9a');
    readout(ctx, 376, 14, 'HEADING', String(hdg).padStart(3, '0') + '° ' + SkyConfig.compassPoint(hdg), '#ffd76a');
    // Score block, right side.
    panel(ctx, w - 356, 14, 340, 66, 12);
    ctx.fillStyle = 'rgba(8,16,34,0.78)'; ctx.fill();
    ctx.strokeStyle = '#ff9a3d'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff9a3d'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('SCORE', w - 342, 36);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 31px system-ui, sans-serif';
    ctx.fillText(String(game.score).padStart(6, '0'), w - 343, 70);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('RING ' + Math.min(game.ringsDone + 1, 12) + '/12', w - 30, 42);
    const secs = Math.max(0, Math.ceil(game.timeLeft));
    ctx.fillStyle = secs <= 20 ? '#ff5a4a' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), w - 30, 70);
    ctx.textAlign = 'left';
    // Mission line under the readouts.
    panel(ctx, 16, 90, 528, 36, 10);
    ctx.fillStyle = 'rgba(8,16,34,0.62)'; ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(game.missionText, 30, 115);
    if (plane.stalled) warningBanner(ctx, w, 'STALL — nose down, add throttle!');
    else if (plane.fuel < 18 && plane.fuel > 0) warningBanner(ctx, w, 'LOW FUEL — land soon!');
    else if (game.banner && game.bannerTimer > 0) centreBanner(ctx, w, game.banner);
  }

  function warningBanner(ctx, w, text) {
    panel(ctx, w / 2 - 270, 92, 540, 44, 12);
    ctx.fillStyle = 'rgba(160,24,16,0.88)'; ctx.fill();
    ctx.strokeStyle = '#ffb0a0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(text, w / 2, 122); ctx.textAlign = 'left';
  }
  function centreBanner(ctx, w, text) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(8,16,34,0.55)';
    const tw = ctx.measureText(text).width;
    panel(ctx, w / 2 - tw / 2 - 26, 138, tw + 52, 58, 14); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.fillText(text, w / 2, 180);
    ctx.textAlign = 'left';
  }

  // Arrow at the screen edge (or over the ring) pointing at the next target.
  function drawTargetArrow(ctx, w, h, game) {
    const ring = SkyWorld.RING_COURSE[Math.min(game.ringsDone, 11)];
    const target = game.ringsDone >= 12
      ? { x: SkyWorld.RUNWAY.x, y: SkyWorld.RUNWAY.elevation + 30, z: SkyWorld.RUNWAY.z - 320 }
      : ring;
    const p = SkyRender.project(target.x, target.y, target.z);
    const dist = Math.round(Math.hypot(target.x - game.plane.x, target.z - game.plane.z));
    ctx.save();
    if (p && p.x > 70 && p.x < w - 70 && p.y > 150 && p.y < h - 210) {
      ctx.translate(p.x, p.y - SkyConfig.RACE.ringRadius * p.scale - 34);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(-13, -6); ctx.lineTo(13, -6); ctx.closePath(); ctx.fill();
      ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff'; ctx.fillText(dist + ' m', 0, -14);
    } else {
      const bearing = Math.atan2(target.x - game.plane.x, target.z - game.plane.z);
      let rel = bearing - game.plane.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const ax = w / 2 + Math.sin(rel) * (w / 2 - 90);
      const ay = 190 + (Math.abs(rel) > 2.2 ? 60 : 0);
      ctx.translate(ax, ay); ctx.rotate(rel);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-16, 14); ctx.lineTo(16, 14); ctx.closePath(); ctx.fill();
      ctx.rotate(-rel);
      ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff'; ctx.fillText(dist + ' m', 0, 40);
    }
    ctx.restore(); ctx.textAlign = 'left';
  }

  // The lit instrument panel across the bottom: five round gauges + throttle.
  function drawCockpitPanel(ctx, w, h, game) {
    const plane = game.plane;
    const panelH = 148, top = h - panelH;
    const grad = ctx.createLinearGradient(0, top, 0, h);
    grad.addColorStop(0, '#2c3242'); grad.addColorStop(0.18, '#171c28'); grad.addColorStop(1, '#0b0f18');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h); ctx.lineTo(0, top + 34);
    ctx.quadraticCurveTo(w / 2, top - 26, w, top + 34);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,90,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, top + 34);
    ctx.quadraticCurveTo(w / 2, top - 26, w, top + 34); ctx.stroke();
    // Rivets along the glareshield.
    ctx.fillStyle = '#8a93a8';
    for (let i = 0; i < 17; i++) {
      const x = 30 + i * (w - 60) / 16;
      const y = top + 30 - Math.sin(i / 16 * Math.PI) * 26;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    const gy = top + 82, r = 52;
    drawAttitudeGauge(ctx, w / 2, gy, r + 6, plane);
    drawDialGauge(ctx, w / 2 - 300, gy, r, 'ALT', 'ft x100',
      (plane.y * 3.281 / 100) % 10, 10, '#57d7ff', Math.round(plane.y * 3.281));
    drawDialGauge(ctx, w / 2 - 168, gy, r, 'SPEED', 'knots',
      Math.min(plane.speed * 1.944, 240) / 24, 10, '#7dff9a', Math.round(plane.speed * 1.944));
    drawCompassGauge(ctx, w / 2 + 168, gy, r, plane);
    drawDialGauge(ctx, w / 2 + 300, gy, r, 'FUEL', 'percent',
      plane.fuel / 10, 10, plane.fuel < 18 ? '#ff5a4a' : '#ffb03a', Math.round(plane.fuel));
    drawThrottleLever(ctx, w - 92, top + 26, 82, plane.throttle, game.boosting);
    drawMinimap(ctx, 22, top + 22, 118, game);
    // Panel placard with the aircraft name, on the glareshield above the gauges.
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('EMBER KITE · AURORA SKIES', w / 2, top + 14);
    ctx.textAlign = 'left';
  }

  function gaugeFace(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, '#232c40'); g.addColorStop(1, '#0a0e18');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.stroke();
  }
  function needle(ctx, x, y, r, angle, colour) {
    ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
    ctx.lineTo(x + Math.cos(angle) * r * 0.78, y + Math.sin(angle) * r * 0.78); ctx.stroke();
    ctx.fillStyle = '#e8ecf4';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = 'butt';
  }
  function drawDialGauge(ctx, x, y, r, label, unit, value, max, colour, digital) {
    gaugeFace(ctx, x, y, r);
    ctx.fillStyle = '#dfe8f4'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i <= max; i++) {
      const a = Math.PI * 0.75 + (i / max) * Math.PI * 1.5;
      const tx = x + Math.cos(a) * (r - 15), ty = y + Math.sin(a) * (r - 15);
      ctx.fillText(String(i), tx, ty + 4);
      ctx.strokeStyle = '#dfe8f4'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8));
      ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); ctx.stroke();
    }
    needle(ctx, x, y, r, Math.PI * 0.75 + (Math.max(0, Math.min(max, value)) / max) * Math.PI * 1.5, colour);
    ctx.fillStyle = colour; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(label, x, y + r - 16);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(String(digital), x, y + 24);
    ctx.fillStyle = 'rgba(220,232,244,0.7)'; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(unit, x, y - 18);
    ctx.textAlign = 'left';
  }
  function drawAttitudeGauge(ctx, x, y, r, plane) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-plane.bank);
    const pitchPx = plane.pitch * r * 1.5;
    ctx.fillStyle = '#3d8fd9'; ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
    ctx.lineWidth = 1.6;
    for (const step of [-0.32, -0.16, 0.16, 0.32]) {
      const ly = pitchPx + step * r * 1.5;
      ctx.beginPath(); ctx.moveTo(-r * 0.34, ly); ctx.lineTo(r * 0.34, ly); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    // Fixed miniature aircraft symbol.
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + 8);
    ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + 8);
    ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('ATTITUDE', x, y + r - 8); ctx.textAlign = 'left';
  }
  function drawCompassGauge(ctx, x, y, r, plane) {
    gaugeFace(ctx, x, y, r);
    const hdgDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-plane.heading);
    ctx.fillStyle = '#dfe8f4'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    const letters = ['N', 'E', 'S', 'W'];
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 - Math.PI / 2;
      const tx = Math.cos(a) * (r - 16), ty = Math.sin(a) * (r - 16);
      if (i % 3 === 0) {
        ctx.fillStyle = i === 0 ? '#ff5a4a' : '#dfe8f4';
        ctx.fillText(letters[i / 3], tx, ty + 5);
      } else {
        ctx.fillStyle = '#dfe8f4';
        ctx.beginPath(); ctx.arc(tx, ty, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.moveTo(x, y - r + 4); ctx.lineTo(x - 7, y - r + 18); ctx.lineTo(x + 7, y - r + 18);
    ctx.closePath(); ctx.fill();
    needle(ctx, x, y, r * 0.8, -Math.PI / 2, '#ffd76a');
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('COMPASS ' + String(Math.round(hdgDeg)).padStart(3, '0') + '°', x, y + r - 14);
    ctx.textAlign = 'left';
  }
  function drawThrottleLever(ctx, x, y, h, throttle, boosting) {
    ctx.fillStyle = 'rgba(220,232,244,0.85)'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('THROTTLE', x + 26, y - 4);
    panel(ctx, x, y + 4, 52, h, 9);
    ctx.fillStyle = '#0a0e18'; ctx.fill();
    ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 2; ctx.stroke();
    const fillH = (h - 12) * throttle;
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, '#2eff7a'); grad.addColorStop(0.7, '#ffd76a'); grad.addColorStop(1, '#ff5a4a');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 7, y + h - 6 - fillH, 38, fillH);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(Math.round(throttle * 100) + '%', x + 26, y + h + 24);
    if (boosting) {
      ctx.fillStyle = '#57d7ff'; ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('BOOST!', x + 26, y + h + 44);
    }
    ctx.textAlign = 'left';
  }
  function drawMinimap(ctx, x, y, size, game) {
    panel(ctx, x, y, size, size, 12);
    ctx.fillStyle = 'rgba(10,42,78,0.92)'; ctx.fill();
    ctx.strokeStyle = '#57d7ff'; ctx.lineWidth = 2; ctx.stroke();
    const map = (wx, wz) => [x + size / 2 + wx / 5600 * size, y + size - 8 - (wz + 900) / 4800 * (size - 16)];
    ctx.fillStyle = '#3f9e57';
    for (const isle of SkyWorld.ISLANDS) {
      const [mx, my] = map(isle.x, isle.z);
      ctx.beginPath(); ctx.arc(mx, my, Math.max(2.2, isle.radius / 9500 * size), 0, Math.PI * 2); ctx.fill();
    }
    const [rx, ry] = map(SkyWorld.RUNWAY.x, SkyWorld.RUNWAY.z);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(rx - 1.6, ry - 7, 3.2, 14);
    SkyWorld.RING_COURSE.forEach((ring, i) => {
      const [mx, my] = map(ring.x, ring.z);
      ctx.strokeStyle = i < game.ringsDone ? '#2eff7a' : i === game.ringsDone ? '#ffd76a' : 'rgba(255,215,106,0.45)';
      ctx.lineWidth = i === game.ringsDone ? 2.6 : 1.6;
      ctx.beginPath(); ctx.arc(mx, my, i === game.ringsDone ? 5 : 3.4, 0, Math.PI * 2); ctx.stroke();
    });
    const [px, py] = map(game.plane.x, game.plane.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(game.plane.heading);
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-5.4, 6); ctx.lineTo(0, 3); ctx.lineTo(5.4, 6);
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#bfeaff'; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('EMBER ISLES', x + 8, y + 15);
    ctx.fillStyle = '#ff5a4a'; ctx.fillText('N', x + size - 16, y + 15);
  }

  function drawTitleScreen(ctx, w, h, game) {
    ctx.fillStyle = 'rgba(6,10,26,0.42)'; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('AURORA SKIES', w / 2, 196);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('Ring Runner over the Ember Isles', w / 2, 240);
    ctx.font = '21px system-ui, sans-serif'; ctx.fillStyle = '#dfeaff';
    ctx.fillText('Thread 12 golden rings around the archipelago, then land on Emberholm runway.', w / 2, 286);
    ctx.fillText('Mind your fuel, your speed and the mountains. Centre hits pay double.', w / 2, 316);
    panel(ctx, w / 2 - 190, 348, 380, 64, 16);
    ctx.fillStyle = '#ff7a2f'; ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('▶  TAKE OFF  (Enter)', w / 2, 390);
    ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#ffe9b8';
    SkyConfig.CONTROLS_HELP.forEach((line, i) => ctx.fillText(line, w / 2, 462 + i * 30));
    ctx.textAlign = 'left';
  }

  function drawEndScreen(ctx, w, h, game) {
    ctx.fillStyle = game.won ? 'rgba(8,40,24,0.55)' : 'rgba(40,8,10,0.58)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = game.won ? '#7dff9a' : '#ff8a7a';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(game.won ? 'SAFE LANDING!' : game.endTitle, w / 2, 210);
    ctx.fillStyle = '#ffffff'; ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(game.endText, w / 2, 254);
    ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillStyle = '#ffd76a';
    ctx.fillText('SCORE  ' + game.score + '      GRADE  ' + game.grade, w / 2, 322);
    ctx.font = '22px system-ui, sans-serif'; ctx.fillStyle = '#dfeaff';
    ctx.fillText('Rings ' + game.ringsDone + '/12 · Fuel left ' + Math.round(game.plane.fuel) +
      '% · Time left ' + Math.max(0, Math.ceil(game.timeLeft)) + 's · Best ' + game.best, w / 2, 364);
    panel(ctx, w / 2 - 200, 404, 400, 60, 16);
    ctx.fillStyle = '#ff7a2f'; ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.fillText('↻  FLY AGAIN  (R)', w / 2, 443);
    ctx.textAlign = 'left';
  }

  function drawPaused(ctx, w, h) {
    ctx.fillStyle = 'rgba(6,10,26,0.55)'; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('PAUSED', w / 2, h / 2 - 10);
    ctx.font = '23px system-ui, sans-serif'; ctx.fillStyle = '#dfeaff';
    ctx.fillText('Press P to keep flying · R to restart the sortie', w / 2, h / 2 + 36);
    ctx.textAlign = 'left';
  }

  return { drawTopHud, drawCockpitPanel, drawTargetArrow, drawTitleScreen, drawEndScreen, drawPaused };
})();
