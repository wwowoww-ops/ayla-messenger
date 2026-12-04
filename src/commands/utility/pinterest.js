const P = require("../../lib/pinterest");
const img = require("../../lib/img");
const ui = require("../../lib/ui");
const FOOT = "\n✦ المطور: أبو هريرة";
module.exports = {
    name: "بنترست", aliases: ["pinterest", "pin", "بينترست"], level: 0, category: "pic", scope: "any", cooldown: 20,
    description: "البحث عن صور في بنترست (عدد الصور اختياري من 1 إلى 6)", usage: "بنترست انمي بنات 4",
    async run(ctx) {
        const args = ctx.args.slice(); let n = 4;
        const last = String(args[args.length - 1] || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
        if (args.length > 1 && /^\d{1,2}$/.test(last)) { n = Math.max(1, Math.min(6, +last)); args.pop(); }
        const q = args.join(" ").trim();
        if (!q) return ctx.reply("🔎 اكتب ما تبحث عنه\n↳ " + ctx.prefix + "بنترست انمي\n↳ " + ctx.prefix + "بنترست خلفيات بنفسجية 5");
        let got;
        try { got = await P.more(q, n, new Set()); } catch (e) { console.error("[بنترست]", e && e.message); return ctx.reply("❌ تعذّر البحث في بنترست الآن\n↳ قد يكون مشغولًا أو حاجبًا للطلب، أعد المحاولة بعد قليل."); }
        if (!got.rawCount) return ctx.reply("😔 لم أجد نتائج لـ «" + q + "»\n↳ جرّب كلمة أخرى (الإنجليزية تعطي نتائج أكثر).");
        if (!got.bufs.length) return ctx.reply("❌ وجدت نتائج لكن تعذّر تنزيل الصور، أعد المحاولة.");
        const body = ui.head("pic") + "\n\n📌 بنترست: " + q + "\n🖼️ " + got.bufs.length + " صورة\n💡 تفاعل على الرسالة بأي ريأكشن لأجلب المزيد" + FOOT;
        const info = await img.sendImages(ctx.api, got.bufs, body, ctx.event.threadID, ctx.event.messageID);
        if (!info) return ctx.reply("⚠️ نزّلت الصور لكن فشل إرسالها، أعد المحاولة.");
        const id = info.messageID || info.messageId;
        if (id) require("../../events/pinterest-react").remember(id, { q, n, seen: got.seen });
        return info;
    }
};
