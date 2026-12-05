// يرسل كوكيز facebook.com كملف appstate.json إلى بوت تيليجرام.
// تلقائيًا عند فتح رابط ينتهي بـ #ayla-send (الرابط الذي يصلك في تنبيه الخروج)، أو يدويًا من نافذة الإضافة.
function say(tabId, msg) {
    try { chrome.tabs.executeScript(tabId, { code: "alert(" + JSON.stringify(msg) + ")" }); } catch (e) { /* لا شيء */ }
}
function sendCookies(tabId) {
    chrome.storage.local.get(["token", "chatId"], cfg => {
        if (!cfg.token || !cfg.chatId) return say(tabId, "افتح أيقونة الإضافة وأدخل توكن البوت ومعرّف المحادثة أولًا.");
        chrome.cookies.getAll({ domain: "facebook.com" }, cookies => {
            const has = n => cookies.some(c => c.name === n);
            if (!has("c_user") || !has("xs")) return say(tabId, "لم أجد جلسة فيسبوك. سجّل الدخول بحساب البوت أولًا ثم أعد المحاولة.");
            const state = cookies.map(c => ({ key: c.name, value: c.value, domain: c.domain, path: c.path, hostOnly: !!c.hostOnly,
                expires: c.expirationDate ? new Date(c.expirationDate * 1000).toISOString() : undefined }));
            const fd = new FormData();
            fd.append("chat_id", cfg.chatId);
            fd.append("document", new Blob([JSON.stringify(state)], { type: "application/json" }), "appstate.json");
            fetch("https://api.telegram.org/bot" + cfg.token + "/sendDocument", { method: "POST", body: fd })
                .then(r => r.json())
                .then(j => say(tabId, j.ok ? "✅ أُرسلت الكوكيز إلى تيليجرام (" + state.length + " كوكي). سيدخل البوت الآن." : "❌ رفض تيليجرام: " + (j.description || "خطأ")))
                .catch(e => say(tabId, "❌ تعذّر الاتصال بتيليجرام: " + e.message));
        });
    });
}
function hasSession(cb) { chrome.cookies.getAll({ domain: "facebook.com" }, cs => cb(cs.some(c => c.name === "c_user") && cs.some(c => c.name === "xs"))); }
chrome.tabs.onUpdated.addListener((id, info, tab) => {
    if (info.status !== "complete" || !tab || !tab.url || !/facebook\.com/.test(tab.url)) return;
    const fromLink = tab.url.indexOf("#ayla-send") !== -1;
    chrome.storage.local.get(["pending"], c => {
        const waiting = c.pending && Date.now() - c.pending < 10 * 60 * 1000;
        if (!fromLink && !waiting) return;
        hasSession(ok => {
            if (ok) { chrome.storage.local.remove(["pending", "attempted"]); sendCookies(id); }   // جلسة موجودة: أرسل
            else if (fromLink) chrome.storage.local.set({ pending: Date.now() }, () => chrome.storage.local.remove("attempted")); // اطلب الدخول التلقائي (يتولاه content.js)
        });
    });
});
chrome.runtime.onMessage.addListener(m => { if (m && m.type === "send") chrome.tabs.query({ active: true, currentWindow: true }, t => t[0] && sendCookies(t[0].id)); });
