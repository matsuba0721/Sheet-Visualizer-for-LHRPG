(function (root) {
  const limit = 50;
  const types = [
    { id: "party", label: "パーティ", slots: 1, members: 6 },
    { id: "half", label: "ハーフレイド", slots: 2, members: 12 },
    { id: "full", label: "フルレイド", slots: 4, members: 24 },
    { id: "double", label: "ダブルレイド", slots: 8, members: 48 },
    { id: "legion", label: "レギオンレイド", slots: 16, members: 96 }
  ];
  function type(id) { return types.find((item) => item.id === id) || types[0]; }
  function infer(count) { return types.find((item) => count <= item.members) || types[types.length - 1]; }
  function slots(party) { return type(party?.type || infer(party?.members?.length || 0).id).slots; }
  function used(parties) { return parties.reduce((sum, party) => sum + slots(party), 0); }
  function remaining(parties) { return Math.max(0, limit - used(parties)); }
  function validate(value) {
    const selected = type(value?.type);
    if (value?.type && !types.some((item) => item.id === value.type)) throw new Error("パーティの種類が不正です。");
    const count = Array.isArray(value?.members) ? value.members.length : 0;
    if (!count) throw new Error("先にキャラクターを開いてください。");
    if (count > selected.members) throw new Error(`${selected.label}は最大${selected.members}名です。`);
    return selected;
  }
  function normalize(party) {
    const selected = type(party?.type || infer(party?.members?.length || 0).id);
    return { ...party, type: selected.id, slots: selected.slots };
  }
  function quotaRef(api, db, uid) { return api.doc(db, "users", uid, "visualizer", "partyQuota"); }
  function partyRef(api, db, uid, id) { return id ? api.doc(db, "users", uid, "parties", id) : api.doc(api.collection(db, "users", uid, "parties")); }
  async function existing(api, db, uid) {
    const snapshot = await api.getDocs(api.collection(db, "users", uid, "parties"));
    return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
  }
  async function save(api, db, uid, value, parties) {
    const selected = validate(value);
    const current = parties || await existing(api, db, uid);
    const ref = partyRef(api, db, uid);
    const quota = quotaRef(api, db, uid);
    await api.runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(quota);
      const used = snapshot.exists() ? snapshot.data().used : usedSlots(current);
      if (used + selected.slots > limit) throw new Error(`パーティ枠が足りません。${selected.label}には${selected.slots}枠必要です（残り${Math.max(0, limit - used)}枠）。`);
      transaction.set(quota, { used: used + selected.slots, updatedAt: api.serverTimestamp() });
      transaction.set(ref, { ...value, type: selected.id, slots: selected.slots, createdAt: api.serverTimestamp(), updatedAt: api.serverTimestamp() });
    });
    return { ...value, type: selected.id, slots: selected.slots, id: ref.id };
  }
  function usedSlots(parties) { return used(parties); }
  async function remove(api, db, uid, id, parties) {
    const current = parties || await existing(api, db, uid);
    const ref = partyRef(api, db, uid, id);
    const quota = quotaRef(api, db, uid);
    await api.runTransaction(db, async (transaction) => {
      const party = await transaction.get(ref);
      if (!party.exists()) return;
      const snapshot = await transaction.get(quota);
      const used = snapshot.exists() ? snapshot.data().used : usedSlots(current);
      transaction.set(quota, { used: Math.max(0, used - slots(party.data())), updatedAt: api.serverTimestamp() });
      transaction.delete(ref);
    });
  }
  const api = { limit, types, type, infer, slots, used, remaining, validate, normalize, quotaRef, save, remove };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PartyRules = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
