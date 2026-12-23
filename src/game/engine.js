// Battle of Eldoret: No Turning Back — Master Three.js Game Engine
// Fixed-timestep loop, 3rd-person archery + Iklwa spear combat, Zulu War Horn commands,
// 4-Act West-to-East River Invasion Campaign, Victory River-Bank Rout, Autoplay QA Bot.

import * as THREE from 'three';
import { createWorld, getWalkHeight, isInWater } from '../world/index.js';
import { createZambawi, createKing, createSoldier } from '../characters/index.js';
import { createFX } from '../fx/index.js';
import { audio } from '../audio/index.js';
import { createUI } from '../ui/index.js';
import { createCinematics } from '../cinematics/index.js';
import { ACTS, FORMATIONS } from './acts.js';
import { BattleSimulation } from './combat.js';

const FIXED_DT = 1 / 60;

class ScoreTracker {
  constructor() { this.reset(); }
  reset() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.shots = 0;
    this.hits = 0;
    this.bullseyes = 0;
    this.meleeKills = 0;
    this.kills = 0;
  }
  get multiplier() { return Math.min(3.0, 1 + this.combo * 0.12); }
  recordShot() { this.shots++; }
  recordMiss() { this.combo = Math.max(0, this.combo - 1); }
  recordHit({ base = 100, bullseye = false }) {
    this.hits++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (bullseye) this.bullseyes++;
    const pts = Math.round(base * (bullseye ? 2 : 1) * this.multiplier);
    this.score += pts;
    const rating = pts >= 600 ? 'LEGENDARY' : pts >= 350 ? 'PERFECT' : pts >= 200 ? 'GREAT' : 'GOOD';
    return { points: pts, rating, label: bullseye ? 'BULLSEYE!' : '' };
  }
  recordKill({ base = 120, bullseye = false, powerShot = false, melee = false }) {
    this.kills++;
    if (!melee) this.hits++;
    else this.meleeKills++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (bullseye) this.bullseyes++;
    const mult = (bullseye ? 2 : 1) * (powerShot ? 1.5 : 1) * this.multiplier;
    const pts = Math.round(base * mult);
    this.score += pts;
    const rating = pts >= 650 ? 'LEGENDARY' : pts >= 360 ? 'PERFECT' : pts >= 200 ? 'GREAT' : 'GOOD';
    return { points: pts, rating, label: powerShot ? 'POWER SHOT' : '' };
  }
  getSummary(timeSec, victory) {
    const accuracy = this.shots > 0 ? Math.min(1, this.hits / this.shots) : 1;
    const stars = victory ? Math.min(5, Math.max(3, Math.round(3 + (this.score > 4500 ? 1 : 0) + (accuracy > 0.55 ? 1 : 0)))) : 1;
    const grade = !victory ? 'C' : stars >= 5 ? 'S' : stars === 4 ? 'A' : 'B';
    return {
      score: this.score,
      accuracy,
      shots: this.shots,
      hits: this.hits,
      bullseyes: this.bullseyes,
      meleeKills: this.meleeKills,
      maxCombo: this.maxCombo,
      timeSec,
      stars,
      grade,
      victory,
    };
  }
}

export class GameEngine {
  constructor({ canvas, uiRoot, fpsEl }) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.fpsEl = fpsEl;

    const params = new URLSearchParams(window.location.search);
    this.debug = {
      autoplay: params.get('autoplay') === '1',
      skipIntro: params.get('skipintro') === '1',
      jumpAct: params.get('act'),
      showFps: params.get('fps') === '1',
      quality: params.get('quality'),
    };

    this.settings = {
      quality: this.debug.quality || 'high',
      master: 0.92,
      music: 0.74,
      sfx: 0.92,
      sensitivity: 1.0,
    };

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._applyQuality();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / Math.max(1, window.innerHeight), 0.15, 1600);

    this.state = 'loading'; // loading | title | cinematic | playing | paused | results
    this.actNum = 1;
    this.waveIdx = 0;
    this.formationIdx = 0;

    this.playerPos = new THREE.Vector3(-124, 0, 0);
    this.playerVelY = 0;
    this.playerYaw = Math.PI / 2;
    this.playerPitch = -0.05;
    this.playerHp = 100;
    this.playerMaxHp = 100;
    this.drawCharge = 0;
    this.isDrawing = false;
    this.isZooming = false;
    this.dodgeTimer = 0;
    this.dodgeCd = 0;
    this.meleeCd = 0;
    this.hornCd = 0;
    this.stepTimer = 0;
    this.cattleMooTimer = 9;

    this.keys = new Set();
    this.mouseDown = false;
    this.pointerLocked = false;
    this.runElapsed = 0;
    this.totalElapsed = 0;
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsTimer = 0;
    this._acc = 0;
    this._lastTs = 0;
    this._token = 0;

    this.scoring = new ScoreTracker();
    if (this.debug.showFps && this.fpsEl) this.fpsEl.style.display = 'block';

    window.addEventListener('resize', () => this._resize());
  }

  _applyQuality() {
    const q = this.settings.quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'low' ? 1 : q === 'medium' ? 1.5 : 2));
    this.renderer.shadowMap.enabled = q !== 'low';
    this.fx?.setQuality?.(q);
  }

  _resize() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.fx?.resize?.(w, h);
  }

  async boot() {
    this._resize();
    this.ui = createUI(this.uiRoot, {
      isTouch: false,
      initialSettings: this.settings,
      onSettingsChange: (s) => {
        this.settings = { ...this.settings, ...s };
        this._applyQuality();
        audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, voice: 1.0 });
      },
    });
    this.ui.showLoading(0.08, 'SHAPING 1900 ELDORET SAVANNAH & RIVERS');

    this.ctx = {
      THREE,
      scene: this.scene,
      renderer: this.renderer,
      camera: this.camera,
      quality: this.settings.quality,
      isTouch: false,
    };

    // 1. World
    this.world = await createWorld(this.ctx, (p) => {
      this.ui.showLoading(0.10 + p * 0.45, p < 0.5 ? 'CARVING WEST & EAST RIVERS' : 'BUILDING 1900 HUTS, BARNS & FORESTS');
    });

    // 2. FX
    this.fx = createFX(this.ctx);
    this.fx.resize(window.innerWidth, window.innerHeight);
    this.fx.setGrade('dusk', { instant: true });
    this.ui.showLoading(0.65, 'SUMMONING ZAMBAWI & KING KAUNDA');

    // 3. Characters
    const [zambawi, king] = await Promise.all([
      createZambawi(this.ctx),
      createKing(this.ctx),
    ]);
    this.zambawi = zambawi;
    this.king = king;
    this.scene.add(this.zambawi.object3D);
    this.scene.add(this.king.object3D);

    // Warm hero key-fill point light so Zambawi reads richly in twilight!
    this.heroLight = new THREE.PointLight(0xffcb82, 1.8, 14, 1.5);
    this.scene.add(this.heroLight);
    this.ui.showLoading(0.84, 'TUNING ZULU WAR DRUMS & VOICEOVERS');

    // 4. Cinematics & Battle Sim
    this.cinematics = createCinematics({
      THREE, scene: this.scene, camera: this.camera, ui: this.ui, audio, world: this.world, fx: this.fx,
    });
    this.battle = new BattleSimulation({
      THREE, scene: this.scene, ctx: this.ctx, world: this.world, fx: this.fx,
      audio, ui: this.ui, king: this.king, scoring: this.scoring,
    });

    this._bindInputs();
    this._exposeDebug();
    this.ui.showLoading(1.0, 'READY — NO TURNING BACK');

    this._lastTs = performance.now();
    this._loop(this._lastTs);

    // Handle debug jump parameters or show Title Screen
    if (this.debug.jumpAct === 'victory') {
      await audio.init();
      await this._playVictorySequence();
    } else if (this.debug.jumpAct && ACTS[Number(this.debug.jumpAct)]) {
      await audio.init();
      await this._startAct(Number(this.debug.jumpAct), true);
    } else if (this.debug.autoplay) {
      await audio.init();
      this.startCampaign();
    } else {
      this._enterTitle();
    }
  }

  _exposeDebug() {
    const self = this;
    window.__eldoret = {
      get state() { return self.state; },
      get act() { return self.actNum; },
      get wave() { return self.waveIdx; },
      get score() { return self.scoring.score; },
      get elapsed() { return Number(self.runElapsed.toFixed(1)); },
      get fps() { return self.fps; },
      get playerHp() { return self.playerHp; },
      get allies() { return self.battle.aliveAllyCount; },
      get enemies() { return self.battle.aliveEnemyCount; },
      get kingHp() { return self.battle.kingActive ? Math.round(self.battle.kingHp) : 0; },
      start: () => self.startCampaign(),
      skipCinematic: () => self.cinematics.skip(),
      jumpAct: (n) => self._startAct(n, true),
      triggerVictory: () => self._playVictorySequence(),
    };
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space' && this.state === 'cinematic') {
        e.preventDefault();
        this.cinematics.skip();
        return;
      }
      if (e.code === 'Escape') {
        if (this.state === 'cinematic') {
          this.cinematics.skip();
        } else if (this.state === 'playing') {
          this._pause();
        } else if (this.state === 'paused') {
          this._resume();
        }
        return;
      }
      if (this.state !== 'playing') return;
      if (e.code === 'KeyQ') this._triggerWarHorn();
      if (e.code === 'KeyE' || e.code === 'KeyF') this._triggerMelee();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._triggerDodge();
      if (e.code === 'Space') {
        const gy = getWalkHeight(this.playerPos.x, this.playerPos.z);
        if (this.playerPos.y <= gy + 0.12) {
          this.playerVelY = 7.4;
          this.zambawi.setState('jump');
        }
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      if (!this.pointerLocked && this.canvas.requestPointerLock) {
        this.canvas.requestPointerLock();
      }
      if (e.button === 0) {
        this.mouseDown = true;
        this.isDrawing = true;
        this.drawCharge = 0;
        audio.sfx?.('bowDraw');
      } else if (e.button === 2) {
        this.isZooming = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.isDrawing) {
        this._releaseArrow();
        this.isDrawing = false;
        this.mouseDown = false;
      } else if (e.button === 2) {
        this.isZooming = false;
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.state === 'playing') e.preventDefault();
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.state !== 'playing') return;
      if (!this.pointerLocked && !this.mouseDown) return;
      const sens = 0.0022 * this.settings.sensitivity;
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = Math.max(-0.52, Math.min(0.45, this.playerPitch - e.movementY * sens));
    });
  }

  _enterTitle() {
    this._token++;
    this.state = 'title';
    this.battle.clearAll();
    this.cinematics.cleanupDroppedCrown();
    this.world.setTimeOfDay(0.18);
    this.camera.position.set(-22, 16, 46);
    this.camera.lookAt(14, 2, -4);
    audio.stopAllLoops();
    audio.init().then(() => audio.playMusic('title', { fade: 1.5 }));
    this.ui.showTitle({
      onPlay: () => {
        audio.sfx?.('uiClick');
        this.startCampaign();
      },
      getSettings: () => this.settings,
    });
  }

  async startCampaign() {
    const tok = ++this._token;
    await audio.init();
    this.ui.hideTitle();
    this.scoring.reset();
    this.runElapsed = 0;
    this.playerHp = this.playerMaxHp;
    this.battle.clearAll();
    this.cinematics.cleanupDroppedCrown();

    // Start ambient 1900 savannah & river audio loops
    audio.sfx?.('savannahAmbience', { loop: true, volume: 0.7 });
    audio.sfx?.('riverLoop', { loop: true, volume: 0.5 });

    if (!this.debug.skipIntro) {
      this.state = 'cinematic';
      // Populate initial Impi standing behind Zambawi on the Western River Bank for the opening cinematic!
      await this.battle.spawnAllies(8, -124, 0);
      await this.cinematics.play('intro', { hero: this.zambawi, king: this.king, allies: this.battle.allies });
      if (tok !== this._token) return;
    }

    await this._startAct(1, true);
  }

  async _startAct(num, skipTransition = false) {
    const tok = ++this._token;
    const act = ACTS[num];
    if (!act) return;

    this.actNum = num;
    this.waveIdx = 0;
    this.playerHp = this.playerMaxHp;
    this.playerPos.set(act.playerSpawn.x, getWalkHeight(act.playerSpawn.x, act.playerSpawn.z), act.playerSpawn.z);
    this.playerYaw = act.playerSpawn.yaw;
    this.playerPitch = -0.04;
    this.zambawi.object3D.position.copy(this.playerPos);
    this.zambawi.object3D.rotation.y = this.playerYaw;

    // Clear previous enemies cleanly, retain/replenish Zambawi's Impi warband
    for (const e of this.battle.enemies) e.rig.dispose();
    this.battle.enemies = [];
    this.battle.kingActive = false;
    this.king.object3D.visible = false;

    if (!skipTransition && num >= 2) {
      this.state = 'cinematic';
      await this.cinematics.play(`act${num}`, { hero: this.zambawi, king: this.king });
      if (tok !== this._token) return;
    }

    this.world.setTimeOfDay(act.timeOfDay);
    this.fx.setGrade(act.grade);
    audio.playMusic(act.music, { fade: 1.4 });
    if (num >= 3) audio.sfx?.('fireLoop', { loop: true, volume: 0.6 });

    await this.battle.spawnAllies(act.allyCount, this.playerPos.x, this.playerPos.z);
    await this.battle.spawnWave(act.waves[0]);
    if (tok !== this._token) return;

    if (act.hasKing) {
      this.battle.activateKing(act, num === 4 && this.battle.kingHp < this.battle.kingMaxHp * 0.6);
    }

    // Snap camera immediately behind Zambawi so Act starts with a crystal-clear framing!
    const initFwd = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const initRight = new THREE.Vector3(-Math.cos(this.playerYaw), 0, Math.sin(this.playerYaw));
    const snapPos = this.playerPos.clone().add(new THREE.Vector3(0, 2.25, 0)).addScaledVector(initRight, 0.85).addScaledVector(initFwd, -5.4);
    snapPos.y = Math.max(getWalkHeight(snapPos.x, snapPos.z) + 1.0, snapPos.y);
    this.camera.position.copy(snapPos);
    this.camera.lookAt(this.playerPos.clone().add(new THREE.Vector3(0, 1.55, 0)).addScaledVector(initFwd, 36));
    this.heroLight.intensity = num >= 3 ? 2.8 : 1.9;
    this.heroLight.distance = 22;

    this.state = 'playing';

    this.ui.showHUD(true);
    this.ui.showBanner(act.title, act.objective, 3.8);
    this.ui.hint(
      num === 1
        ? 'HOLD LMB: Bow  •  E: Iklwa Spear  •  Q: Kudu War Horn (Command Impi!)'
        : num === 4
          ? 'Aim for King Kaunda’s GOLDEN CROWN & drive him across the Eastern River!'
          : 'Press [Q] to switch Zulu Formation (Bull’s Horns / Charge / Shield Wall)',
      4.5
    );
    audio.sfx?.('warHorn');
    audio.sfx?.('zuluChantCharge', { volume: 0.72 });
  }

  _triggerWarHorn() {
    if (this.hornCd > 0) return;
    this.hornCd = 3.2;
    this.formationIdx = (this.formationIdx + 1) % FORMATIONS.length;
    const f = FORMATIONS[this.formationIdx];
    this.battle.setFormation(f.id);
    this.zambawi.triggerHorn?.();
    audio.sfx?.('warHorn', { volume: 0.95 });
    audio.sfx?.(f.chant, { volume: 0.8 });
    audio.playVoice?.(f.voice);
    this.ui.hint(`WAR HORN: ${f.label} — ${f.desc}`, 3.0);
  }

  _triggerMelee() {
    if (this.meleeCd > 0) return;
    this.meleeCd = 0.52;
    this.isDrawing = false;
    this.drawCharge = 0;
    this.zambawi.triggerMelee?.();
    this.battle.performPlayerMelee(this.playerPos, this.playerYaw, this.camera);
  }

  _triggerDodge() {
    if (this.dodgeCd > 0) return;
    this.dodgeTimer = 0.42;
    this.dodgeCd = 0.95;
    this.zambawi.setState('dodge');
    audio.sfx?.('playerDodge');
  }

  _releaseArrow() {
    const power = Math.max(0.28, this.drawCharge);
    this.scoring.recordShot();
    this.zambawi.setState('release');
    audio.sfx?.('bowRelease');
    audio.sfx?.('arrowWhoosh');

    // Compute exact ray from center of screen so aiming feels razor-sharp!
    const aimDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const spawnPos = this.playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(aimDir, 0.75);
    const speed = 36 + power * 42;
    const dmg = 34 + power * 46;
    this.battle.fireArrow({
      origin: spawnPos,
      direction: aimDir,
      speed,
      damage: dmg,
      powerShot: power >= 0.82,
      fromPlayer: true,
      ownerFaction: 'ally',
    });
    this.drawCharge = 0;
  }

  _damagePlayer(dmg) {
    if (this.dodgeTimer > 0 || this.state !== 'playing') return;
    // Shield Wall formation cuts incoming damage by 35%!
    const reduced = FORMATIONS[this.formationIdx].id === 'HOLD' ? dmg * 0.65 : dmg;
    this.playerHp = Math.max(0, this.playerHp - reduced);
    this.zambawi.setState('hit');
    this.ui.damageFlash();
    this.fx.shake?.(0.25, 0.16);
    audio.sfx?.('playerHurt');

    if (this.playerHp <= 0) {
      this._handleDefeat();
    }
  }

  async _handleDefeat() {
    const tok = ++this._token;
    this.state = 'cinematic';
    if (document.pointerLockElement) document.exitPointerLock?.();
    await this.cinematics.play('defeat', { hero: this.zambawi, king: this.king });
    if (tok !== this._token) return;
    this.state = 'results';
    this.ui.showResults(this.scoring.getSummary(this.runElapsed, false), {
      onRetry: () => this._startAct(this.actNum, true),
      onMenu: () => this._enterTitle(),
    });
  }

  async _playVictorySequence() {
    const tok = ++this._token;
    this.state = 'cinematic';
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.ui.showHUD(false);

    // Spawn 5 surviving routed enemy soldiers to visibly flee across the Eastern River Bank with King Kaunda!
    const fleeing = [];
    for (let i = 0; i < 5; i++) {
      const s = await createSoldier(this.ctx, i % 2 === 0 ? 'spear' : 'shield', 'enemy');
      s.setState('flee');
      this.scene.add(s.object3D);
      fleeing.push(s);
    }
    if (this.battle.allies.length < 6) {
      await this.battle.spawnAllies(8, 86, 0);
    }
    for (const a of this.battle.allies) a.rig.setState('cheer');

    await this.cinematics.play('victory', {
      hero: this.zambawi,
      king: this.king,
      allies: this.battle.allies.map((a) => a.rig),
      fleeingEnemies: fleeing,
    });
    for (const f of fleeing) f.dispose();
    if (tok !== this._token) return;

    this.state = 'results';
    audio.playMusic('results', { fade: 1.5 });
    this.ui.showResults(this.scoring.getSummary(this.runElapsed, true), {
      onRetry: () => this.startCampaign(),
      onMenu: () => this._enterTitle(),
    });
  }

  _pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.ui.showPause({
      onResume: () => this._resume(),
      onRestart: () => this._startAct(this.actNum, true),
      onSettings: () => this.settings,
      onMenu: () => this._enterTitle(),
    });
  }

  _resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.hidePause();
  }

  _stepAutoplay(dt) {
    // Intelligent unattended QA bot that plays through all 4 acts!
    const enemies = this.battle.enemies.filter((e) => e.alive);
    let targetPos = null;
    if (enemies.length > 0) {
      enemies.sort((a, b) => a.pos.distanceTo(this.playerPos) - b.pos.distanceTo(this.playerPos));
      targetPos = enemies[0].pos.clone().add(new THREE.Vector3(0, 1.45, 0));
    } else if (this.battle.kingActive) {
      targetPos = this.king.object3D.position.clone().add(new THREE.Vector3(0, 2.75, 0));
    }
    if (!targetPos) return;

    const dx = targetPos.x - this.playerPos.x;
    const dz = targetPos.z - this.playerPos.z;
    const dist = Math.hypot(dx, dz);
    this.playerYaw = Math.atan2(dx, dz);
    const dy = targetPos.y - (this.playerPos.y + 1.55);
    this.playerPitch = Math.atan2(dy + dist * 0.045, Math.max(1, dist));

    if (dist > 20) {
      this.playerPos.x += (dx / dist) * 7.8 * dt;
      this.playerPos.z += (dz / dist) * 7.8 * dt;
      this.zambawi.setState('run');
    } else if (dist < 4.0) {
      this._triggerMelee();
    } else {
      if (!this.isDrawing) {
        this.isDrawing = true;
        this.drawCharge = 0;
      }
      this.drawCharge = Math.min(1, this.drawCharge + dt * 1.4);
      if (this.drawCharge >= 0.88) {
        this._releaseArrow();
        this.isDrawing = false;
      }
    }
    if (this.hornCd <= 0 && Math.random() < dt * 0.15) this._triggerWarHorn();
    // Keep bot alive during unattended QA runs
    if (this.playerHp < 45) this.playerHp = 80;
  }

  _stepPlaying(dt) {
    const act = ACTS[this.actNum];
    this.runElapsed += dt;
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.meleeCd = Math.max(0, this.meleeCd - dt);
    this.hornCd = Math.max(0, this.hornCd - dt);

    // Passive slow rally regen when Impi are in SHIELD WALL formation!
    if (FORMATIONS[this.formationIdx].id === 'HOLD' && this.battle.aliveAllyCount > 0 && this.playerHp < this.playerMaxHp) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + dt * 2.4);
    }

    // Occasional distant Ankole cattle lowing in the bustling savannah village
    this.cattleMooTimer -= dt;
    if (this.cattleMooTimer <= 0) {
      this.cattleMooTimer = 15 + Math.random() * 14;
      audio.sfx?.('cattleMoo', { volume: 0.45 });
    }

    if (this.debug.autoplay) {
      this._stepAutoplay(dt);
    } else {
      // Player WASD movement relative to camera yaw
      const fwd = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const move = new THREE.Vector3();
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(fwd);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(fwd);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

      if (move.lengthSq() > 0.001) {
        move.normalize();
        const speed = this.dodgeTimer > 0 ? 12.8 : this.isDrawing ? 4.8 : 8.2;
        this.playerPos.addScaledVector(move, speed * dt);
        this.stepTimer -= dt;
        if (this.stepTimer <= 0 && this.dodgeTimer <= 0) {
          this.stepTimer = 0.34;
          const wet = isInWater(this.playerPos.x, this.playerPos.z);
          audio.sfx?.(wet ? 'waterSplash' : 'footstep', { volume: wet ? 0.65 : 0.45 });
        }
        if (this.dodgeTimer <= 0 && !this.isDrawing) this.zambawi.setState('run');
      } else if (this.dodgeTimer <= 0 && !this.isDrawing) {
        this.zambawi.setState('idle');
      }

      if (this.isDrawing) {
        this.drawCharge = Math.min(1, this.drawCharge + dt * 1.15);
        this.zambawi.setState('draw');
        this.zambawi.setDraw?.(this.drawCharge);
      } else {
        this.zambawi.setDraw?.(0);
      }
    }

    // Clamp player within act valley bounds & around village huts/kraals
    this.playerPos.x = Math.max(act.bounds.minX, Math.min(act.bounds.maxX, this.playerPos.x));
    this.playerPos.z = Math.max(act.bounds.minZ, Math.min(act.bounds.maxZ, this.playerPos.z));
    for (const o of this.world.obstacles) {
      const dx = this.playerPos.x - o.x;
      const dz = this.playerPos.z - o.z;
      const minD = o.r + 0.65;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 1e-5) {
        const d = Math.sqrt(d2);
        this.playerPos.x = o.x + (dx / d) * minD;
        this.playerPos.z = o.z + (dz / d) * minD;
      }
    }

    // Gravity & terrain height
    const groundY = getWalkHeight(this.playerPos.x, this.playerPos.z);
    this.playerVelY -= 20 * dt;
    this.playerPos.y += this.playerVelY * dt;
    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      this.playerVelY = 0;
    }

    this.zambawi.object3D.position.copy(this.playerPos);
    this.zambawi.object3D.rotation.y = this.playerYaw;
    this.zambawi.setAim?.(0, this.playerPitch);
    this.zambawi.update(dt);

    // Hero fill light follows Zambawi
    this.heroLight.position.set(this.playerPos.x - 1.5, this.playerPos.y + 3.0, this.playerPos.z + 2.0);

    // Third-person over-the-shoulder camera
    const camDist = this.isZooming ? 3.1 : 5.4;
    const camFwd = new THREE.Vector3(
      Math.sin(this.playerYaw) * Math.cos(this.playerPitch),
      Math.sin(this.playerPitch),
      Math.cos(this.playerYaw) * Math.cos(this.playerPitch)
    );
    const camRight = new THREE.Vector3(-Math.cos(this.playerYaw), 0, Math.sin(this.playerYaw));
    const camPos = this.playerPos.clone()
      .add(new THREE.Vector3(0, 2.25, 0))
      .addScaledVector(camRight, 0.85)
      .addScaledVector(camFwd, -camDist);
    camPos.y = Math.max(getWalkHeight(camPos.x, camPos.z) + 0.8, camPos.y);
    this.camera.position.lerp(camPos, Math.min(1, dt * 14));
    const lookTarget = this.playerPos.clone().add(new THREE.Vector3(0, 1.55, 0)).addScaledVector(camFwd, 36);
    this.camera.lookAt(lookTarget);
    const targetFov = this.isZooming ? 42 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }
    audio.setListener(this.camera);

    // Update Battle Simulation
    this.battle.update(dt, {
      playerPos: this.playerPos,
      playerDamageCb: (d) => this._damagePlayer(d),
      bounds: act.bounds,
      camera: this.camera,
    });

    // Check Wave & Act Progression!
    const enemiesLeft = this.battle.aliveEnemyCount;
    const kingDone = !this.battle.kingActive || this.battle.kingHp <= this.battle.kingMaxHp * this.battle.kingRetreatRatio + 1;

    if (enemiesLeft === 0 && !this._spawningWave) {
      if (this.waveIdx + 1 < act.waves.length) {
        this.waveIdx++;
        this._spawningWave = true;
        const nextW = act.waves[this.waveIdx];
        this.ui.showBanner(nextW.banner, `Wave ${this.waveIdx + 1} of ${act.waves.length}`, 3.0);
        this.battle.spawnWave(nextW).finally(() => { this._spawningWave = false; });
      } else if (kingDone) {
        // Sector / Act conquered!
        if (this.actNum < 4) {
          this._startAct(this.actNum + 1, false);
        } else {
          this._playVictorySequence();
        }
        return;
      }
    }

    // Update HUD & Crosshair
    const mapProg = act.progressStart + (act.progressEnd - act.progressStart) * (
      (this.waveIdx + (enemiesLeft === 0 ? 1 : 0.4)) / Math.max(1, act.waves.length)
    );
    this.ui.updateHUD({
      health: this.playerHp,
      maxHealth: this.playerMaxHp,
      score: this.scoring.score,
      combo: this.scoring.combo,
      multiplier: this.scoring.multiplier,
      actTitle: act.title,
      objective: act.objective,
      progress: mapProg,
      alliesAlive: this.battle.aliveAllyCount,
      enemiesAlive: enemiesLeft + (this.battle.kingActive ? 1 : 0),
      order: FORMATIONS[this.formationIdx].label,
      timer: this.runElapsed,
      bossHealth: this.battle.kingActive ? this.battle.kingHp : null,
      bossMaxHealth: this.battle.kingMaxHp,
      bossName: this.actNum === 4 ? 'KING KAUNDA — LAST STAND AT EASTERN RIVER' : 'KING KAUNDA — ROYAL KRAAL',
    });
    this.ui.setCrosshair({ charge: this.drawCharge, onTarget: enemiesLeft > 0 || this.battle.kingActive });
  }

  _loop(ts) {
    requestAnimationFrame((t) => this._loop(t));
    const rawDt = Math.min(0.1, (ts - this._lastTs) / 1000);
    this._lastTs = ts;
    this.totalElapsed += rawDt;

    this._fpsFrames++;
    this._fpsTimer += rawDt;
    if (this._fpsTimer >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsTimer);
      this._fpsFrames = 0;
      this._fpsTimer = 0;
      if (this.debug.showFps && this.fpsEl) {
        this.fpsEl.textContent = `FPS: ${this.fps} | ${this.state.toUpperCase()} | ACT ${this.actNum} | IMPI ${this.battle.aliveAllyCount} vs KAUNDA ${this.battle.aliveEnemyCount}`;
      }
    }

    if (this.state !== 'paused') {
      this._acc += rawDt;
      while (this._acc >= FIXED_DT) {
        this._acc -= FIXED_DT;
        this.world.update(FIXED_DT, this.totalElapsed);
        if (this.state === 'playing') {
          this._stepPlaying(FIXED_DT);
        } else if (this.state === 'cinematic') {
          this.cinematics.update(FIXED_DT);
        } else if (this.state === 'title') {
          // Gentle scenic camera drift behind Title Screen
          const a = this.totalElapsed * 0.08;
          this.camera.position.set(-15 + Math.sin(a) * 24, 18, 46 + Math.cos(a) * 8);
          this.camera.lookAt(14, 2, -2);
        }
        this.fx.update(FIXED_DT);
      }
    }

    this.fx.render(rawDt);
  }
}
