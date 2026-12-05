require("./src/lib/fonts");
// نقطة الدخول: دخول بالـ appstate مع تقليل تسجيلات الدخول (حفظ الجلسة المحدَّثة + حارس حلقة إعادة التشغيل).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cfg = require("./src/core/config");
const store = require("./src/core/store");
const loader = require("./src/core/loader");
const { dispatch } = require("./src/core/dispatcher");

const sleep = ms => new Promise(r => setTimeout(r, ms));

function readSource() {
    const A = require("./src/core/appstate");
    if (process.env.APPSTATE) {
        const n = A.normalize(process.env.APPSTATE);
        if (n) return n;
        console.error("APPSTATE في البيئة غير مفهوم: ضع JSON من إضافة Cookie-Editor أو نص الكوكيز c_user=...; xs=...");
    }
    try { return A.normalize(fs.readFileSync(path.resolve(cfg.appStatePath), "utf8")); } catch (e) { return null; }
}

// الجلسة المحدَّثة (الكوكيز تتجدد أثناء التشغيل) تُحفظ في التخزين، فلا يُطلب تسجيل دخول جديد بعد كل إعادة تشغيل.
// إن وضعتَ appstate جديدًا (يختلف عن المصدر السابق) يُستعمل الجديد.
function chooseState(source) {
    const hash = crypto.createHash("sha1").update(JSON.stringify(source)).digest("hex");
    const saved = store.get("appstate");
    if (saved && saved.srcHash === hash && Array.isArray(saved.state) && saved.state.length) return { state: saved.state, hash, fromStore: true };
    return { state: source, hash, fromStore: false };
}

// حارس حلقة التشغيل: إن أُعيد تشغيل البوت أكثر من 3 مرات خلال 15 دقيقة ننتظر 30 دقيقة قبل الدخول،
// لأن تكرار تسجيل الدخول السريع هو أكثر ما يُغضب فيسبوك.
async function crashLoopGuard() {
    const now = Date.now();
    const starts = (store.get("starts", []) || []).filter(t => now - t < 15 * 60 * 1000);
    starts.push(now);
    store.set("starts", starts);
    await store.flush();
    if (starts.length > 3) {
        console.error("[حارس] تكرر التشغيل " + starts.length + " مرات خلال 15 دقيقة. سأنتظر 30 دقيقة قبل تسجيل الدخول لحماية الحساب.");
        await sleep(30 * 60 * 1000);
    }
}

// جلسة منتهية: لا نعيد المحاولة بالكوكيز الميتة (تكرار الدخول بها يضاعف شك فيسبوك). ننتظر appstate جديدًا.
const AUTH_ERR = /not logged in|checkpoint|login approvals|expired|session|cookie|appstate|invalid|suspend|disabled|locked|automated|blocked|unauthori[sz]ed|c_user|xs/i;
async function markDead(hash, reason) {
    curApi = null;
    store.set("dead", { hash, at: Date.now(), reason: String(reason).slice(0, 300) });
    await store.flush();
    console.error("[" + new Date().toISOString() + "] ❌ الجلسة انتهت: " + reason);
    try { await require("./src/lib/tgalert").notify("🔴 AYLA Messenger: خرج الحساب من فيسبوك\n❓ السبب: " + String(reason).slice(0, 300) + "\n🕒 وقت الخروج: " + new Date().toLocaleString("en-GB", { timeZone: "Africa/Tunis" }) + "\n" + require("./src/lib/status").report() + "\n↳ البوت متوقف بانتظار appstate جديد.", { inline_keyboard: [[{ text: "🍪 افتح فيسبوك وأرسل الكوكيز", url: "https://m.facebook.com/#ayla-send" }]] }); } catch (e) { /* اختياري */ }
}
function idleDead(info) {
    console.error("⛔ الجلسة منتهية منذ " + new Date(info.at).toISOString() + " (السبب: " + info.reason + ").\n" +
        "   لم أعد أحاول الدخول بهذه الكوكيز حتى لا يزداد شك فيسبوك.\n" +
        "   الحل: ادخل بالحساب من متصفحك وتأكد أنه سليم (لا يوجد تحقق أمني)، ثم استخرج appstate جديدًا وضعه في APPSTATE أو appstate.json وأعد النشر.");
    setInterval(() => console.error("⛔ ما زلت بانتظار appstate جديد."), 6 * 3600 * 1000);
}

// الدخول بالإيميل/كلمة السر (اختياري، من متغيرات البيئة فقط ولا يُحفظ في المستودع)
function readCreds() {
    let f = {}; try { f = JSON.parse(fs.readFileSync(path.join(__dirname, "credentials.json"), "utf8")) || {}; } catch (e) { /* لا ملف */ }
    const email = String(process.env.FB_EMAIL || f.email || "").trim(), password = String(process.env.FB_PASSWORD || f.password || "");
    return email && password ? { email, password, twofactor: String(process.env.FB_2FA_SECRET || f.twofactor || "").replace(/\s+/g, "") } : null;
}
function writeCredConfig(c) { // المكتبة تقرأ سر 2FA من fca-config.json (مُتجاهَل في git)
    try { fs.writeFileSync(path.join(process.cwd(), "fca-config.json"), JSON.stringify({ credentials: { email: c.email, password: c.password, twofactor: c.twofactor } })); } catch (e) { /* لا شيء */ }
}

let curApi = null;
// كشف رسالة فيسبوك "login_blocked" التي تطبعها المكتبة (الجلسة تبدو صالحة لكن الاستماع ممنوع): تنبيه على تيليجرام (مرة كل 30 دقيقة)
{
    const orig = console.error.bind(console); let lastBlocked = 0;
    console.error = (...a) => {
        orig(...a);
        try {
            if (/login_blocked/i.test(a.map(String).join(" ")) && global.aylaGoDead) global.aylaGoDead("login_blocked: فيسبوك يمنع الاستماع بهذه الجلسة");
            if (/login_blocked/i.test(a.map(String).join(" ")) && Date.now() - lastBlocked > 30 * 60 * 1000) {
                lastBlocked = Date.now();
                require("./src/lib/tgalert").notify("🚫 فيسبوك يمنع الاستماع (login_blocked): الحساب مقيَّد مؤقتًا أو يحتاج تحققًا أمنيًا، لذلك لن يستقبل البوت الرسائل.\n↳ افتح فيسبوك بحساب البوت من هاتفك ووافق على أي طلب «هل هذا أنت؟»، ثم أرسل كوكيز جديدة. لا تكرر إعادة التشغيل.",
                    { inline_keyboard: [[{ text: "🍪 افتح فيسبوك وأرسل الكوكيز", url: "https://m.facebook.com/#ayla-send" }]] });
            }
        } catch (e) { /* لا شيء */ }
    };
}
async function main() {
    await store.init();
    let source = readSource();
    const TG = require("./src/lib/tgcontrol");
    { // كوكيز وصلت من تيليجرام تتقدّم على المصدر، إلا إن غُيّر المتغير/الملف بعدها
        const tgs = store.get("tgstate", null);
        if (tgs && Array.isArray(tgs.state)) { if (!tgs.envHash || tgs.envHash === TG.envHash(source)) { source = tgs.state; console.log("[آيلا] الكوكيز من تيليجرام"); } else store.del("tgstate"); }
    }
    const rawSource = readSource();
    TG.start({ store, api: () => curApi, source: () => rawSource, restart: why => { console.error("[إعادة تشغيل] " + why); process.exit(1); } });
    const creds = readCreds();
    if (source && !creds && !require("./src/core/appstate").hasSession(source)) { console.error("الكوكيز ناقصة: لا بد من وجود c_user و xs على الأقل (انسخ كوكيز facebook.com كاملة)."); process.exit(1); }
    const noSource = !source || (Array.isArray(source) && !source.length) || !require("./src/core/appstate").hasSession(source);
    if (noSource && !creds) {
        console.error("appstate غير موجود أو فارغ. ضع الكوكيز في المتغير APPSTATE (الأفضل) أو في الملف appstate.json، أو أرسلها لبوت تيليجرام.");
        if (require("./src/lib/tgalert").conf()) { require("./src/lib/tgalert").notify("🍪 لا توجد كوكيز للدخول. أرسلها هنا (نص أو ملف appstate.json) وسأدخل."); return; }
        process.exit(1);
    }
    if (!cfg.owners.length) console.warn("[تنبيه] لم تُحدَّد معرّفات المطوّرين (owners)، فلن تعمل أوامر المطوّر.");
    if (!cfg.aiKey) console.warn("[تنبيه] لا يوجد aiKey، فآيلا الذكية معطّلة.");

    await crashLoopGuard();
    loader.loadAll(path.join(__dirname, "src"));

    const FC = require("./src/lib/fcacompat");
    const picked = FC.loadLogin(process.env.FCA_LIB || "@dongdev/fca-unofficial"), login = picked.login;
    let libV = "?";                                           // الحزمة قد تمنع قراءة package.json مباشرة، فنصعد من ملفها الرئيسي
    try { let d = path.dirname(require.resolve(picked.name)); for (let i = 0; i < 6 && libV === "?"; i++, d = path.dirname(d)) { const f = path.join(d, "package.json"); if (fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, "utf8")); if (j.name === picked.name) libV = j.version; } } } catch (e) { libV = "خطأ: " + e.message; }
    console.log("[آيلا] مكتبة الدخول: " + picked.name + "@" + libV + " | node " + process.version);
    const opts = { listenEvents: true, selfListen: false, autoMarkRead: true, online: true };
    const doLogin = o => new Promise((res, rej) => login(o, opts, (e, a) => e ? rej(e) : res(a ? FC.wrap(a) : a)));
    const errText = e => String((e && (e.error || e.message)) || e);

    let api = null, hash = "creds", viaCreds = false;
    if (!noSource) {
        const ch = chooseState(source); hash = ch.hash;
        const dead = store.get("dead", null);
        if (dead && dead.hash === hash && !creds) return idleDead(dead);
        if (!(dead && dead.hash === hash)) {
            console.log("[آيلا] الجلسة من " + (ch.fromStore ? "التخزين (محدَّثة)" : "المصدر"));
            try { api = await doLogin({ appState: ch.state }); }
            catch (err) {
                const why = errText(err);
                console.error("[" + new Date().toISOString() + "] فشل الدخول بالكوكيز:", why);
                if (AUTH_ERR.test(why)) { await markDead(hash, why); if (!creds) return idleDead(store.get("dead")); }
                else if (!creds) return process.exit(1); // خطأ مؤقت (شبكة مثلًا): تُعيد المنصة التشغيل
                else return process.exit(1);
            }
        }
    }
    if (!api) { // الكوكيز غير موجودة أو ميتة: الدخول بالإيميل وكلمة السر (احتياطي)
        const TGA = require("./src/lib/tgalert"), COOL = 6 * 3600 * 1000;
        const rl = store.get("relogin", null);
        if (rl && rl.fail && Date.now() - rl.at < COOL) {   // فشلت محاولة سابقة: لا نكرر حتى لا يشك فيسبوك
            const left = Math.ceil((COOL - (Date.now() - rl.at)) / 60000);
            TGA.notify("⛔ الدخول التلقائي بالإيميل فشل قبل قليل (" + String(rl.why || "").slice(0, 150) + ")\nلن أحاول مجددًا قبل " + left + " دقيقة.\n↳ أرسل كوكيز جديدة هنا (نص أو ملف appstate.json) أو استعمل الزر.", { inline_keyboard: [[{ text: "🍪 افتح فيسبوك وأرسل الكوكيز", url: "https://m.facebook.com/#ayla-send" }]] });
            return idleDead(store.get("dead") || { at: Date.now(), reason: "دخول تلقائي فاشل" });
        }
        store.set("relogin", { at: Date.now(), fail: true, why: "" }); await store.flush();
        console.log("[آيلا] الدخول بالإيميل وكلمة السر (طريقة احتياطية، محاولة واحدة)…");
        TGA.notify("🔁 جلسة الكوكيز منتهية، أحاول الدخول التلقائي بالإيميل وكلمة السر (محاولة واحدة)…");
        writeCredConfig(creds);
        try { api = await doLogin({ email: creds.email, password: creds.password }); viaCreds = true; }
        catch (err) {
            const why = errText(err);
            console.error("[" + new Date().toISOString() + "] فشل الدخول بالإيميل:", why);
            if (AUTH_ERR.test(why)) {
                store.set("relogin", { at: Date.now(), fail: true, why }); await store.flush();
                await TGA.notify("❌ فشل الدخول التلقائي: " + why.slice(0, 300) + "\n↳ غالبًا checkpoint أو تحقق أمني. ادخل بحساب البوت من متصفحك ووافق على التحقق، ثم أرسل الكوكيز.", { inline_keyboard: [[{ text: "🍪 افتح فيسبوك وأرسل الكوكيز", url: "https://m.facebook.com/#ayla-send" }]] });
                await markDead("creds:" + hash, why); return idleDead(store.get("dead"));
            }
            store.del("relogin"); await store.flush();         // خطأ مؤقت (شبكة): لا نحسبها محاولة فاشلة
            return process.exit(1);
        }
        store.set("relogin", { at: Date.now(), fail: false }); await store.flush();
        try { // نسخة احتياطية من الكوكيز الجديدة إلى تيليجرام
            const st0 = api.getAppState();
            if (Array.isArray(st0) && st0.length) { await TGA.notify("✅ نجح الدخول التلقائي. أرسلت لك الكوكيز الجديدة كنسخة احتياطية."); TGA.sendDocument("appstate.json", JSON.stringify(st0)); }
        } catch (e) { /* اختياري */ }
    }
    {
        console.log("[آيلا] تم الدخول. المعرّف: " + api.getCurrentUserID());
        try { require("./src/lib/status").bind(api, { lib: picked.name + "@" + libV, login: viaCreds ? "إيميل وكلمة سر" : "كوكيز" }); } catch (e) { /* اختياري */ }
        try {
            const st = require("./src/lib/status");
            const prev = st.previous(store);
            st.startSaving(store);
            const persist = !!process.env.DATABASE_URL;
            require("./src/lib/tgalert").notify("🟡 AYLA Messenger: تسجيل الدخول نجح، وأتحقق الآن من أن الاستماع للرسائل يعمل (سأخبرك بالنتيجة).\n🆔 الحساب: " + st.ltr(api.getCurrentUserID()) + "\n🕒 الوقت: " + st.ltr(new Date().toLocaleString("en-GB", { timeZone: "Africa/Tunis" })) +
                "\n🔧 المكتبة: " + st.ltr(picked.name + "@" + libV) + " | Node: " + st.ltr(process.version) + "\n🔑 الدخول: " + (viaCreds ? "إيميل وكلمة سر" : "كوكيز") + " | مصدرها: " + (hash === "creds" ? "الإيميل" : "ملف أو متغير") +
                "\n💾 التخزين: " + (persist ? "قاعدة بيانات (دائم)" : "ملف محلي (يُمسح عند إعادة النشر)") + "\n👑 المطوّرون: " + cfg.owners.length + " | 🧠 الذاكرة: " + st.ltr(Math.round(process.memoryUsage().rss / 1048576) + "MB") + (prev ? "\n\n" + prev : "\n\nℹ️ لا توجد لقطة جلسة سابقة."));
        } catch (e) { console.error("[تنبيه الاتصال]", e && e.message); }
        curApi = api;
        { // دليل الاستماع: لا نقول «يعمل» إلا عند وصول حدث حقيقي من فيسبوك
            const st = require("./src/lib/status"), TGA = require("./src/lib/tgalert");
            let proven = false;
            st.setOnFirst(e => { proven = true; TGA.notify("🟢 الاستماع مؤكَّد: وصلني حدث حقيقي من فيسبوك (النوع: " + st.ltr(String(e && e.type)) + ") بعد " + st.dur(Date.now() - st.S.since) + " من الدخول.\n↳ البوت يستقبل الآن فعلًا."); });
            setTimeout(() => { if (!proven) TGA.notify("🟠 مضت 3 دقائق بلا أي حدث من فيسبوك. غالبًا الاستماع معطّل (login_blocked أو حظر IP) أو أن الحساب هادئ جدًا.\n↳ أرسل أي رسالة في مجموعة فيها البوت الآن؛ إن لم يصلني حدث فالبوت لا يستقبل.\n↳ للفحص الدقيق: /verify"); }, 3 * 60 * 1000);
            let warned = false;
            setInterval(() => { const l = st.S.lastAny; if (!proven || !l) return; const idle = Date.now() - l.t; if (idle > 30 * 60 * 1000 && !warned) { warned = true; TGA.notify("🟠 لم يصل أي حدث من فيسبوك منذ " + st.dur(idle) + ". قد يكون الاستماع توقف. جرّب /verify"); } else if (idle < 5 * 60 * 1000) warned = false; }, 5 * 60 * 1000);
        }
        require("./src/lib/safety").bindApi(api); // لإظهار «يكتب...» قبل كل رسالة
        try { api.sessionGuard(path.resolve(cfg.appStatePath), { interval: 3 * 60 * 1000, debounce: 30 * 1000 }); } catch (e) { /* اختياري */ }

        const saveState = () => { try { const s = api.getAppState(); if (Array.isArray(s) && s.length) store.set("appstate", { state: s, srcHash: hash, at: Date.now() }); } catch (e) { /* لا شيء */ } };
        saveState();
        if (viaCreds && hash !== "creds") store.del("dead"); // جلسة جديدة سليمة من الإيميل: تُحفَظ وتُستعمل في التشغيل القادم بدل إعادة الدخول بالإيميل كل مرة
        setInterval(saveState, 10 * 60 * 1000);

        let errors = 0, dying = false;
        const goDead = msg => {
            if (dying) return; dying = true;
            try { api.stopListening && api.stopListening(); } catch (x) { /* لا شيء */ }
            markDead(hash, msg).then(() => {
                if (creds) { console.error("[آيلا] الجلسة انتهت وسأعيد الدخول بالإيميل وكلمة السر…"); setTimeout(() => process.exit(1), 3000); } // تعيد المنصة التشغيل
                else idleDead(store.get("dead"));
            });
        };
        global.aylaGoDead = goDead;   // يستدعيه كاشف login_blocked
        // مراقب مستقل: يفحص الجلسة بطلب حقيقي كل دقيقة (لا يكفي انتظار خطأ من الاتصال المباشر)
        {
            const me = String(api.getCurrentUserID()); let bad = 0, net = 0, netAlerted = false;
            setInterval(() => {
                if (dying) return;
                let done = false; const fin = (ok, why, isNet) => {
                    if (done) return; done = true;
                    if (ok) { bad = 0; net = 0; netAlerted = false; return; }
                    if (isNet) { net++; if (net >= 10 && !netAlerted) { netAlerted = true; try { require("./src/lib/tgalert").notify("⚠️ AYLA Messenger: مشكلة اتصال مستمرة منذ " + net + " دقائق تقريبًا\n❓ " + why); } catch (x) { /* لا شيء */ } } return; }
                    bad++; console.error("[مراقب] فشل فحص الجلسة (" + bad + "/3): " + why);
                    if (bad >= 3) goDead("فحص الجلسة فشل 3 مرات متتالية: " + why);
                };
                const t = setTimeout(() => fin(false, "انتهت مهلة الفحص", true), 25000);
                try {
                    api.getUserInfo(me, (err, data) => {
                        clearTimeout(t);
                        if (err) { const w = errText(err); return fin(false, w, /ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|ECONNREFUSED|socket|network|timed? ?out/i.test(w)); }
                        if (!data || !data[me]) return fin(false, "الرد فارغ (الجلسة غالبًا غير صالحة)", false);
                        fin(true);
                    });
                } catch (e) { clearTimeout(t); fin(false, errText(e), false); }
            }, 60 * 1000);
        }
        try { require("./src/lib/adhkar").start(api, store); } catch (e) { console.error("[أذكار] تعذّر التشغيل:", e && e.message); }
        api.listenMqtt((e, event) => {
            if (e) {
                errors++;
                const msg = String(e.error || e.message || e);
                console.error("[listen]", msg);
                try { require("./src/lib/status").err(msg); } catch (x) { /* لا شيء */ }
                // خروج واحد فقط عند انتهاء الجلسة فعلًا؛ غير ذلك تتولى المكتبة إعادة الاتصال
                if (/not logged in|checkpoint|login approvals|logged out|session|cookie/i.test(msg) && errors >= 2) goDead(msg);
                return;
            }
            if (dying) return;
            errors = 0;
            try { require("./src/lib/status").ev(event); } catch (x) { /* لا شيء */ }
            dispatch(api, event);
        });
    }
}

process.on("unhandledRejection", e => console.error("[unhandledRejection]", e && (e.message || e)));
process.on("uncaughtException", e => console.error("[uncaughtException]", e && (e.stack || e.message)));
process.on("SIGTERM", async () => { await store.flush(); process.exit(0); });
main();
