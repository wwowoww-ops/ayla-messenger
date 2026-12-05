const $ = id => document.getElementById(id);
chrome.storage.local.get(["token", "chatId"], c => { $("t").value = c.token || ""; $("c").value = c.chatId || ""; });
$("s").onclick = () => chrome.storage.local.set({ token: $("t").value.trim(), chatId: $("c").value.trim() }, () => { $("s").textContent = "✅ حُفظ"; });
$("g").onclick = () => { chrome.storage.local.set({ token: $("t").value.trim(), chatId: $("c").value.trim() }, () => { chrome.runtime.sendMessage({ type: "send" }); window.close(); }); };
