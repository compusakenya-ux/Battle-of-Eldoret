// Battle of Eldoret: No Turning Back — 4-Act Campaign Configuration (West River -> East River)
// Designed for an authentic 4–8 minute Shaka Zulu savannah war progression.

export const FORMATIONS = [
  { id: 'CHARGE', label: 'CHARGE CENTER', voice: 'cmd_charge', chant: 'zuluChantCharge', desc: 'Impi surge straight into King Kaunda’s line!' },
  { id: 'FLANK', label: "BULL'S HORNS", voice: 'cmd_flank', chant: 'zuluChantFlank', desc: 'Impi split North & South to encircle the enemy!' },
  { id: 'HOLD', label: 'SHIELD WALL', voice: 'cmd_hold', chant: 'zuluChantHold', desc: 'Lock cowhide shields around Zambawi & rally health!' },
];

export const ACTS = {
  1: {
    id: 1,
    key: 'act1',
    title: 'ACT I — THE WESTERN CROSSING',
    objective: 'Cross the Western River and break King Kaunda’s river scouts',
    music: 'act1',
    grade: 'dusk',
    timeOfDay: 0.06,
    progressStart: 0.05,
    progressEnd: 0.28,
    playerSpawn: { x: -124, z: 0, yaw: Math.PI / 2 },
    bounds: { minX: -134, maxX: -36, minZ: -38, maxZ: 38 },
    allyCount: 8,
    waves: [
      {
        banner: 'CROSS THE WESTERN RIVER!',
        enemies: [
          { type: 'spear', x: -94, z: -6 }, { type: 'spear', x: -92, z: 5 },
          { type: 'shield', x: -88, z: 0 }, { type: 'archer', x: -82, z: -10 },
          { type: 'archer', x: -82, z: 10 }, { type: 'spear', x: -86, z: -3 },
        ],
      },
      {
        banner: 'OUTER HOMESTEAD GARRISON',
        enemies: [
          { type: 'shield', x: -64, z: -8 }, { type: 'shield', x: -64, z: 8 },
          { type: 'spear', x: -60, z: 0 }, { type: 'spear', x: -56, z: -12 },
          { type: 'archer', x: -52, z: 10 }, { type: 'captain', x: -55, z: 2 },
        ],
      },
    ],
  },
  2: {
    id: 2,
    key: 'act2',
    title: 'ACT II — HOMESTEADS & CATTLE KRAALS',
    objective: 'Fight through the savannah huts and cattle kraals to reach the Royal Kraal',
    music: 'act2',
    grade: 'dusk',
    timeOfDay: 0.34,
    progressStart: 0.28,
    progressEnd: 0.56,
    playerSpawn: { x: -42, z: 0, yaw: Math.PI / 2 },
    bounds: { minX: -52, maxX: 28, minZ: -40, maxZ: 40 },
    allyCount: 10,
    waves: [
      {
        banner: 'VILLAGE SHIELD LINE',
        enemies: [
          { type: 'shield', x: -16, z: -8 }, { type: 'shield', x: -16, z: 8 },
          { type: 'spear', x: -12, z: 0 }, { type: 'archer', x: -4, z: -14 },
          { type: 'archer', x: -4, z: 14 }, { type: 'spear', x: -8, z: -4 },
        ],
      },
      {
        banner: 'SAVANNAH COUNTERATTACK',
        enemies: [
          { type: 'captain', x: 8, z: 0 }, { type: 'shield', x: 4, z: -9 },
          { type: 'shield', x: 4, z: 9 }, { type: 'spear', x: 10, z: -14 },
          { type: 'spear', x: 10, z: 14 }, { type: 'archer', x: 18, z: -6 },
          { type: 'archer', x: 18, z: 6 },
        ],
      },
    ],
  },
  3: {
    id: 3,
    key: 'act3',
    title: 'ACT III — THE ROYAL KRAAL',
    objective: 'Storm the palisade, defeat the Royal Guard, and force King Kaunda back!',
    music: 'act3',
    grade: 'night',
    timeOfDay: 0.62,
    progressStart: 0.56,
    progressEnd: 0.80,
    playerSpawn: { x: 18, z: 0, yaw: Math.PI / 2 },
    bounds: { minX: 10, maxX: 82, minZ: -34, maxZ: 34 },
    allyCount: 10,
    hasKing: true,
    kingRetreatHpRatio: 0.55,
    kingSpawn: { x: 56, z: 0 },
    waves: [
      {
        banner: 'ROYAL PALISADE GUARD',
        enemies: [
          { type: 'shield', x: 34, z: -6 }, { type: 'shield', x: 34, z: 6 },
          { type: 'captain', x: 40, z: -10 }, { type: 'captain', x: 40, z: 10 },
          { type: 'archer', x: 50, z: -12 }, { type: 'archer', x: 50, z: 12 },
          { type: 'spear', x: 44, z: 0 },
        ],
      },
      {
        banner: 'KING KAUNDA’S INNER GUARD',
        enemies: [
          { type: 'captain', x: 60, z: -8 }, { type: 'captain', x: 60, z: 8 },
          { type: 'shield', x: 52, z: -5 }, { type: 'shield', x: 52, z: 5 },
          { type: 'archer', x: 68, z: -9 }, { type: 'archer', x: 68, z: 9 },
        ],
      },
    ],
  },
  4: {
    id: 4,
    key: 'act4',
    title: 'ACT IV — ACROSS THE EASTERN RIVER',
    objective: 'Break King Kaunda’s final stand and drive his army across the Eastern River Bank!',
    music: 'boss',
    grade: 'boss',
    timeOfDay: 0.70,
    progressStart: 0.80,
    progressEnd: 1.0,
    playerSpawn: { x: 72, z: 0, yaw: Math.PI / 2 },
    bounds: { minX: 60, maxX: 118, minZ: -36, maxZ: 36 },
    allyCount: 10,
    hasKing: true,
    kingRetreatHpRatio: 0.0,
    kingSpawn: { x: 100, z: 0 },
    waves: [
      {
        banner: 'LAST STAND AT THE EASTERN RIVER',
        enemies: [
          { type: 'shield', x: 92, z: -9 }, { type: 'shield', x: 92, z: 9 },
          { type: 'captain', x: 96, z: -5 }, { type: 'captain', x: 96, z: 5 },
          { type: 'archer', x: 104, z: -13 }, { type: 'archer', x: 104, z: 13 },
          { type: 'spear', x: 94, z: 0 }, { type: 'spear', x: 98, z: -12 },
        ],
      },
    ],
  },
};
