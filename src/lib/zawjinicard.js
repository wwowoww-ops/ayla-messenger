// بطاقة زوجيني: نيون ملوّن بالكامل، النسبة داخل قلب كبير في المنتصف، ولون البطاقة يتدرّج مع النسبة
const img = require("./img");
const { hue } = require("./neon");
const F = "DejaVu Sans, sans-serif";
const hsl = (h, l, s) => `hsl(${((h % 360) + 360) % 360},${s || 100}%,${l}%)`;
async function zawjiniCard(a, pct) {
    const W = 1000, H = 600, h1 = hue(pct), h2 = h1 + 55, c = hsl(h1, 62), c2 = hsl(h2, 66);
    const heart = "M500 480 C380 390 300 330 300 250 C300 195 342 160 392 160 C436 160 475 186 500 225 C525 186 564 160 608 160 C658 160 700 195 700 250 C700 330 620 390 500 480 Z";
    const stripes = [0, 1, 2, 3, 4, 5].map(i => `<rect x="${-160 + i * 210}" y="-30" width="50" height="${H + 100}" fill="#fff" opacity="${0.05 + (i % 3) * 0.025}" transform="rotate(16 500 300)"/>`).join("");
    const stars = Array.from({ length: 36 }, (_, i) => `<circle cx="${(i * 241 + 30) % W}" cy="${(i * 137 + 20) % H}" r="${1.5 + (i % 4)}" fill="#fff" opacity="${0.35 + (i % 5) * 0.12}"/>`).join("");
    const bg = `<defs>
<linearGradient id="g0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hsl(h1, 38, 95)}"/><stop offset="1" stop-color="${hsl(h2, 40, 95)}"/></linearGradient>
<radialGradient id="hb"><stop offset="0" stop-color="${hsl(h1, 70)}" stop-opacity=".95"/><stop offset="1" stop-color="${hsl(h1, 55)}" stop-opacity="0"/></radialGradient>
<radialGradient id="hf" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="${hsl(h1, 68)}"/><stop offset="1" stop-color="${hsl(h1, 45, 95)}"/></radialGradient>
<linearGradient id="ln" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${hsl(h1, 72)}"/><stop offset="1" stop-color="${hsl(h2, 72)}"/></linearGradient>
<filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<rect width="${W}" height="${H}" fill="url(#g0)"/>${stripes}<circle cx="500" cy="300" r="330" fill="url(#hb)"/>${stars}
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="34" fill="none" stroke="url(#ln)" stroke-width="9" filter="url(#gl)"/>
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="34" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/>`;
    const over = `<circle cx="190" cy="320" r="123" fill="none" stroke="${c}" stroke-width="9" filter="url(#gl)"/><circle cx="810" cy="320" r="123" fill="none" stroke="${c2}" stroke-width="9" filter="url(#gl)"/>
<g transform="translate(500 320) scale(.68) translate(-500 -320)"><path d="${heart}" fill="${hsl(h1, 62)}" opacity=".55" filter="url(#gl)"/>
<path d="${heart}" fill="url(#hf)" stroke="#fff" stroke-width="7" filter="url(#gl)"/></g>
<text x="500" y="316" dominant-baseline="central" text-anchor="middle" font-family="${F}" font-size="54" font-weight="bold" fill="#fff" stroke="${hsl(h1, 40)}" stroke-width="3" paint-order="stroke" filter="url(#gl)">${pct}%</text>
<text x="500" y="100" text-anchor="middle" font-family="${F}" font-size="68" font-weight="bold" fill="#fff" stroke="${hsl(h1, 55)}" stroke-width="3" paint-order="stroke" filter="url(#gl)">تم الزواج</text>
<text x="500" y="552" text-anchor="middle" font-family="${F}" font-size="40" font-weight="bold" fill="#fff" filter="url(#gl)">ألف مبروك!</text>`;
    return img.card(W, H, bg, [{ buf: a[0], size: 230, x: 190, y: 320, ring: 8, ringColor: "#fff" }, { buf: a[1], size: 230, x: 810, y: 320, ring: 8, ringColor: "#fff" }], over);
}
module.exports = { zawjiniCard };
