// قبول: طلبات انضمام الأعضاء المعلّقة (المجموعة بوضع الموافقة والبوت أدمن). لا يقول «تم» إلا بعد التحقق الفعلي.
const { handle } = require("../../lib/joinui");
module.exports = {
    name: "قبول", aliases: ["accept"], level: 1, scope: "group", cooldown: 4,
    description: "عرض طلبات الانضمام وقبولها: أرقام محددة أو الكل، أو بالرد على القائمة", usage: "قبول | قبول 1 3 | قبول الكل",
    async run(ctx) { return handle(ctx, "approve", ctx.args); }
};
