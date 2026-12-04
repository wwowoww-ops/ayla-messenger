// بطاقة بوسة: ثلاثة قوالب (ولد→بنت، بنت→بنت، بنت→ولد). الرسمة كاملة بلا تغطية، والبروفايلان في شريط نيوني علوي: المُرسِل بجهة من يبوس في الرسمة
const fs = require("fs"), path = require("path");
const sharp = require("sharp");
const img = require("./img");
const F = "DejaVu Sans, sans-serif";
// senderLeft: هل الذي يبوس في الرسمة على اليسار؟ (ولد→بنت: الولد يسار، بنت→بنت: يسار، بنت→ولد: البنت يمين)
const KINDS = { mf: { file: "kiss_mf.jpg", senderLeft: true, h: 335 }, ff: { file: "kiss_ff.jpg", senderLeft: true, h: 330 }, fm: { file: "kiss_fm.jpg", senderLeft: false, h: 335 } };
const W = 720, BAND = 250, S = 170;

async function kissCard(a, kind) {   // a = [صورة المرسل، صورة المستهدف]
    const k = KINDS[kind]; if (!k) return null;
    const p = path.join(__dirname, "..", "..", "assets", "templates", k.file);
    const raw = fs.readFileSync(p), m = await sharp(raw).metadata(), ih = Math.round(m.height * W / m.width);
    const art = await sharp(raw).resize(W, ih, { kernel: "lanczos3" }).png().toBuffer();
    const H = BAND + ih, hue = k.h;
    const c = (l, h2) => `hsl(${h2 === undefined ? hue : h2},100%,${l}%)`;
    const bg = `<defs>
<linearGradient id="bd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c(42)}"/><stop offset="1" stop-color="${c(38, hue + 60)}"/></linearGradient>
<radialGradient id="gw"><stop offset="0" stop-color="${c(75)}" stop-opacity=".9"/><stop offset="1" stop-color="${c(60)}" stop-opacity="0"/></radialGradient>
<filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<rect width="${W}" height="${H}" fill="#fff"/>
<image href="data:image/png;base64,${art.toString("base64")}" x="0" y="${BAND}" width="${W}" height="${ih}"/>
<rect width="${W}" height="${BAND}" fill="url(#bd)"/>
${[0, 1, 2, 3, 4].map(i => `<rect x="${-120 + i * 190}" y="-20" width="40" height="${BAND + 40}" fill="#fff" opacity="${0.07 + (i % 2) * 0.03}" transform="rotate(16 ${W / 2} ${BAND / 2})"/>`).join("")}
<circle cx="${W / 2}" cy="${BAND / 2}" r="120" fill="url(#gw)"/>
${Array.from({ length: 20 }, (_, i) => `<circle cx="${(i * 197 + 30) % W}" cy="${(i * 53 + 14) % (BAND - 10)}" r="${1.5 + (i % 3)}" fill="#fff" opacity="${0.4 + (i % 4) * 0.1}"/>`).join("")}`;
    const cy = BAND / 2 + 4, lx = 150, rx = W - 150;
    const heart = `<g transform="translate(${W / 2} ${cy}) scale(.2) translate(-500 -320)"><path d="M500 480 C380 390 300 330 300 250 C300 195 342 160 392 160 C436 160 475 186 500 225 C525 186 564 160 608 160 C658 160 700 195 700 250 C700 330 620 390 500 480 Z" fill="#fff" stroke="#fff" stroke-width="10" filter="url(#gl)"/></g>`;
    const over = `<circle cx="${lx}" cy="${cy}" r="${S / 2 + 4}" fill="none" stroke="#fff" stroke-width="9" filter="url(#gl)"/><circle cx="${rx}" cy="${cy}" r="${S / 2 + 4}" fill="none" stroke="#fff" stroke-width="9" filter="url(#gl)"/>${heart}
<rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="26" fill="none" stroke="${c(65)}" stroke-width="9" filter="url(#gl)"/><rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="26" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/>`;
    const left = k.senderLeft ? a[0] : a[1], right = k.senderLeft ? a[1] : a[0];
    return img.card(W, H, bg, [{ buf: left, size: S, x: lx, y: cy, ring: 0 }, { buf: right, size: S, x: rx, y: cy, ring: 0 }], over);
}
module.exports = { kissCard };
