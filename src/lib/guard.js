// حارس الطوارئ: (1) تايم أوت لمن يرسل أوامر كثيرة بسرعة، (2) تجميد تلقائي لمجموعة يُغرق فيها البوت بالأوامر،
// (3) تجميد شامل إذا توالى فشل الإرسال (علامة تقييد من فيسبوك). التجميد يبقى حتى يرجعه المطوّر بالأمر: طوارئ تشغيل
const cfg = require("../core/config");
const store = require("../core/store");

const USER_MAX = 6, USER_WIN = 20000;            // أكثر من 6 أوامر خلال 20 ثانية ← تايم أوت
const USER_TO = [60e3, 5 * 60e3, 15 * 60e3];     // مدد التايم أوت المتصاعدة
const USER_FORGET = 30 * 60e3;                   // تُنسى المخالفات بعد نصف ساعة هدوء
const THREAD_MAX = 30, THREAD_WIN = 30000;       // أكثر من 30 أمرًا خلال 30 ثانية في مجموعة ← تجميد المجموعة
const FAIL_MAX = 6;                              // 6 إخفاقات إرسال متتالية ← تجميد شامل

const users = new Map(), threads = new Map();
let fails = 0, api = null;
const bindApi = a => { api = a; if (!finder) { setTimeout(findAlertGroup, 20000); finder = setInterval(findAlertGroup, 10 * 60 * 1000); } };
const ALERT_NAME = (process.env.ALERT_NAME || "تنبيهات").trim();   // أي مجموعة اسمها يحوي هذه الكلمة تصبح مكان التنبيهات
let alertByName = null;
const alertThread = () => alertByName || store.get("alertThread", null);
const nrm = x => String(x || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").toLowerCase();
// يبحث عن مجموعة التنبيهات بالاسم (عند التشغيل ثم كل 10 دقائق) فلا يضيع الإعداد بعد إعادة التشغيل
function findAlertGroup() {
    if (!api) return;
    try {
        api.getThreadList(50, null, ["INBOX"], (e, l) => {
            if (e || !Array.isArray(l)) return;
            const g = l.find(t => t.isGroup && nrm(t.name || t.threadName).includes(nrm(ALERT_NAME)));
            if (g && String(g.threadID) !== String(alertByName)) { alertByName = String(g.threadID); console.log("[طوارئ] مجموعة التنبيهات: " + (g.name || g.threadName) + " (" + alertByName + ")"); }
        });
    } catch (x) { /* لا شيء */ }
}
let finder = null;

const isOwnerThread = id => cfg.owners.includes(String(id)) || String(id) === String(alertThread());

// ===== حالة التجميد (محفوظة، تبقى بعد إعادة التشغيل) =====
const globalFrozen = () => store.get("emerg:global", null);
const threadFrozen = t => store.get("emerg:t:" + t, null);
// هل يُمنع الإرسال لهذه المحادثة؟ (محادثات المطوّر الخاصة مستثناة حتى يصله التنبيه ويستطيع الرد)
function sendBlocked(thread) {
    thread = String(thread);
    if (isOwnerThread(thread)) return false;
    return !!(globalFrozen() || threadFrozen(thread));
}
// هل نتجاهل رسالة هذا المرسل؟
function ignoreMessage(thread, sid) {
    if (cfg.owners.includes(String(sid))) return false;
    return !!(globalFrozen() || threadFrozen(String(thread)));
}

function notifyOwners(text) {
    if (!api) return;
    const { send } = require("./util");
    const to = new Set(cfg.owners.map(String)); if (alertThread()) to.add(String(alertThread()));
    for (const o of to) { try { send(api, text, o); } catch (e) { /* لا شيء */ } }
}
function freezeThread(thread, why, by) {
    thread = String(thread);
    if (threadFrozen(thread)) return false;
    store.set("emerg:t:" + thread, { at: Date.now(), why, by: by || "auto" });
    console.error("[طوارئ] تجميد المجموعة " + thread + ": " + why);
    if (by === "auto" || !by) notifyOwners("🚨 طوارئ تلقائية\n📍 جُمّد البوت في المجموعة: " + thread + "\n❗ السبب: " + why + "\n↳ للإرجاع (من أي مكان): طوارئ تشغيل " + thread);
    if (by === "auto" || !by) { try { let pl = thread; try { pl = require("./status").place(thread); } catch (x) { /* لا شيء */ } require("./tgalert").notify("🚨 طوارئ تلقائية\n📍 جُمّد البوت في: " + pl + "\n❗ السبب: " + why, { inline_keyboard: [[{ text: "▶️ إرجاع التشغيل لهذه المجموعة", callback_data: "r:" + thread }]] }); } catch (e) { /* لا شيء */ } }
    return true;
}
function freezeAll(why, by) {
    if (globalFrozen()) return false;
    store.set("emerg:global", { at: Date.now(), why, by: by || "auto" });
    console.error("[طوارئ] تجميد شامل: " + why);
    if (by === "auto" || !by) notifyOwners("🚨 طوارئ تلقائية\n⛔ جُمّد البوت في كل المجموعات\n❗ السبب: " + why + "\n↳ بعد التأكد من سلامة الحساب أرسل: طوارئ تشغيل كل");
    if (by === "auto" || !by) { try { require("./tgalert").notify("🚨 طوارئ تلقائية\n⛔ جُمّد البوت في كل المجموعات\n❗ السبب: " + why, { inline_keyboard: [[{ text: "▶️ إرجاع التشغيل للكل", callback_data: "r:all" }]] }); } catch (e) { /* لا شيء */ } }
    return true;
}
function resumeThread(thread) { thread = String(thread); const had = !!threadFrozen(thread); store.del("emerg:t:" + thread); return had; }
function resumeAll() { const had = !!globalFrozen(); store.del("emerg:global"); fails = 0; return had; }
const frozenThreads = () => store.keys("emerg:t:").map(k => k.slice(8));

// ===== تايم أوت المستخدم =====
// يُستدعى لكل أمر معروف. يرجع {blocked, first, secs}
function userCommand(sid, thread) {
    const now = Date.now();
    let u = users.get(sid);
    if (!u) { u = { times: [], until: 0, level: 0, last: now }; users.set(sid, u); }
    if (now - u.last > USER_FORGET) u.level = 0;
    u.last = now;
    if (now < u.until) return { blocked: true, first: false, secs: Math.ceil((u.until - now) / 1000) };
    u.times = u.times.filter(t => now - t < USER_WIN); u.times.push(now);
    if (u.times.length > USER_MAX) {
        const d = USER_TO[Math.min(u.level, USER_TO.length - 1)];
        u.level++; u.until = now + d; u.times = [];
        if (users.size > 3000) users.clear();
        return { blocked: true, first: true, secs: Math.round(d / 1000) };
    }
    // إغراق المجموعة كلها
    const key = String(thread);
    let t = threads.get(key) || [];
    t = t.filter(x => now - x < THREAD_WIN); t.push(now); threads.set(key, t);
    if (t.length > THREAD_MAX) { threads.delete(key); freezeThread(key, "أكثر من " + THREAD_MAX + " أمرًا خلال " + THREAD_WIN / 1000 + " ثانية"); return { blocked: true, first: false, secs: 0, frozen: true }; }
    return { blocked: false };
}

// ===== مراقبة نتائج الإرسال =====
function noteSend(ok, thread) {
    if (isOwnerThread(thread)) return;
    if (ok) { fails = 0; return; }
    if (++fails >= FAIL_MAX) { fails = 0; freezeAll("فشل إرسال " + FAIL_MAX + " رسائل متتالية (قد يكون الحساب مقيَّدًا من فيسبوك)"); }
}

module.exports = { alertThread, bindApi, sendBlocked, ignoreMessage, userCommand, noteSend, freezeThread, freezeAll, resumeThread, resumeAll, frozenThreads, globalFrozen, threadFrozen };
