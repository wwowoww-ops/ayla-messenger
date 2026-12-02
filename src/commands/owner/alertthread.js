module.exports = {
    name: "تنبيهات_هنا", aliases: ["alerthere"], level: 2, cooldown: 5, scope: "group",
    description: "يجعل هذه المجموعة مكان تنبيهات الطوارئ للمطوّر (بدل الخاص)", usage: "تنبيهات_هنا | تنبيهات_هنا الغاء",
    async run(ctx) {
        if (/^(الغاء|إلغاء|off)$/.test(ctx.args[0] || "")) { ctx.store.del("alertThread"); return ctx.reply("✅ أُلغي مكان التنبيهات."); }
        ctx.store.set("alertThread", String(ctx.event.threadID));
        return ctx.reply("✅ (وأيضًا: أي مجموعة اسمها يحوي كلمة «تنبيهات» يعثر عليها البوت تلقائيًا بعد كل إعادة تشغيل.)\n✅ ستصل تنبيهات الطوارئ إلى هذه المجموعة، وهي لا تتجمّد أبدًا.\n↳ الأفضل أن تكون مجموعة فيها أنت والبوت فقط.");
    }
};
