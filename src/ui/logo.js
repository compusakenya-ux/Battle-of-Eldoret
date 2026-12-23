// Battle of Eldoret: No Turning Back — Chiseled Gold & Zulu Shield SVG Emblem

export function createLogoMarkup() {
  return `
  <svg class="e-logo-svg" viewBox="0 0 680 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Battle of Eldoret: No Turning Back" style="width:100%;height:auto;display:block;overflow:visible;">
    <defs>
      <linearGradient id="eGoldMain" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fffbe6"/>
        <stop offset="28%" stop-color="#ffe07a"/>
        <stop offset="58%" stop-color="#f2b229"/>
        <stop offset="86%" stop-color="#b9630c"/>
        <stop offset="100%" stop-color="#6b2e04"/>
      </linearGradient>
      <linearGradient id="eGoldRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff4c2"/>
        <stop offset="50%" stop-color="#f6c445"/>
        <stop offset="100%" stop-color="#d97706"/>
      </linearGradient>
      <linearGradient id="eCrimson" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#5c0b16"/>
        <stop offset="25%" stop-color="#a81624"/>
        <stop offset="50%" stop-color="#cc2233"/>
        <stop offset="75%" stop-color="#a81624"/>
        <stop offset="100%" stop-color="#5c0b16"/>
      </linearGradient>
      <filter id="eDrop" x="-15%" y="-20%" width="130%" height="150%">
        <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#090404" flood-opacity="0.92"/>
        <feDropShadow dx="0" dy="0" stdDeviation="10" flood-color="#ff9824" flood-opacity="0.34"/>
      </filter>
    </defs>

    <!-- Stylized Nguni Shield & Crossed Iklwa Spears Crest -->
    <g opacity="0.94" filter="url(#eDrop)">
      <ellipse cx="340" cy="108" rx="76" ry="96" fill="rgba(22,12,8,0.68)" stroke="url(#eGoldRim)" stroke-width="2.4"/>
      <polygon points="340,16 374,48 340,80 306,48" fill="url(#eCrimson)" stroke="#ffe694" stroke-width="2"/>
      <polygon points="340,30 353,48 340,66 327,48" fill="url(#eGoldRim)" stroke="#1b0a0d" stroke-width="1.4"/>
      <g stroke="#ffe694" stroke-width="2.4" stroke-linecap="round">
        <line x1="28" y1="64" x2="218" y2="64"/>
        <polygon points="16,64 40,56 34,64 40,72" fill="url(#eGoldRim)" stroke="none"/>
        <line x1="462" y1="64" x2="652" y2="64"/>
        <polygon points="664,64 640,56 646,64 640,72" fill="url(#eGoldRim)" stroke="none"/>
      </g>
    </g>

    <!-- "BATTLE OF" Upper Banner -->
    <g filter="url(#eDrop)">
      <text x="340" y="74" text-anchor="middle"
            font-family="'Cinzel', Georgia, serif" font-weight="900" font-size="28" letter-spacing="11"
            fill="#fff4cf" stroke="#1b0a0d" stroke-width="4.5" paint-order="stroke fill">
        BATTLE OF
      </text>
    </g>

    <!-- "ELDORET" Monumental Chiseled Gold Wordmark -->
    <g filter="url(#eDrop)">
      <text x="340" y="160" text-anchor="middle"
            font-family="'Cinzel', Georgia, serif" font-weight="900" font-size="104" letter-spacing="7"
            fill="#19080c" stroke="#19080c" stroke-width="14" stroke-linejoin="round"
            transform="translate(0, 6)">
        ELDORET
      </text>
      <text x="340" y="160" text-anchor="middle"
            font-family="'Cinzel', Georgia, serif" font-weight="900" font-size="104" letter-spacing="7"
            fill="url(#eGoldMain)" stroke="#7c111d" stroke-width="7" stroke-linejoin="round" paint-order="stroke fill">
        ELDORET
      </text>
      <text x="340" y="160" text-anchor="middle"
            font-family="'Cinzel', Georgia, serif" font-weight="900" font-size="104" letter-spacing="7"
            fill="url(#eGoldMain)" stroke="#fff7d1" stroke-width="1.4" paint-order="stroke fill">
        ELDORET
      </text>
    </g>

    <!-- Subtitle Ribbon: "NO TURNING BACK" -->
    <g filter="url(#eDrop)">
      <path d="M 96 184 L 584 184 L 560 222 L 120 222 Z" fill="url(#eCrimson)" stroke="url(#eGoldRim)" stroke-width="2.2"/>
      <polygon points="134,196 146,203 134,210 138,203" fill="#ffe694"/>
      <polygon points="546,196 534,203 546,210 542,203" fill="#ffe694"/>
      <text x="340" y="211" text-anchor="middle"
            font-family="'Cinzel', Georgia, serif" font-weight="700" font-size="22" letter-spacing="8"
            fill="#fff4cf" stroke="#22090c" stroke-width="2.6" paint-order="stroke fill">
        NO TURNING BACK
      </text>
    </g>
  </svg>`;
}
