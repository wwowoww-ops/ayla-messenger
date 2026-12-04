// صورة ترحيب نيونية: بروفايلات دائرية بتوهّج نيون، لون كل شخص من معرّفه، وتصغر الصور كلما زاد العدد
const img = require("./img");
const { hash } = require("./util");
// معيار اللون: ثمانية ألوان نيون ثابتة، ونختار منها بـ hash(معرّف الشخص) % 8 — فيبقى لون كل شخص ثابتًا دائمًا ويختلف عن غيره غالبًا
const NEON = ["#00f5ff", "#ff2bd6", "#39ff14", "#ffe600", "#ff6a00", "#9d4dff", "#ff3860", "#00ffa3"];
const colorOf = id => NEON[hash(String(id)) % NEON.length];
const esc = img.esc;

function layout(n) {
    // يرجع {size, rows:[عدد في كل صف]} حسب العدد
    if (n === 1) return { size: 270, rows: [1] };
    if (n === 2) return { size: 230, rows: [2] };
    if (n === 3) return { size: 200, rows: [3] };
    if (n === 4) return { size: 170, rows: [4] };
    if (n <= 6) return { size: 150, rows: [3, n - 3] };
    return { size: 125, rows: [4, Math.min(4, n - 4)] };
}

// members: [{id, name}] ، api لجلب الصور ، gname اسم المجموعة
async function welcomeCard(api, members, gname) {
    const W = 900, shown = members.slice(0, 8), extra = members.length - shown.length;
    const lay = layout(shown.length), S = lay.size, gap = Math.round(S * 0.28);
    const rowsN = lay.rows.length, rowH = S + 70;
    const H = Math.max(470, 190 + rowsN * rowH + 70);
    // لون كل شخص من معرّفه، وإن تصادف مع لون شخص آخر في نفس الصورة ننتقل لأقرب لون حر
    const used = new Set(), col = new Map();
    for (const m of shown) { let i = hash(String(m.id)) % NEON.length; for (let k = 0; k < NEON.length && used.has(i); k++) i = (i + 1) % NEON.length; used.add(i); col.set(m.id, NEON[i]); }
    const lead = col.get(shown[0].id), lead2 = shown[1] ? col.get(shown[1].id) : lead;
    const pos = []; let idx = 0, y = 215 + S / 2;
    for (const cnt of lay.rows) {
        const rowW = cnt * S + (cnt - 1) * gap, x0 = (W - rowW) / 2 + S / 2;
        for (let i = 0; i < cnt && idx < shown.length; i++, idx++) pos.push({ m: shown[idx], x: x0 + i * (S + gap), y, c: col.get(shown[idx].id) });
        y += rowH;
    }
    // الخلفية: داكنة + توهّج لكل شخص + إطار نيون
    const glow = pos.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${S / 2 + 10}" fill="none" stroke="${p.c}" stroke-width="10" filter="url(#b)" opacity=".95"/>`).join("");
    const bg = `<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter><filter id="b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
<linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#07030f"/><stop offset="1" stop-color="#150a26"/></linearGradient>
<linearGradient id="ln" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${lead}"/><stop offset="1" stop-color="${lead2}"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bgg)"/>
<rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="30" fill="none" stroke="url(#ln)" stroke-width="7" filter="url(#b2)"/>
<rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="30" fill="none" stroke="url(#ln)" stroke-width="3"/>${glow}`;
    const names = shown.map(m => m.name).join("  •  ") + (extra > 0 ? "  +" + extra : "");
    const F = "DejaVu Sans, sans-serif";
    const over = `<text x="${W / 2}" y="105" text-anchor="middle" font-family="${F}" font-size="68" font-weight="bold" fill="${lead}" filter="url(#b2)" opacity=".9">مرحبًا بكم</text>
<text x="${W / 2}" y="105" text-anchor="middle" font-family="${F}" font-size="68" font-weight="bold" fill="#fff">مرحبًا بكم</text>
<text x="${W / 2}" y="160" text-anchor="middle" font-family="${F}" font-size="30" fill="${lead2}">${esc(String(gname || "").slice(0, 34))}</text>
${pos.map(p => `<text x="${p.x}" y="${p.y + S / 2 + 42}" text-anchor="middle" font-family="${F}" font-size="${shown.length > 4 ? 22 : 28}" font-weight="bold" fill="${p.c}">${esc(String(p.m.name).slice(0, 14))}</text>`).join("")}`;
    const avs = [];
    for (const p of pos) avs.push({ buf: await img.avatar(api, p.m.id, p.m.name, 400), size: S - 14, x: p.x, y: p.y, ring: 7, ringColor: p.c });
    return img.card(W, H, bg, avs, over);
}
module.exports = { welcomeCard, colorOf, NEON };
