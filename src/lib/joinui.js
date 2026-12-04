// واجهة قبول/رفض طلبات الانضمام: قائمة + أرقام + الكل + بالرد على القائمة
const J = require("./joinreq");
const OL = require("./ownerlists");
const MAX_ALL = 40, L = "━━━━━━━━━━━━━━━━━━";
const nameOf = async (ctx, id) => { try { return await ctx.nameOf(id); } catch (e) { return "مستخدم"; } };
const digits = t => String(t || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

async function showList(ctx, q, p) {
    if (!q.length) return ctx.reply("📭 لا توجد طلبات انضمام معلّقة\n↳ تأكد أن «الموافقة على الأعضاء الجدد» مفعّلة في إعدادات المجموعة.");
    const shown = q.slice(0, 20);
    let m = "📋 طلبات الانضمام (" + q.length + ")\n" + L + "\n";
    for (let i = 0; i < shown.length; i++) m += (i + 1) + ". " + await nameOf(ctx, shown[i]) + "\n   🆔 " + shown[i] + "\n";
    if (q.length > 20) m += "… و " + (q.length - 20) + " طلب آخر\n";
    const info = await ctx.reply(m + L + "\n💬 ردّ على هذه الرسالة بـ:\n• قبول 1 3 — قبول أرقام محددة\n• قبول الكل\n• رفض 2 — رفض\n• رفض الكل\n(أو اكتب " + p + "قبول <أرقام> / " + p + "رفض <أرقام>)");
    OL.remember(OL.idOf(info), "joinreq", shown.map(id => ({ id })), ctx.event.senderID);
}

// mode: approve | reject ; words: الكلمات بعد اسم الأمر (أرقام أو "الكل" أو فارغ)
async function handle(ctx, mode, words, listItems) {
    const tid = String(ctx.event.threadID), p = ctx.prefix || "";
    const verb = mode === "approve" ? "قبول" : "رفض";
    if (!(await ctx.perms.botIsAdmin(ctx.api, tid))) return ctx.reply("⚠️ لا أملك صلاحية الأدمن في هذه المجموعة\n↳ اجعلني أدمن حتى أستطيع " + verb + " الطلبات.");
    let st; try { st = await J.state(ctx.api, tid); } catch (e) { return ctx.reply("❌ تعذّر جلب طلبات الانضمام الآن\n↳ " + J.reason(String((e && e.message) || e))); }
    const q = st.queue;
    const w = digits((words || []).join(" ")).trim();
    if (!w) return showList(ctx, q, p);
    if (!q.length) return ctx.reply("📭 لا توجد طلبات معلّقة الآن.");
    let ids;
    if (/^(الكل|all)$/.test(w)) ids = q.slice(0, MAX_ALL);
    else {
        const nums = w.split(/[\s,،]+/).map(Number);
        if (!nums.length || nums.some(n => !Number.isInteger(n) || n < 1)) return showList(ctx, q, p);
        const base = listItems ? listItems.map(x => x.id) : q;   // عند الرد: الأرقام تخص القائمة المعروضة
        const bad = nums.filter(n => n > base.length);
        if (bad.length) return ctx.reply("⚠️ رقم غير صحيح: " + bad.join(" ") + "\n↳ اختر أرقامًا بين 1 و " + base.length);
        ids = [...new Set(nums.map(n => base[n - 1]))];
    }
    ids = ids.filter(id => q.includes(String(id)));       // نتجاهل من لم يعد طلبه معلّقًا (عولج بالفعل)
    if (!ids.length) return ctx.reply("ℹ️ هذه الطلبات عولجت من قبل أو لم تعد معلّقة.");
    if (ids.length > 1) await ctx.reply("⏳ أعالج " + ids.length + " طلب… سأتأكد من النتيجة الفعلية بعد الانتهاء.");
    const r = await J.process(ctx.api, tid, ids, mode);
    const names = new Map(); for (const id of [...r.ok, ...r.bad.map(b => b.id)].slice(0, 25)) names.set(id, await nameOf(ctx, id));
    let m = (mode === "approve" ? "✅ " : "🚫 ") + "النتيجة الفعلية\n" + L + "\n";
    if (r.ok.length) m += (mode === "approve" ? "✔️ دخلوا المجموعة: " : "✔️ رُفضوا: ") + r.ok.length + "\n" + r.ok.slice(0, 25).map(id => "• " + names.get(id)).join("\n") + "\n";
    if (r.bad.length) m += "❌ لم ينجح: " + r.bad.length + "\n" + r.bad.slice(0, 25).map(b => "• " + names.get(b.id) + " ← " + J.reason(b.why)).join("\n") + "\n";
    return ctx.reply(m.trim());
}
module.exports = { handle };
