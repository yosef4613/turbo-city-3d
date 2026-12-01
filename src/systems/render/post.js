// ציור ואווירה — עיבוד אחרי הציור (postprocessing 6.39): MSAA במאגר HDR (HalfFloat), זוהר (bloom, mipmap blur),
// מיפוי צבעים (ACES — PLAN 15.2; AgX כחלופה), ויגנט עדין (0.25). בלי SMAA (MSAA במקומו), בלי עיוות כרומטי.
// אם משהו נכשל — null, והציור ממשיך ישירות (טון ACES של three).
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';

export const POST_Q = {
  high: { msaa: 4, bloom: true, levels: 7 },
  medium: { msaa: 2, bloom: true, levels: 5 },
  low: { msaa: 0, bloom: false, levels: 4 },
};

export function createPost({ renderer, scene, camera, level = 'high', tone = 'aces' }) {
  const q = POST_Q[level] || POST_Q.high;
  const gl = renderer.getContext();
  const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: Math.min(q.msaa, maxSamples),
  });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.35, intensity: 0.4, radius: 0.72, levels: q.levels });
  const toneMap = new ToneMappingEffect({ mode: tone === 'agx' ? ToneMappingMode.AGX : ToneMappingMode.ACES_FILMIC });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.25 });
  const effects = q.bloom ? [bloom, toneMap, vignette] : [toneMap, vignette];
  const pass = new EffectPass(camera, ...effects);
  composer.addPass(pass);
  return {
    composer,
    bloom: q.bloom ? bloom : null,
    level,
    setSize(w, h) { composer.setSize(w, h); },
    setBloom(intensity) { if (q.bloom) bloom.intensity = intensity; },
    render(dt) { composer.render(dt); },
    dispose() { composer.dispose(); },
  };
}
