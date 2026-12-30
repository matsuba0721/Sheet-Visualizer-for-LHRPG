import { apiUrls, cartAdd, cartQuantity, cartTotal, compatible, craft, craftEntries, filterEffects, filterSkills, generalItem, itemCopyText, itemJobs, itemRows, itemStats, itemTypes, magicGrade, orderedSkillTags, skillCopyText, skillJobs, skillRanges, skillTargets, skillTimings, tags } from "./rules.js";
import { firebaseConfig } from "../character-manager/firebase-config.js";
import { getUserProfile } from "../character-manager/auth.js";

const $ = (selector) => document.querySelector(selector);
const data = { skills: [], items: [], effects: [], crafted: [] };
const page = document.body.dataset.page;
const state = { pages: { skills: 1, items: 1 }, effectIds: [], craftItem: null };
const pageSize = 50;
const cartKey = "lhz-database-cart";
let cart = [];
try {
	const stored = JSON.parse(localStorage.getItem(cartKey) || "[]");
	if (Array.isArray(stored)) cart = stored.filter((row) => row && typeof row.key === "string" && typeof row.name === "string" && Number.isFinite(row.price) && row.price >= 0 && Number.isInteger(row.quantity) && row.quantity > 0 && row.quantity <= 99);
} catch (error) {
	console.error("カートの読み込み", error);
}

function node(tag, className, text) {
	const element = document.createElement(tag);
	if (className) element.className = className;
	if (text !== undefined && text !== null) element.textContent = String(text);
	return element;
}
function button(text, action, secondary = true) {
	const element = node("button", secondary ? "secondary" : "primary", text);
	element.type = "button";
	element.addEventListener("click", action);
	return element;
}
function price(value) {
	return value === null || value === undefined ? "価格不明" : `${Number(value).toLocaleString("ja-JP")} G`;
}
function options(select, values, first = "すべて") {
	select.replaceChildren();
	const empty = node("option", "", first);
	empty.value = "";
	select.append(empty);
	for (const value of values)
		if (value !== null && value !== undefined && value !== "") {
			const option = node("option", "", String(value));
			option.value = String(value);
			select.append(option);
		}
}
function unique(items, field) {
	return [...new Set(items.map((item) => item[field]).filter((value) => value !== null && value !== undefined && value !== ""))].sort((a, b) => String(a).localeCompare(String(b), "ja"));
}
function uniqueTags(items, field = "tags") {
	return [...new Set(items.flatMap((item) => item[field] || []))].sort((a, b) => a.localeCompare(b, "ja"));
}
function values(form) {
	const result = Object.fromEntries([...new FormData(form).entries()]);
	for (const group of form.querySelectorAll("[data-group]")) {
		const key = group.dataset.group;
		result[key] = [...(result[key] || []), ...[...group.querySelectorAll('[aria-pressed="true"]')].map((button) => button.dataset.value)];
	}
	return result;
}
function meta(container, values) {
	const row = node("div", "meta");
	for (const value of values.filter(Boolean)) row.append(node("span", "", value));
	container.append(row);
}
function detail(container, label, value) {
	if (value === null || value === undefined || value === "") return;
	container.append(node("p", "", `${label}：${value}`));
}

function statLine(container, fields) {
	const line = node("div", "stat-line");
	for (const [label, value] of fields) {
		if (value === null || value === undefined || value === "") continue;
		if (line.childElementCount) line.append(document.createTextNode(" "));
		line.append(node("span", "", `${label}：${value}`));
	}
	container.append(line);
}

async function copyText(text) {
	if (navigator.clipboard?.writeText) {
		try {
			await navigator.clipboard.writeText(text);
			return;
		} catch (error) {
			console.warn("クリップボードへのコピーを再試行します", error);
		}
	}
	const input = node("textarea");
	input.value = text;
	input.className = "copy-fallback";
	document.body.append(input);
	input.select();
	const copied = document.execCommand("copy");
	input.remove();
	if (!copied) throw new Error("Clipboard unavailable");
}

function copyButton(row, name, text) {
	const element = node("button", "copy-button");
	element.type = "button";
	element.title = "クリップボードにコピー";
	element.setAttribute("aria-label", `${name}をコピー`);
	element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5V3h6v2m-7 2H6v15h12V7h-2M9 5h6v4H9z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
	element.addEventListener("click", async () => {
		try {
			await copyText(text);
			element.classList.add("copied");
			$("#copy-feedback").textContent = `「${name}」をコピーしました。`;
			setTimeout(() => element.classList.remove("copied"), 1400);
		} catch (error) {
			console.error("クリップボードへのコピー", error);
			$("#copy-feedback").textContent = "コピーできませんでした。ブラウザのクリップボード設定を確認してください。";
		}
	});
	row.append(element);
}
function paginate(tab, count) {
	const target = $(`#${tab}-pagination`);
	target.replaceChildren();
	const pages = Math.max(1, Math.ceil(count / pageSize));
	state.pages[tab] = Math.min(state.pages[tab], pages);
	if (pages <= 1) return;
	const previous = button("前へ", () => {
		state.pages[tab]--;
		renderTab(tab);
	});
	previous.disabled = state.pages[tab] === 1;
	const next = button("次へ", () => {
		state.pages[tab]++;
		renderTab(tab);
	});
	next.disabled = state.pages[tab] === pages;
	target.append(previous, node("span", "", `${state.pages[tab]} / ${pages}`), next);
}
function slice(tab, rows) {
	return rows.slice((state.pages[tab] - 1) * pageSize, state.pages[tab] * pageSize);
}

function renderSkills() {
	const form = $("#skills-filters");
	const filters = values(form);
	filters.showEffect = form.elements.showEffect.checked;
	filters.showExplain = form.elements.showExplain.checked;
	const rows = filterSkills(data.skills, filters);
	$("#skills-count").textContent = `${rows.length}件`;
	const target = $("#skills-results");
	target.replaceChildren();
	for (const skill of slice("skills", rows)) {
		const row = node("article", "result");
		const content = node("div");
		content.append(node("h3", "", skill.name));
		meta(content, [skill.job_type, skill.type, `最大SR ${skill.skill_max_rank}`, ...orderedSkillTags(skill)]);
		statLine(content, [
			["タイミング", skill.timing],
			["判定", skill.roll],
			["射程", skill.range],
			["対象", skill.target],
			["コスト", skill.cost],
			["制限", skill.limit],
		]);
		if (filters.showEffect) detail(content, "効果", skill.function);
		if (filters.showExplain) detail(content, "解説", skill.explain);
		row.append(content);
		copyButton(row, skill.name, skillCopyText(skill));
		target.append(row);
	}
	if (!rows.length) target.append(node("p", "count", "条件に一致する特技はありません。"));
	paginate("skills", rows.length);
}

function renderItems() {
	const form = $("#items-filters");
	if (!form) return;
	const filters = values(form);
	filters.showEffect = form.elements.showEffect.checked;
	filters.showRecipe = form.elements.showRecipe.checked;
	filters.showGeneral = form.elements.showGeneral.checked;
	filters.crafted = form.elements.crafted.checked;
	filters.named = form.elements.named.checked;
	filters.effectIds = state.effectIds;
	updateRankMode();
	const rows = itemRows(data.items, data.effects, filters, data.crafted);
	$("#items-count").textContent = `${rows.length}件`;
	const target = $("#items-results");
	target.replaceChildren();
	for (const entry of slice("items", rows)) {
		const item = entry.item;
		const row = node("article", "result");
		const content = node("div");
		content.append(node("h3", "", entry.name));
		const grade = entry.effect ? entry.grade : magicGrade(item);
		meta(content, [item.type, `IR ${item.item_rank}`, grade === null ? "一般" : `M${grade}`, ...entry.tags]);
		statLine(content, itemStats(item));
		if (entry.effect) {
			meta(content, [`${entry.effectName} / M${entry.grade}`]);
			detail(content, "効果", entry.effect.function);
			if (entry.price !== null) detail(content, "内訳", `本体 ${price(entry.base)} ＋ 魔触媒 ${price(entry.catalyst)} ＋ 製作費 ${price(entry.fee)}`);
		} else {
			if (filters.showEffect) detail(content, "効果・解説", item.function);
			if (filters.showRecipe) detail(content, "レシピ", item.recipe);
		}
		if (item.alias && item.alias !== item.name) detail(content, "別名", item.alias);
		const actions = node("div", "result-actions");
		actions.append(node("span", "price", price(entry.price)));
		const add = button("カートに追加", () => addCart(entry), false);
		add.disabled = entry.price === null;
		actions.append(add);
		if (!entry.effect && generalItem(item) && data.effects.some((effect) => compatible(item, effect))) {
			actions.append(button("プレフィックス化", () => openCraft(item)));
		}
		row.append(content, actions);
		copyButton(row, entry.name, itemCopyText(entry));
		target.append(row);
	}
	if (!rows.length) target.append(node("p", "count", "条件に一致するアイテムはありません。"));
	paginate("items", rows.length);
}

function renderTab(tab) {
	if (tab === "skills") renderSkills();
	else if (tab === "items") renderItems();
}

function openCraft(item) {
	state.craftItem = item;
	$("#craft-title").textContent = `${item.name} をプレフィックス化`;
	$("#craft-description").textContent = "対応タグと必須タグを満たす効果のみ選択できます。";
	const effects = data.effects.filter((effect) => compatible(item, effect));
	options($("#craft-effect"), [], "効果を選択");
	for (const effect of effects) {
		const qualifier = effect.required_tag ? `・${effect.required_tag}` : "";
		const option = node("option", "", `${effect.name}（MG ${effect.rank}${qualifier}）${effect.function ? `：${effect.function.slice(0, 28)}` : ""}`);
		option.value = String(effect.id);
		$("#craft-effect").append(option);
	}
	$("#craft-preview").replaceChildren();
	$("#craft-add").disabled = true;
	$("#craft-dialog").showModal();
}
function previewCraft() {
	const effect = data.effects.find((item) => String(item.id) === $("#craft-effect").value);
	const result = effect && craft(state.craftItem, effect);
	const preview = $("#craft-preview");
	preview.replaceChildren();
	$("#craft-add").disabled = !result || result.price === null;
	if (!result) return;
	preview.append(node("strong", "", result.name));
	detail(preview, "効果", effect.function);
	detail(preview, "本体", price(result.base));
	detail(preview, "魔触媒", price(result.catalyst));
	detail(preview, "製作費", price(result.fee));
	detail(preview, "合計", price(result.price));
}

function saveCart() {
	try {
		localStorage.setItem(cartKey, JSON.stringify(cart));
	} catch (error) {
		console.error("カートの保存", error);
	}
	renderCart();
}
function addCart(entry) {
	const existing = cart.find((row) => row.key === entry.key);
	$("#cart-feedback").textContent = existing?.quantity === 99 ? "同じアイテムは99個まで追加できます。" : "カートに追加しました。";
	cart = cartAdd(cart, entry);
	saveCart();
}
function renderCart() {
	if (!$("#cart")) return;
	$("#cart-count").textContent = String(cart.reduce((sum, row) => sum + row.quantity, 0));
	$("#cart-total").textContent = price(cartTotal(cart));
	const target = $("#cart-items");
	target.replaceChildren();
	if (!cart.length) {
		target.append(node("p", "", "カートは空です。"));
		return;
	}
	for (const row of cart) {
		const item = node("div", "cart-row");
		const text = node("div", "", row.name);
		if (row.catalyst !== undefined) text.append(node("small", "", `本体 ${price(row.base)}・魔触媒 ${price(row.catalyst)}・製作費 ${price(row.fee)}`));
		text.append(node("small", "", `${price(row.price)} × ${row.quantity}`));
		const controls = node("div");
		const quantity = node("input");
		quantity.type = "number";
		quantity.min = "1";
		quantity.max = "99";
		quantity.value = String(row.quantity);
		quantity.setAttribute("aria-label", `${row.name}の数量`);
		quantity.addEventListener("change", () => {
			const value = Number(quantity.value);
			if (!Number.isInteger(value) || value < 1 || value > 99) {
				quantity.value = String(row.quantity);
				return;
			}
			cart = cartQuantity(cart, row.key, value);
			saveCart();
		});
		const remove = button("削除", () => {
			cart = cartQuantity(cart, row.key, 0);
			saveCart();
		});
		controls.append(quantity, remove);
		item.append(text, controls);
		target.append(item);
	}
}

function initializeFilters() {
	if (page === "items") {
		options(
			$("#items-filters").elements.min,
			Array.from({ length: 30 }, (_, index) => index + 1),
			"指定なし",
		);
		options(
			$("#items-filters").elements.max,
			Array.from({ length: 30 }, (_, index) => index + 1),
			"指定なし",
		);
		options($("#effect-tag"), uniqueTags(data.effects, "allow_tags"));
		options($("#effect-required"), unique(data.effects, "required_tag"));
		updateRankMode();
		renderEffectOptions();
	}
}

function updateRankMode() {
	if (page !== "items") return;
	const form = $("#items-filters");
	const appropriate = form.elements.rankMode.value === "appropriate";
	$("#rank-range").hidden = appropriate;
	$("#rank-appropriate").hidden = !appropriate;
	form.elements.min.disabled = appropriate;
	form.elements.max.disabled = appropriate;
	form.elements.appropriate.disabled = !appropriate;
}

async function load() {
	if (!page) return;
	$("#status").textContent = "公式データを読み込んでいます。";
	$("#retry").hidden = true;
	const keys = page === "skills" ? ["skills"] : ["items", "prefixed_effects"];
	const results = await Promise.allSettled(
		keys.map(async (key) => {
			const url = apiUrls[key];
			const response = await fetch(url);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const json = await response.json();
			if (!Array.isArray(json[key])) throw new Error("データ形式が不正です。");
			return [key, json[key]];
		}),
	);
	const failed = [];
	for (const [index, result] of results.entries()) {
		const key = keys[index];
		if (result.status === "fulfilled") data[key === "prefixed_effects" ? "effects" : key] = result.value[1];
		else {
			failed.push(key);
			console.error("公式データの取得", key, result.reason);
		}
	}
	if (page === "items") {
		data.crafted = craftEntries(data.items, data.effects);
	}

	initializeFilters();
	renderTab(page);
	if (failed.length) {
		$("#status").textContent = `一部の公式データを取得できませんでした（${failed.join("、")}）。再読み込みしてください。`;
		$("#retry").hidden = false;
	} else $("#status").textContent = page === "skills" ? `特技 ${data.skills.length}件` : `アイテム ${data.items.length}件・プレフィックス効果 ${data.effects.length}件`;
}

function toggleButton(value, label = value) {
	const element = button(label, () => {
		element.setAttribute("aria-pressed", String(element.getAttribute("aria-pressed") !== "true"));
		state.pages[page] = 1;
		renderTab(page);
	});
	element.dataset.value = value;
	element.dataset.bound = "true";
	element.setAttribute("aria-pressed", "false");
	element.className = "toggle";
	return element;
}

function initializeToggles() {
	if (page === "skills") {
		const jobs = $("#skill-jobs");
		for (const [label, entries] of [
			["メイン職", skillJobs.slice(1, 13)],
			["アーキ職業", skillJobs.slice(21)],
			["種族", skillJobs.slice(13, 21)],
			["共通", skillJobs.slice(0, 1)],
		]) {
			const group = node("div", "job-group");
			group.append(node("span", "", label));
			const toggles = node("div", "toggles");
			toggles.dataset.group = "jobs";
			for (const [name, value] of entries) toggles.append(toggleButton(value, name));
			group.append(toggles);
			jobs.append(group);
		}
		for (const [id, entries] of [
			["skill-timings", skillTimings],
			["skill-ranges", skillRanges],
			["skill-targets", skillTargets],
		]) {
			for (const value of entries) $(`#${id}`).append(toggleButton(value));
		}
	}
	if (page === "items") {
		for (const value of itemTypes) $("#item-types").append(toggleButton(value));
		for (const value of Object.keys(itemJobs)) $("#item-jobs").append(toggleButton(value));
		for (let grade = 1; grade <= 6; grade++) $("#item-grades").append(toggleButton(String(grade)));
	}
	for (const group of document.querySelectorAll("[data-group]")) {
		for (const element of group.querySelectorAll("button")) {
			if (element.dataset.bound) continue;
			element.dataset.bound = "true";
			element.setAttribute("aria-pressed", "false");
			element.className = "toggle";
			element.addEventListener("click", () => {
				element.setAttribute("aria-pressed", String(element.getAttribute("aria-pressed") !== "true"));
				state.pages[page] = 1;
				renderTab(page);
			});
		}
	}
}

function renderEffectOptions() {
	if (page !== "items") return;
	const target = $("#effect-options");
	target.replaceChildren();
	const filters = { name: $("#effect-search").value, rank: $("#effect-grade").value, tag: $("#effect-tag").value, required: $("#effect-required").value };
	const rows = filterEffects(data.effects, filters);
	for (const effect of rows) {
		const selected = state.effectIds.includes(String(effect.id));
		const element = button("", () => {
			const id = String(effect.id);
			state.effectIds = selected ? state.effectIds.filter((value) => value !== id) : [...state.effectIds, id];
			if (!selected) $("#items-filters").elements.crafted.checked = true;
			state.pages.items = 1;
			renderEffectOptions();
			renderItems();
		});
		element.className = "effect-option";
		element.append(node("strong", "", `${effect.name}（MG ${effect.rank}${effect.required_tag ? `・${effect.required_tag}` : ""}）`));
		element.append(node("span", "", effect.function || ""));
		element.title = effect.function || "";
		element.setAttribute("aria-pressed", String(selected));
		target.append(element);
	}
	if (!rows.length) target.append(node("span", "hint", "条件に一致する効果はありません。"));
	const selected = $("#selected-effects");
	selected.replaceChildren();
	for (const id of state.effectIds) {
		const effect = data.effects.find((item) => String(item.id) === id);
		if (effect)
			selected.append(
				button(`${effect.name} ×`, () => {
					state.effectIds = state.effectIds.filter((value) => value !== id);
					renderEffectOptions();
					renderItems();
				}),
			);
	}
}

if (page) {
	initializeToggles();
	const form = $(`#${page}-filters`);
	form.addEventListener("input", () => {
		state.pages[page] = 1;
		renderTab(page);
	});
	form.addEventListener("reset", () => {
		state.effectIds = [];
		for (const element of form.querySelectorAll("[data-group] [aria-pressed]")) element.setAttribute("aria-pressed", "false");
		setTimeout(() => {
			state.pages[page] = 1;
			updateRankMode();
			renderTab(page);
			if (page === "items") renderEffectOptions();
		}, 0);
	});
	const details = $(`#${page}-details`);
	$(`#${page}-details-toggle`).addEventListener("click", () => {
		details.hidden = !details.hidden;
		$(`#${page}-details-toggle`).textContent = details.hidden ? "詳細検索を表示 ▼" : "詳細検索を閉じる ▲";
		$(`#${page}-details-toggle`).setAttribute("aria-expanded", String(!details.hidden));
	});
	$("#retry").addEventListener("click", load);
}
if (page === "items") {
	$("#items-sort").addEventListener("change", () => {
		state.pages.items = 1;
		renderItems();
	});
	for (const id of ["effect-search", "effect-grade", "effect-tag", "effect-required"]) $(`#${id}`).addEventListener("input", renderEffectOptions);
	$("#craft-close").addEventListener("click", () => $("#craft-dialog").close());
	$("#craft-effect").addEventListener("change", previewCraft);
	$("#craft-add").addEventListener("click", () => {
		const effect = data.effects.find((item) => String(item.id) === $("#craft-effect").value);
		const result = effect && craft(state.craftItem, effect);
		if (result) {
			addCart(result);
			$("#craft-dialog").close();
		}
	});
	$("#cart-clear").addEventListener("click", () => {
		cart = [];
		saveCart();
	});
}
renderCart();
void load();

ProfileUI.accountLink($("#database-account"), null, null, "../auth.html?auth=login");
void (async () => {
	try {
		const [appModule, authModule, firestoreModule] = await Promise.all([import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")]);
		const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(firebaseConfig);
		const auth = authModule.getAuth(app);
		const db = firestoreModule.getFirestore(app);
		authModule.onAuthStateChanged(auth, (user) => {
			ProfileUI.accountLink($("#database-account"), user, null, user ? "../mypage.html" : "../auth.html?auth=login");
			if (user)
				void getUserProfile(firestoreModule, db, user)
					.then((profile) => ProfileUI.accountLink($("#database-account"), user, profile, "../mypage.html"))
					.catch((error) => console.error("プロフィールの取得", error));
		});
	} catch (error) {
		console.error("Firebaseの初期化", error);
	}
})();
