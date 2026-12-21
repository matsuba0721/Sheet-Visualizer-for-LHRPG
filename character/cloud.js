(function (root) {
  const partyRules = typeof module !== "undefined" && module.exports ? require("../js/party-rules.js") : root.PartyRules;
  const stateKey = "lastViewedCharacterUrls";
  const panels = ["skill", "item", "other"];
  let api, auth, db, ready, user = null, generation = 0, queue = Promise.resolve();
  const listeners = new Set();

  function characterId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  function characterUrl(value) {
    if (typeof value !== "string" || value.length > 500) return "";
    try {
      const url = new URL(value, "https://lhrpg.com");
      if (!["http:", "https:"].includes(url.protocol) || url.hostname !== "lhrpg.com" || url.port || url.username || url.password) return "";
      const id = ["/lhz/pc", "/lhz/pc_status", "/lhz/pc_skill", "/lhz/pc_item"].includes(url.pathname)
        ? characterId(url.searchParams.get("id")) : url.pathname.match(/^\/lhz\/sheets\/(\d+)(?:\.html|\/)?$/)?.[1];
      if (url.protocol === "http:") url.protocol = "https:";
      return characterId(id) ? url.href : "";
    } catch { return ""; }
  }

  function sanitizeCharacters(items) {
    if (!Array.isArray(items)) return [];
    const seen = new Set();
    return items.flatMap((item) => {
      if (typeof item === "string" && characterUrl(item)) {
        const url = new URL(item);
        const id = characterId(url.searchParams.get("id") || url.pathname.match(/\/(\d+)(?:\.html|\/)?$/)?.[1]);
        item = { id, url: item };
      }
      if (!item || typeof item !== "object") return [];
      const id = characterId(item.id);
      if (!id || seen.has(id)) return [];
      let url = characterUrl(item.url);
      if (url) {
        const parsed = new URL(url);
        const urlId = characterId(parsed.searchParams.get("id") || parsed.pathname.match(/\/(\d+)(?:\.html|\/)?$/)?.[1]);
        if (urlId !== id) url = "";
      }
      url ||= `https://lhrpg.com/lhz/pc?id=${id}`;
      seen.add(id);
      return [{
        id, url, characterName: String(item.characterName || "").slice(0, 100),
        playerName: String(item.playerName || "").slice(0, 100), tags: String(item.tags || "").slice(0, 500),
        date: String(item.date || "").slice(0, 40), isActive: item.isActive === true,
        activePanel: panels.includes(item.activePanel) ? item.activePanel : "skill"
      }];
    }).slice(0, 100);
  }

  function mergeState(remote, local, preferLocal = false) {
    let displayed = remote?.displayed ?? local?.displayed ?? [];
    if (preferLocal && local?.displayed !== undefined) displayed = local.displayed;
    else if (local?.displayed !== undefined && remote?.displayed !== undefined) {
      const remoteTime = timestamp(remote.updatedAt);
      const localTime = timestamp(local.updatedAt);
      if (localTime !== null && (remoteTime === null || localTime > remoteTime)) displayed = local.displayed;
      else if (localTime === null && !remote.displayed.length && local.displayed.length) displayed = local.displayed;
    }
    return { displayed: sanitizeCharacters(displayed) };
  }

  function timestamp(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value?.toMillis === "function") return value.toMillis();
    if (typeof value?.seconds === "number") return value.seconds * 1000;
    if (typeof value === "string") {
      if (/^\d+$/.test(value)) return Number(value);
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }
  function accountStateKey(uid) { return uid ? `${stateKey}:${uid}` : stateKey; }
  function accountStateTimeKey(uid) { return `${accountStateKey(uid)}:updatedAt`; }
  function readAccountState(storage, uid) {
    const raw = storage.getItem(accountStateKey(uid));
    if (raw === null) return null;
    try {
      const displayed = JSON.parse(raw);
      return Array.isArray(displayed) ? { displayed: sanitizeCharacters(displayed), updatedAt: timestamp(storage.getItem(accountStateTimeKey(uid))) } : null;
    } catch (error) { console.error("アカウントの表示状態の読み込み", error); return null; }
  }
  function writeAccountState(storage, uid, displayed, updatedAt = Date.now()) {
    if (!uid) return;
    storage.setItem(accountStateKey(uid), JSON.stringify(sanitizeCharacters(displayed)));
    storage.setItem(accountStateTimeKey(uid), String(timestamp(updatedAt) ?? Date.now()));
  }
  function clearAccountState(storage, uid) {
    if (!uid) return;
    storage.removeItem(accountStateKey(uid));
    storage.removeItem(accountStateTimeKey(uid));
  }

  function partyName(value) { return String(value || "").trim().slice(0, 60); }

  function sanitizeParty(value) {
    const name = partyName(value?.name);
    const selected = partyRules.type(value?.type || "party");
    if (value?.type && !partyRules.types.some((item) => item.id === value.type)) return null;
    if (!Array.isArray(value?.members) || value.members.length > selected.members) return null;
    const members = sanitizeCharacters(value.members);
    return name && members.length ? { name, members, type: selected.id, slots: selected.slots } : null;
  }

  function current() { return user; }
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  function notify(next) {
    const previous = user;
    user = next;
    for (const listener of listeners) listener(next, previous);
  }
  function start() {
    if (ready) return ready;
    ready = (async () => {
      try {
        const [configModule, appModule, authModule, firestoreModule] = await Promise.all([
          import("../character-manager/firebase-config.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
        ]);
        const config = configModule.firebaseConfig;
        if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) throw new Error("Firebaseが未設定です。");
        const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(config);
        auth = authModule.getAuth(app);
        db = firestoreModule.getFirestore(app);
        api = firestoreModule;
        return await new Promise((resolve, reject) => {
          let initial = true;
          authModule.onAuthStateChanged(auth, (next) => {
            notify(next);
            if (initial) { initial = false; resolve(next); }
          }, (error) => { if (initial) { initial = false; reject(error); } else console.error("ログイン状態の取得", error); });
        });
      } catch (error) {
        console.error("Firebaseの初期化", error);
        return null;
      }
    })();
    return ready;
  }

  function stateRef(uid) { return api.doc(db, "users", uid, "visualizer", "state"); }
  function partyRef(uid) { return api.collection(db, "users", uid, "parties"); }

  async function profile() {
    if (!user || !api) return null;
    const snapshot = await api.getDoc(api.doc(db, "users", user.uid));
    return snapshot.exists() ? snapshot.data() : null;
  }

  async function load() {
    if (!user || !api) return null;
    const snapshot = await api.getDoc(stateRef(user.uid));
    return snapshot.exists() ? snapshot.data() : null;
  }

  function save(displayed) {
    if (!user || !api) return Promise.resolve();
    const uid = user.uid;
    const data = { displayed: sanitizeCharacters(displayed) };
    const version = ++generation;
    const operation = queue.catch(() => {}).then(async () => {
      if (version !== generation || user?.uid !== uid) return;
      await api.runTransaction(db, async (transaction) => {
        const ref = stateRef(uid);
        const previous = await transaction.get(ref);
        const update = { displayed: data.displayed, updatedAt: api.serverTimestamp() };
        if (previous.exists()) transaction.update(ref, update);
        else transaction.set(ref, update);
      });
    });
    queue = operation;
    return operation;
  }

  async function parties() {
    if (!user || !api) return [];
    const snapshot = await api.getDocs(partyRef(user.uid));
    return snapshot.docs.map((item) => ({ ...partyRules.normalize(item.data()), id: item.id }))
      .sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0));
  }

  async function party(id) {
    if (!user || !api) return null;
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(id || "")) return null;
    const snapshot = await api.getDoc(api.doc(partyRef(user.uid), id));
    return snapshot.exists() ? { ...partyRules.normalize(snapshot.data()), id: snapshot.id } : null;
  }

  async function saveParty(value) {
    if (!user || !api) throw new Error("ログインしてください。");
    const data = sanitizeParty(value);
    if (!data) throw new Error("パーティ名とキャラクターを入力してください。");
    return partyRules.save(api, db, user.uid, data);
  }

  async function deleteParty(id) {
    if (!user || !api) throw new Error("ログインしてください。");
    await partyRules.remove(api, db, user.uid, id);
  }

  const service = { stateKey, accountStateKey, accountStateTimeKey, readAccountState, writeAccountState, clearAccountState, timestamp, characterId, characterUrl, sanitizeCharacters, mergeState, partyName, sanitizeParty, partyRules, start, current, subscribe, profile, load, save, parties, party, saveParty, deleteParty };
  if (typeof module !== "undefined" && module.exports) module.exports = service;
  else root.VisualizerCloud = service;
})(typeof globalThis !== "undefined" ? globalThis : this);
