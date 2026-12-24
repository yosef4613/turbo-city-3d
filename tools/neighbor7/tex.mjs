// בית השכן (גרסה 7) — הטקסטורות של הפנים: כל טקסטורה שבשימוש היא שכבה של 256×256 באטלס אחד (WebP), שנשמר מקודד כטקסט (n7_tex.nv).
import path from 'node:path';
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export function createLayers(src, texDir, sharp, S = 256) {
  const ids = [];
  return {
    ids,
    use(t) { let i = ids.indexOf(t); if (i < 0) { ids.push(t); i = ids.length - 1; } return i + 1; }, // 0 — בלי טקסטורה (לבן)
    avg() { return [[1, 1, 1], ...ids.map((t) => src.man.texs[t].a.slice(0, 3).map(lin))]; },
    async atlas(cols = 8, quality = 82) {
      const rows = Math.ceil(ids.length / cols), L = [];
      for (let i = 0; i < ids.length; i++) L.push({ input: await sharp(path.join(texDir, ids[i] + '.webp')).ensureAlpha().resize(S, S, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer(), left: (i % cols) * S, top: Math.floor(i / cols) * S });
      const img = sharp({ create: { width: cols * S, height: rows * S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(L);
      return { n: ids.length, cols, S, webp: await sharp(await img.png().toBuffer()).webp({ quality, alphaQuality: 80, effort: 6, smartSubsample: true }).toBuffer() };
    },
  };
}
