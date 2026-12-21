import { firebaseConfig } from "../character-manager/firebase-config.js";
import { authErrorMessage, authReturnUrl, changeAccountPassword, deleteAccountData, ensureUserProfile, reauthenticateAccount, saveUserProfile } from "../character-manager/auth.js";

const $ = (selector) => document.querySelector(selector);
const profileUI = globalThis.ProfileUI;
const returnUrl = authReturnUrl(new URLSearchParams(location.search).get("return"), location.href);
let api,
	auth,
	db,
	user,
	profile,
	deleting = false;

function status(text = "", error = false) {
	const element = $("#mypage-status");
	element.textContent = text;
	element.classList.toggle("success", !error && Boolean(text));
	element.hidden = !text;
}

function setProfile(data) {
	profile = profileUI.from(user, data);
	$("#account-name").value = profile.accountName;
	$("#avatar-color").value = profile.avatarColor;
	renderAvatar();
	profileUI.accountLink($("#mypage-account"), user, profile, "mypage.html");
	$("#mypage-account").hidden = false;
}

function renderAvatar() {
	profileUI.avatar($("#avatar-preview"), profile);
	$("#avatar-preview-name").textContent = profile.accountName;
	for (const button of $("#avatar-icons").children) button.setAttribute("aria-pressed", String(button.dataset.icon === profile.avatarIcon));
	for (const button of $("#avatar-colors").children) button.setAttribute("aria-pressed", String(button.dataset.color === profile.avatarColor));
}

function renderOptions() {
	for (const [id, label] of profileUI.icons) {
		const button = document.createElement("button");
		button.type = "button";
		button.dataset.icon = id;
		button.setAttribute("aria-label", label);
		const image = document.createElement("img");
		image.src = profileUI.iconUrl(id, "#e6d4b4");
		image.alt = "";
		const text = document.createElement("span");
		text.textContent = label;
		button.append(image, text);
		button.addEventListener("click", () => {
			profile.avatarIcon = id;
			renderAvatar();
		});
		$("#avatar-icons").append(button);
	}
	for (const color of profileUI.colors) {
		const button = document.createElement("button");
		button.type = "button";
		button.dataset.color = color;
		button.style.backgroundColor = color;
		button.setAttribute("aria-label", color);
		button.addEventListener("click", () => {
			profile.avatarColor = color;
			$("#avatar-color").value = color;
			renderAvatar();
		});
		$("#avatar-colors").append(button);
	}
}

async function parties() {
	const list = $("#mypage-parties");
	list.textContent = "読み込んでいます。";
	try {
		const snapshot = await api.getDocs(api.collection(db, "users", user.uid, "parties"));
		list.replaceChildren();
		const parties = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
		$("#mypage-party-quota").textContent = `使用枠 ${PartyRules.used(parties)} / ${PartyRules.limit}（残り ${PartyRules.remaining(parties)}枠）`;
		if (snapshot.empty) {
			list.textContent = "保存済みパーティはありません。";
			return;
		}
		for (const item of snapshot.docs) {
			const party = item.data();
			const type = PartyRules.type(party.type || PartyRules.infer(party.members.length).id);
			const row = document.createElement("div");
			row.className = "mypage-party";
			const text = document.createElement("span");
			text.textContent = `${party.name}（${type.label}・${PartyRules.slots(party)}枠・${party.members.length}名）`;
			const open = document.createElement("a");
			open.className = "auth-secondary";
			open.textContent = "開く";
			open.href = `character/?party=${encodeURIComponent(item.id)}`;
			const remove = document.createElement("button");
			remove.type = "button";
			remove.className = "auth-secondary";
			remove.textContent = "削除";
			remove.addEventListener("click", async () => {
				if (!confirm(`「${party.name}」を削除しますか？`)) return;
				try {
					await PartyRules.remove(api, db, user.uid, item.id, parties);
					await parties();
					status("パーティを削除しました。");
				} catch (error) {
					console.error("パーティの削除", error);
					status("パーティを削除できませんでした。", true);
				}
			});
			row.append(text, open, remove);
			list.append(row);
		}
	} catch (error) {
		console.error("パーティ一覧", error);
		list.textContent = "パーティを取得できませんでした。接続状況やFirestoreのルールを確認してください。";
	}
}

$("#mypage-back").href = returnUrl;
$("#account-name").addEventListener("input", () => {
	$("#avatar-preview-name").textContent = profileUI.name($("#account-name").value) || profile.accountName;
});
$("#avatar-color").addEventListener("input", (event) => {
	profile.avatarColor = profileUI.color(event.target.value);
	renderAvatar();
});
$("#name-form").addEventListener("submit", async (event) => {
	event.preventDefault();
	const name = profileUI.name($("#account-name").value);
	if (!name) {
		status("アカウント名を入力してください。", true);
		return;
	}
	try {
		await saveUserProfile(api, db, user, { accountName: name });
		profile.accountName = name;
		renderAvatar();
		profileUI.accountLink($("#mypage-account"), user, profile, "mypage.html");
		status("アカウント名を保存しました。");
	} catch (error) {
		console.error("アカウント名の保存", error);
		status("アカウント名を保存できませんでした。", true);
	}
});
$("#avatar-form").addEventListener("submit", async (event) => {
	event.preventDefault();
	try {
		await saveUserProfile(api, db, user, { avatarIcon: profile.avatarIcon, avatarColor: profile.avatarColor });
		profileUI.accountLink($("#mypage-account"), user, profile, "mypage.html");
		status("プロフィール画像を保存しました。");
	} catch (error) {
		console.error("プロフィール画像の保存", error);
		status("プロフィール画像を保存できませんでした。", true);
	}
});
$("#password-form").addEventListener("submit", async (event) => {
	event.preventDefault();
	const current = $("#current-password").value;
	const next = $("#new-password").value;
	if (next.length < 6) {
		status("新しいパスワードは6文字以上で入力してください。", true);
		return;
	}
	if (next !== $("#confirm-password").value) {
		status("新しいパスワードが一致しません。", true);
		return;
	}
	try {
		await changeAccountPassword(api, user, current, next);
		event.target.reset();
		status("パスワードを変更しました。");
	} catch (error) {
		console.error("パスワードの変更", error);
		status(authErrorMessage(error), true);
	}
});
$("#delete-form").addEventListener("submit", async (event) => {
	event.preventDefault();
	if (!$("#delete-confirm").checked || !confirm("本当にアカウントとすべてのデータを削除しますか？ 元に戻せません。")) return;
	deleting = true;
	try {
		await reauthenticateAccount(api, user, $("#delete-password").value);
		await deleteAccountData(api, db, user);
		await api.deleteUser(user);
		localStorage.removeItem("lastViewedCharacterUrls");
		localStorage.removeItem(`lastViewedCharacterUrls:${user.uid}`);
		localStorage.removeItem(`lastViewedCharacterUrls:${user.uid}:updatedAt`);
		localStorage.removeItem("visualizer-account-uid");
		sessionStorage.removeItem("visualizer-login-draft");
		location.replace("auth.html?auth=login");
	} catch (error) {
		deleting = false;
		console.error("アカウントの削除", error);
		status(authErrorMessage(error), true);
	}
});

async function initialize() {
	renderOptions();
	try {
		const [appModule, authModule, firestoreModule] = await Promise.all([import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")]);
		api = { ...authModule, ...firestoreModule };
		const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(firebaseConfig);
		auth = authModule.getAuth(app);
		db = firestoreModule.getFirestore(app);
		authModule.onAuthStateChanged(auth, async (next) => {
			if (deleting) return;
			if (!next) {
				location.replace(`auth.html?auth=login&return=${encodeURIComponent("mypage.html")}`);
				return;
			}
			user = next;
			$("#mypage-email").textContent = user.email || "Googleアカウント";
			const password = user.providerData.some((provider) => provider.providerId === "password");
			$("#password-form").hidden = !password;
			$("#password-provider").hidden = password;
			$("#delete-password-label").hidden = !password;
			try {
				setProfile(await ensureUserProfile(api, db, user));
			} catch (error) {
				console.error("プロフィールの取得", error);
				setProfile(null);
				status("プロフィールを取得できませんでした。接続状況やFirestoreのルールを確認してください。", true);
			}
			void parties();
		});
	} catch (error) {
		console.error("Firebaseの初期化", error);
		status(authErrorMessage(error), true);
	}
}
void initialize();
