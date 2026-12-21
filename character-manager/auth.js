const errors = {
  "auth/email-already-in-use": "このメールアドレスはすでに登録されています。ログインするか、Googleで登録した場合はGoogleログインをお使いください。",
  "auth/invalid-credential": "メールアドレスまたはパスワードが正しくありません。",
  "auth/invalid-login-credentials": "メールアドレスまたはパスワードが正しくありません。",
  "auth/user-not-found": "メールアドレスまたはパスワードが正しくありません。",
  "auth/wrong-password": "メールアドレスまたはパスワードが正しくありません。",
  "auth/invalid-email": "メールアドレスの形式を確認してください。",
  "auth/missing-password": "パスワードを入力してください。",
  "auth/weak-password": "パスワードは6文字以上で入力してください。",
  "auth/password-does-not-meet-requirements": "パスワードが設定条件を満たしていません。より長く、複雑なパスワードをお試しください。",
  "auth/user-disabled": "このアカウントは利用できません。",
  "auth/requires-recent-login": "安全のため再認証が必要です。ログインし直してからもう一度お試しください。",
  "auth/too-many-requests": "操作が集中しています。しばらく待ってから再度お試しください。",
  "auth/network-request-failed": "ネットワークに接続できませんでした。接続状況を確認してください。",
  "auth/popup-closed-by-user": "Googleログインをキャンセルしました。",
  "auth/cancelled-popup-request": "Googleログインをキャンセルしました。",
  "auth/popup-blocked": "ポップアップがブロックされました。ブラウザで許可してから再度お試しください。",
  "auth/account-exists-with-different-credential": "このメールアドレスには別のログイン方法が登録されています。登録時の方法でログインしてください。",
  "auth/operation-not-allowed": "このログイン方法は現在利用できません。管理者はFirebase Authenticationの「ログイン方法」で該当するプロバイダを有効にしてください。",
  "auth/unauthorized-domain": "このサイトのドメインはFirebase Authenticationで許可されていません。管理者は「設定」→「承認済みドメイン」に、このサイトのドメインを追加してください。"
};

export function authModeFromSearch(search) {
  const mode = new URLSearchParams(search).get("auth");
  return ["register", "login"].includes(mode) ? mode : null;
}

export function authReturnUrl(value, base) {
  const fallback = new URL("character/", base);
  try {
    const target = new URL(value || fallback.href, base);
    if (target.origin !== fallback.origin || target.pathname.endsWith("/auth.html")) return fallback.href;
    return target.href;
  } catch { return fallback.href; }
}

export function authErrorMessage(error, mode = "") {
  if (error?.code === "auth/operation-not-allowed") {
    if (mode === "google") return "Googleログインは無効です。管理者はFirebase Authenticationの「ログイン方法」で「Google」を有効にしてください。";
    if (["register", "login", "reset"].includes(mode)) return "メール/パスワード認証は無効です。管理者はFirebase Authenticationの「ログイン方法」で「メール/パスワード」を有効にしてください。Firestoreのルールでは解決しません。";
  }
  return errors[error?.code] || `認証操作に失敗しました。接続状況やFirebaseの設定を確認してください。${error?.code ? ` (${error.code})` : ""}`;
}

export function authHelp(error, projectId, hostname = "") {
  if (error?.code === "auth/operation-not-allowed") return {
    href: `https://console.firebase.google.com/project/${encodeURIComponent(projectId)}/authentication/providers`,
    label: "Firebaseコンソールでログイン方法を確認する ↗"
  };
  if (error?.code === "auth/unauthorized-domain") return {
    href: `https://console.firebase.google.com/project/${encodeURIComponent(projectId)}/authentication/settings`,
    label: "Firebaseコンソールで承認済みドメインを確認する ↗",
    domain: hostname || ""
  };
  return null;
}

export function validateCredentials(mode, email, password) {
  if (!email.trim()) return "メールアドレスを入力してください。";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "メールアドレスの形式を確認してください。";
  if (mode !== "reset" && !password) return "パスワードを入力してください。";
  if (mode === "register" && password.length < 6) return "パスワードは6文字以上で入力してください。";
  return "";
}

export async function submitEmailAuth(api, auth, mode, email, password) {
  const address = email.trim();
  if (mode === "register") return api.createUserWithEmailAndPassword(auth, address, password);
  if (mode === "login") return api.signInWithEmailAndPassword(auth, address, password);
  if (mode === "reset") return api.sendPasswordResetEmail(auth, address);
  throw new Error(`Unknown auth mode: ${mode}`);
}

export async function ensureUserProfile(api, db, user) {
  if (!user) return;
  const ref = api.doc(db, "users", user.uid);
  return api.runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const existing = snapshot.exists() ? snapshot.data() : null;
    const email = user.email || existing?.email || "";
    const displayName = user.displayName?.trim().slice(0, 100) || existing?.displayName || "";
    const accountName = existing?.accountName || (displayName || email.split("@")[0] || "冒険者").slice(0, 30);
    const avatarIcon = existing?.avatarIcon || "guardian";
    const avatarColor = existing?.avatarColor || "#d4975d";
    if (existing && existing.email === email && existing.displayName === displayName &&
        existing.accountName === accountName && existing.avatarIcon === avatarIcon && existing.avatarColor === avatarColor) return existing;
    const data = { email, displayName, accountName, avatarIcon, avatarColor, updatedAt: api.serverTimestamp() };
    if (existing) { transaction.update(ref, data); return { ...existing, ...data }; }
    transaction.set(ref, { ...data, createdAt: api.serverTimestamp() });
    return data;
  });
}

export async function getUserProfile(api, db, user) {
  if (!user) return null;
  const snapshot = await api.getDoc(api.doc(db, "users", user.uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function saveUserProfile(api, db, user, values) {
  if (!user) throw new Error("ログインしてください。");
  const ref = api.doc(db, "users", user.uid);
  await api.updateDoc(ref, { ...values, updatedAt: api.serverTimestamp() });
}

export async function changeAccountPassword(api, user, currentPassword, nextPassword) {
  const credential = api.EmailAuthProvider.credential(user.email, currentPassword);
  await api.reauthenticateWithCredential(user, credential);
  await api.updatePassword(user, nextPassword);
}

export async function reauthenticateAccount(api, user, password = "") {
  if (user.providerData.some((provider) => provider.providerId === "password")) {
    if (!password) throw new Error("現在のパスワードを入力してください。");
    await api.reauthenticateWithCredential(user, api.EmailAuthProvider.credential(user.email, password));
  } else {
    await api.reauthenticateWithPopup(user, new api.GoogleAuthProvider());
  }
}

export async function deleteAccountData(api, db, user) {
  const collections = [api.collection(db, "users", user.uid, "parties"), api.query(api.collection(db, "characters"), api.where("ownerId", "==", user.uid))];
  const snapshots = await Promise.all(collections.map((target) => api.getDocs(target)));
  const refs = snapshots.flatMap((snapshot) => snapshot.docs.map((item) => item.ref));
  refs.unshift(api.doc(db, "users", user.uid), api.doc(db, "users", user.uid, "visualizer", "partyQuota"));
  refs.push(api.doc(db, "users", user.uid, "visualizer", "state"));
  for (let index = 0; index < refs.length; index += 400) {
    const batch = api.writeBatch(db);
    for (const ref of refs.slice(index, index + 400)) batch.delete(ref);
    await batch.commit();
  }
}
