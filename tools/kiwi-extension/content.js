// يملأ نموذج تسجيل دخول فيسبوك تلقائيًا (مرة واحدة فقط) عندما يكون الدخول مطلوبًا من زر تنبيه الخروج
chrome.storage.local.get(["email", "password", "pending", "attempted"], c => {
    if (!c.email || !c.password || !c.pending || Date.now() - c.pending > 10 * 60 * 1000) return;
    const email = document.querySelector('input[name="email"], input#m_login_email, input[type="email"]');
    const pass = document.querySelector('input[name="pass"], input[type="password"]');
    if (!email || !pass) return;                                       // ليست صفحة دخول (قد تكون صفحة تحقق: تُكمل يدويًا)
    if (c.attempted && Date.now() - c.attempted < 10 * 60 * 1000) return; // محاولة واحدة فقط حتى لا يشك فيسبوك
    chrome.storage.local.set({ attempted: Date.now() });
    const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value"); d.set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    set(email, c.email); set(pass, c.password);
    setTimeout(() => {
        const btn = document.querySelector('button[name="login"], input[name="login"], button[type="submit"], input[type="submit"], [data-sigil="m_login_button"], div[role="button"][aria-label]');
        if (btn) btn.click(); else (pass.form || {}).submit && pass.form.submit();
    }, 1200);
});
