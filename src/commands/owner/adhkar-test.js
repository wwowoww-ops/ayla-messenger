const A = require("../../lib/adhkar");
module.exports = {
    name: "اذكار_تجربة", aliases: ["adhkartest"], level: 2, cooldown: 10, scope: "group",
    description: "يرسل ذكر الآن لهذه المجموعة فقط للتجربة (الأنواع: morning duha noon evening night sleep friday)", usage: "اذكار_تجربة morning",
    async run(ctx) {
        const slot = A.SLOTS.find(s => s.id === (ctx.args[0] || "morning"));
        if (!slot) return ctx.reply("❌ نوع غير معروف. الأنواع: " + A.SLOTS.map(s => s.id).join(" "));
        const n = await A.run(ctx.api, ctx.store, slot, A.tunisNow(), ctx.event.threadID);
        if (!n) return ctx.reply("⚠️ لم تُرسَل (قد تكون الأذكار موقوفة هنا أو المجموعة خارج آخر 50 محادثة).");
    }
};
