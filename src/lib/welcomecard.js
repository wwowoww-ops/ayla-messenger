// بطاقة ترحيب عصرية (1200×630): الصور على اليسار والنص على اليمين، رقائق زجاجية للمعلومات، ألوان نيون غنية من معرّفات الداخلين
const img = require("./img");
const { hash } = require("./util");
const esc = img.esc;
// معيار اللون: ثماني درجات نيون نختار منها بـ hash(معرّف الشخص) % 8، وإن تكرر لون في نفس البطاقة ننتقل لأقرب درجة حرة
const HUES = [185, 320, 110, 52, 24, 268, 350, 155];
const hsl = (h, l, s) => `hsl(${((h % 360) + 360) % 360},${s === undefined ? 100 : s}%,${l}%)`;
const F = "DejaVu Sans, sans-serif";

function tunisStamp() {
    const p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
    return { time: p.hour + ":" + p.minute, date: p.year + "/" + p.month + "/" + p.day };
}
// مواضع الصور في المساحة اليسرى (0..560 × 0..630)
function layout(n) {
    const cx = 290, cy = 315;
    if (n === 1) return { s: 340, pts: [[cx, cy]] };
    if (n === 2) return { s: 250, pts: [[cx - 95, cy - 70], [cx + 95, cy + 70]] };
    if (n === 3) return { s: 215, pts: [[cx - 95, cy - 105], [cx + 95, cy - 25], [cx - 40, cy + 120]] };
    if (n === 4) return { s: 200, pts: [[cx - 105, cy - 105], [cx + 105, cy - 105], [cx - 105, cy + 105], [cx + 105, cy + 105]] };
    const cols = [[cx - 150, cx, cx + 150], [cx - 150, cx, cx + 150]], s = 135, pts = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) pts.push([cols[r][c], cy - 90 + r * 180]);
    return { s, pts: pts.slice(0, n) };
}

// members: [{id,name}] ؛ opt: { count, g (جنس الوحيد: ذكر/أنثى) }
async function welcomeCard(api, members, gname, opt) {
    opt = opt || {};
    const W = 1200, H = 630, shown = members.slice(0, 6), extra = members.length - shown.length, n = shown.length;
    const used = new Set(), hue = new Map();
    for (const m of shown) { let i = hash(String(m.id)) % HUES.length; for (let k = 0; k < HUES.length && used.has(i); k++) i = (i + 1) % HUES.length; used.add(i); hue.set(m.id, HUES[i]); }
    const h1 = hue.get(shown[0].id), h2 = n > 1 ? hue.get(shown[1].id) : (h1 + 150) % 360;
    const lay = layout(n), S = lay.s;
    const pos = shown.map((m, i) => ({ m, x: lay.pts[i][0], y: lay.pts[i][1], h: hue.get(m.id) }));
    const stars = Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 311 + 50) % W}" cy="${(i * 173 + 30) % H}" r="${1.3 + (i % 3)}" fill="#fff" opacity="${0.25 + (i % 5) * 0.1}"/>`).join("");
    const stripes = [0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${-260 + i * 230}" y="-40" width="52" height="${H + 160}" fill="#fff" opacity="${0.035 + (i % 3) * 0.02}" transform="rotate(20 ${W / 2} ${H / 2})"/>`).join("");
    const blobs = pos.map((p, i) => `<radialGradient id="bl${i}"><stop offset="0" stop-color="${hsl(p.h, 50)}" stop-opacity=".8"/><stop offset="1" stop-color="${hsl(p.h, 38)}" stop-opacity="0"/></radialGradient>`).join("");
    const blobC = pos.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${S * 0.95}" fill="url(#bl${i})"/>`).join("");
    const bg = `<defs>
<linearGradient id="g0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hsl(h1, 17)}"/><stop offset="1" stop-color="${hsl(h2, 22)}"/></linearGradient>
<linearGradient id="tx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${hsl(h2, 68)}"/><stop offset="1" stop-color="${hsl(h1, 68)}"/></linearGradient>
<filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="gs" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>${blobs}</defs>
<rect width="${W}" height="${H}" fill="url(#g0)"/>${stripes}${blobC}${stars}`;
    // النص (اليمين، محاذاة لليمين لأن العربية)
    const title = n === 1 ? "مرحبًا بك" : n === 2 ? "مرحبًا بكما" : "مرحبًا بكم";
    const R = 1130, names = shown.map(m => String(m.name)).join("، ") + (extra > 0 ? " +" + extra : "");
    const nick = names.length > 20 ? names.slice(0, 19) + "…" : names;
    const nw = opt.g === "أنثى" ? "نوّرتِ" : n === 1 ? "نوّرتَ" : n === 2 ? "نوّرتما" : "نوّرتم";
    const pill = nw + " المجموعة";
    const st = tunisStamp();
    const chip = (x, y, w, label, value) => `<rect x="${x}" y="${y}" width="${w}" height="108" rx="26" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>
<text x="${x + w / 2}" y="${y + 40}" text-anchor="middle" font-family="${F}" font-size="24" fill="#fff" fill-opacity=".75">${label}</text>
<text x="${x + w / 2}" y="${y + 84}" text-anchor="middle" font-family="${F}" font-size="${value.length > 9 ? 31 : 40}" font-weight="bold" fill="#fff">${value}</text>`;
    const over = `${pos.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${S / 2 + 3}" fill="none" stroke="${hsl(p.h, 56)}" stroke-width="10" filter="url(#gl)"/>`).join("")}
<text x="${R}" y="150" text-anchor="end" font-family="${F}" font-size="92" font-weight="bold" fill="#fff" stroke="${hsl(h1, 55)}" stroke-width="3" paint-order="stroke" filter="url(#gs)">${title}</text>
<text x="${R}" y="238" text-anchor="end" font-family="${F}" font-size="${nick.length > 12 ? 42 : 56}" font-weight="bold" fill="#fff">${esc(nick)}</text>
<rect x="${R - 470}" y="276" width="470" height="76" rx="38" fill="${hsl(h1, 50)}" fill-opacity=".35" stroke="${hsl(h1, 62)}" stroke-width="3" filter="url(#gs)"/>
<text x="${R - 235}" y="326" text-anchor="middle" font-family="${F}" font-size="33" font-weight="bold" fill="#fff">${esc(pill)}</text>
${chip(R - 470, 392, 225, "عدد الأعضاء", String(opt.count || "—"))}
${chip(R - 235, 392, 235, "وقت الانضمام", st.time)}
<text x="${R - 117}" y="540" text-anchor="middle" font-family="${F}" font-size="22" fill="#fff" fill-opacity=".6">${esc(String(gname || "").slice(0, 34))}  •  ${st.date}</text>`;
    const avs = [];
    for (const p of pos) avs.push({ buf: await img.avatar(api, p.m.id, p.m.name, 400), size: S - 16, x: p.x, y: p.y, ring: 8, ringColor: "#ffffff" });
    return img.card(W, H, bg, avs, over);
}
module.exports = { welcomeCard };
