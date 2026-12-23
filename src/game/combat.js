// Battle of Eldoret: No Turning Back — Shaka Zulu Warband Combat, Ballistics & King Kaunda Boss AI
// Simulates Zambawi's Allied Impi Warband (Bull's Horns / Charge / Shield Wall) clashing live
// against King Kaunda's Royal Army + King Kaunda's multi-phase scepter boss combat!

import { createSoldier } from '../characters/index.js';
import { getWalkHeight, isInWater } from '../world/index.js';

const UNIT_STATS = {
  spear:   { hp: 65,  speed: 6.2, range: 2.3, dmg: 9,  score: 120, atkCd: 1.25 },
  shield:  { hp: 105, speed: 5.0, range: 2.4, dmg: 11, score: 160, atkCd: 1.45 },
  archer:  { hp: 55,  speed: 5.4, range: 28,  dmg: 8,  score: 150, atkCd: 2.4 },
  captain: { hp: 145, speed: 5.6, range: 2.8, dmg: 15, score: 260, atkCd: 1.35 },
};

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export class BattleSimulation {
  constructor({ THREE, scene, ctx, world, fx, audio, ui, king, scoring }) {
    this.THREE = THREE;
    this.scene = scene;
    this.ctx = ctx;
    this.world = world;
    this.fx = fx;
    this.audio = audio;
    this.ui = ui;
    this.king = king;
    this.scoring = scoring;

    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.stuckArrows = [];

    this.formation = 'CHARGE';
    this.kingActive = false;
    this.kingMaxHp = 1100;
    this.kingHp = 1100;
    this.kingRetreatRatio = 0;
    this.kingEnraged = false;
    this.kingAtkTimer = 2.6;
    this.kingStompTimer = 0;
    this.kingStateTimer = 0;
    this.kingSpeed = 4.2;

    this._arrowGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.92, 6);
    this._arrowGeo.rotateX(Math.PI / 2);
    this._arrowMat = new THREE.MeshStandardMaterial({ color: 0xf4c855, emissive: 0xff8c1a, emissiveIntensity: 0.75, roughness: 0.4 });
    this._enemyProjMat = new THREE.MeshStandardMaterial({ color: 0xff5a36, emissive: 0xd92626, emissiveIntensity: 0.75, roughness: 0.4 });
  }

  clearAll() {
    for (const u of [...this.allies, ...this.enemies]) {
      u.rig.dispose();
    }
    this.allies = [];
    this.enemies = [];
    for (const p of this.projectiles) {
      if (p.trail) this.fx.detach?.(p.trail);
      p.mesh.removeFromParent();
    }
    this.projectiles = [];
    for (const a of this.stuckArrows) a.removeFromParent();
    this.stuckArrows = [];
    this.shockwaves = [];
    this.kingActive = false;
    this.king.object3D.visible = false;
  }

  async spawnAllies(count, centerX, centerZ) {
    // Keep surviving allies, replenish up to count so Zambawi's warband stays strong across acts
    this.allies = this.allies.filter((a) => a.alive);
    for (let i = 0; i < this.allies.length; i++) {
      const a = this.allies[i];
      const ang = ((i / Math.max(1, count)) - 0.5) * 1.4;
      const ax = centerX - 3.5 - (i % 3) * 2.2;
      const az = centerZ + Math.sin(ang) * 9.5;
      a.pos.set(ax, getWalkHeight(ax, az), az);
      a.hp = a.maxHp;
      a.rig.object3D.position.copy(a.pos);
    }
    const variants = ['shield', 'spear', 'spear', 'archer', 'shield', 'spear'];
    while (this.allies.length < count) {
      const idx = this.allies.length;
      const v = variants[idx % variants.length];
      const rig = await createSoldier(this.ctx, v, 'ally');
      const ax = centerX - 4.0 - (idx % 3) * 2.4;
      const az = centerZ + ((idx % 2 === 0 ? 1 : -1) * (2.5 + Math.floor(idx / 2) * 2.6));
      const ay = getWalkHeight(ax, az);
      rig.object3D.position.set(ax, ay, az);
      rig.object3D.rotation.y = Math.PI / 2;
      this.scene.add(rig.object3D);
      const st = UNIT_STATS[v];
      this.allies.push({
        faction: 'ally',
        variant: v,
        rig,
        pos: new this.THREE.Vector3(ax, ay, az),
        yaw: Math.PI / 2,
        hp: st.hp * 1.35,
        maxHp: st.hp * 1.35,
        speed: st.speed,
        range: st.range,
        dmg: st.dmg * 0.9,
        atkCd: st.atkCd,
        atkTimer: Math.random() * 0.6,
        alive: true,
        deathTimer: 0,
        flankSide: idx % 2 === 0 ? -1 : 1,
        splashCd: 0,
      });
    }
  }

  async spawnWave(waveSpec) {
    const spawned = [];
    for (const e of waveSpec.enemies) {
      const rig = await createSoldier(this.ctx, e.type, 'enemy');
      const ey = getWalkHeight(e.x, e.z);
      rig.object3D.position.set(e.x, ey, e.z);
      rig.object3D.rotation.y = -Math.PI / 2;
      this.scene.add(rig.object3D);
      const st = UNIT_STATS[e.type] || UNIT_STATS.spear;
      const unit = {
        faction: 'enemy',
        variant: e.type,
        rig,
        pos: new this.THREE.Vector3(e.x, ey, e.z),
        yaw: -Math.PI / 2,
        hp: st.hp,
        maxHp: st.hp,
        speed: st.speed,
        range: st.range,
        dmg: st.dmg,
        score: st.score,
        atkCd: st.atkCd,
        atkTimer: 0.4 + Math.random() * 0.9,
        alive: true,
        deathTimer: 0,
        splashCd: 0,
      };
      this.enemies.push(unit);
      spawned.push(unit);
    }
    this.audio.sfx?.('soldierShout');
    return spawned;
  }

  activateKing(actSpec, preserveHp = false) {
    this.kingActive = true;
    this.kingRetreatRatio = actSpec.kingRetreatHpRatio ?? 0;
    if (!preserveHp) {
      this.kingHp = actSpec.id === 4 ? this.kingMaxHp * 0.55 : this.kingMaxHp;
    }
    this.kingEnraged = actSpec.id === 4;
    const sp = actSpec.kingSpawn || { x: 56, z: 0 };
    const ky = getWalkHeight(sp.x, sp.z);
    this.king.object3D.visible = true;
    this.king.object3D.position.set(sp.x, ky, sp.z);
    this.king.object3D.rotation.y = -Math.PI / 2;
    this.king.setState(this.kingEnraged ? 'enrage' : 'roar', { enrage: this.kingEnraged });
    this.kingAtkTimer = 2.4;
    this.audio.sfx?.('kingRoar', { position: this.king.object3D.position });
  }

  setFormation(id) {
    this.formation = id;
  }

  fireArrow({ origin, direction, speed, damage, powerShot = false, fromPlayer = true, ownerFaction = 'ally' }) {
    const mesh = new this.THREE.Mesh(this._arrowGeo, fromPlayer ? this._arrowMat : this._enemyProjMat);
    mesh.position.copy(origin);
    const vel = direction.clone().normalize().multiplyScalar(speed);
    mesh.lookAt(origin.clone().add(vel));
    this.scene.add(mesh);

    const trail = fromPlayer ? this.fx.attachTrail?.(mesh, { color: powerShot ? 0xffd24c : 0xffaa44 }) : null;
    this.projectiles.push({
      mesh,
      vel,
      origin: origin.clone(),
      damage,
      powerShot,
      fromPlayer,
      ownerFaction,
      life: 3.2,
      trail,
    });
  }

  // Zambawi's close-quarters Iklwa Spear Strike!
  performPlayerMelee(playerPos, playerYaw, camera) {
    const fwd = new this.THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
    let hits = 0;

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = e.pos.clone().sub(playerPos);
      const dist = Math.hypot(d.x, d.z);
      if (dist > 4.2) continue;
      d.y = 0;
      if (dist > 0.4 && d.normalize().dot(fwd) < 0.15) continue;

      hits++;
      this._damageEnemy(e, 72, true, false, camera, 'IKLWA STRIKE');
      // Knockback!
      e.pos.x += fwd.x * 1.4;
      e.pos.z += fwd.z * 1.4;
    }

    if (this.kingActive) {
      const kd = this.king.object3D.position.clone().sub(playerPos);
      const kdist = Math.hypot(kd.x, kd.z);
      if (kdist < 5.0) {
        hits++;
        this._damageKing(68, false, camera, 'IKLWA SLASH');
      }
    }

    this.audio.sfx?.(hits > 0 ? 'shieldClash' : 'spearSlash');
    if (hits > 0) {
      this.fx.shake?.(0.28, 0.18);
      this.fx.spawn?.('hitSparks', playerPos.clone().addScaledVector(fwd, 1.8).add(new this.THREE.Vector3(0, 1.2, 0)));
    }
    return hits;
  }

  _projectToScreen(pos, camera) {
    const v = pos.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  _damageEnemy(e, dmg, isMelee, isHeadshot, camera, customLabel = '') {
    if (!e.alive) return;
    e.hp -= dmg;
    const hitPos = e.pos.clone().add(new this.THREE.Vector3(0, isHeadshot ? 1.6 : 1.1, 0));
    this.fx.spawn?.(isHeadshot ? 'goldBurst' : 'hitSparks', hitPos);
    this.audio.sfx?.(isHeadshot ? 'bullseye' : e.variant === 'shield' ? 'hitShield' : 'hitFlesh', { position: hitPos });

    if (e.hp <= 0) {
      e.alive = false;
      e.deathTimer = 1.6;
      e.rig.setState('death');
      this.audio.sfx?.('soldierDown', { position: e.pos });
      this.fx.spawn?.('dustPoof', e.pos.clone().add(new this.THREE.Vector3(0, 0.5, 0)));

      if (camera) {
        const res = this.scoring.recordKill({
          base: e.score || 120,
          bullseye: isHeadshot,
          powerShot: dmg >= 70 && !isMelee,
          melee: isMelee,
        });
        const sc = this._projectToScreen(hitPos, camera);
        this.ui.popScore?.({
          points: res.points,
          rating: res.rating,
          label: customLabel || (isHeadshot ? 'BULLSEYE!' : isMelee ? 'IKLWA KILL' : res.label),
          screenX: sc.x,
          screenY: sc.y,
        });
      }
    } else {
      e.rig.setState('hit');
    }
  }

  _damageKing(dmg, isWeakPoint, camera, label = '') {
    if (!this.kingActive) return;
    const mult = isWeakPoint ? 2.0 : 1.0;
    this.kingHp = Math.max(this.kingMaxHp * this.kingRetreatRatio, this.kingHp - dmg * mult);
    const kp = this.king.object3D.position.clone().add(new this.THREE.Vector3(0, isWeakPoint ? 2.8 : 1.9, 0));

    this.fx.spawn?.(isWeakPoint ? 'goldBurst' : 'hitSparks', kp);
    this.audio.sfx?.(isWeakPoint ? 'bullseye' : 'kingHurt', { position: kp });
    if (isWeakPoint) {
      this.king.setState('hit');
      this.fx.shake?.(0.24, 0.16);
    }

    if (camera) {
      const res = this.scoring.recordHit({
        base: isWeakPoint ? 220 : 80,
        bullseye: isWeakPoint,
      });
      const sc = this._projectToScreen(kp, camera);
      this.ui.popScore?.({
        points: res.points,
        rating: isWeakPoint ? 'LEGENDARY' : res.rating,
        label: label || (isWeakPoint ? 'CROWN BULLSEYE!' : 'KING HIT'),
        screenX: sc.x,
        screenY: sc.y,
      });
    }

    // Phase enrage trigger when King Kaunda falls below 35% HP at the Eastern River Bank!
    if (!this.kingEnraged && this.kingHp <= this.kingMaxHp * 0.35) {
      this.kingEnraged = true;
      this.king.setState('enrage', { enrage: true });
      this.audio.sfx?.('kingRoar', { position: kp });
      this.audio.playVoice?.('king_enrage');
      this.ui.showSubtitle?.('KING KAUNDA', 'Enough! Feel the wrath of the Lion of Eldoret!', 3.8);
    }
  }

  _resolveObstacles(pos, bounds) {
    if (bounds) {
      pos.x = clamp(pos.x, bounds.minX, bounds.maxX);
      pos.z = clamp(pos.z, bounds.minZ, bounds.maxZ);
    }
    for (const o of this.world.obstacles) {
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      const minD = o.r + 0.55;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 1e-5) {
        const d = Math.sqrt(d2);
        pos.x = o.x + (dx / d) * minD;
        pos.z = o.z + (dz / d) * minD;
      }
    }
    pos.y = getWalkHeight(pos.x, pos.z);
  }

  update(dt, { playerPos, playerDamageCb, bounds, camera }) {
    const aliveAllies = this.allies.filter((a) => a.alive);
    const aliveEnemies = this.enemies.filter((e) => e.alive);

    // 1. Update ALLIED ZULU IMPI WARRIORS (following Zambawi's War Horn tactical formation!)
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      if (!a.alive) {
        a.deathTimer -= dt;
        a.rig.update(dt);
        if (a.deathTimer <= 0) {
          a.rig.dispose();
          this.allies.splice(i, 1);
        }
        continue;
      }

      a.atkTimer = Math.max(0, a.atkTimer - dt);
      a.splashCd = Math.max(0, a.splashCd - dt);

      // Find nearest hostile (enemy soldier or King Kaunda)
      let target = null;
      let targetPos = null;
      let bestDist = Infinity;
      for (const e of aliveEnemies) {
        const d = a.pos.distanceTo(e.pos);
        if (d < bestDist) { bestDist = d; target = e; targetPos = e.pos; }
      }
      if (this.kingActive) {
        const dk = a.pos.distanceTo(this.king.object3D.position);
        if (dk < bestDist) { bestDist = dk; target = 'king'; targetPos = this.king.object3D.position; }
      }

      // Compute desired movement point based on Zulu Formation (`CHARGE`, `FLANK`, `HOLD`)
      let dest = null;
      if (this.formation === 'HOLD' || !targetPos) {
        // Protective crescent shield wall around Zambawi!
        const ang = ((i / Math.max(1, aliveAllies.length)) - 0.5) * Math.PI * 0.9;
        dest = new this.THREE.Vector3(
          playerPos.x + Math.cos(ang) * 4.8,
          0,
          playerPos.z + Math.sin(ang) * 6.5
        );
      } else if (this.formation === 'FLANK' && bestDist > 6.0 && a.variant !== 'archer') {
        // Shaka Zulu Bull's Horns (Impondo Zankomo): sweep wide North/South before closing!
        dest = new this.THREE.Vector3(
          targetPos.x - 1.0,
          0,
          targetPos.z + a.flankSide * 11.5
        );
      } else {
        dest = targetPos;
      }

      const dx = dest.x - a.pos.x;
      const dz = dest.z - a.pos.z;
      const distToDest = Math.hypot(dx, dz);

      if (target && bestDist <= a.range + (target === 'king' ? 1.5 : 0)) {
        a.yaw = Math.atan2(targetPos.x - a.pos.x, targetPos.z - a.pos.z);
        if (a.atkTimer <= 0) {
          a.atkTimer = a.atkCd;
          a.rig.setState(a.variant === 'archer' ? 'throw' : 'attack');
          if (a.variant === 'archer') {
            const origin = a.pos.clone().add(new this.THREE.Vector3(0, 1.45, 0));
            const dir = targetPos.clone().add(new this.THREE.Vector3(0, 1.3 + bestDist * 0.05, 0)).sub(origin);
            this.fireArrow({ origin, direction: dir, speed: 36, damage: 18, fromPlayer: false, ownerFaction: 'ally' });
          } else if (target === 'king') {
            this._damageKing(a.dmg * 0.85, false, null);
            this.audio.sfx?.('shieldClash', { position: a.pos, volume: 0.55 });
          } else {
            this._damageEnemy(target, a.dmg, true, false, null);
            this.audio.sfx?.('shieldClash', { position: a.pos, volume: 0.5 });
          }
        }
      } else if (distToDest > 1.2) {
        const step = Math.min(distToDest, a.speed * dt);
        a.pos.x += (dx / distToDest) * step;
        a.pos.z += (dz / distToDest) * step;
        a.yaw = Math.atan2(dx, dz);
        a.rig.setState('run');
        if (isInWater(a.pos.x, a.pos.z) && a.splashCd <= 0) {
          a.splashCd = 0.7;
          this.audio.sfx?.('waterSplash', { position: a.pos, volume: 0.32 });
        }
      } else {
        a.rig.setState(this.formation === 'HOLD' ? 'block' : 'idle');
      }

      this._resolveObstacles(a.pos, bounds);
      a.rig.object3D.position.copy(a.pos);
      a.rig.object3D.rotation.y = a.yaw;
      a.rig.update(dt);
    }

    // 2. Update KING KAUNDA'S ENEMY ARMY
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        e.deathTimer -= dt;
        e.rig.update(dt);
        if (e.deathTimer <= 0) {
          e.rig.dispose();
          this.enemies.splice(i, 1);
        }
        continue;
      }

      e.atkTimer = Math.max(0, e.atkTimer - dt);

      // Pick nearest target between Zambawi and Zambawi's Impi Allies
      let target = 'player';
      let targetPos = playerPos;
      let bestDist = e.pos.distanceTo(playerPos);
      for (const a of aliveAllies) {
        const d = e.pos.distanceTo(a.pos);
        if (d < bestDist * 0.92) {
          bestDist = d;
          target = a;
          targetPos = a.pos;
        }
      }

      const dx = targetPos.x - e.pos.x;
      const dz = targetPos.z - e.pos.z;
      const dist = Math.hypot(dx, dz);
      e.yaw = Math.atan2(dx, dz);

      if (dist <= e.range) {
        if (e.atkTimer <= 0) {
          e.atkTimer = e.atkCd + Math.random() * 0.35;
          if (e.variant === 'archer') {
            e.rig.setState('throw');
            const origin = e.pos.clone().add(new this.THREE.Vector3(0, 1.45, 0));
            const dir = targetPos.clone().add(new this.THREE.Vector3(0, 1.2 + dist * 0.055, 0)).sub(origin);
            this.fireArrow({ origin, direction: dir, speed: 32, damage: e.dmg, fromPlayer: false, ownerFaction: 'enemy' });
            this.audio.sfx?.('enemyArrow', { position: e.pos, volume: 0.7 });
          } else {
            e.rig.setState('attack');
            if (target === 'player') {
              playerDamageCb(e.dmg);
            } else {
              target.hp -= e.dmg * 0.75;
              target.rig.setState('hit');
              if (target.hp <= 0) {
                target.alive = false;
                target.deathTimer = 1.4;
                target.rig.setState('death');
              }
            }
            this.audio.sfx?.('shieldClash', { position: e.pos, volume: 0.55 });
          }
        }
      } else if (dist < 62) {
        const step = e.speed * dt;
        e.pos.x += (dx / dist) * step;
        e.pos.z += (dz / dist) * step;
        e.rig.setState('run');
      } else {
        e.rig.setState('idle');
      }

      // Soft unit separation
      for (const o of aliveEnemies) {
        if (o === e) continue;
        const sx = e.pos.x - o.pos.x, sz = e.pos.z - o.pos.z;
        const sd = sx * sx + sz * sz;
        if (sd < 2.25 && sd > 1e-4) {
          const d = Math.sqrt(sd);
          e.pos.x += (sx / d) * dt * 2.2;
          e.pos.z += (sz / d) * dt * 2.2;
        }
      }

      this._resolveObstacles(e.pos, bounds);
      e.rig.object3D.position.copy(e.pos);
      e.rig.object3D.rotation.y = e.yaw;
      e.rig.update(dt);
    }

    // 3. Update KING KAUNDA BOSS AI (Act III Royal Kraal & Act IV Eastern River Bank)
    if (this.kingActive) {
      const kPos = this.king.object3D.position;
      const dx = playerPos.x - kPos.x;
      const dz = playerPos.z - kPos.z;
      const dist = Math.hypot(dx, dz);
      this.king.object3D.rotation.y = Math.atan2(dx, dz);

      this.kingAtkTimer -= dt;
      this.kingStateTimer = Math.max(0, this.kingStateTimer - dt);

      if (this.kingAtkTimer <= 0) {
        this.kingAtkTimer = this.kingEnraged ? 3.2 : 4.2;
        if (dist < 14) {
          // Scepter Shockwave Slam!
          this.king.setState('slam');
          this.kingStateTimer = 1.3;
          setTimeout(() => {
            if (!this.kingActive) return;
            const origin = this.king.object3D.position.clone();
            this.audio.sfx?.('kingSlam', { position: origin });
            this.fx.shake?.(0.55, 0.35);
            this.fx.spawn?.('shockwave', origin.clone().add(new this.THREE.Vector3(0, 0.25, 0)), {
              startRadius: 1.0, maxRadius: 16.5, duration: 0.85, color: 0xff9224,
            });
            this.shockwaves.push({ origin, radius: 1.0, maxRadius: 16.5, speed: 18.5, hitPlayer: false });
          }, 420);
        } else {
          // Royal Scepter Fire-Spear Volley!
          this.king.setState('throw');
          this.kingStateTimer = 1.1;
          const origin = kPos.clone().add(new this.THREE.Vector3(0, 2.5, 0));
          for (const spread of [-0.12, 0, 0.12]) {
            const dir = playerPos.clone().add(new this.THREE.Vector3(0, 1.3 + dist * 0.04, 0)).sub(origin).normalize();
            dir.applyAxisAngle(new this.THREE.Vector3(0, 1, 0), spread);
            this.fireArrow({ origin, direction: dir, speed: 38, damage: 14, fromPlayer: false, ownerFaction: 'enemy' });
          }
          this.audio.sfx?.('kingRoar', { position: kPos, volume: 0.78 });
        }
      } else if (this.kingStateTimer <= 0 && dist > 6.5) {
        const sp = (this.kingEnraged ? 5.2 : this.kingSpeed) * dt;
        kPos.x += (dx / dist) * sp;
        kPos.z += (dz / dist) * sp;
        this._resolveObstacles(kPos, bounds);
        this.king.setState('walk');
        this.kingStompTimer -= dt;
        if (this.kingStompTimer <= 0) {
          this.kingStompTimer = 0.65;
          this.audio.sfx?.('kingStomp', { position: kPos, volume: 0.55 });
        }
      } else if (this.kingStateTimer <= 0) {
        this.king.setState('idle');
      }
      this.king.update(dt);
    }

    // 4. Update Scepter Shockwaves (Jump or Dodge to avoid!)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      if (!sw.hitPlayer) {
        const pd = Math.hypot(playerPos.x - sw.origin.x, playerPos.z - sw.origin.z);
        const groundY = getWalkHeight(playerPos.x, playerPos.z);
        if (Math.abs(pd - sw.radius) < 1.35 && playerPos.y < groundY + 0.85) {
          sw.hitPlayer = true;
          playerDamageCb(16);
        }
      }
      if (sw.radius >= sw.maxRadius) this.shockwaves.splice(i, 1);
    }

    // 5. Update Ballistic Arrows & Spears!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 14.5 * dt; // Natural gravity arc
      const prev = p.mesh.position.clone();
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.lookAt(p.mesh.position.clone().add(p.vel));

      let hit = false;

      if (p.ownerFaction === 'ally') {
        // Check King Kaunda weak points first, then body
        if (this.kingActive) {
          const kp = this.king.object3D.position;
          const distK = Math.hypot(p.mesh.position.x - kp.x, p.mesh.position.z - kp.z);
          if (distK < 1.9 && p.mesh.position.y >= kp.y && p.mesh.position.y <= kp.y + 3.4) {
            const isCrown = p.mesh.position.y >= kp.y + 2.35;
            this._damageKing(p.damage, isCrown, p.fromPlayer ? camera : null);
            hit = true;
          }
        }
        // Check enemy soldiers
        if (!hit) {
          for (const e of aliveEnemies) {
            const dx = p.mesh.position.x - e.pos.x;
            const dz = p.mesh.position.z - e.pos.z;
            const dy = p.mesh.position.y - e.pos.y;
            if (dx * dx + dz * dz < 0.72 * 0.72 && dy >= 0 && dy <= 2.05) {
              const isHead = dy >= 1.42;
              this._damageEnemy(e, p.damage * (isHead ? 1.85 : 1.0), false, isHead, p.fromPlayer ? camera : null);
              hit = true;
              break;
            }
          }
        }
      } else {
        // Enemy arrow/spear hitting Zambawi or Allied Impi
        const pdx = p.mesh.position.x - playerPos.x;
        const pdz = p.mesh.position.z - playerPos.z;
        const pdy = p.mesh.position.y - playerPos.y;
        if (pdx * pdx + pdz * pdz < 0.75 * 0.75 && pdy >= 0 && pdy <= 1.9) {
          playerDamageCb(p.damage);
          hit = true;
        } else {
          for (const a of aliveAllies) {
            const adx = p.mesh.position.x - a.pos.x;
            const adz = p.mesh.position.z - a.pos.z;
            if (adx * adx + adz * adz < 0.75 * 0.75 && p.mesh.position.y >= a.pos.y && p.mesh.position.y <= a.pos.y + 1.9) {
              a.hp -= p.damage * 0.6;
              if (a.hp <= 0) { a.alive = false; a.deathTimer = 1.4; a.rig.setState('death'); }
              hit = true;
              break;
            }
          }
        }
      }

      // Ground impact
      const gy = getWalkHeight(p.mesh.position.x, p.mesh.position.z);
      if (!hit && p.mesh.position.y <= gy + 0.05) {
        hit = true;
        if (p.fromPlayer) {
          this.scoring.recordMiss();
          this.audio.sfx?.('hitWood', { position: p.mesh.position, volume: 0.45 });
        }
      }

      if (hit || p.life <= 0) {
        if (p.trail) this.fx.detach?.(p.trail);
        p.mesh.removeFromParent();
        this.projectiles.splice(i, 1);
      }
    }
  }

  get aliveEnemyCount() {
    return this.enemies.filter((e) => e.alive).length;
  }

  get aliveAllyCount() {
    return this.allies.filter((a) => a.alive).length;
  }
}
