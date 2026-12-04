// بطاقة ترحيب نيونية ملوّنة بالكامل (خلفية متدرّجة من ألوان الداخلين لا سوداء): لون كل شخص من معرّفه، وتصغر الصور كلما زاد العدد
const img = require("./img");
const { hash } = require("./util");
const esc = img.esc;
// معيار اللون: ثماني درجات نيون (hue) نختار منها بـ hash(معرّف الشخص) % 8، وإن تكرر لون في نفس الصورة ننتقل لأقرب درجة حرة
const HUES = [185, 320, 110, 52, 24, 268, 350, 155];
const hsl = (h, l, s) => `hsl(${h},${s || 100}%,${l}%)`;

function layout(n) {
    if (n === 1) return { size: 280, rows: [1] };
    if (n === 2) return { size: 235, rows: [2] };
    if (n === 3) return { size: 205, rows: [3] };
    if (n === 4) return { size: 175, rows: [4] };
    if (n <= 6) return { size: 155, rows: [3, n - 3] };
    return { size: 128, rows: [4, Math.min(4, n - 4)] };
}

async function welcomeCard(api, members, gname) {
    const W = 900, shown = members.slice(0, 8), extra = members.length - shown.length;
    const lay = layout(shown.length), S = lay.size, gap = Math.round(S * 0.26), rowH = S + 72;
    const H = Math.max(480, 215 + lay.rows.length * rowH + 40);
    const used = new Set(), hue = new Map();
    for (const m of shown) { let i = hash(String(m.id)) % HUES.length; for (let k = 0; k < HUES.length && used.has(i); k++) i = (i + 1) % HUES.length; used.add(i); hue.set(m.id, HUES[i]); }
    const h1 = hue.get(shown[0].id), h2 = shown[1] ? hue.get(shown[1].id) : (h1 + 150) % 360;
    const pos = []; let idx = 0, y = 235 + S / 2 - 20;
    for (const cnt of lay.rows) {
        const rowW = cnt * S + (cnt - 1) * gap, x0 = (W - rowW) / 2 + S / 2;
        for (let i = 0; i < cnt && idx < shown.length; i++, idx++) { const m = shown[idx]; pos.push({ m, x: x0 + i * (S + gap), y, h: hue.get(m.id) }); }
        y += rowH;
    }
    const blobs = pos.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${S * 0.95}" fill="url(#bl${i})"/>`).join("");
    const blobDefs = pos.map((p, i) => `<radialGradient id="bl${i}"><stop offset="0" stop-color="${hsl(p.h, 52)}" stop-opacity=".85"/><stop offset="1" stop-color="${hsl(p.h, 40)}" stop-opacity="0"/></radialGradient>`).join("");
    const stripes = [0, 1, 2, 3, 4, 5].map(i => `<rect x="${-200 + i * 190}" y="-20" width="46" height="${H + 120}" fill="#fff" opacity="${0.05 + (i % 3) * 0.025}" transform="rotate(18 ${W / 2} ${H / 2})"/>`).join("");
    const stars = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 233 + 40) % W}" cy="${(i * 149 + 30) % H}" r="${1.5 + (i % 4)}" fill="#fff" opacity="${0.35 + (i % 5) * 0.12}"/>`).join("");
    const bg = `<defs>
<linearGradient id="g0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hsl(h1, 30, 100)}"/><stop offset="1" stop-color="${hsl(h2, 28, 100)}"/></linearGradient>
<linearGradient id="ln" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${hsl(h1, 72)}"/><stop offset="1" stop-color="${hsl(h2, 72)}"/></linearGradient>
<filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
${blobDefs}</defs>
<rect width="${W}" height="${H}" fill="url(#g0)"/>${stripes}${blobs}${stars}
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="34" fill="none" stroke="url(#ln)" stroke-width="9" filter="url(#gl)"/>
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="34" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/>`;
    const F = "DejaVu Sans, sans-serif";
    const title = shown.length === 1 ? "مرحبًا بك" : shown.length === 2 ? "مرحبًا بكما" : "مرحبًا بكم";
    const rings = pos.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${S / 2 + 3}" fill="none" stroke="${hsl(p.h, 56)}" stroke-width="9" filter="url(#gl)"/>`).join("");
    const over = `${rings}
<text x="${W / 2}" y="112" text-anchor="middle" font-family="${F}" font-size="74" font-weight="bold" fill="#fff" stroke="${hsl(h1, 60)}" stroke-width="3" filter="url(#gl)">${title}</text>
<text x="${W / 2}" y="168" text-anchor="middle" font-family="${F}" font-size="30" font-weight="bold" fill="#fff" filter="url(#gl)">${esc(String(gname || "").slice(0, 32))}</text>
${pos.map(p => `<text x="${p.x}" y="${p.y + S / 2 + 44}" text-anchor="middle" font-family="${F}" font-size="${shown.length > 4 ? 22 : 28}" font-weight="bold" fill="#fff" stroke="${hsl(p.h, 55)}" stroke-width="2.5" paint-order="stroke" filter="url(#gl)">${esc(String(p.m.name).slice(0, 14))}</text>`).join("")}
${extra > 0 ? `<text x="${W / 2}" y="${H - 38}" text-anchor="middle" font-family="${F}" font-size="26" font-weight="bold" fill="#fff" filter="url(#gl)">+${extra}</text>` : ""}`;
    const avs = [];
    for (const p of pos) avs.push({ buf: await img.avatar(api, p.m.id, p.m.name, 400), size: S - 16, x: p.x, y: p.y, ring: 8, ringColor: "#ffffff" });
    return img.card(W, H, bg, avs, over);
}
module.exports = { welcomeCard };
