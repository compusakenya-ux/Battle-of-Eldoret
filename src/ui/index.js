// Battle of Eldoret: No Turning Back — Complete UI, Title Screen, War HUD, Score Popups & Modals

import { createLogoMarkup } from './logo.js';

const LOADING_TIPS = [
  'Press [Q] to blow the Kudu War Horn and command your Zulu Impi: CHARGE, BULL’S HORNS FLANK, or SHIELD WALL.',
  'Hold Left Mouse to draw Zambawi’s recurve bow to full tension for POWER SHOTS (×1.5 damage & score).',
  'Press [E] or [F] to strike with Zambawi’s short stabbing Iklwa Spear when King Kaunda’s warriors close in!',
  'Aim for heads or King Kaunda’s glowing golden crown & scepter for BULLSEYE critical hits (×2).',
  'Drive King Kaunda from the Western Crossing through the Homesteads and Royal Kraal across the Eastern River Bank!',
  'Use round thatched huts, cattle kraal fences, and timber barns as cover against enemy spears and arrows.',
];

const STYLES = `
.e-ui { position:fixed; inset:0; pointer-events:none; font-family:'Plus Jakarta Sans',system-ui,sans-serif; color:#f7e9cc; }
.e-ui button { font-family:'Chakra Petch',sans-serif; cursor:pointer; }

/* Loading */
.e-loading { position:fixed; inset:0; z-index:90; display:flex; align-items:center; justify-content:center;
  background:radial-gradient(ellipse at 50% 35%, #34180d 0%, #120805 78%); pointer-events:auto; transition:opacity .45s ease; }
.e-loading.is-hidden { opacity:0; pointer-events:none; }
.e-loading-card { width:min(540px,90vw); padding:32px 34px; border-radius:16px;
  background:rgba(18,10,7,0.92); border:1.5px solid rgba(246,196,69,0.42);
  box-shadow:0 24px 64px rgba(0,0,0,0.75); text-align:center; }
.e-loading-title { font-family:'Cinzel',serif; font-size:32px; font-weight:900; letter-spacing:4px; margin:0; color:#ffe28a; }
.e-loading-sub { font-family:'Chakra Petch',sans-serif; font-size:13px; letter-spacing:3px; color:#d4a36a; margin:6px 0 22px; }
.e-loading-track { height:10px; border-radius:99px; background:rgba(255,255,255,0.1); overflow:hidden; border:1px solid rgba(246,196,69,0.3); }
.e-loading-fill { height:100%; width:0%; background:linear-gradient(90deg,#b94012,#f6c445,#fff3b0); transition:width .18s ease; }
.e-loading-meta { display:flex; justify-content:space-between; font-size:12px; color:#d8b888; margin-top:8px; font-family:'Chakra Petch',sans-serif; }
.e-loading-tip { margin-top:18px; font-size:13px; color:#ecd6b0; line-height:1.45; min-height:38px; opacity:0.9; }

/* Title Screen */
.e-title { position:fixed; inset:0; z-index:70; opacity:0; pointer-events:none; transition:opacity .5s ease; overflow:hidden; }
.e-title.is-visible { opacity:1; pointer-events:auto; }
.e-title-bg-wrap { position:absolute; inset:-14px; background:#140b06; }
.e-title-bg { width:100%; height:100%; object-fit:cover; object-position:center 30%; filter:contrast(1.04) saturate(1.08); }
.e-title-scrim { position:absolute; inset:0;
  background:linear-gradient(180deg, rgba(16,8,5,0.52) 0%, rgba(16,8,5,0.12) 42%, rgba(14,7,4,0.82) 100%),
             radial-gradient(ellipse at 24% 28%, rgba(18,9,5,0.58) 0%, transparent 56%); }
.e-title-embers { position:absolute; inset:0; pointer-events:none; }
.e-title-content { position:relative; z-index:2; height:100%; display:flex; flex-direction:column; justify-content:space-between; padding:26px 42px 26px; box-sizing:border-box; }
.e-title-hero { max-width:560px; }
.e-title-tagline { margin-top:6px; font-family:'Chakra Petch',sans-serif; font-size:11.5px; letter-spacing:2.4px; white-space:nowrap; text-transform:uppercase; color:#ffe7b0; text-shadow:0 2px 10px rgba(0,0,0,0.9); }
.e-title-bottom { display:flex; flex-direction:column; align-items:center; gap:14px; }
.e-title-menu { display:flex; gap:14px; padding:12px 16px; border-radius:16px; background:rgba(16,9,6,0.78);
  border:1.5px solid rgba(246,196,69,0.45); backdrop-filter:blur(8px); box-shadow:0 16px 42px rgba(0,0,0,0.65); }
.e-btn { padding:13px 30px; border-radius:10px; border:1.5px solid rgba(246,196,69,0.4);
  background:rgba(28,16,10,0.88); color:#fae5b4; font-size:16px; font-weight:700; letter-spacing:2.5px; transition:all .16s ease; }
.e-btn:hover { background:rgba(62,32,14,0.95); border-color:#ffe082; transform:translateY(-2px); }
.e-btn-primary { background:linear-gradient(180deg,#ffe07a 0%,#e59c1a 60%,#b8620c 100%); color:#1a0a04;
  border-color:#fff3b8; box-shadow:0 6px 24px rgba(242,162,32,0.45); min-width:168px; }
.e-btn-primary:hover { filter:brightness(1.08); transform:translateY(-2px); }
.e-title-footer { width:100%; display:flex; justify-content:space-between; align-items:center; font-family:'Chakra Petch',sans-serif; font-size:12px; letter-spacing:2px; color:#e5c58d; }
.e-pills { display:flex; gap:10px; flex-wrap:wrap; }
.e-pill { padding:5px 12px; border-radius:999px; background:rgba(18,10,7,0.78); border:1px solid rgba(246,196,69,0.34); }

/* Letterbox & Cinematics */
.e-letterbox-top, .e-letterbox-bot { position:fixed; left:0; right:0; height:0; background:#090504; z-index:45; transition:height .45s ease; }
.e-letterbox-top { top:0; } .e-letterbox-bot { bottom:0; }
.e-letterbox-on .e-letterbox-top, .e-letterbox-on .e-letterbox-bot { height:9.5vh; }
.e-skip-hint { position:fixed; top:18px; right:26px; z-index:55; padding:7px 14px; border-radius:8px;
  background:rgba(16,9,6,0.82); border:1px solid rgba(246,196,69,0.45); font-family:'Chakra Petch',sans-serif;
  font-size:12px; letter-spacing:2px; color:#ffe292; opacity:0; pointer-events:none; transition:opacity .25s ease; }
.e-skip-hint.is-visible { opacity:1; pointer-events:auto; cursor:pointer; }

/* Banner & Subtitles */
.e-banner { position:fixed; top:27%; left:50%; transform:translate(-50%,-16px); z-index:52; text-align:center;
  padding:16px 40px; border-radius:12px; background:linear-gradient(90deg,transparent,rgba(20,9,6,0.88) 18%,rgba(20,9,6,0.88) 82%,transparent);
  border-top:1.5px solid rgba(246,196,69,0.55); border-bottom:1.5px solid rgba(246,196,69,0.55);
  opacity:0; transition:all .35s ease; pointer-events:none; }
.e-banner.is-visible { opacity:1; transform:translate(-50%,0); }
.e-banner-title { font-family:'Cinzel',serif; font-size:clamp(24px,3.2vw,42px); font-weight:900; letter-spacing:5px; color:#ffe38c; text-shadow:0 4px 18px rgba(0,0,0,0.9); }
.e-banner-sub { font-family:'Chakra Petch',sans-serif; font-size:14px; letter-spacing:3.5px; color:#f2c994; margin-top:4px; text-transform:uppercase; }

.e-subtitle { position:fixed; bottom:11.5vh; left:50%; transform:translateX(-50%); z-index:54;
  max-width:min(760px,88vw); padding:11px 22px; border-radius:10px;
  background:rgba(12,7,5,0.86); border:1px solid rgba(246,196,69,0.36); text-align:center;
  opacity:0; transition:opacity .22s ease; pointer-events:none; }
.e-subtitle.is-visible { opacity:1; }
.e-subtitle-spk { font-family:'Chakra Petch',sans-serif; font-size:12px; font-weight:700; letter-spacing:2.5px; color:#f6c445; margin-bottom:3px; }
.e-subtitle-txt { font-size:16px; line-height:1.42; color:#fff5df; text-shadow:0 1px 4px #000; }

/* HUD */
.e-hud { position:fixed; inset:0; z-index:30; opacity:0; transition:opacity .35s ease; pointer-events:none; }
.e-hud.is-visible { opacity:1; }
.e-hud-top { position:absolute; top:16px; left:22px; right:22px; display:flex; justify-content:space-between; align-items:flex-start; gap:16px; }
.e-panel { padding:10px 16px; border-radius:12px; background:rgba(16,9,6,0.78); border:1px solid rgba(246,196,69,0.36); backdrop-filter:blur(6px); }
.e-act-name { font-family:'Cinzel',serif; font-size:14px; font-weight:900; letter-spacing:2px; color:#ffe082; }
.e-obj-txt { font-size:13px; color:#f4dec0; margin-top:3px; }

/* Valley War Progress Map Strip (West River -> Homesteads -> Royal Kraal -> East River) */
.e-warmap { min-width:320px; text-align:center; }
.e-warmap-labels { display:flex; justify-content:space-between; font-family:'Chakra Petch',sans-serif; font-size:10px; letter-spacing:1.2px; color:#d4b37e; margin-bottom:5px; }
.e-warmap-track { position:relative; height:8px; border-radius:99px; background:rgba(255,255,255,0.12); overflow:hidden; }
.e-warmap-fill { height:100%; width:15%; background:linear-gradient(90deg,#38bdf8,#f59e0b,#ef4444); transition:width .35s ease; }
.e-armies { display:flex; justify-content:space-between; margin-top:6px; font-family:'Chakra Petch',sans-serif; font-size:12px; font-weight:700; }
.e-ally-cnt { color:#86efac; }
.e-enemy-cnt { color:#fca5a5; }

.e-score-box { text-align:right; min-width:155px; }
.e-score-val { font-family:'Chakra Petch',sans-serif; font-size:26px; font-weight:700; color:#ffe082; line-height:1; }
.e-score-meta { font-family:'Chakra Petch',sans-serif; font-size:12px; color:#f2c994; margin-top:4px; }

/* Boss Health Bar */
.e-boss-bar { position:absolute; top:96px; left:50%; transform:translateX(-50%); width:min(540px,78vw);
  padding:10px 16px; border-radius:12px; background:rgba(24,8,8,0.86); border:1.5px solid rgba(246,196,69,0.62);
  opacity:0; transition:opacity .3s ease; }
.e-boss-bar.is-visible { opacity:1; }
.e-boss-head { display:flex; justify-content:space-between; font-family:'Cinzel',serif; font-size:14px; font-weight:900; letter-spacing:2.5px; color:#ffdf82; margin-bottom:6px; }
.e-boss-track { height:12px; border-radius:99px; background:rgba(255,255,255,0.14); overflow:hidden; }
.e-boss-fill { height:100%; width:100%; background:linear-gradient(90deg,#991b1b,#dc2626,#f59e0b); transition:width .15s ease; }

/* Bottom HUD: Health + Zulu Impi Formation + Controls strip */
.e-hud-bot { position:absolute; bottom:18px; left:22px; right:22px; display:flex; justify-content:space-between; align-items:flex-end; gap:16px; }
.e-hp-box { width:260px; }
.e-hp-lbl { display:flex; justify-content:space-between; font-family:'Chakra Petch',sans-serif; font-size:12px; font-weight:700; letter-spacing:1.5px; color:#ffe5a8; margin-bottom:5px; }
.e-hp-track { height:12px; border-radius:99px; background:rgba(255,255,255,0.14); overflow:hidden; border:1px solid rgba(255,255,255,0.18); }
.e-hp-fill { height:100%; width:100%; background:linear-gradient(90deg,#16a34a,#84cc16); transition:width .16s ease; }
.e-hp-fill.is-low { background:linear-gradient(90deg,#b91c1c,#f97316); }

.e-cmd-box { display:flex; gap:10px; align-items:center; }
.e-cmd-pill { padding:8px 14px; border-radius:10px; background:rgba(16,9,6,0.82); border:1.5px solid rgba(246,196,69,0.5);
  font-family:'Chakra Petch',sans-serif; font-size:12px; letter-spacing:1.4px; color:#ffe28a; }
.e-cmd-pill strong { color:#fff; }

/* Crosshair */
.e-xhair { position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); z-index:32; pointer-events:none; opacity:0; transition:opacity .2s ease; }
.e-xhair.is-visible { opacity:1; }
.e-xhair-dot { position:absolute; left:50%; top:50%; width:5px; height:5px; border-radius:50%; background:#fff7d6; transform:translate(-50%,-50%); box-shadow:0 0 6px #000; }
.e-xhair.on-target .e-xhair-dot { background:#ff6b35; width:7px; height:7px; }

/* Damage Flash & Hint */
.e-dmg { position:fixed; inset:0; z-index:40; pointer-events:none; opacity:0;
  background:radial-gradient(ellipse at center, transparent 48%, rgba(210,32,24,0.68) 100%); transition:opacity .12s ease; }
.e-dmg.is-on { opacity:1; }
.e-hint { position:fixed; bottom:92px; left:50%; transform:translateX(-50%); z-index:36;
  padding:8px 18px; border-radius:999px; background:rgba(18,10,6,0.86); border:1px solid rgba(246,196,69,0.45);
  font-family:'Chakra Petch',sans-serif; font-size:13px; letter-spacing:1.4px; color:#ffe6a0; opacity:0; transition:opacity .25s ease; }
.e-hint.is-visible { opacity:1; }

/* Floating Score Popups */
.e-pop { position:fixed; z-index:38; pointer-events:none; font-family:'Chakra Petch',sans-serif; font-weight:700; text-align:center;
  text-shadow:0 2px 10px rgba(0,0,0,0.95); animation:ePopUp .95s ease-out forwards; }
@keyframes ePopUp {
  0% { opacity:0; transform:translate(-50%, 6px) scale(0.75); }
  20% { opacity:1; transform:translate(-50%, -10px) scale(1.1); }
  100% { opacity:0; transform:translate(-50%, -56px) scale(0.95); }
}

/* Modals (Pause / Settings / Controls / Results) */
.e-modal-wrap { position:fixed; inset:0; z-index:80; display:none; align-items:center; justify-content:center;
  background:rgba(10,5,3,0.78); backdrop-filter:blur(8px); pointer-events:auto; }
.e-modal-wrap.is-open { display:flex; }
.e-modal { width:min(540px,92vw); padding:28px 32px; border-radius:16px; background:rgba(20,11,7,0.96);
  border:1.5px solid rgba(246,196,69,0.5); box-shadow:0 24px 64px rgba(0,0,0,0.85); text-align:center; }
.e-modal h2 { font-family:'Cinzel',serif; margin:0 0 8px; font-size:28px; letter-spacing:4px; color:#ffe082; }
.e-modal-sub { font-family:'Chakra Petch',sans-serif; font-size:13px; letter-spacing:2px; color:#d8b582; margin-bottom:20px; }
.e-modal-actions { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:22px; }
.e-stat-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; text-align:left; margin:16px 0; }
.e-stat { padding:10px 14px; border-radius:10px; background:rgba(255,255,255,0.05); border:1px solid rgba(246,196,69,0.2); }
.e-stat-k { font-family:'Chakra Petch',sans-serif; font-size:11px; letter-spacing:1.5px; color:#caa676; }
.e-stat-v { font-family:'Chakra Petch',sans-serif; font-size:20px; font-weight:700; color:#fff2cc; margin-top:2px; }
.e-stars { font-size:32px; letter-spacing:6px; color:#f6c445; margin:8px 0; }
.e-ctrl-list { text-align:left; font-size:14px; line-height:1.75; color:#f2dfc0; margin:14px 0; }
.e-ctrl-list kbd { display:inline-block; padding:2px 8px; border-radius:6px; background:rgba(246,196,69,0.18);
  border:1px solid rgba(246,196,69,0.5); font-family:'Chakra Petch',sans-serif; font-size:12px; color:#ffe598; margin-right:6px; }
.e-row { display:flex; justify-content:space-between; align-items:center; margin:12px 0; font-size:14px; }
.e-row input[type=range] { width:180px; accent-color:#f6c445; }
.e-row select { padding:6px 12px; border-radius:8px; background:#1c100a; color:#ffe8b3; border:1px solid rgba(246,196,69,0.45); }
`;

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createUI(rootEl, { isTouch = false, onSettingsChange, initialSettings } = {}) {
  if (!document.getElementById('eldoret-ui-styles')) {
    const st = document.createElement('style');
    st.id = 'eldoret-ui-styles';
    st.textContent = STYLES;
    document.head.appendChild(st);
  }

  const root = document.createElement('div');
  root.className = 'e-ui';
  rootEl.appendChild(root);

  // Loading Screen
  const loadingEl = document.createElement('div');
  loadingEl.className = 'e-loading';
  loadingEl.innerHTML = `
    <div class="e-loading-card">
      <h1 class="e-loading-title">BATTLE OF ELDORET</h1>
      <div class="e-loading-sub">NO TURNING BACK • 1900 SAVANNAH WAR</div>
      <div class="e-loading-track"><div class="e-loading-fill"></div></div>
      <div class="e-loading-meta"><span data-stage>PREPARING ELDORET VALLEY</span><span data-pct>0%</span></div>
      <div class="e-loading-tip">${LOADING_TIPS[0]}</div>
    </div>
  `;
  root.appendChild(loadingEl);
  const loadFill = loadingEl.querySelector('.e-loading-fill');
  const loadPct = loadingEl.querySelector('[data-pct]');
  const loadStage = loadingEl.querySelector('[data-stage]');
  const loadTip = loadingEl.querySelector('.e-loading-tip');

  // Title Screen
  const titleEl = document.createElement('div');
  titleEl.className = 'e-title';
  titleEl.innerHTML = `
    <div class="e-title-bg-wrap">
      <img class="e-title-bg" src="./ui/key_art.jpg" alt="Zambawi and his warriors facing King Kaunda in 1900 Eldoret"/>
    </div>
    <div class="e-title-scrim"></div>
    <canvas class="e-title-embers"></canvas>
    <div class="e-title-content">
      <div class="e-title-hero">
        ${createLogoMarkup()}
        <div class="e-title-tagline">1900 Kingdom of Eldoret • Two Rivers • Zulu War Drums</div>
      </div>
      <div class="e-title-bottom">
        <div class="e-title-menu">
          <button type="button" class="e-btn e-btn-primary" data-act="play">PLAY</button>
          <button type="button" class="e-btn" data-act="settings">SETTINGS</button>
          <button type="button" class="e-btn" data-act="controls">CONTROLS</button>
        </div>
        <div class="e-title-footer">
          <div class="e-pills">
            <span class="e-pill">ZAMBAWI &amp; IMPI vs KING KAUNDA</span>
            <span class="e-pill">${isTouch ? 'TOUCH READY' : 'PC DESKTOP • KB/M READY'}</span>
          </div>
          <span>ELDORET 1900 EDITION</span>
        </div>
      </div>
    </div>
  `;
  root.appendChild(titleEl);

  // Title ambient rising fire embers
  const emberCanvas = titleEl.querySelector('.e-title-embers');
  const ectx = emberCanvas.getContext('2d');
  let embers = [];
  let emberRaf = 0;
  function startEmbers() {
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    emberCanvas.width = w; emberCanvas.height = h;
    embers = Array.from({ length: 46 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1.2 + Math.random() * 2.8, vx: -14 - Math.random() * 24, vy: -22 - Math.random() * 42,
      a: 0.3 + Math.random() * 0.7, gold: Math.random() > 0.35,
    }));
    const tick = () => {
      if (!titleEl.classList.contains('is-visible')) { emberRaf = 0; return; }
      ectx.clearRect(0, 0, emberCanvas.width, emberCanvas.height);
      for (const e of embers) {
        e.x += e.vx * 0.016; e.y += e.vy * 0.016;
        if (e.y < -10) { e.y = emberCanvas.height + 10; e.x = Math.random() * emberCanvas.width; }
        if (e.x < -10) e.x = emberCanvas.width + 10;
        ectx.fillStyle = e.gold ? `rgba(255,205,92,${e.a})` : `rgba(255,105,40,${e.a})`;
        ectx.beginPath(); ectx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ectx.fill();
      }
      emberRaf = requestAnimationFrame(tick);
    };
    if (!emberRaf) emberRaf = requestAnimationFrame(tick);
  }

  // Letterbox, Skip, Banner, Subtitle
  const lbTop = document.createElement('div'); lbTop.className = 'e-letterbox-top';
  const lbBot = document.createElement('div'); lbBot.className = 'e-letterbox-bot';
  const skipEl = document.createElement('div'); skipEl.className = 'e-skip-hint'; skipEl.textContent = 'PRESS [SPACE] TO SKIP';
  const bannerEl = document.createElement('div'); bannerEl.className = 'e-banner';
  bannerEl.innerHTML = `<div class="e-banner-title"></div><div class="e-banner-sub"></div>`;
  const subEl = document.createElement('div'); subEl.className = 'e-subtitle';
  subEl.innerHTML = `<div class="e-subtitle-spk"></div><div class="e-subtitle-txt"></div>`;
  const dmgEl = document.createElement('div'); dmgEl.className = 'e-dmg';
  const hintEl = document.createElement('div'); hintEl.className = 'e-hint';
  root.append(lbTop, lbBot, skipEl, bannerEl, subEl, dmgEl, hintEl);

  // HUD
  const hudEl = document.createElement('div');
  hudEl.className = 'e-hud';
  hudEl.innerHTML = `
    <div class="e-hud-top">
      <div class="e-panel" style="max-width:340px;">
        <div class="e-act-name" data-act>ACT I — WESTERN CROSSING</div>
        <div class="e-obj-txt" data-obj>Cross the Western River with your Impi</div>
      </div>
      <div class="e-panel e-warmap">
        <div class="e-warmap-labels"><span>W. RIVER</span><span>HOMESTEADS</span><span>ROYAL KRAAL</span><span>E. RIVER</span></div>
        <div class="e-warmap-track"><div class="e-warmap-fill" data-mapfill></div></div>
        <div class="e-armies">
          <span class="e-ally-cnt" data-allies>IMPI: 10</span>
          <span style="color:#ffe292" data-timer>00:00</span>
          <span class="e-enemy-cnt" data-enemies>KAUNDA: 12</span>
        </div>
      </div>
      <div class="e-panel e-score-box">
        <div class="e-score-val" data-score>0</div>
        <div class="e-score-meta" data-combo>COMBO ×1.0</div>
      </div>
    </div>

    <div class="e-boss-bar" data-boss>
      <div class="e-boss-head"><span data-bossname>KING KAUNDA — TYRANT OF ELDORET</span><span data-bosspct>100%</span></div>
      <div class="e-boss-track"><div class="e-boss-fill" data-bossfill></div></div>
    </div>

    <div class="e-hud-bot">
      <div class="e-panel e-hp-box">
        <div class="e-hp-lbl"><span>ZAMBAWI</span><span data-hptxt>100 / 100</span></div>
        <div class="e-hp-track"><div class="e-hp-fill" data-hpfill></div></div>
      </div>
      <div class="e-cmd-box">
        <div class="e-cmd-pill">[Q] WAR HORN: <strong data-order>CHARGE</strong></div>
        <div class="e-cmd-pill">[LMB] BOW • [E] IKLWA SPEAR • [SHIFT] DODGE</div>
      </div>
    </div>
  `;
  root.appendChild(hudEl);

  // Crosshair SVG
  const XH_R = 24;
  const XH_C = 2 * Math.PI * XH_R;
  const xhEl = document.createElement('div');
  xhEl.className = 'e-xhair';
  xhEl.innerHTML = `
    <svg width="64" height="64" viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="${XH_R}" fill="none" stroke="rgba(255,245,214,0.28)" stroke-width="2.5"/>
      <circle data-ring cx="32" cy="32" r="${XH_R}" fill="none" stroke="#f6c445" stroke-width="3.5"
              stroke-dasharray="${XH_C}" stroke-dashoffset="${XH_C}" transform="rotate(-90 32 32)"/>
    </svg>
    <div class="e-xhair-dot"></div>
  `;
  root.appendChild(xhEl);
  const xhRing = xhEl.querySelector('[data-ring]');

  // Modal Container
  const modalWrap = document.createElement('div');
  modalWrap.className = 'e-modal-wrap';
  const modalCard = document.createElement('div');
  modalCard.className = 'e-modal';
  modalWrap.appendChild(modalCard);
  root.appendChild(modalWrap);

  // Wire title callbacks
  let titleCbs = {};
  let skipCb = null;
  skipEl.addEventListener('click', () => skipCb?.());

  function openControlsModal() {
    modalCard.innerHTML = `
      <h2>WAR CONTROLS</h2>
      <div class="e-modal-sub">BATTLE OF ELDORET — NO TURNING BACK</div>
      <div class="e-ctrl-list">
        <div><kbd>W A S D</kbd> Move Zambawi across the savannah &amp; rivers</div>
        <div><kbd>MOUSE</kbd> Aim camera (click canvas to lock pointer)</div>
        <div><kbd>HOLD LMB</kbd> Draw recurve bow &amp; release to loose arrow</div>
        <div><kbd>HOLD RMB</kbd> Eagle-eye aim zoom</div>
        <div><kbd>E</kbd> or <kbd>F</kbd> <strong>Iklwa Spear</strong> close-quarters melee lunge</div>
        <div><kbd>Q</kbd> <strong>Kudu War Horn</strong> — cycle Impi tactic (Charge / Bull’s Horns / Shield Wall)</div>
        <div><kbd>SPACE</kbd> Jump &nbsp;|&nbsp; <kbd>SHIFT</kbd> Dodge Roll &nbsp;|&nbsp; <kbd>F11</kbd> Fullscreen &nbsp;|&nbsp; <kbd>ESC</kbd> Pause</div>
      </div>
      <div class="e-modal-actions"><button class="e-btn e-btn-primary" data-close>CLOSE</button></div>
    `;
    modalWrap.classList.add('is-open');
    modalCard.querySelector('[data-close]').onclick = () => modalWrap.classList.remove('is-open');
  }

  function openSettingsModal(curSettings) {
    const s = { ...(curSettings || initialSettings || { quality: 'high', master: 0.92, music: 0.74, sfx: 0.92, sensitivity: 1.0 }) };
    modalCard.innerHTML = `
      <h2>SETTINGS</h2>
      <div class="e-modal-sub">AUDIO &amp; GRAPHICS</div>
      <div class="e-row"><span>Graphics Quality</span>
        <select data-k="quality">
          <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low</option>
          <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Medium</option>
          <option value="high" ${s.quality === 'high' ? 'selected' : ''}>High</option>
        </select>
      </div>
      <div class="e-row"><span>Master Volume</span><input type="range" min="0" max="1" step="0.05" value="${s.master}" data-k="master"/></div>
      <div class="e-row"><span>War Drums &amp; Chants</span><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"/></div>
      <div class="e-row"><span>Combat SFX &amp; Voices</span><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx"/></div>
      <div class="e-row"><span>Mouse Sensitivity</span><input type="range" min="0.4" max="2.0" step="0.1" value="${s.sensitivity}" data-k="sensitivity"/></div>
      <div class="e-modal-actions"><button class="e-btn e-btn-primary" data-save>DONE</button></div>
    `;
    modalWrap.classList.add('is-open');
    modalCard.querySelectorAll('[data-k]').forEach((el) => {
      el.addEventListener('input', () => {
        const k = el.dataset.k;
        s[k] = k === 'quality' ? el.value : parseFloat(el.value);
        onSettingsChange?.(s);
      });
    });
    modalCard.querySelector('[data-save]').onclick = () => {
      onSettingsChange?.(s);
      modalWrap.classList.remove('is-open');
    };
  }

  titleEl.querySelector('[data-act="play"]').onclick = () => titleCbs.onPlay?.();
  titleEl.querySelector('[data-act="settings"]').onclick = () => openSettingsModal(titleCbs.getSettings?.());
  titleEl.querySelector('[data-act="controls"]').onclick = () => openControlsModal();

  let bannerTimer = 0, subTimer = 0, hintTimer = 0, dmgTimer = 0;

  return {
    showLoading(p, stageText) {
      const pct = Math.round(Math.max(0, Math.min(1, p)) * 100);
      loadFill.style.width = `${pct}%`;
      loadPct.textContent = `${pct}%`;
      if (stageText) loadStage.textContent = stageText;
      loadTip.textContent = LOADING_TIPS[Math.floor((pct / 100) * (LOADING_TIPS.length - 1))];
      if (p >= 1) {
        setTimeout(() => loadingEl.classList.add('is-hidden'), 260);
      } else {
        loadingEl.classList.remove('is-hidden');
      }
    },

    showTitle(cbs = {}) {
      titleCbs = cbs;
      modalWrap.classList.remove('is-open');
      hudEl.classList.remove('is-visible');
      xhEl.classList.remove('is-visible');
      titleEl.classList.add('is-visible');
      startEmbers();
    },

    hideTitle() {
      titleEl.classList.remove('is-visible');
    },

    showHUD(on) {
      hudEl.classList.toggle('is-visible', Boolean(on));
      xhEl.classList.toggle('is-visible', Boolean(on));
    },

    updateHUD({
      health = 100, maxHealth = 100, score = 0, combo = 0, multiplier = 1,
      actTitle = '', objective = '', progress = 0.1,
      alliesAlive = 0, enemiesAlive = 0, order = 'CHARGE', timer = 0,
      bossHealth = null, bossMaxHealth = 100, bossName = '',
    }) {
      hudEl.querySelector('[data-act]').textContent = actTitle;
      hudEl.querySelector('[data-obj]').textContent = objective;
      hudEl.querySelector('[data-mapfill]').style.width = `${Math.round(Math.max(4, Math.min(100, progress * 100)))}%`;
      hudEl.querySelector('[data-allies]').textContent = `IMPI: ${alliesAlive}`;
      hudEl.querySelector('[data-enemies]').textContent = `KAUNDA: ${enemiesAlive}`;
      hudEl.querySelector('[data-timer]').textContent = formatClock(timer);
      hudEl.querySelector('[data-score]').textContent = Math.round(score).toLocaleString();
      hudEl.querySelector('[data-combo]').textContent = combo > 1 ? `COMBO ×${multiplier.toFixed(1)} (${combo})` : 'NO TURNING BACK';
      hudEl.querySelector('[data-order]').textContent = order;

      const hpPct = Math.max(0, Math.min(100, (health / Math.max(1, maxHealth)) * 100));
      const hpFill = hudEl.querySelector('[data-hpfill]');
      hpFill.style.width = `${hpPct}%`;
      hpFill.classList.toggle('is-low', hpPct < 35);
      hudEl.querySelector('[data-hptxt]').textContent = `${Math.ceil(health)} / ${maxHealth}`;

      const bossEl = hudEl.querySelector('[data-boss]');
      if (bossHealth !== null && bossHealth > 0) {
        bossEl.classList.add('is-visible');
        const bp = Math.max(0, Math.min(100, (bossHealth / Math.max(1, bossMaxHealth)) * 100));
        hudEl.querySelector('[data-bossfill]').style.width = `${bp}%`;
        hudEl.querySelector('[data-bosspct]').textContent = `${Math.ceil(bp)}%`;
        if (bossName) hudEl.querySelector('[data-bossname]').textContent = bossName;
      } else {
        bossEl.classList.remove('is-visible');
      }
    },

    setCrosshair({ charge = 0, onTarget = false }) {
      const c = Math.max(0, Math.min(1, charge));
      xhRing.setAttribute('stroke-dashoffset', String(XH_C * (1 - c)));
      xhEl.classList.toggle('on-target', Boolean(onTarget));
    },

    popScore({ points = 100, rating = 'GREAT', label = '', screenX, screenY }) {
      const el = document.createElement('div');
      el.className = 'e-pop';
      el.style.left = `${screenX ?? window.innerWidth * 0.5}px`;
      el.style.top = `${screenY ?? window.innerHeight * 0.44}px`;
      const color = rating === 'LEGENDARY' ? '#ffe066' : rating === 'PERFECT' ? '#ff9f43' : '#fff3d1';
      el.innerHTML = `<div style="font-size:20px;color:${color}">+${points}</div>${label ? `<div style="font-size:12px;letter-spacing:2px;color:#fff">${label}</div>` : ''}`;
      root.appendChild(el);
      setTimeout(() => el.remove(), 960);
    },

    showBanner(title, subtitle = '', seconds = 3.5) {
      bannerEl.querySelector('.e-banner-title').textContent = title;
      bannerEl.querySelector('.e-banner-sub').textContent = subtitle;
      bannerEl.classList.add('is-visible');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => bannerEl.classList.remove('is-visible'), seconds * 1000);
    },

    showSubtitle(speaker, text, seconds = 4.5) {
      subEl.querySelector('.e-subtitle-spk').textContent = speaker;
      subEl.querySelector('.e-subtitle-txt').textContent = text;
      subEl.classList.add('is-visible');
      clearTimeout(subTimer);
      subTimer = setTimeout(() => subEl.classList.remove('is-visible'), seconds * 1000);
    },

    hideSubtitle() {
      clearTimeout(subTimer);
      subEl.classList.remove('is-visible');
    },

    setLetterbox(on, onSkip = null) {
      root.classList.toggle('e-letterbox-on', Boolean(on));
      skipCb = onSkip;
      skipEl.classList.toggle('is-visible', Boolean(on && onSkip));
    },

    damageFlash() {
      dmgEl.classList.add('is-on');
      clearTimeout(dmgTimer);
      dmgTimer = setTimeout(() => dmgEl.classList.remove('is-on'), 180);
    },

    hint(text, seconds = 3.5) {
      hintEl.textContent = text;
      hintEl.classList.add('is-visible');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => hintEl.classList.remove('is-visible'), seconds * 1000);
    },

    showPause({ onResume, onRestart, onSettings, onMenu }) {
      modalCard.innerHTML = `
        <h2>PAUSED</h2>
        <div class="e-modal-sub">BATTLE OF ELDORET — NO TURNING BACK</div>
        <div class="e-modal-actions" style="flex-direction:column;">
          <button class="e-btn e-btn-primary" data-a="resume">RESUME BATTLE</button>
          <button class="e-btn" data-a="restart">RESTART ACT</button>
          <button class="e-btn" data-a="settings">SETTINGS</button>
          <button class="e-btn" data-a="controls">CONTROLS</button>
          <button class="e-btn" data-a="menu">MAIN MENU</button>
        </div>
      `;
      modalWrap.classList.add('is-open');
      modalCard.querySelector('[data-a="resume"]').onclick = () => { modalWrap.classList.remove('is-open'); onResume?.(); };
      modalCard.querySelector('[data-a="restart"]').onclick = () => { modalWrap.classList.remove('is-open'); onRestart?.(); };
      modalCard.querySelector('[data-a="settings"]').onclick = () => openSettingsModal(onSettings?.());
      modalCard.querySelector('[data-a="controls"]').onclick = () => openControlsModal();
      modalCard.querySelector('[data-a="menu"]').onclick = () => { modalWrap.classList.remove('is-open'); onMenu?.(); };
    },

    hidePause() {
      modalWrap.classList.remove('is-open');
    },

    showResults(stats, { onRetry, onMenu }) {
      const stars = '★'.repeat(stats.stars || 3) + '☆'.repeat(5 - (stats.stars || 3));
      modalCard.innerHTML = `
        <h2>${stats.victory ? 'ELDORET LIBERATED!' : 'FALLEN IN BATTLE'}</h2>
        <div class="e-modal-sub">${stats.victory ? 'KING KAUNDA DRIVEN ACROSS THE EASTERN RIVER BANK' : 'RISE AGAIN — NO TURNING BACK'}</div>
        <div class="e-stars">${stars} &nbsp; <span style="font-size:22px;color:#fff">[GRADE ${stats.grade || 'A'}]</span></div>
        <div class="e-stat-grid">
          <div class="e-stat"><div class="e-stat-k">WAR SCORE</div><div class="e-stat-v">${Math.round(stats.score || 0).toLocaleString()}</div></div>
          <div class="e-stat"><div class="e-stat-k">BATTLE DURATION</div><div class="e-stat-v">${formatClock(stats.timeSec || 0)}</div></div>
          <div class="e-stat"><div class="e-stat-k">ARCHERY ACCURACY</div><div class="e-stat-v">${Math.round((stats.accuracy || 0) * 100)}%</div></div>
          <div class="e-stat"><div class="e-stat-k">BULLSEYES / SPEAR KILLS</div><div class="e-stat-v">${stats.bullseyes || 0} / ${stats.meleeKills || 0}</div></div>
        </div>
        <div class="e-modal-actions">
          <button class="e-btn e-btn-primary" data-a="retry">${stats.victory ? 'PLAY AGAIN' : 'RETRY CHECKPOINT'}</button>
          <button class="e-btn" data-a="menu">TITLE SCREEN</button>
        </div>
      `;
      modalWrap.classList.add('is-open');
      modalCard.querySelector('[data-a="retry"]').onclick = () => { modalWrap.classList.remove('is-open'); onRetry?.(); };
      modalCard.querySelector('[data-a="menu"]').onclick = () => { modalWrap.classList.remove('is-open'); onMenu?.(); };
    },
  };
}
