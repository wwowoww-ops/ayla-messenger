// بطاقة ترحيب (1000×560): صور في الأعلى بحلقة نيون رفيعة، عنوان كبير في الوسط، اسم، وخط فاصل. لون نيون واحد فقط:
// لون الشخص الداخل (من معرّفه)، وإن دخل أكثر من واحد فبنفسجي ثابت
const img = require("./img");
const { hash } = require("./util");
const esc = img.esc;
const HUES = [185, 320, 110, 52, 24, 350, 155, 210];   // درجات نيون لشخص واحد (حسب hash معرّفه)
const PURPLE = 268;
const hsl = (h, l, s) => `hsl(${h},${s === undefined ? 100 : s}%,${l}%)`;
const F = "DejaVu Sans, sans-serif";
const SIZES = { 1: 240, 2: 200, 3: 170, 4: 145, 5: 125, 6: 112 };

async function welcomeCard(api, members, gname, opt) {
    opt = opt || {};
    const W = 1000, H = 560, shown = members.slice(0, 6), extra = members.length - shown.length, n = shown.length;
    const hue = n === 1 ? HUES[hash(String(shown[0].id)) % HUES.length] : PURPLE;
    const S = SIZES[n], gap = Math.round(S * 0.2), rowW = n * S + (n - 1) * gap, y = 160, x0 = (W - rowW) / 2 + S / 2;
    const pos = shown.map((m, i) => ({ m, x: x0 + i * (S + gap), y }));
    const neon = hsl(hue, 62), soft = hsl(hue, 75), dark1 = hsl(hue, 6, 55), dark2 = hsl(hue, 11, 60);
    const rings = [260, 340, 430].map((r, i) => `<circle cx="${W / 2}" cy="${y}" r="${r}" fill="none" stroke="${neon}" stroke-opacity="${0.16 - i * 0.04}" stroke-width="2"/>`).join("");
    const stars = Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 389 + 40) % W}" cy="${(i * 211 + 20) % H}" r="${1.2 + (i % 3)}" fill="#fff" opacity="${0.2 + (i % 4) * 0.1}"/>`).join("");
    const bg = `<defs><linearGradient id="g0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark2}"/><stop offset="1" stop-color="${dark1}"/></linearGradient>
<radialGradient id="gw"><stop offset="0" stop-color="${hsl(hue, 45)}" stop-opacity=".55"/><stop offset="1" stop-color="${hsl(hue, 30)}" stop-opacity="0"/></radialGradient>
<filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<rect width="${W}" height="${H}" fill="url(#g0)"/><ellipse cx="${W / 2}" cy="${y}" rx="${Math.max(rowW / 2 + 150, 330)}" ry="260" fill="url(#gw)"/>${rings}${stars}`;
    const title = n === 1 ? "مرحبًا بك" : n === 2 ? "مرحبًا بكما" : "مرحبًا بكم";
    const names = shown.map(m => String(m.name)).join("، ") + (extra > 0 ? " +" + extra : "");
    const nick = names.length > 30 ? names.slice(0, 29) + "…" : names;
    const g = opt.g === "أنثى", nw = n === 1 ? (g ? "نوّرتِ" : "نوّرتَ") : n === 2 ? "نوّرتما" : "نوّرتم";
    const gn = String(gname || "").slice(0, 26), sub = nw + (/^مجموعة|^قروب|^جروب/.test(gn) ? " " : " مجموعة ") + gn;
    const ty = y + S / 2 + 70;
    const over = `${pos.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${S / 2 + 3}" fill="none" stroke="${neon}" stroke-width="4" filter="url(#gl)"/>`).join("")}
<text x="${W / 2}" y="${ty + 22}" text-anchor="middle" font-family="${F}" font-size="78" font-weight="bold" fill="#fff" filter="url(#gl)">${title}</text>
<text x="${W / 2}" y="${ty + 84}" text-anchor="middle" font-family="${F}" font-size="${nick.length > 18 ? 36 : 44}" font-weight="bold" fill="${soft}">${esc(nick)}</text>
<line x1="${W / 2 - 230}" y1="${ty + 114}" x2="${W / 2 - 18}" y2="${ty + 114}" stroke="${neon}" stroke-width="2" opacity=".8"/><line x1="${W / 2 + 18}" y1="${ty + 114}" x2="${W / 2 + 230}" y2="${ty + 114}" stroke="${neon}" stroke-width="2" opacity=".8"/>
<rect x="${W / 2 - 7}" y="${ty + 107}" width="14" height="14" fill="${neon}" transform="rotate(45 ${W / 2} ${ty + 114})" filter="url(#gl)"/>
<text x="${W / 2}" y="${ty + 156}" text-anchor="middle" font-family="${F}" font-size="26" fill="#fff" fill-opacity=".7">${esc(sub)}</text>`;
    const avs = [];
    for (const p of pos) avs.push({ buf: await img.avatar(api, p.m.id, p.m.name, 400), size: S - 8, x: p.x, y: p.y, ring: 4, ringColor: "#ffffff" });
    return img.card(W, H, bg, avs, over);
}
module.exports = { welcomeCard };
