import test from "node:test";
import assert from "node:assert/strict";
import { appropriateItem, cartAdd, cartQuantity, cartTotal, compatible, craft, craftEntries, effectExpiry, filterEffects, filterItems, filterSkills, generalItem, itemCopyText, itemJobs, itemRows, itemStats, magicGrade, matchesJob, matchesText, namedItem, orderedSkillTags, prefixedItem, rangeCategory, skillCopyText, sortItems, storageRestriction, targetCategory } from "./rules.js";

const item = { id: 1, name: "セイバー", alias: "サーベル", type: "武器", item_rank: 1, price: 70, tags: ["片手", "剣"], function: "軽い剣", recipe: "鉄" };
const effect = { id: 110, name: "気合の", rank: 1, required_tag: "", allow_tags: ["剣", "刀"], function: "攻撃力を上げる" };

test("search handles Japanese and full-width text and skill filters", () => {
  assert.equal(matchesText("ダメージと回復", "ダメージ　回復"), true);
  assert.equal(matchesText("ＡＢＣ", "abc"), true);
  const skills = [{ name: "攻撃", type: "戦闘", job_type: "共通特技", timing: "常時", function: "ダメージ", tags: ["訓練"] }, { name: "回復", type: "一般", function: "回復" }];
  assert.deepEqual(filterSkills(skills, { type: "戦闘", tag: "訓練" }), [skills[0]]);
  assert.deepEqual(filterSkills(skills, { effect: "不明 回復" }), [skills[1]]);
});

test("multi-select groups combine with OR inside and AND across groups", () => {
  const skills = [
    { name: "共通", job_type: "共通特技", type: "戦闘", timing: "常時", range: "至近", target: "自身" },
    { name: "守護", job_type: "メイン職業特技:守護戦士", type: "一般", timing: "ムーブ", range: "4Sq", target: "広範囲4(選択)" },
    { name: "別", job_type: "種族特技:エルフ", type: "一般", timing: "本文", range: "20Sq", target: "本文" }
  ];
  assert.deepEqual(filterSkills(skills, { jobs: ["共通特技", "メイン職業特技:守護戦士"], types: ["戦闘", "一般"] }).map((skill) => skill.name), ["共通", "守護"]);
  assert.deepEqual(filterSkills(skills, { jobs: ["共通特技", "メイン職業特技:守護戦士"], ranges: ["4Sq"], targets: ["広範囲4"] }).map((skill) => skill.name), ["守護"]);
  assert.deepEqual(filterSkills(skills, { ranges: ["その他"], targets: ["その他"] }), []);
  assert.equal(rangeCategory("20Sq"), "その他");
  assert.equal(targetCategory("広範囲20(選択)"), "その他");
  assert.equal(targetCategory("直線2(選択)"), "直線2");
});

test("item filtering supports rank, type, tags, recipe and magic status", () => {
  const magic = { ...item, id: 2, name: "魔法剣", item_rank: 3, tags: ["片手", "剣", "M2"] };
  assert.equal(generalItem(item), true);
  assert.equal(generalItem(magic), false);
  assert.equal(magicGrade(magic), 2);
  assert.deepEqual(filterItems([item, magic], { kind: "general", name: "サーベル", recipe: "鉄" }), [item]);
  assert.deepEqual(filterItems([item, magic], { kind: "magic", min: "2", max: "3" }), [magic]);
  assert.deepEqual(filterItems([item, magic], { showGeneral: false }), [magic]);
});

test("named items are opt-in and are identified by MG4 and higher rather than non-sale alone", () => {
  const named = { ...item, id: 2, name: "秘宝", tags: ["非売品", "M4"] };
  const other = { ...item, id: 3, name: "通常の非売品", tags: ["非売品"] };
  const flute = { ...item, id: 4, name: "召喚笛", type: "召喚笛", tags: ["非売品", "M2"] };
  assert.equal(namedItem(named), true);
  assert.equal(namedItem({ tags: ["M6"] }), true);
  assert.equal(namedItem({ tags: ["M7"] }), true);
  assert.equal(namedItem({ tags: ["ネームドアイテム"] }), true);
  assert.equal(namedItem(other), false);
  assert.equal(namedItem(flute), false);
  assert.deepEqual(filterItems([item, named, other, flute]).map((row) => row.id).sort(), [1, 3, 4]);
  assert.deepEqual(filterItems([item, named, other, flute], { named: true, grades: ["4"] }), [named]);
  assert.deepEqual(itemRows([item, named], [], { named: true, showGeneral: false }), [itemRows([named], [], { named: true })[0]]);
});

test("price bounds are inclusive, accept zero, and exclude unknown prices only when a bound is active", () => {
  const free = { ...item, id: 2, name: "無料", price: 0 };
  const expensive = { ...item, id: 3, name: "高額", price: 100 };
  const unknown = { ...item, id: 4, name: "価格不明", price: null };
  assert.deepEqual(filterItems([item, free, expensive, unknown], { minPrice: "70", maxPrice: "100" }).map((row) => row.id).sort(), [1, 3]);
  assert.deepEqual(filterItems([item, free, expensive, unknown], { maxPrice: "0" }), [free]);
  assert.deepEqual(filterItems([item, free, expensive, unknown], { minPrice: "0" }).map((row) => row.id).sort(), [1, 2, 3]);
  assert.deepEqual(filterItems([item, free, expensive, unknown], { minPrice: "", maxPrice: "" }).map((row) => row.id).sort(), [1, 2, 3, 4]);
  assert.deepEqual(filterItems([item], { minPrice: "80", maxPrice: "60" }), []);
});

test("MG filters are multi-select and apply to crafted grades and final prices", () => {
  const m2 = { ...item, id: 2, name: "魔法品", tags: ["M2"] };
  const named = { ...item, id: 3, name: "秘宝", tags: ["M4"] };
  const effect2 = { ...effect, id: 111, name: "別の", rank: 2 };
  assert.deepEqual(filterItems([item, m2, named], { grades: ["2", "4"], named: true }).map((row) => row.id).sort(), [2, 3]);
  assert.deepEqual(itemRows([item], [effect, effect2], { crafted: true, grades: ["2"] }).map((row) => row.name), ["別のセイバー"]);
  assert.deepEqual(itemRows([item], [effect], { crafted: true, grades: ["1"], minPrice: "100", maxPrice: "100" }).map((row) => row.name), ["気合のセイバー"]);
  assert.deepEqual(itemRows([item], [effect], { crafted: true, minPrice: "90", maxPrice: "110" }).map((row) => row.name), ["気合のセイバー"]);
  assert.deepEqual(itemRows([item], [effect], { crafted: true, minPrice: "70", maxPrice: "70" }).map((row) => row.name), ["セイバー"]);
  assert.deepEqual(itemRows([item], [effect], { crafted: true, grades: ["4"], named: true }), []);
  assert.deepEqual(itemRows([named], [], { grades: ["4"] }), []);
  assert.deepEqual(itemRows([named], [], { grades: ["4"], named: true }).map((row) => row.name), ["秘宝"]);
});

test("jobs follow official equipment tags and unrestricted items remain available", () => {
  const weapon = { ...item, tags: ["刀", "軽量"] };
  const shield = { ...item, type: "盾", tags: ["盾"] };
  const food = { ...item, type: "食料", tags: ["食料"] };
  const other = { ...item, type: "その他", tags: [] };
  assert.equal(Object.keys(itemJobs).length, 12);
  assert.equal(matchesJob(weapon, ["暗殺者"]), true);
  assert.equal(matchesJob(weapon, ["守護戦士"]), false);
  assert.equal(matchesJob(weapon, ["守護戦士", "妖術師"]), true);
  assert.equal(matchesJob(shield, ["武士"]), false);
  assert.equal(matchesJob(shield, ["守護戦士"]), true);
  assert.equal(matchesJob(food, ["武士"]), true);
  assert.equal(matchesJob(other, ["武士"]), true);
  assert.deepEqual(filterItems([item, weapon, shield, food], { jobs: ["武士"] }).map((row) => row.type), ["武器", "食料"]);
  assert.deepEqual(itemRows([item], [effect], { jobs: ["武士"], crafted: true }), []);
  assert.equal(itemRows([item], [effect], { jobs: ["守護戦士"], crafted: true }).length, 2);
});

test("crafted entries are generated before rendering and filtered without regenerating", () => {
  const entries = craftEntries([item], [effect]);
  assert.equal(entries.length, 1);
  assert.deepEqual(itemRows([item], [effect], { crafted: true }, entries)[1], entries[0]);
  assert.equal(itemRows([item], [effect], {}, entries).length, 1);
  assert.deepEqual(itemRows([item], [effect], { crafted: true, grades: ["2"] }, entries), []);
  assert.deepEqual(itemRows([item], [effect], { crafted: true, effectIds: ["missing"] }, entries), []);
});

test("sort supports ascending and descending rank, name and price with unknown prices last", () => {
  const a = { name: "あ", item_rank: 2, price: 10 };
  const b = { name: "い", item_rank: 1, price: 0 };
  const c = { name: "う", item_rank: 3, price: null };
  const names = (sort) => filterItems([c, a, b], { sort }).map((item) => item.name);
  assert.deepEqual(names("rank"), ["い", "あ", "う"]);
  assert.deepEqual(names("rank-desc"), ["う", "あ", "い"]);
  assert.deepEqual(names("name"), ["あ", "い", "う"]);
  assert.deepEqual(names("name-desc"), ["う", "い", "あ"]);
  assert.deepEqual(names("price"), ["い", "あ", "う"]);
  assert.deepEqual(names("price-desc"), ["あ", "い", "う"]);
  assert.deepEqual(itemRows([a, b, c], [], { sort: "price-desc" }).map((entry) => entry.name), ["あ", "い", "う"]);
  assert.equal(sortItems({ name: "同", price: 0 }, { name: "同", price: null }, "price-desc"), -1);
});

test("category stats and storage restrictions use the official item fields and effect wording", () => {
  const stats = { physical_attack: 1, magic_attack: 2, hit: 3, action: 0, range: "至近", physical_defense: 4, magic_defense: 5, timing: "ムーブ", roll: "自動成功", target: "単体", slot_size: 0 };
  assert.deepEqual(itemStats({ ...stats, type: "武器" }), [["攻撃力", 1], ["魔力", 2], ["命中", 3], ["行動", 0], ["射程", "至近"]]);
  assert.deepEqual(itemStats({ ...stats, type: "防具" }), [["物理防御力", 4], ["魔法防御力", 5], ["行動", 0]]);
  assert.deepEqual(itemStats({ ...stats, type: "盾" }), itemStats({ ...stats, type: "防具" }));
  assert.deepEqual(itemStats({ ...stats, type: "補助" }), [["魔力", 2], ["物理防御力", 4], ["魔法防御力", 5], ["行動", 0]]);
  assert.deepEqual(itemStats({ ...stats, type: "楽器" }), []);
  assert.deepEqual(itemStats({ ...stats, type: "収納" }), [["収納制限", "制限なし"], ["スロット数", 0]]);
  for (const type of ["食料", "水薬", "呪薬", "霊符", "巻物", "宝珠", "召喚笛", "魔具", "その他"])
    assert.deepEqual(itemStats({ ...stats, type }), [["タイミング", "ムーブ"], ["判定", "自動成功"], ["対象", "単体"], ["射程", "至近"]]);
  assert.equal(storageRestriction({ function: "あなたは[水薬][呪薬]専用の所持品スロットを4個持つ。" }), "水薬・呪薬（4枠）");
  assert.equal(storageRestriction({ function: "あなたは所持品スロットを8個持つ。加えて［消耗品］専用の所持品スロットを5個持つ。" }), "制限なし（8枠）／消耗品（5枠）");
  assert.equal(storageRestriction({ function: "あなたは所持品スロットを3個持つ。" }), "制限なし");
});

test("skill tags follow the supplied order and ignore empty tags", () => {
  assert.deepEqual(orderedSkillTags({ tags: ["偵察", "", "訓練", "支援", "訓練"] }), ["訓練", "支援", "偵察"]);
});

test("prefixes require an allowed and required tag and exclude magic items", () => {
  assert.equal(compatible(item, effect), true);
  assert.equal(compatible(item, { ...effect, required_tag: "両手" }), false);
  assert.equal(compatible(item, { ...effect, allow_tags: ["杖"] }), false);
  assert.equal(compatible({ ...item, tags: ["剣", "M1"] }, effect), false);
  assert.equal(compatible({ ...item, prefix_function: "すでに効果あり" }, effect), false);
  assert.deepEqual(filterEffects([effect, { ...effect, id: 2, name: "別の効果", rank: 2 }], { rank: "1", tag: "剣" }), [effect]);
});

test("crafted items calculate base, catalyst and crafting fee from official rank/grade table", () => {
  assert.deepEqual(craft(item, effect), { key: "prefix:1:110", id: 1, effectId: 110, name: "気合のセイバー", baseName: "セイバー", effectName: "気合の", type: "武器", rank: 1, grade: 1, base: 70, catalyst: 15, fee: 15, price: 100, tags: ["片手", "剣", "M1"], item, effect });
  assert.equal(craft({ ...item, item_rank: 10, price: 0 }, { ...effect, rank: 3 }).price, 660);
  assert.equal(craft({ ...item, item_rank: 30 }, { ...effect, rank: 3 }).price, 4990);
  assert.equal(craft({ ...item, price: null }, effect).price, null);
  assert.equal(craft({ ...item, item_rank: 31 }, effect), null);
  assert.equal(craft(item, { ...effect, rank: 4 }), null);
});

test("crafted rows can be listed and filtered to a specific effect", () => {
  assert.equal(itemRows([item], [effect], { crafted: true }).length, 2);
  const rows = itemRows([item], [effect], { effectIds: ["110"], crafted: true });
  assert.equal(rows.length, 2);
  assert.equal(rows[1].name, "気合のセイバー");
});

test("appropriate rank includes all base items through CR and only prefixes at CR minus five or above", () => {
  const base = { ...item, item_rank: 5 };
  const prefix = craft(base, effect);
  assert.equal(appropriateItem(base, 10), true);
  assert.equal(appropriateItem(prefix, 10), true);
  assert.equal(appropriateItem(prefix, 11), false);
  assert.equal(appropriateItem({ ...item, item_rank: 11 }, 10), false);
  assert.equal(prefixedItem({ tags: ["M2"], type: "召喚笛" }), false);
  assert.equal(prefixedItem({ tags: ["M2"], type: "武器" }), true);
  assert.equal(prefixedItem({ tags: ["M5"], type: "武器" }), false);
});

test("effect expiry recognizes full-width and ASCII CR and equivalent item effect wording", () => {
  assert.equal(effectExpiry({ function: "〔ＣＲ１１〕このアイテムは効果を発揮しない。" }), 11);
  assert.equal(effectExpiry({ function: "〔CR10〕この[水薬]は効果を表わさない。" }), 10);
  assert.equal(effectExpiry({ function: "〔ＣＲ１２〕このアイテムの効果を起動できなくなる。" }), 12);
  assert.equal(effectExpiry({ function: "〔ＣＲ９〕このアイテムは効果を発揮しない。〔ＣＲ７〕このアイテムは効果を発揮しない。" }), 7);
  assert.equal(effectExpiry({ function: "〔ＣＲ１１〕起動時の効果は発揮されない。" }), null);
  const expiring = { ...item, function: "〔ＣＲ１１〕このアイテムは効果を発揮しない。" };
  assert.equal(appropriateItem(expiring, 10), true);
  assert.equal(appropriateItem(expiring, 11), false);
  assert.deepEqual(filterItems([item, expiring], { rankMode: "appropriate", appropriate: "11" }), [item]);
});

test("appropriate rank filters crafted rows without hiding their base item", () => {
  const base = { ...item, item_rank: 5 };
  const rows = itemRows([base], [effect], { rankMode: "appropriate", appropriate: "11", crafted: true });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, "セイバー");
  assert.equal(itemRows([base], [effect], { rankMode: "appropriate", appropriate: "10", crafted: true }).length, 2);
  assert.deepEqual(itemRows([base], [effect], { showGeneral: false, crafted: true }).map((row) => row.name), ["気合のセイバー"]);
});

test("cart combines matching entries, clamps quantities and totals prices", () => {
  const base = { key: "item:1", name: "セイバー", price: 70 };
  let cart = cartAdd([], base);
  cart = cartAdd(cart, base);
  cart = cartAdd(cart, { key: "prefix:1:110", name: "気合のセイバー", price: 100 });
  assert.equal(cartTotal(cart), 240);
  cart = cartQuantity(cart, "item:1", 3);
  assert.equal(cartTotal(cart), 310);
  cart = cartQuantity(cart, "item:1", 0);
  assert.deepEqual(cart.map((row) => row.key), ["prefix:1:110"]);
  assert.deepEqual(cartAdd(cart, { key: "unknown", name: "不明", price: null }), cart);
});

test("skill clipboard format matches the requested sample and defaults list SR to one", () => {
  const skill = { name: "バグスライト", tags: ["準備"], skill_rank: null, skill_max_rank: 1, timing: "セットアップ", roll: "自動成功", target: "広範囲20(無差別)", range: "至近", cost: "－", limit: "シナリオ3回", function: "範囲内の【薄暗がり】【夜の闇】【暗闇】を除去する。この効果はシーン終了時まで持続する。" };
  assert.equal(skillCopyText(skill), "《バグスライト》 [準備] SR：1/1 タイミング：セットアップ 判定：自動成功 対象：広範囲20(無差別) 射程：至近 コスト：－ 制限：シナリオ3回 効果：範囲内の【薄暗がり】【夜の闇】【暗闇】を除去する。この効果はシーン終了時まで持続する。");
});

test("item clipboard format preserves tags and effect wording and includes crafted effects", () => {
  const scroll = { name: "敢闘の巻物(初級)", tags: ["巻物", "消耗品", "準備"], timing: "メジャー", target: "単体", range: "至近", function: "対象は技能判定のダイスで１が出た場合、１が出たダイスを判定１回につき１回だけ振り直してもよい。この効果はＣＳとして扱い、戦闘中には無効となる〔ＣＲ１７〕このアイテムは効果を発揮しない。" };
  assert.equal(itemCopyText(scroll), "《敢闘の巻物(初級)》[巻物][消耗品][準備] タイミング：メジャー 対象：単体 射程：至近 効果・解説：対象は技能判定のダイスで１が出た場合、１が出たダイスを判定１回につき１回だけ振り直してもよい。この効果はＣＳとして扱い、戦闘中には無効となる〔ＣＲ１７〕このアイテムは効果を発揮しない。");
  assert.match(itemCopyText(craft(item, effect)), /プレフィックス効果：攻撃力を上げる/);
});
