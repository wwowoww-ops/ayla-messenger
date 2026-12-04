// التفاعل (أي ريأكشن) على رسالة صور بنترست الخاصة بالبوت => يرسل صورًا جديدة لنفس البحث
const P = require("../lib/pinterest");
const img = require("../lib/img");
const ui = require("../lib/ui");
const FOOT = "\n✦ المطور: أبو هريرة";
const S = new Map(); // messageID -> {q,n,seen,uses,last,at,busy}
const MAX_USES = 5, GAP = 12000, LIFE = 60 * 60 * 1000;
const remember = (id, d) => {
    S.set(String(id), Object.assign({ uses: 0, last: 0, at: Date.now(), busy: false }, d));
    if (S.size > 300) S.delete(S.keys().next().value);
};

module.exports = {
    name: "pinterest-react", types: ["message_reaction"], remember,
    async onEvent(ctx, event) {
        const { api } = ctx;
        const s = S.get(String(event.messageID));
        if (!s || Date.now() - s.at > LIFE || s.busy) return;
        const who = String(event.userID || event.senderID || "");
        if (!who || who === String(api.getCurrentUserID())) return;
        if (!event.reaction) return;                                   // إزالة التفاعل: تجاهل
        if (s.uses >= MAX_USES || Date.now() - s.last < GAP) return;
        s.busy = true; s.last = Date.now();
        try {
            const got = await P.more(s.q, s.n, s.seen);
            if (!got.bufs.length) { s.uses = MAX_USES; return; }
            s.uses++;
            const body = ui.head("pic") + "\n\n📌 بنترست: " + s.q + "\n🖼️ " + got.bufs.length + " صورة إضافية"
                + (s.uses < MAX_USES ? "\n💡 تفاعل مجددًا للمزيد" : "") + FOOT;
            const info = await img.sendImages(api, got.bufs, body, String(event.threadID), String(event.messageID));
            const id = info && (info.messageID || info.messageId);
            if (id) remember(id, { q: s.q, n: s.n, seen: s.seen });
        } catch (e) { console.error("[pinterest-react]", e && e.message); }
        finally { s.busy = false; }
    }
};
