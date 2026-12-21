import { firebaseConfig } from "../character-manager/firebase-config.js";
import { authErrorMessage, authHelp, authModeFromSearch, authReturnUrl, ensureUserProfile, getUserProfile, submitEmailAuth, validateCredentials } from "../character-manager/auth.js";

const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const requested = authModeFromSearch(location.search);
const destination = authReturnUrl(params.get("return"), location.href);
let mode = requested || "login";
let api, auth, db, user, busy = false, handled = false;

function message(text = "", success = false, help = null) {
  const element = $("#auth-message");
  element.textContent = text;
  element.classList.toggle("success", success);
  element.hidden = !text;
  $("#auth-help").hidden = !help;
  if (help) {
    $("#auth-console-link").href = help.href;
    $("#auth-console-link").textContent = help.label;
    $("#auth-domain-area").hidden = !help.domain;
    $("#auth-domain").textContent = help.domain || "";
  }
}

function controls() {
  for (const id of ["auth-login-tab", "auth-register-tab", "auth-submit", "auth-reset", "auth-google", "auth-logout"]) $(`#${id}`).disabled = busy || !auth;
  $("#auth-email").disabled = busy || !auth;
  $("#auth-password").disabled = busy || !auth;
  $("#auth-submit").textContent = busy ? "処理中…" : mode === "register" ? "登録する" : mode === "reset" ? "再設定メールを送信" : "ログイン";
}

function setMode(next) {
  mode = next;
  const reset = mode === "reset";
  const register = mode === "register";
  $("#auth-title").textContent = reset ? "パスワードの再設定" : register ? "新規登録" : "ログイン";
  $("#auth-description").textContent = reset ? "登録したメールアドレスに再設定用リンクを送信します。" : register ? "メールアドレスとパスワードでアカウントを作成できます。" : "メールアドレスとパスワードでログインできます。";
  $("#auth-login-tab").setAttribute("aria-pressed", String(mode === "login"));
  $("#auth-register-tab").setAttribute("aria-pressed", String(register));
  $("#auth-password-label").hidden = reset;
  $("#auth-password").required = !reset;
  $("#auth-password").autocomplete = register ? "new-password" : "current-password";
  $("#auth-password-hint").hidden = !register;
  $("#auth-reset").textContent = reset ? "ログインに戻る" : "パスワードを忘れた場合";
  $("#auth-reset").hidden = register;
  $("#auth-google-area").hidden = reset;
  $("#auth-password").value = "";
  message();
  controls();
}

function account(next) {
  user = next;
  $("#auth-anonymous").hidden = Boolean(user);
  $("#auth-account").hidden = !user;
  if (user) {
    $("#auth-title").textContent = "ログイン中";
    $("#auth-description").textContent = "このアカウントで表示状態とパーティを保存できます。";
    $("#auth-account-email").textContent = user.email || user.displayName || "Googleアカウント";
    $("#auth-mypage").href = `mypage.html?return=${encodeURIComponent(destination)}`;
    ProfileUI.accountLink($("#auth-header-account"), user, null, "mypage.html");
    $("#auth-header-account").hidden = false;
    if (api && db) void getUserProfile(api, db, user).then((profile) => {
      if (user?.uid === next?.uid) ProfileUI.accountLink($("#auth-header-account"), user, profile, "mypage.html");
    }).catch((error) => console.error("プロフィールの取得", error));
  } else {
    ProfileUI.accountLink($("#auth-header-account"), null, null, "auth.html?auth=login", { onLogin: (next) => setMode(next) });
    if ($("#auth-title").textContent === "ログイン中") setMode("login");
  }
  controls();
}

async function perform(action, reset = false, redirect = true, provider = mode) {
  if (busy || !auth) return;
  busy = true;
  message();
  controls();
  try {
    await action();
    if (reset) message("メールアドレスが登録済みの場合、再設定用リンクを送信します。メールをご確認ください。", true);
    else if (redirect) {
      handled = true;
      if (auth.currentUser) {
        try { await ensureUserProfile(api, db, auth.currentUser); }
        catch (error) { console.error("ユーザープロフィールの保存", error); }
      }
      location.replace(destination);
    }
  } catch (error) {
    console.error("認証操作", error);
    message(authErrorMessage(error, provider), false, authHelp(error, firebaseConfig.projectId, location.hostname));
  } finally {
    busy = false;
    controls();
  }
}

$("#auth-continue").href = destination;
$(".auth-back").href = destination;
$("#auth-login-tab").addEventListener("click", () => { if (!busy) setMode("login"); });
$("#auth-register-tab").addEventListener("click", () => { if (!busy) setMode("register"); });
$("#auth-reset").addEventListener("click", () => { if (!busy) setMode(mode === "reset" ? "login" : "reset"); });
$("#auth-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const error = validateCredentials(mode, email, password);
  if (error) {
    message(error);
    $(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !email ? "#auth-email" : "#auth-password").focus();
    return;
  }
  void perform(() => submitEmailAuth(api, auth, mode, email, password), mode === "reset");
});
$("#auth-google").addEventListener("click", () => perform(() => api.signInWithPopup(auth, new api.GoogleAuthProvider()), false, true, "google"));
$("#auth-logout").addEventListener("click", () => perform(async () => {
  await api.signOut(auth);
  localStorage.removeItem("lastViewedCharacterUrls");
  localStorage.removeItem("visualizer-account-uid");
  sessionStorage.removeItem("visualizer-login-draft");
  setMode("login");
  account(null);
  message("ログアウトしました。", true);
  handled = true;
}, false, false));

async function initialize() {
  setMode(mode);
  ProfileUI.accountLink($("#auth-header-account"), null, null, "auth.html?auth=login", { onLogin: (next) => setMode(next) });
  if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId || !firebaseConfig.appId) {
    message("Firebaseが未設定です。管理者はセットアップ手順に従って設定してください。");
    return;
  }
  try {
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
    ]);
    api = { ...authModule, ...firestoreModule };
    const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(firebaseConfig);
    auth = authModule.getAuth(app);
    db = firestoreModule.getFirestore(app);
    controls();
    let initial = true;
    authModule.onAuthStateChanged(auth, (next) => {
      if (initial) {
        initial = false;
        if (next && requested) { location.replace(destination); return; }
      }
      if (!handled) account(next);
    }, (error) => message(authErrorMessage(error), false, authHelp(error, firebaseConfig.projectId, location.hostname)));
  } catch (error) {
    console.error("Firebaseの初期化", error);
    message(authErrorMessage(error), false, authHelp(error, firebaseConfig.projectId, location.hostname));
  }
}
void initialize();
