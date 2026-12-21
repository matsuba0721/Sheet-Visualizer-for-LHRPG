import test from "node:test";
import assert from "node:assert/strict";
import { authErrorMessage, authHelp, authModeFromSearch, authReturnUrl, changeAccountPassword, deleteAccountData, ensureUserProfile, reauthenticateAccount, saveUserProfile, submitEmailAuth, validateCredentials } from "./auth.js";

test("homepage authentication links select only supported modes", () => {
  assert.equal(authModeFromSearch("?auth=register"), "register");
  assert.equal(authModeFromSearch("?auth=login&share=123"), "login");
  assert.equal(authModeFromSearch("?auth=reset"), null);
  assert.equal(authModeFromSearch("?share=123"), null);
});

test("authentication return paths stay on the same site and avoid auth loops", () => {
  const base = "https://example.com/auth.html";
  assert.equal(authReturnUrl("character-manager/", base), "https://example.com/character-manager/");
  assert.equal(authReturnUrl(null, base), "https://example.com/character/");
  assert.equal(authReturnUrl("https://evil.example/", base), "https://example.com/character/");
  assert.equal(authReturnUrl("/auth.html?auth=login", base), "https://example.com/character/");
});

test("credentials are validated for registration, login and password reset", () => {
  assert.match(validateCredentials("register", "", ""), /メールアドレス/);
  assert.match(validateCredentials("register", "invalid", "secret"), /形式/);
  assert.match(validateCredentials("register", "user@example.com", "short"), /6文字/);
  assert.match(validateCredentials("login", "user@example.com", ""), /パスワード/);
  assert.equal(validateCredentials("register", "user@example.com", "secret"), "");
  assert.equal(validateCredentials("login", "user@example.com", "short"), "");
  assert.equal(validateCredentials("reset", "user@example.com", ""), "");
});

test("email registration, login and password reset call their corresponding Firebase methods", async () => {
  const calls = [];
  const auth = {};
  const api = Object.fromEntries(["createUserWithEmailAndPassword", "signInWithEmailAndPassword", "sendPasswordResetEmail"].map((key) =>
    [key, async (...args) => { calls.push([key, ...args]); return key; }]));
  assert.equal(await submitEmailAuth(api, auth, "register", " user@example.com ", "secret"), "createUserWithEmailAndPassword");
  assert.equal(await submitEmailAuth(api, auth, "login", " user@example.com ", "secret"), "signInWithEmailAndPassword");
  assert.equal(await submitEmailAuth(api, auth, "reset", " user@example.com ", ""), "sendPasswordResetEmail");
  assert.deepEqual(calls, [
    ["createUserWithEmailAndPassword", auth, "user@example.com", "secret"],
    ["signInWithEmailAndPassword", auth, "user@example.com", "secret"],
    ["sendPasswordResetEmail", auth, "user@example.com"]
  ]);
  await assert.rejects(submitEmailAuth(api, auth, "invalid", "", ""), /Unknown auth mode/);
});

test("authentication errors are localized without exposing passwords", () => {
  assert.match(authErrorMessage({ code: "auth/email-already-in-use" }), /すでに登録/);
  assert.match(authErrorMessage({ code: "auth/wrong-password" }), /正しくありません/);
  assert.match(authErrorMessage({ code: "auth/invalid-credential" }), /正しくありません/);
  assert.match(authErrorMessage({ code: "auth/operation-not-allowed" }), /Firebase Authentication/);
  assert.match(authErrorMessage({ code: "auth/operation-not-allowed" }, "register"), /メール\/パスワード.*有効/);
  assert.match(authErrorMessage({ code: "auth/operation-not-allowed" }, "login"), /Firestoreのルールでは解決しません/);
  assert.match(authErrorMessage({ code: "auth/operation-not-allowed" }, "reset"), /メール\/パスワード/);
  assert.match(authErrorMessage({ code: "auth/operation-not-allowed" }, "google"), /Google.*有効/);
  assert.match(authErrorMessage({ code: "auth/unauthorized-domain" }, "google"), /承認済みドメイン/);
  assert.match(authErrorMessage({ code: "auth/unknown" }), /auth\/unknown/);
});

test("authentication configuration help points to the correct Firebase setting and current hostname", () => {
  assert.deepEqual(authHelp({ code: "auth/unauthorized-domain" }, "project", "example.com"), {
    href: "https://console.firebase.google.com/project/project/authentication/settings",
    label: "Firebaseコンソールで承認済みドメインを確認する ↗",
    domain: "example.com"
  });
  assert.equal(authHelp({ code: "auth/unauthorized-domain" }, "project", "localhost").domain, "localhost");
  assert.equal(authHelp({ code: "auth/unauthorized-domain" }, "project").domain, "");
  assert.equal(authHelp({ code: "auth/operation-not-allowed" }, "project").href, "https://console.firebase.google.com/project/project/authentication/providers");
  assert.equal(authHelp({ code: "auth/popup-closed-by-user" }, "project"), null);
});

function profileApi(initial = null) {
  let stored = initial;
  const operations = [];
  const db = {};
  const ref = {};
  const api = {
    doc: (database, collection, uid) => {
      assert.equal(database, db);
      assert.equal(collection, "users");
      assert.equal(uid, "uid");
      return ref;
    },
    serverTimestamp: () => "timestamp",
    runTransaction: async (database, callback) => {
      assert.equal(database, db);
      return callback({
        get: async (target) => {
          assert.equal(target, ref);
          return { exists: () => stored !== null, data: () => stored };
        },
        set: (target, value) => { assert.equal(target, ref); operations.push(["set", value]); stored = value; },
        update: (target, value) => { assert.equal(target, ref); operations.push(["update", value]); stored = { ...stored, ...value }; }
      });
    }
  };
  return { api, db, operations, stored: () => stored };
}

test("profile creation stores only non-secret user data under the authenticated UID", async () => {
  const { api, db, operations, stored } = profileApi();
  await ensureUserProfile(api, db, { uid: "uid", email: "user@example.com", password: "secret", displayName: "  冒険者  " });
  assert.deepEqual(operations, [["set", { email: "user@example.com", displayName: "冒険者", accountName: "冒険者", avatarIcon: "guardian", avatarColor: "#d4975d", updatedAt: "timestamp", createdAt: "timestamp" }]]);
  assert.equal("password" in stored(), false);
});

test("profile synchronization preserves creation and existing names when a provider supplies none", async () => {
  const { api, db, operations, stored } = profileApi({ email: "old@example.com", displayName: "冒険者", accountName: "独自名", avatarIcon: "bard", avatarColor: "#405875", createdAt: "original" });
  await ensureUserProfile(api, db, { uid: "uid", email: "new@example.com", displayName: null });
  assert.deepEqual(operations, [["update", { email: "new@example.com", displayName: "冒険者", accountName: "独自名", avatarIcon: "bard", avatarColor: "#405875", updatedAt: "timestamp" }]]);
  assert.equal(stored().createdAt, "original");
  await ensureUserProfile(api, db, { uid: "uid", email: "new@example.com", displayName: "" });
  assert.equal(operations.length, 1);
  await ensureUserProfile(api, db, null);
  assert.equal(operations.length, 1);
});

test("profile edits preserve account fields and reauthenticate password changes", async () => {
  const calls = [];
  const api = {
    doc: (db, collection, uid) => [collection, uid],
    updateDoc: async (...args) => calls.push(["update", ...args]),
    serverTimestamp: () => "timestamp",
    EmailAuthProvider: { credential: (...args) => args },
    reauthenticateWithCredential: async (...args) => calls.push(["reauth", ...args]),
    updatePassword: async (...args) => calls.push(["password", ...args])
  };
  const user = { uid: "uid", email: "test@example.com", providerData: [{ providerId: "password" }] };
  await saveUserProfile(api, {}, user, { accountName: "冒険者" });
  await changeAccountPassword(api, user, "old-password", "new-password");
  assert.deepEqual(calls, [
    ["update", ["users", "uid"], { accountName: "冒険者", updatedAt: "timestamp" }],
    ["reauth", user, ["test@example.com", "old-password"]],
    ["password", user, "new-password"]
  ]);
  await assert.rejects(reauthenticateAccount(api, user, ""), /現在のパスワード/);
});

test("account deletion collects parties, owned characters, state and profile before deleting", async () => {
  const deleted = [];
  const refs = { party: { id: "party" }, character: { id: "character" } };
  const api = {
    collection: (...args) => args,
    query: (...args) => args,
    where: (...args) => args,
    doc: (...args) => args.slice(1).join("/"),
    getDocs: async (target) => ({ docs: target[3] === "parties" ? [{ ref: refs.party }] : [{ ref: refs.character }] }),
    writeBatch: () => ({ delete: (ref) => deleted.push(ref), commit: async () => {} })
  };
  await deleteAccountData(api, {}, { uid: "uid" });
  assert.deepEqual(deleted, ["users/uid", "users/uid/visualizer/partyQuota", refs.party, refs.character, "users/uid/visualizer/state"]);
});
