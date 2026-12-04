// الرد على قائمة "اوامر" برقم الفئة أو اسمها (أو "رجوع"). يرد عليها أي عضو، وبلا رسائل تنبيه مزعجة (الاختيار الخاطئ يُتجاهل بصمت).
const menu = require("../lib/menu");
const ui = require("../lib/ui");
const { send } = require("../lib/util");
const { norm } = require("../lib/util");
const menus = new Map(); // messageID -> {author, at}
const remember = (id, author) => { menus.set(String(id), { author: String(author), at: Date.now() }); if (menus.size > 500) menus.delete(menus.keys().next().value); };

module.exports = {
    name: "help-menu", order: 5, remember,
    async onMessage(ctx) {
        const e = ctx.event, rep = e.messageReply;
        if (!rep || !rep.messageID) return false;
        const m = menus.get(String(rep.messageID));
        if (!m || Date.now() - m.at > 30 * 60 * 1000) return false;
        const body = String(e.body || "").trim();
        if (!body) return false;
        const reply = t => send(ctx.api, ui.withHeader(t, "utility"), e.threadID, e.messageID);
        const q = norm(menu.digits(body));
        let out;
        if (/^(رجوع|back|0)$/.test(q)) out = menu.mainMenu();
        else {
            const cat = menu.find(body);
            if (!cat) return false;                                   // اختيار غير معروف: نتجاهله بصمت
            out = cat.id === "all" ? menu.allMenu(ctx.loader, ctx.perms.isOwner(e.senderID)) : menu.categoryMenu(cat, menu.namesOf(ctx.loader, cat.id));
        }
        const info = await reply(out);
        const id = info && (info.messageID || info.messageId);
        if (id) remember(id, m.author);
        return true;
    }
};
