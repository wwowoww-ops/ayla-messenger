const P = require("../../lib/pinterest");
const img = require("../../lib/img");
module.exports = {
    name: "بنترست", aliases: ["pinterest", "pin", "بينترست"], level: 0, category: "pic", scope: "any", cooldown: 20,
    description: "البحث عن صور في بنترست (عدد الصور اختياري من 1 إلى 6)", usage: "بنترست انمي بنات 4",
    async run(ctx) {
        const args = ctx.args.slice(); let n = 4;
        const last = String(args[args.length - 1] || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
        if (args.length > 1 && /^\d{1,2}$/.test(last)) { n = Math.max(1, Math.min(6, +last)); args.pop(); }
        const q = args.join(" ").trim();
        if (!q) return ctx.reply("🔎 اكتب ما تبحث عنه\n↳ " + ctx.prefix + "بنترست انمي\n↳ " + ctx.prefix + "بنترست خلفيات بنفسجية 5");
        let rows;
        try { rows = await P.search(q, n + 3); } catch (e) { console.error("[بنترست]", e && e.message); return ctx.reply("❌ تعذّر البحث في بنترست الآن\n↳ قد يكون مشغولًا أو حاجبًا للطلب، أعد المحاولة بعد قليل."); }
        if (!rows.length) return ctx.reply("😔 لم أجد نتائج لـ «" + q + "»\n↳ جرّب كلمة أخرى (الإنجليزية تعطي نتائج أكثر).");
        const bufs = [];
        for (const r of rows) {
            if (bufs.length >= n) break;
            try { bufs.push(await img.fetchBuf(r.url, 15000)); } catch (e) { /* التالي */ }
        }
        if (!bufs.length) return ctx.reply("❌ وجدت نتائج لكن تعذّر تنزيل الصور، أعد المحاولة.");
        const info = await img.sendImages(ctx.api, bufs, "📌 بنترست: " + q + "\n🖼️ " + bufs.length + " صورة", ctx.event.threadID, ctx.event.messageID);
        if (!info) return ctx.reply("⚠️ نزّلت الصور لكن فشل إرسالها، أعد المحاولة.");
        return info;
    }
};
