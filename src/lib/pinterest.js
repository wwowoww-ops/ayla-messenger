// بحث بنترست بلا مفتاح: نقطة الويب الداخلية BaseSearchResource (نفس ما يستعمله محرك SearXNG). غير رسمية وقد تتغير أو تُحجب.
// الواجهة الرسمية v5 تتطلب تطبيقًا معتمدًا من بنترست (OAuth) وصلاحية بحث مقيّدة، فلا تناسب بوتًا بسيطًا.
const BASE = "https://www.pinterest.com/resource/BaseSearchResource/get/";
const HEAD = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 13; SM-A346B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
    "Accept": "application/json, text/javascript, */*; q=0.01", "Accept-Language": "en-US,en;q=0.9",
    "X-Requested-With": "XMLHttpRequest", "X-Pinterest-AppState": "active", "X-Pinterest-Source-Url": "/ideas/", "X-Pinterest-PWS-Handler": "www/ideas.js"
};
async function search(query, limit) {
    const data = JSON.stringify({ options: { query, bookmarks: [""] }, context: {} });
    const res = await fetch(BASE + "?data=" + encodeURIComponent(data), { headers: HEAD, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    const rows = ((j.resource_response || {}).data || {}).results || [];
    const out = [];
    for (const r of rows) {
        if (!r || r.type === "story" || !r.images) continue;
        const im = r.images["736x"] || r.images.orig || r.images["474x"] || r.images["236x"];
        if (im && im.url) out.push({ url: im.url, title: String(r.title || r.grid_title || r.auto_alt_text || "").slice(0, 80), id: r.id });
    }
    // خلط خفيف حتى لا تتكرر نفس الصور لنفس الكلمة
    for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; }
    return out.slice(0, limit);
}
// يجلب n صورة جديدة (غير الموجودة في seen) ويحدّث seen
async function more(q, n, seen) {
    const img = require("./img");
    const rows = await module.exports.search(q, 30);
    const bufs = [];
    for (const r of rows) {
        if (bufs.length >= n) break;
        const k = r.id || r.url;
        if (seen.has(k)) continue;
        try { bufs.push(await img.fetchBuf(r.url, 15000)); seen.add(k); } catch (e) { /* التالي */ }
    }
    return { bufs, seen, rawCount: rows.length };
}
module.exports = { search, more };
