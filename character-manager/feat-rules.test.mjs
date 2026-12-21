import test from "node:test";
import assert from "node:assert/strict";
import { featLimits, featUsage } from "./feat-rules.js";
import { characterId, parseCharacter } from "./character-import.js";

test("CRごとの戦闘・一般特技枠", () => {
  for (const [rank, combat, general] of [[1, 6, 1], [2, 8, 2], [10, 24, 10], [11, 25, 11], [12, 26, 12], [999, 1013, 999]]) {
    assert.deepEqual(featLimits(rank), { combat, general });
  }
  for (const invalid of ["", 0, 1000, 1.5, "invalid"]) assert.equal(featLimits(invalid), null);
});

test("手入力と従来の特技は取得SRのみ取得枠を消費する", () => {
  const feats = [
    { id: 1, name: "A", type: "戦闘", maxRank: 3, rank: 2, modifier: 4 },
    { name: "B", type: "一般", maxRank: 1, rank: 1, modifier: 0, description: "メモ" }
  ];
  assert.deepEqual(featUsage(feats), { combat: 2, general: 1 });
  assert.equal(featUsage([{ ...feats[0], rank: 4 }]), null);
  assert.equal(featUsage([{ ...feats[0], name: "" }]), null);
  assert.equal(featUsage([{ ...feats[0], modifier: NaN }]), null);
  assert.deepEqual(featUsage([{ ...feats[0], rank: 0 }]), { combat: 0, general: 0 });
  assert.equal(featUsage([{ ...feats[0], rank: -1 }]), null);
  assert.equal(featUsage([{ ...feats[0], timing: 5 }]), null);
  assert.equal(featUsage([null]), null);
});

test("公式URLと数字のIDだけを受け付ける", () => {
  for (const value of ["123", "https://lhrpg.com/lhz/pc?id=123", "https://lhrpg.com/lhz/pc_status?id=123", "https://lhrpg.com/lhz/pc_skill?id=123", "https://lhrpg.com/lhz/pc_item?view=1&id=123", "https://lhrpg.com/lhz/sheets/123", "https://lhrpg.com/lhz/sheets/123.html"]) assert.equal(characterId(value), "123");
  for (const value of ["", "https://evil.example/lhz/pc?id=123", "https://evil.example/lhz/pc_skill?id=123", "http://lhrpg.com/lhz/pc?id=123", "https://lhrpg.com/lhz/pc_other?id=123", "https://lhrpg.com/lhz/pc_skill?id=x", "https://lhrpg.com/lhz/api/skills.json", "https://lhrpg.com/lhz/pc?id=x"]) assert.equal(characterId(value), null);
});

test("キャラクターJSONから基本情報と特技を転記する", () => {
  const result = parseCharacter({ name: "テスト", race: "エルフ", main_job: "守護戦士", character_rank: "2", level: 3, player_name: "PL", tags: ["勇敢"], creed_name: "守護", creed: "危険から守る", creed_tag: "武人", creed_detail: "解説", connections: [{ name: "仲間", tags: ["友人"], detail: "関係" }], unions: [{ name: "冒険者", tags: ["ギルド"], detail: "所属" }], remarks: "キャラ説明", hand1: null, hand2: null, armor: null, support_item1: null, support_item2: null, support_item3: null, bag: null, items: [], skills: [
    { name: "特技", type: "戦闘", skill_rank: 0, skill_max_rank: 3, job_type: "共通特技", timing: "常時", roll: "判定なし", target: "自身", range: "至近", cost: "－", limit: "－", tags: ["訓練"], function: "効果", explain: "解説" }
  ] });
  assert.deepEqual(result.profile, { name: "テスト", race: "エルフ", mainClass: "守護戦士", rank: "2", level: "3", player: "PL", notes: "キャラ説明" });
  assert.deepEqual(result.personalFactors, {
    tags: ["勇敢"],
    creed: { name: "守護", belief: "危険から守る", tag: "武人", detail: "解説" },
    connections: [{ name: "仲間", tags: "友人", detail: "関係" }],
    unions: [{ name: "冒険者", tags: "ギルド", detail: "所属" }],
    subJobHistory: []
  });
  assert.deepEqual(result.feats, [{ name: "特技", type: "戦闘", rank: 0, maxRank: 3, modifier: 0, jobType: "共通特技", timing: "常時", roll: "判定なし", target: "自身", range: "至近", cost: "－", limit: "－", tags: "訓練", effect: "効果", explain: "解説" }]);
  assert.throws(() => parseCharacter({ name: "テスト", race: "エルフ", main_job: "守護戦士", character_rank: 1, skills: [{ name: "特技", type: "不明", skill_rank: 1, skill_max_rank: 1 }] }), /分類/);
  assert.throws(() => parseCharacter({ name: "テスト", race: "エルフ", main_job: "守護戦士", character_rank: 1, skills: [{ name: "特技", type: "一般", skill_rank: "", skill_max_rank: 1 }] }), /SR/);
  assert.throws(() => parseCharacter({ error: "not found" }), /基本情報/);
});
