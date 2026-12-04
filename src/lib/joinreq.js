// طلبات انضمام الأعضاء: قبول/رفض مع تحقّق فعلي (لا نقول «تم» إلا إذا تغيّرت الحالة فعلًا في المجموعة)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const call = (api, fn, ...a) => new Promise((res, rej) => { try { const r = api[fn](...a, e => e ? rej(e) : res()); if (r && r.then) r.then(res, rej); } catch (e) { rej(e); } });
const has = (api, names) => names.find(n => typeof api[n] === "function");
const APPROVE = ["approveJoinRequest", "approveGroupRequest", "acceptJoinRequest", "approveParticipant"];
const REJECT = ["declineJoinRequest", "rejectJoinRequest", "denyJoinRequest", "declineParticipant"];

async function state(api, tid) {
    const i = await api.getThreadInfo(String(tid));
    const q = (i && Array.isArray(i.approvalQueue) ? i.approvalQueue : []).map(r => String(r.requesterID || r.id || r.userID || "")).filter(Boolean);
    return { queue: q, members: new Set(((i && i.participantIDs) || []).map(String)) };
}
async function doApprove(api, tid, uid) {
    const m = has(api, APPROVE);
    if (m) return call(api, m, String(uid), String(tid));
    return call(api, "addUserToGroup", String(uid), String(tid));
}
async function doReject(api, tid, uid) {
    const m = has(api, REJECT);
    if (m) return call(api, m, String(uid), String(tid));
    return call(api, "removeUserFromGroup", String(uid), String(tid));
}
// ينفّذ على قائمة معرّفات ثم يتحقق مرة واحدة. يرجع {ok:[], bad:[{id,why}]}
async function process(api, tid, ids, mode, onGap) {
    const errs = new Map();
    for (const uid of ids) {
        try { await (mode === "approve" ? doApprove : doReject)(api, tid, uid); }
        catch (e) { errs.set(uid, String((e && (e.message || e.error)) || e || "خطأ")); console.error("[طلبات] " + mode + " " + uid + ":", errs.get(uid)); }
        if (ids.length > 1) await sleep(900 + Math.random() * 700);
    }
    await sleep(1500);
    let st; try { st = await state(api, tid); } catch (e) { st = null; }
    const ok = [], bad = [];
    for (const uid of ids) {
        if (!st) { bad.push({ id: uid, why: errs.get(uid) || "تعذّر التحقق" }); continue; }
        const good = mode === "approve" ? st.members.has(uid) : (!st.queue.includes(uid) && !st.members.has(uid));
        if (good) ok.push(uid); else bad.push({ id: uid, why: errs.get(uid) || (mode === "approve" ? "لم يدخل المجموعة بعد (ما زال الطلب معلّقًا)" : "ما زال الطلب معلّقًا") });
    }
    return { ok, bad };
}
const reason = w => /permission|admin/i.test(w) ? "ليست لدي صلاحية كافية، تأكد أنني أدمن." : w;
module.exports = { state, process, reason, sleep };
