// خروج عضو: منع الخروج (يعيد من خرج بنفسه، مفعّل افتراضيًا) ثم التوديع (يميّز الخروج من الطرد)
const { isOn } = require("../lib/toggle");
const safety = require("../lib/safety");
const L = "━━━━━━━━━━━━━━━━━━";
module.exports = {
    name: "leave", types: ["log:unsubscribe"],
    async onEvent(ctx, event) {
        const { api, store } = ctx;
        const threadID = String(event.threadID);
        const left = String((event.logMessageData && event.logMessageData.leftParticipantFbId) || "");
        const me = String(api.getCurrentUserID());
        if (!left || left === me) return;
        const voluntary = String(event.author || "") === left;
        const name = (await ctx.nameOf(left)).split(" ")[0];
        const p = ctx.prefix || "";

        let failNote = "";                       // يُدمج مع التوديع في رسالة واحدة إن فشلت الإعادة
        if (voluntary && isOn(store, "antiout", threadID, true)) {
            if (!safety.allowAction()) console.error("[منع الخروج] تجاوزتُ حد الأفعال المؤقت، لم أُعد " + left);
            else {
                require("./welcome").recent.set("restored:" + threadID + ":" + left, Date.now()); // حتى لا يُرحَّب به كعضو جديد
                const W = require("./welcome");
                let err = await new Promise(res => api.addUserToGroup(left, threadID, e => res(e || null)));
                // التحقق: فيسبوك قد يعيد خطأً وقد أضاف العضو، أو يتأخر تحديث القائمة. نعتمد على حدث "انضمّ" أو ظهوره في المجموعة، ونعيد الفحص عدة مرات
                let confirmed = false, unknown = false;
                for (const wait of process.env.AYLA_TEST ? [0] : [2500, 3000, 4000, 5000]) {
                    await new Promise(r => setTimeout(r, wait));
                    const seen = W.recent.get("seen:" + threadID + ":" + left);
                    if (seen && Date.now() - seen < 60000) { confirmed = true; break; }
                    const ti = await api.getThreadInfo(threadID).catch(() => null);
                    if (!ti || !Array.isArray(ti.participantIDs)) { unknown = true; continue; }
                    unknown = false;
                    if (ti.participantIDs.map(String).includes(left)) { confirmed = true; break; }
                }
                if (confirmed) err = null;
                else if (!err && unknown) err = null;                 // تعذّر التحقق ولم يُرجع فيسبوك خطأً: نفترض النجاح
                else if (!err) err = new Error("لم يظهر العضو في المجموعة بعد الإضافة");
                if (!err) return ctx.send(ctx.mention(["🌸 ما في خروج بهالسهولة!\n" + L + "\n👤 ", { id: left, name }, "\n🔁 تمت إعادته إلى المجموعة\n📌 لإيقاف هذه الميزة اكتب: " + p + "منع_الخروج\n" + L + "\n😄 البيت بيتك، تعال وقت ما تشاء"]));   // نجحت الإعادة: رسالة الإعادة فقط، بلا توديع
                require("./welcome").recent.delete("restored:" + threadID + ":" + left);
                console.error("[منع الخروج] فشلت إعادة " + left + ":", err && (err.message || err.error || err));
                failNote = "\n⚠️ حاولت إعادته لكن لم أنجح\n↳ غالبًا أنه حظر البوت، أو إعداداته تمنع الإضافة، أو المجموعة تتطلب موافقة الأدمن.";
            }
        }
        if (!isOn(store, "farewell", threadID, true)) return failNote ? ctx.send("👤 " + name + " غادر المجموعة" + failNote) : undefined;
        const info = await api.getThreadInfo(threadID).catch(() => null);
        const count = info && Array.isArray(info.participantIDs) ? info.participantIDs.length : 0;
        const tail = count ? "\n👥 عدد الأعضاء الآن: " + count : "";
        if (voluntary) return ctx.send("👋 وداعًا يا " + name + "\n" + L + "\n🚪 غادر المجموعة بنفسه" + tail + failNote + "\n" + L + "\n🌸 نتمنى له التوفيق أينما ذهب، وأبوابنا مفتوحة له دائمًا.");
        return ctx.send("🚪 تم إخراج " + name + " من المجموعة\n" + L + "\n🛡️ بقرار من الإدارة" + tail + "\n" + L + "\n📌 نرجو من الجميع الالتزام بقوانين المجموعة.");
    }
};
