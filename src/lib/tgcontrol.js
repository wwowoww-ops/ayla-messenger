// لوحة تحكم عبر تيليجرام (تعمل حتى لو خرج حساب فيسبوك): أوامر + استقبال كوكيز جديدة + أزرار الطوارئ.
// تقبل فقط المحادثة المسجّلة في telegram.json (chatId).
const crypto = require("crypto");
const tg = require("./tgalert");
const A = require("../core/appstate");
let ctx = null, running = false;

async function call(method, body, ms) {
    const c = tg.conf(); if (!c) throw new Error("no conf");
    const r = await fetch("https://api.telegram.org/bot" + c.token + "/" + method, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(ms || 20000) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(method + ": " + (j.description || r.status));
    return j.result;
}
let cur = null; // المحادثة التي جاء منها التحديث الحالي (الرد يعود إليها)
const say = (text, extra) => tg.notify(text, extra, cur);
const ltr = x => "⁦" + x + "⁩";

function envHash(src) { return src ? crypto.createHash("sha1").update(JSON.stringify(src)).digest("hex") : "none"; }

async function saveCookies(state) {
    const { store, source, restart } = ctx;
    store.set("tgstate", { state, envHash: envHash(source()), at: Date.now() });
    store.del("dead"); store.del("starts"); store.del("appstate");
    await store.flush();
    await say("✅ حُفظت الكوكيز الجديدة (" + state.length + " كوكي).\n🔄 أعيد تشغيل البوت الآن، وسيصلك «🟢 متصل» إن نجح الدخول.");
    setTimeout(() => restart("cookies from telegram"), 2500);
}

async function fileText(fileId) {
    const c = tg.conf(); const f = await call("getFile", { file_id: fileId });
    const r = await fetch("https://api.telegram.org/file/bot" + c.token + "/" + f.file_path, { signal: AbortSignal.timeout(20000) });
    return await r.text();
}

const HELP = "🎛️ أوامر التحكم:\n/status — الحالة والتقرير\n/verify [معرّف] — فحص قاطع للاستقبال والإرسال\n/groups — آخر المجموعات ومعرّفاتها\n/frozen — المجمَّدة حاليًا\n/freeze <معرّف> — تجميد مجموعة\n/resume <معرّف|all> — إرجاع مجموعة أو الكل\n/say <معرّف> <نص> — إرسال رسالة لمجموعة\n/restart — إعادة تشغيل البوت\n/id — معرّف هذه المحادثة\n\n🍪 لتحديث الكوكيز: أرسل هنا نص الكوكيز أو ملف appstate.json مباشرة (أحذف رسالتك بعدها تلقائيًا).";

async function command(text) {
    const [cmd0, ...rest] = text.trim().split(/\s+/); const cmd = cmd0.split("@")[0].toLowerCase();
    const api = ctx.api(), guard = require("./guard"), st = require("./status");
    const needApi = () => { if (!api) { say("⛔ حساب فيسبوك غير متصل الآن."); return false; } return true; };
    switch (cmd) {
        case "/start": case "/help": return say(HELP);
        case "/id": return say("🆔 " + ltr(String(ctx.chatId)));
        case "/status": {
            const dead = ctx.store.get("dead", null);
            return say((api ? "🟢 متصل" : "🔴 غير متصل" + (dead ? " — " + String(dead.reason).slice(0, 150) : "")) + "\n" + st.report() +
                "\n🧊 مجمَّدة: " + (guard.globalFrozen() ? "كل المجموعات" : (guard.frozenThreads().length || "لا شيء")));
        }
        case "/verify": {
            if (!needApi()) return;
            const th = rest[0] || (guard.alertThread && guard.alertThread());
            const L = [st.listenLine()];
            const age = st.S.lastAny ? Date.now() - st.S.lastAny.t : null;
            L.push(age === null ? "❌ الاستقبال: لم يصل أي حدث إطلاقًا" : age < 5 * 60 * 1000 ? "✅ الاستقبال: وصلني حدث قبل " + st.dur(age) : "⚠️ الاستقبال: آخر حدث قبل " + st.dur(age) + " (قد يكون الهدوء فقط)");
            if (!th) { L.push("ℹ️ لاختبار الإرسال اكتب: /verify <معرّف مجموعة> (أو حدّد مجموعة التنبيهات بالأمر تنبيهات_هنا)."); return say(L.join("\n")); }
            const code = "اختبار-" + Math.floor(1000 + Math.random() * 9000);
            await say(L.join("\n") + "\n⏳ أرسل رسالة اختبار «" + code + "» إلى " + ltr(th) + " وأتحقق من وصولها…");
            const sent = await new Promise(res => { try { api.sendMessage(code, String(th), (e, i) => res(e ? { err: e } : i || {})); } catch (e) { res({ err: e }); } });
            if (sent.err) return say("❌ الإرسال: رفضه فيسبوك — " + String(sent.err.error || sent.err.message || sent.err).slice(0, 200));
            const mid = sent.messageID || sent.messageId;
            await new Promise(r => setTimeout(r, 6000));
            const seen = await new Promise(res => { try { api.getThreadHistory(String(th), 8, null, (e, h) => res(e || !Array.isArray(h) ? null : h)); } catch (e) { res(null); } });
            const found = seen && seen.some(m => (mid && String(m.messageID) === String(mid)) || String(m.body || "") === code);
            return say((mid ? "✅ الإرسال: أعاد فيسبوك رقم الرسالة" : "⚠️ الإرسال: لم يعد فيسبوك رقمًا") + "\n" + (seen === null ? "❔ التحقق من السجل: تعذّر جلبه" : found ? "✅ الدليل القاطع: الرسالة ظاهرة في سجل المجموعة، فالإرسال يعمل فعلًا. تأكد أنك تراها في فيسبوك." : "❌ الرسالة غير ظاهرة في سجل المجموعة: الإرسال لا يصل فعليًا."));
        }
        case "/frozen": { const f = guard.frozenThreads(); return say(guard.globalFrozen() ? "⛔ التجميد شامل لكل المجموعات" : f.length ? "🧊 المجمَّدة:\n" + f.map(x => "• " + st.place(x && x.id || x)).join("\n") : "لا توجد مجموعات مجمَّدة."); }
        case "/restart": await say("🔄 أعيد التشغيل…"); return setTimeout(() => ctx.restart("telegram /restart"), 1500);
        case "/groups": {
            if (!needApi()) return;
            return api.getThreadList(15, null, ["INBOX"], (e, list) => {
                if (e || !Array.isArray(list)) return say("❌ تعذّر جلب القائمة: " + String(e && (e.error || e.message) || "").slice(0, 150));
                say("📋 آخر المحادثات:\n" + list.filter(t => t.isGroup).map(t => "• " + (t.name || "بلا اسم") + " — " + ltr(t.threadID)).join("\n"));
            });
        }
        case "/freeze": { const id = rest[0]; if (!id) return say("اكتب: /freeze <معرّف>"); return say(guard.freezeThread(id, "تجميد من تيليجرام", "tg") ? "🧊 جُمّدت " + ltr(id) : "هي مجمَّدة أصلًا."); }
        case "/resume": { const id = rest[0]; if (!id) return say("اكتب: /resume <معرّف|all>"); return say((id === "all" ? guard.resumeAll() : guard.resumeThread(id)) ? "▶️ أُرجع التشغيل." : "لم تكن مجمَّدة."); }
        case "/say": {
            if (!needApi()) return; const id = rest.shift(), msg = rest.join(" ");
            if (!id || !msg) return say("اكتب: /say <معرّف> <النص>");
            if (!/^\d{6,}$/.test(id)) return say("❌ المعرّف غير صالح. استعمل الأرقام من /groups.");
            if (require("./guard").sendBlocked(id)) return say("🧊 هذه المجموعة مجمَّدة (طوارئ). أرجعها بـ /resume " + id + " ثم أعد المحاولة.");
            const r = await require("./util").send(api, msg, String(id));
            if (!r) return say("❌ لم يُرسَل: إما مكرَّرة خلال ثوانٍ، أو فشل الإرسال من فيسبوك (قد يكون الحساب مقيَّدًا).");
            const mid = r.messageID || r.messageId;
            return say(mid ? "✅ أُرسلت (تأكد فيسبوك من التسليم)." : "⚠️ لم يعطِ فيسبوك رقمًا لتأكيد التسليم، أي أن الرسالة غالبًا **لم تصل** (الحساب مقيَّد أو المحادثة غير متاحة للبوت).");
        }
        default: return say("أمر غير معروف. أرسل /help");
    }
}

const allowed = () => (tg.conf() || { allowed: [] }).allowed;
async function onUpdate(u) {
    if (u.callback_query) {
        const q = u.callback_query, from = q.message && q.message.chat && String(q.message.chat.id);
        if (!from || !allowed().includes(from)) return;
        cur = from;
        call("answerCallbackQuery", { callback_query_id: q.id }).catch(() => {});
        const d = String(q.data || ""), guard = require("./guard");
        if (d.startsWith("r:")) { const id = d.slice(2); const ok = id === "all" ? guard.resumeAll() : guard.resumeThread(id); return say(ok ? "▶️ أُرجع التشغيل" + (id === "all" ? " لكل المجموعات" : " للمجموعة " + ltr(id)) : "كانت مفعّلة أصلًا."); }
        return;
    }
    const m = u.message; if (!m || !m.chat || !allowed().includes(String(m.chat.id))) return;
    cur = String(m.chat.id);
    const text = m.text || m.caption || "";
    // ملف appstate
    if (m.document) {
        try {
            const raw = await fileText(m.document.file_id); const n = A.normalize(raw);
            if (n && A.hasSession(n)) { call("deleteMessage", { chat_id: m.chat.id, message_id: m.message_id }).catch(() => {}); return saveCookies(n); }
            return say("❌ الملف لا يحوي كوكيز صالحة (لا بد من c_user و xs).");
        } catch (e) { return say("❌ تعذّرت قراءة الملف: " + e.message); }
    }
    if (text[0] === "/") { if (Date.now() / 1000 - (m.date || 0) > 300) return; return command(text); } // لا ننفّذ أوامر قديمة
    // نص كوكيز
    if (/c_user/.test(text) && /xs/.test(text)) {
        const n = A.normalize(text);
        call("deleteMessage", { chat_id: m.chat.id, message_id: m.message_id }).catch(() => {});
        if (n && A.hasSession(n)) return saveCookies(n);
        return say("❌ لم أفهم الكوكيز: لا بد من وجود c_user و xs.");
    }
}

async function loop() {
    let backoff = 2000;
    while (running) {
        try {
            const off = ctx.store.get("tg:offset", 0) || 0;
            const ups = await call("getUpdates", { offset: off, timeout: 25, allowed_updates: ["message", "callback_query"] }, 40000);
            backoff = 2000;
            for (const u of ups) {
                ctx.store.set("tg:offset", u.update_id + 1); await ctx.store.flush();   // قبل التنفيذ حتى لا يتكرر أمر مثل /restart
                try { await onUpdate(u); } catch (e) { console.error("[tgcontrol]", e && e.message); }
            }
        } catch (e) { console.error("[tgcontrol] " + (e && e.message)); await new Promise(r => setTimeout(r, backoff)); backoff = Math.min(backoff * 2, 60000); }
    }
}

// opts: { store, api: () => api|null, source: () => مصدر الكوكيز من البيئة, restart: reason => void }
function start(opts) {
    const c = tg.conf(); if (!c || !c.control || running) return false;
    ctx = Object.assign({ chatId: c.chatId }, opts); running = true;
    loop(); return true;
}
module.exports = { start, envHash };
