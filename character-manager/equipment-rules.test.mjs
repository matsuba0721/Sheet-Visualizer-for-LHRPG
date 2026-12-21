import test from "node:test";
import assert from "node:assert/strict";
import { emptyEquipment, equipmentWarnings, importEquipment, validEquipment } from "./equipment-rules.js";

test("両手・装備タグ・補助部位・所持枠の警告はデータを維持する", () => {
  const data = emptyEquipment();
  data.slots.hand1 = { name: "武器", tags: "両手", notes: "" };
  data.slots.hand2 = { name: "盾", tags: "片手", notes: "" };
  data.slots.armor = { name: "鎧", tags: "鞄", notes: "" };
  data.slots.support1 = { name: "帽子", tags: "補助装備、頭部", notes: "" };
  data.slots.support2 = { name: "兜", tags: "補助装備、頭部", notes: "" };
  data.items = Array.from({ length: 3 }, (_, i) => ({ name: `道具${i}`, tags: "", notes: "" }));
  const warnings = equipmentWarnings(data);
  assert.equal(warnings.length, 4);
  assert.ok(warnings.some((value) => value.includes("両手")));
  assert.ok(warnings.some((value) => value.includes("頭部")));
  assert.ok(warnings.some((value) => value.includes("防具")));
  assert.ok(warnings.some((value) => value.includes("上限")));
  data.extraSlots = 1;
  assert.equal(equipmentWarnings(data).length, 3);
  assert.equal(data.items[2].name, "道具2");
});

test("キャラクターJSONから枠の位置、鞄の容量とアイテム情報を転記", () => {
  const item = { name: "道具", tags: ["鞄"], function: "効果", slot_size: 4 };
  const json = { hand1: null, hand2: null, armor: null, support_item1: null, support_item2: null, support_item3: null, bag: item, items: [null, { name: "薬", tags: ["消耗品"], price: 10 }] };
  const result = importEquipment(json);
  assert.equal(result.extraSlots, 4);
  assert.equal(result.slots.bag.name, "道具");
  assert.equal(result.slots.bag.notes, "効果：効果");
  assert.equal(result.items[0].name, "");
  assert.equal(result.items[1].notes, "価格：10");
  assert.equal(validEquipment(result), true);
  assert.throws(() => importEquipment({ ...json, items: null }), /所持品/);
  assert.throws(() => importEquipment({ ...json, hand1: { name: "不正" } }), /hand1/);
  assert.throws(() => importEquipment({}), /ありません/);
});

test("不正な追加枠や保存データは拒否する", () => {
  const data = emptyEquipment();
  for (const value of [-1, 1000, 0.5, NaN]) {
    data.extraSlots = value;
    assert.equal(validEquipment(data), false);
  }
});
