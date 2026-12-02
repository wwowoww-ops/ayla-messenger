const { send } = require("../../lib/util");
module.exports = {
    name: "راسلني", aliases: ["خاص", "dm"], level: 0, cooldown: 30,
    description: "يرسل لك آيلا رسالة في الخاص (المطوّر: خاص معرّف نص)", usage: "راسلني [نص]",
    async run(ctx) {
        let to = String(ctx.event.senderID), text = ctx.rest;
        if (ctx.isOwner && /^\d{8,}$/.test(ctx.args[0] || "")) { to = ctx.args[0]; text = ctx.args.slice(1).join(" "); }
        const body = "🌸 أهلًا " + (await ctx.nameOf(to)) + "، هذه آيلا في الخاص" + (text ? "\n━━━━━━━━━━━━━━━━━━\n" + text : "\n💬 اكتب لي هنا أي شيء أو «اوامر» لقائمة الأوامر.");
        const ok = await send(ctx.api, body, to);
        console.log("[خاص] إلى " + to + " ←", ok ? JSON.stringify(ok).slice(0, 200) : "فشل");
        if (!ok || (typeof ok === "object" && !ok.messageID)) return ctx.reply("⚠️ فيسبوك لم يسلّم الرسالة في الخاص (لا يوجد معرّف رسالة).\n↳ افتح محادثة معي في ماسنجر وأرسل لي أي رسالة أولًا، ثم أعد الأمر.");
        if (ctx.event.isGroup) return ctx.reply("📩 قبل فيسبوك الإرسال لك في الخاص.\n↳ إن لم تظهر: افتح ماسنجر ← الإعدادات ← «طلبات الرسائل» ← «الرسائل غير المرغوب فيها»، وأرسل لي أنت رسالة أولًا.");
    }
};
