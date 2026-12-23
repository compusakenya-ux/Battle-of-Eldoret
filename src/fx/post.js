// Cinematic post-processing pipeline using three/examples/jsm.
// Chain (high):   RenderPass -> BokehPass (cinematics only) -> UnrealBloomPass -> OutputPass -> CinematicGradePass -> SMAAPass
// Chain (medium): RenderPass -> UnrealBloomPass -> OutputPass -> CinematicGradePass -> FXAA
// Path  (low):    Plain renderer.render(scene, camera) for iPad / iGPU 60 fps (zero extra render targets).

import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

export const GRADE_PRESETS = {
  dusk: {
    shadowTint: [0.94, 0.92, 1.09],
    midTint: [1.02, 1.00, 0.97],
    highlightTint: [1.08, 0.99, 0.89],
    contrast: 1.06,
    saturation: 1.13,
    exposure: 1.02,
    vignette: 0.28,
    grain: 0.016,
    bloomStrength: 0.34,
    bloomThreshold: 0.88,
    bloomRadius: 0.42,
  },
  night: {
    shadowTint: [0.85, 0.92, 1.16],
    midTint: [0.99, 0.97, 1.01],
    highlightTint: [1.14, 0.95, 0.82],
    contrast: 1.11,
    saturation: 1.14,
    exposure: 1.00,
    vignette: 0.38,
    grain: 0.026,
    bloomStrength: 0.44,
    bloomThreshold: 0.90,
    bloomRadius: 0.46,
  },
  boss: {
    // Dramatic dark charcoal-indigo shadows with a subtle cool-teal hint + fiery amber-gold highlights
    // (leaves vivid emerald glow localized to King-Kaunda's enraged face spotlight)
    shadowTint: [0.91, 0.98, 1.03],
    midTint: [1.01, 0.97, 0.96],
    highlightTint: [1.15, 0.94, 0.80],
    contrast: 1.14,
    saturation: 1.16,
    exposure: 1.01,
    vignette: 0.44,
    grain: 0.030,
    bloomStrength: 0.48,
    bloomThreshold: 0.88,
    bloomRadius: 0.48,
  },
  sunrise: {
    shadowTint: [0.97, 0.98, 1.07],
    midTint: [1.04, 1.01, 0.96],
    highlightTint: [1.11, 1.03, 0.88],
    contrast: 1.05,
    saturation: 1.18,
    exposure: 1.05,
    vignette: 0.22,
    grain: 0.014,
    bloomStrength: 0.36,
    bloomThreshold: 0.88,
    bloomRadius: 0.44,
  },
};

const CINEMATIC_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uShadowTint: { value: null },
    uMidTint: { value: null },
    uHighlightTint: { value: null },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.12 },
    uExposure: { value: 1.02 },
    uVignette: { value: 0.30 },
    uGrain: { value: 0.018 },
    uAberration: { value: 0.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uMidTint;
    uniform vec3 uHighlightTint;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uExposure;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    uniform float uTime;

    varying vec2 vUv;

    // Fast stateless film grain hash
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist2 = dot(centered, centered);

      vec3 col;
      if (uAberration > 0.0001) {
        // Radial chromatic aberration pulse (stronger near screen edges)
        vec2 shift = centered * uAberration * (0.35 + 1.8 * dist2);
        float r = texture2D(tDiffuse, clamp(vUv + shift, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, clamp(vUv - shift, 0.001, 0.999)).b;
        col = vec3(r, g, b);
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // 3-way stylized color grading (shadows / midtones / highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shW = pow(clamp(1.0 - luma, 0.0, 1.0), 2.0);
      float hiW = pow(clamp(luma, 0.0, 1.0), 2.0);
      float midW = clamp(1.0 - shW - hiW, 0.0, 1.0);
      vec3 gradeTint = uShadowTint * shW + uMidTint * midW + uHighlightTint * hiW;
      col *= gradeTint;

      // Exposure & cinema contrast
      col *= uExposure;
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, 0.0);

      // Vibrance / saturation
      float luma2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma2), col, uSaturation);

      // Organic tinted cinema vignette
      float vig = smoothstep(0.18, 0.85, dist2 * 2.15);
      vec3 vigColor = uShadowTint * 0.04;
      col = mix(col, vigColor, vig * uVignette);

      // Subtle celluloid film grain (strongest in midtones)
      if (uGrain > 0.0005) {
        float n = hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5;
        float midMask = 1.0 - abs(luma2 * 2.0 - 1.0) * 0.5;
        col += n * uGrain * midMask;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createPostPipeline(THREE, { renderer, scene, camera, quality = 'high' }) {
  let currentQuality = quality;
  let composer = null;
  let renderPass = null;
  let bokehPass = null;
  let bloomPass = null;
  let outputPass = null;
  let gradePass = null;
  let aaPass = null;

  let dofEnabled = false;
  let dofParams = { focus: 22.0, aperture: 0.00015, maxblur: 0.008 };

  // Smoothly interpolated grade state (starts on dusk)
  let currentGradeName = 'dusk';
  let targetPreset = GRADE_PRESETS.dusk;
  const cur = {
    shR: targetPreset.shadowTint[0], shG: targetPreset.shadowTint[1], shB: targetPreset.shadowTint[2],
    mdR: targetPreset.midTint[0], mdG: targetPreset.midTint[1], mdB: targetPreset.midTint[2],
    hiR: targetPreset.highlightTint[0], hiG: targetPreset.highlightTint[1], hiB: targetPreset.highlightTint[2],
    contrast: targetPreset.contrast,
    saturation: targetPreset.saturation,
    exposure: targetPreset.exposure,
    vignette: targetPreset.vignette,
    grain: targetPreset.grain,
    bloomStrength: targetPreset.bloomStrength,
    bloomThreshold: targetPreset.bloomThreshold,
    bloomRadius: targetPreset.bloomRadius,
  };

  // Chromatic aberration pulse state
  let abAmount = 0;
  let abDecayRate = 4.5;
  let timeClock = 0;

  const _size = new THREE.Vector2();

  function disposeComposer() {
    if (!composer) return;
    if (bokehPass) {
      bokehPass.renderTargetDepth?.dispose();
      bokehPass.materialDepth?.dispose();
      bokehPass.materialBokeh?.dispose();
      bokehPass.fsQuad?.dispose();
    }
    if (bloomPass) bloomPass.dispose();
    if (outputPass) outputPass.dispose();
    if (gradePass) gradePass.dispose();
    if (aaPass) aaPass.dispose();
    composer.dispose();
    composer = null;
    renderPass = null;
    bokehPass = null;
    bloomPass = null;
    outputPass = null;
    gradePass = null;
    aaPass = null;
  }

  function buildComposer() {
    disposeComposer();
    if (currentQuality === 'low') return;

    renderer.getSize(_size);
    const w = Math.max(2, Math.floor(_size.x));
    const h = Math.max(2, Math.floor(_size.y));
    const dpr = renderer.getPixelRatio();

    composer = new EffectComposer(renderer);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);

    // 1. Scene render into HDR HalfFloat target
    renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // 2. Optional Bokeh DOF (cinematics ONLY — disabled by default during gameplay!)
    if (currentQuality === 'high') {
      bokehPass = new BokehPass(scene, camera, dofParams);
      bokehPass.enabled = dofEnabled;
      composer.addPass(bokehPass);
    }

    // 3. UnrealBloom tuned for neon matatus, fire, embers, gold flashes, king weak points
    const bloomRes = new THREE.Vector2(
      Math.max(2, Math.floor(w * (currentQuality === 'high' ? 0.5 : 0.35))),
      Math.max(2, Math.floor(h * (currentQuality === 'high' ? 0.5 : 0.35)))
    );
    bloomPass = new UnrealBloomPass(
      bloomRes,
      cur.bloomStrength,
      cur.bloomRadius,
      cur.bloomThreshold
    );
    composer.addPass(bloomPass);

    // 4. Tone mapping + sRGB conversion matching renderer settings
    outputPass = new OutputPass();
    composer.addPass(outputPass);

    // 5. Custom cinematic color grade + vignette + film grain + chromatic aberration pulse
    gradePass = new ShaderPass(CINEMATIC_GRADE_SHADER);
    gradePass.uniforms.uShadowTint.value = new THREE.Vector3(cur.shR, cur.shG, cur.shB);
    gradePass.uniforms.uMidTint.value = new THREE.Vector3(cur.mdR, cur.mdG, cur.mdB);
    gradePass.uniforms.uHighlightTint.value = new THREE.Vector3(cur.hiR, cur.hiG, cur.hiB);
    composer.addPass(gradePass);

    // 6. Antialiasing (SMAA on high, FXAA on medium)
    if (currentQuality === 'high') {
      aaPass = new SMAAPass(Math.max(2, Math.floor(w * dpr)), Math.max(2, Math.floor(h * dpr)));
      composer.addPass(aaPass);
    } else {
      aaPass = new ShaderPass(FXAAShader);
      aaPass.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
      composer.addPass(aaPass);
    }

    syncUniforms();
  }

  function syncUniforms() {
    if (bloomPass) {
      bloomPass.strength = cur.bloomStrength;
      bloomPass.threshold = cur.bloomThreshold;
      bloomPass.radius = cur.bloomRadius;
    }
    if (gradePass) {
      const u = gradePass.uniforms;
      u.uShadowTint.value.set(cur.shR, cur.shG, cur.shB);
      u.uMidTint.value.set(cur.mdR, cur.mdG, cur.mdB);
      u.uHighlightTint.value.set(cur.hiR, cur.hiG, cur.hiB);
      u.uContrast.value = cur.contrast;
      u.uSaturation.value = cur.saturation;
      u.uExposure.value = cur.exposure;
      u.uVignette.value = cur.vignette;
      u.uGrain.value = cur.grain;
      u.uAberration.value = abAmount;
      u.uTime.value = timeClock;
    }
  }

  function setGrade(name, instant = false) {
    const preset = GRADE_PRESETS[name] || GRADE_PRESETS.dusk;
    currentGradeName = GRADE_PRESETS[name] ? name : 'dusk';
    targetPreset = preset;

    if (instant) {
      cur.shR = preset.shadowTint[0]; cur.shG = preset.shadowTint[1]; cur.shB = preset.shadowTint[2];
      cur.mdR = preset.midTint[0]; cur.mdG = preset.midTint[1]; cur.mdB = preset.midTint[2];
      cur.hiR = preset.highlightTint[0]; cur.hiG = preset.highlightTint[1]; cur.hiB = preset.highlightTint[2];
      cur.contrast = preset.contrast;
      cur.saturation = preset.saturation;
      cur.exposure = preset.exposure;
      cur.vignette = preset.vignette;
      cur.grain = preset.grain;
      cur.bloomStrength = preset.bloomStrength;
      cur.bloomThreshold = preset.bloomThreshold;
      cur.bloomRadius = preset.bloomRadius;
      syncUniforms();
    }
  }

  function setDOF(opts) {
    if (!opts) {
      dofEnabled = false;
      if (bokehPass) bokehPass.enabled = false;
      return;
    }
    dofEnabled = true;
    dofParams.focus = opts.focus != null ? opts.focus : 22.0;
    dofParams.aperture = opts.aperture != null ? opts.aperture : 0.00018;
    dofParams.maxblur = opts.maxblur != null ? opts.maxblur : 0.009;

    if (bokehPass) {
      bokehPass.enabled = true;
      bokehPass.uniforms.focus.value = dofParams.focus;
      bokehPass.uniforms.aperture.value = dofParams.aperture;
      bokehPass.uniforms.maxblur.value = dofParams.maxblur;
      bokehPass.uniforms.aspect.value = camera.aspect || 1.77;
      bokehPass.uniforms.nearClip.value = camera.near;
      bokehPass.uniforms.farClip.value = camera.far;
    }
  }

  function pulseAberration(amount = 0.012, seconds = 0.28) {
    const clamped = Math.max(0, Math.min(0.04, amount));
    abAmount = Math.max(abAmount, clamped);
    const dur = Math.max(0.06, seconds || 0.28);
    abDecayRate = Math.max(abAmount / dur, 0.01);
  }

  function update(dt) {
    const step = Math.min(dt, 0.1);
    timeClock += step;

    // Smoothly blend active grade toward target preset (~0.9s transition)
    const k = Math.min(1.0, step * 2.6);
    const p = targetPreset;
    cur.shR = lerp(cur.shR, p.shadowTint[0], k);
    cur.shG = lerp(cur.shG, p.shadowTint[1], k);
    cur.shB = lerp(cur.shB, p.shadowTint[2], k);
    cur.mdR = lerp(cur.mdR, p.midTint[0], k);
    cur.mdG = lerp(cur.mdG, p.midTint[1], k);
    cur.mdB = lerp(cur.mdB, p.midTint[2], k);
    cur.hiR = lerp(cur.hiR, p.highlightTint[0], k);
    cur.hiG = lerp(cur.hiG, p.highlightTint[1], k);
    cur.hiB = lerp(cur.hiB, p.highlightTint[2], k);

    cur.contrast = lerp(cur.contrast, p.contrast, k);
    cur.saturation = lerp(cur.saturation, p.saturation, k);
    cur.exposure = lerp(cur.exposure, p.exposure, k);
    cur.vignette = lerp(cur.vignette, p.vignette, k);
    cur.grain = lerp(cur.grain, p.grain, k);
    cur.bloomStrength = lerp(cur.bloomStrength, p.bloomStrength, k);
    cur.bloomThreshold = lerp(cur.bloomThreshold, p.bloomThreshold, k);
    cur.bloomRadius = lerp(cur.bloomRadius, p.bloomRadius, k);

    if (abAmount > 0) {
      abAmount = Math.max(0, abAmount - abDecayRate * step);
    }

    syncUniforms();
  }

  function render(dt) {
    if (currentQuality === 'low' || !composer) {
      renderer.render(scene, camera);
      return;
    }
    if (bokehPass && bokehPass.enabled) {
      bokehPass.uniforms.aspect.value = camera.aspect || 1.77;
      bokehPass.uniforms.nearClip.value = camera.near;
      bokehPass.uniforms.farClip.value = camera.far;
    }
    composer.render(dt);
  }

  function resize(w, h) {
    if (!composer) return;
    const width = Math.max(2, Math.floor(w));
    const height = Math.max(2, Math.floor(h));
    const dpr = renderer.getPixelRatio();
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    if (aaPass && aaPass.uniforms && aaPass.uniforms.resolution) {
      aaPass.uniforms.resolution.value.set(1 / (width * dpr), 1 / (height * dpr));
    }
    if (bokehPass) {
      bokehPass.uniforms.aspect.value = width / height;
    }
  }

  function setQuality(q) {
    const next = q === 'low' || q === 'medium' || q === 'high' ? q : 'high';
    if (next === currentQuality && (next === 'low' || composer)) return;
    currentQuality = next;
    buildComposer();
  }

  // Initial build
  buildComposer();

  return {
    render,
    update,
    resize,
    setGrade,
    setDOF,
    pulseAberration,
    setQuality,
    get grade() {
      return currentGradeName;
    },
    get quality() {
      return currentQuality;
    },
    get dofEnabled() {
      return dofEnabled && currentQuality === 'high';
    },
    dispose: disposeComposer,
  };
}
