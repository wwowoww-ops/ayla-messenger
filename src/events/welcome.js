// ترحيب بالأعضاء الجدد وتحية عند إضافة البوت لمجموعة. يُعطَّل بالأمر: ترحيب ايقاف
const { isOn } = require("../lib/toggle");
const L = "━━━━━━━━━━━━━━━━━━";
const NICK = "AYLA | 🌸";
const batch = new Map();      // threadID -> تجميع الأعضاء الجدد
const recent = new Map();     // أعضاء أُعيدوا بمنع الخروج: لا نرحّب بهم
module.exports = {
    name: "welcome", types: ["log:subscribe"],
    async onEvent(ctx, event) {
        const { api, store } = ctx;
        const threadID = String(event.threadID);
        const added = (event.logMessageData && event.logMessageData.addedParticipants) || [];
        if (!added.length) return;
        const me = String(api.getCurrentUserID()), p = ctx.prefix || "";
        if (added.some(x => String(x.userFbId) === me)) { // دخلتُ المجموعة: أغيّر كنيتي (حتى لو الترحيب متوقف)
            // لا ننتظر نتيجة تغيير الكنية: قد لا يعود ردّها أبدًا فيتعطّل الترحيب. نُطلقه بالخلفية بعد مهلة قصيرة.
            setTimeout(() => { try { const r = api.changeNickname(NICK, threadID, me, () => {}); if (r && r.catch) r.catch(e => console.error("[كنية] فشل تغيير الكنية:", e && (e.message || e))); } catch (e) { console.error("[كنية]", e && e.message); } }, process.env.AYLA_TEST ? 0 : 2500);
        }
        if (!isOn(store, "welcome", threadID, true)) return;
        const me2 = me;
        if (added.some(x => String(x.userFbId) === me2)) {
            const info = await api.getThreadInfo(threadID).catch(() => null);
            const gname = (info && (info.threadName || info.name)) || "هذه المجموعة";
            const count = info && Array.isArray(info.participantIDs) ? info.participantIDs.length : 0;
            return ctx.send("🌸 أهلًا بالجميع، أنا آيلا\n" + L + "\n🏡 المجموعة: " + gname + (count ? "\n👥 عدد الأعضاء: " + count : "") +
                "\n" + L + "\n📜 اكتبوا «" + p + "اوامر» لتشوفوا قائمة الأوامر\n💬 ناديوني «آيلا» أو ردّوا على رسالتي وأتكلم معكم\n🛡️ لإدارة أفضل اجعلوني أدمن في المجموعة\n" + L + "\n✨ سعيدة بوجودي معكم!");
        }
        // تجميع: كل عضو جديد يمدّ الانتظار 5 ثوان (حتى 30 ثانية من أول دخول) ثم رسالة ترحيب واحدة للجميع
        for (const x of added) recent.set("seen:" + threadID + ":" + x.userFbId, Date.now()); // يستعملها حدث المغادرة لتأكيد أن الإعادة نجحت
        const skip = x => { const k = "restored:" + threadID + ":" + x; const t = recent.get(k); return t && Date.now() - t < 60000; };
        let b = batch.get(threadID);
        if (!b) { b = { members: new Map(), first: Date.now(), timer: null }; batch.set(threadID, b); }
        for (const x of added) { const id = String(x.userFbId); if (id !== me && !skip(id)) b.members.set(id, (x.fullName || "").split(" ")[0] || ""); }
        if (!b.members.size) { batch.delete(threadID); return; }
        clearTimeout(b.timer);
        const wait = process.env.AYLA_TEST ? 0 : Math.min(5000 * b.members.size, 30000 - (Date.now() - b.first));
        b.timer = setTimeout(() => { batch.delete(threadID); flush(ctx, threadID, [...b.members]).catch(e => console.error("[ترحيب]", e && e.message)); }, Math.max(wait, 0));
    }
};
async function flush(ctx, threadID, list) {
    const { api, store } = ctx, p = ctx.prefix || "";
    const info = await api.getThreadInfo(threadID).catch(() => null);
    const gname = (info && (info.threadName || info.name)) || "هذه المجموعة";
    const count = info && Array.isArray(info.participantIDs) ? info.participantIDs.length : 0;
    const members = [];
    for (const [id, nm] of list) members.push({ id, name: nm || (await ctx.nameOf(id)).split(" ")[0] || "عضو" });
    const rules = store.get("rules:" + threadID), rulesText = rules && rules.text ? "\n📜 قوانين المجموعة:\n" + rules.text + "\n" + L : "";
    const n = members.length;
    const g = n === 1 ? await require("../lib/gender").guessGender(api, members[0].id) : "";
    const hi = n === 1 ? (g === "أنثى" ? "أهلًا بكِ " : "أهلًا بك ") : n === 2 ? "أهلًا بكما " : "أهلًا وسهلًا بكم ";
    const nwr = n === 1 ? (g === "أنثى" ? "نوّرتِ" : "نوّرتَ") : n === 2 ? "نوّرتما" : "نوّرتم";
    const tip = n === 1 ? "📌 تعرّف على الأعضاء والتزم بالاحترام المتبادل" : "📌 تعرّفوا على بعض والتزموا بالاحترام المتبادل";
    const wish = n === 1 ? "💞 نتمنى لك وقتًا ممتعًا معنا!" : "💞 نتمنى لكم وقتًا ممتعًا معنا!";
    const names = members.flatMap((x, i) => (i ? ["، "] : []).concat([{ id: x.id, name: x.name }]));
    const msg = ctx.mention(["🌸 " + hi, ...names, "\n" + L + "\n🏡 " + nwr + " مجموعة «" + gname + "»" + (count ? "\n👥 عدد الأعضاء الآن: " + count : "") +
        "\n" + L + "\n" + tip + "\n📜 اكتبوا «" + p + "اوامر» لقائمة الأوامر\n" + L + rulesText + "\n" + wish]);
    try {
        const png = await require("../lib/welcomecard").welcomeCard(api, members, gname, { count, g });
        const r = await require("../lib/img").sendImage(api, png, msg.body, threadID, undefined, msg.mentions);
        if (r) return;
    } catch (e) { console.error("[ترحيب] فشلت الصورة، أرسل نصًا:", e && e.message); }
    return ctx.send(msg);
}
module.exports.recent = recent;
