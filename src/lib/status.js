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
let onFirst = null; const setOnFirst = f => { onFirst = f; };
const ev = e => { S.events++; S.lastAny = { t: Date.now(), type: e && e.type, th: e && e.threadID ? String(e.threadID) : null }; if (!S.firstAt) { S.firstAt = Date.now(); try { onFirst && onFirst(e); } catch (x) { /* لا شيء */ } } if (e && e.threadID) { S.lastEvent = { t: Date.now(), th: String(e.threadID), type: e.type }; threadName(e.threadID); } };
const cmd = (name, th, sid) => { S.cmds++; S.lastCmd = { t: Date.now(), name, th: String(th), sid: String(sid) }; };
const send = (ok, th) => { ok ? S.sends++ : S.sendFail++; if (ok) S.lastSend = { t: Date.now(), th: String(th) }; };
const err = m => { S.errCount++; S.lastErr = { t: Date.now(), m: String(m).slice(0, 200) }; };
const dur = ms => { const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? d + " يوم " + (h % 24) + " س" : h ? h + " س " + (m % 60) + " د" : m + " د"; };
const clock = t => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const ltr = x => "\u2066" + x + "\u2069";
const place = th => { const n = threadName(th); return (n ? "«" + n + "»" : "مجموعة") + " — المعرّف: " + ltr(th); };
// لقطة تُحفظ دوريًا لتُعرض في رسالة الاتصال التالية (حتى لو انهار البرنامج فجأة)
function snapshot() { return { since: S.since, at: Date.now(), events: S.events, cmds: S.cmds, sends: S.sends, lastEvent: S.lastEvent, lastCmd: S.lastCmd, lastErr: S.lastErr }; }
function startSaving(store) { setInterval(() => { try { store.set("status:last", snapshot()); } catch (e) { /* لا شيء */ } }, 2 * 60 * 1000); }
function previous(store) {
    const p = store.get("status:last", null); if (!p) return null;
    const L = ["📜 الجلسة السابقة: عملت " + dur(p.at - p.since) + " وآخر لقطة " + ltr(new Date(p.at).toLocaleString("en-GB", { timeZone: "Africa/Tunis" })),
        "📊 أحداث: " + p.events + " | أوامر: " + p.cmds + " | رسائل مرسلة: " + p.sends];
    if (p.lastEvent) L.push("📥 آخر نشاط: " + clock(p.lastEvent.t) + " في " + place(p.lastEvent.th));
    if (p.lastCmd) L.push("⌨️ آخر أمر: «" + p.lastCmd.name + "» " + clock(p.lastCmd.t));
    if (p.lastErr) L.push("⚠️ آخر خطأ: " + p.lastErr.m);
    L.push("⏳ مدة الانقطاع بين الجلستين: " + dur(Date.now() - p.at));
    return L.join("\n");
}
function listenLine() {
    if (!S.firstAt) return "📡 الاستماع: لم يصل أي حدث بعد منذ الدخول (" + dur(Date.now() - S.since) + ")";
    return "📡 الاستماع: آخر حدث قبل " + dur(Date.now() - S.lastAny.t) + " (نوعه: " + ltr(String(S.lastAny.type)) + ")";
}
function report() {
    const now = Date.now(), L = [];
    L.push("⏱️ عمل قبل الخروج: " + dur(now - S.since) + " — منذ " + ltr(new Date(S.since).toLocaleString("en-GB", { timeZone: "Africa/Tunis" })));
    L.push(listenLine());
    L.push("📊 أحداث: " + S.events + " | أوامر: " + S.cmds + " | رسائل مرسلة: " + S.sends + " | فاشلة: " + S.sendFail);
    if (S.lastEvent) L.push("📥 آخر نشاط وصلني: " + clock(S.lastEvent.t) + " في " + place(S.lastEvent.th));
    if (S.lastCmd) L.push("⌨️ آخر أمر: «" + S.lastCmd.name + "» " + clock(S.lastCmd.t) + " في " + place(S.lastCmd.th));
    if (S.lastSend) L.push("📤 آخر إرسال ناجح: " + clock(S.lastSend.t) + " في " + place(S.lastSend.th));
    if (S.lastErr) L.push("⚠️ آخر خطأ، عدد الأخطاء: " + S.errCount + " — " + clock(S.lastErr.t) + " — " + S.lastErr.m);
    L.push("🔧 المكتبة: " + ltr(S.lib) + " | الدخول: " + S.login);
    L.push("🧠 الذاكرة: " + ltr(Math.round(process.memoryUsage().rss / 1048576) + "MB"));
    return L.join("\n");
}
module.exports = { listenLine, setOnFirst, place, startSaving, previous, snapshot, ltr, dur, bind, ev, cmd, send, err, report, S };
