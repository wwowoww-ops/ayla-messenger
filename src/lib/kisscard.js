// بطاقة بوسة: ثلاثة قوالب (ولد→بنت، بنت→بنت، بنت→ولد). الرسمة كاملة بلا تغطية، والبروفايلان في شريط نيوني علوي: المُرسِل بجهة من يبوس في الرسمة
const fs = require("fs"), path = require("path");
const sharp = require("sharp");
const img = require("./img");
const F = "DejaVu Sans, sans-serif";
// مواضع البروفايلين فوق رأسي الشخصين (إحداثيات الصورة الأصلية): الدائرة تغطي الشعر/القبعة فقط وتترك الوجوه ومكان البوسة ظاهرًا
// s = المُرسِل (الذي يبوس)، t = المستهدف. c = المركز، r = نصف القطر
const KINDS = {
    mf: { file: "kiss_mf.jpg", h: 335, s: { x: 150, y: 95, r: 62 }, t: { x: 425, y: 215, r: 52 } },     // ولد (يسار) يبوس بنت (يمين)
    ff: { file: "kiss_ff.jpg", h: 330, s: { x: 62, y: 122, r: 48 }, t: { x: 250, y: 58, r: 42 } },      // بنت (يسار) تبوس بنت (يمين)
    fm: { file: "kiss_fm.jpg", h: 335, s: { x: 600, y: 180, r: 78 }, t: { x: 170, y: 150, r: 88 } }    // بنت (يمين) تبوس ولد (يسار)
};
const W = 720;

async function kissCard(a, kind) {   // a = [صورة المرسل، صورة المستهدف]
    const k = KINDS[kind]; if (!k) return null;
    const p = path.join(__dirname, "..", "..", "assets", "templates", k.file);
    const raw = fs.readFileSync(p), m = await sharp(raw).metadata(), f = W / m.width, H = Math.round(m.height * f);
    const art = await sharp(raw).resize(W, H, { kernel: "lanczos3" }).png().toBuffer();
    const hue = k.h, c = (l, h2) => `hsl(${h2 === undefined ? hue : h2},100%,${l}%)`;
    const pos = [k.s, k.t].map(o => ({ x: o.x * f, y: o.y * f, r: o.r * f }));
    const bg = `<defs><filter id="gl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<image href="data:image/png;base64,${art.toString("base64")}" width="${W}" height="${H}"/>`;
    const rings = pos.map((o, i) => `<circle cx="${o.x}" cy="${o.y}" r="${o.r + 4}" fill="none" stroke="${c(60, hue + i * 60)}" stroke-width="10" filter="url(#gl)"/>`).join("");
    const over = `${rings}
<rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="24" fill="none" stroke="${c(65)}" stroke-width="9" filter="url(#gl)"/><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="24" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/>`;
    return img.card(W, H, bg, [{ buf: a[0], size: Math.round(pos[0].r * 2), x: pos[0].x, y: pos[0].y, ring: 6, ringColor: "#fff" }, { buf: a[1], size: Math.round(pos[1].r * 2), x: pos[1].x, y: pos[1].y, ring: 6, ringColor: "#fff" }], over);
}
module.exports = { kissCard };
