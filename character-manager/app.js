import { firebaseConfig } from "./firebase-config.js";
import { ensureUserProfile } from "./auth.js";
import { abilities, races, mainClasses, calculateBase, calculateAllocation, skillValues, calculateSkillBases, calculateSkillRoll, parseModifier, calculateAdjustedAbilities, parameters, calculateParameterBases } from "./character-rules.js";
import { featLimits, featUsage } from "./feat-rules.js";
import { characterId, parseCharacter } from "./character-import.js";
import { equipmentSlots, emptyEquipment, validEquipment, equipmentWarnings } from "./equipment-rules.js";
import { emptyPersonalFactors, validPersonalFactors } from "./personal-factor-rules.js";

const $ = (selector) => document.querySelector(selector);
const form = $("#character-form");
const fields = $("#editor-fields");
const notice = $("#notice");
const tabs = [...document.querySelectorAll(".step")];
const sharedId = new URLSearchParams(location.search).get("share");
const defaultValues = { rank: "1", level: "1", bonusStr: "0", bonusDex: "0", bonusPow: "0", bonusInt: "0" };
const bonusFields = { str: "bonusStr", dex: "bonusDex", pow: "bonusPow", int: "bonusInt" };
for (const ability of abilities) defaultValues[`ability_${ability}_modifier`] = "0";
let api;
let db;
let auth;
let user = null;
let currentProfile = null;
let currentId = null;
let isPublic = false;
let dirty = false;
let busy = false;
let characters = [];
let listVersion = 0;
let learnedFeats = [];
let equipmentData = emptyEquipment();
let personalFactorData = emptyPersonalFactors();

for (const [name, options] of [["race", races], ["mainClass", mainClasses]]) {
  for (const value of Object.keys(options)) {
    form.elements[name].add(new Option(value, value));
  }
}

for (const name of Object.values(bonusFields)) {
  for (let points = 0; points <= 5; points++) {
    form.elements[name].add(new Option(String(points), String(points)));
  }
}

for (const skill of skillValues) {
  const row = document.createElement("div");
  row.className = "skill-base";
  const label = document.createElement("strong");
  label.textContent = skill.label;
  const basis = document.createElement("span");
  basis.textContent = skill.ability === "highest" ? "最高の能力値" : skill.ability.toUpperCase();
  const output = document.createElement("output");
  output.id = `skill-${skill.key}`;
  output.setAttribute("aria-label", `${skill.label}の判定式`);
  output.textContent = "—";
  const description = document.createElement("small");
  description.textContent = skill.description;
  const modifiers = document.createElement("div");
  modifiers.className = "skill-modifiers";
  for (const [type, text] of [["fixed", "固定値補正"], ["dice", "ダイス数補正"]]) {
    const modifierLabel = document.createElement("label");
    modifierLabel.textContent = text;
    const input = document.createElement("input");
    input.type = "number";
    input.name = `skill_${skill.key}_${type}`;
    input.setAttribute("aria-label", `${skill.label} ${text}`);
    input.min = type === "dice" ? "-2" : "-9999";
    input.max = "9999";
    input.step = "1";
    input.value = "0";
    defaultValues[input.name] = "0";
    modifierLabel.append(input);
    modifiers.append(modifierLabel);
  }
  const error = document.createElement("small");
  error.id = `skill-error-${skill.key}`;
  error.className = "allocation-error";
  error.setAttribute("aria-live", "polite");
  row.append(label, basis, output, description, modifiers, error);
  $("#skill-bases").append(row);
}

for (const parameter of parameters) {
  const row = document.createElement("div");
  row.className = "skill-base";
  const label = document.createElement("strong");
  label.textContent = parameter.label;
  const basis = document.createElement("span");
  basis.textContent = parameter.basis;
  const output = document.createElement("output");
  output.id = `parameter-${parameter.key}`;
  output.setAttribute("aria-label", `${parameter.label}の合計`);
  output.textContent = "—";
  const detail = document.createElement("small");
  detail.id = `parameter-base-${parameter.key}`;
  const modifier = document.createElement("label");
  modifier.className = "parameter-modifier";
  modifier.textContent = "補正";
  const input = document.createElement("input");
  input.type = "number";
  input.name = `parameter_${parameter.key}_modifier`;
  input.setAttribute("aria-label", `${parameter.label} 補正`);
  input.min = "-9999";
  input.max = "9999";
  input.step = "1";
  input.value = "0";
  defaultValues[input.name] = "0";
  modifier.append(input);
  const error = document.createElement("small");
  error.id = `parameter-error-${parameter.key}`;
  error.className = "allocation-error";
  error.setAttribute("aria-live", "polite");
  row.append(label, basis, output, detail, modifier, error);
  $("#parameters").append(row);
}

function calculationState() {
  const value = (name) => form.elements[name].value;
  const options = {
    race: value("race"),
    mainClass: value("mainClass"),
    rank: value("rank"),
    humanAbility1: value("humanAbility1"),
    humanAbility2: value("humanAbility2")
  };
  const result = calculateBase(options);
  const profileBase = calculateBase({ ...options, humanAbility1: "str", humanAbility2: "dex" });
  const allocation = Object.fromEntries(abilities.map((ability) => [ability, value(bonusFields[ability])]));
  const allocated = calculateAllocation(result, allocation, options.rank);
  const modifiers = Object.fromEntries(abilities.map((ability) => [ability, value(`ability_${ability}_modifier`)]));
  return { result, profileBase, allocation: allocated, modifiers, adjusted: calculateAdjustedAbilities(allocated.values, modifiers), ready: Boolean(value("name").trim() && profileBase) };
}

function skillRollState(skill, base) {
  return calculateSkillRoll(base, form.elements[`skill_${skill.key}_fixed`].value, form.elements[`skill_${skill.key}_dice`].value);
}

function updateCalculation() {
  const value = (name) => form.elements[name].value;
  const human = value("race") === "ヒューマン";
  $("#human-bonuses").hidden = !human;
  const { result, profileBase, allocation, modifiers, adjusted, ready } = calculationState();
  for (const ability of abilities) {
    const select = form.elements[bonusFields[ability]];
    const others = abilities.filter((other) => other !== ability)
      .reduce((sum, other) => sum + Number(value(bonusFields[other])), 0);
    const current = Number(select.value);
    for (const option of select.options) {
      const points = Number(option.value);
      const exceedsLimit = !Number.isInteger(others) || points + others > 5 ||
        Boolean(result && result[ability] + points > 7);
      const improvingInvalid = allocation.status === "invalid" && (!Number.isFinite(current) || points < current);
      option.disabled = option.dataset.legacy === "true" || (exceedsLimit && !improvingInvalid);
    }
  }
  for (const tab of tabs) {
    if (tab.dataset.panel !== "profile") tab.disabled = !sharedId && !ready;
  }
  if (!ready && !sharedId && document.querySelector(".step.active")?.dataset.panel !== "profile") {
    showPanel("profile");
  }
  $("#profile-guidance").textContent = sharedId && !result
    ? "基礎値を計算するための情報が揃っていません。保存済みの項目は各タブで閲覧できます。"
    : ready
    ? "基本情報が揃いました。各タブを開けます。"
    : "名前・種族・メイン職・CRを入力してください。";
  $("#human-guidance").textContent = human && !result
    ? "異なる2つの能力を選択してください。"
    : "";
  const guidance = $("#allocation-guidance");
  guidance.classList.toggle("allocation-error", allocation.status === "invalid");
  guidance.textContent = allocation.status === "invalid"
    ? allocation.reason
    : allocation.status === "pending"
      ? `基礎値を計算するには種族・メイン職・CRと、ヒューマンの場合は種族ボーナスを設定してください。残り ${allocation.remaining} 点。`
      : allocation.status === "complete"
        ? "5点の割り振りが完了しました。"
        : `残り ${allocation.remaining} 点を割り振ってください。表示中の数値は配分途中です。`;
  for (const ability of abilities) {
    $(`#allocated-${ability}`).textContent = adjusted ? String(adjusted.values[ability]) : "—";
    $(`#score-${ability}`).textContent = adjusted ? String(adjusted.scores[ability]) : "—";
  }
  const invalidAbility = abilities.some((ability) => parseModifier(modifiers[ability]) === null);
  $("#ability-modifier-guidance").textContent = invalidAbility ? "能力基本値補正は−9999〜9999の整数で入力してください。" : "";
  const skillBases = calculateSkillBases(adjusted?.scores);
  for (const skill of skillValues) {
    const roll = skillRollState(skill, skillBases?.[skill.key]);
    $(`#skill-${skill.key}`).textContent = roll.expression ?? "—";
    $(`#skill-error-${skill.key}`).textContent = roll.error ?? "";
  }
  const bases = calculateParameterBases(profileBase, adjusted?.scores);
  for (const parameter of parameters) {
    const modifier = parseModifier(value(`parameter_${parameter.key}_modifier`));
    const base = bases[parameter.key];
    $(`#parameter-${parameter.key}`).textContent = base !== null && modifier !== null ? String(base + modifier) : "—";
    $(`#parameter-base-${parameter.key}`).textContent = `基礎値: ${base === null ? "—" : base}`;
    $(`#parameter-error-${parameter.key}`).textContent = modifier === null ? "補正は−9999〜9999の整数で入力してください。" : "";
  }
}

function message(text, isError = false) {
  notice.textContent = text;
  notice.classList.toggle("error", isError);
  notice.hidden = !text;
}

function showPanel(name) {
  tabs.forEach((tab) => {
    const active = tab.dataset.panel === name;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    $(`#panel-${tab.dataset.panel}`).hidden = !active;
  });
}

function updatePreview() {
  const value = (name) => form.elements[name].value;
  $("#preview-name").textContent = value("name").trim() || "名前未設定";
  $("#preview-subtitle").textContent = [value("race"), value("mainClass"), value("subClass")].filter(Boolean).join(" / ") || "種族・メイン職を設定しましょう";
  $("#preview-rank").textContent = `CR ${value("rank") || "—"}`;
  $("#preview-level").textContent = `LV ${value("level") || "—"}`;
  $("#visibility-label").textContent = isPublic ? "● リンク公開中" : "● 非公開";
}

function updateControls() {
  const viewing = Boolean(sharedId);
  fields.disabled = viewing || busy;
  ProfileUI.accountLink($("#auth-button"), user, currentProfile, user ? "../mypage.html?return=character-manager%2F" : "../auth.html?auth=login&return=character-manager%2F", { beforeLogout: () => sharedId || canLeave(), onLogin: openAuthPage });
  $("#new-character").disabled = busy || viewing;
  $("#save-button").hidden = viewing;
  $("#footer-save").hidden = viewing;
  $("#save-button").disabled = busy;
  $("#footer-save").disabled = busy;
  $("#share-button").hidden = viewing;
  $("#share-button").disabled = busy || !currentId || !user;
  $("#share-button").querySelector("span").textContent = isPublic ? "リンクをコピー" : "共有";
  $("#unshare-button").hidden = viewing || !currentId || !isPublic;
  $("#unshare-button").disabled = busy;
  $("#delete-button").hidden = viewing || !currentId;
  $("#delete-button").disabled = busy;
  updatePreview();
  updateCalculation();
  updateFeatSummary();
  updateEquipmentWarnings();
}

function setBusy(value) {
  busy = value;
  updateControls();
  renderList();
}

function loadCharacter(data = {}, id = null) {
  $("#character-import-url").value = "";
  for (const name of ["race", "mainClass"]) {
    const select = form.elements[name];
    for (const option of [...select.querySelectorAll("[data-legacy]")]) option.remove();
    const value = data[name];
    if (value && ![...select.options].some((option) => option.value === value)) {
      const option = new Option(`${value}（未対応）`, value);
      option.dataset.legacy = "true";
      select.add(option);
    }
    for (const name of Object.values(bonusFields)) {
      const select = form.elements[name];
      for (const option of [...select.querySelectorAll("[data-legacy]")]) option.remove();
      const value = String(data[name] ?? defaultValues[name]);
      if (![...select.options].some((option) => option.value === value)) {
        const option = new Option(`${value}（修正が必要）`, value);
        option.dataset.legacy = "true";
        select.add(option);
      }
    }
  }
  for (const element of fields.elements) {
    if (element.name) element.value = data[element.name] ?? defaultValues[element.name] ?? "";
  }
  learnedFeats = data.learnedFeats === undefined ? [] : structuredClone(data.learnedFeats);
  equipmentData = data.equipmentSlots === undefined ? emptyEquipment() : structuredClone(data.equipmentSlots);
  personalFactorData = data.personalFactors === undefined ? emptyPersonalFactors() : structuredClone(data.personalFactors);
  renderLearnedFeats();
  renderEquipment();
  renderPersonalFactors();
  currentId = id;
  isPublic = data.isPublic === true;
  dirty = false;
  showPanel("profile");
  updateControls();
  renderList();
}

function canLeave() {
  return !dirty || confirm("保存されていない変更があります。破棄しますか？");
}

function renderList() {
  const list = $("#character-list");
  list.replaceChildren();
  $("#character-count").textContent = String(characters.length);
  if (!characters.length) {
    const empty = document.createElement("p");
    empty.className = "list-empty";
    empty.textContent = user ? "まだキャラクターがいません。新しい冒険者を作りましょう。" : "ログインすると、保存したキャラクターがここに表示されます。";
    list.append(empty);
    return;
  }
  for (const character of characters) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `character-item${character.id === currentId && !sharedId ? " selected" : ""}`;
    button.disabled = busy || Boolean(sharedId);
    const title = document.createElement("strong");
    title.textContent = character.name || "名前未設定";
    const detail = document.createElement("small");
    detail.textContent = `CR ${character.rank || "—"}　${character.mainClass || "メイン職未設定"}${character.isPublic ? "　· 公開中" : ""}`;
    button.append(title, detail);
    button.addEventListener("click", () => {
      if (character.id !== currentId && canLeave()) {
        loadCharacter(character, character.id);
        message("");
      }
    });
    list.append(button);
  }
}

async function refreshList() {
  const version = ++listVersion;
  if (!user || !api) {
    characters = [];
    renderList();
    return;
  }
  const uid = user.uid;
  const snapshot = await api.getDocs(api.query(api.collection(db, "characters"), api.where("ownerId", "==", uid)));
  if (version !== listVersion || user?.uid !== uid) return;
  characters = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
  characters.sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0));
  renderList();
}

function reportError(action, error) {
  console.error(action, error);
  message(`${action}に失敗しました。接続状況やFirebaseの設定を確認してください。${error.code ? ` (${error.code})` : ""}`, true);
}

function getValues() {
  return { ...Object.fromEntries(new FormData(form).entries()), learnedFeats, equipmentSlots: equipmentData, personalFactors: personalFactorData };
}

async function saveCharacter() {
  const values = getValues();
  if (!validPersonalFactors(personalFactorData)) {
    if (!$("#tab-story").disabled) showPanel("story");
    message("PFの入力内容を確認してください。項目が長すぎるか、登録数が上限を超えています。", true);
    return;
  }
  if (!validEquipment(equipmentData)) {
    if (!$("#tab-equipment").disabled) showPanel("equipment");
    message("装備データまたは追加スロット数が不正です。追加スロット数は0〜999の整数で入力してください。", true);
    return;
  }
  if (!Array.isArray(learnedFeats) || !featUsage(learnedFeats)) {
    if (!$("#tab-skills").disabled) showPanel("skills");
    message("特技名・分類・各項目・SRを確認してください。取得SRは0〜9999、最大SRは1〜9999、補正は0〜9999の整数で、取得SRは最大SR以下にしてください。", true);
    return;
  }
  if (!values.name.trim()) {
    showPanel("profile");
    message("キャラクター名を入力してください。", true);
    form.elements.name.focus();
    return;
  }
  for (const name of ["rank", "level"]) {
    const input = form.elements[name];
    if (input.value && !input.validity.valid) {
      showPanel("profile");
      message("キャラクターランクとレベルは1〜999で入力してください。", true);
      input.focus();
      return;
    }
  }
  const { allocation } = calculationState();
  if (allocation.status === "invalid") {
    if (!$("#tab-abilities").disabled) showPanel("abilities");
    message(allocation.reason, true);
    return;
  }
  for (const ability of abilities) {
    const input = form.elements[`ability_${ability}_modifier`];
    if (parseModifier(input.value) === null) {
      if (!$("#tab-abilities").disabled) showPanel("abilities");
      message(`${ability.toUpperCase()}の能力基本値補正は−9999〜9999の整数で入力してください。`, true);
      return;
    }
  }
  for (const parameter of parameters) {
    const input = form.elements[`parameter_${parameter.key}_modifier`];
    if (parseModifier(input.value) === null) {
      if (!$("#tab-abilities").disabled) showPanel("abilities");
      message(`${parameter.label}の補正は−9999〜9999の整数で入力してください。`, true);
      return;
    }
  }
  for (const skill of skillValues) {
    const roll = skillRollState(skill);
    if (roll.error) {
      if (!$("#tab-abilities").disabled) showPanel("abilities");
      message(`${skill.label}：${roll.error}`, true);
      return;
    }
  }
  if (!user || !api) {
    message(api ? "保存するにはログインしてください。入力内容はこの画面を離れると失われます。" : "保存するにはFirebaseを設定し、ログインしてください。入力内容はこの画面を離れると失われます。", true);
    if (auth) openAuthPage();
    return;
  }
  values.name = values.name.trim();
  setBusy(true);
  try {
    const ref = currentId ? api.doc(db, "characters", currentId) : api.doc(api.collection(db, "characters"));
    const data = { ...values, ownerId: user.uid, isPublic, updatedAt: api.serverTimestamp() };
    if (currentId) await api.updateDoc(ref, data);
    else await api.setDoc(ref, data);
    currentId = ref.id;
    dirty = false;
    message(isPublic ? "保存しました。公開中のリンクにも変更が反映されます。" : "キャラクターを保存しました。");
    try {
      await refreshList();
    } catch (error) {
      reportError("一覧の更新", error);
    }
  } catch (error) {
    reportError("保存", error);
  } finally {
    setBusy(false);
  }
}

async function copyShareLink() {
  const url = new URL(location.pathname, location.href);
  url.searchParams.set("share", currentId);
  try {
    await navigator.clipboard.writeText(url.href);
    message("共有リンクをコピーしました。リンクを知っている人はログインせずに閲覧できます。");
  } catch (error) {
    console.error("共有リンクのコピー", error);
    message("自動コピーできませんでした。表示されたリンクを手動でコピーしてください。", true);
    prompt("共有リンクをコピーしてください。", url.href);
  }
}

tabs.forEach((tab) => tab.addEventListener("click", () => showPanel(tab.dataset.panel)));
form.addEventListener("input", (event) => {
  if (event.target.id === "character-import-url") return;
  dirty = true;
  updatePreview();
  updateCalculation();
  updateFeatSummary();
});
form.addEventListener("submit", (event) => { event.preventDefault(); if (!busy) void saveCharacter(); });
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});
$("#new-character").addEventListener("click", () => {
  if (!canLeave()) return;
  loadCharacter();
  message("");
});
function openAuthPage(mode = "login") {
  if (dirty && !sharedId) {
    sessionStorage.setItem("manager-auth-draft", JSON.stringify(getValues()));
  }
  location.assign(`../auth.html?auth=${mode}&return=character-manager%2F`);
}
$("#auth-button").addEventListener("click", (event) => {
  if (event.defaultPrevented || user) return;
  event.preventDefault();
  openAuthPage();
});
$("#share-button").addEventListener("click", async () => {
  if (!currentId || !user || busy) return;
  if (dirty) {
    message("共有する前に変更を保存してください。", true);
    return;
  }
  if (isPublic) {
    await copyShareLink();
    return;
  }
  if (!confirm("このキャラクターの全項目を、リンクを知っている人に公開します。公開しますか？")) return;
  setBusy(true);
  try {
    await api.updateDoc(api.doc(db, "characters", currentId), { isPublic: true, updatedAt: api.serverTimestamp() });
    isPublic = true;
    await copyShareLink();
    try { await refreshList(); } catch (error) { reportError("一覧の更新", error); }
  } catch (error) {
    reportError("共有", error);
  } finally {
    setBusy(false);
  }
});
$("#unshare-button").addEventListener("click", async () => {
  if (!currentId || !user || busy || !confirm("共有を解除しますか？ このリンクからは閲覧できなくなります。")) return;
  setBusy(true);
  try {
    await api.updateDoc(api.doc(db, "characters", currentId), { isPublic: false, updatedAt: api.serverTimestamp() });
    isPublic = false;
    message("共有を解除しました。");
    try { await refreshList(); } catch (error) { reportError("一覧の更新", error); }
  } catch (error) {
    reportError("共有の解除", error);
  } finally {
    setBusy(false);
  }
});
$("#delete-button").addEventListener("click", async () => {
  if (!currentId || !user || busy || !confirm("このキャラクターを削除しますか？ 元に戻せません。")) return;
  setBusy(true);
  try {
    await api.deleteDoc(api.doc(db, "characters", currentId));
    loadCharacter();
    message("キャラクターを削除しました。");
    try { await refreshList(); } catch (error) { reportError("一覧の更新", error); }
  } catch (error) {
    reportError("削除", error);
  } finally {
    setBusy(false);
  }
});

async function initialize() {
  loadCharacter();
  const draft = sessionStorage.getItem("manager-auth-draft");
  if (draft && !sharedId) {
    try {
      loadCharacter(JSON.parse(draft));
      dirty = true;
      sessionStorage.removeItem("manager-auth-draft");
    } catch (error) { console.error("入力内容の復元", error); }
  }
  if (sharedId) {
    $("#shared-banner").hidden = false;
    message("共有キャラクターを読み込んでいます。");
  }
  if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId || !firebaseConfig.appId) {
    message("Firebaseが未設定です。管理者はセットアップ手順に従って設定してください。保存・ログイン・共有は利用できません。", true);
    return;
  }
  try {
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
    ]);
    api = { ...authModule, ...firestoreModule };
    const app = appModule.initializeApp(firebaseConfig);
    auth = authModule.getAuth(app);
    db = firestoreModule.getFirestore(app);
    updateControls();
    authModule.onAuthStateChanged(auth, async (nextUser) => {
      const previousUid = user?.uid;
      user = nextUser;
      if (previousUid !== user?.uid) currentProfile = null;
      if (previousUid && previousUid !== user?.uid && !sharedId) loadCharacter();
      updateControls();
      if (user) {
        void ensureUserProfile(api, db, user).then((profile) => {
          if (user?.uid === nextUser.uid) { currentProfile = profile; updateControls(); }
        }).catch((error) => {
          console.error("ユーザープロフィールの保存", error);
          if (user?.uid === nextUser.uid) message("ログインしましたが、ユーザープロフィールを保存できませんでした。接続状況やFirestoreのルールを確認してください。", true);
        });
      }
      try { await refreshList(); } catch (error) { reportError("一覧の取得", error); }
    }, (error) => reportError("ログイン状態の取得", error));
    if (sharedId) {
      const snapshot = await api.getDoc(api.doc(db, "characters", sharedId));
      if (!snapshot.exists() || snapshot.data().isPublic !== true) throw new Error("Shared character is unavailable");
      loadCharacter(snapshot.data(), sharedId);
      message("");
    } else {
      message("");
    }
  } catch (error) {
    reportError(sharedId && db ? "共有キャラクターの読み込み" : "Firebaseの初期化", error);
  }
}

function updateFeatSummary() {
  const usage = Array.isArray(learnedFeats) ? featUsage(learnedFeats) : null;
  const limits = featLimits(form.elements.rank.value);
  for (const [key, selector] of [["combat", "#combat-feat-count"], ["general", "#general-feat-count"]]) {
    const output = $(selector);
    output.textContent = `${usage ? usage[key] : "—"} / ${limits ? limits[key] : "—"}`;
    output.classList.toggle("allocation-error", Boolean(usage && limits && usage[key] > limits[key]));
  }
  const guidance = $("#feat-guidance");
  const invalid = !usage;
  const exceeded = usage && limits && (usage.combat > limits.combat || usage.general > limits.general);
  guidance.classList.toggle("allocation-error", Boolean(invalid || exceeded));
  guidance.textContent = invalid
    ? "特技名・分類・SRを確認してください。取得SRは最大SR以下にしてください。"
    : exceeded ? "取得枠を超えています。下書きとして保存できます。" : "戦闘特技枠には自動取得分の3枠を含みます。取得SRが枠を消費し、SR補正は枠を消費しません。";
}

const featOptions = {
  timing: ["常時", "ブリーフィング", "セットアップ", "イニシアチブ", "ムーブ", "マイナー", "メジャー", "リアクション", "ダメージロール", "クリンナップ"],
  roll: ["判定なし", "自動成功", "本文"],
  target: ["自身", "単体", "範囲", "本文"],
  range: ["至近", "武器", "視界", "本文"],
  cost: ["－", "本文"],
  limit: ["－", "本文"]
};
const featJobTypes = ["共通特技", ...Object.keys(races).map((race) => `種族特技:${race}`),
  ...["戦士職", "回復職", "武器攻撃職", "魔法攻撃職"].map((job) => `アーキ職業特技:${job}`),
  ...Object.keys(mainClasses).map((job) => `メイン職業特技:${job}`)];

function renderLearnedFeats() {
  const list = $("#learned-feats");
  list.replaceChildren();
  if (!Array.isArray(learnedFeats)) {
    list.textContent = "保存済みの特技データを読み取れません。データは変更されません。";
    return;
  }
  if (!learnedFeats.length) {
    list.textContent = "まだ特技を取得していません。";
    return;
  }
  for (const feat of learnedFeats) {
    if (!feat || typeof feat !== "object") {
      const error = document.createElement("p");
      error.className = "allocation-error";
      error.textContent = "読み取れない特技データがあります。";
      list.append(error);
      continue;
    }
    const row = document.createElement("div");
    row.className = "feat-row";
    const makeInput = (key, text, type, min, max) => {
      const label = document.createElement("label");
      label.textContent = text;
      const input = document.createElement(type === "textarea" ? "textarea" : "input");
      if (type !== "textarea") input.type = type;
      if (type === "number") {
        input.min = String(min);
        input.max = String(max);
        input.step = "1";
      } else {
        input.maxLength = key === "name" ? 100 : 20000;
      }
      input.value = feat[key] ?? "";
      input.addEventListener("input", () => {
        feat[key] = type === "number" ? (input.value === "" ? NaN : Number(input.value)) : input.value;
        updateTotal();
        updateFeatSummary();
      });
      label.append(input);
      return label;
    };
    const name = makeInput("name", "特技名", "text");
    const typeLabel = document.createElement("label");
    typeLabel.textContent = "分類";
    const type = document.createElement("select");
    for (const value of ["戦闘", "一般"]) type.add(new Option(`${value}特技`, value));
    type.value = feat.type;
    type.addEventListener("input", () => { feat.type = type.value; updateFeatSummary(); });
    typeLabel.append(type);
    const rankLabel = makeInput("rank", "取得SR", "number", 0, 9999);
    const maxLabel = makeInput("maxRank", "最大SR", "number", 1, 9999);
    const modifierLabel = makeInput("modifier", "SR補正", "number", 0, 9999);
    const jobLabel = document.createElement("label");
    jobLabel.textContent = "特技種別";
    const jobSelect = document.createElement("select");
    jobSelect.add(new Option("未設定", ""));
    for (const value of featJobTypes) jobSelect.add(new Option(value, value));
    if (feat.jobType && !featJobTypes.includes(feat.jobType)) jobSelect.add(new Option(`${feat.jobType}（保存済み）`, feat.jobType));
    jobSelect.value = feat.jobType ?? "";
    jobSelect.addEventListener("input", () => { feat.jobType = jobSelect.value; updateFeatSummary(); });
    jobLabel.append(jobSelect);
    const flexibleSelect = (key, text) => {
      const wrapper = document.createElement("div");
      wrapper.className = "feat-flexible";
      const label = document.createElement("label");
      label.textContent = text;
      const select = document.createElement("select");
      select.add(new Option("未設定", ""));
      for (const option of featOptions[key]) select.add(new Option(option, option));
      select.add(new Option("その他（直接入力）", "__custom__"));
      const customLabel = makeInput(key, `${text}（直接入力）`, "text");
      const custom = customLabel.querySelector("input");
      const current = feat[key] ?? "";
      select.value = !current || featOptions[key].includes(current) ? current : "__custom__";
      customLabel.hidden = select.value !== "__custom__";
      select.addEventListener("input", () => {
        customLabel.hidden = select.value !== "__custom__";
        feat[key] = select.value === "__custom__" ? custom.value : select.value;
        updateFeatSummary();
      });
      label.append(select);
      wrapper.append(label, customLabel);
      return wrapper;
    };
    const details = [
      flexibleSelect("timing", "タイミング"), flexibleSelect("roll", "判定"),
      flexibleSelect("target", "対象"), flexibleSelect("range", "射程"),
      flexibleSelect("cost", "コスト"), flexibleSelect("limit", "制限"),
      makeInput("tags", "タグ（、区切り）", "text"),
      makeInput("effect", "効果", "textarea"), makeInput("explain", "解説", "textarea")
    ];
    details[6].className = "feat-description";
    details[7].className = "feat-description";
    details[8].className = "feat-description";
    const total = document.createElement("output");
    const updateTotal = () => {
      total.textContent = Number.isInteger(feat.rank) && Number.isInteger(feat.modifier)
        ? `合計 SR ${feat.rank + feat.modifier}（最大 ${feat.maxRank}）` : "合計 SR —";
    };
    updateTotal();
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-outline";
    remove.textContent = "削除";
    const updateRemoveLabel = () => remove.setAttribute("aria-label", `${feat.name?.trim() || "この特技"}を削除`);
    updateRemoveLabel();
    name.querySelector("input").addEventListener("input", updateRemoveLabel);
    remove.addEventListener("click", () => {
      learnedFeats = learnedFeats.filter((item) => item !== feat);
      dirty = true;
      renderLearnedFeats();
      updateFeatSummary();
    });
    row.append(name, typeLabel, rankLabel, maxLabel, modifierLabel, total, jobLabel, ...details);
    if (typeof feat.description === "string" && feat.description) {
      const legacy = document.createElement("details");
      legacy.className = "feat-description feat-legacy";
      const summary = document.createElement("summary");
      summary.textContent = "以前の内容を表示（必要に応じて各項目へ転記）";
      const content = document.createElement("pre");
      content.textContent = feat.description;
      legacy.append(summary, content);
      row.append(legacy);
    }
    row.append(remove);
    list.append(row);
  }
}
$("#add-feat").addEventListener("click", () => {
  if (!Array.isArray(learnedFeats)) return;
  learnedFeats.push({ name: "", type: "戦闘", rank: 1, maxRank: 1, modifier: 0 });
  dirty = true;
  renderLearnedFeats();
  updateFeatSummary();
  $("#learned-feats .feat-row:last-child input").focus();
});

function updateEquipmentWarnings() {
  const container = $("#equipment-warnings");
  container.replaceChildren();
  for (const warning of equipmentWarnings(equipmentData)) {
    const line = document.createElement("p");
    line.textContent = warning;
    container.append(line);
  }
  const count = $("#inventory-count");
  count.textContent = validEquipment(equipmentData)
    ? `基本2枠＋鞄の追加${equipmentData.extraSlots}枠。上限を超えた所持品も削除せず表示します。`
    : "追加スロット数は0〜999の整数で入力してください。";
}

function renderEquipment() {
  const slots = $("#equipment-slots");
  const inventory = $("#inventory-slots");
  slots.replaceChildren();
  inventory.replaceChildren();
  if (!validEquipment(equipmentData)) {
    slots.textContent = "保存済みの装備データを読み取れません。データは変更されません。";
    updateEquipmentWarnings();
    return;
  }
  $("#extra-item-slots").value = String(equipmentData.extraSlots);
  const createItem = (item, title, allowed, overflow = false) => {
    const card = document.createElement("div");
    card.className = "equipment-card";
    const heading = document.createElement("strong");
    heading.textContent = `${title}${overflow ? "（枠超過）" : ""}`;
    card.append(heading);
    if (allowed) {
      const hint = document.createElement("small");
      hint.textContent = `対応タグ：${allowed.join("、")}`;
      card.append(hint);
    }
    for (const [key, labelText] of [["name", "アイテム名"], ["tags", "タグ"], ["notes", "内容・メモ"]]) {
      const label = document.createElement("label");
      label.textContent = labelText;
      const input = document.createElement(key === "notes" ? "textarea" : "input");
      input.maxLength = 20000;
      input.value = item[key];
      input.setAttribute("aria-label", `${title} ${labelText}`);
      input.addEventListener("input", () => { item[key] = input.value; updateEquipmentWarnings(); });
      label.append(input);
      card.append(label);
    }
    return card;
  };
  for (const [key, label, allowed] of equipmentSlots) slots.append(createItem(equipmentData.slots[key], label, allowed));
  const capacity = 2 + equipmentData.extraSlots;
  const length = Math.max(capacity, equipmentData.items.length);
  while (equipmentData.items.length < length) equipmentData.items.push({ name: "", tags: "", notes: "" });
  for (let index = 0; index < length; index++) {
    inventory.append(createItem(equipmentData.items[index], `所持品スロット${index + 1}`, null, index >= capacity));
  }
  updateEquipmentWarnings();
}

function markPersonalFactorsDirty() {
  dirty = true;
}

function renderPersonalFactors() {
  const warning = $("#pf-data-warning");
  warning.textContent = "";
  if (!validPersonalFactors(personalFactorData)) {
    warning.textContent = "保存済みのPFデータを読み取れません。内容は変更せず保持しています。";
    $("#character-tags").replaceChildren();
    $("#connections").replaceChildren();
    $("#unions").replaceChildren();
    $("#sub-job-history").replaceChildren();
    for (const id of ["add-character-tag", "add-connection", "add-union", "add-sub-job"]) $(`#${id}`).disabled = true;
    return;
  }
  for (const id of ["add-character-tag", "add-connection", "add-union", "add-sub-job"]) $(`#${id}`).disabled = false;
  const tagList = $("#character-tags");
  tagList.replaceChildren();
  for (const [index, tag] of personalFactorData.tags.entries()) {
    const row = document.createElement("div");
    row.className = "tag-row";
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 500;
    input.value = tag;
    input.setAttribute("aria-label", `人物タグ ${index + 1}`);
    input.addEventListener("input", () => { personalFactorData.tags[index] = input.value; markPersonalFactorsDirty(); });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-outline";
    remove.textContent = "削除";
    remove.addEventListener("click", () => {
      personalFactorData.tags.splice(index, 1);
      markPersonalFactorsDirty();
      renderPersonalFactors();
    });
    row.append(input, remove);
    tagList.append(row);
  }
  for (const [field, selector] of [["name", "#creed-name"], ["belief", "#creed-belief"], ["tag", "#creed-tag"], ["detail", "#creed-detail"]]) {
    const input = $(selector);
    input.value = personalFactorData.creed[field];
    input.oninput = () => { personalFactorData.creed[field] = input.value; markPersonalFactorsDirty(); };
  }
  const renderRelations = (key, containerId, labels) => {
    const container = $(containerId);
    container.replaceChildren();
    for (const [index, item] of personalFactorData[key].entries()) {
      const card = document.createElement("div");
      card.className = "pf-card";
      for (const [field, labelText, multiline] of labels) {
        const label = document.createElement("label");
        label.textContent = labelText;
        const input = document.createElement(multiline ? "textarea" : "input");
        input.maxLength = field === "tags" ? 5000 : field === "name" ? 500 : 20000;
        input.value = item[field];
        input.setAttribute("aria-label", `${key} ${index + 1} ${labelText}`);
        input.addEventListener("input", () => { item[field] = input.value; markPersonalFactorsDirty(); });
        label.append(input);
        card.append(label);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-outline";
      remove.textContent = "削除";
      remove.addEventListener("click", () => {
        personalFactorData[key].splice(index, 1);
        markPersonalFactorsDirty();
        renderRelations(key, containerId, labels);
      });
      card.append(remove);
      container.append(card);
    }
  };
  renderRelations("connections", "#connections", [["name", "人物名", false], ["tags", "タグ（、区切り）", false], ["detail", "関係・備考", true]]);
  renderRelations("unions", "#unions", [["name", "ユニオン名", false], ["tags", "タグ（、区切り）", false], ["detail", "備考", true]]);
  renderRelations("subJobHistory", "#sub-job-history", [["name", "サブ職業", false], ["detail", "期間・備考", true]]);
}

$("#add-character-tag").addEventListener("click", () => {
  if (personalFactorData.tags.length >= 200) {
    message("人物タグは200件まで登録できます。", true);
    return;
  }
  personalFactorData.tags.push("");
  markPersonalFactorsDirty();
  renderPersonalFactors();
  $("#character-tags .tag-row:last-child input").focus();
});
for (const [buttonId, key, containerId] of [["add-connection", "connections", "connections"], ["add-union", "unions", "unions"], ["add-sub-job", "subJobHistory", "sub-job-history"]]) {
  $(`#${buttonId}`).addEventListener("click", () => {
    if (personalFactorData[key].length >= 200) {
      message("200件まで登録できます。", true);
      return;
    }
    personalFactorData[key].push(key === "subJobHistory" ? { name: "", detail: "" } : { name: "", tags: "", detail: "" });
    markPersonalFactorsDirty();
    renderPersonalFactors();
    $(`#${containerId} input:last-of-type`).focus();
  });
}

$("#extra-item-slots").addEventListener("input", (event) => {
  const input = event.target;
  equipmentData.extraSlots = input.value === "" ? NaN : Number(input.value);
  updateEquipmentWarnings();
});
$("#extra-item-slots").addEventListener("change", () => {
  if (validEquipment(equipmentData)) renderEquipment();
});
$("#add-inventory-slot").addEventListener("click", () => {
  if (!validEquipment(equipmentData)) {
    message("所持品を追加する前に、追加スロット数を確認してください。", true);
    return;
  }
  if (equipmentData.items.length >= 2000) {
    message("これ以上所持品スロットを追加できません。", true);
    return;
  }
  equipmentData.items.push({ name: "", tags: "", notes: "" });
  dirty = true;
  renderEquipment();
  $("#inventory-slots .equipment-card:last-child input").focus();
});

$("#character-import").addEventListener("click", async () => {
  if (busy || sharedId) return;
  const id = characterId($("#character-import-url").value);
  if (id === null) {
    message("冒険窓口のキャラクターURLまたは数字のIDを入力してください。", true);
    return;
  }
  setBusy(true);
  try {
    const response = await fetch(`https://lhrpg.com/lhz/api/${id}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { profile, feats, equipment, personalFactors } = parseCharacter(await response.json());
    if (!confirm(`${profile.name} の基本情報・特技 ${feats.length} 件・装備と所持品・PFタグとクリード・コネクション・ユニオンを取り込みます。サブ職業履歴、能力値と従来のメモは変更しません。よろしいですか？`)) return;
    for (const [name, value] of Object.entries(profile)) {
      const input = form.elements[name];
      if (input instanceof HTMLSelectElement && ![...input.options].some((option) => option.value === value)) {
        const option = new Option(`${value}（未対応）`, value);
        option.dataset.legacy = "true";
        input.add(option);
      }
      input.value = value;
    }
    learnedFeats = feats;
    equipmentData = equipment;
    personalFactorData = { ...personalFactors, subJobHistory: personalFactorData.subJobHistory };
    dirty = true;
    renderLearnedFeats();
    renderEquipment();
    renderPersonalFactors();
    message("基本情報・特技・装備・所持品・PFを取り込みました。サブ職業履歴はJSONにないため変更していません。");
  } catch (error) {
    console.error("キャラクターの取り込み", error);
    message(`キャラクターを取り込めませんでした。URL、公開設定、接続状況やデータを確認してください。（${error.message}）`, true);
  } finally {
    setBusy(false);
  }
});
void initialize();
