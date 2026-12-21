class LocalStorage {
	constructor() {
		this._tempStrage = new Object();
	}

	Read(name, defaultValue = new Object()) {
		if (name in this._tempStrage) return this._tempStrage[name];
		else return (this._tempStrage[name] = name in localStorage ? JSON.parse(localStorage[name]) : defaultValue);
	}

	async Write(name, value) {
		this._tempStrage[name] = value;
		localStorage[name] = JSON.stringify(value);
	}
}
class Config {
	constructor() {
		this.ccforiaOutput = new Object();
		this.ccforiaOutput.isAbility = true;
		this.ccforiaOutput.isCalcDamege = true;
		this.ccforiaOutput.isSkill = true;
		this.ccforiaOutput.isBasicSkill = true;
		this.ccforiaOutput.isEquipment = true;
		this.ccforiaOutput.isBelongings = true;
		this.ccforiaOutput.isConsumableChart = true;
		this.ccforiaOutput.isTreasureChart = true;
		this.ccforiaOutput.isOtherChart = false;
		this.ccforiaOutput.skillSort = new Object();
		this.ccforiaOutput.skillSort.inherit = true;
		this.ccforiaOutput.skillSort.byTiming = false;
		this.ccforiaOutput.skillSort.timingOrder = [
			"常時",
			"セットアップ",
			"イニシアチブ",
			"判定直前",
			"判定直後",
			"クリンナップ",
			"プリプレイ",
			"ブリーフィング",
			"レストタイム",
			"ムーブ",
			"マイナー",
			"メジャー",
			"行動",
			"インスタント",
			"ダメージロール",
			"ダメージ適用直前",
			"ダメージ適用直後",
			"本文",
		];
		this.ccforiaOutput.skillSort.isCommonToButtom = false;
		this.ccforiaOutput.isAliasOnly = false;
		this.isAdvanced = false;
		// タブのソート設定
		this.tabSort = "mainJob"; // mainJob, name, loadDate
		// 履歴の表示件数
		this.historyItemsPerPage = 10;
	}
}
class Chatpalette {
	constructor() {
		this.type = "Roll";
		this.condition = "";
		this.text = "";
		this.isAdvanced = false;
	}
}
class Ccforia {
	constructor() {
		this.clipboardData = new Object();
		this.clipboardData.kind = "character";
		this.clipboardData.data = new Object();
		this.clipboardData.data.name = "";
		this.clipboardData.data.memo = "";
		this.clipboardData.data.initiative = 0;
		this.clipboardData.data.externalUrl = "";
		this.clipboardData.data.status = [];
		this.clipboardData.data.params = [];
		this.clipboardData.data.secret = false;
		this.clipboardData.data.invisible = false;
		this.clipboardData.data.hideStatus = false;
		this.clipboardData.data.commands = "";
	}

	setName(value) {
		this.clipboardData.data.name = value;
		return this;
	}
	setMemo(value) {
		this.clipboardData.data.memo = value;
		return this;
	}
	setInitiative(value) {
		this.clipboardData.data.initiative = value;
		return this;
	}
	setExternalUrl(value) {
		this.clipboardData.data.externalUrl = value;
		return this;
	}
	appendStatus(label, value, max) {
		this.clipboardData.data.status.push({ label: label, value: value, max: max });
	}
	appendParams(label, value) {
		this.clipboardData.data.params.push({ label: label, value: value });
	}
	setCommands(value) {
		this.clipboardData.data.commands = value;
		return this;
	}

	getJson() {
		return JSON.stringify(this.clipboardData);
	}
}

$(document).foundation();

const _master = new Object();
const _config = new Config();
const _characters = new Object();
const _localStorage = new LocalStorage();
var __currentScrollTop = 0;
var __historyCurrentPage = 1;
let elissaQA = [];
let elissaQAState = "loading";
let elissaQAPromise;
let elissaQASearch = "";
let elissaQALimit = 20;
let accountReady = Promise.resolve();
let cloudStateReady = false;
let restoringCharacters = false;
let stateTimer;
let partyItems = [];

init();

function getJson(url) {
	return new Promise((resolve, reject) => {
		try {
			fetch(url, { cache: "no-store" })
				.then(function (response) {
					console.log(response);
					if (!response.ok) {
						// HTTPエラー（404など）をrejectで返す
						return reject({ status: response.status, statusText: response.statusText });
					}
					return response.json(); // 読み込むデータをJSONに設定
				})
				.then(function (json) {
					if (json) {
						console.log(json);
						resolve(json);
					}
				})
				.catch(function (err) {
					console.log(err);
					reject(err);
				});
		} catch (err) {
			console.log(err);
			reject(err);
		}
	});
}
function copy(dest, source) {
	Object.keys(source).forEach((key) => {
		if (Object.getPrototypeOf(source[key]).constructor.name === "Object") {
			if (!(key in source)) dest[key] = new Object();
			copy(dest[key], source[key]);
		} else {
			dest[key] = source[key];
		}
	});
}

// URLクエリパラメータを取得する関数
function getUrlParameter(paramName) {
	const params = new URLSearchParams(window.location.search);
	return params.get(paramName);
}

// URLパラメータからIDリストを取得する関数
function getCharacterIdsFromUrl() {
	const idParam = getUrlParameter("id");
	if (!idParam) return [];

	// カンマで分割し、空白をトリムして数値に変換
	return idParam
		.split(",")
		.map((id) => parseInt(id.trim()))
		.filter((id) => !isNaN(id));
}

function showLoadingPanel() {
	// ローディングパネルを作成して表示
	const loadingPanel = document.createElement("div");
	loadingPanel.id = "loading-panel";
	loadingPanel.style.position = "fixed";
	loadingPanel.style.top = "0";
	loadingPanel.style.left = "0";
	loadingPanel.style.width = "100%";
	loadingPanel.style.height = "100%";
	loadingPanel.style.zIndex = "9999";
	loadingPanel.style.display = "flex";
	loadingPanel.style.justifyContent = "center";
	loadingPanel.style.alignItems = "center";

	const messageBox = document.createElement("div");
	messageBox.classList.add("bg-surface");
	messageBox.style.padding = "2rem";
	messageBox.style.borderRadius = "8px";
	messageBox.style.textAlign = "center";
	messageBox.style.boxShadow = "0 4px 12px rgba(212, 165, 116, 0.4)";
	messageBox.style.border = "2px solid #d4a574";

	const spinner = document.createElement("div");
	spinner.style.border = "4px solid #e8e8e0";
	spinner.style.borderTop = "4px solid #d4a574";
	spinner.style.borderRadius = "50%";
	spinner.style.width = "40px";
	spinner.style.height = "40px";
	spinner.style.animation = "spin 1s linear infinite";
	spinner.style.margin = "0 auto 1rem";

	const message = document.createElement("p");
	message.textContent = "キャラクターシートを読み込んでいます...";
	message.style.margin = "0";
	message.style.fontSize = "1.1rem";
	message.style.fontWeight = "bold";
	message.classList.add("text-primary");

	messageBox.appendChild(spinner);
	messageBox.appendChild(message);
	loadingPanel.appendChild(messageBox);

	// スピナーのアニメーション用CSS
	if (!document.getElementById("loading-panel-style")) {
		const style = document.createElement("style");
		style.id = "loading-panel-style";
		style.textContent = `
			@keyframes spin {
				0% { transform: rotate(0deg); }
				100% { transform: rotate(360deg); }
			}
		`;
		document.head.appendChild(style);
	}

	document.body.appendChild(loadingPanel);
}

function hideLoadingPanel() {
	// ローディングパネルを削除
	const loadingPanel = document.getElementById("loading-panel");
	if (loadingPanel) {
		loadingPanel.remove();
	}
}

function init() {
	const loadButton = document.getElementById("load");
	loadButton.disabled = true;
	initializeVisualizerDialogs();
	loadElissaQA();
	accountReady = initializeAccount();

	copy(_config, _localStorage.Read("config"));

	const outputAbilityCheckBox = document.getElementById("output-ability");
	outputAbilityCheckBox.checked = _config.ccforiaOutput.isAbility;
	outputAbilityCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isAbility = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputCalcDamegeCheckBox = document.getElementById("output-calc-damege");
	outputCalcDamegeCheckBox.checked = _config.ccforiaOutput.isCalcDamege;
	outputCalcDamegeCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isCalcDamege = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputSkillCheckBox = document.getElementById("output-skill");
	outputSkillCheckBox.checked = _config.ccforiaOutput.isSkill;
	outputSkillCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isSkill = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputBasicSkillCheckBox = document.getElementById("output-basic-skill");
	outputBasicSkillCheckBox.checked = _config.ccforiaOutput.isBasicSkill;
	outputBasicSkillCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isBasicSkill = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputEquipmentCheckBox = document.getElementById("output-equipment");
	outputEquipmentCheckBox.checked = _config.ccforiaOutput.isEquipment;
	outputEquipmentCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isEquipment = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputBelongingsCheckBox = document.getElementById("output-belongings");
	outputBelongingsCheckBox.checked = _config.ccforiaOutput.isBelongings;
	outputBelongingsCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isBelongings = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputConsumablesChartCheckBox = document.getElementById("output-consumables-chart");
	outputConsumablesChartCheckBox.checked = _config.ccforiaOutput.isConsumableChart;
	outputConsumablesChartCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isConsumableChart = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputTreasureChartCheckBox = document.getElementById("output-treasure-chart");
	outputTreasureChartCheckBox.checked = _config.ccforiaOutput.isTreasureChart;
	outputTreasureChartCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isTreasureChart = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputOtherChartCheckBox = document.getElementById("output-other-chart");
	outputOtherChartCheckBox.checked = _config.ccforiaOutput.isOtherChart;
	outputOtherChartCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isOtherChart = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const outputSkillSortInheritCheckBox = document.getElementById("output-skill-sort-inherit");
	outputSkillSortInheritCheckBox.checked = _config.ccforiaOutput.skillSort.inherit;
	outputSkillSortInheritCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.skillSort.inherit = true;
		_config.ccforiaOutput.skillSort.byTiming = false;
		_localStorage.Write("config", _config);
		document.getElementById("output-skill-sort-timing-order").style.display = _config.ccforiaOutput.skillSort.byTiming ? "" : "none";
	});

	const outputSkillSortByTimingCheckBox = document.getElementById("output-skill-sort-timing");
	outputSkillSortByTimingCheckBox.checked = _config.ccforiaOutput.skillSort.byTiming;
	outputSkillSortByTimingCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.skillSort.inherit = false;
		_config.ccforiaOutput.skillSort.byTiming = true;
		document.getElementById("output-skill-sort-timing-order").style.display = _config.ccforiaOutput.skillSort.byTiming ? "" : "none";
		_localStorage.Write("config", _config);
	});
	const outputSkillSortByTimingOrderList = document.getElementById("output-skill-sort-timing-order");
	outputSkillSortByTimingOrderList.style.display = _config.ccforiaOutput.skillSort.byTiming ? "" : "none";
	const timingUList = outputSkillSortByTimingOrderList.getElementsByTagName("ul")[0];
	const updateTimingOrder = (save = true) => {
		if (save) {
			_config.ccforiaOutput.skillSort.timingOrder = Array.from(timingUList.children, (item) => item.dataset.timing);
			_localStorage.Write("config", _config);
		}
		for (const [index, item] of Array.from(timingUList.children).entries()) {
			item.querySelector('[data-direction="up"]').disabled = index === 0;
			item.querySelector('[data-direction="down"]').disabled = index === timingUList.children.length - 1;
		}
	};
	for (let index = 0; index < _config.ccforiaOutput.skillSort.timingOrder.length; index++) {
		const timing = _config.ccforiaOutput.skillSort.timingOrder[index];
		const li = document.createElement("li");
		li.id = `output-skill-sort-timing-order-${index}`;
		li.dataset.timing = timing;
		li.draggable = true;
		const grip = document.createElement("span");
		grip.textContent = "⠿";
		grip.setAttribute("aria-hidden", "true");
		const label = document.createElement("span");
		label.textContent = timing;
		li.append(grip, label);
		for (const [direction, symbol] of [["up", "↑"], ["down", "↓"]]) {
			const button = document.createElement("button");
			button.type = "button";
			button.dataset.direction = direction;
			button.textContent = symbol;
			button.setAttribute("aria-label", `${timing}を${direction === "up" ? "上" : "下"}へ`);
			button.addEventListener("click", () => {
				if (direction === "up" && li.previousElementSibling) li.previousElementSibling.before(li);
				if (direction === "down" && li.nextElementSibling) li.nextElementSibling.after(li);
				updateTimingOrder(false);
			});
			li.append(button);
		}
		li.ondragstart = function (event) {
			event.dataTransfer.setData("text/plain", li.id);
		};
		li.ondragover = function (event) {
			event.preventDefault();
			if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
		};
		li.ondrop = function (event) {
			event.preventDefault();
			const dragged = document.getElementById(event.dataTransfer.getData("text/plain"));
			if (dragged && dragged !== li && dragged.parentNode === timingUList) {
				li.before(dragged);
				updateTimingOrder();
			}
		};
		timingUList.appendChild(li);
	}
	updateTimingOrder();

	const commonToButtomCheckBox = document.getElementById("output-common-to-buttom");
	commonToButtomCheckBox.checked = _config.ccforiaOutput.skillSort.isCommonToButtom;
	commonToButtomCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.skillSort.isCommonToButtom = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const aliasOnlyCheckBox = document.getElementById("output-alias-only");
	aliasOnlyCheckBox.checked = _config.ccforiaOutput.isAliasOnly;
	aliasOnlyCheckBox.addEventListener("change", (event) => {
		_config.ccforiaOutput.isAliasOnly = event.target.checked;
		_localStorage.Write("config", _config);
	});

	const advancedCheckBox = document.getElementById("advanced-mode");
	advancedCheckBox.checked = _config.isAdvanced;
	advancedCheckBox.addEventListener("change", (event) => {
		_config.isAdvanced = event.target.checked;
		_localStorage.Write("config", _config);
		const display = _config.isAdvanced ? "" : "none";
		const elements = document.getElementsByClassName("chatpalette");
		for (let index = 0; index < elements.length; index++) {
			const element = elements[index];
			if (element.getAttribute("data-is-advanced") == "true") element.style.display = display;
		}
	});

	// タブの並び順設定
	// 初期値を設定
	if (!_config.tabSort) _config.tabSort = "mainJob";

	// タブソートアイコンとラベルを更新する関数
	const updateTabSortIcon = () => {
		const icon = document.getElementById("tab-sort-icon");
		const label = document.getElementById("tab-sort-label");
		const button = document.getElementById("tab-sort-toggle");

		let currentLabel = "";
		let nextLabel = "";

		if (_config.tabSort === "mainJob") {
			icon.textContent = "⚡";
			currentLabel = "メイン職順";
			nextLabel = "名前順";
		} else if (_config.tabSort === "name") {
			icon.textContent = "🔤";
			currentLabel = "名前順";
			nextLabel = "日時順";
		} else if (_config.tabSort === "loadDate") {
			icon.textContent = "🕒";
			currentLabel = "日時順";
			nextLabel = "メイン職順";
		}

		label.textContent = currentLabel;
		button.title = `現在: ${currentLabel}\nクリックで ${nextLabel} に切り替え`;
	};

	// 初期アイコンを設定
	updateTabSortIcon();

	// タブソートトグルボタンのイベントハンドラ
	const tabSortToggleButton = document.getElementById("tab-sort-toggle");
	tabSortToggleButton.addEventListener("click", () => {
		// 順番に切り替え: mainJob → name → loadDate → mainJob
		if (_config.tabSort === "mainJob") {
			_config.tabSort = "name";
		} else if (_config.tabSort === "name") {
			_config.tabSort = "loadDate";
		} else {
			_config.tabSort = "mainJob";
		}
		_localStorage.Write("config", _config);
		updateTabSortIcon();
		sortCharacterTabs();
	});

	// 共有ボタンのイベントハンドラ
	const shareButton = document.getElementById("share-characters-btn");
	if (shareButton) {
		shareButton.addEventListener("click", generateAndCopyShareUrl);
	}

	// 履歴の表示件数設定
	const historyItemsPerPageSlider = document.getElementById("history-items-per-page");
	if (historyItemsPerPageSlider) {
		// 現在の値を設定
		if (!_config.historyItemsPerPage) _config.historyItemsPerPage = 10;
		historyItemsPerPageSlider.value = _config.historyItemsPerPage;

		// 値表示を更新
		const updateHistoryItemsDisplay = () => {
			const value = parseInt(historyItemsPerPageSlider.value);
			document.getElementById("history-items-value").textContent = value;
			_config.historyItemsPerPage = value;
			_localStorage.Write("config", _config);
		};

		// スライダーの変更イベント
		historyItemsPerPageSlider.addEventListener("input", updateHistoryItemsDisplay);

		// 初期表示を更新
		updateHistoryItemsDisplay();
	}

	getJson("../json/master.json").then(async (master) => {
		Object.keys(master).forEach((key) => (_master[key] = master[key]));
		loadButton.disabled = false;
		const linkInput = document.getElementById("link");
		linkInput.addEventListener("keydown", (event) => {
			if (event.key === "Enter") {
				loadCharactor();
				hideHistoryPopup();
			} else if (event.key === "Escape") {
				hideHistoryPopup();
			}
		});
		linkInput.addEventListener("focus", () => {
			showHistoryPopup();
		});
		linkInput.addEventListener("input", () => {
			// 入力時にリアルタイムでフィルタ
			showHistoryPopup();
		});
		linkInput.addEventListener("blur", () => {
			// 少し遅延させて、ポップアップ内のクリックを処理可能にする
			setTimeout(() => hideHistoryPopup(), 200);
		});
		await elissaQAPromise;
		await accountReady;

		// URLパラメータからキャラクターを読み込み
		const characterIdsFromUrl = getCharacterIdsFromUrl();
		const partyId = getUrlParameter("party");
		if (characterIdsFromUrl.length > 0) {
			await restoreCharacters(characterIdsFromUrl.map((id) => ({ id, url: `https://lhrpg.com/lhz/pc?id=${id}`, isActive: false, activePanel: "skill" })));
		} else if (partyId && VisualizerCloud.current()) {
			try {
				const party = await VisualizerCloud.party(partyId);
				if (party) await restoreCharacters(party.members);
				else syncMessage("指定されたパーティが見つかりません。");
				const url = new URL(location.href);
				url.searchParams.delete("party");
				history.replaceState(null, "", url);
			} catch (error) { console.error("パーティの取得", error); syncMessage("パーティを取得できませんでした。"); }
		} else {
			await restoreCharacters(_localStorage.Read("lastViewedCharacterUrls", []));
		}
	});

	document.documentElement.addEventListener("scroll", (event) => {});
}

function initializeVisualizerDialogs() {
	for (const [buttonId, dialogId] of [["open-config", "config-canvas"], ["open-elissa-qa", "elissa-qa"]]) {
		const button = document.getElementById(buttonId);
		const dialog = document.getElementById(dialogId);
		button.addEventListener("click", () => openVisualizerDialog(dialog));
		dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());
		dialog.addEventListener("keydown", (event) => {
			if (event.key === "Escape") {
				event.preventDefault();
				dialog.close();
			}
		}, true);
		dialog.addEventListener("click", (event) => {
			if (event.target !== dialog) return;
			const box = dialog.getBoundingClientRect();
			if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
		});
		dialog.addEventListener("close", () => {
			if (dialogId === "elissa-qa") loadScrollTop();
			button.focus({ preventScroll: true });
		});
	}
	const partyDialog = document.getElementById("party-dialog");
	for (const type of VisualizerCloud.partyRules.types) {
		const option = document.createElement("option");
		option.value = type.id;
		option.textContent = `${type.label}（${type.slots}枠・最大${type.members}名）`;
		document.getElementById("party-type").append(option);
	}
	document.getElementById("party-type").addEventListener("change", renderPartyMembers);
	for (const button of [document.getElementById("party-save"), document.getElementById("party-open")]) {
		button.addEventListener("click", () => openParty(button.id === "party-save"));
	}
	partyDialog.querySelector("[data-close-dialog]").addEventListener("click", () => partyDialog.close());
	partyDialog.addEventListener("keydown", (event) => {
		if (event.key === "Escape") { event.preventDefault(); partyDialog.close(); }
	}, true);
	partyDialog.addEventListener("click", (event) => {
		if (event.target !== partyDialog) return;
		const box = partyDialog.getBoundingClientRect();
		if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) partyDialog.close();
	});
	document.getElementById("party-form").addEventListener("submit", registerParty);
	document.getElementById("visualizer-account").addEventListener("click", (event) => {
		if (event.defaultPrevented || VisualizerCloud.current()) return;
		event.preventDefault();
		goToAuth();
	});
	document.getElementById("party-login-link").addEventListener("click", (event) => { event.preventDefault(); goToAuth(); });
	const form = document.getElementById("elissa-qa-form");
	form.addEventListener("submit", (event) => { event.preventDefault(); searchElissaQA(); });
	document.getElementById("elissa-qa-keyword").addEventListener("search", searchElissaQA);
	document.getElementById("elissa-qa-retry").addEventListener("click", () => loadElissaQA());
	document.getElementById("elissa-qa-more").addEventListener("click", () => {
		elissaQALimit += 20;
		searchElissaQABy(elissaQASearch, elissaQALimit);
	});
	for (const button of document.querySelectorAll("[data-qa-keyword]")) {
		button.addEventListener("click", () => {
			document.getElementById("elissa-qa-keyword").value = button.dataset.qaKeyword;
			searchElissaQA();
		});
	}
}

	function goToAuth(mode = "login") {
		if (Object.keys(_characters).length) sessionStorage.setItem("visualizer-login-draft", JSON.stringify(saveCharacterStates(false)));
		location.assign(`../auth.html?auth=${mode}`);
	}

	function syncMessage(text = "") {
		const element = document.getElementById("visualizer-sync-status");
		element.textContent = text;
		element.hidden = !text;
	}

	function updateAccount(profile = null) {
		const link = document.getElementById("visualizer-account");
		const user = VisualizerCloud.current();
		ProfileUI.accountLink(link, user, profile, user ? "../mypage.html" : "../auth.html?auth=login", { onLogin: goToAuth, beforeLogout: flushCloudState });
		document.getElementById("party-login").hidden = Boolean(user);
		document.getElementById("party-submit").disabled = !user;
	}

	async function initializeAccount() {
		updateAccount();
		const user = await VisualizerCloud.start();
		updateAccount();
		if (user) {
			void VisualizerCloud.profile().then((profile) => {
				if (VisualizerCloud.current()?.uid === user.uid) updateAccount(profile);
			}).catch((error) => console.error("プロフィールの取得", error));
			const previousUid = localStorage.getItem("visualizer-account-uid");
			const draft = sessionStorage.getItem("visualizer-login-draft");
			let local = VisualizerCloud.readAccountState(localStorage, user.uid);
			if (!local && (!previousUid || previousUid === user.uid)) {
				const legacy = _localStorage.Read(VisualizerCloud.stateKey, []);
				if (legacy.length) local = { displayed: legacy, updatedAt: null };
			}
			if (!local && previousUid && previousUid !== user.uid) {
				local = { displayed: [], updatedAt: null };
				_localStorage.Write(VisualizerCloud.stateKey, []);
			}
			localStorage.setItem("visualizer-account-uid", user.uid);
			if (draft) {
				try { local = { displayed: JSON.parse(draft), updatedAt: Date.now() }; } catch (error) { console.error("表示状態の復元", error); }
				sessionStorage.removeItem("visualizer-login-draft");
			}
			try {
				const remote = await VisualizerCloud.load();
				const merged = VisualizerCloud.mergeState(remote, local, Boolean(draft));
				const remoteTime = VisualizerCloud.timestamp(remote?.updatedAt);
				const localTime = VisualizerCloud.timestamp(local?.updatedAt);
				const legacyRecovery = localTime === null && remote?.displayed?.length === 0 && local?.displayed?.length;
				const selectedTime = draft || legacyRecovery ? Date.now() : localTime !== null && (remoteTime === null || localTime > remoteTime) ? localTime : remoteTime ?? Date.now();
				VisualizerCloud.writeAccountState(localStorage, user.uid, merged.displayed, selectedTime);
				_localStorage.Write(VisualizerCloud.stateKey, merged.displayed);
			} catch (error) {
				console.error("表示状態の取得", error);
				syncMessage("サーバーの表示状態を取得できませんでした。接続状況やFirestoreのルールを確認してください。");
				if (local) _localStorage.Write(VisualizerCloud.stateKey, local.displayed);
			}
		}
		cloudStateReady = true;
		VisualizerCloud.subscribe((next, previous) => {
			if (previous?.uid && previous.uid !== next?.uid) {
				localStorage.removeItem(VisualizerCloud.stateKey);
				localStorage.removeItem("visualizer-account-uid");
				sessionStorage.removeItem("visualizer-login-draft");
				location.reload();
			} else if (!previous && next) {
				location.reload();
			}
		});
	}

	function persistCloudState() {
		if (!cloudStateReady || !VisualizerCloud.current()) return;
		clearTimeout(stateTimer);
		stateTimer = setTimeout(flushCloudState, 250);
	}

	function flushCloudState() {
		clearTimeout(stateTimer);
		if (!cloudStateReady || !VisualizerCloud.current()) return Promise.resolve();
		const user = VisualizerCloud.current();
		const displayed = VisualizerCloud.readAccountState(localStorage, user.uid)?.displayed ?? _localStorage.Read(VisualizerCloud.stateKey, []);
		return VisualizerCloud.save(displayed).catch((error) => {
			console.error("表示状態の保存", error);
			syncMessage("サーバーへの表示状態の保存に失敗しました。接続状況やFirestoreのルールを確認してください。");
		});
	}

	window.addEventListener("pagehide", flushCloudState);

	async function restoreCharacters(items) {
		const values = Array.isArray(items) ? items : [];
		if (!values.length) { saveCharacterStates(); return; }
		restoringCharacters = true;
		showLoadingPanel();
		const failed = [];
		try {
			for (const item of values) {
				const url = typeof item === "string" ? item : item.url;
				if (!url) continue;
				if (await loadCharactorFrom(url, item.activePanel || "skill", true)) selectCharacterPanel(getCharactorId(url), item.activePanel || "skill");
				else failed.push(item);
			}
			const active = values.find((item) => item.isActive);
			const first = values[0]?.url || values[0];
			const id = active?.id || (typeof first === "string" ? getCharactorId(first) : null);
			const tab = document.querySelector(`[data-characte-id="${id}"]`);
			if (tab) tab.click();
		} finally {
			restoringCharacters = false;
			hideLoadingPanel();
			saveCharacterStates(true, failed);
		}
	}

function selectCharacterPanel(id, panel) {
	const container = document.getElementById(`panel${id}`);
	if (!container) return;
	const button = [...container.querySelectorAll(".button-group .button")].find((item) => item.getAttribute("element-grid-id")?.startsWith(`${panel}-`));
	if (button) button.click();
}

function openVisualizerDialog(dialog) {
	if (dialog.open) return;
	if (dialog.id === "elissa-qa") {
		saveScrollTop();
	}
	dialog.showModal();
	if (dialog.id === "elissa-qa") document.getElementById("elissa-qa-keyword").focus();
}

function partyMessage(text = "", error = false) {
	const element = document.getElementById("party-message");
	element.textContent = text;
	element.classList.toggle("error", error);
}

function renderPartyMembers() {
	const members = saveCharacterStates(false);
	document.getElementById("party-members").textContent = members.length ? `現在のメンバー（${members.length}名）：${members.map((item) => item.characterName).join("、")}` : "現在開いているキャラクターはありません。";
	const selected = VisualizerCloud.partyRules.type(document.getElementById("party-type").value);
	const remaining = VisualizerCloud.partyRules.remaining(partyItems);
	document.getElementById("party-quota").textContent = `使用枠 ${VisualizerCloud.partyRules.used(partyItems)} / ${VisualizerCloud.partyRules.limit}（残り ${remaining}枠）・${selected.label}は${selected.slots}枠・最大${selected.members}名`;
	document.getElementById("party-quota").hidden = !VisualizerCloud.current();
	document.getElementById("party-submit").disabled = !VisualizerCloud.current() || !members.length || members.length > selected.members || selected.slots > remaining;
	return members;
}

function openParty(register) {
	updateAccount();
	const selected = VisualizerCloud.partyRules.infer(Object.keys(_characters).length);
	document.getElementById("party-type").value = selected.id;
	renderPartyMembers();
	partyMessage();
	const dialog = document.getElementById("party-dialog");
	if (!dialog.open) dialog.showModal();
	if (register && VisualizerCloud.current()) document.getElementById("party-name").focus();
	if (VisualizerCloud.current()) void refreshParties();
	else {
		partyItems = [];
		renderParties();
	}
}

async function refreshParties() {
	if (!VisualizerCloud.current()) return;
	const uid = VisualizerCloud.current().uid;
	try {
		const items = await VisualizerCloud.parties();
		if (VisualizerCloud.current()?.uid !== uid) return;
		partyItems = items;
		renderParties();
	} catch (error) {
		console.error("パーティ一覧の取得", error);
		partyMessage("パーティ一覧を取得できませんでした。接続状況やFirestoreのルールを確認してください。", true);
	}
}

function renderParties() {
	const list = document.getElementById("party-list");
	list.replaceChildren();
	renderPartyMembers();
	if (!VisualizerCloud.current()) { list.textContent = "ログインすると保存済みパーティが表示されます。"; return; }
	if (!partyItems.length) { list.textContent = "保存済みパーティはありません。"; return; }
	for (const party of partyItems) {
		const row = document.createElement("div");
		row.className = "party-item";
		const text = document.createElement("span");
		text.textContent = party.name;
		const detail = document.createElement("small");
		const type = VisualizerCloud.partyRules.type(party.type);
		detail.textContent = `${type.label}・${VisualizerCloud.partyRules.slots(party)}枠・${party.members.length}名：${party.members.map((item) => item.characterName || item.id).join("、")}`;
		text.append(detail);
		const open = document.createElement("button");
		open.type = "button";
		open.className = "dialog-button";
		open.textContent = "開く";
		open.addEventListener("click", () => openPartyMembers(party));
		const remove = document.createElement("button");
		remove.type = "button";
		remove.className = "dialog-button";
		remove.textContent = "削除";
		remove.addEventListener("click", async () => {
			if (!confirm(`「${party.name}」を削除しますか？`)) return;
			try {
				await VisualizerCloud.deleteParty(party.id);
				partyItems = partyItems.filter((item) => item.id !== party.id);
				renderParties();
				partyMessage("パーティを削除しました。");
			} catch (error) { console.error("パーティの削除", error); partyMessage("パーティを削除できませんでした。", true); }
		});
		row.append(text, open, remove);
		list.append(row);
	}
}

async function registerParty(event) {
	event.preventDefault();
	const name = VisualizerCloud.partyName(document.getElementById("party-name").value);
	const members = renderPartyMembers();
	const type = document.getElementById("party-type").value;
	if (!name) { partyMessage("パーティ名を入力してください。", true); return; }
	if (!members.length) { partyMessage("先にキャラクターを開いてください。", true); return; }
	if (!VisualizerCloud.current()) { partyMessage("パーティを保存するにはログインしてください。", true); return; }
	try { VisualizerCloud.partyRules.validate({ type, members }); }
	catch (error) { partyMessage(error.message, true); return; }
	if (partyItems.some((item) => item.name === name)) { partyMessage("同じ名前のパーティがすでにあります。別の名前を入力してください。", true); return; }
	const button = document.getElementById("party-submit");
	button.disabled = true;
	try {
		const party = await VisualizerCloud.saveParty({ name, members, type });
		partyItems.unshift(party);
		renderParties();
		document.getElementById("party-name").value = "";
		partyMessage(`「${name}」を保存しました。`);
	} catch (error) { console.error("パーティの保存", error); partyMessage(error.message?.includes("パーティ枠") ? error.message : "パーティを保存できませんでした。接続状況やFirestoreのルールを確認してください。", true); }
	finally { renderPartyMembers(); }
}

async function openPartyMembers(party) {
	if (Object.keys(_characters).length && !confirm("現在開いているキャラクターを閉じて、このパーティを開きますか？")) return;
	const previous = Object.keys(_characters);
	const previousActive = getCurrentCharacter()?.id;
	const target = new Set(party.members.map((item) => String(item.id)));
	restoringCharacters = true;
	showLoadingPanel();
	try {
		const results = [];
		for (const member of party.members) results.push(await loadCharactorFrom(member.url, member.activePanel || "skill", true));
		if (results.some((result) => !result)) {
			for (const id of Object.keys(_characters).filter((id) => !previous.includes(id))) {
				document.querySelector(`[data-characte-id="${id}"]`)?.parentElement.remove();
				document.getElementById(`panel${id}`)?.remove();
				delete _characters[id];
			}
			if (previousActive) document.querySelector(`[data-characte-id="${previousActive}"]`)?.click();
			partyMessage("パーティの一部を読み込めませんでした。現在のキャラクターを保持しています。", true);
			return;
		}
		for (const member of party.members) selectCharacterPanel(member.id, member.activePanel || "skill");
		for (const id of previous.filter((id) => !target.has(id))) {
			document.querySelector(`[data-characte-id="${id}"]`)?.parentElement.remove();
			document.getElementById(`panel${id}`)?.remove();
			delete _characters[id];
		}
		const active = party.members.find((member) => member.isActive) || party.members[0];
		document.querySelector(`[data-characte-id="${active.id}"]`)?.click();
		document.getElementById("party-dialog").close();
		partyMessage(`「${party.name}」を開きました。`);
	} finally {
		restoringCharacters = false;
		hideLoadingPanel();
		saveCharacterStates();
	}
}

function loadElissaQA() {
	if (elissaQAPromise) return elissaQAPromise;
	elissaQAState = "loading";
	renderElissaQAStatus();
	elissaQAPromise = getJson("../json/elissaQA.json").then((data) => {
		if (!Array.isArray(data) || data.some((item) => !item || typeof item.question !== "string" || (typeof item.answer !== "string" && !Array.isArray(item.answer)))) {
			throw new Error("QAデータの形式が不正です。");
		}
		elissaQA = data;
		elissaQAState = "ready";
		renderElissaQAStatus();
		if (elissaQASearch) searchElissaQABy(elissaQASearch);
	}).catch((error) => {
		console.error("エリッサQAの読み込み", error);
		elissaQAState = "error";
		elissaQAPromise = null;
		renderElissaQAStatus();
	});
	return elissaQAPromise;
}

function saveScrollTop() {
	__currentScrollTop = document.documentElement.scrollTop || document.body.scrollTop;
}
function loadScrollTop() {
	document.documentElement.scrollTop = __currentScrollTop;
	document.body.scrollTop = __currentScrollTop;
}
function showHistoryPopup(page = 1) {
	const linkInput = document.getElementById("link");
	let existingPopup = document.getElementById("url-history-popup");

	let historys = Object.values(_localStorage.Read("character-loadHistory", {}));
	if (!Array.isArray(historys) || historys.length === 0) {
		return; // 履歴がない場合は表示しない
	}

	// 入力値を取得してフィルタ
	const filterText = linkInput.value.trim();
	if (filterText) {
		// URLかどうかを判定（IDが抽出できるか）
		const filterId = getCharactorId(filterText);
		if (filterId >= 0) {
			// URLの場合：IDで照合
			historys = historys.filter((history) => history.id === filterId);
		} else {
			// それ以外：フリーワード検索（PC名・PL名・タグ）
			const searchText = filterText.toLowerCase();
			historys = historys.filter((history) => {
				console.log(history);
				const characterName = (history.characterName || "").toLowerCase();
				const playerName = (history.playerName || "").toLowerCase();
				const tags = (history.tags || "").toLowerCase();
				return characterName.includes(searchText) || playerName.includes(searchText) || tags.includes(searchText);
			});
		}
	}

	// 現在読み込まれているキャラクターを除外
	const currentCharacterIds = Object.keys(_characters).map((id) => parseInt(id));
	historys = historys.filter((history) => !currentCharacterIds.includes(history.id));

	// フィルタ後に結果がない場合は非表示
	if (historys.length === 0) {
		hideHistoryPopup();
		return;
	}

	// 日付降順でソート（新しい順）
	historys.sort((a, b) => {
		const dateA = a.date ? new Date(a.date).getTime() : 0;
		const dateB = b.date ? new Date(b.date).getTime() : 0;
		return dateB - dateA;
	});

	// ページング設定
	const itemsPerPage = _config.historyItemsPerPage || 10;
	const totalPages = Math.ceil(historys.length / itemsPerPage);
	__historyCurrentPage = Math.max(1, Math.min(page, totalPages));
	const startIndex = (page - 1) * itemsPerPage;
	const endIndex = startIndex + itemsPerPage;
	const pageItems = historys.slice(startIndex, endIndex);

	// 既存のポップアップがある場合はリスト内容のみ更新
	if (existingPopup) {
		// リスト部分をクリア
		const existingList = existingPopup.querySelector(".url-history-list");
		if (existingList) {
			existingList.innerHTML = "";
		}

		// ページ情報を更新
		const pageInfo = existingPopup.querySelector(".url-history-page-info");
		if (pageInfo && totalPages > 1) {
			pageInfo.textContent = `${page}/${totalPages}`;
		}

		// 既存のページネーションを削除
		const existingPagination = existingPopup.querySelector(".url-history-pagination");
		if (existingPagination) {
			existingPagination.remove();
		}

		// リストアイテムを追加
		pageItems.forEach((historyItem) => {
			const item = createHistoryItem(historyItem, linkInput);
			existingList.appendChild(item);
		});

		// 新しいページネーションを追加
		if (totalPages > 1) {
			const pagination = createPagination(page, totalPages);
			existingPopup.appendChild(pagination);
		}

		return;
	}

	// 新規作成の場合
	const popup = document.createElement("div");
	popup.id = "url-history-popup";
	popup.className = "url-history-popup";

	// 位置を計算（input-group全体の真下）
	const inputGroup = linkInput.closest(".input-group");
	const rect = inputGroup ? inputGroup.getBoundingClientRect() : linkInput.getBoundingClientRect();
	popup.style.position = "absolute";
	popup.style.top = `${rect.bottom + window.scrollY}px`;
	popup.style.left = `${rect.left + window.scrollX}px`;
	popup.style.width = `${rect.width}px`;

	// ヘッダー（タイトルとページ情報）
	const header = document.createElement("div");
	header.className = "url-history-header";

	const title = document.createElement("div");
	title.className = "url-history-title";
	title.textContent = "読み込み履歴";
	header.appendChild(title);

	if (totalPages > 1) {
		const pageInfo = document.createElement("div");
		pageInfo.className = "url-history-page-info";
		pageInfo.textContent = `${page}/${totalPages}`;
		header.appendChild(pageInfo);
	}

	popup.appendChild(header);

	// 履歴リスト
	const list = document.createElement("div");
	list.className = "url-history-list";

	pageItems.forEach((historyItem) => {
		const item = createHistoryItem(historyItem, linkInput);
		list.appendChild(item);
	});

	popup.appendChild(list);

	// ページネーション
	if (totalPages > 1) {
		const pagination = createPagination(page, totalPages);
		popup.appendChild(pagination);
	}

	document.body.appendChild(popup);
}

function createHistoryItem(historyItem, linkInput) {
	const item = document.createElement("div");
	item.className = "url-history-item";

	// 削除済みの場合は特別なクラスを追加
	if (historyItem.isDeleted) {
		item.classList.add("history-item-deleted");
	}

	// PC名・PL名・人物タグ・日付を表示
	const infoLine = document.createElement("div");
	infoLine.className = "history-item-info";

	if (historyItem.characterName) {
		const pcName = document.createElement("span");
		pcName.className = "history-pc-name";
		pcName.textContent = historyItem.characterName;
		infoLine.appendChild(pcName);
	}

	if (historyItem.playerName) {
		const plName = document.createElement("span");
		plName.className = "history-pl-name";
		plName.textContent = `PL: ${historyItem.playerName}`;
		infoLine.appendChild(plName);
	}

	console.log(historyItem);
	if (historyItem.tags) {
		const tags = document.createElement("span");
		tags.className = "history-tags";
		tags.textContent = historyItem.tags;
		infoLine.appendChild(tags);
	}

	if (historyItem.date) {
		const date = document.createElement("span");
		date.className = "history-date";
		const dateObj = new Date(historyItem.date);
		date.textContent = `${dateObj.getMonth() + 1}/${dateObj.getDate()} ${dateObj.getHours()}:${String(dateObj.getMinutes()).padStart(2, "0")}`;
		infoLine.appendChild(date);
	}

	item.appendChild(infoLine);

	item.title = historyItem.url;

	// 削除済みでない場合のみクリック可能
	if (!historyItem.isDeleted) {
		item.addEventListener("mousedown", (event) => {
			event.preventDefault(); // blur イベントの前に処理
			loadCharactorFrom(historyItem.url);
			hideHistoryPopup();
			document.activeElement.blur();
			linkInput.value = ""; // クリックでURLをクリア
		});
	} else {
		item.style.cursor = "not-allowed";
	}

	return item;
}

function createPagination(page, totalPages) {
	const pagination = document.createElement("div");
	pagination.className = "url-history-pagination";

	// 前へボタン
	const prevButton = document.createElement("button");
	prevButton.className = "history-page-button";
	prevButton.textContent = "◀ 前へ";
	prevButton.disabled = page === 1;
	prevButton.addEventListener("mousedown", (event) => {
		event.preventDefault();
		if (page > 1) {
			showHistoryPopup(page - 1);
		}
	});
	pagination.appendChild(prevButton);

	// ページ番号表示
	const pageNumbers = document.createElement("span");
	pageNumbers.className = "history-page-numbers";
	pageNumbers.textContent = `${page} / ${totalPages}`;
	pagination.appendChild(pageNumbers);

	// 次へボタン
	const nextButton = document.createElement("button");
	nextButton.className = "history-page-button";
	nextButton.textContent = "次へ ▶";
	nextButton.disabled = page === totalPages;
	nextButton.addEventListener("mousedown", (event) => {
		event.preventDefault();
		if (page < totalPages) {
			showHistoryPopup(page + 1);
		}
	});
	pagination.appendChild(nextButton);

	return pagination;
}

function hideHistoryPopup() {
	const popup = document.getElementById("url-history-popup");
	if (popup) {
		popup.remove();
	}
}

function loadCharactor() {
	loadCharactorFrom(document.getElementById("link").value);
}
function loadCharactorFrom(url, initialPanel = "skill", isAutoLoad = false) {
	const id = getCharactorId(url);
	if (id < 0) return Promise.resolve(false);
	if (id in _characters) return Promise.resolve(true);

	return getJson(`https://lhrpg.com/lhz/api/${id}.json`)
		.then((character) => {
			character.id = id;
			const addtionalSkills = [];
			character.skills.forEach((skill) => {
				if (skill.id == 148) {
					addtionalSkills.push(_master.extraSkills[0]);
					addtionalSkills.push(_master.extraSkills[1]);
				} else if (skill.id == 150) {
					if (character.character_rank >= 10) {
						addtionalSkills.push(_master.extraSkills[2]);
					} else {
						addtionalSkills.push(_master.extraSkills[4]);
					}
					if (skill.skill_rank == 2) {
						addtionalSkills.push(_master.extraSkills[3]);
					}
				} else if (skill.id == 3506) {
					addtionalSkills.push(_master.extraSkills[5]);
					addtionalSkills.push(_master.extraSkills[6]);
				} else if (skill.id == 4706) {
					addtionalSkills.push(_master.extraSkills[4]);
					addtionalSkills.push(_master.extraSkills[7]);
				} else if (skill.id == 4707) {
					addtionalSkills.push(_master.extraSkills[8]);
					addtionalSkills.push(_master.extraSkills[9]);
				} else if (skill.id == 4708) {
					addtionalSkills.push(_master.extraSkills[10]);
					addtionalSkills.push(_master.extraSkills[11]);
				}
			});
			character.skills = character.skills.concat(addtionalSkills);

			// 初期パネルを設定（loadCharactorFromから渡される）
			character.initialPanel = initialPanel;
			character.activePanel = initialPanel; // 初期状態のアクティブパネルも設定
			character.loadDate = Date.now(); // 読み込み日時を記録

			const equipments = [character.hand1, character.hand2, character.armor, character.support_item1, character.support_item2, character.support_item3, character.bag];
			equipments
				.filter((equipment) => equipment)
				.forEach((equipment) => {
					if (equipment.id == 719) equipment.slot_size = 6;
					else if (equipment.id == 721) equipment.slot_size = 8;
				});

			initCharacter(character);

			_characters[id] = character;
			const panelId = "panel" + id;

			const characterTabs = document.getElementById("character-tabs");

			const tabTitle = document.createElement("li");
			tabTitle.className = "tabs-title";
			characterTabs.appendChild(tabTitle);

			const characterTablink = document.createElement("a");
			characterTablink.href = "#" + panelId;
			characterTablink.setAttribute("data-tabs-target", panelId);
			characterTablink.setAttribute("data-characte-id", id);
			characterTablink.textContent = character.name;
			characterTablink.addEventListener("click", (event) => {
				const id = parseInt(event.target.getAttribute("data-characte-id"));
				Object.values(_characters).forEach((character) => {
					character.isDisplay = character.id == id;
				});

				// アクティブなキャラクターを保存
				saveCharacterStates();
			});
			tabTitle.appendChild(characterTablink);

			const characterContents = document.getElementById("character-contents");
			characterContents.style.border = "none";
			const tabPanel = document.createElement("div");
			tabPanel.className = "callout tabs-panel";
			tabPanel.id = panelId;
			characterContents.appendChild(tabPanel);

			displayCharacter(tabPanel, character);

			Foundation.reInit("tabs");

			// タブをソート
			sortCharacterTabs();

			characterTablink.click();

			// 初期パネルを設定
			if (character.initialPanel && character.initialPanel !== "skill") {
				setTimeout(() => {
					const panelButtons = tabPanel.querySelectorAll(".button-group .button");
					panelButtons.forEach((button) => {
						const gridId = button.getAttribute("element-grid-id");
						if (gridId && gridId.startsWith(character.initialPanel + "-")) {
							button.click();
						}
					});
				}, 50);
			}

			const characterInfo = {
				id: id,
				characterName: character.name || "不明",
				playerName: character.player_name || "不明",
				tags: Array.from(character.tags, (tag) => `[${tag}]`).join(),
				url: character.sheet_url || url,
				date: new Date().toISOString(),
				isActive: character.isDisplay || false,
				activePanel: initialPanel,
			};

			// 履歴にも追加（過去のロード履歴として蓄積）
			const loadHistory = _localStorage.Read("character-loadHistory", {});

			if (!isAutoLoad || !loadHistory[id]) {
				loadHistory[id] = characterInfo;
				_localStorage.Write("character-loadHistory", loadHistory);
			}
			if (!restoringCharacters) saveCharacterStates();
			return true;
		})
		.catch((error) => {
			console.error("キャラクターデータの取得に失敗:", error);

			// 404エラーの場合、履歴に削除済みとして記録
			if (error.status === 404) {
				const lastViewedCharacters = _localStorage.Read("lastViewedCharacterUrls", []);
				if (!isAutoLoad) {
					const filteredCharacters = lastViewedCharacters.filter((char) => {
						const charUrl = typeof char === "string" ? char : char.url;
						return charUrl !== url;
					});
					_localStorage.Write("lastViewedCharacterUrls", filteredCharacters);
				}
				showAlert("このキャラクターは削除されています（404エラー）", "red");
			} else {
				showAlert("JSONデータの取得に失敗しました。", "red");
			}
			return false;
		});
}
function releaseCharacter(id) {
	if (!(id in _characters)) return;

	// 削除するキャラクターの情報をセッション状態から削除（履歴は残す）
	const tab = document.querySelector(`[data-characte-id="${id}"]`)?.parentElement;
	const content = document.getElementById("panel" + id);
	if (tab) tab.remove();
	if (content) content.remove();
	delete _characters[id];

	const tabCollection = document.getElementById("character-tabs").children;
	if (tabCollection.length > 1) {
		tabCollection[1].querySelector("a").click();
	} else {
		tabCollection[0].querySelector("a").click();
	}
	saveCharacterStates();
}

// タブを並び替える関数
function sortCharacterTabs() {
	const characterTabs = document.getElementById("character-tabs");
	const tabs = Array.from(characterTabs.children).filter((tab) => {
		// "使い方"タブを除外
		const link = tab.querySelector("a");
		return link && link.getAttribute("data-characte-id");
	});

	// 現在のソート設定を取得
	const sortType = _config.tabSort || "mainJob";

	// ソート
	tabs.sort((a, b) => {
		const aLink = a.querySelector("a");
		const bLink = b.querySelector("a");
		const aId = parseInt(aLink.getAttribute("data-characte-id"));
		const bId = parseInt(bLink.getAttribute("data-characte-id"));
		const aChar = _characters[aId];
		const bChar = _characters[bId];

		if (sortType === "name") {
			// 名前順
			return aChar.name.localeCompare(bChar.name, "ja");
		} else if (sortType === "loadDate") {
			// 読み込み日時順（新しい順）
			const aDate = aChar.loadDate || 0;
			const bDate = bChar.loadDate || 0;
			return bDate - aDate;
		} else {
			// メイン職順（規定）
			const jobOrder = ["守護戦士", "武士", "武闘家", "施療神官", "森呪遣い", "神祇官", "暗殺者", "盗剣士", "吟遊詩人", "妖術師", "召喚術師", "付与術師"];
			const aJobIndex = jobOrder.indexOf(aChar.main_job);
			const bJobIndex = jobOrder.indexOf(bChar.main_job);

			// 職業が見つからない場合は最後に配置
			const aIndex = aJobIndex >= 0 ? aJobIndex : 9999;
			const bIndex = bJobIndex >= 0 ? bJobIndex : 9999;

			if (aIndex !== bIndex) {
				return aIndex - bIndex;
			}
			// 同じ職業の場合は名前順
			return aChar.name.localeCompare(bChar.name, "ja");
		}
	});

	// タブを並び替え
	tabs.forEach((tab) => {
		characterTabs.appendChild(tab);
	});
}

// 現在表示されているキャラシのIDから共有URLを生成してコピー
function generateAndCopyShareUrl() {
	const characterIds = Object.keys(_characters)
		.map((id) => parseInt(id))
		.filter((id) => !isNaN(id));

	if (characterIds.length === 0) {
		alert("表示されているキャラクターがありません。");
		return;
	}

	// 現在のページのベースURLを取得
	const baseUrl = window.location.origin + window.location.pathname;
	const idParam = characterIds.join(",");
	const shareUrl = `${baseUrl}?id=${idParam}`;

	// クリップボードにコピー
	navigator.clipboard
		.writeText(shareUrl)
		.then(() => {
			// コピー完了のフィードバック
			const button = document.getElementById("share-characters-btn");
			const originalText = button.innerHTML;
			button.style.backgroundColor = "#6a9a7a";
			button.innerHTML = "✓ コピー&ブックマーク";
			button.style.display = "flex";
			button.style.alignItems = "center";
			button.style.gap = "0.3rem";

			// 新しいウィンドウで共有URLを開く（ユーザーがブックマークできるように）
			window.open(shareUrl, "_blank");

			setTimeout(() => {
				button.innerHTML = originalText;
				button.style.backgroundColor = "#6a8a7a";
			}, 2000);
		})
		.catch((err) => {
			console.error("クリップボードへのコピーに失敗しました:", err);
			alert("クリップボードへのコピーに失敗しました。");
		});
}

function getCurrentCharacter() {
	const keys = Object.keys(_characters);
	for (let index = 0; index < keys.length; index++) {
		const key = keys[index];
		if (_characters[key].isDisplay) {
			return _characters[key];
		}
	}
	return null;
}
function initCharacter(character) {
	const toStruct = (roll) => {
		const result = roll.match(/([0-9]+)[+-]([0-9]+)D/);
		return { dice: result[2], mod: result[1] };
	};
	character.ability = new Object();
	character.ability.motion = toStruct(character.abl_motion);
	character.ability.durability = toStruct(character.abl_durability);
	character.ability.dismantle = toStruct(character.abl_dismantle);
	character.ability.operate = toStruct(character.abl_operate);
	character.ability.sense = toStruct(character.abl_sense);
	character.ability.negotiate = toStruct(character.abl_negotiate);
	character.ability.knowledge = toStruct(character.abl_knowledge);
	character.ability.analyze = toStruct(character.abl_analyze);
	character.ability.avoid = toStruct(character.abl_avoid);
	character.ability.resist = toStruct(character.abl_resist);
	character.ability.hit = toStruct(character.abl_hit);

	const targetItems = [character.hand1, character.hand2, character.armor, character.support_item1, character.support_item2, character.support_item3, character.bag].concat(character.items);
	character.totalMagicGrade = 0;
	character.totalPrice = 0;
	const getMagicGrade = function (tags) {
		for (let index = 0; index < tags.length; index++) {
			const tag = tags[index];
			const result = tag.match(/M([0-9]+)/);
			if (!result) continue;
			return parseInt(result[1]);
		}
		return 0;
	};
	targetItems.forEach((targetItem) => {
		if (targetItem) {
			character.totalMagicGrade += getMagicGrade(targetItem.tags);
			character.totalPrice += targetItem.price;
		}
	});

	character.skills = character.skills.concat(JSON.parse(JSON.stringify(_master.commonSkills)));
	character._skillIndexes = new Object();
	for (let index = 0; index < character.skills.length; index++) {
		const skill = character.skills[index];
		character._skillIndexes[skill.id] = index;
		skill.isCommon = skill.id >= 10000 && skill.id < 11000;
		skill.isExtra = skill.id >= 11000;
		skill.characterId = character.id;
	}

	return character;
}
function getCharactorId(url) {
	let result = url.match(/lhrpg.com\/lhz\/pc.*\?id=([0-9]+)/);
	if (result) return parseInt(result[1]);
	result = url.match(/lhrpg.com\/lhz\/sheets\/([0-9]+)/);
	if (result) return parseInt(result[1]);
	return -1;
}
function saveCharacterStates(persist = true, preserved = []) {
	// 現在の全キャラクター状態を保存（セッション復元用）
	const characterStates = Object.values(_characters).map((character) => ({
		id: character.id,
		characterName: character.name || "不明",
		playerName: character.player_name || "不明",
		tags: character.characterTags || (Array.isArray(character.tags) ? character.tags.map((tag) => `[${tag}]`).join() : ""),
		url: VisualizerCloud.characterUrl(character.sheet_url) || `https://lhrpg.com/lhz/pc?id=${character.id}`,
		date: new Date().toISOString(),
		isActive: character.isDisplay || false,
		activePanel: character.activePanel || "skill",
	}));
	const live = VisualizerCloud.sanitizeCharacters(characterStates);
	const ids = new Set(live.map((item) => item.id));
	const failed = VisualizerCloud.sanitizeCharacters(preserved).filter((item) => !ids.has(item.id))
		.map((item) => live.some((current) => current.isActive) ? { ...item, isActive: false } : item);
	const sanitized = [...live, ...failed];
	if (persist && !restoringCharacters) {
		_localStorage.Write("lastViewedCharacterUrls", sanitized);
		const user = VisualizerCloud.current();
		if (user) VisualizerCloud.writeAccountState(localStorage, user.uid, sanitized);
		persistCloudState();
	}
	return sanitized;
}
function getSkillChatpalettes(skill) {
	const name = `character-${skill.characterId}`;
	return _master.skillChatpalettes[skill.id];
}
function displayCharacter(panel, character) {
	const menuCell = createMenuCell(character);
	panel.appendChild(menuCell);
	const profileCell = createProfileCell(character);
	panel.appendChild(profileCell);
	panel.appendChild(document.createElement("hr"));
	const statusGrid = createStatusGrid(character);
	panel.appendChild(statusGrid);

	const tabButtonGroup = document.createElement("div");
	tabButtonGroup.classList.add("small", "expanded", "button-group");
	tabButtonGroup.style.marginBottom = "0.5rem";
	panel.appendChild(tabButtonGroup);

	const skillPanelGrid = createSkillPanelGrid(character);
	const itemPanelGrid = createItemPanelGrid(character);
	const otherPanelGrid = createOtherPanelGrid(character);
	itemPanelGrid.style.display = "none";
	otherPanelGrid.style.display = "none";
	const changePanel = (event) => {
		const buttons = Object.values(event.target.parentNode.getElementsByClassName("button"));
		let activePanelName = "skill";
		buttons.forEach((button) => {
			const gridId = button.getAttribute("element-grid-id");
			if (button == event.target) {
				button.classList.remove("hollow");
				document.getElementById(gridId).style.display = "";
				// アクティブなパネル名を取得
				if (gridId.startsWith("skill-")) activePanelName = "skill";
				else if (gridId.startsWith("item-")) activePanelName = "item";
				else if (gridId.startsWith("other-")) activePanelName = "other";
			} else {
				button.classList.add("hollow");
				document.getElementById(gridId).style.display = "none";
			}
		});

		character.activePanel = activePanelName;
		saveCharacterStates();
	};
	const skillTabButton = document.createElement("a");
	skillTabButton.classList.add("button", "secondary");
	skillTabButton.innerText = "SKILL";
	skillTabButton.setAttribute("element-grid-id", skillPanelGrid.id);
	skillTabButton.onclick = changePanel;
	tabButtonGroup.appendChild(skillTabButton);
	const itemTabButton = document.createElement("a");
	itemTabButton.classList.add("hollow", "button", "secondary");
	itemTabButton.innerText = "ITEM";
	itemTabButton.setAttribute("element-grid-id", itemPanelGrid.id);
	itemTabButton.onclick = changePanel;
	tabButtonGroup.appendChild(itemTabButton);
	const otherTabButton = document.createElement("a");
	otherTabButton.classList.add("hollow", "button", "secondary");
	otherTabButton.innerText = "OTHER";
	otherTabButton.setAttribute("element-grid-id", otherPanelGrid.id);
	otherTabButton.onclick = changePanel;
	tabButtonGroup.appendChild(otherTabButton);

	panel.appendChild(skillPanelGrid);
	panel.appendChild(itemPanelGrid);
	panel.appendChild(otherPanelGrid);
}
function createMenuCell(character) {
	const menuCell = createCellElement();
	const ccfoliaButton = createCcfoliaButton(character);
	const lhrpgButton = createLHRPGButton(character);
	const closebButton = createCloseButton(character);

	closebButton.href = "javascript:void(0);";
	closebButton.setAttribute("onclick", `releaseCharacter(${character.id});`);

	menuCell.appendChild(closebButton);
	menuCell.appendChild(ccfoliaButton);
	menuCell.appendChild(lhrpgButton);
	return menuCell;
}
function createProfileCell(character) {
	const profileCell = createCellElement();
	const profileImage = document.createElement("img");
	profileImage.src = character.image_url;
	profileImage.className = "profile-image";
	profileImage.style.width = "100px";
	profileImage.style.margin = "0em 1em 1em 0em";
	profileImage.style.float = "left";
	profileCell.appendChild(profileImage);

	const profileHeader = document.createElement("div");
	profileHeader.style.display = "flex";
	profileHeader.style.alignItems = "center";
	profileHeader.style.flexWrap = "wrap";
	profileHeader.style.gap = "0.5rem";
	const profileName = document.createElement("div");
	const profileId = document.createElement("div");
	const profileCrLv = document.createElement("div");
	const profileAttr = document.createElement("div");
	const profileTags = document.createElement("div");
	const profileTotalMagicGrade = document.createElement("div");
	const profileTotalPrice = document.createElement("div");
	profileName.className = "header-1";
	profileName.innerText = character.name;
	const copyToClipboard = (text, successMessage) => {
		if (!navigator.clipboard) {
			showAlert("クリップボードのコピーに失敗しました。", "red");
			return;
		}
		navigator.clipboard.writeText(text).then(
			() => showAlert(successMessage, "green"),
			(err) => {
				console.log(err);
				showAlert("クリップボードのコピーに失敗しました。", "red");
			},
		);
	};
	profileName.style.cursor = "pointer";
	profileName.title = "クリックして名前をコピー";
	profileName.addEventListener("click", () => {
		copyToClipboard(character.name, "キャラクター名をクリップボードにコピーしました。");
	});
	const createCopyButton = (text, label, successMessage) => {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "profile-copy-button";
		button.setAttribute("aria-label", label);
		button.style.alignSelf = "flex-end";
		button.title = label;
		button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7V5.8A1.8 1.8 0 0 1 9.8 4h8.4A1.8 1.8 0 0 1 20 5.8v10.4a1.8 1.8 0 0 1-1.8 1.8H17"/><rect x="4" y="8" width="13" height="12" rx="1.8"/></svg>';
		button.addEventListener("click", () => {
			copyToClipboard(text, successMessage);
		});
		return button;
	};
	profileHeader.appendChild(profileName);
	// profileHeader.appendChild(createCopyButton(character.name, "名前をコピー", "キャラクター名をクリップボードにコピーしました。"));
	profileId.className = "text-1";
	profileId.innerText = `ID:${character.id}`;
	profileId.style.alignSelf = "flex-end";
	profileId.style.cursor = "pointer";
	profileId.title = "クリックしてIDをコピー";
	profileId.addEventListener("click", () => {
		copyToClipboard(String(character.id), "IDをクリップボードにコピーしました。");
	});
	profileHeader.appendChild(profileId);
	// profileHeader.appendChild(createCopyButton(String(character.id), "IDをコピー", "IDをクリップボードにコピーしました。"));
	profileCrLv.className = "text-1";
	profileCrLv.innerText = `CR.${character.character_rank} Lv.${character.level}`;
	profileAttr.className = "text-2";
	profileAttr.innerText = `${character.gender} ${character.race} ${character.archetype}/${character.main_job} ${character.sub_job}`;
	profileTags.className = "text-2";
	character.tags.forEach((tag) => {
		profileTags.innerText += `[${tag}]`;
	});
	profileTotalMagicGrade.className = "text-3";
	profileTotalMagicGrade.innerText = `マジックアイテムのグレード数合計:${character.totalMagicGrade}`;
	profileTotalMagicGrade.style.marginTop = "5px";
	profileTotalPrice.className = "text-3";
	profileTotalPrice.innerText = `所持品の価格合計:${character.totalPrice}G`;
	profileCell.appendChild(profileHeader);
	profileCell.appendChild(profileCrLv);
	profileCell.appendChild(profileAttr);
	profileCell.appendChild(profileTags);
	profileCell.appendChild(profileTotalMagicGrade);
	profileCell.appendChild(profileTotalPrice);

	return profileCell;
}
function createStatusGrid(character) {
	const appendRow = function (array) {
		const row = document.createElement("tr");
		row.classList.add("text-secondary");
		array.forEach((element) => {
			const data = document.createElement("td");
			data.textContent = element;
			row.appendChild(data);
		});

		this.appendChild(row);
	};

	const grid = createGridElement();

	const foundationCell = createCellElement(6);
	grid.appendChild(foundationCell);

	const foundationTable = document.createElement("table");
	foundationTable.className = "unstriped";
	foundationCell.appendChild(foundationTable);

	const foundationTableHead = document.createElement("thead");
	const foundationTableHeadRow = document.createElement("tr");
	const foundationTableHeadRowData = document.createElement("th");
	foundationTableHeadRowData.colSpan = 6;
	foundationTableHeadRowData.textContent = "FOUNDATION";
	foundationTableHeadRow.classList.add("bg-accent-gradient", "text-on-accent");
	foundationTableHeadRow.style.fontWeight = "600";
	foundationTable.appendChild(foundationTableHead);
	foundationTableHead.appendChild(foundationTableHeadRow);
	foundationTableHeadRow.appendChild(foundationTableHeadRowData);

	const foundationTableBody = document.createElement("tbody");
	foundationTable.appendChild(foundationTableBody);

	foundationTableBody.appendRow = appendRow;

	foundationTableBody.appendRow(["STR", `${character.str_basic_value}(+${character.str_value})`, "運動値", character.abl_motion, "耐久値", character.abl_durability]);
	foundationTableBody.appendRow(["DEX", `${character.dex_basic_value}(+${character.dex_value})`, "解除値", character.abl_dismantle, "操作値", character.abl_operate]);
	foundationTableBody.appendRow(["POW", `${character.pow_basic_value}(+${character.pow_value})`, "知覚値", character.abl_sense, "交渉値", character.abl_negotiate]);
	foundationTableBody.appendRow(["INT", `${character.int_basic_value}(+${character.int_value})`, "知識値", character.abl_knowledge, "解析値", character.abl_analyze]);
	foundationTableBody.appendRow(["命中値", character.abl_hit, "回避値", character.abl_avoid, "抵抗値", character.abl_resist]);

	const battleCell = createCellElement(6);
	grid.appendChild(battleCell);

	const battleTable = document.createElement("table");
	battleTable.className = "unstriped ";
	battleCell.appendChild(battleTable);

	const battleTableHead = document.createElement("thead");
	const battleTableHeadRow = document.createElement("tr");
	const battleTableHeadRowData = document.createElement("th");
	battleTableHeadRowData.colSpan = 6;
	battleTableHeadRowData.textContent = "BATTLE";
	battleTableHeadRow.classList.add("bg-accent-gradient", "text-on-accent");
	battleTableHeadRow.style.fontWeight = "600";
	battleTable.appendChild(battleTableHead);
	battleTableHead.appendChild(battleTableHeadRow);
	battleTableHeadRow.appendChild(battleTableHeadRowData);

	const battleTableBody = document.createElement("tbody");
	battleTable.appendChild(battleTableBody);

	battleTableBody.appendRow = appendRow;

	battleTableBody.appendRow(["最大HP", character.max_hitpoint, "初期因果力", character.effect]);
	battleTableBody.appendRow(["行動力", character.action, "移動力", character.move]);
	battleTableBody.appendRow(["武器の射程", character.range, "回復力", character.heal_power]);
	battleTableBody.appendRow(["攻撃力", character.physical_attack, "物理防御力", character.physical_defense]);
	battleTableBody.appendRow(["魔力", character.magic_attack, "魔法防御力", character.magic_defense]);

	return grid;
}
function createSkillPanelGrid(character) {
	const grid = createGridElement();
	grid.id = `skill-${character.id}`;

	const filterCell = createCellElement(12);
	filterCell.style.position = "relative";
	filterCell.style.marginBottom = "0.5em";
	filterCell.classList.add("bg-surface");
	filterCell.style.border = "2px solid #d4c4b4";
	filterCell.setAttribute("data-is-multi-select", true);
	grid.appendChild(filterCell);

	const filterResetButton = document.createElement("button");
	filterResetButton.className = "small secondary button";
	filterResetButton.type = "button";
	filterResetButton.innerHTML = "リセット";
	filterResetButton.classList.add("bg-muted", "text-on-accent");
	filterResetButton.style.position = "absolute";
	filterResetButton.style.padding = "0.2rem";
	filterResetButton.style.top = "3.4rem";
	filterResetButton.style.right = "1.1rem";
	filterResetButton.setAttribute("data-id", character.id);
	filterResetButton.onclick = (event) => {
		const id = event.target.getAttribute("data-id");
		const filterButtons = Object.values(document.getElementsByClassName("filter-skill-" + id));
		filterButtons.forEach((filterButton) => {
			filterButton.classList.add("hollow");
		});
		const character = getCurrentCharacter();
		character.skills.forEach((skill) => {
			skill.cell.style.display = "";
		});
	};
	filterCell.appendChild(filterResetButton);

	const selectModeButton = document.createElement("button");
	selectModeButton.className = "small secondary button";
	selectModeButton.type = "button";
	selectModeButton.innerHTML = "複数選択";
	selectModeButton.style.position = "absolute";
	selectModeButton.style.padding = "0.2rem";
	selectModeButton.style.top = "3.4rem";
	selectModeButton.style.right = "4.8rem";
	selectModeButton.setAttribute("data-id", character.id);
	selectModeButton.onclick = (event) => {
		event.target.parentNode.setAttribute("data-is-multi-select", !event.target.classList.toggle("hollow"));
	};
	filterCell.appendChild(selectModeButton);

	const activeSkillTimings = [];
	character.skills.forEach((skill) => {
		if (!activeSkillTimings.includes(skill.timing)) {
			activeSkillTimings.push(skill.timing);
		}
	});

	const activeTags = [];
	character.skills.forEach((skill) => {
		skill.tags.forEach((tag) => {
			if (!activeTags.includes(tag)) {
				activeTags.push(tag);
			}
		});
	});

	const createFilterButton = (group, category, value, style = "primary") => {
		const button = createButton();
		button.classList.add(`filter-skill-${character.id}`, style, "hollow");
		button.value = category;
		button.innerText = value;
		button.disabled = !activeSkillTimings.includes(value) && !activeTags.includes(value);
		button.onclick = function (event) {
			const filterButtonClassName = event.target.classList[1];
			const id = filterButtonClassName.match(/[0-9]+/)[0];
			const selectedTimings = [];
			const selectedTags = [];
			const isMultiSelect = event.target.parentNode.parentNode.getAttribute("data-is-multi-select") == "true";

			if (isMultiSelect) {
				event.target.classList.toggle("hollow");
			} else {
				const buttons = Object.values(event.target.parentNode.parentNode.getElementsByClassName(filterButtonClassName));
				buttons.forEach((button) => {
					if (button == event.target) {
						button.classList.toggle("hollow");
					} else {
						button.classList.add("hollow");
					}
				});
			}

			Object.values(document.getElementsByClassName(event.target.classList[1])).forEach((element) => {
				switch (element.value) {
					case "timing":
						if (!Object.values(element.classList).includes("hollow")) {
							selectedTimings.push(element.innerText);
						}
						break;
					case "tag":
						if (!Object.values(element.classList).includes("hollow")) {
							selectedTags.push(element.innerText);
						}
						break;

					default:
						break;
				}
			});

			const character = getCurrentCharacter();
			character.skills.forEach((skill) => {
				const isDisplayByTiming = selectedTimings.length == 0 || selectedTimings.includes(skill.timing);
				let isDisplayByTag = selectedTags.length == 0;
				selectedTags.forEach((selectedTag) => {
					isDisplayByTag = isDisplayByTag || skill.tags.includes(selectedTag);
				});
				if (selectedTimings.length > 0 && selectedTags.length > 0) {
					skill.cell.style.display = isDisplayByTiming || isDisplayByTag ? "" : "none";
				} else {
					skill.cell.style.display = isDisplayByTiming && isDisplayByTag ? "" : "none";
				}
			});
		};
		group.appendChild(button);
	};
	const filterSpecialButtonGroup = document.createElement("div");
	filterSpecialButtonGroup.classList.add("small", "button-group");
	filterSpecialButtonGroup.style.marginBottom = "0.2em";
	filterSpecialButtonGroup.style.marginLeft = "0.2em";
	filterSpecialButtonGroup.style.marginTop = "0.2em";
	filterCell.appendChild(filterSpecialButtonGroup);
	const SpecialTimings = ["常時", "セットアップ", "イニシアチブ", "判定直前", "判定直後", "クリンナップ", "プリプレイ", "ブリーフィング", "レストタイム"];
	SpecialTimings.forEach((timing) => createFilterButton(filterSpecialButtonGroup, "timing", timing));

	const filterMainprocessButtonGroup = document.createElement("div");
	filterMainprocessButtonGroup.classList.add("small", "button-group");
	filterMainprocessButtonGroup.style.marginBottom = "0.4em";
	filterMainprocessButtonGroup.style.marginLeft = "0.2em";
	filterCell.appendChild(filterMainprocessButtonGroup);
	const MainprocessTimings = ["ムーブ", "マイナー", "メジャー", "行動", "インスタント", "ダメージロール", "ダメージ適用直前", "ダメージ適用直後", "本文"];
	MainprocessTimings.forEach((timing) => createFilterButton(filterMainprocessButtonGroup, "timing", timing));

	const filterTagButtonGroup = document.createElement("div");
	filterTagButtonGroup.classList.add("small", "button-group");
	filterTagButtonGroup.style.marginBottom = "0.2em";
	filterTagButtonGroup.style.marginLeft = "0.2em";
	filterCell.appendChild(filterTagButtonGroup);
	const tags = ["準備", "速攻", "移動", "構え", "援護歌", "支援"];
	tags.forEach((timing) => createFilterButton(filterTagButtonGroup, "tag", timing, "secondary"));

	// style_skill_nameで指定された特技を最上段に移動
	if (character.style_skill_name) {
		const styleSkillIndex = character.skills.findIndex((skill) => skill.name === character.style_skill_name);
		if (styleSkillIndex > 0) {
			// 見つかった特技を配列の先頭に移動
			const styleSkill = character.skills.splice(styleSkillIndex, 1)[0];
			character.skills.unshift(styleSkill);
			styleSkill.isStyleSkill = true;
		}
	}

	character.skills.forEach((skill) => {
		const cell = createSkillCell(skill);
		grid.appendChild(cell);
	});

	return grid;
}
function createSkillCell(skill) {
	const cell = createCellElement(12);

	const skillTable = document.createElement("table");
	cell.appendChild(skillTable);

	const skillTableHead = document.createElement("thead");
	skillTable.appendChild(skillTableHead);
	const skillTableHeadRow = createSkillTitleRow(skill);
	skillTableHead.appendChild(skillTableHeadRow);

	const skillTableBody = document.createElement("tbody");
	skillTable.appendChild(skillTableBody);
	const propertyRow = createPropertyRow(skill);
	skillTableBody.appendChild(propertyRow);
	const functionRow = createSkillFunctionRow(skill);
	skillTableBody.appendChild(functionRow);
	const explainRow = createSkillExplainRow(skill);
	skillTableBody.appendChild(explainRow);

	skill.cell = cell;
	return cell;
}
function createSkillTitleRow(skill) {
	const skillTableHeadRow = document.createElement("tr");
	skillTableHeadRow.classList.add("text-on-accent", "bg-header");
	skillTableHeadRow.style.fontWeight = "600";

	const skillTableHeadRowData = document.createElement("th");
	skillTableHeadRowData.colSpan = 7;
	skillTableHeadRowData.style.padding = "0.2em";
	skillTableHeadRow.appendChild(skillTableHeadRowData);
	if (skill.isCommon) {
		skillTableHeadRowData.classList.add("text-secondary", "bg-surface-alt");
	}
	if (skill.isExtra) {
		skillTableHeadRowData.classList.add("bg-special");
	}
	if (skill.isStyleSkill) {
		skillTableHeadRowData.classList.add("bg-accent-gradient", "text-primary");
		skillTableHeadRowData.style.fontWeight = "700";
		skillTableHeadRowData.style.textShadow = "0 1px 2px rgba(255, 255, 255, 0.5)";
	}
	const skillTableHeadRowTitle = document.createElement("ul");
	skillTableHeadRowTitle.style.margin = 0;
	skillTableHeadRowTitle.style.padding = 0;
	skillTableHeadRowTitle.style.float = "left";
	skillTableHeadRowData.appendChild(skillTableHeadRowTitle);

	const skillTableHeadRowName = document.createElement("li");
	skillTableHeadRowName.textContent = skill.name;
	skillTableHeadRowName.setAttribute("data-skill-id", skill.id);
	skillTableHeadRowName.style.paddingTop = "2px";
	skillTableHeadRowName.style.paddingRight = "1rem";
	skillTableHeadRowName.style.cursor = "pointer";
	skillTableHeadRowName.onclick = (event) => {
		if (navigator.clipboard) {
			try {
				navigator.clipboard.writeText(skill.name);
				showAlert("特技名をコピーしました。", "green");
			} catch (err) {
				console.log(err);
				showAlert("特技名をコピーに失敗しました。", "red");
			}
		}
	};
	skillTableHeadRowTitle.appendChild(skillTableHeadRowName);

	const skillTableHeadRowType = document.createElement("li");
	skillTableHeadRowType.textContent = skill.type;
	skillTableHeadRowType.style.border = "solid 1px #fff";
	skillTableHeadRowType.style.padding = "0 2px";
	skillTableHeadRowType.style.fontSize = "90%";
	skillTableHeadRowType.style.verticalAlign = "middle";
	skillTableHeadRowTitle.appendChild(skillTableHeadRowType);

	skill.tags.forEach((tag) => {
		const skillTableHeadRowtag = document.createElement("li");
		skillTableHeadRowtag.textContent = tag;
		skillTableHeadRowtag.style.border = "solid 2px rgba(255, 255, 255, 0.9)";
		skillTableHeadRowtag.classList.add("bg-surface", "text-secondary");
		skillTableHeadRowtag.style.borderRadius = "3px";
		skillTableHeadRowtag.style.padding = "2px 6px";
		skillTableHeadRowtag.style.fontWeight = "500";
		skillTableHeadRowtag.style.padding = "0 2px";
		skillTableHeadRowtag.style.fontSize = "90%";
		skillTableHeadRowtag.style.verticalAlign = "middle";
		skillTableHeadRowTitle.appendChild(skillTableHeadRowtag);
	});

	const skillTableHeadRowCommands = document.createElement("ul");
	skillTableHeadRowCommands.style.margin = 0;
	skillTableHeadRowCommands.style.padding = 0;
	skillTableHeadRowCommands.style.float = "right";
	skillTableHeadRowData.appendChild(skillTableHeadRowCommands);

	const skillTableHeadRowDeclareCommand = document.createElement("li");
	skillTableHeadRowDeclareCommand.textContent = "宣言";
	skillTableHeadRowDeclareCommand.setAttribute("data-skill-id", skill.id);
	skillTableHeadRowDeclareCommand.classList.add(skill.isCommon ? "commonItem" : skill.isStyleSkill ? "tertiaryItem" : "secondaryItem");
	skillTableHeadRowDeclareCommand.style.cursor = "pointer";
	skillTableHeadRowDeclareCommand.onclick = (event) => {
		if (navigator.clipboard) {
			try {
				navigator.clipboard.writeText(`${skill.timing}:${skill.name}`);
				showAlert("特技宣言をコピーしました。", "green");
			} catch (err) {
				console.log(err);
				showAlert("特技宣言をコピーに失敗しました。", "red");
			}
		}
	};
	skillTableHeadRowCommands.appendChild(skillTableHeadRowDeclareCommand);

	const skillTableHeadRowDetailCommand = document.createElement("li");
	skillTableHeadRowDetailCommand.textContent = "説明";
	skillTableHeadRowDetailCommand.setAttribute("data-skill-id", skill.id);
	skillTableHeadRowDetailCommand.classList.add(skill.isCommon ? "commonItem" : skill.isStyleSkill ? "tertiaryItem" : "secondaryItem");
	skillTableHeadRowDetailCommand.style.cursor = "pointer";
	skillTableHeadRowDetailCommand.onclick = (event) => {
		let tags = "";
		skill.tags.forEach((tag) => {
			tags += `[${tag}]`;
		});
		if (navigator.clipboard) {
			try {
				navigator.clipboard.writeText(`《${skill.name}》 ${tags} SR：${skill.skill_rank}/${skill.skill_max_rank} タイミング：${skill.timing} 判定：${skill.roll} 対象：${skill.target} 射程：${skill.range} コスト：${skill.cost} 制限：${skill.limit} 効果：${skill.function}`);
				showAlert("特技の説明をコピーしました。", "green");
			} catch (err) {
				console.log(err);
				showAlert("特技の説明をコピーに失敗しました。", "red");
			}
		}
	};
	skillTableHeadRowCommands.appendChild(skillTableHeadRowDetailCommand);

	const hasQA = hasElissaQA(skill.name);
	const isDisable = !hasQA ? "Disable" : "";

	const skillTableHeadRowQACommand = document.createElement("li");
	skillTableHeadRowQACommand.textContent = "QA";
	skillTableHeadRowQACommand.setAttribute("data-skill-id", skill.id);
	const qaClass = skill.isCommon ? "commonItem" : skill.isStyleSkill ? "tertiaryItem" : "secondaryItem";
	skillTableHeadRowQACommand.classList.add(qaClass + isDisable);
	skillTableHeadRowQACommand.style.cursor = hasQA ? "pointer" : "default";
	if (hasQA) {
		skillTableHeadRowQACommand.onclick = (event) => {
			openVisualizerDialog(document.getElementById("elissa-qa"));
			document.getElementById("elissa-qa-keyword").value = skill.name;
			searchElissaQABy(skill.name);
		};
	}
	skillTableHeadRowCommands.appendChild(skillTableHeadRowQACommand);
	return skillTableHeadRow;
}
function createPropertyRow(skill) {
	const propertyRow = document.createElement("tr");
	propertyRow.classList.add("text-tertiary");
	propertyRow.style.fontSize = "smaller";

	const SRData = document.createElement("td");
	SRData.textContent = `SR：${skill.skill_rank} / ${skill.skill_max_rank}`;
	propertyRow.appendChild(SRData);
	const TimingData = document.createElement("td");
	TimingData.textContent = `タイミング：${skill.timing}`;
	propertyRow.appendChild(TimingData);
	const rollData = document.createElement("td");
	rollData.textContent = `判定：${skill.roll}`;
	propertyRow.appendChild(rollData);
	const targetData = document.createElement("td");
	targetData.textContent = `対象：${skill.target}`;
	propertyRow.appendChild(targetData);
	const rangeData = document.createElement("td");
	rangeData.textContent = `射程：${skill.range}`;
	propertyRow.appendChild(rangeData);
	const costData = document.createElement("td");
	costData.textContent = `コスト：${skill.cost}`;
	propertyRow.appendChild(costData);
	const limitData = document.createElement("td");
	limitData.textContent = `制限：${skill.limit}`;
	propertyRow.appendChild(limitData);

	return propertyRow;
}
function createSkillFunctionRow(skill) {
	const functionRow = document.createElement("tr");
	functionRow.classList.add("text-tertiary");
	functionRow.style.fontSize = "smaller";

	const functionData = document.createElement("td");
	functionData.colSpan = 7;
	functionData.textContent = `効果：${skill.function}`;
	functionRow.appendChild(functionData);

	return functionRow;
}
function createSkillExplainRow(skill) {
	const explainRow = document.createElement("tr");
	explainRow.classList.add("text-tertiary");
	explainRow.style.fontSize = "smaller";

	const explainData = document.createElement("td");
	explainData.colSpan = 7;
	explainData.textContent = `解説：${skill.explain}`;
	explainRow.appendChild(explainData);

	return explainRow;
}

function createItemPanelGrid(character) {
	const grid = createGridElement();
	grid.id = `item-${character.id}`;

	const equipmentCell = createEquipmentCell(character);
	grid.appendChild(equipmentCell);
	const belongingsCell = createBelongingsCell(character);
	grid.appendChild(belongingsCell);
	return grid;
}
function createEquipmentCell(character) {
	const cell = createCellElement(12);

	const equipmentTable = document.createElement("table");
	cell.appendChild(equipmentTable);

	const equipmentTableHead = document.createElement("thead");
	equipmentTable.appendChild(equipmentTableHead);
	const equipmentTableHeadRow = document.createElement("tr");
	equipmentTableHeadRow.classList.add("bg-header-alt", "text-on-accent");
	equipmentTableHeadRow.style.fontWeight = "600";
	equipmentTableHead.appendChild(equipmentTableHeadRow);

	const equipmentTableHeadRowData = document.createElement("th");
	equipmentTableHeadRowData.colSpan = 7;
	equipmentTableHeadRowData.textContent = "装備スロット";
	equipmentTableHeadRowData.style.padding = "0.2em";
	equipmentTableHeadRow.appendChild(equipmentTableHeadRowData);

	const equipmentTableBody = document.createElement("tbody");
	equipmentTable.appendChild(equipmentTableBody);

	const createEquipmentRow = () => {
		const row = document.createElement("tr");
		row.classList.add("text-tertiary");
		row.style.fontSize = "smaller";
		return row;
	};
	const createEquipmentRowData = (name) => {
		const rowData = document.createElement("th");
		rowData.textContent = name;
		rowData.classList.add("text-on-accent", "bg-secondary");
		rowData.style.borderTop = "1px solid #664933";
		rowData.style.borderBottom = "1px solid #ddd";
		rowData.style.width = "54px";
		rowData.style.padding = "0.2em";
		return rowData;
	};

	const createEquipmentTitleRows = (partName, items) => {
		for (let index = 0; index < items.length; index++) {
			const item = items[index] ? items[index] : { name: "", alias: "", tags: [], prefix_function: "" };
			const itemTitleRow = createEquipmentRow();
			equipmentTableBody.appendChild(itemTitleRow);
			const itemPrefixRow = createEquipmentRow();
			equipmentTableBody.appendChild(itemPrefixRow);
			if (index == 0) {
				const itemRowData = createEquipmentRowData(partName);
				itemRowData.rowSpan = items.length * 2;
				itemTitleRow.appendChild(itemRowData);
			}
			createEquipmentTitleDataList(item).forEach((element) => {
				itemTitleRow.appendChild(element);
			});
			itemPrefixRow.appendChild(createEquipmentPrefixData(item));
		}
	};

	createEquipmentTitleRows("手", [character.hand1, character.hand2]);
	createEquipmentTitleRows("防具", [character.armor]);
	createEquipmentTitleRows("補助装備", [character.support_item1, character.support_item2, character.support_item3]);
	createEquipmentTitleRows("鞄", [character.bag]);

	return cell;
}
function createEquipmentTitleDataList(item) {
	const titleRowData = document.createElement("td");
	titleRowData.colSpan = 5;
	titleRowData.style.padding = "0.2em";
	const priceRowData = document.createElement("td");
	priceRowData.style.padding = "0.2em";
	priceRowData.style.textAlign = "right";

	if (item.name) {
		const itemNameList = document.createElement("ul");
		itemNameList.style.margin = 0;
		itemNameList.style.padding = 0;
		titleRowData.appendChild(itemNameList);

		const itemNameItem = document.createElement("li");
		itemNameItem.textContent = (item.alias != item.name ? `${item.alias}(${item.name})` : item.name) + "　";
		if (item.alias.includes(item.name)) itemNameItem.textContent = item.alias + "　";
		itemNameItem.style.fontWeight = "bold";
		itemNameItem.style.cursor = "pointer";
		itemNameItem.onclick = (event) => {
			if (navigator.clipboard) {
				try {
					navigator.clipboard.writeText(item.alias != "" ? item.alias : item.name);
					showAlert("アイテム名をコピーしました。", "green");
				} catch (err) {
					console.log(err);
					showAlert("アイテム名のコピーに失敗しました。", "red");
				}
			}
		};
		itemNameList.appendChild(itemNameItem);

		const itemRankItem = document.createElement("li");
		itemRankItem.textContent = item.item_rank ? `IR${item.item_rank}` : "";
		itemRankItem.style.fontWeight = "bold";
		itemRankItem.style.padding = "0 2px";
		itemRankItem.style.fontSize = "90%";
		itemRankItem.style.verticalAlign = "middle";
		itemNameList.appendChild(itemRankItem);

		const itemTypeItem = document.createElement("li");
		itemTypeItem.textContent = item.type;
		itemTypeItem.classList.add("text-on-accent", "bg-accent");
		itemTypeItem.style.border = "solid 2px #7a5a3a";
		itemTypeItem.style.borderRadius = "3px";
		itemTypeItem.style.padding = "2px 6px";
		itemTypeItem.style.fontSize = "90%";
		itemTypeItem.style.verticalAlign = "middle";
		itemTypeItem.style.fontWeight = "600";
		itemNameList.appendChild(itemTypeItem);

		item.tags.forEach((tag) => {
			const itemTagItem = document.createElement("li");
			itemTagItem.textContent = tag;
			itemTagItem.style.border = "solid 2px #b0a090";
			itemTagItem.classList.add("bg-surface", "text-secondary");
			itemTagItem.style.borderRadius = "3px";
			itemTagItem.style.padding = "2px 6px";
			itemTagItem.style.fontSize = "90%";
			itemTagItem.style.verticalAlign = "middle";
			itemTagItem.style.fontWeight = "500";
			itemNameList.appendChild(itemTagItem);
		});

		priceRowData.textContent = `価格：${item.price}`;
	} else {
		titleRowData.textContent = "　";
		priceRowData.textContent = "　";
	}
	return [titleRowData, priceRowData];
}
function createEquipmentPrefixData(item) {
	const rowData = document.createElement("td");
	rowData.colSpan = 6;
	if (item.name) {
		rowData.innerHTML = `効果・解説：${item.function ? item.function : "なし"}`;
		if (item.prefix_function) {
			rowData.innerHTML += `<br>${item.prefix_function}`;
		}
	} else {
		rowData.textContent = "　";
	}
	rowData.style.borderBottom = "1px solid #c4b4a4";
	rowData.style.padding = "0.2em";
	return rowData;
}
function createBelongingsCell(character) {
	const cell = createCellElement(12);

	const table = document.createElement("table");
	cell.appendChild(table);

	const tableHead = document.createElement("thead");
	table.appendChild(tableHead);
	const tableHeadRow = document.createElement("tr");
	tableHeadRow.classList.add("bg-header-alt", "text-on-accent");
	tableHeadRow.style.fontWeight = "600";
	tableHead.appendChild(tableHeadRow);

	const tableHeadRowData = document.createElement("th");
	tableHeadRowData.colSpan = 7;
	tableHeadRowData.textContent = "所持品スロット";
	tableHeadRowData.style.padding = "0.2em";
	tableHeadRow.appendChild(tableHeadRowData);

	const tableBody = document.createElement("tbody");
	table.appendChild(tableBody);

	const createRow = () => {
		const row = document.createElement("tr");
		row.classList.add("text-tertiary");
		row.style.fontSize = "smaller";
		return row;
	};
	const createRowData = (name) => {
		const rowData = document.createElement("th");
		rowData.textContent = name;
		rowData.classList.add("text-on-accent", "bg-secondary");
		rowData.style.borderTop = "1px solid #6a4a2a";
		rowData.style.borderBottom = "1px solid #e8e8e0";
		rowData.style.width = "54px";
		rowData.style.padding = "0.2em";
		return rowData;
	};

	const createBelongingsRows = (bagName, belongings) => {
		for (let index = 0; index < belongings.length; index++) {
			const item = belongings[index] ? belongings[index] : { name: "", alias: "", timing: "", roll: "", target: "", range: "", tags: [], prefix_function: "" };
			const itemTitleRow = createRow();
			tableBody.appendChild(itemTitleRow);
			const itemPrefixRow = createRow();
			tableBody.appendChild(itemPrefixRow);
			if (index == 0) {
				const itemRowData = createRowData(bagName);
				itemRowData.rowSpan = belongings.length * 2;
				itemTitleRow.appendChild(itemRowData);
			}
			createBelongingsTitleDataList(item).forEach((element) => {
				itemTitleRow.appendChild(element);
			});
			itemPrefixRow.appendChild(createBelongingsFunctionData(item));
		}
	};
	const initBags = [{ name: "", alias: "", slot_size: 2 }];
	const skillPayload = character.skills.find((skill) => skill.id == 1906);
	if (skillPayload) initBags.push({ name: skillPayload.name, alias: "", slot_size: skillPayload.skill_rank * 4 });
	const skillCardMastery = character.skills.find((skill) => skill.id == 124);
	if (skillCardMastery) initBags.push({ name: skillCardMastery.name, alias: "", slot_size: skillCardMastery.skill_rank * 3 });

	const bags = initBags.concat(
		[character.hand1, character.hand2, character.armor, character.support_item1, character.support_item2, character.support_item3, character.bag].filter((item) => {
			if (item) return item.slot_size > 0;
			return false;
		}),
	);
	for (let index = 0, start = 0; index < bags.length; index++) {
		const bag = bags[index];
		createBelongingsRows(bag.name, character.items.slice(start, start + bag.slot_size));
		start += bag.slot_size;
	}

	return cell;
}
function createBelongingsTitleDataList(item) {
	const titleRowData = document.createElement("td");
	titleRowData.colSpan = 2;
	titleRowData.style.padding = "0.2em";
	const timingData = document.createElement("td");
	timingData.style.padding = "0.2em";
	const targetData = document.createElement("td");
	targetData.style.padding = "0.2em";
	const rangeData = document.createElement("td");
	rangeData.style.padding = "0.2em";
	const priceRowData = document.createElement("td");
	priceRowData.style.padding = "0.2em";
	priceRowData.style.textAlign = "right";

	if (item.name) {
		const itemNameList = document.createElement("ul");
		itemNameList.style.margin = 0;
		itemNameList.style.padding = 0;
		titleRowData.appendChild(itemNameList);

		const itemNameItem = document.createElement("li");
		itemNameItem.textContent = (item.alias != item.name ? `${item.alias}(${item.name})` : item.name) + "　";
		if (item.alias.includes(item.name)) itemNameItem.textContent = item.alias + "　";
		itemNameItem.style.fontWeight = "bold";
		itemNameItem.style.cursor = "pointer";
		itemNameItem.onclick = (event) => {
			if (navigator.clipboard) {
				try {
					navigator.clipboard.writeText(item.alias != "" ? item.alias : item.name);
					showAlert("アイテム名をコピーしました。", "green");
				} catch (err) {
					console.log(err);
					showAlert("アイテム名のコピーに失敗しました。", "red");
				}
			}
		};
		itemNameList.appendChild(itemNameItem);

		const itemRankItem = document.createElement("li");
		itemRankItem.textContent = item.item_rank ? `IR${item.item_rank}` : "";
		itemRankItem.style.fontWeight = "bold";
		itemRankItem.style.padding = "0 2px";
		itemRankItem.style.fontSize = "90%";
		itemRankItem.style.verticalAlign = "middle";
		itemNameList.appendChild(itemRankItem);

		const itemTypeItem = document.createElement("li");
		itemTypeItem.textContent = item.type;
		itemTypeItem.classList.add("text-on-accent", "bg-accent");
		itemTypeItem.style.border = "solid 2px #7a5a3a";
		itemTypeItem.style.borderRadius = "3px";
		itemTypeItem.style.padding = "2px 6px";
		itemTypeItem.style.fontSize = "90%";
		itemTypeItem.style.verticalAlign = "middle";
		itemTypeItem.style.fontWeight = "600";
		itemNameList.appendChild(itemTypeItem);

		item.tags.forEach((tag) => {
			const itemTagItem = document.createElement("li");
			itemTagItem.textContent = tag;
			itemTagItem.style.border = "solid 2px #b0a090";
			itemTagItem.classList.add("bg-surface", "text-secondary");
			itemTagItem.style.borderRadius = "3px";
			itemTagItem.style.padding = "2px 6px";
			itemTagItem.style.fontSize = "90%";
			itemTagItem.style.verticalAlign = "middle";
			itemTagItem.style.fontWeight = "500";
			itemNameList.appendChild(itemTagItem);
		});

		timingData.textContent = `タイミング：${item.timing}`;
		targetData.textContent = `対象：${item.target}`;
		rangeData.textContent = `射程：${item.range}`;
		priceRowData.textContent = `価格：${item.price}`;
	} else {
		titleRowData.textContent = "　";
		timingData.textContent = "　";
		targetData.textContent = "　";
		rangeData.textContent = "　";
		priceRowData.textContent = "　";
	}
	return [titleRowData, timingData, targetData, rangeData, priceRowData];
}
function createBelongingsFunctionData(belongings) {
	const rowData = document.createElement("td");
	rowData.colSpan = 6;
	if (belongings.name) {
		rowData.textContent = `効果：${belongings.function ? belongings.function : "なし"}`;
	} else {
		rowData.textContent = "　";
	}
	rowData.style.borderBottom = "1px solid #c4b4a4";
	rowData.style.padding = "0.2em";
	return rowData;
}

function createOtherPanelGrid(character) {
	const grid = createGridElement();
	grid.id = `other-${character.id}`;

	const remarksCell = createRemarksCell(character);
	grid.appendChild(remarksCell);
	const guidingCreedCell = createGuidingCreedCell(character);
	grid.appendChild(guidingCreedCell);
	const connectionAndUnionCreedCell = createConnectionAndUnionCell(character);
	grid.appendChild(connectionAndUnionCreedCell);

	return grid;
}
function createRemarksCell(character) {
	const cell = createCellElement(12);

	const table = document.createElement("table");
	cell.appendChild(table);

	const tableHead = document.createElement("thead");
	table.appendChild(tableHead);
	const tableHeadRow = document.createElement("tr");
	tableHeadRow.classList.add("text-on-accent", "bg-header-alt");
	tableHeadRow.style.fontWeight = "600";
	tableHead.appendChild(tableHeadRow);
	const tableHeadRowData = document.createElement("th");
	tableHeadRowData.textContent = "概要";
	tableHeadRowData.style.padding = "0.2em";
	tableHeadRow.appendChild(tableHeadRowData);

	const tableBody = document.createElement("tbody");
	table.appendChild(tableBody);
	const detailRow = document.createElement("tr");
	detailRow.classList.add("text-tertiary");
	tableBody.appendChild(detailRow);
	const detailRowData = document.createElement("td");
	detailRowData.innerHTML = character.remarks ? character.remarks.replaceAll("\n", "<br>") : "";
	detailRow.appendChild(detailRowData);

	return cell;
}
function createGuidingCreedCell(character) {
	const cell = createCellElement(12);

	const table = document.createElement("table");
	cell.appendChild(table);

	const tableHead = document.createElement("thead");
	table.appendChild(tableHead);
	const tableHeadRow = createGuidingCreedTitleRow(character);
	tableHead.appendChild(tableHeadRow);

	const tableBody = document.createElement("tbody");
	table.appendChild(tableBody);
	const propertyRow = createGuidingCreedPropertyRow(character);
	tableBody.appendChild(propertyRow);
	const detailRow = createGuidingCreedDetailRow(character);
	tableBody.appendChild(detailRow);

	return cell;
}
function createGuidingCreedTitleRow(character) {
	const row = document.createElement("tr");
	row.classList.add("text-on-accent", "bg-header-alt");
	row.style.fontWeight = "600";

	const rowData = document.createElement("th");
	rowData.textContent = "ガイディングクリード";
	rowData.colSpan = 3;
	rowData.style.padding = "0.2em";
	row.appendChild(rowData);

	return row;
}
function createGuidingCreedPropertyRow(character) {
	const row = document.createElement("tr");
	row.classList.add("text-tertiary");

	const nameData = document.createElement("td");
	nameData.textContent = `クリード名：${character.creed_name}`;
	row.appendChild(nameData);
	const creedData = document.createElement("td");
	creedData.textContent = `信念：${character.creed}`;
	row.appendChild(creedData);
	const tagData = document.createElement("td");
	tagData.textContent = `人物タグ：${character.creed_tag}`;
	row.appendChild(tagData);

	return row;
}
function createGuidingCreedDetailRow(character) {
	const row = document.createElement("tr");
	row.classList.add("text-tertiary");

	const nameData = document.createElement("td");
	nameData.textContent = `説明：${character.creed_detail}`;
	nameData.colSpan = 3;
	row.appendChild(nameData);

	return row;
}
function createConnectionAndUnionCell(character) {
	const cell = createCellElement(12);

	const table = document.createElement("table");
	cell.appendChild(table);

	const tableHead = document.createElement("thead");
	table.appendChild(tableHead);
	const tableHeadRow = createConnectionAndUnionTitleRow(character);
	tableHead.appendChild(tableHeadRow);

	const tableBody = document.createElement("tbody");
	table.appendChild(tableBody);
	character.connections.forEach((connection) => {
		const row = createConnectionRow(connection);
		tableBody.appendChild(row);
	});
	character.unions.forEach((union) => {
		const row = createUnionRow(union);
		tableBody.appendChild(row);
	});
	return cell;
}
function createConnectionAndUnionTitleRow(character) {
	const row = document.createElement("tr");
	row.classList.add("text-on-accent", "bg-header-alt");
	row.style.fontWeight = "600";

	const rowData = document.createElement("th");
	rowData.textContent = "コネクション・ユニオン";
	rowData.colSpan = 3;
	rowData.style.padding = "0.2em";
	row.appendChild(rowData);

	return row;
}
function createConnectionRow(connection) {
	const row = document.createElement("tr");
	row.classList.add("text-tertiary");
	row.style.fontSize = "smaller";

	const nameData = document.createElement("td");
	nameData.textContent = connection.name;
	row.appendChild(nameData);
	const tagData = document.createElement("td");
	tagData.textContent = `タグ：${Array.from(connection.tags, (tag) => `[${tag}]`).join()}`;
	row.appendChild(tagData);
	const detailData = document.createElement("td");
	detailData.textContent = `関係：${connection.detail}`;
	detailData.style.width = "8rem";
	row.appendChild(detailData);

	return row;
}
function createUnionRow(union) {
	const row = document.createElement("tr");
	row.classList.add("text-tertiary");
	row.style.fontSize = "smaller";

	const nameData = document.createElement("td");
	nameData.textContent = union.name;
	row.appendChild(nameData);
	const tagData = document.createElement("td");
	tagData.textContent = `タグ：${Array.from(union.tags, (tag) => `[${tag}]`).join()}`;
	row.appendChild(tagData);
	const detailData = document.createElement("td");
	detailData.textContent = `備考：${union.detail}`;
	detailData.style.width = "8rem";
	row.appendChild(detailData);

	return row;
}

function createGridElement() {
	const grid = document.createElement("div");
	grid.className = "grid-x grid-padding-x";
	return grid;
}
function createCellElement(size) {
	const cell = document.createElement("div");
	if (size) {
		cell.className = `large-${size} medium-${size} small-${size} cell`;
	} else {
		cell.className = `cell`;
	}
	return cell;
}
function createButton() {
	const button = document.createElement("button");
	button.className = "button";
	return button;
}
function createCcfoliaButton(character) {
	const button = document.createElement("a");
	button.className = "success button";
	button.classList.add("tiny");
	button.href = "javascript:void(0);";
	button.setAttribute("onclick", `ExportCcforia(${character.id});`);
	button.innerHTML = `CCFOLIA`;
	button.style.float = "right";
	button.classList.add("text-on-accent");
	button.style.fontWeight = "bold";
	button.style.margin = "8.5em 0.25em 0 0";
	return button;
}
function createLHRPGButton(character) {
	const button = document.createElement("a");
	button.className = "button";
	button.classList.add("tiny");
	button.href = "https://lhrpg.com/lhz/pc?id=" + character.id;
	button.target = "_blank";
	button.innerHTML = `冒険者窓口`;
	button.style.float = "right";
	button.classList.add("text-on-accent");
	button.style.fontWeight = "bold";
	button.style.margin = "8.5em 0.25em 0 0";
	return button;
}
function createSecondaryButton() {
	const button = document.createElement("a");
	button.className = "secondary button";
	return button;
}
function createAlertButton() {
	const button = document.createElement("a");
	button.className = "alert button";
	return button;
}
function createCloseButton() {
	const button = document.createElement("button");
	button.className = "close-button";
	button.type = "button";
	button.innerHTML = "<span>&times;</span>";
	return button;
}
async function wait(timeout) {
	return new Promise((resolve) => setTimeout(resolve, timeout));
}
async function showAlert(content, color = "green") {
	const alertArea = document.getElementById("alert");
	const card = document.createElement("div");
	card.className = "card alert";
	card.classList.add("bg-cream");
	card.style.margin = "5px";
	card.style.borderRadius = "8px";
	card.style.border = "2px solid #d4c4b4";
	card.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.1)";
	card.style.opacity = 0;
	card.style.transform = `translate(300px, 0)`;
	card.style.width = "300px";
	const cardSection = document.createElement("div");
	cardSection.name = "card-section";
	const contentParagraph = document.createElement("p");
	contentParagraph.style.fontSize = "small";
	contentParagraph.innerHTML = content;
	const bar = document.createElement("div");
	bar.style.backgroundColor = color;
	bar.style.width = "100%";
	bar.style.height = "5px";
	alertArea.appendChild(card);
	card.appendChild(cardSection);
	cardSection.appendChild(contentParagraph);
	card.appendChild(bar);
	for (let frame = 0; frame < 90; frame++) {
		await wait(30);
		if (frame <= 5) {
			const rate = Math.sin((Math.PI * frame) / 10);
			card.style.transform = `translate(${(1 - rate) * 300}px, 0)`;
			card.style.opacity = rate;
		} else if (frame > 85) {
			const rate = Math.sin((Math.PI * (frame - 85)) / 10);
			card.style.opacity = 1 - rate;
		} else {
			const rate = 100 * (1 - (frame - 5) / 80);
			bar.style.width = `${Math.round(rate)}%`;
		}
	}
	card.remove();
}

function ExportCcforia(id) {
	createCcforiaJson(getCurrentCharacter(id));
}
function createCcforiaJson(character) {
	const ccforia = new Ccforia();
	ccforia.setName(character.name);
	let tags = "";
	character.tags.forEach((tag) => {
		tags += `[${tag}]`;
	});
	ccforia.setMemo(
		`PL:${character.player_name}\n防御:物理${character.physical_defense}/魔法${character.magic_defense}\nSTR${character.str_value}/DEX${character.dex_value}/POW${character.pow_value}/INT${character.int_value}\nLv:${character.level} タグ:${tags}\nマジックアイテムのグレード数合計:${character.totalMagicGrade}\n所持品の価格合計:${character.totalPrice}`,
	);
	ccforia.setInitiative(character.action);
	ccforia.setExternalUrl(character.sheet_url);

	ccforia.appendStatus("HP", character.max_hitpoint, character.max_hitpoint);
	ccforia.appendStatus("因果力", character.effect, character.effect);
	ccforia.appendStatus("障壁", 0, 0);
	ccforia.appendStatus("再生", 0, 0);
	ccforia.appendStatus("ヘイト", 0, 0);
	ccforia.appendStatus("疲労", 0, 0);

	ccforia.setCommands(createChatpalette(character));

	if (navigator.clipboard) {
		try {
			navigator.clipboard.writeText(ccforia.getJson());
			showAlert("クリップボードにコピーしました。<br>ココフォリアにペーストすることでデータを取り込めます。", "green");
		} catch (err) {
			console.log(err);
			showAlert("クリップボードのコピーに失敗しました。", "red");
		}
	}
}
function createChatpalette(character) {
	const replaceParameter = (text, skill, tags) => {
		return text
			.replace("${CR}", character.character_rank)
			.replace("${MOTION-DICE}", character.ability.motion.dice)
			.replace("${MOTION-MOD}", character.ability.motion.mod)
			.replace("${DURABILITY-DICE}", character.ability.durability.dice)
			.replace("${DURABILITY-MOD}", character.ability.durability.mod)
			.replace("${DISMANTLE-DICE}", character.ability.dismantle.dice)
			.replace("${DISMANTLE-MOD}", character.ability.dismantle.mod)
			.replace("${OPERATE-DICE}", character.ability.operate.dice)
			.replace("${OPERATE-MOD}", character.ability.operate.mod)
			.replace("${SENSE-DICE}", character.ability.sense.dice)
			.replace("${SENSE-MOD}", character.ability.sense.mod)
			.replace("${NEGOTIATE-DICE}", character.ability.negotiate.dice)
			.replace("${NEGOTIATE-MOD}", character.ability.negotiate.mod)
			.replace("${KNOWLEDGE-DICE}", character.ability.knowledge.dice)
			.replace("${KNOWLEDGE-MOD}", character.ability.knowledge.mod)
			.replace("${ANALYZE-DICE}", character.ability.analyze.dice)
			.replace("${ANALYZE-MOD}", character.ability.analyze.mod)
			.replace("${HIT-DICE}", character.ability.hit.dice)
			.replace("${HIT-MOD}", character.ability.hit.mod)
			.replace("${AVOID-DICE}", character.ability.avoid.dice)
			.replace("${AVOID-MOD}", character.ability.avoid.mod)
			.replace("${RESIST-DICE}", character.ability.resist.dice)
			.replace("${RESIST-MOD}", character.ability.resist.mod)
			.replace("${NAME}", skill.name)
			.replace("${TAGS}", tags)
			.replace("${SR}", skill.skill_rank)
			.replace("${MSR}", skill.skill_max_rank)
			.replace("${TIMING}", skill.timing)
			.replace("${ROLL}", skill.roll)
			.replace("${TARGET}", skill.target)
			.replace("${RANGE}", skill.range)
			.replace("${COST}", skill.cost)
			.replace("${LIMIT}", skill.limit)
			.replace("${W1PD}", character.hand1 ? character.hand1.physical_defense : 0)
			.replace("${W2PD}", character.hand2 ? character.hand2.physical_defense : 0)
			.replace("${FUNCTION}", skill.function);
	};
	const chatpalettes = [];
	if (_config.ccforiaOutput.isAbility) {
		chatpalettes.push("### ■能力値判定");
		chatpalettes.push(`${character.ability.hit.dice}LH+${character.ability.hit.mod}>=0 命中`);
		chatpalettes.push(`${character.ability.avoid.dice}LH+${character.ability.avoid.mod}>=0 回避`);
		chatpalettes.push(`${character.ability.avoid.dice}LH+${character.ability.avoid.mod}+2>=0 回避(ヘイトアンダー)`);
		chatpalettes.push(`${character.ability.resist.dice}LH+${character.ability.resist.mod}>=0 抵抗`);
		chatpalettes.push(`${character.ability.resist.dice}LH+${character.ability.resist.mod}+2>=0 抵抗(ヘイトアンダー)`);
		chatpalettes.push(`${character.ability.motion.dice}LH+${character.ability.motion.mod}>=0 運動`);
		chatpalettes.push(`${character.ability.durability.dice}LH+${character.ability.durability.mod}>=0 耐久`);
		chatpalettes.push(`${character.ability.dismantle.dice}LH+${character.ability.dismantle.mod}>=0 解除`);
		chatpalettes.push(`${character.ability.operate.dice}LH+${character.ability.operate.mod}>=0 操作`);
		chatpalettes.push(`${character.ability.sense.dice}LH+${character.ability.sense.mod}>=0 知覚`);
		chatpalettes.push(`${character.ability.negotiate.dice}LH+${character.ability.negotiate.mod}>=0 交渉`);
		chatpalettes.push(`${character.ability.knowledge.dice}LH+${character.ability.knowledge.mod}>=0 知識`);
		chatpalettes.push(`${character.ability.analyze.dice}LH+${character.ability.analyze.mod}>=0 解析`);
	}

	if (_config.ccforiaOutput.isCalcDamege) {
		chatpalettes.push("### ■被ダメ計算");
		chatpalettes.push("C(0-{物理防御力}-0) 被ダメージ=物理ダメージ-物防-軽減");
		chatpalettes.push("C(0-{魔法防御力}-0) 被ダメージ=魔法ダメージ-魔防-軽減");
		chatpalettes.push("C(({HP}+{障壁})-0-{ヘイト}*0-0) 残HP＝(HP+障壁)-ダメージ-ヘイトダメージ-その他");
		chatpalettes.push("C(0-{HP}) 残障壁=残HP-HP");
	}
	if (_config.ccforiaOutput.isSkill) {
		chatpalettes.push("### ■特技");
		const createSkillChatpalette = (skill) => {
			let tags = "";
			skill.tags.forEach((tag) => {
				tags += `[${tag}]`;
			});
			_master.chatpaletteTypes.forEach((typeCandidate) => {
				getSkillChatpalettes(skill)
					.filter((chatpalette) => chatpalette.type == typeCandidate.value)
					.forEach((chatpalette) => {
						if (isFulfillConditions(character, skill, chatpalette.condition)) {
							chatpalettes.push(replaceParameter(chatpalette.text, skill, tags));
						}
					});
			});
		};
		if (_config.ccforiaOutput.skillSort.byTiming) {
			_config.ccforiaOutput.skillSort.timingOrder.forEach((timing) => {
				let targetSkills = character.skills.filter((x) => x.timing == timing);
				if (_config.ccforiaOutput.skillSort.isCommonToButtom) {
					targetSkills = targetSkills.filter((x) => !x.isCommon);
				}
				if (targetSkills.length > 0) {
					chatpalettes.push(`○${timing}`);
					targetSkills.forEach(createSkillChatpalette);
				}
			});

			if (_config.ccforiaOutput.skillSort.isCommonToButtom) {
				chatpalettes.push(`○基本動作`);
				character.skills.filter((x) => x.isCommon).forEach(createSkillChatpalette);
			}
		} else {
			character.skills.forEach(createSkillChatpalette);
		}
	}
	if (_config.ccforiaOutput.isEquipment) {
		chatpalettes.push("### ■装備アイテム");
		const equipments = [character.hand1, character.hand2, character.armor, character.support_item1, character.support_item2, character.support_item3, character.bag].filter((x) => x);
		equipments.forEach((equipment) => {
			let chatpalette = "";
			if (equipment.alias.includes(equipment.name)) {
				chatpalette += `《${equipment.alias}》`;
			} else {
				chatpalette += `《${equipment.alias != equipment.name ? `${equipment.alias}(${equipment.name})` : equipment.name}》`;
			}
			chatpalette += `効果・解説：${equipment.function}`;
			if (equipment.prefix_function) chatpalette += `プレフィックスド効果：${equipment.prefix_function}`;
			chatpalettes.push(chatpalette);
		});
	}
	if (_config.ccforiaOutput.isBelongings) {
		chatpalettes.push("### ■所持アイテム");
		character.items
			.filter((x) => x)
			.forEach((item) => {
				let chatpalette = "";
				let tags = "";
				item.tags.forEach((tag) => {
					tags += `[${tag}]`;
				});
				chatpalette += `《${item.alias != item.name ? `${item.alias}(${item.name})` : item.name}》`;
				chatpalette += `${tags} タイミング：${item.timing} 対象：${item.target} 射程：${item.range} 効果・解説：${item.function}`;
				if (item.prefix_function) chatpalette += `プレフィックスド効果：${item.prefix_function}》`;
				chatpalettes.push(chatpalette.replace("\n", ""));
			});
	}
	if (_config.ccforiaOutput.isConsumableChart) {
		chatpalettes.push("### ■消耗表");
		chatpalettes.push("PCT{CR}+0 体力消耗表");
		chatpalettes.push("ECT{CR}+0 気力消耗表");
		chatpalettes.push("GCT{CR}+0 物品消耗表");
		chatpalettes.push("CCT{CR}+0 金銭消耗表");
	}
	if (_config.ccforiaOutput.isTreasureChart) {
		chatpalettes.push("### ■財宝表");
		chatpalettes.push("CTRS{CR}+0 金銭財宝表");
		chatpalettes.push("MTRS{CR}+0 魔法素材財宝表");
		chatpalettes.push("ITRS{CR}+0 換金アイテム財宝表");
	}
	if (_config.ccforiaOutput.isOtherChart) {
		chatpalettes.push("### ■その他");
		chatpalettes.push("HTRS{CR}+0 ヒロイン財宝表");
		chatpalettes.push("GTRS{CR}+0 ゴブリン財宝表");
		chatpalettes.push("ESTL{CR}+0 イースタル探索表");
		chatpalettes.push("ESCT{CR}+0 ロデ研は爆発だ！");
		chatpalettes.push("CSCT{CR}+0 アルヴの呪いじゃ！");
		chatpalettes.push("IAT{CR}+0 ロデ研の新発明ランダム決定表");
		chatpalettes.push("PTAG パーソナリティタグ表");
		chatpalettes.push("KOYU 交友表");
		chatpalettes.push("HLOC 攻撃命中箇所ランダム決定表");
		chatpalettes.push("PCNM PC名ランダム決定表");
		chatpalettes.push("TIAS アキバの街で遭遇するトラブルランダム決定表");
		chatpalettes.push("ABDC 廃棄児ランダム決定表");
	}

	chatpalettes.push("### ■ステータス");
	chatpalettes.push(`//CR=${character.character_rank}`);
	chatpalettes.push(`//STR=${character.str_value}`);
	chatpalettes.push(`//STR基本値=${character.str_basic_value}`);
	chatpalettes.push(`//DEX=${character.dex_value}`);
	chatpalettes.push(`//DEX基本値=${character.dex_basic_value}`);
	chatpalettes.push(`//POW=${character.pow_value}`);
	chatpalettes.push(`//POW基本値=${character.pow_basic_value}`);
	chatpalettes.push(`//INT=${character.int_value}`);
	chatpalettes.push(`//INT基本値=${character.int_basic_value}`);
	chatpalettes.push(`//攻撃力=${character.physical_attack}`);
	chatpalettes.push(`//魔力=${character.magic_attack}`);
	chatpalettes.push(`//回復力=${character.heal_power}`);
	chatpalettes.push(`//武器の射程Sq=${character.range}`);
	chatpalettes.push(`//物理防御力=${character.physical_defense}`);
	chatpalettes.push(`//魔法防御力=${character.magic_defense}`);
	chatpalettes.push(`//行動力=${character.action}`);
	chatpalettes.push(`//移動力=${character.move}`);
	chatpalettes.push(`//最大HP=${character.max_hitpoint}`);
	chatpalettes.push(`//初期因果力=${character.effect}`);
	chatpalettes.push(`//空きスロット数=${character.items.filter((item) => item == null).length}`);
	return chatpalettes.join("\n");
}
function isFulfillConditions(character, skill, condition) {
	try {
		if (condition) return eval(condition);
	} catch (error) {
		console.log(condition);
		console.log(error);
		return true;
	}
	return true;
}

function searchElissaQA() {
	const keywordInput = document.getElementById("elissa-qa-keyword");
	searchElissaQABy(keywordInput.value.trim());
}
function renderElissaQAStatus(text = "") {
	const status = document.getElementById("elissa-qa-status");
	status.classList.toggle("error", elissaQAState === "error");
	status.textContent = text || (elissaQAState === "error" ? "QAを読み込めませんでした。接続状況を確認して再読み込みしてください。"
		: elissaQAState === "loading" ? "QAを読み込んでいます。"
		: `キーワードを入力してください。（${elissaQA.length}件のQA）`);
	document.getElementById("elissa-qa-retry").hidden = elissaQAState !== "error";
}

function searchElissaQABy(keyword, limit = 20) {
	const resultArea = document.getElementById("elissa-qa-search-result");
	elissaQASearch = keyword.trim();
	elissaQALimit = limit;
	resultArea.replaceChildren();
	document.getElementById("elissa-qa-more").hidden = true;
	if (elissaQAState !== "ready") {
		renderElissaQAStatus();
		return;
	}
	if (!elissaQASearch) {
		renderElissaQAStatus();
		return;
	}
	const results = ElissaQA.search(elissaQA, elissaQASearch);
	renderElissaQAStatus(results.length ? `${results.length}件のQAが見つかりました。` : "一致するQAはありません。別のキーワードでお試しください。");
	document.getElementById("elissa-qa-more").hidden = results.length <= limit;
	results.slice(0, limit).forEach((result) => {
		const callout = document.createElement("div");
		callout.classList.add("callout");
		resultArea.appendChild(callout);

		const questionParagraph = document.createElement("p");
		questionParagraph.classList.add("question");
		questionParagraph.textContent = result.question;
		callout.appendChild(questionParagraph);

		ElissaQA.answers(result).forEach((a) => {
			const answerParagraph = document.createElement("p");
			answerParagraph.textContent = a;
			answerParagraph.classList.add("answer");
			callout.appendChild(answerParagraph);
		});
	});
}
function hasElissaQA(singleKeyword) {
	return Boolean(singleKeyword && elissaQA.some((qa) => ElissaQA.matches(qa, singleKeyword)));
}

function appendHistory(character) {
	const histories = _localStorage.Read("character-loadHistory");
	const getDate = () => {
		const date = new Date();
		const year = date.getFullYear();
		const month = (date.getMonth() + 1).toString().padStart(2, "0");
		const day = date.getDate().toString().padStart(2, "0");
		const hour = date.getHours().toString().padStart(2, "0");
		const minute = date.getMinutes().toString().padStart(2, "0");
		const second = date.getSeconds().toString().padStart(2, "0");
		return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
	};
	const historyData = new Object();
	historyData.id = character.id;
	historyData.characterName = character.name;
	historyData.playerName = character.player_name;
	historyData.tags = Array.from(character.tags, (tag) => `[${tag}]`).join();
	historyData.url = character.sheet_url;
	historyData.date = getDate();
	histories[character.id] = historyData;

	const historyValues = Object.values(histories).sort((x, y) => (x.date > y.date ? -1 : 1));
	const deleteTargets = historyValues.slice(50, historyValues.length);
	deleteTargets.forEach((deleteTarget) => {
		delete histories[deleteTarget.id];
	});

	_localStorage.Write("character-loadHistory", histories);
}
async function refreshHistoryTable() {
	const historyTable = document.getElementById("history-table");
	if (historyTable) historyTable.remove();

	const panel = document.getElementById("history");
	const cell = createCellElement(12);

	const table = document.createElement("table");
	table.id = "history-table";
	cell.appendChild(table);

	const tableHead = document.createElement("thead");
	table.appendChild(tableHead);
	const tableHeadRow = createHistoryTitleRow();
	tableHead.appendChild(tableHeadRow);

	const tableBody = document.createElement("tbody");
	table.appendChild(tableBody);

	const histories = _localStorage.Read("character-loadHistory");
	Object.values(histories)
		.sort((x, y) => (x.date > y.date ? -1 : 1))
		.forEach((historyData) => {
			const row = createHistoryRow(historyData);
			tableBody.appendChild(row);
		});

	panel.appendChild(cell);
}
function createHistoryTitleRow() {
	const row = document.createElement("tr");
	row.classList.add("text-cream", "bg-gradient-medium-brown");
	row.style.fontWeight = "600";

	const characterNameRowData = document.createElement("th");
	characterNameRowData.textContent = "PC名";
	characterNameRowData.style.padding = "0.2em";
	row.appendChild(characterNameRowData);

	const characterNamerowData = document.createElement("th");
	characterNamerowData.textContent = "PL名";
	characterNamerowData.style.padding = "0.2em";
	row.appendChild(characterNamerowData);

	const tagsRowData = document.createElement("th");
	tagsRowData.textContent = "人物タグ";
	tagsRowData.style.padding = "0.2em";
	row.appendChild(tagsRowData);

	const dateRowData = document.createElement("th");
	dateRowData.textContent = "日付";
	dateRowData.style.padding = "0.2em";
	row.appendChild(dateRowData);

	return row;
}
function createHistoryRow(historyData) {
	const row = document.createElement("tr");
	row.classList.add("text-brown-medium");

	const characterNameRowData = document.createElement("td");
	characterNameRowData.style.padding = "0.2em";
	row.appendChild(characterNameRowData);
	const characterNameLink = document.createElement("a");
	characterNameLink.textContent = historyData.characterName;
	characterNameLink.setAttribute("data-href", historyData.url);
	characterNameLink.addEventListener("click", (event) => {
		const url = event.target.getAttribute("data-href");
		loadCharactorFrom(url);
		document.getElementById("history").getElementsByClassName("close-button")[0].click();
	});
	characterNameRowData.appendChild(characterNameLink);

	const characterNamerowData = document.createElement("td");
	characterNamerowData.textContent = historyData.playerName;
	characterNamerowData.style.padding = "0.2em";
	row.appendChild(characterNamerowData);

	const tagsRowData = document.createElement("td");
	tagsRowData.textContent = historyData.tags;
	tagsRowData.style.padding = "0.2em";
	row.appendChild(tagsRowData);

	const dateRowData = document.createElement("td");
	dateRowData.textContent = historyData.date;
	dateRowData.style.padding = "0.2em";
	row.appendChild(dateRowData);

	return row;
}

function createBackup() {
	const data = localStorage;

	const blob = new Blob([JSON.stringify(data)], { type: "text/plain" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	document.body.appendChild(a);
	a.download = "SheetVisualizer-for-LHRPG.json";
	a.href = url;
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}
function restreBackup() {
	const input = document.createElement("input");
	input.type = "file";
	input.accept = ".json";
	input.addEventListener("change", (event) => {
		const file = event.target.files[0];
		const reader = new FileReader();

		reader.onload = function (event) {
			const ls = JSON.parse(event.target.result);
			console.log(ls);
			Object.keys(ls).forEach((key) => {
				localStorage[key] = ls[key];
			});
			window.location.reload();
		};
		reader.readAsText(file);
	});
	input.click();
	input.remove();
}
