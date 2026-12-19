// render.js — hand-rolled 3D projection on a 2D canvas: sky, sea, Ember Isles,
// runway, golden rings, harbour town, clouds, birds and the chase camera.
'use strict';
const SkyRender = (() => {
  const FOCAL = 760;
  let view = null; // {w,h,cx,horizon,heading,pitch,bank,camX,camY,camZ,pal,time}

  function beginView(ctx, w, h, plane, palette, time, cameraMode) {
    const lift = cameraMode === 'cockpit' ? 4 : 26;
    view = {
      w, h, cx: w / 2, pal: palette, time,
      horizon: h * 0.40 + plane.pitch * 340,
      heading: plane.heading, pitch: plane.pitch, bank: plane.bank,
      camX: plane.x - Math.sin(plane.heading) * (cameraMode === 'cockpit' ? 0 : 30),
      camY: plane.y + lift,
      camZ: plane.z - Math.cos(plane.heading) * (cameraMode === 'cockpit' ? 0 : 30),
    };
    return view;
  }

  // World point -> screen. Returns null behind the camera.
  function project(x, y, z) {
    const dx = x - view.camX, dz = z - view.camZ;
    const sin = Math.sin(view.heading), cos = Math.cos(view.heading);
    const fwd = dx * sin + dz * cos;
    const right = dx * cos - dz * sin;
    if (fwd < 6) return null;
    return {
      x: view.cx + (right / fwd) * FOCAL,
      y: view.horizon - ((y - view.camY) / fwd) * FOCAL,
      fwd, scale: FOCAL / fwd,
    };
  }
  // Like project, but clamps depth so big ground polygons survive overhead passes.
  function projectClamped(x, y, z) {
    const dx = x - view.camX, dz = z - view.camZ;
    const sin = Math.sin(view.heading), cos = Math.cos(view.heading);
    let fwd = dx * sin + dz * cos;
    const right = dx * cos - dz * sin;
    fwd = Math.max(fwd, 26);
    return { x: view.cx + (right / fwd) * FOCAL, y: view.horizon - ((y - view.camY) / fwd) * FOCAL, fwd, scale: FOCAL / fwd };
  }
  function depthOf(x, z) {
    const dx = x - view.camX, dz = z - view.camZ;
    return dx * Math.sin(view.heading) + dz * Math.cos(view.heading);
  }

  function drawSkyAndSea(ctx, sunAzimuth) {
    const { w, h, pal, horizon } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
    sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.52, pal.skyMid);
    sky.addColorStop(0.85, pal.skyLow); sky.addColorStop(1, pal.horizon);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon + 2);
    // Sun disc + halo, sliding across the sky as the nose swings.
    let rel = sunAzimuth - view.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const sunX = view.cx + Math.tan(rel) * FOCAL;
    const sunY = horizon - h * 0.16;
    if (sunX > -220 && sunX < w + 220) {
      const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 240);
      halo.addColorStop(0, pal.sunGlow); halo.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = halo; ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
      ctx.fillStyle = pal.sun;
      ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(sunX, sunY, 25, 0, Math.PI * 2); ctx.fill();
    }
    view.sunX = sunX;
    // Sea from horizon to the bottom of frame, with a glitter path under the sun.
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, pal.seaFar); sea.addColorStop(1, pal.seaNear);
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, w, h - horizon);
    if (sunX > -100 && sunX < w + 100) {
      const glitter = ctx.createLinearGradient(sunX - 90, horizon, sunX + 90, horizon);
      glitter.addColorStop(0, 'rgba(255,180,80,0)');
      glitter.addColorStop(0.5, 'rgba(255,190,90,0.34)');
      glitter.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = glitter;
      ctx.beginPath();
      ctx.moveTo(sunX - 26, horizon); ctx.lineTo(sunX + 26, horizon);
      ctx.lineTo(sunX + 150, h); ctx.lineTo(sunX - 150, h); ctx.closePath(); ctx.fill();
    }
    drawSeaSparkles(ctx);
  }

  function drawSeaSparkles(ctx) {
    const rand = SkyWorld.seededRandom(777);
    ctx.strokeStyle = view.pal.seaSparkle; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 260; i++) {
      const gx = Math.floor(view.camX / 90) * 90 + (rand() - 0.5) * 5200;
      const gz = Math.floor(view.camZ / 90) * 90 + rand() * 3400 - 200;
      const p = project(gx, 0, gz);
      if (!p || p.y < view.horizon + 3 || p.y > view.h) continue;
      const len = Math.min(26, 3.2 * p.scale);
      ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y);
    }
    ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
  }

  function islandPolygon(ctx, isle, radiusScale, y, fill) {
    ctx.fillStyle = fill; ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const wobble = 1 + 0.10 * Math.sin(a * 3 + isle.x * 0.01) + 0.06 * Math.sin(a * 5 + isle.z * 0.01);
      const p = projectClamped(isle.x + Math.cos(a) * isle.radius * radiusScale * wobble, y,
                               isle.z + Math.sin(a) * isle.radius * radiusScale * wobble);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawIsland(ctx, isle) {
    const pal = view.pal;
    islandPolygon(ctx, isle, 1.06, 1.5, 'rgba(255,255,255,0.35)');   // surf ring
    islandPolygon(ctx, isle, 1.0, 3, pal.sand);                        // beach
    islandPolygon(ctx, isle, 0.88, isle.height * 0.16, pal.grass);     // green apron
    // Peak cone as shaded facets fanning from the summit. The runway island
    // keeps a low shoulder so the strip sits on flat ground, not a slope.
    const coneHeight = isle.kind === 'runway' ? 52 : isle.height;
    const peak = projectClamped(isle.x, coneHeight, isle.z);
    const facets = 18;
    for (let i = 0; i < facets; i++) {
      const a1 = (i / facets) * Math.PI * 2, a2 = ((i + 1) / facets) * Math.PI * 2;
      const baseY = coneHeight * 0.14;
      const p1 = projectClamped(isle.x + Math.cos(a1) * isle.radius * 0.80, baseY, isle.z + Math.sin(a1) * isle.radius * 0.80);
      const p2 = projectClamped(isle.x + Math.cos(a2) * isle.radius * 0.80, baseY, isle.z + Math.sin(a2) * isle.radius * 0.80);
      const lit = 0.5 + 0.5 * Math.cos(a1 - 2.2);
      ctx.fillStyle = shade(isle.height > 200 ? pal.rock : pal.grassDark, 0.72 + lit * 0.5);
      ctx.beginPath(); ctx.moveTo(peak.x, peak.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.closePath(); ctx.fill();
    }
    if (isle.height > 175) { // snow cap
      const capY = isle.height * 0.68;
      for (let i = 0; i < facets; i++) {
        const a1 = (i / facets) * Math.PI * 2, a2 = ((i + 1) / facets) * Math.PI * 2;
        const r = isle.radius * 0.80 * (1 - 0.68) / (1 - 0.14) * 0.9;
        const p1 = projectClamped(isle.x + Math.cos(a1) * r, capY, isle.z + Math.sin(a1) * r);
        const p2 = projectClamped(isle.x + Math.cos(a2) * r, capY, isle.z + Math.sin(a2) * r);
        ctx.fillStyle = i % 2 ? pal.snow : shade(pal.snow, 0.88);
        ctx.beginPath(); ctx.moveTo(peak.x, peak.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  function shade(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((n >> 16) & 255) * factor) | 0;
    const g = Math.min(255, ((n >> 8) & 255) * factor) | 0;
    const b = Math.min(255, (n & 255) * factor) | 0;
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawRunway(ctx) {
    const R = SkyWorld.RUNWAY, pal = view.pal;
    const hw = R.width / 2, hl = R.length / 2, y = R.elevation + 1;
    const corner = (dx, dz) => projectClamped(R.x + dx, y, R.z + dz);
    const c = [corner(-hw, -hl), corner(hw, -hl), corner(hw, hl), corner(-hw, hl)];
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath(); c.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f4f6ff'; ctx.lineWidth = Math.max(1.4, 0.5 * c[0].scale);
    ctx.stroke();
    // Threshold piano keys at the near end.
    ctx.fillStyle = '#ffffff';
    for (let i = -2; i <= 2; i++) {
      const a = corner(i * 8 - 2.4, -hl + 6), b = corner(i * 8 + 2.4, -hl + 6);
      const d = corner(i * 8 + 2.4, -hl + 52), e = corner(i * 8 - 2.4, -hl + 52);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y);
      ctx.closePath(); ctx.fill();
    }
    // Centreline dashes marching away.
    for (let dz = -hl + 80; dz < hl - 40; dz += 64) {
      const a = corner(-1.6, dz), b = corner(1.6, dz), d = corner(1.6, dz + 34), e = corner(-1.6, dz + 34);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y);
      ctx.closePath(); ctx.fill();
    }
    // Edge lights, amber, glowing harder at dusk.
    for (let dz = -hl; dz <= hl; dz += 56) {
      for (const side of [-1, 1]) {
        const p = project(R.x + side * (hw + 5), y + 2, R.z + dz);
        if (!p) continue;
        const r = Math.max(1.6, 1.5 * p.scale);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
        g.addColorStop(0, 'rgba(255,205,90,0.95)'); g.addColorStop(1, 'rgba(255,180,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    drawTower(ctx);
  }

  function drawTower(ctx) {
    const R = SkyWorld.RUNWAY;
    const base = project(R.x + 95, R.elevation, R.z - 60);
    if (!base) return;
    const s = base.scale, topY = base.y - 52 * s;
    ctx.fillStyle = '#e8dcc8'; ctx.fillRect(base.x - 9 * s, topY + 16 * s, 18 * s, 36 * s);
    ctx.fillStyle = '#22404f'; ctx.fillRect(base.x - 15 * s, topY, 30 * s, 17 * s);
    ctx.fillStyle = '#bfeaff'; ctx.fillRect(base.x - 13 * s, topY + 3 * s, 26 * s, 8 * s);
    ctx.fillStyle = '#b84a4a';
    ctx.beginPath(); ctx.moveTo(base.x - 17 * s, topY); ctx.lineTo(base.x, topY - 10 * s);
    ctx.lineTo(base.x + 17 * s, topY); ctx.closePath(); ctx.fill();
    const beaconOn = (view.time % 1.4) < 0.7;
    ctx.fillStyle = beaconOn ? '#7dff9a' : '#1d5c33';
    ctx.beginPath(); ctx.arc(base.x, topY - 12 * s, Math.max(2, 3 * s), 0, Math.PI * 2); ctx.fill();
    // Windsocks tells the pilot which way the Ember breeze blows.
    const sock = project(R.x - 80, R.elevation, R.z - 140);
    if (sock) {
      const ss = sock.scale;
      ctx.strokeStyle = '#f4f6ff'; ctx.lineWidth = Math.max(1.4, 1.2 * ss);
      ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x, sock.y - 30 * ss); ctx.stroke();
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath(); ctx.moveTo(sock.x, sock.y - 30 * ss);
      ctx.lineTo(sock.x + 26 * ss, sock.y - 26 * ss); ctx.lineTo(sock.x, sock.y - 21 * ss);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawLighthouse(ctx) {
    const L = SkyWorld.LIGHTHOUSE;
    const base = project(L.x, L.baseY, L.z);
    if (!base || base.scale < 0.03) return;
    const s = base.scale, topY = base.y - L.height * s;
    for (let band = 0; band < 5; band++) {
      const y1 = base.y - band * L.height * s / 5, y0 = base.y - (band + 1) * L.height * s / 5;
      const w1 = (13 - band * 1.1) * s, w0 = (13 - (band + 1) * 1.1) * s;
      ctx.fillStyle = band % 2 ? '#f4f0e4' : '#c23b2e';
      ctx.beginPath(); ctx.moveTo(base.x - w1, y1); ctx.lineTo(base.x + w1, y1);
      ctx.lineTo(base.x + w0, y0); ctx.lineTo(base.x - w0, y0); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#22404f'; ctx.fillRect(base.x - 9 * s, topY - 13 * s, 18 * s, 13 * s);
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(base.x - 6 * s, topY - 10 * s, 12 * s, 8 * s);
    ctx.fillStyle = '#8a2a20';
    ctx.beginPath(); ctx.moveTo(base.x - 11 * s, topY - 13 * s); ctx.lineTo(base.x, topY - 24 * s);
    ctx.lineTo(base.x + 11 * s, topY - 13 * s); ctx.closePath(); ctx.fill();
    const beamAngle = view.time * 0.7;
    const beam = ctx.createLinearGradient(base.x, topY - 6 * s,
      base.x + Math.cos(beamAngle) * 260 * s, topY - 6 * s + Math.sin(beamAngle) * 40 * s);
    beam.addColorStop(0, 'rgba(255,230,150,0.5)'); beam.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(base.x, topY - 6 * s);
    ctx.lineTo(base.x + Math.cos(beamAngle) * 260 * s, topY - 26 * s + Math.sin(beamAngle) * 40 * s);
    ctx.lineTo(base.x + Math.cos(beamAngle) * 260 * s, topY + 14 * s + Math.sin(beamAngle) * 40 * s);
    ctx.closePath(); ctx.fill();
  }

  function drawRing(ctx, ring, index, state) {
    const p = project(ring.x, ring.y, ring.z);
    if (!p) return;
    const radius = SkyConfig.RACE.ringRadius * p.scale;
    if (radius < 3) return;
    const active = state === 'active';
    const colour = state === 'done' ? 'rgba(80,255,150,' : 'rgba(255,196,40,';
    if (active) { // light pillar so the target reads from kilometres out
      const beam = ctx.createLinearGradient(p.x, p.y - radius * 3.4, p.x, p.y + radius * 3.4);
      beam.addColorStop(0, 'rgba(255,210,80,0)'); beam.addColorStop(0.5, 'rgba(255,210,80,0.20)');
      beam.addColorStop(1, 'rgba(255,210,80,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(p.x - radius * 0.16, p.y - radius * 3.4, radius * 0.32, radius * 6.8);
    }
    const pulse = active ? 1 + Math.sin(view.time * 4) * 0.035 : 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(pulse, pulse);
    ctx.strokeStyle = colour + (active ? '0.30)' : '0.16)');
    ctx.lineWidth = Math.max(3, radius * 0.20);
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = colour + (active ? '1)' : state === 'done' ? '0.55)' : '0.62)');
    ctx.lineWidth = Math.max(2, radius * 0.085);
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, radius * 0.028);
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.93, 0, Math.PI * 2); ctx.stroke();
    // Chevron studs around the rim + the ring number on top.
    ctx.fillStyle = colour + (active ? '1)' : '0.7)');
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + view.time * (active ? 0.7 : 0.12);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, Math.max(1.6, radius * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
    if (radius > 26) {
      ctx.font = 'bold ' + Math.round(radius * 0.42) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(60,35,0,0.85)';
      ctx.beginPath(); ctx.arc(0, -radius, radius * 0.30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd76a'; ctx.fillText(String(index + 1), 0, -radius + 1);
    }
    ctx.restore();
  }

  function drawHouse(ctx, house, seedIndex) {
    const p = project(house.x, house.y, house.z);
    if (!p || p.scale < 0.02) return;
    const w = house.w * p.scale, h = house.h * p.scale;
    ctx.fillStyle = shade(view.pal.cityWall, 0.82 + house.tone * 0.3);
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.fillStyle = view.pal.cityRoof;
    ctx.beginPath(); ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h - w * 0.34);
    ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
    if (w > 9) {
      ctx.fillStyle = view.pal.windowLit;
      const cols = Math.max(1, Math.floor(w / 9)), rows = Math.max(1, Math.floor(h / 11));
      for (let cxI = 0; cxI < cols; cxI++) for (let ry = 0; ry < rows; ry++) {
        if ((seedIndex * 7 + cxI * 3 + ry * 5) % 3 === 0) continue;
        ctx.fillRect(p.x - w / 2 + 3 + cxI * 9, p.y - h + 4 + ry * 11, 4.4, 5.6);
      }
    }
  }

  function drawTree(ctx, tree) {
    const p = project(tree.x, tree.y, tree.z);
    if (!p || p.scale < 0.03) return;
    const s = p.scale * tree.s;
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 11 * s); ctx.stroke();
    if (tree.palm) {
      ctx.strokeStyle = view.pal.tree; ctx.lineWidth = Math.max(1.2, 2 * s);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (0.08 + i * 0.17);
        ctx.beginPath(); ctx.moveTo(p.x, p.y - 11 * s);
        ctx.quadraticCurveTo(p.x + Math.cos(a) * 9 * s, p.y - 11 * s - Math.sin(a) * 7 * s,
                             p.x + Math.cos(a) * 14 * s, p.y - 8 * s - Math.sin(a) * 4 * s);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = view.pal.tree;
      ctx.beginPath(); ctx.arc(p.x, p.y - 15 * s, 7.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x - 5 * s, p.y - 10 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + 5 * s, p.y - 10 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBoat(ctx, boat) {
    const p = project(boat.x, 0, boat.z);
    if (!p || p.scale < 0.03) return;
    const s = p.scale;
    ctx.fillStyle = '#8a4a2a';
    ctx.beginPath(); ctx.moveTo(p.x - 16 * s, p.y); ctx.lineTo(p.x + 16 * s, p.y);
    ctx.lineTo(p.x + 10 * s, p.y + 6 * s); ctx.lineTo(p.x - 10 * s, p.y + 6 * s);
    ctx.closePath(); ctx.fill();
    if (boat.sail) {
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = Math.max(1, 1.6 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 30 * s); ctx.stroke();
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 30 * s); ctx.lineTo(p.x, p.y - 3 * s);
      ctx.lineTo(p.x + 17 * s, p.y - 3 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 27 * s); ctx.lineTo(p.x, p.y - 4 * s);
      ctx.lineTo(p.x - 12 * s, p.y - 4 * s); ctx.closePath(); ctx.fill();
    }
  }

  function drawCloud(ctx, cloud) {
    const drift = (view.time * 4 + cloud.seed * 40) % 9000;
    const p = project(cloud.x + drift - 4500, cloud.y, cloud.z);
    if (!p || p.scale < 0.012) return;
    const s = cloud.s * p.scale;
    const rand = SkyWorld.seededRandom(Math.floor(cloud.seed * 1000) + 5);
    for (let i = 0; i < cloud.puffs; i++) {
      const ox = (rand() - 0.5) * s * 1.7, oy = (rand() - 0.5) * s * 0.34;
      const r = s * (0.34 + rand() * 0.3);
      ctx.fillStyle = view.pal.cloudShade;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy + r * 0.26, r * 1.08, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = view.pal.cloud;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, r * 1.08, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x + ox - r * 0.2, p.y + oy - r * 0.34, r * 0.62, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBirdFlock(ctx, flock) {
    const a = view.time * 0.12 + flock.phase;
    const cx = flock.cx + Math.cos(a) * flock.r, cz = flock.cz + Math.sin(a) * flock.r;
    for (let i = 0; i < flock.count; i++) {
      const p = project(cx + (i % 3 - 1) * 26, flock.cy + Math.sin(view.time * 2 + i) * 4, cz + Math.floor(i / 3) * 30);
      if (!p || p.scale < 0.05) continue;
      const flap = Math.sin(view.time * 9 + i * 1.7) * 4 * p.scale;
      ctx.strokeStyle = 'rgba(30,34,52,0.85)'; ctx.lineWidth = Math.max(1.2, 1.8 * p.scale);
      ctx.beginPath();
      ctx.moveTo(p.x - 8 * p.scale, p.y - flap);
      ctx.quadraticCurveTo(p.x, p.y + 3 * p.scale, p.x + 8 * p.scale, p.y - flap);
      ctx.stroke();
    }
  }

  // Whole scene, painter-sorted far to near so isles, town and rings stack right.
  function drawScene(ctx, game) {
    const plane = game.plane;
    ctx.save();
    ctx.translate(view.cx, view.h * 0.46);
    ctx.rotate(-plane.bank * 0.17);
    ctx.translate(-view.cx, -view.h * 0.46);
    drawSkyAndSea(ctx, game.sunAzimuth);
    const jobs = [];
    const push = (x, z, fn) => { const d = depthOf(x, z); if (d > -900) jobs.push({ d, fn }); };
    for (const cloud of SkyWorld.scatter.clouds) push(cloud.x, cloud.z, () => drawCloud(ctx, cloud));
    for (const isle of SkyWorld.ISLANDS) push(isle.x, isle.z, () => drawIsland(ctx, isle));
    push(SkyWorld.RUNWAY.x, SkyWorld.RUNWAY.z, () => drawRunway(ctx));
    push(SkyWorld.LIGHTHOUSE.x, SkyWorld.LIGHTHOUSE.z, () => drawLighthouse(ctx));
    SkyWorld.scatter.houses.forEach((house, i) => push(house.x, house.z, () => drawHouse(ctx, house, i)));
    for (const tree of SkyWorld.scatter.trees) push(tree.x, tree.z, () => drawTree(ctx, tree));
    for (const boat of SkyWorld.scatter.boats) push(boat.x, boat.z, () => drawBoat(ctx, boat));
    for (const rock of SkyWorld.scatter.rocks) push(rock.x, rock.z, () => drawRock(ctx, rock));
    for (const flock of SkyWorld.scatter.birds) push(flock.cx, flock.cz, () => drawBirdFlock(ctx, flock));
    SkyWorld.RING_COURSE.forEach((ring, i) => {
      const state = i < game.ringsDone ? 'done' : i === game.ringsDone ? 'active' : 'next';
      if (state === 'next' && i > game.ringsDone + 2) return;
      if (state === 'done' && i < game.ringsDone - 1) return; // old rings fade from the course
      push(ring.x, ring.z, () => drawRing(ctx, ring, i, state));
    });
    jobs.sort((a, b) => b.d - a.d);
    for (const job of jobs) job.fn();
    drawAircraftShadow(ctx, plane);
    drawParticles(ctx, game.particles);
    ctx.restore();
    // Distance haze band where sea meets sky.
    const haze = ctx.createLinearGradient(0, view.horizon - 46, 0, view.horizon + 70);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.5, view.pal.fog);
    haze.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = haze; ctx.fillRect(0, view.horizon - 46, view.w, 116);
  }

  function drawRock(ctx, rock) {
    const p = project(rock.x, 0, rock.z);
    if (!p || p.scale < 0.03) return;
    const s = rock.s * p.scale;
    ctx.fillStyle = '#6d6076';
    ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x - s * 0.3, p.y - s * 0.9);
    ctx.lineTo(p.x + s * 0.5, p.y - s * 0.6); ctx.lineTo(p.x + s, p.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, s * 1.25, s * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function drawAircraftShadow(ctx, plane) {
    const groundY = Math.max(0, SkyWorld.terrainHeightAt(plane.x, plane.z));
    const p = project(plane.x, groundY, plane.z);
    if (!p) return;
    const heightAbove = Math.max(0, plane.y - groundY);
    const alpha = Math.max(0, 0.34 - heightAbove / 900);
    if (alpha <= 0.01) return;
    ctx.fillStyle = 'rgba(10,20,40,' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.max(6, 34 * p.scale), Math.max(2.4, 9 * p.scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(ctx, particles) {
    for (const pt of particles) {
      const p = project(pt.x, pt.y, pt.z);
      if (!p) continue;
      ctx.fillStyle = pt.colour;
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, pt.size * p.scale), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { beginView, project, drawScene, getView: () => view };
})();
