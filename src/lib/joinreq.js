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
    // التحقق: تحديث معلومات المجموعة في فيسبوك يتأخر، فنكرر الفحص ونعتمد أيضًا على حدث «انضمّ» (log:subscribe)
    const W = (() => { try { return require("../events/welcome"); } catch (e) { return null; } })();
    const seenEvt = uid => { const t = W && W.recent && W.recent.get("seen:" + tid + ":" + uid); return !!t && Date.now() - t < 120000; };
    const ok = [], bad = [], left = new Set(ids), why = new Map();
    for (const wait of process_waits()) {
        await sleep(wait);
        let st = null; try { st = await state(api, tid); } catch (e) { /* نكرر */ }
        for (const uid of [...left]) {
            let good = false;
            if (mode === "approve") good = seenEvt(uid) || (st && st.members.has(uid));
            else good = !!st && !st.queue.includes(uid) && !st.members.has(uid);
            if (good) { left.delete(uid); ok.push(uid); }
            else why.set(uid, !st ? "تعذّر التحقق" : (mode === "approve" ? "لم يدخل المجموعة بعد (ما زال الطلب معلّقًا)" : "ما زال الطلب معلّقًا"));
        }
        if (!left.size) break;
    }
    for (const uid of left) bad.push({ id: uid, why: errs.get(uid) || why.get(uid) || "تعذّر التحقق" });
    return { ok, bad };
}
const process_waits = () => (global.process && global.process.env.AYLA_TEST) ? [0] : [1500, 2500, 3500, 5000, 6000];
const reason = w => /permission|admin/i.test(w) ? "ليست لدي صلاحية كافية، تأكد أنني أدمن." : w;
module.exports = { state, process, reason, sleep };
