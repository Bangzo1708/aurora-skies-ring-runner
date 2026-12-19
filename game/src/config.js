// Aurora Skies — Ring Runner over the Ember Isles
// config.js — every tuning knob for flight, scoring, palettes and shot scenes.
'use strict';
const SkyConfig = (() => {
  const WORLD = {
    boundRadius: 5200,          // soft wall: the nose eases back inside
    seaLevel: 0,
    ceiling: 950,               // metres; lift fades out up here
    gravityPull: 9.8,
  };
  const PLANE = {
    cruiseThrottle: 0.62,
    maxSpeed: 118,              // m/s at full throttle, level
    stallSpeed: 26,             // m/s; below this the nose drops
    boostMultiplier: 1.45,
    rollRate: 1.9,              // rad/s of bank input
    maxBank: 1.15,              // rad
    pitchRate: 0.85,
    maxPitch: 0.62,
    turnFromBank: 0.62,         // heading change per rad of bank
    fuelBurnPerSecond: 0.55,    // percent at cruise
    startAltitude: 210,
    startSpeed: 62,
  };
  const RACE = {
    ringCount: 12,
    ringRadius: 34,             // metres; generous so a pass feels fair
    ringScore: 1000,
    centreBonus: 500,           // threading the middle pays extra
    timeBonusSeconds: 9,
    startSeconds: 150,
    landingScore: 2500,
    fuelScorePerPercent: 12,
  };
  // Four light moods. The race drifts sunset -> dusk; shots pin one each.
  const PALETTES = {
    sunset: {
      skyTop: '#2b3a7a', skyMid: '#b84a7d', skyLow: '#ff9a3d', horizon: '#ffd27a',
      sun: '#fff3b0', sunGlow: 'rgba(255,170,60,0.55)',
      seaFar: '#274b8f', seaNear: '#123a6e', seaSparkle: 'rgba(255,190,90,0.8)',
      sand: '#f2d492', grass: '#3f9e57', grassDark: '#25703e', rock: '#7a6a8a',
      snow: '#ffffff', cloud: 'rgba(255,214,190,0.92)', cloudShade: 'rgba(190,110,140,0.55)',
      fog: 'rgba(255,170,110,0.20)', cityWall: '#e8dcc8', cityRoof: '#b84a4a',
      windowLit: '#ffd76a', tree: '#1e6b38',
    },
    noon: {
      skyTop: '#1c6dd9', skyMid: '#4db2f0', skyLow: '#bdeaff', horizon: '#eafcff',
      sun: '#ffffff', sunGlow: 'rgba(255,250,200,0.5)',
      seaFar: '#1a7fc4', seaNear: '#0d5f9e', seaSparkle: 'rgba(255,255,255,0.85)',
      sand: '#f7e3a1', grass: '#46b364', grassDark: '#2a7d46', rock: '#8a7f96',
      snow: '#ffffff', cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(170,200,230,0.5)',
      fog: 'rgba(200,235,255,0.16)', cityWall: '#f4ead2', cityRoof: '#c8543f',
      windowLit: '#bfe8ff', tree: '#227a40',
    },
    alpine: {
      skyTop: '#27408f', skyMid: '#5f8fe0', skyLow: '#cfe6ff', horizon: '#fff2d8',
      sun: '#fff8d6', sunGlow: 'rgba(255,240,180,0.5)',
      seaFar: '#2a6db0', seaNear: '#174a80', seaSparkle: 'rgba(255,255,255,0.8)',
      sand: '#eed9a0', grass: '#3d9a5c', grassDark: '#216b3c', rock: '#6d5f85',
      snow: '#ffffff', cloud: 'rgba(255,255,255,0.94)', cloudShade: 'rgba(160,180,220,0.5)',
      fog: 'rgba(210,230,255,0.18)', cityWall: '#e8dcc8', cityRoof: '#a8443a',
      windowLit: '#ffd76a', tree: '#1c6334',
    },
    dusk: {
      skyTop: '#101638', skyMid: '#3a2a6e', skyLow: '#c4506e', horizon: '#ff9a5c',
      sun: '#ffb36a', sunGlow: 'rgba(255,130,70,0.5)',
      seaFar: '#1c2f66', seaNear: '#0c1c42', seaSparkle: 'rgba(255,170,90,0.75)',
      sand: '#d9b87e', grass: '#2c7a4a', grassDark: '#1a5433', rock: '#554a6e',
      snow: '#e8ecff', cloud: 'rgba(230,190,210,0.85)', cloudShade: 'rgba(90,70,140,0.55)',
      fog: 'rgba(150,100,160,0.20)', cityWall: '#d8cbb2', cityRoof: '#8a3a3a',
      windowLit: '#ffcf5a', tree: '#17572e',
    },
  };
  const CONTROLS_HELP = [
    'W / S or Shift / Ctrl or mouse wheel — throttle      Arrow keys / mouse drag — pitch & roll',
    'A / D — rudder      Space — boost      C — camera      P — pause      R — restart      M — mute',
    'Land slow, level and northbound on the Emberholm runway after ring 12.',
  ];
  // Landing limits the touchdown judge enforces, in one place for HUD hints.
  const LANDING = { maxSpeed: 58, maxPitch: 0.16, maxBank: 0.35, maxHeadingError: 0.5 };
  function paletteNamed(name) { return PALETTES[name] || PALETTES.sunset; }
  function compassPoint(headingDeg) {
    const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return points[Math.round(((headingDeg % 360) + 360) % 360 / 45) % 8];
  }
  return { WORLD, PLANE, RACE, PALETTES, CONTROLS_HELP, LANDING, paletteNamed, compassPoint };
})();
