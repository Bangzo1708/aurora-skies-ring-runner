// world.js — the Ember Isles: islands, peaks, harbour town, runway, rings, clouds.
// Everything is placed from one fixed seed so every sortie flies the same course.
'use strict';
const SkyWorld = (() => {
  // Small deterministic PRNG (mulberry32) — same archipelago on every load.
  function seededRandom(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Island: centre (x,z), radius, peak height, kind drives the dressing.
  const ISLANDS = [
    { name: 'Emberholm', x: 0, z: 1150, radius: 620, height: 120, kind: 'runway' },
    { name: 'Lantern Cay', x: -980, z: 420, radius: 430, height: 90, kind: 'town' },
    { name: 'Kite Rock', x: 1050, z: 260, radius: 380, height: 210, kind: 'peak' },
    { name: 'Saffron Isle', x: -620, z: 1900, radius: 520, height: 150, kind: 'forest' },
    { name: 'Mount Vesper', x: 780, z: 2050, radius: 560, height: 330, kind: 'peak' },
    { name: 'Gullwater', x: -1650, z: 1500, radius: 460, height: 110, kind: 'town' },
    { name: 'Tern Shoal', x: 1750, z: 1400, radius: 420, height: 70, kind: 'forest' },
    { name: 'Cinder Peak', x: -350, z: 3050, radius: 600, height: 360, kind: 'peak' },
    { name: 'Palmrest', x: 1250, z: 3200, radius: 500, height: 100, kind: 'forest' },
    { name: 'Home Reef', x: -150, z: -650, radius: 480, height: 60, kind: 'forest' },
    { name: 'Far Lantern', x: -2100, z: 2600, radius: 520, height: 170, kind: 'peak' },
    { name: 'Eastwatch', x: 2300, z: 2700, radius: 480, height: 190, kind: 'peak' },
  ];

  // Runway sits on Emberholm, pointing north so the final approach reads clearly.
  const RUNWAY = { x: 0, z: 1150, heading: 0, length: 560, width: 46, elevation: 26 };

  // Twelve golden rings thread the isles, then home to the runway.
  const RING_COURSE = [
    { x: 0, y: 215, z: 620 }, { x: -420, y: 250, z: 980 },
    { x: -900, y: 235, z: 560 }, { x: -520, y: 300, z: 1500 },
    { x: 180, y: 330, z: 1780 }, { x: 820, y: 380, z: 1960 },
    { x: 1420, y: 300, z: 1520 }, { x: 900, y: 350, z: 2680 },
    { x: 120, y: 430, z: 2980 }, { x: -760, y: 340, z: 2620 },
    { x: -420, y: 260, z: 1850 }, { x: 0, y: 190, z: 1620 },
  ];

  function buildScatter() {
    const rand = seededRandom(20261219);
    const trees = [], houses = [], boats = [], clouds = [], birds = [], rocks = [];
    for (const isle of ISLANDS) {
      const treeCount = isle.kind === 'forest' ? 90 : isle.kind === 'peak' ? 34 : 46;
      for (let i = 0; i < treeCount; i++) {
        const ang = rand() * Math.PI * 2, dist = Math.sqrt(rand()) * isle.radius * 0.82;
        const x = isle.x + Math.cos(ang) * dist, z = isle.z + Math.sin(ang) * dist;
        trees.push({ x, z, y: terrainHeightAt(x, z), s: 0.7 + rand() * 0.9, palm: rand() < 0.3 });
      }
      if (isle.kind === 'town' || isle.kind === 'runway') {
        const houseCount = isle.kind === 'town' ? 42 : 20;
        for (let i = 0; i < houseCount; i++) {
          const ang = rand() * Math.PI * 2, dist = (0.25 + rand() * 0.55) * isle.radius;
          const x = isle.x + Math.cos(ang) * dist, z = isle.z + Math.sin(ang) * dist;
          if (isle.kind === 'runway' && Math.abs(x - RUNWAY.x) < 90) continue;
          houses.push({ x, z, y: terrainHeightAt(x, z), w: 16 + rand() * 18, h: 12 + rand() * 26, tone: rand() });
        }
      }
      for (let i = 0; i < 7; i++) {
        const ang = rand() * Math.PI * 2, dist = isle.radius * (1.05 + rand() * 0.35);
        rocks.push({ x: isle.x + Math.cos(ang) * dist, z: isle.z + Math.sin(ang) * dist, s: 8 + rand() * 20 });
      }
    }
    for (let i = 0; i < 16; i++) {
      boats.push({ x: (rand() - 0.5) * 4200, z: rand() * 3600 - 400, heading: rand() * Math.PI * 2, sail: rand() < 0.6 });
    }
    for (let i = 0; i < 46; i++) {
      clouds.push({
        x: (rand() - 0.5) * 6400, y: 330 + rand() * 330, z: rand() * 5200 - 900,
        s: 90 + rand() * 190, puffs: 4 + Math.floor(rand() * 4), seed: rand() * 10,
      });
    }
    for (let i = 0; i < 7; i++) {
      birds.push({ cx: (rand() - 0.5) * 2400, cy: 190 + rand() * 160, cz: 600 + rand() * 2200, r: 120 + rand() * 160, phase: rand() * 9, count: 5 + Math.floor(rand() * 5) });
    }
    return { trees, houses, boats, clouds, birds, rocks };
  }

  // Smooth island height: a cone with a soft shoulder, flat near the runway.
  function terrainHeightAt(x, z) {
    let best = 0;
    for (const isle of ISLANDS) {
      const dx = x - isle.x, dz = z - isle.z;
      const d = Math.sqrt(dx * dx + dz * dz) / isle.radius;
      if (d >= 1) continue;
      const shoulder = Math.pow(1 - d, 1.35);
      let h = isle.height * shoulder;
      if (isle.kind === 'runway') h = Math.min(h, RUNWAY.elevation + 46 * shoulder);
      if (h > best) best = h;
    }
    const rdx = Math.abs(x - RUNWAY.x), rdz = Math.abs(z - RUNWAY.z);
    if (rdx < 130 && rdz < RUNWAY.length / 2 + 130) {
      const blend = Math.max(0, 1 - Math.max(rdx / 130, rdz / (RUNWAY.length / 2 + 130)));
      best = best * (1 - blend) + RUNWAY.elevation * blend;
    }
    return best;
  }

  function isOverRunway(x, z) {
    return Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 + 6 &&
           Math.abs(z - RUNWAY.z) < RUNWAY.length / 2;
  }

  // Lantern Cay lighthouse: red-white bands, a rotating beam after dark.
  const LIGHTHOUSE = { x: -1180, z: 700, baseY: 34, height: 74 };

  const scatter = buildScatter();
  return { ISLANDS, RUNWAY, RING_COURSE, LIGHTHOUSE, scatter, terrainHeightAt, isOverRunway, seededRandom };
})();
