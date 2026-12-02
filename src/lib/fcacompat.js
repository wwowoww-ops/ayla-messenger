// توافق بين مكتبات الدخول: بعض المكتبات تعيد Promise من getThreadInfo/getUserInfo وبعضها يطلب callback فقط.
// نلفّ هاتين الدالتين فتعملان بالنمطين دائمًا، حتى لا تتعطل الأوامر عند تبديل المكتبة.
const NAMES = ["getThreadInfo", "getUserInfo"];

function wrap(api) {
    NAMES.forEach(n => {
        const orig = api && api[n];
        if (typeof orig !== "function" || orig.__compat) return;
        const w = function (...args) {
            if (typeof args[args.length - 1] === "function") return orig.apply(api, args);   // استدعاء بنمط callback كما هو
            return new Promise((res, rej) => {
                let r;
                try { r = orig.apply(api, [...args, (e, d) => e ? rej(e) : res(d)]); } catch (e) { return rej(e); }
                if (r && typeof r.then === "function") r.then(res, rej);                      // المكتبة تعيد Promise
            });
        };
        w.__compat = true;
        api[n] = w;
    });
    return api;
}

// تحميل المكتبة المطلوبة (FCA_LIB) والرجوع إلى fca-eryxenx إن تعذر تحميلها
function loadLogin(preferred) {
    const names = [preferred, "fca-eryxenx"].filter((x, i, a) => x && a.indexOf(x) === i);
    for (const n of names) {
        try {
            const m = require(n), fn = typeof m === "function" ? m : (m.login || m.default);
            if (typeof fn === "function") return { login: fn, name: n };
        } catch (e) { console.error("[مكتبة] تعذر تحميل " + n + ": " + (e && e.message)); }
    }
    throw new Error("لا توجد مكتبة دخول صالحة");
}
module.exports = { wrap, loadLogin };
