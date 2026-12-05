// إشعار تيليجرام عند دخول البوت لمجموعة جديدة أو إخراجه منها، مع معلومات عن المجموعة
const tg = require("../lib/tgalert");
const seen = new Map();
const ltr = x => "⁦" + x + "⁩";
module.exports = {
    name: "bot-joined", types: ["log:subscribe", "log:unsubscribe"],
    async onEvent(ctx, event) {
        const { api } = ctx;
        if (!tg.conf()) return;
        const me = String(api.getCurrentUserID()), tid = String(event.threadID), d = event.logMessageData || {};
        const k = event.logMessageType + tid;
        if (Date.now() - (seen.get(k) || 0) < 10 * 60 * 1000) return;
        let name = null; try { name = require("../lib/status").place(tid); } catch (e) { /* لا شيء */ }
        if (event.logMessageType === "log:subscribe") {
            if (!(d.addedParticipants || []).some(x => String(x.userFbId) === me)) return;
            seen.set(k, Date.now());
            await new Promise(r => setTimeout(r, 4000));                       // نترك المعلومات تتحدّث
            const info = await api.getThreadInfo(tid).catch(() => null);
            const members = info && Array.isArray(info.participantIDs) ? info.participantIDs.length : "؟";
            const admins = info && Array.isArray(info.adminIDs) ? info.adminIDs.map(a => String(a.id || a)) : [];
            let by = "؟"; try { if (event.author) by = await ctx.nameOf(event.author) + " " + ltr(event.author); } catch (e) { by = String(event.author || "؟"); }
            const L = ["➕ دخلت مجموعة جديدة", "🏷️ الاسم: " + ((info && (info.threadName || info.name)) || "بلا اسم"), "🆔 المعرّف: " + ltr(tid), "👥 الأعضاء: " + members,
                "🛡️ المشرفون: " + (admins.length || "؟") + " | أنا مشرف: " + (admins.includes(me) ? "نعم" : "لا"),
                "✋ الموافقة على الأعضاء: " + (info && info.approvalMode ? "مفعّلة" : "غير مفعّلة / غير معروف"), "👤 أضافني: " + by,
                "🕒 " + ltr(new Date().toLocaleString("en-GB", { timeZone: "Africa/Tunis" }))];
            tg.notify(L.join("\n"), { inline_keyboard: [[{ text: "📋 طلبات الانضمام", callback_data: "v:" + tid }]] });
        } else {
            if (String(d.leftParticipantFbId) !== me) return;
            seen.set(k, Date.now());
            let by = ""; try { if (event.author && String(event.author) !== me) by = "\n👤 بواسطة: " + await ctx.nameOf(event.author) + " " + ltr(event.author); } catch (e) { /* لا شيء */ }
            tg.notify("➖ خرجت أو أُخرجت من مجموعة\n🏷️ " + (name || tid) + "\n🆔 " + ltr(tid) + by);
        }
    }
};
