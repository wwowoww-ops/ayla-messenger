const guard = require("../../lib/guard");
const fmt = o => o ? new Date(o.at).toLocaleString("ar-TN", { timeZone: "Africa/Tunis" }) + " — " + o.why : "";
module.exports = {
    name: "طوارئ", aliases: ["emergency"], level: 1, cooldown: 3,
    description: "إيقاف/إرجاع البوت للطوارئ (الإرجاع للمطوّر فقط)", usage: "طوارئ ايقاف | طوارئ تشغيل [كل|رقم_مجموعة] | طوارئ حالة",
    async run(ctx) {
        const a = ctx.args[0] || "", b = ctx.args[1] || "", tid = String(ctx.event.threadID);
        if (/^(ايقاف|إيقاف|off)$/.test(a)) {
            if (/^(كل|الكل|all)$/.test(b)) {
                if (!ctx.isOwner) return ctx.reply("🔐 الإيقاف الشامل للمطوّر فقط.");
                guard.freezeAll("إيقاف يدوي من المطوّر", "owner");
                return ctx.reply("⛔ جُمّد البوت في كل المجموعات.\n↳ للإرجاع: طوارئ تشغيل كل");
            }
            if (!ctx.event.isGroup) return ctx.reply("👥 داخل مجموعة فقط.");
            await ctx.reply("⛔ جُمّد البوت في هذه المجموعة للطوارئ.\n↳ لا يرجعه إلا المطوّر: طوارئ تشغيل");
            guard.freezeThread(tid, "إيقاف يدوي", "manual");
            return;
        }
        if (/^(تشغيل|on)$/.test(a)) {
            if (!ctx.isOwner) return ctx.reply("🔐 إرجاع البوت من الطوارئ للمطوّر فقط.");
            if (/^(كل|الكل|all)$/.test(b)) { const h = guard.resumeAll(); return ctx.reply(h ? "✅ رُفع التجميد الشامل." : "ℹ️ لا يوجد تجميد شامل."); }
            const t = /^\d+$/.test(b) ? b : tid;
            const h = guard.resumeThread(t);
            return ctx.reply(h ? "✅ رجع البوت للعمل في المجموعة " + t : "ℹ️ هذه المجموعة ليست مجمَّدة.");
        }
        if (!ctx.isOwner) return ctx.reply("🚨 الطوارئ: " + (guard.threadFrozen(tid) ? "مجمَّد" : "الوضع طبيعي"));
        const g = guard.globalFrozen(), ts = guard.frozenThreads();
        return ctx.reply("🚨 حالة الطوارئ\n━━━━━━━━━━━━━━━━━━\n⛔ شامل: " + (g ? fmt(g) : "لا") + "\n📍 مجموعات مجمَّدة: " + (ts.length ? "\n" + ts.map(t => "• " + t + " — " + fmt(guard.threadFrozen(t))).join("\n") : "لا"));
    }
};
