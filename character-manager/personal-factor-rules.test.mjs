import test from "node:test";
import assert from "node:assert/strict";
import { emptyPersonalFactors, importPersonalFactors, validPersonalFactors } from "./personal-factor-rules.js";

test("人物タグ、クリード、コネクション、ユニオンを読み込む", () => {
  const result = importPersonalFactors({
    tags: ["武人", "職人"],
    creed_name: "守護",
    creed: "危険から守る",
    creed_tag: "武人",
    creed_detail: "解説",
    connections: [{ name: "仲間", tags: ["一般人"], detail: "絆" }],
    unions: [{ name: "ギルド", tags: ["共同体"], detail: "所属" }]
  });
  assert.deepEqual(result, {
    tags: ["武人", "職人"],
    creed: { name: "守護", belief: "危険から守る", tag: "武人", detail: "解説" },
    connections: [{ name: "仲間", tags: "一般人", detail: "絆" }],
    unions: [{ name: "ギルド", tags: "共同体", detail: "所属" }],
    subJobHistory: []
  });
  assert.equal(validPersonalFactors(result), true);
});

test("空のPFは有効で、壊れたデータやAPI項目はエラーになる", () => {
  assert.equal(validPersonalFactors(emptyPersonalFactors()), true);
  assert.equal(validPersonalFactors({ ...emptyPersonalFactors(), tags: "タグ" }), false);
  assert.throws(() => importPersonalFactors({ tags: "タグ" }), /人物タグ/);
  assert.throws(() => importPersonalFactors({ connections: [{ name: "名前", tags: "文字列" }] }), /connections/);
});

test("サブ職業履歴を独立して保持できる", () => {
  const data = emptyPersonalFactors();
  data.subJobHistory.push({ name: "料理人", detail: "冒険前" });
  assert.equal(validPersonalFactors(data), true);
});
