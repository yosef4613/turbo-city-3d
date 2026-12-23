// ציור ואווירה — שומר על הצינור החדש (r4-fast2x): אם הוא לא עובד בכרטיס הזה, עוברים לצינור הישן (post.js) ולא נשארים במסך שחור.
// (בעבר: מלבן שחור על רוב המסך רק עם postfx ורק בכרטיס אמיתי — בענן זה לא נראה.)
// התמונה המוצגת מוקטנת ל-16×16 (העתקה בכרטיס) ונקראת בלי להמתין: מאגר PBO וגדר (fence), והתשובה נבדקת בפריימים הבאים.
//  · כמעט הכול שחור (97%) — או שחור במקום שבו הסצנה עצמה מוארת (רבע מהתמונה: מלבן שחור) — שלוש בדיקות ברצף → תקלה.
//  · בדיקה בפריימים הראשונים, ואחר כך כל ~5–10 שנ'; אחרי בדיקה חשודה — מיד שוב.
const N = 16, FIRST = [2, 6, 12, 30], EVERY = 300, BAD = 3;

export function createPipeGuard(renderer) {
  const gl = renderer.getContext();
  let fb = null, tex = null, pbo = null, wait = null, frame = 0, bad = 0, next = 0, checks = 0;
  const buf = new Uint8Array(N * N * 4 * 2);
  function init() {
    fb = gl.createFramebuffer(); tex = gl.createRenderbuffer(); pbo = gl.createBuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, tex); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, N, N * 2); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, tex);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, buf.length, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  function ask(post) {
    if (!fb) init();
    const [w, h] = post.size(), src = post.composer.inputBuffer, P = renderer.properties.get(src);
    renderer.state.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, 0, 0, N, N, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    if (P.__webglFramebuffer) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.__webglFramebuffer); gl.blitFramebuffer(0, 0, w, h, 0, N, N, N * 2, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, buf.length, gl.STREAM_READ); // חוצץ טרי
    gl.readPixels(0, 0, N, N * 2, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    wait = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    restore();
  }
  // three זוכר איזה מאגר מחובר — מחברים בחזרה בעצמנו, ומנקים רק את הזיכרון הזה (לא resetState: הוא מבטל את העומק ההפוך)
  function restore() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); renderer.setRenderTarget(null); }
  function read() {
    if (gl.getSyncParameter(wait, gl.SYNC_STATUS) !== gl.SIGNALED) return null;
    gl.deleteSync(wait); wait = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    let black = 0, lost = 0;
    for (let i = 0, j = N * N * 4; i < N * N * 4; i += 4, j += 4) {
      if (buf[i] > 1 || buf[i + 1] > 1 || buf[i + 2] > 1) continue;
      black++;
      if (buf[j] > 8 || buf[j + 1] > 8 || buf[j + 2] > 8) lost++;
    }
    checks++;
    return { black: black / (N * N), lost: lost / (N * N) };
  }
  return {
    reset() { frame = 0; bad = 0; next = 0; if (wait) { gl.deleteSync(wait); wait = null; } },
    lost() { fb = tex = pbo = wait = null; frame = 0; bad = 0; next = 0; }, // הקשר חדש
    // אחרי הציור של כל פריים. מחזיר סיבה — כשצריך לעבור לצינור הישן
    after(post) {
      frame++;
      if (wait) {
        const r = read();
        if (!r) return null;
        if (r.black >= 0.97 || r.lost >= 0.25) {
          if (++bad >= BAD) return r.lost >= 0.25 ? `שחור ב-${Math.round(r.lost * 100)}% מהתמונה, והסצנה מוארת` : 'התמונה שחורה';
          next = frame + 3;
        } else { bad = 0; next = FIRST.find((f) => f > frame) || frame + EVERY; }
        return null;
      }
      if (!next) next = FIRST[0];
      if (frame >= next && !gl.isContextLost()) ask(post);
      return null;
    },
    checks: () => checks,
    dispose() { if (fb) { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(tex); gl.deleteBuffer(pbo); } if (wait) gl.deleteSync(wait); fb = wait = null; },
  };
}
