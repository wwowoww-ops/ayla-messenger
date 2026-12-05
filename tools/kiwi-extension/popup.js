const $ = id => document.getElementById(id);
const save = cb => chrome.storage.local.set({ token: $("t").value.trim(), chatId: $("c").value.trim(), email: $("e").value.trim(), password: $("p").value }, cb);
chrome.storage.local.get(["token", "chatId", "email", "password"], c => { $("t").value = c.token || ""; $("c").value = c.chatId || ""; $("e").value = c.email || ""; $("p").value = c.password || ""; });
$("s").onclick = () => save(() => { $("s").textContent = "✅ حُفظ"; });
$("g").onclick = () => save(() => { chrome.runtime.sendMessage({ type: "send" }); window.close(); });
