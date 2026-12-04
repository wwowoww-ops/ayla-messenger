// الرد على قائمة طلبات الانضمام بـ: قبول 1 3 | قبول الكل | رفض 2 | رفض الكل (للأدمن)
const OL = require("../lib/ownerlists");
const { handle } = require("../lib/joinui");
module.exports = {
    name: "join-reply", order: 7,
    async onMessage(ctx) {
        const e = ctx.event, rep = e.messageReply;
        if (!e.isGroup || !rep || !rep.messageID) return false;
        const m = OL.get(rep.messageID);
        if (!m || m.kind !== "joinreq") return false;
        const words = String(e.body || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim().split(/\s+/);
        const w = words[0].replace(/^[!\/.]/, "");
        const mode = /^(قبول|اقبل|موافق|اوافق)$/.test(w) ? "approve" : /^(رفض|ارفض)$/.test(w) ? "reject" : null;
        if (!mode) return false;
        if (!ctx.perms.isOwner(e.senderID) && (await ctx.perms.levelOf(ctx.api, e)) < 1) return false;
        ctx.level = 1;
        await handle(ctx, mode, words.slice(1).length ? words.slice(1) : ["الكل"], m.items);
        return true;
    }
};
