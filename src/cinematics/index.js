// Battle of Eldoret: No Turning Back — 3D Camera & Actor Choreography Cinematic Engine
// Directs smooth multi-shot camera flyovers, Morgan Freeman / James Earl Jones voiceover cues,
// and the climactic Eastern River Bank rout where King Kaunda & his broken army flee across the river!

import { SCENES } from './script.js';
import { LINES } from '../audio/lines.js';
import { getWalkHeight, WATER_LEVEL } from '../world/index.js';
import { createDroppedCrownMesh } from '../characters/index.js';

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function createCinematics({ THREE, scene, camera, ui, audio, world, fx }) {
  let active = null;
  let droppedCrown = null;
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();

  function cleanupDroppedCrown() {
    if (droppedCrown) {
      droppedCrown.removeFromParent();
      droppedCrown = null;
    }
  }

  function play(name, actors = {}) {
    const spec = SCENES[name];
    if (!spec) return Promise.resolve();
    skip();
    cleanupDroppedCrown();

    return new Promise((resolve) => {
      const firedBeats = new Set();
      let bannerFired = false;
      let splashTimer = 0;

      const shots = world.cameraPaths[name] || [
        {
          from: new THREE.Vector3(actors.hero?.object3D.position.x - 8 || 0, 5, (actors.hero?.object3D.position.z || 0) + 10),
          to: new THREE.Vector3(actors.hero?.object3D.position.x - 4 || 0, 4, (actors.hero?.object3D.position.z || 0) + 7),
          lookFrom: actors.hero?.object3D.position.clone().add(new THREE.Vector3(0, 1.5, 0)) || new THREE.Vector3(),
          lookTo: actors.hero?.object3D.position.clone().add(new THREE.Vector3(0, 1.5, 0)) || new THREE.Vector3(),
          duration: spec.duration,
          fov: 52,
        },
      ];

      // Position actors cleanly for iconic cinematic storytelling
      if (name === 'intro' && actors.king) {
        actors.king.object3D.visible = true;
        actors.king.object3D.position.set(52, getWalkHeight(52, 0), 0);
        actors.king.object3D.rotation.y = -Math.PI / 2;
        actors.king.setState('roar');
      }
      if (name === 'intro' && actors.hero) {
        actors.hero.object3D.position.set(-124, getWalkHeight(-124, 0), 0);
        actors.hero.object3D.rotation.y = Math.PI / 2;
        actors.hero.setState('draw');
        actors.hero.setDraw?.(0.8);
      }
      if (name === 'victory') {
        // Place King Kaunda & his fleeing remnants at the Eastern River Bank ready to be driven across!
        if (actors.king) {
          actors.king.object3D.visible = true;
          actors.king.object3D.position.set(102, getWalkHeight(102, 0), 0);
          actors.king.object3D.rotation.y = Math.PI / 2; // Fleeing East across the river!
          actors.king.setState('flee', { enrage: false });
        }
        if (actors.hero) {
          actors.hero.object3D.position.set(92, getWalkHeight(92, 0), 0);
          actors.hero.object3D.rotation.y = Math.PI / 2;
          actors.hero.setState('victory');
        }
        // Spawn King Kaunda's tumbled golden crown rolling onto the muddy Eastern River Bank!
        droppedCrown = createDroppedCrownMesh(THREE);
        droppedCrown.position.set(105.5, getWalkHeight(105.5, 1.4) + 0.14, 1.4);
        droppedCrown.rotation.set(0.55, 0.8, 0.9);
        scene.add(droppedCrown);
        audio.sfx?.('kingRout');
        audio.sfx?.('crowdCheer');
      }

      ui.showHUD(false);
      ui.setLetterbox(true, () => skip());
      if (spec.music) audio.playMusic(spec.music, { fade: 1.0 });
      if (spec.grade) fx.setGrade?.(spec.grade);

      const finish = () => {
        if (!active || active.finished) return;
        active.finished = true;
        active = null;
        audio.stopVoice();
        ui.hideSubtitle();
        ui.setLetterbox(false);
        camera.fov = 58;
        camera.updateProjectionMatrix();
        if (name !== 'victory') cleanupDroppedCrown();
        resolve();
      };

      active = {
        name,
        spec,
        shots,
        actors,
        elapsed: 0,
        finished: false,
        finish,
        update(dt) {
          if (this.finished) return;
          this.elapsed += dt;
          const t = this.elapsed;
          const prog = Math.min(1, t / spec.duration);

          // Time of day progression
          world.setTimeOfDay(
            spec.timeOfDayStart + (spec.timeOfDayEnd - spec.timeOfDayStart) * prog
          );

          // Banner
          if (spec.banner && !bannerFired && t >= spec.banner.at) {
            bannerFired = true;
            ui.showBanner(spec.banner.title, spec.banner.subtitle, spec.banner.duration);
          }

          // Voiceover beats & subtitles
          for (const b of spec.beats) {
            if (!firedBeats.has(b.lineId) && t >= b.at) {
              firedBeats.add(b.lineId);
              const line = LINES[b.lineId];
              if (line) {
                ui.showSubtitle(line.displaySpeaker, line.text, line.duration + 0.6);
                audio.playVoice(b.lineId);
              }
            }
          }

          // Victory choreography: King Kaunda & his fleeing warriors splashing across the Eastern River Bank!
          if (name === 'victory') {
            if (actors.king) {
              const kx = 102 + Math.min(36, t * 3.1);
              const ky = Math.max(WATER_LEVEL - 0.15, getWalkHeight(kx, 0));
              actors.king.object3D.position.set(kx, ky, Math.sin(t * 2.2) * 1.4);
              actors.king.object3D.rotation.y = Math.PI / 2;
              actors.king.update(dt);
              // Splash VFX & water SFX as King Kaunda wades frantically through the Eastern River (x ∈ [102, 124])!
              splashTimer -= dt;
              if (kx > 101 && kx < 125 && splashTimer <= 0) {
                splashTimer = 0.42;
                audio.sfx?.('waterSplash', { position: actors.king.object3D.position, volume: 0.9 });
                fx.spawn?.('dustPoof', actors.king.object3D.position.clone().add(new THREE.Vector3(0, 0.3, 0)), { scale: 1.3 });
              }
            }
            if (actors.fleeingEnemies) {
              actors.fleeingEnemies.forEach((e, idx) => {
                const ex = 100 + Math.min(40, t * (3.4 + (idx % 3) * 0.45));
                const ez = (idx - (actors.fleeingEnemies.length - 1) * 0.5) * 3.6;
                const ey = Math.max(WATER_LEVEL - 0.15, getWalkHeight(ex, ez));
                e.object3D.position.set(ex, ey, ez);
                e.object3D.rotation.y = Math.PI / 2;
                e.update(dt);
              });
            }
            if (actors.allies) {
              actors.allies.forEach((a, idx) => {
                const ax = 86 - (idx % 3) * 2.5;
                const az = (idx - (actors.allies.length - 1) * 0.5) * 2.6;
                a.object3D.position.set(ax, getWalkHeight(ax, az) + Math.abs(Math.sin(t * 6.5 + idx)) * 0.32, az);
                a.object3D.rotation.y = Math.PI / 2;
                a.update(dt);
              });
            }
            if (droppedCrown && t < 3.5) {
              droppedCrown.rotation.z += dt * 1.6 * Math.max(0, 1 - t / 3.5);
            }
            if (t > 14.5 && Math.random() < dt * 2.5) {
              fx.spawn?.('goldBurst', new THREE.Vector3(92 + (Math.random() - 0.5) * 14, 4 + Math.random() * 4, (Math.random() - 0.5) * 14));
            }
          } else {
            // Update hero & king animations in non-victory cinematics
            actors.hero?.update(dt);
            actors.king?.update(dt);
          }

          // Camera Shot Interpolation
          let acc = 0;
          let shot = shots[shots.length - 1];
          let localT = 1;
          for (const s of shots) {
            if (t <= acc + s.duration) {
              shot = s;
              localT = smoothstep((t - acc) / Math.max(0.01, s.duration));
              break;
            }
            acc += s.duration;
          }
          tmpPos.copy(shot.from).lerp(shot.to, localT);
          tmpLook.copy(shot.lookFrom).lerp(shot.lookTo, localT);
          camera.position.copy(tmpPos);
          camera.lookAt(tmpLook);
          if (shot.fov && Math.abs(camera.fov - shot.fov) > 0.2) {
            camera.fov = shot.fov;
            camera.updateProjectionMatrix();
          }

          if (t >= spec.duration) {
            this.finish();
          }
        },
      };
    });
  }

  function skip() {
    if (active) active.finish();
  }

  function update(dt) {
    if (active) active.update(dt);
  }

  return {
    play,
    skip,
    update,
    cleanupDroppedCrown,
    get isPlaying() {
      return Boolean(active && !active.finished);
    },
  };
}
