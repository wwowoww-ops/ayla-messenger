// ايفال: جرّب كودًا برمجيًا مباشرة داخل البوت دون إضافته كأمر (للمطوّر فقط). المتاح داخل الكود: ctx, api, store, event, require, send, reply, sleep
const util = require("util");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const MAX = 1800;
module.exports = {
    name: "ايفال", aliases: ["eval", "كود", "js"], level: 2, cooldown: 1, hidden: true,
    description: "تنفيذ كود جافاسكربت داخل البوت للتجربة (المطوّر فقط)", usage: "ايفال return 1+1  |  ايفال await api.getUserInfo(event.senderID)",
    async run(ctx) {
        if (!ctx.isOwner) return;                                            // حماية إضافية: لا ينفَّذ إلا من المطوّر
        const body = String(ctx.event.body || ""), m = body.match(/^\s*\S+[ \t]*([\s\S]*)$/); // نأخذ النص الخام ليحافظ على الأسطر
        let code = String((m && m[1]) || ctx.rest || ctx.args.join(" ") || "").replace(/^```(?:js|javascript)?\s*|```\s*$/gi, "").trim();
        let raw = false; if (/^--url\s/.test(code)) { raw = true; code = code.replace(/^--url\s+/, ""); }   // --url: لا تُخفَ الروابط في الناتج
        if (!code) return ctx.reply("📝 اكتب الكود بعد الأمر. مثال:\nايفال return 1+1\nايفال return await api.getUserInfo(event.senderID)\n(يمكنك الرد على رسالة تحمل الكود أيضًا)");
        const logs = [], fmt = v => typeof v === "string" ? v : util.inspect(v, { depth: 3, maxArrayLength: 30, breakLength: 80 });
        const c = { log: (...a) => logs.push(a.map(fmt).join(" ")), error: (...a) => logs.push("⚠️ " + a.map(fmt).join(" ")) };
        const send = (t, to) => require("../../lib/util").send(ctx.api, t, String(to || ctx.event.threadID));
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const started = Date.now();
        let out, bad = false;
        try {
            // إن لم يحتوِ الكود على return نجرّبه كتعبير واحد أولًا ليظهر ناتجه
            let fn;
            if (!/\breturn\b|;|\n/.test(code)) { try { fn = new AsyncFunction("ctx", "api", "store", "event", "require", "send", "reply", "sleep", "console", "return (" + code + ")"); } catch (e) { fn = null; } }
            if (!fn) fn = new AsyncFunction("ctx", "api", "store", "event", "require", "send", "reply", "sleep", "console", code);
            out = await Promise.race([fn(ctx, ctx.api, ctx.store, ctx.event, require, send, ctx.reply, sleep, c), new Promise((_, rej) => setTimeout(() => rej(new Error("انتهت المهلة (60 ثانية)")), 60000))]);
        } catch (e) { bad = true; out = (e && e.stack ? e.stack.split("\n").slice(0, 4).join("\n") : String(e)); }
        let text = (bad ? "❌ خطأ\n" : "✅ تم (" + (Date.now() - started) + "ms)\n") + (logs.length ? "📜 console:\n" + logs.join("\n") + "\n" : "") + (out !== undefined || bad ? "↩️ " + (bad ? out : fmt(out)) : "");
        if (!raw) text = text.replace(/https?:\/\/\S+/g, "‹رابط›");              // الروابط الطويلة تفسد النسخ في فيسبوك لايت، فتُخفى افتراضيًا
        if (text.length > MAX) text = text.slice(0, MAX) + "\n… (قُصّ، الطول " + text.length + ")";
        return ctx.reply(text.trim());
    }
};
