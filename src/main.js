// Battle of Eldoret: No Turning Back — Entry Point
import { GameEngine } from './game/engine.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');
const fpsEl = document.getElementById('fps-overlay');

const engine = new GameEngine({ canvas, uiRoot, fpsEl });
engine.boot().catch((err) => {
  console.error('[Battle of Eldoret] Boot failed:', err);
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
