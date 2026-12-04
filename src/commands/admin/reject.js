const { handle } = require("../../lib/joinui");
module.exports = {
    name: "رفض", aliases: ["reject", "decline"], level: 1, scope: "group", cooldown: 4,
    description: "رفض طلبات الانضمام المعلّقة: أرقام محددة أو الكل، أو بالرد على القائمة", usage: "رفض | رفض 2 | رفض الكل",
    async run(ctx) { return handle(ctx, "reject", ctx.args); }
};
