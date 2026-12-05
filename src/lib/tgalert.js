// تنبيه المطوّر عبر تيليجرام (لا يمر بفيسبوك، فيصل حتى لو خرج الحساب).
// الإعداد: ملف telegram.json في جذر المشروع {"token":"...","chatId":"..."} أو المتغيران TG_TOKEN و TG_CHAT_ID
const fs = require("fs"), path = require("path");
function conf() {
    let f = {}; try { f = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "telegram.json"), "utf8")) || {}; } catch (e) { /* لا ملف */ }
    const token = String(process.env.TG_TOKEN || f.token || "").trim(), chatId = String(process.env.TG_CHAT_ID || f.chatId || "").trim();
    return token && chatId ? { token, chatId, allowed: [String(chatId)].concat((Array.isArray(f.allowed) ? f.allowed : []).map(String)), control: !(f.control === false || String(process.env.TG_CONTROL || "").toLowerCase() === "off") } : null;
}
async function notify(text, markup, chat) {
    const c = conf(); if (!c) return false;
    try {
        const r = await fetch("https://api.telegram.org/bot" + c.token + "/sendMessage", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.assign({ chat_id: chat || c.chatId, text: String(text).slice(0, 3500) }, markup ? { reply_markup: markup } : {})), signal: AbortSignal.timeout(15000)
        });
        return r.ok;
    } catch (e) { console.error("[تيليجرام]", e && e.message); return false; }
}
async function sendDocument(name, content, caption) {
    const c = conf(); if (!c) return false;
    try {
        const fd = new FormData(); fd.append("chat_id", c.chatId); if (caption) fd.append("caption", caption);
        fd.append("document", new Blob([content], { type: "application/json" }), name);
        const r = await fetch("https://api.telegram.org/bot" + c.token + "/sendDocument", { method: "POST", body: fd, signal: AbortSignal.timeout(20000) });
        return r.ok;
    } catch (e) { console.error("[تيليجرام]", e && e.message); return false; }
}
module.exports = { notify, sendDocument, conf };
