// Battle of Eldoret — Master 1900 Kingdom of Eldoret World Factory
// Integrates sky, highland terrain, Western & Eastern crossing rivers, bustling huts & animal barns,
// cattle kraals, Royal Kraal, forests, and cinematic camera paths.

import { createWorldMaterials } from './textures.js';
import { createSavannahSky } from './sky.js';
import {
  createTerrainAndRivers,
  getTerrainHeight,
  getWalkHeight,
  isInWater,
  getWestRiverCenterX,
  getEastRiverCenterX,
  WATER_LEVEL,
} from './terrain.js';
import { createEldoretVillage } from './village.js';
import { createSavannahForests } from './forests.js';

export {
  getTerrainHeight,
  getWalkHeight,
  isInWater,
  getWestRiverCenterX,
  getEastRiverCenterX,
  WATER_LEVEL,
};

export async function createWorld(ctx, onProgress) {
  const { THREE, scene, quality = 'high' } = ctx;
  onProgress?.(0.1);

  const texLib = createWorldMaterials(THREE);
  const sky = createSavannahSky(THREE, scene);
  onProgress?.(0.3);

  const terrain = createTerrainAndRivers(THREE, scene, texLib.materials);
  onProgress?.(0.55);

  const village = createEldoretVillage(THREE, scene, texLib.materials);
  onProgress?.(0.8);

  const forests = createSavannahForests(THREE, scene, texLib.materials, village.obstacles, quality);
  onProgress?.(1.0);

  const colliders = [...terrain.colliders, ...village.colliders];
  const obstacles = village.obstacles;

  // Cinematic sweeping camera shots across the 1900 Kingdom of Eldoret
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const cameraPaths = {
    intro: [
      // Shot 1: High panoramic glide over both rivers & the 1900 village of huts and cattle kraals
      { from: v(-45, 30, 58), to: v(15, 24, 48), lookFrom: v(-12, 2, -6), lookTo: v(24, 2, -2), duration: 7.0, fov: 56 },
      // Shot 2: Swooping low over bustling huts, cattle kraal & hearth smoke
      { from: v(-28, 10, 26), to: v(16, 9, 18), lookFrom: v(-14, 2, 0), lookTo: v(48, 4, -6), duration: 6.4, fov: 54 },
      // Shot 3: Dramatic reveal of King Kaunda on his Royal Kraal dais!
      { from: v(34, 6.5, 12), to: v(44, 4.2, 6), lookFrom: v(54, 3.0, -2), lookTo: v(52, 2.5, 0), duration: 6.2, fov: 48 },
      // Shot 4: Sweeping back to the Western River Crossing — Zambawi & his Impi Warband!
      { from: v(-102, 8.5, 16), to: v(-118, 3.4, 7.5), lookFrom: v(-122, 2.0, 0), lookTo: v(-124, 1.7, 0), duration: 5.8, fov: 50 },
      // Shot 5: Heroic close-up behind Zambawi raising his bow toward Eldoret ("No Turning Back!")
      { from: v(-129, 2.8, 3.6), to: v(-126, 2.4, -2.5), lookFrom: v(-118, 1.8, 0), lookTo: v(-90, 2.5, 0), duration: 5.6, fov: 52 },
    ],
    act2: [
      { from: v(-52, 14, 24), to: v(-20, 10, 22), lookFrom: v(-24, 2, 0), lookTo: v(12, 2.5, 0), duration: 6.0, fov: 54 },
      { from: v(-12, 6, 16), to: v(4, 5, 12), lookFrom: v(18, 2.2, 0), lookTo: v(28, 2.5, 0), duration: 5.4, fov: 50 },
    ],
    act3: [
      { from: v(10, 14, 24), to: v(30, 9, 18), lookFrom: v(48, 3, 0), lookTo: v(54, 3.2, 0), duration: 5.5, fov: 52 },
      { from: v(38, 4.2, 10), to: v(46, 3.5, 6), lookFrom: v(54, 2.8, 0), lookTo: v(52, 2.6, 0), duration: 5.8, fov: 46 },
      { from: v(18, 3.6, 6), to: v(22, 2.8, -5), lookFrom: v(34, 2.0, 0), lookTo: v(50, 2.4, 0), duration: 4.2, fov: 50 },
    ],
    act4: [
      { from: v(62, 14, 26), to: v(92, 12, 24), lookFrom: v(102, 2.0, 0), lookTo: v(112, 1.5, 0), duration: 6.8, fov: 54 },
      { from: v(86, 4.5, 10), to: v(94, 3.6, 7), lookFrom: v(100, 2.5, 0), lookTo: v(101, 2.4, 0), duration: 5.2, fov: 46 },
      { from: v(74, 3.2, 6), to: v(78, 2.6, -5), lookFrom: v(96, 2.0, 0), lookTo: v(108, 2.0, 0), duration: 4.0, fov: 50 },
    ],
    victory: [
      // Shot 1: King Kaunda & his broken army retreating splashing across the Eastern River Bank!
      { from: v(96, 6.2, 15), to: v(108, 5.2, 13), lookFrom: v(108, 1.8, 0), lookTo: v(126, 1.5, 0), duration: 6.8, fov: 50 },
      // Shot 2: Golden crown tumbled onto the muddy Eastern River bank as King Kaunda flees into exile
      { from: v(101, 2.2, 6.5), to: v(116, 8.5, 16), lookFrom: v(106, 0.5, 1), lookTo: v(132, 1.8, 0), duration: 7.2, fov: 50 },
      // Shot 3: Triumphant Zambawi & cheering Zulu Impi overlooking liberated Eldoret at golden sunrise!
      { from: v(88, 3.4, 10), to: v(78, 6.5, 18), lookFrom: v(92, 2.0, 0), lookTo: v(40, 4.0, 0), duration: 5.5, fov: 52 },
      // Shot 4: Soaring golden sunrise panorama across the free Kingdom of Eldoret & both rivers
      { from: v(74, 14, 28), to: v(10, 32, 56), lookFrom: v(45, 3, 0), lookTo: v(-15, 2, 0), duration: 6.5, fov: 56 },
    ],
  };

  function setTimeOfDay(t) {
    sky.setTimeOfDay(t);
    terrain.setSunColor(sky.sun.color);
  }

  function update(dt, elapsed) {
    sky.update(dt, elapsed);
    terrain.update(dt, elapsed);
    village.update(dt, elapsed);
    forests.update(dt, elapsed);
  }

  return {
    sun: sky.sun,
    hemi: sky.hemi,
    colliders,
    obstacles,
    cameraPaths,
    getTerrainHeight,
    getWalkHeight,
    isInWater,
    setTimeOfDay,
    update,
    dispose() {
      sky.dispose();
      terrain.dispose();
      village.dispose();
      forests.dispose();
      texLib.dispose();
    },
  };
}
