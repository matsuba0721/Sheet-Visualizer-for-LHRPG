import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const html = readFileSync(new URL("./rare-material-table-viewer.html", import.meta.url), "utf8");
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

function createViewer(clipboard) {
	const elements = new Map();
	function createElement() {
		return {
			style: {},
			children: [],
			attributes: {},
			appendChild(child) {
				this.children.push(child);
			},
			append(...children) {
				this.children.push(...children);
			},
			setAttribute(name, value) {
				this.attributes[name] = value;
			},
			addEventListener(type, handler) {
				this[type] = handler;
			},
		};
	}
	const document = {
		createElement,
		getElementById(id) {
			if (!elements.has(id)) {
				elements.set(id, createElement());
			}
			return elements.get(id);
		},
	};
	const context = vm.createContext({
		document,
		navigator: { clipboard },
		fetch: () => new Promise(() => {}),
		console: { error() {} },
	});
	vm.runInContext(script, context);
	return { context, elements };
}

test("アイテムの別名、タグ、効果とプレフィックスド効果をテキスト化する", () => {
	const { context } = createViewer();
	context.item = {
		name: "焼きそばパン",
		alias: "フレンチトースト（焼きそばパン）",
		tags: ["食料", "消耗品", "準備"],
		timing: "メジャー",
		target: "自身",
		range: "至近",
		function: "効果。\n解説。\r\n続き。",
		prefix_function: "追加効果。\n続き。",
	};
	assert.equal(
		vm.runInContext("itemText(item)", context),
		"《フレンチトースト（焼きそばパン）(焼きそばパン)》[食料][消耗品][準備] タイミング：メジャー 対象：自身 射程：至近 効果・解説：効果。解説。続き。プレフィックスド効果：追加効果。続き。》",
	);
	context.item = { name: "装備", alias: "装備", tags: [], function: "効果" };
	assert.equal(
		vm.runInContext("itemText(item)", context),
		"《装備》 タイミング：－ 対象：－ 射程：－ 効果・解説：効果",
	);
});

test("一覧の各アイテムからコピーし、成功と失敗を通知する", async () => {
	let copied;
	const { context, elements } = createViewer({
		async writeText(text) {
			copied = text;
		},
	});
	vm.runInContext(`
		state.tableData = { items: [{}], spec: "", rank_range: "" };
		state.filtered = [{ rank: 1, dice: 2, roll: 3, core_material: "素材" }];
		state.materialMap.set("素材", { craftable: [
			{ name: "装備", tags: ["腕部"], function: "効果" },
			{ name: "食料", tags: ["消耗品"], function: "別の効果" }
		] });
		renderRows();
	`, context);
	const itemsCell = elements.get("rows").children[0].children[5];
	const [list, status] = itemsCell.children;
	const [first, second] = list.children;
	assert.equal(first.children[1].attributes["aria-label"], "装備のテキストをコピー");
	await second.children[1].click();
	assert.equal(copied, "《食料》[消耗品] タイミング：－ 対象：－ 射程：－ 効果・解説：別の効果");
	assert.equal(status.textContent, "食料をコピーしました。");
	first.children[0].click();
	assert.equal(elements.get("dialogTitle").textContent, "装備");
	assert.equal(elements.get("overlay").style.display, "flex");
	assert.doesNotMatch(elements.get("dialogBody").innerHTML, /copyItem/);

	context.navigator.clipboard.writeText = async () => {
		throw new Error("denied");
	};
	await first.children[1].click();
	assert.match(status.textContent, /失敗/);
	context.navigator.clipboard = undefined;
	await first.children[1].click();
	assert.match(status.textContent, /失敗/);
});
