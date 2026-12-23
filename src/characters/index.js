// Battle of Eldoret — Character Factory Index
// - Zambawi: Lean sculpted 3D warrior (leopard kufi, LM chest/back, leopard wrap, recurve bow + 2-bone IK + Iklwa war spear!)
// - King Kaunda: Towering 3.15m Warlord Monarch (crown, lion-fur collar, leopard-trimmed maroon robe, gold chains, scepter, rout/flee & dropped crown!)
// - Zulu Impi Allies (Zambawi's men: leopard wraps, spotted cowhide Nguni shields, iklwa spears) & King Kaunda's Royal Army!

import { createZambawi as createBaseZambawi } from './zambawi.js';
import { createKing as createBaseKing } from './king.js';
import { createSoldier as createBaseSoldier } from './soldier.js';
import { getCharacterLibrary } from './textures.js';
import {
  createCowhideShieldTexture,
  createZuluShieldMesh,
  createIklwaSpearMesh,
  createDroppedCrownMesh,
} from './zulu_equip.js';

export { createDroppedCrownMesh };

const _shieldTexCache = new WeakMap();
function getShieldTextures(THREE) {
  let c = _shieldTexCache.get(THREE);
  if (!c) {
    c = {
      ally: createCowhideShieldTexture(THREE, true),
      enemy: createCowhideShieldTexture(THREE, false),
    };
    _shieldTexCache.set(THREE, c);
  }
  return c;
}

export async function createZambawi(ctx) {
  const hero = await createBaseZambawi(ctx);
  const { THREE } = ctx;

  // Attach Zambawi's Iklwa close-quarters stabbing spear (sheathed at waist / flashed during melee lunge!)
  const iklwa = createIklwaSpearMesh(THREE);
  iklwa.position.set(-0.34, 1.05, 0.25);
  iklwa.rotation.set(Math.PI * 0.42, 0.1, -0.35);
  iklwa.visible = false;
  hero.object3D.add(iklwa);

  let meleeTimer = 0;
  let hornTimer = 0;
  const baseSetState = hero.setState;
  const baseUpdate = hero.update;

  hero.triggerMelee = () => {
    meleeTimer = 0.42;
    iklwa.visible = true;
    baseSetState('release');
  };

  hero.triggerHorn = () => {
    hornTimer = 0.85;
    baseSetState('victory');
  };

  hero.setState = (name, opts) => {
    if (meleeTimer > 0 && name !== 'dodge' && name !== 'hit' && name !== 'defeat') return;
    if (hornTimer > 0 && name === 'idle') return;
    baseSetState(name, opts);
  };

  hero.update = (dt) => {
    baseUpdate(dt);
    if (meleeTimer > 0) {
      meleeTimer = Math.max(0, meleeTimer - dt);
      const p = 1 - meleeTimer / 0.42;
      const swing = Math.sin(p * Math.PI);
      iklwa.visible = meleeTimer > 0.02;
      iklwa.position.set(-0.36 + swing * 0.55, 1.12 + swing * 0.14, 0.35 + swing * 0.85);
      iklwa.rotation.set(Math.PI * 0.48 - swing * 0.35, -0.3 + swing * 1.1, -0.25);
    }
    if (hornTimer > 0) {
      hornTimer = Math.max(0, hornTimer - dt);
    }
  };

  return hero;
}

export async function createKing(ctx) {
  const { THREE } = ctx;
  const rawKing = await createBaseKing(ctx);

  // Scale the exact 14m sculpted Pixar King Kaunda cleanly down to a towering 3.15m 1900 African Warlord Monarch!
  const KING_SCALE = 0.225;
  const wrapper = new THREE.Group();
  wrapper.name = 'KingKaundaEldoret';
  rawKing.object3D.scale.setScalar(KING_SCALE);
  wrapper.add(rawKing.object3D);

  // Scale weakPoint radii accurately to match the 3.15m monarch!
  const weakPoints = (rawKing.weakPoints || []).map((wp) => ({
    ...wp,
    radius: Math.max(0.42, wp.radius * KING_SCALE * 1.35),
  }));

  let fleeMode = false;
  let fleeElapsed = 0;

  return {
    object3D: wrapper,
    rawObject: rawKing.object3D,
    height: 3.15,
    weakPoints,
    setState(name, opts = {}) {
      if (name === 'flee') {
        fleeMode = true;
        rawKing.setState('walk', opts);
        return;
      }
      fleeMode = false;
      rawKing.setState(name, opts);
    },
    get state() {
      return fleeMode ? 'flee' : rawKing.state;
    },
    update(dt) {
      if (fleeMode) {
        fleeElapsed += dt;
        // Frantic comical panicked stride as King Kaunda flees across the Eastern River!
        rawKing.update(dt * 1.85);
        rawKing.object3D.position.y = Math.abs(Math.sin(fleeElapsed * 11)) * 0.24;
        rawKing.object3D.rotation.z = Math.sin(fleeElapsed * 11) * 0.09;
      } else {
        rawKing.object3D.position.y = 0;
        rawKing.object3D.rotation.z = 0;
        rawKing.update(dt);
      }
    },
    on: rawKing.on,
    dispose() {
      rawKing.dispose();
      wrapper.removeFromParent();
    },
  };
}

export async function createSoldier(ctx, variant = 'spear', faction = 'enemy') {
  const { THREE } = ctx;
  const unit = await createBaseSoldier(ctx, variant);
  const lib = getCharacterLibrary(ctx);
  const shieldTex = getShieldTextures(THREE);

  if (faction === 'ally') {
    // Transform into ZAMBAWI'S IMPI WARRIOR!
    // Replace royal maroon fabrics with Zambawi's signature leopard-skin warrior wraps & ochre crests!
    unit.object3D.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mat = obj.material;
      // Swap maroon royal tunic/skirt/headband materials to leopard & golden ochre
      if (mat === lib.materials.royalRed || mat === lib.materials.velvet || mat === lib.materials.royalCape) {
        obj.material = lib.materials.leopard;
      }
    });

    // Give melee/shield allies the iconic spotted black-and-white cowhide Zulu Nguni Oval Shield (Isihlangu)!
    if (variant !== 'archer') {
      const zuluShield = createZuluShieldMesh(THREE, shieldTex.ally);
      zuluShield.position.set(0.36, 1.02, 0.34);
      zuluShield.rotation.y = 0.22;
      unit.object3D.add(zuluShield);
      unit.zuluShield = zuluShield;
    }

    // Crisp golden-ochre highland feather plume crest so Zambawi's men read unmistakably from afar!
    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.32, 6),
      new THREE.MeshStandardMaterial({ color: 0xf4c44e, emissive: 0x3b2200, emissiveIntensity: 0.25, roughness: 0.7 })
    );
    crest.position.set(0, 1.92, -0.02);
    unit.object3D.add(crest);
  } else {
    // King Kaunda's Royal Army: attach oxhide & maroon-gold royal Nguni war shield on shield/spear variants
    if (variant === 'shield' || variant === 'captain') {
      const kShield = createZuluShieldMesh(THREE, shieldTex.enemy);
      kShield.position.set(0.36, 1.04, 0.34);
      kShield.rotation.y = 0.2;
      unit.object3D.add(kShield);
    }
  }

  let extraState = null;
  let extraT = 0;
  const baseSetState = unit.setState;
  const baseUpdate = unit.update;

  unit.faction = faction;
  unit.setState = (name, opts) => {
    if (name === 'flee' || name === 'cheer') {
      extraState = name;
      extraT = 0;
      baseSetState(name === 'flee' ? 'run' : 'idle', opts);
      return;
    }
    extraState = null;
    baseSetState(name, opts);
  };

  unit.update = (dt) => {
    if (extraState === 'flee') {
      extraT += dt;
      baseUpdate(dt * 1.45);
    } else if (extraState === 'cheer') {
      extraT += dt;
      baseUpdate(dt);
      // Celebratory Zulu jumping war dance!
      unit.object3D.children.forEach((ch) => {
        if (ch.name === 'SoldierRoot' || ch === unit.zuluShield) return;
      });
    } else {
      baseUpdate(dt);
    }
  };

  return unit;
}
