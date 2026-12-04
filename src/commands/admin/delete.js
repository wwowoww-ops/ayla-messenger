// حذف: بالرد على رسالة من رسائل البوت يحذفها للجميع (للأدمن والمطوّر)
module.exports = {
    name: "حذف", aliases: ["unsend", "مسح", "delete"], level: 1, cooldown: 2,
    description: "الرد على رسالة للبوت بكلمة حذف لحذفها", usage: "حذف (بالرد على رسالة البوت)",
    async run(ctx) {
        const rep = ctx.event.messageReply;
        if (!rep || !rep.messageID) return ctx.reply("📝 ردّ على رسالة من رسائلي بكلمة «" + (ctx.prefix || "") + "حذف» لأحذفها.");
        if (String(rep.senderID) !== String(ctx.api.getCurrentUserID())) return ctx.reply("⚠️ أستطيع حذف رسائلي أنا فقط.");
        const err = await new Promise(res => { try { const r = ctx.api.unsendMessage(String(rep.messageID), e => res(e || null)); if (r && r.then) r.then(() => res(null), e => res(e || new Error("فشل"))); } catch (e) { res(e); } });
        if (err) { console.error("[حذف]", err && (err.message || err.error || err)); return ctx.reply("❌ تعذّر حذف الرسالة\n↳ ربما مرّ عليها وقت طويل أو حُذفت بالفعل."); }
        ctx.react("✅");
    }
};
