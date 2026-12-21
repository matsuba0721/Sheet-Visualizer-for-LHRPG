import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import qa from "./qa-search.js";

const items = [
  { question: "【魔力】と装備", answer: "魔石を使用できます。" },
  { question: "ヘイトの質問", answer: ["ヘイトダメージ。", "魔力とは別です。"] },
  { question: "ABC", answer: "example" }
];

test("search handles standalone strings and legacy answer arrays", () => {
  assert.deepEqual(qa.search(items, "魔力"), items.slice(0, 2));
  assert.deepEqual(qa.search(items, "ヘイト 魔力"), [items[1]]);
  assert.deepEqual(qa.search(items, "魔力　装備"), [items[0]]);
  assert.deepEqual(qa.search(items, "　 "), []);
  assert.deepEqual(qa.answers(items[1]), ["ヘイトダメージ。", "魔力とは別です。"]);
});

test("search normalizes full-width letters and casing", () => {
  assert.deepEqual(qa.search(items, "ａｂｃ"), [items[2]]);
  assert.deepEqual(qa.search(items, "EXAMPLE"), [items[2]]);
  assert.equal(qa.matches(items[0], "魔石"), true);
  assert.equal(qa.matches(items[0], "ヘイト"), false);
});

test("standalone QA file has searchable string answers", () => {
  const data = JSON.parse(readFileSync(new URL("../json/elissaQA.json", import.meta.url), "utf8"));
  assert.ok(data.length > 0);
  assert.ok(data.every((item) => typeof item.question === "string" && typeof item.answer === "string"));
  assert.ok(qa.search(data, "魔力").length > 0);
  assert.ok(qa.search(data, "魔力 装備").every((item) => qa.matches(item, "魔力") && qa.matches(item, "装備")));
});
