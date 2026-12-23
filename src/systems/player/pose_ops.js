// פעולות על תנוחה שלמה — כל שדה כתוב במפורש. לולאה עם p[key] מקצה מספר בזיכרון בכל קריאה (‎~5 ק"ב למיזוג אחד), וזה GC בכל פריים;
// כתיבה מפורשת — אפס הקצאות. שדה חדש בתנוחה: מוסיפים ל-newPose ולכל הפעולות כאן (tests/player/gait_check.mjs בודק שהכול תואם).
export function newPose() {
  return {
    hx: 0, hy: 0, hz: 0, hp: 0, hyaw: 0, hr: 0, sp: 0, sy: 0, sr: 0, cp: 0, cy: 0, cr: 0,
    np: 0, ny: 0, nr: 0, hdp: 0, hdy: 0, hdr: 0, lx: 0, ly: 0, lz: 0, lp: 0, lyaw: 0, rx: 0,
    ry: 0, rz: 0, rp: 0, ryaw: 0, kneeL: 0, kneeR: 0, aLsp: 0, aLab: 0, aLtw: 0, aLel: 0, aLft: 0, aLhp: 0,
    aLhr: 0, aLhy: 0, aRsp: 0, aRab: 0, aRtw: 0, aRel: 0, aRft: 0, aRhp: 0, aRhr: 0, aRhy: 0, ikLw: 0, ikLx: 0,
    ikLy: 0, ikLz: 0, ikRw: 0, ikRx: 0, ikRy: 0, ikRz: 0, elbL: 0, elbR: 0, hLw: 0, hLfx: 0, hLfy: 0, hLfz: 0,
    hLnx: 0, hLny: 0, hLnz: 0, hRw: 0, hRfx: 0, hRfy: 0, hRfz: 0, hRnx: 0, hRny: 0, hRnz: 0, fLc: 0, fLt: 0,
    fLp: 0, fRc: 0, fRt: 0, fRp: 0, gzy: 0, gzp: 0, brw: 0, mth: 0, blk: 0,
  };
}
export const POSE_KEYS = Object.keys(newPose());
export function copyPose(o, a) {
  o.hx = a.hx; o.hy = a.hy; o.hz = a.hz; o.hp = a.hp; o.hyaw = a.hyaw; o.hr = a.hr;
  o.sp = a.sp; o.sy = a.sy; o.sr = a.sr; o.cp = a.cp; o.cy = a.cy; o.cr = a.cr;
  o.np = a.np; o.ny = a.ny; o.nr = a.nr; o.hdp = a.hdp; o.hdy = a.hdy; o.hdr = a.hdr;
  o.lx = a.lx; o.ly = a.ly; o.lz = a.lz; o.lp = a.lp; o.lyaw = a.lyaw; o.rx = a.rx;
  o.ry = a.ry; o.rz = a.rz; o.rp = a.rp; o.ryaw = a.ryaw; o.kneeL = a.kneeL; o.kneeR = a.kneeR;
  o.aLsp = a.aLsp; o.aLab = a.aLab; o.aLtw = a.aLtw; o.aLel = a.aLel; o.aLft = a.aLft; o.aLhp = a.aLhp;
  o.aLhr = a.aLhr; o.aLhy = a.aLhy; o.aRsp = a.aRsp; o.aRab = a.aRab; o.aRtw = a.aRtw; o.aRel = a.aRel;
  o.aRft = a.aRft; o.aRhp = a.aRhp; o.aRhr = a.aRhr; o.aRhy = a.aRhy; o.ikLw = a.ikLw; o.ikLx = a.ikLx;
  o.ikLy = a.ikLy; o.ikLz = a.ikLz; o.ikRw = a.ikRw; o.ikRx = a.ikRx; o.ikRy = a.ikRy; o.ikRz = a.ikRz;
  o.elbL = a.elbL; o.elbR = a.elbR; o.hLw = a.hLw; o.hLfx = a.hLfx; o.hLfy = a.hLfy; o.hLfz = a.hLfz;
  o.hLnx = a.hLnx; o.hLny = a.hLny; o.hLnz = a.hLnz; o.hRw = a.hRw; o.hRfx = a.hRfx; o.hRfy = a.hRfy;
  o.hRfz = a.hRfz; o.hRnx = a.hRnx; o.hRny = a.hRny; o.hRnz = a.hRnz; o.fLc = a.fLc; o.fLt = a.fLt;
  o.fLp = a.fLp; o.fRc = a.fRc; o.fRt = a.fRt; o.fRp = a.fRp; o.gzy = a.gzy; o.gzp = a.gzp;
  o.brw = a.brw; o.mth = a.mth; o.blk = a.blk;
  return o;
}
// o = a + (b − a)·t
export function lerpPose(o, a, b, t) {
  o.hx = a.hx + (b.hx - a.hx) * t; o.hy = a.hy + (b.hy - a.hy) * t; o.hz = a.hz + (b.hz - a.hz) * t; o.hp = a.hp + (b.hp - a.hp) * t;
  o.hyaw = a.hyaw + (b.hyaw - a.hyaw) * t; o.hr = a.hr + (b.hr - a.hr) * t; o.sp = a.sp + (b.sp - a.sp) * t; o.sy = a.sy + (b.sy - a.sy) * t;
  o.sr = a.sr + (b.sr - a.sr) * t; o.cp = a.cp + (b.cp - a.cp) * t; o.cy = a.cy + (b.cy - a.cy) * t; o.cr = a.cr + (b.cr - a.cr) * t;
  o.np = a.np + (b.np - a.np) * t; o.ny = a.ny + (b.ny - a.ny) * t; o.nr = a.nr + (b.nr - a.nr) * t; o.hdp = a.hdp + (b.hdp - a.hdp) * t;
  o.hdy = a.hdy + (b.hdy - a.hdy) * t; o.hdr = a.hdr + (b.hdr - a.hdr) * t; o.lx = a.lx + (b.lx - a.lx) * t; o.ly = a.ly + (b.ly - a.ly) * t;
  o.lz = a.lz + (b.lz - a.lz) * t; o.lp = a.lp + (b.lp - a.lp) * t; o.lyaw = a.lyaw + (b.lyaw - a.lyaw) * t; o.rx = a.rx + (b.rx - a.rx) * t;
  o.ry = a.ry + (b.ry - a.ry) * t; o.rz = a.rz + (b.rz - a.rz) * t; o.rp = a.rp + (b.rp - a.rp) * t; o.ryaw = a.ryaw + (b.ryaw - a.ryaw) * t;
  o.kneeL = a.kneeL + (b.kneeL - a.kneeL) * t; o.kneeR = a.kneeR + (b.kneeR - a.kneeR) * t; o.aLsp = a.aLsp + (b.aLsp - a.aLsp) * t; o.aLab = a.aLab + (b.aLab - a.aLab) * t;
  o.aLtw = a.aLtw + (b.aLtw - a.aLtw) * t; o.aLel = a.aLel + (b.aLel - a.aLel) * t; o.aLft = a.aLft + (b.aLft - a.aLft) * t; o.aLhp = a.aLhp + (b.aLhp - a.aLhp) * t;
  o.aLhr = a.aLhr + (b.aLhr - a.aLhr) * t; o.aLhy = a.aLhy + (b.aLhy - a.aLhy) * t; o.aRsp = a.aRsp + (b.aRsp - a.aRsp) * t; o.aRab = a.aRab + (b.aRab - a.aRab) * t;
  o.aRtw = a.aRtw + (b.aRtw - a.aRtw) * t; o.aRel = a.aRel + (b.aRel - a.aRel) * t; o.aRft = a.aRft + (b.aRft - a.aRft) * t; o.aRhp = a.aRhp + (b.aRhp - a.aRhp) * t;
  o.aRhr = a.aRhr + (b.aRhr - a.aRhr) * t; o.aRhy = a.aRhy + (b.aRhy - a.aRhy) * t; o.ikLw = a.ikLw + (b.ikLw - a.ikLw) * t; o.ikLx = a.ikLx + (b.ikLx - a.ikLx) * t;
  o.ikLy = a.ikLy + (b.ikLy - a.ikLy) * t; o.ikLz = a.ikLz + (b.ikLz - a.ikLz) * t; o.ikRw = a.ikRw + (b.ikRw - a.ikRw) * t; o.ikRx = a.ikRx + (b.ikRx - a.ikRx) * t;
  o.ikRy = a.ikRy + (b.ikRy - a.ikRy) * t; o.ikRz = a.ikRz + (b.ikRz - a.ikRz) * t; o.elbL = a.elbL + (b.elbL - a.elbL) * t; o.elbR = a.elbR + (b.elbR - a.elbR) * t;
  o.hLw = a.hLw + (b.hLw - a.hLw) * t; o.hLfx = a.hLfx + (b.hLfx - a.hLfx) * t; o.hLfy = a.hLfy + (b.hLfy - a.hLfy) * t; o.hLfz = a.hLfz + (b.hLfz - a.hLfz) * t;
  o.hLnx = a.hLnx + (b.hLnx - a.hLnx) * t; o.hLny = a.hLny + (b.hLny - a.hLny) * t; o.hLnz = a.hLnz + (b.hLnz - a.hLnz) * t; o.hRw = a.hRw + (b.hRw - a.hRw) * t;
  o.hRfx = a.hRfx + (b.hRfx - a.hRfx) * t; o.hRfy = a.hRfy + (b.hRfy - a.hRfy) * t; o.hRfz = a.hRfz + (b.hRfz - a.hRfz) * t; o.hRnx = a.hRnx + (b.hRnx - a.hRnx) * t;
  o.hRny = a.hRny + (b.hRny - a.hRny) * t; o.hRnz = a.hRnz + (b.hRnz - a.hRnz) * t; o.fLc = a.fLc + (b.fLc - a.fLc) * t; o.fLt = a.fLt + (b.fLt - a.fLt) * t;
  o.fLp = a.fLp + (b.fLp - a.fLp) * t; o.fRc = a.fRc + (b.fRc - a.fRc) * t; o.fRt = a.fRt + (b.fRt - a.fRt) * t; o.fRp = a.fRp + (b.fRp - a.fRp) * t;
  o.gzy = a.gzy + (b.gzy - a.gzy) * t; o.gzp = a.gzp + (b.gzp - a.gzp) * t; o.brw = a.brw + (b.brw - a.brw) * t; o.mth = a.mth + (b.mth - a.mth) * t;
  o.blk = a.blk + (b.blk - a.blk) * t;
  return o;
}
// o = a − b
export function diffPose(o, a, b) {
  o.hx = a.hx - b.hx; o.hy = a.hy - b.hy; o.hz = a.hz - b.hz; o.hp = a.hp - b.hp; o.hyaw = a.hyaw - b.hyaw; o.hr = a.hr - b.hr;
  o.sp = a.sp - b.sp; o.sy = a.sy - b.sy; o.sr = a.sr - b.sr; o.cp = a.cp - b.cp; o.cy = a.cy - b.cy; o.cr = a.cr - b.cr;
  o.np = a.np - b.np; o.ny = a.ny - b.ny; o.nr = a.nr - b.nr; o.hdp = a.hdp - b.hdp; o.hdy = a.hdy - b.hdy; o.hdr = a.hdr - b.hdr;
  o.lx = a.lx - b.lx; o.ly = a.ly - b.ly; o.lz = a.lz - b.lz; o.lp = a.lp - b.lp; o.lyaw = a.lyaw - b.lyaw; o.rx = a.rx - b.rx;
  o.ry = a.ry - b.ry; o.rz = a.rz - b.rz; o.rp = a.rp - b.rp; o.ryaw = a.ryaw - b.ryaw; o.kneeL = a.kneeL - b.kneeL; o.kneeR = a.kneeR - b.kneeR;
  o.aLsp = a.aLsp - b.aLsp; o.aLab = a.aLab - b.aLab; o.aLtw = a.aLtw - b.aLtw; o.aLel = a.aLel - b.aLel; o.aLft = a.aLft - b.aLft; o.aLhp = a.aLhp - b.aLhp;
  o.aLhr = a.aLhr - b.aLhr; o.aLhy = a.aLhy - b.aLhy; o.aRsp = a.aRsp - b.aRsp; o.aRab = a.aRab - b.aRab; o.aRtw = a.aRtw - b.aRtw; o.aRel = a.aRel - b.aRel;
  o.aRft = a.aRft - b.aRft; o.aRhp = a.aRhp - b.aRhp; o.aRhr = a.aRhr - b.aRhr; o.aRhy = a.aRhy - b.aRhy; o.ikLw = a.ikLw - b.ikLw; o.ikLx = a.ikLx - b.ikLx;
  o.ikLy = a.ikLy - b.ikLy; o.ikLz = a.ikLz - b.ikLz; o.ikRw = a.ikRw - b.ikRw; o.ikRx = a.ikRx - b.ikRx; o.ikRy = a.ikRy - b.ikRy; o.ikRz = a.ikRz - b.ikRz;
  o.elbL = a.elbL - b.elbL; o.elbR = a.elbR - b.elbR; o.hLw = a.hLw - b.hLw; o.hLfx = a.hLfx - b.hLfx; o.hLfy = a.hLfy - b.hLfy; o.hLfz = a.hLfz - b.hLfz;
  o.hLnx = a.hLnx - b.hLnx; o.hLny = a.hLny - b.hLny; o.hLnz = a.hLnz - b.hLnz; o.hRw = a.hRw - b.hRw; o.hRfx = a.hRfx - b.hRfx; o.hRfy = a.hRfy - b.hRfy;
  o.hRfz = a.hRfz - b.hRfz; o.hRnx = a.hRnx - b.hRnx; o.hRny = a.hRny - b.hRny; o.hRnz = a.hRnz - b.hRnz; o.fLc = a.fLc - b.fLc; o.fLt = a.fLt - b.fLt;
  o.fLp = a.fLp - b.fLp; o.fRc = a.fRc - b.fRc; o.fRt = a.fRt - b.fRt; o.fRp = a.fRp - b.fRp; o.gzy = a.gzy - b.gzy; o.gzp = a.gzp - b.gzp;
  o.brw = a.brw - b.brw; o.mth = a.mth - b.mth; o.blk = a.blk - b.blk;
  return o;
}
// o += a·k
export function addPose(o, a, k) {
  o.hx += a.hx * k; o.hy += a.hy * k; o.hz += a.hz * k; o.hp += a.hp * k; o.hyaw += a.hyaw * k; o.hr += a.hr * k;
  o.sp += a.sp * k; o.sy += a.sy * k; o.sr += a.sr * k; o.cp += a.cp * k; o.cy += a.cy * k; o.cr += a.cr * k;
  o.np += a.np * k; o.ny += a.ny * k; o.nr += a.nr * k; o.hdp += a.hdp * k; o.hdy += a.hdy * k; o.hdr += a.hdr * k;
  o.lx += a.lx * k; o.ly += a.ly * k; o.lz += a.lz * k; o.lp += a.lp * k; o.lyaw += a.lyaw * k; o.rx += a.rx * k;
  o.ry += a.ry * k; o.rz += a.rz * k; o.rp += a.rp * k; o.ryaw += a.ryaw * k; o.kneeL += a.kneeL * k; o.kneeR += a.kneeR * k;
  o.aLsp += a.aLsp * k; o.aLab += a.aLab * k; o.aLtw += a.aLtw * k; o.aLel += a.aLel * k; o.aLft += a.aLft * k; o.aLhp += a.aLhp * k;
  o.aLhr += a.aLhr * k; o.aLhy += a.aLhy * k; o.aRsp += a.aRsp * k; o.aRab += a.aRab * k; o.aRtw += a.aRtw * k; o.aRel += a.aRel * k;
  o.aRft += a.aRft * k; o.aRhp += a.aRhp * k; o.aRhr += a.aRhr * k; o.aRhy += a.aRhy * k; o.ikLw += a.ikLw * k; o.ikLx += a.ikLx * k;
  o.ikLy += a.ikLy * k; o.ikLz += a.ikLz * k; o.ikRw += a.ikRw * k; o.ikRx += a.ikRx * k; o.ikRy += a.ikRy * k; o.ikRz += a.ikRz * k;
  o.elbL += a.elbL * k; o.elbR += a.elbR * k; o.hLw += a.hLw * k; o.hLfx += a.hLfx * k; o.hLfy += a.hLfy * k; o.hLfz += a.hLfz * k;
  o.hLnx += a.hLnx * k; o.hLny += a.hLny * k; o.hLnz += a.hLnz * k; o.hRw += a.hRw * k; o.hRfx += a.hRfx * k; o.hRfy += a.hRfy * k;
  o.hRfz += a.hRfz * k; o.hRnx += a.hRnx * k; o.hRny += a.hRny * k; o.hRnz += a.hRnz * k; o.fLc += a.fLc * k; o.fLt += a.fLt * k;
  o.fLp += a.fLp * k; o.fRc += a.fRc * k; o.fRt += a.fRt * k; o.fRp += a.fRp * k; o.gzy += a.gzy * k; o.gzp += a.gzp * k;
  o.brw += a.brw * k; o.mth += a.mth * k; o.blk += a.blk * k;
  return o;
}
// o = a·x + b·y + c·z
export function mixPose(o, a, x, b, y, c, z) {
  o.hx = a.hx * x + b.hx * y + c.hx * z; o.hy = a.hy * x + b.hy * y + c.hy * z; o.hz = a.hz * x + b.hz * y + c.hz * z; o.hp = a.hp * x + b.hp * y + c.hp * z;
  o.hyaw = a.hyaw * x + b.hyaw * y + c.hyaw * z; o.hr = a.hr * x + b.hr * y + c.hr * z; o.sp = a.sp * x + b.sp * y + c.sp * z; o.sy = a.sy * x + b.sy * y + c.sy * z;
  o.sr = a.sr * x + b.sr * y + c.sr * z; o.cp = a.cp * x + b.cp * y + c.cp * z; o.cy = a.cy * x + b.cy * y + c.cy * z; o.cr = a.cr * x + b.cr * y + c.cr * z;
  o.np = a.np * x + b.np * y + c.np * z; o.ny = a.ny * x + b.ny * y + c.ny * z; o.nr = a.nr * x + b.nr * y + c.nr * z; o.hdp = a.hdp * x + b.hdp * y + c.hdp * z;
  o.hdy = a.hdy * x + b.hdy * y + c.hdy * z; o.hdr = a.hdr * x + b.hdr * y + c.hdr * z; o.lx = a.lx * x + b.lx * y + c.lx * z; o.ly = a.ly * x + b.ly * y + c.ly * z;
  o.lz = a.lz * x + b.lz * y + c.lz * z; o.lp = a.lp * x + b.lp * y + c.lp * z; o.lyaw = a.lyaw * x + b.lyaw * y + c.lyaw * z; o.rx = a.rx * x + b.rx * y + c.rx * z;
  o.ry = a.ry * x + b.ry * y + c.ry * z; o.rz = a.rz * x + b.rz * y + c.rz * z; o.rp = a.rp * x + b.rp * y + c.rp * z; o.ryaw = a.ryaw * x + b.ryaw * y + c.ryaw * z;
  o.kneeL = a.kneeL * x + b.kneeL * y + c.kneeL * z; o.kneeR = a.kneeR * x + b.kneeR * y + c.kneeR * z; o.aLsp = a.aLsp * x + b.aLsp * y + c.aLsp * z; o.aLab = a.aLab * x + b.aLab * y + c.aLab * z;
  o.aLtw = a.aLtw * x + b.aLtw * y + c.aLtw * z; o.aLel = a.aLel * x + b.aLel * y + c.aLel * z; o.aLft = a.aLft * x + b.aLft * y + c.aLft * z; o.aLhp = a.aLhp * x + b.aLhp * y + c.aLhp * z;
  o.aLhr = a.aLhr * x + b.aLhr * y + c.aLhr * z; o.aLhy = a.aLhy * x + b.aLhy * y + c.aLhy * z; o.aRsp = a.aRsp * x + b.aRsp * y + c.aRsp * z; o.aRab = a.aRab * x + b.aRab * y + c.aRab * z;
  o.aRtw = a.aRtw * x + b.aRtw * y + c.aRtw * z; o.aRel = a.aRel * x + b.aRel * y + c.aRel * z; o.aRft = a.aRft * x + b.aRft * y + c.aRft * z; o.aRhp = a.aRhp * x + b.aRhp * y + c.aRhp * z;
  o.aRhr = a.aRhr * x + b.aRhr * y + c.aRhr * z; o.aRhy = a.aRhy * x + b.aRhy * y + c.aRhy * z; o.ikLw = a.ikLw * x + b.ikLw * y + c.ikLw * z; o.ikLx = a.ikLx * x + b.ikLx * y + c.ikLx * z;
  o.ikLy = a.ikLy * x + b.ikLy * y + c.ikLy * z; o.ikLz = a.ikLz * x + b.ikLz * y + c.ikLz * z; o.ikRw = a.ikRw * x + b.ikRw * y + c.ikRw * z; o.ikRx = a.ikRx * x + b.ikRx * y + c.ikRx * z;
  o.ikRy = a.ikRy * x + b.ikRy * y + c.ikRy * z; o.ikRz = a.ikRz * x + b.ikRz * y + c.ikRz * z; o.elbL = a.elbL * x + b.elbL * y + c.elbL * z; o.elbR = a.elbR * x + b.elbR * y + c.elbR * z;
  o.hLw = a.hLw * x + b.hLw * y + c.hLw * z; o.hLfx = a.hLfx * x + b.hLfx * y + c.hLfx * z; o.hLfy = a.hLfy * x + b.hLfy * y + c.hLfy * z; o.hLfz = a.hLfz * x + b.hLfz * y + c.hLfz * z;
  o.hLnx = a.hLnx * x + b.hLnx * y + c.hLnx * z; o.hLny = a.hLny * x + b.hLny * y + c.hLny * z; o.hLnz = a.hLnz * x + b.hLnz * y + c.hLnz * z; o.hRw = a.hRw * x + b.hRw * y + c.hRw * z;
  o.hRfx = a.hRfx * x + b.hRfx * y + c.hRfx * z; o.hRfy = a.hRfy * x + b.hRfy * y + c.hRfy * z; o.hRfz = a.hRfz * x + b.hRfz * y + c.hRfz * z; o.hRnx = a.hRnx * x + b.hRnx * y + c.hRnx * z;
  o.hRny = a.hRny * x + b.hRny * y + c.hRny * z; o.hRnz = a.hRnz * x + b.hRnz * y + c.hRnz * z; o.fLc = a.fLc * x + b.fLc * y + c.fLc * z; o.fLt = a.fLt * x + b.fLt * y + c.fLt * z;
  o.fLp = a.fLp * x + b.fLp * y + c.fLp * z; o.fRc = a.fRc * x + b.fRc * y + c.fRc * z; o.fRt = a.fRt * x + b.fRt * y + c.fRt * z; o.fRp = a.fRp * x + b.fRp * y + c.fRp * z;
  o.gzy = a.gzy * x + b.gzy * y + c.gzy * z; o.gzp = a.gzp * x + b.gzp * y + c.gzp * z; o.brw = a.brw * x + b.brw * y + c.brw * z; o.mth = a.mth * x + b.mth * y + c.mth * z;
  o.blk = a.blk * x + b.blk * y + c.blk * z;
  return o;
}
