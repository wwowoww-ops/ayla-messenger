// سجل حالة البوت: يُستعمل في تنبيه تيليجرام (مدة التشغيل، آخر مجموعة، آخر أمر، الأخطاء...)
const S = { since: Date.now(), events: 0, cmds: 0, sends: 0, sendFail: 0, lastEvent: null, lastCmd: null, lastSend: null, lastErr: null, errCount: 0, lib: "?", login: "كوكيز" };
const names = new Map(); // threadID -> اسم المجموعة
let api = null;
function bind(a, info) { api = a; Object.assign(S, info || {}); }
function threadName(id) {
    id = String(id);
    if (!names.has(id)) {
        names.set(id, null);
        try { api && api.getThreadInfo(id, (e, t) => { if (!e && t) names.set(id, t.threadName || t.name || (t.isGroup === false ? "خاص" : null)); }); } catch (e) { /* لا شيء */ }
        if (names.size > 300) names.delete(names.keys().next().value);
    }
    return names.get(id) || null;
}
const ev = e => { S.events++; if (e && e.threadID) { S.lastEvent = { t: Date.now(), th: String(e.threadID), type: e.type }; threadName(e.threadID); } };
const cmd = (name, th, sid) => { S.cmds++; S.lastCmd = { t: Date.now(), name, th: String(th), sid: String(sid) }; };
const send = (ok, th) => { ok ? S.sends++ : S.sendFail++; if (ok) S.lastSend = { t: Date.now(), th: String(th) }; };
const err = m => { S.errCount++; S.lastErr = { t: Date.now(), m: String(m).slice(0, 200) }; };
const dur = ms => { const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? d + " يوم " + (h % 24) + " س" : h ? h + " س " + (m % 60) + " د" : m + " د"; };
const clock = t => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const place = th => { const n = threadName(th); return (n ? "«" + n + "»" : "مجموعة") + " (" + th + ")"; };
function report() {
    const now = Date.now(), L = [];
    L.push("⏱️ عمل قبل الخروج: " + dur(now - S.since) + " (منذ " + new Date(S.since).toLocaleString("en-GB", { timeZone: "Africa/Tunis" }) + ")");
    L.push("📊 أحداث: " + S.events + " | أوامر: " + S.cmds + " | رسائل مرسلة: " + S.sends + " (فاشلة: " + S.sendFail + ")");
    if (S.lastEvent) L.push("📥 آخر نشاط وصلني: " + clock(S.lastEvent.t) + " في " + place(S.lastEvent.th));
    if (S.lastCmd) L.push("⌨️ آخر أمر: «" + S.lastCmd.name + "» " + clock(S.lastCmd.t) + " في " + place(S.lastCmd.th));
    if (S.lastSend) L.push("📤 آخر إرسال ناجح: " + clock(S.lastSend.t) + " في " + place(S.lastSend.th));
    if (S.lastErr) L.push("⚠️ آخر خطأ (" + S.errCount + " إجمالًا): " + clock(S.lastErr.t) + " — " + S.lastErr.m);
    L.push("🔧 المكتبة: " + S.lib + " | الدخول: " + S.login);
    L.push("🧠 الذاكرة: " + Math.round(process.memoryUsage().rss / 1048576) + "MB");
    return L.join("\n");
}
module.exports = { bind, ev, cmd, send, err, report, S };
